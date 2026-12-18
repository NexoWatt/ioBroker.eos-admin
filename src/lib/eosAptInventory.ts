/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Liest die lokale APT-Simulation ohne Schreibrechte oder Netzwerkzugriff.
 * Nur vollständige, begrenzte Pläne ohne Entfernungen dürfen zur Systemwartung.
 * Das Alter der lokalen Listen ist kein Nachweis für die Erreichbarkeit aller Paketquellen.
 */
import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { lstat, open, readFile, realpath, stat, readdir } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { promisify } from 'node:util';
import semver from 'semver';

const execute = promisify(execFile);
const env = { PATH: '/usr/bin:/bin', LC_ALL: 'C', HOME: '/' };
const maxAge = 48 * 60 * 60 * 1000;
const packageVersion = /^[0-9][A-Za-z0-9.+:~-]{0,255}$/;
const aptName = /^[a-z0-9][a-z0-9.+-]{1,127}(?::[a-z0-9-]{1,31})?$/;
const aptArch = /^(?!(?:any|native)$)[a-z0-9](?:[a-z0-9-]{0,29}[a-z0-9])?$/;
export type SystemSelection = 'all' | 'node' | 'security' | 'npm';
export interface SystemPackage {
    name: string;
    arch: string;
    installed: string;
    version: string;
    security: boolean;
}
export interface Inventory {
    packages: SystemPackage[];
    indexAt: number | null;
    nodeVersion: string;
    npmVersion: string | null;
    npmSource: 'bundled' | 'separate' | 'external' | 'unknown';
    rebootRequired: boolean;
    reason:
        | 'UNSUPPORTED'
        | 'INDEX_STALE'
        | 'NODE_INCOMPATIBLE'
        | 'NODE_RESTART'
        | 'EXTERNAL_RUNTIME'
        | 'MANUAL_REVIEW'
        | 'CHECK_FAILED'
        | null;
}

export function parseAptPreview(output: string): { packages: SystemPackage[]; held: boolean } {
    const packages: SystemPackage[] = [];
    const names = new Set<string>();
    let totals: RegExpExecArray | null = null;
    let expectingSummary = false;
    let added = 0;
    for (const line of output.split('\n')) {
        if (
            line.length > 8192 ||
            /^(?:Remv|Purg|E:|Err:|Warning:|Error:|W:)(?:\s|$)/i.test(line) ||
            /^(?:The following held packages will be changed|Changing held packages|The following packages will be DOWNGRADED|DOWNGRADING):/.test(
                line,
            ) ||
            /^\s*\d+ not fully installed or removed\./.test(line)
        ) {
            throw new Error('APT_UNSAFE');
        }
        // APT's C locale has two summary formats. Accept only the exact, complete
        // operation counts. Reinstall, downgrade and removal plans remain out of scope.
        if (line === 'Summary:' && !totals && !expectingSummary) {
            expectingSummary = true;
            continue;
        }
        const summary = expectingSummary
            ? /^ {2}Upgrading: (\d+), Installing: (\d+), Removing: 0, Not Upgrading: (\d+)$/.exec(line)
            : /^(\d+) upgraded, (\d+) newly installed, 0 to remove and (\d+) not upgraded\.$/.exec(line);
        if (!summary && (expectingSummary || /^(?:Summary:|\d+ upgraded,|\s+Upgrading:)/.test(line))) {
            throw new Error('APT_SUMMARY');
        }
        if (summary) {
            if (totals) {
                throw new Error('APT_SUMMARY');
            }
            totals = summary;
            expectingSummary = false;
        }
        if (!line.startsWith('Inst ')) {
            continue;
        }
        const row = /^Inst (\S+) (?:\[([^\]]+)\] )?\((\S+) ([^()]{1,2048}) \[([a-z0-9-]{1,32})\]\)(?: \[.*)?$/.exec(
            line,
        );
        const [, name, installed, version, origin, arch] = row || [];
        if (
            !name ||
            !aptName.test(name) ||
            !version ||
            !packageVersion.test(version) ||
            (installed !== undefined && !packageVersion.test(installed)) ||
            installed === version ||
            !arch ||
            !aptArch.test(arch) ||
            (name.includes(':') && !name.endsWith(`:${arch}`)) ||
            !origin ||
            names.has(`${name.split(':')[0]}:${arch}`) ||
            packages.length >= 256
        ) {
            throw new Error('APT_PACKAGE');
        }
        names.add(`${name.split(':')[0]}:${arch}`);
        if (!installed) {
            added++;
        }
        packages.push({
            name,
            arch,
            installed: installed ?? 'neu',
            version,
            security: /(?:^|[-/: ])security(?:$|[ ,/:])/i.test(origin),
        });
    }
    if (!totals || expectingSummary || Number(totals[1]) !== packages.length - added || Number(totals[2]) !== added) {
        throw new Error('APT_INCOMPLETE');
    }
    packages.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    return { packages, held: Number(totals[3]) !== 0 };
}

const upstream = (version: string): string | null => /^(?:\d+:)?(\d+\.\d+\.\d+)(?:[-+]|$)/.exec(version)?.[1] ?? null;

export function inventoryBlock(data: Inventory, managedNode: boolean, held: boolean, now: number): Inventory['reason'] {
    if (
        !data.indexAt ||
        !Number.isSafeInteger(data.indexAt) ||
        data.indexAt > now + 60_000 ||
        now - data.indexAt > maxAge
    ) {
        return 'INDEX_STALE';
    }
    if (held) {
        return 'MANUAL_REVIEW';
    }
    for (const item of data.packages) {
        const pkg = item.name.split(':')[0];
        if (pkg === 'nodejs' || pkg === 'npm') {
            const current = pkg === 'nodejs' ? data.nodeVersion : data.npmVersion;
            const next = upstream(item.version);
            if (
                !managedNode ||
                !current ||
                !data.npmVersion ||
                upstream(item.installed) !== current ||
                (pkg === 'npm' && data.npmSource !== 'separate') ||
                (pkg === 'nodejs' && data.npmSource !== 'separate' && data.npmSource !== 'bundled')
            ) {
                return 'EXTERNAL_RUNTIME';
            }
            if (
                !next ||
                !semver.valid(next) ||
                !semver.valid(current) ||
                semver.major(next) !== semver.major(current) ||
                semver.lt(next, current) ||
                (pkg === 'nodejs' && !semver.satisfies(next, '>=22.23.4 <23 || >=24.22.1 <25'))
            ) {
                return pkg === 'nodejs' ? 'NODE_INCOMPATIBLE' : 'MANUAL_REVIEW';
            }
        }
    }
    return null;
}

/** Only the independently provisioned host updater may attest a complete refresh. */
async function maintenanceSuccessAt(): Promise<number | null> {
    const directory = '/etc/nexowatt-updates';
    const parent = await lstat(directory);
    if (
        !parent.isDirectory() ||
        parent.uid !== 0 ||
        parent.gid !== 0 ||
        (parent.mode & 0o7777) !== 0o755 ||
        (await realpath(directory)) !== directory
    ) {
        return null;
    }
    const path = join(directory, 'apt-success');
    const before = await lstat(path);
    if (!before.isFile()) {
        return null;
    }
    const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const info = await handle.stat();
        if (
            !info.isFile() ||
            info.dev !== before.dev ||
            info.ino !== before.ino ||
            info.nlink !== 1 ||
            info.uid !== 0 ||
            info.gid !== 0 ||
            (info.mode & 0o7777) !== 0o644 ||
            info.size !== 2 ||
            !Number.isFinite(info.mtimeMs) ||
            info.mtimeMs <= 0 ||
            info.mtimeMs > Date.now() + 60_000
        ) {
            return null;
        }
        const value = Buffer.alloc(3);
        const { bytesRead } = await handle.read(value, 0, value.length, 0);
        return bytesRead === 2 && value.toString('utf8', 0, bytesRead) === '1\n' ? Math.trunc(info.mtimeMs) : null;
    } finally {
        await handle.close();
    }
}

async function localIndex(): Promise<number | null> {
    const dir = '/var/lib/apt/lists';
    const files = (await readdir(dir)).filter(file => file.endsWith('_InRelease'));
    if (!files.length || files.length > 64) {
        return null;
    }
    // A failed refresh can still change the directory time. Prefer the system's success marker.
    // Minimal installations often lack that marker. Then use only dated release metadata,
    // never a new directory time or only a recent third-party source over stale security lists.
    const stamp = await lstat('/var/lib/apt/periodic/update-success-stamp').catch(() => null);
    const periodic = stamp?.isFile() && stamp.uid === 0 && !(stamp.mode & 0o022) ? Math.trunc(stamp.mtimeMs) : null;
    const maintenance = await maintenanceSuccessAt().catch(() => null);
    const successAt = maintenance === null ? periodic : Math.max(periodic ?? 0, maintenance);
    const security = files.filter(file => /(?:^|[-_/])security[_-]/.test(file));
    // Not every frontend updates the periodic stamp. A newer set of security
    // indexes is also evidence. A lone vendor feed cannot override a stale stamp.
    if (successAt !== null && (!security.length || Date.now() - successAt <= maxAge)) {
        return successAt;
    }
    const indexes = await Promise.all((security.length ? security : files).map(file => lstat(join(dir, file))));
    if (indexes.some(info => !info.isFile() || !info.size || info.uid !== 0 || info.mode & 0o022)) {
        return null;
    }
    const dates = indexes.map(info => info.mtimeMs);
    if (dates.some(date => !Number.isFinite(date) || date > Date.now() + 60_000)) {
        return null;
    }
    return Math.trunc(security.length ? Math.max(successAt ?? 0, Math.min(...dates)) : Math.max(...dates));
}

type RuntimePackage = { version: string; arch: string };
type RuntimeInfo = { nodejs: RuntimePackage; npm?: RuntimePackage };

/** Match the installed dpkg record even after upgrading, when APT no longer lists Node.js. */
async function installedRuntime(signal: AbortSignal, separate: boolean): Promise<RuntimeInfo | null> {
    const packages = separate ? ['nodejs', 'npm'] : ['nodejs'];
    const format = '--showformat=${Package}\\t${Status}\\t${Architecture}\\t${Version}\\n';
    const result = await execute('/usr/bin/dpkg-query', ['--show', format, ...packages], {
        cwd: '/',
        env,
        signal,
        timeout: 1500,
        maxBuffer: 4096,
        shell: false,
    });
    const lines = result.stdout.trimEnd().split('\n');
    if (result.stderr.trim() || lines.length !== packages.length) {
        return null;
    }
    const values = new Map<string, RuntimePackage>();
    for (const line of lines) {
        const fields = line.split('\t');
        const [name, status, arch, version] = fields;
        if (
            fields.length !== 4 ||
            !name ||
            !packages.includes(name) ||
            values.has(name) ||
            status !== 'install ok installed' ||
            !arch ||
            !aptArch.test(arch) ||
            !version ||
            !packageVersion.test(version)
        ) {
            return null;
        }
        values.set(name, { version, arch });
    }
    const nodejs = values.get('nodejs');
    const npm = values.get('npm');
    if (!nodejs || nodejs.arch === 'all' || (separate && !npm)) {
        return null;
    }
    return npm ? { nodejs, npm } : { nodejs };
}

/** Resolve the service's npm without running npm, user scripts or shell profiles. */
async function runtime(data: Inventory, signal: AbortSignal): Promise<RuntimeInfo | null> {
    const dirs = (process.env.PATH || env.PATH).split(delimiter);
    if (dirs.length > 32) {
        return null;
    }
    let cli: string | null = null;
    for (const dir of dirs) {
        if (!dir.startsWith('/')) {
            return null;
        }
        cli = await realpath(join(dir, 'npm')).catch(() => null);
        if (cli) {
            break;
        }
    }
    if (cli !== '/usr/share/nodejs/npm/bin/npm-cli.js' && cli !== '/usr/lib/node_modules/npm/bin/npm-cli.js') {
        data.npmSource = cli ? 'external' : 'unknown';
        return null;
    }
    const manifest = join(cli, '../../package.json');
    const info = await lstat(manifest);
    if (!info.isFile() || info.uid !== 0 || info.size > 131072 || (info.mode & 0o022) !== 0) {
        return null;
    }
    const value: unknown = JSON.parse(await readFile(manifest, { encoding: 'utf8', signal }));
    if (
        value &&
        typeof value === 'object' &&
        'version' in value &&
        typeof value.version === 'string' &&
        /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(value.version)
    ) {
        data.npmVersion = value.version;
    }
    const result = await execute('/usr/bin/dpkg-query', ['-S', '/usr/bin/node', cli], {
        cwd: '/',
        env,
        signal,
        timeout: 2500,
        maxBuffer: 4096,
        shell: false,
    });
    const owners = result.stdout.trimEnd().split('\n');
    const nodeOwner = owners.find(row => /^nodejs(?::[a-z0-9-]+)?: \/usr\/bin\/node$/.test(row));
    const npmOwner = owners.find(row => /^(?:nodejs|npm)(?::[a-z0-9-]+)?: /.test(row) && row.split(': ')[1] === cli);
    if (result.stderr.trim() || owners.length !== 2 || !nodeOwner || !npmOwner || !data.npmVersion) {
        return null;
    }
    const separate = npmOwner.startsWith('npm:');
    data.npmSource = separate ? 'separate' : 'bundled';
    const installed = await installedRuntime(signal, separate);
    if (!installed || (installed.npm && upstream(installed.npm.version) !== data.npmVersion)) {
        return null;
    }
    const owns = (row: string, name: string, arch: string, path: string): boolean =>
        row === `${name}: ${path}` || row === `${name}:${arch}: ${path}`;
    return owns(nodeOwner, 'nodejs', installed.nodejs.arch, '/usr/bin/node') &&
        owns(npmOwner, separate ? 'npm' : 'nodejs', installed.npm?.arch ?? installed.nodejs.arch, cli)
        ? installed
        : null;
}

export const emptyInventory = (): Inventory => ({
    packages: [],
    indexAt: null,
    nodeVersion: process.versions.node,
    npmVersion: null,
    npmSource: 'unknown',
    rebootRequired: false,
    reason: 'UNSUPPORTED',
});

type AptSimulation = ReturnType<typeof parseAptPreview> & { warning: boolean };

/** Both simulations share the time budget. No apt-get invocation can install or remove packages. */
async function simulate(args: string[], signal: AbortSignal, deadline: number): Promise<AptSimulation> {
    signal.throwIfAborted();
    const timeout = Math.floor(deadline - performance.now());
    if (timeout <= 0) {
        throw new Error('APT_TIMEOUT');
    }
    const result = await execute('/usr/bin/apt-get', ['--simulate', '--no-remove', ...args], {
        cwd: '/',
        env,
        signal,
        timeout,
        maxBuffer: 1024 * 1024,
        shell: false,
    });
    signal.throwIfAborted();
    return { ...parseAptPreview(result.stdout), warning: !!result.stderr.trim() };
}

const runtimeName = (item: SystemPackage): 'nodejs' | 'npm' | null => {
    const base = item.name.split(':')[0];
    return base === 'nodejs' || base === 'npm' ? base : null;
};

/** Re-solve the chosen upgrades with APT. A filtered list alone would drop required dependencies. */
async function selectedPlan(
    selection: Exclude<SystemSelection, 'all'>,
    data: Inventory,
    full: AptSimulation,
    signal: AbortSignal,
    deadline: number,
): Promise<Inventory['reason']> {
    const desired = selection === 'npm' && data.npmSource === 'separate' ? 'npm' : 'nodejs';
    const targets = full.packages.filter(item => {
        const runtime = runtimeName(item);
        return item.installed !== 'neu' && (selection === 'security' ? item.security && !runtime : runtime === desired);
    });
    data.packages = targets;
    // The full upgrade excludes held packages. Do not claim a clean result if an
    // absent target or a further security update could have been kept back.
    if (full.held && (selection === 'security' || !targets.length)) {
        return 'MANUAL_REVIEW';
    }
    if (!targets.length) {
        return null;
    }
    const named = targets.map(item => `${item.name}=${item.version}`);
    const subset = await simulate(['--only-upgrade', 'install', '--', ...named], signal, deadline);
    // A targeted install counts every unrelated update as "not upgraded".
    // Check the actual transaction against the first simulation instead.
    const allowed = new Map(full.packages.map(item => [item.name, item]));
    const missing = new Set(targets.map(item => item.name));
    for (const item of subset.packages) {
        const match = allowed.get(item.name);
        if (
            !match ||
            match.arch !== item.arch ||
            match.installed !== item.installed ||
            match.version !== item.version ||
            match.security !== item.security ||
            (runtimeName(item) && !missing.has(item.name))
        ) {
            return 'MANUAL_REVIEW';
        }
        missing.delete(item.name);
    }
    if (subset.warning || missing.size) {
        return 'MANUAL_REVIEW';
    }
    data.packages = subset.packages;
    return null;
}

export async function supportedAptHost(signal: AbortSignal): Promise<boolean> {
    if (process.platform !== 'linux' || !process.getuid || process.getuid() === 0) {
        return false;
    }
    const os = await readFile('/etc/os-release', { encoding: 'utf8', signal });
    return /^ID=(?:debian|raspbian|"debian"|"raspbian")$/m.test(os);
}

export async function inspectApt(signal: AbortSignal, selection: SystemSelection = 'all'): Promise<Inventory> {
    const data = emptyInventory();
    try {
        if (!['all', 'node', 'security', 'npm'].includes(selection)) {
            throw new Error('APT_SELECTION');
        }
        const deadline = performance.now() + 8000;
        if (!(await supportedAptHost(signal))) {
            return data;
        }
        data.indexAt = await localIndex();
        data.rebootRequired = await stat('/run/reboot-required').then(
            () => true,
            () => false,
        );
        const localNode = (await realpath(process.execPath).catch(() => null)) === '/usr/bin/node';
        const installed = await runtime(data, signal).catch(() => null);
        const diskVersion = installed ? upstream(installed.nodejs.version) : null;
        const managed = localNode && !!installed && diskVersion === data.nodeVersion;
        const preview = await simulate(['--with-new-pkgs', 'upgrade'], signal, deadline);
        if (selection === 'all') {
            data.packages = preview.packages;
        }
        if (localNode || process.execPath === '/usr/bin/node') {
            // APT can replace the file while the old process and its libraries remain active.
            const [running, disk] = await Promise.all([stat('/proc/self/exe'), stat('/usr/bin/node')]);
            if (
                running.dev !== disk.dev ||
                running.ino !== disk.ino ||
                (diskVersion && semver.valid(diskVersion) && semver.gt(diskVersion, data.nodeVersion))
            ) {
                data.reason = 'NODE_RESTART';
                return data;
            }
        }
        data.reason = preview.warning
            ? 'MANUAL_REVIEW'
            : inventoryBlock(data, managed, selection === 'all' && preview.held, Date.now());
        if (!data.reason && selection !== 'all') {
            data.reason =
                !managed && selection !== 'security'
                    ? 'EXTERNAL_RUNTIME'
                    : await selectedPlan(selection, data, preview, signal, deadline);
        }
        if (!data.reason) {
            // Both the full and targeted plan must refer to the managed runtime,
            // never a different architecture or a different Debian package revision.
            if (
                data.packages.some(item => {
                    const name = runtimeName(item);
                    if (!name) {
                        return false;
                    }
                    const record = installed?.[name];
                    return !record || record.arch !== item.arch || record.version !== item.installed;
                })
            ) {
                data.reason = 'EXTERNAL_RUNTIME';
                return data;
            }
            data.reason =
                data.indexAt !== (await localIndex())
                    ? 'MANUAL_REVIEW'
                    : inventoryBlock(data, managed, false, Date.now());
        }
    } catch {
        data.reason = 'CHECK_FAILED';
    }
    return data;
}
