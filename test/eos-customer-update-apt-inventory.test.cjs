/* Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
// The inventory runs against synthetic Linux paths and command results only.
// No child process, repository access or host changes are needed for these tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { promisify } = require('node:util');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../src/lib/eosAptInventory.ts');
const { parseAptPreview, inventoryBlock } = require('tsx/cjs/api').require(filename, __filename);
const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

const empty = '0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.';
const one = '1 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.';
const node = 'Inst nodejs [24.22.1-1nodesource1] (24.24.0-1nodesource1 Node Source:nodistro [arm64])';
const npm = 'Inst npm [11.19.1+ds-1] (11.19.2+ds-1 Debian:13/stable [all])';
const debian = [
    'Reading package lists...',
    '2 upgraded, 1 newly installed, 0 to remove and 0 not upgraded.',
    'Inst openssl [3.0.17-1~deb12u1] (3.0.17-1~deb12u2 Debian-Security:12/oldstable-security [amd64])',
    'Inst libssl3:amd64 [3.0.17-1~deb12u1] (3.0.17-1~deb12u2 Debian:12/oldstable [amd64]) [openssl:amd64 ]',
    'Inst ca-certificates (20250419 Debian:12/oldstable [all])',
    'Conf ca-certificates (20250419 Debian:12/oldstable [all])',
].join('\n');

test('Debian preview distinguishes new packages, security origin and multiarch, sorted deterministically', () => {
    assert.deepEqual(parseAptPreview(debian), {
        held: false,
        packages: [
            { name: 'ca-certificates', arch: 'all', installed: 'neu', version: '20250419', security: false },
            { name: 'libssl3:amd64', arch: 'amd64', installed: '3.0.17-1~deb12u1', version: '3.0.17-1~deb12u2', security: false },
            { name: 'openssl', arch: 'amd64', installed: '3.0.17-1~deb12u1', version: '3.0.17-1~deb12u2', security: true },
        ],
    });
    assert.deepEqual(parseAptPreview(empty), { held: false, packages: [] });
    assert.deepEqual(parseAptPreview(empty.replace('0 not upgraded', '3 not upgraded')), { held: true, packages: [] });
    const securityOnly = debian.replace('Debian-Security:12/oldstable-security', 'Debian-Security:12/oldstable');
    assert.equal(parseAptPreview(securityOnly).packages.find(pkg => pkg.name === 'openssl').security, true);
});

test('non-root apt-get simulation can include notes, multiple origins, epochs and dependency annotations', () => {
    // Representative rows from a local Ubuntu WSL simulation, with totals reduced to those two rows.
    const preview = parseAptPreview([
        'NOTE: This is only a simulation!',
        '      apt-get needs root privileges for real execution.',
        '1 upgraded, 1 newly installed, 0 to remove and 0 not upgraded.',
        'Inst libsystemd0 [259.5-0ubuntu3.4] (259.9-0ubuntu0.1 Ubuntu:26.04/resolute-updates [amd64]) [systemd:amd64 ]',
        'Inst libllvm22 (1:22.1.2-1ubuntu1 Ubuntu:26.04/resolute, Ubuntu:26.04/resolute-updates [amd64])',
    ].join('\n'));
    assert.equal(preview.packages.length, 2);
    assert.equal(preview.packages[0].version, '1:22.1.2-1ubuntu1');
    assert.equal(preview.held, false);
});

test('untrusted, incomplete, duplicate, contradictory and oversized APT plans fail closed', () => {
    for (const bad of [
        '', node, one, empty + '\n' + empty, empty + '\n' + node,
        one.replace('0 to remove', '1 to remove') + '\n' + node,
        one.replace('1 upgraded, 0 newly', '0 upgraded, 1 newly') + '\n' + node,
        one.replace('1 upgraded', '2 upgraded') + '\n' + node + '\n' + node,
        ...['Remv nodejs [24.22.1]', 'Purg npm', 'W: partial index', 'E: broken dependencies', 'Err: failed',
            'WARNING: not authenticated', 'x'.repeat(8193)].map(row => empty + '\n' + row),
        ...['Inst nodejs', node.replace('nodejs', '-o'), node.replace('nodejs', 'nodejs:amd64'),
            node.replace('24.24.0', '24.22.1'), node.replace('24.24.0', 'bad'), node.replace('24.22.1', 'bad'),
            node.replace('nodejs', 'a;b')].map(row => one + '\n' + row),
    ]) assert.throws(() => parseAptPreview(bad), /APT_/, bad.slice(0, 100));
    const many = count => [one.replace('1 upgraded', count + ' upgraded'),
        ...Array.from({ length: count }, (_, n) => node.replace('nodejs', 'package-' + n))].join('\n');
    assert.equal(parseAptPreview(many(256)).packages.length, 256);
    assert.throws(() => parseAptPreview(many(257)), /APT_/);
});

test('only fresh complete APT metadata can lead to confirmation', () => {
    const now = 1800000000000;
    const age = 48 * 60 * 60 * 1000;
    for (const indexAt of [null, 0, now - age - 1, now + 60001]) {
        assert.equal(inventoryBlock({ packages: [], indexAt }, true, false, now), 'INDEX_STALE');
    }
    assert.equal(inventoryBlock({ packages: [], indexAt: now - age }, true, false, now), null);
    assert.equal(inventoryBlock({ packages: [], indexAt: now }, true, true, now), 'MANUAL_REVIEW');
});

test('runtime packages require known ownership, matching installed versions and supported major lines', () => {
    const now = Date.now();
    const reason = (line, changes = {}, managed = true) => inventoryBlock({
        ...parseAptPreview(one + '\n' + line), indexAt: now, nodeVersion: '24.22.1', npmVersion: '11.19.1',
        npmSource: 'bundled', ...changes,
    }, managed, false, now);
    assert.equal(reason(node), null);
    assert.equal(reason(node.replace('24.22.1', '22.23.4').replace('24.24.0', '22.24.0'), { nodeVersion: '22.23.4' }), null);
    assert.equal(reason(node.replace('nodejs', 'nodejs:arm64').replace('24.24.0', '26.1.0')), 'NODE_INCOMPATIBLE');
    assert.equal(reason(node.replace('24.24.0', '24.22.0')), 'NODE_INCOMPATIBLE');
    assert.equal(reason(node.replace('24.22.1', '22.23.1').replace('24.24.0', '22.23.3'), { nodeVersion: '22.23.1' }), 'NODE_INCOMPATIBLE');
    assert.equal(reason(node, { nodeVersion: '24.21.1' }), 'EXTERNAL_RUNTIME');
    assert.equal(reason(node, { npmVersion: null }), 'EXTERNAL_RUNTIME');
    assert.equal(reason(node, {}, false), 'EXTERNAL_RUNTIME');
    assert.equal(reason(node, { npmSource: 'external' }), 'EXTERNAL_RUNTIME');
    assert.equal(reason(npm, { npmSource: 'separate' }), null);
    assert.equal(reason(npm), 'EXTERNAL_RUNTIME');
    assert.equal(reason(npm, { npmSource: 'separate', npmVersion: null }), 'EXTERNAL_RUNTIME');
    assert.equal(reason(npm.replace('11.19.2', '12.0.0'), { npmSource: 'separate' }), 'MANUAL_REVIEW');
    assert.equal(reason(npm.replace('11.19.2', '11.18.0'), { npmSource: 'separate' }), 'MANUAL_REVIEW');
});

// An isolated module avoids replacing globals, real process credentials or filesystem functions.
async function inspect(overrides = {}) {
    const now = Date.now() - 60000;
    const calls = [];
    const cli = overrides.cli ?? '/usr/lib/node_modules/npm/bin/npm-cli.js';
    const index = { isFile: () => true, size: 1024, mode: 0o644, uid: 0, mtimeMs: overrides.indexAt ?? now };
    const mockProcess = {
        platform: 'linux', getuid: () => overrides.uid ?? 1001, execPath: overrides.nodePath ?? '/usr/bin/node',
        env: { PATH: '/usr/bin:/bin' }, versions: { node: '24.22.1' },
    };
    const io = {
        async readFile(name) {
            if (name === '/etc/os-release') return 'NAME=Linux\nID=' + (overrides.id ?? 'debian') + '\n';
            if (name === path.posix.resolve(cli, '../../package.json')) {
                return JSON.stringify({ version: overrides.npmVersion ?? '11.19.1' });
            }
            throw new Error('unexpected read');
        },
        async stat(name) {
            if (name === '/proc/self/exe') return { dev: 1, ino: 11 };
            if (name === '/usr/bin/node') return { dev: 1, ino: overrides.replaced ? 12 : 11 };
            if (name === '/run/reboot-required' && overrides.reboot) return {};
            if (name === '/var/lib/apt/periodic/update-success-stamp' && !overrides.noStamp) {
                return { ...index, ...overrides.stamp };
            }
            if (name.startsWith('/var/lib/apt/lists/') && name.endsWith('_InRelease')) {
                return { ...index, ...overrides.files?.[path.posix.basename(name)] };
            }
            if (name === path.posix.resolve(cli, '../../package.json')) {
                return { size: 1024, mode: overrides.mode ?? 0o644, uid: overrides.ownerUid ?? 0, isFile: () => true };
            }
            throw new Error('not found');
        },
        async readdir() { return overrides.lists ?? ['deb.debian.org_debian_dists_trixie_InRelease']; },
        async realpath(name) { return name === '/usr/bin/npm' ? cli : name; },
    };
    const execFile = () => { throw new Error('unexpected process'); };
    execFile[promisify.custom] = async (file, args, options) => {
        calls.push({ file, args, options });
        if (file === '/usr/bin/dpkg-query') {
            const stdout = 'nodejs: /usr/bin/node\n' + (overrides.owner ?? 'nodejs') + ': ' + (overrides.reportedCli ?? cli) + '\n';
            return { stdout, stderr: overrides.dpkgWarning ?? '' };
        }
        if (file === '/usr/bin/apt-get') return { stdout: overrides.stdout ?? one + '\n' + node, stderr: overrides.stderr ?? '' };
        throw new Error('unexpected executable');
    };
    const loaded = new Module(filename, module);
    loaded.filename = filename;
    loaded.host = mockProcess;
    const modules = new Map([
        ['node:child_process', { execFile }], ['node:fs/promises', io], ['node:path', path.posix],
        ['node:util', require('node:util')], ['semver', require('semver')],
    ]);
    loaded.require = name => {
        if (!modules.has(name)) throw new Error('unexpected test dependency ' + name);
        return modules.get(name);
    };
    loaded._compile('"use strict"; const process = module.host;\n' + source, filename);
    const signal = new AbortController().signal;
    const result = await loaded.exports.inspectApt(signal);
    return { result, calls, signal };
}

test('Debian and Raspberry Pi OS only use a local simulation, distinguishing bundled and standalone npm', async () => {
    const deb = await inspect({ reboot: true });
    assert.equal(deb.result.reason, null);
    assert.equal(deb.result.rebootRequired, true);
    assert.equal(deb.result.npmSource, 'bundled');
    assert.equal(deb.result.npmVersion, '11.19.1');
    const pi = await inspect({ id: '"raspbian"', owner: 'npm', cli: '/usr/share/nodejs/npm/bin/npm-cli.js',
        stdout: one + '\n' + npm.replace('Debian:13/stable', 'Raspbian:13/trixie') });
    assert.equal(pi.result.reason, null);
    assert.equal(pi.result.npmSource, 'separate');
    assert.equal(pi.result.packages[0].name, 'npm');
    for (const { calls, signal } of [deb, pi]) {
        assert.deepEqual(calls.map(call => call.file), ['/usr/bin/dpkg-query', '/usr/bin/apt-get']);
        assert.deepEqual(calls[1].args, ['--simulate', '--no-remove', '--with-new-pkgs', 'upgrade']);
        for (const { options } of calls) {
            assert.equal(options.shell, false);
            assert.equal(options.env.LC_ALL, 'C');
            assert.equal(options.signal, signal);
            assert.ok(options.timeout > 0 && options.timeout <= 8000);
            assert.ok(options.maxBuffer > 0 && options.maxBuffer <= 1024 * 1024);
        }
    }
});

test('root and unsupported hosts skip commands. Suspicious runtimes and uncertain simulations block installation', async () => {
    for (const overrides of [{ uid: 0 }, { id: 'ubuntu' }, { id: 'debian-other' }]) {
        const { result, calls } = await inspect(overrides);
        assert.equal(result.reason, 'UNSUPPORTED'); assert.deepEqual(calls, []);
    }
    for (const overrides of [{ owner: 'foreign' }, { cli: '/home/user/npm' }, { nodePath: '/opt/node/bin/node' },
        { mode: 0o666 }, { ownerUid: 1001 }, { reportedCli: '/usr/bin/not-npm' }, { dpkgWarning: 'W: ambiguous owner' },
        { npmVersion: 'unknown' }]) {
        assert.equal((await inspect(overrides)).result.reason, 'EXTERNAL_RUNTIME', JSON.stringify(overrides));
    }
    assert.equal((await inspect({ lists: [] })).result.reason, 'INDEX_STALE');
    assert.equal((await inspect({ replaced: true, stdout: empty })).result.reason, 'NODE_RESTART');
    assert.equal((await inspect({ stderr: 'W: partial index' })).result.reason, 'MANUAL_REVIEW');
    assert.equal((await inspect({ stdout: 'broken' })).result.reason, 'CHECK_FAILED');
});

test('only trusted success markers or bounded release lists count, and a fresh third-party feed cannot mask stale security data', async () => {
    const deb = 'deb.debian.org_debian_dists_trixie_InRelease';
    const sec = 'security.debian.org_debian-security_dists_trixie-security_InRelease';
    const extra = 'example.invalid_dists_stable_InRelease';
    const stale = Date.now() - 49 * 60 * 60 * 1000;
    const fixture = { lists: [deb, sec, extra], files: { [sec]: { mtimeMs: stale } } };
    assert.equal((await inspect({ ...fixture, noStamp: true })).result.reason, 'INDEX_STALE');
    assert.equal((await inspect({ ...fixture, stamp: { uid: 1000 } })).result.reason, 'INDEX_STALE');
    assert.equal((await inspect({ ...fixture, stamp: { mode: 0o666 } })).result.reason, 'INDEX_STALE');
    assert.equal((await inspect({ noStamp: true })).result.reason, null);
    assert.equal((await inspect({ stamp: { mtimeMs: stale } })).result.reason, 'INDEX_STALE');
    for (const file of [{ size: 0 }, { uid: 1000 }, { mode: 0o666 }, { isFile: () => false }]) {
        assert.equal((await inspect({ noStamp: true, files: { [deb]: file } })).result.reason, 'INDEX_STALE');
    }
    const lists = Array.from({ length: 65 }, (_, i) => i + '_InRelease');
    assert.equal((await inspect({ lists })).result.reason, 'INDEX_STALE');
});
