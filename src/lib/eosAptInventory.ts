/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Liest die lokale APT-Simulation ohne Schreibrechte oder Netzwerkzugriff.
 * Nur vollständige, begrenzte Pläne ohne Entfernungen dürfen zu PackageKit.
 * Das Alter der lokalen Listen ist kein Nachweis für die Erreichbarkeit aller Paketquellen.
 */
import { execFile } from 'node:child_process';
import { readFile, realpath, stat, readdir } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { promisify } from 'node:util';
import semver from 'semver';

const execute = promisify(execFile);
const env = { PATH: '/usr/bin:/bin', LC_ALL: 'C', HOME: '/' };
const maxAge = 48 * 60 * 60 * 1000;
const packageVersion = /^[0-9][A-Za-z0-9.+:~-]{0,255}$/;
const aptName = /^[a-z0-9][a-z0-9.+-]{0,127}(?::[a-z0-9-]{1,32})?$/;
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
    let added = 0;
    for (const line of output.split('\n')) {
        if (line.length > 8192 || /^(?:Remv|Purg|E:|Err:|WARNING:|W:)\s/.test(line)) {
            throw new Error('APT_UNSAFE');
        }
        const summary = /^(\d+) upgraded, (\d+) newly installed, 0 to remove and (\d+) not upgraded\.$/.exec(line);
        if (summary) {
            if (totals) {
                throw new Error('APT_SUMMARY');
            }
            totals = summary;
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
            (name.includes(':') && !name.endsWith(`:${arch}`)) ||
            !origin ||
            names.has(name) ||
            packages.length >= 256
        ) {
            throw new Error('APT_PACKAGE');
        }
        names.add(name);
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
    if (!totals || Number(totals[1]) !== packages.length - added || Number(totals[2]) !== added) {
        throw new Error('APT_INCOMPLETE');
    }
    packages.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    return { packages, held: Number(totals[3]) !== 0 };
}

const upstream = (version: string): string | null => /^(?:\d+:)?(\d+\.\d+\.\d+)(?:[-+]|$)/.exec(version)?.[1] ?? null;

export function inventoryBlock(data: Inventory, managedNode: boolean, held: boolean, now: number): Inventory['reason'] {
    if (!data.indexAt || data.indexAt > now + 60_000 || now - data.indexAt > maxAge) {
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

async function localIndex(): Promise<number | null> {
    const dir = '/var/lib/apt/lists';
    const files = (await readdir(dir)).filter(file => file.endsWith('_InRelease'));
    if (!files.length || files.length > 64) {
        return null;
    }
    // A failed refresh can still change the directory time. Prefer the system's success marker.
    // Minimal installations often lack that marker. Then use only dated release metadata,
    // never a new directory time or only a recent third-party source over stale security lists.
    const stamp = await stat('/var/lib/apt/periodic/update-success-stamp').catch(() => null);
    if (stamp?.isFile() && stamp.uid === 0 && !(stamp.mode & 0o022)) {
        return Math.trunc(stamp.mtimeMs);
    }
    const security = files.filter(file => /(?:^|[-_/])security[_-]/.test(file));
    const indexes = await Promise.all((security.length ? security : files).map(file => stat(join(dir, file))));
    if (indexes.some(info => !info.isFile() || !info.size || info.uid !== 0 || info.mode & 0o022)) {
        return null;
    }
    const dates = indexes.map(info => info.mtimeMs);
    return Math.trunc(security.length ? Math.min(...dates) : Math.max(...dates));
}

/** Resolve the service's npm without running npm, user scripts or shell profiles. */
async function runtime(data: Inventory, signal: AbortSignal): Promise<boolean> {
    const dirs = (process.env.PATH || env.PATH).split(delimiter);
    if (dirs.length > 32) {
        return false;
    }
    let cli: string | null = null;
    for (const dir of dirs) {
        if (!dir.startsWith('/')) {
            return false;
        }
        cli = await realpath(join(dir, 'npm')).catch(() => null);
        if (cli) {
            break;
        }
    }
    if (cli !== '/usr/share/nodejs/npm/bin/npm-cli.js' && cli !== '/usr/lib/node_modules/npm/bin/npm-cli.js') {
        data.npmSource = cli ? 'external' : 'unknown';
        return false;
    }
    const manifest = join(cli, '../../package.json');
    const info = await stat(manifest);
    if (!info.isFile() || info.uid !== 0 || info.size > 131072 || (info.mode & 0o022) !== 0) {
        return false;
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
    const owners = result.stdout.trim().split('\n');
    if (
        result.stderr.trim() ||
        owners.length !== 2 ||
        !/^nodejs(?::[a-z0-9-]+)?: \/usr\/bin\/node$/.test(owners[0] ?? '') ||
        !/^(?:nodejs|npm)(?::[a-z0-9-]+)?: /.test(owners[1] ?? '') ||
        owners[1]?.split(': ')[1] !== cli ||
        !data.npmVersion
    ) {
        return false;
    }
    const owner = owners[1]?.split(':')[0];
    data.npmSource = owner === 'nodejs' ? 'bundled' : owner === 'npm' ? 'separate' : 'external';
    return (await realpath(process.execPath)) === '/usr/bin/node';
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

export async function inspectApt(signal: AbortSignal): Promise<Inventory> {
    const data = emptyInventory();
    if (process.platform !== 'linux' || !process.getuid || process.getuid() === 0) {
        return data;
    }
    try {
        const os = await readFile('/etc/os-release', { encoding: 'utf8', signal });
        if (!/^ID=(?:debian|raspbian|"debian"|"raspbian")$/m.test(os)) {
            return data;
        }
        data.indexAt = await localIndex();
        data.rebootRequired = await stat('/run/reboot-required').then(
            () => true,
            () => false,
        );
        const managed = await runtime(data, signal).catch(() => false);
        const result = await execute('/usr/bin/apt-get', ['--simulate', '--no-remove', '--with-new-pkgs', 'upgrade'], {
            cwd: '/',
            env,
            signal,
            timeout: 8000,
            maxBuffer: 1024 * 1024,
            shell: false,
        });
        const preview = parseAptPreview(result.stdout);
        data.packages = preview.packages;
        if (process.execPath === '/usr/bin/node') {
            // APT can replace the file while the old process and its libraries remain active.
            const [running, disk] = await Promise.all([stat('/proc/self/exe'), stat('/usr/bin/node')]);
            if (running.dev !== disk.dev || running.ino !== disk.ino) {
                data.reason = 'NODE_RESTART';
                return data;
            }
        }
        data.reason =
            result.stderr.trim() || data.indexAt !== (await localIndex())
                ? 'MANUAL_REVIEW'
                : inventoryBlock(data, managed, preview.held, Date.now());
    } catch {
        data.reason = 'CHECK_FAILED';
    }
    return data;
}
