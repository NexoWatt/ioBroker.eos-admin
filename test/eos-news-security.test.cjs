'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
assert.equal(typeof stripTypeScriptTypes, 'function', 'Release tests require a supported Node.js 22/24 version (or a supported Node.js version exposing stripTypeScriptTypes). Run node --version.');
const root = path.resolve(__dirname, '..');
const backend = require('../src/lib/eosNewsSecurity.js');
const ts = fs.readFileSync(path.join(root, 'src-admin/src/helpers/eosNewsSecurity.ts'), 'utf8');
const frontend = vm.runInNewContext(stripTypeScriptTypes(ts).replace('export function', 'function') + '\n({matchesObjectCount})');
const cases = [[4, '> 3', true], [3, '>= 3', true], [2, '<3', true], [2, '<= 2', true],
    [3, '== 3', true], [3, '=== 3', true], [3, '!= 4', true], [3, '!== 4', true],
    [3, '> 4', false], [4, '< 3', false], [3, '== 4', false], [3, '!= 3', false],
    [0, ' >= 0 ', true], [3, '>= 9007199254740992', false], [NaN, '> 0', false],
    ['3', '== 3', false], [-1, '> 0', false], [3, {}, false], [3, null, false],
    [3, '> -1', false], [3, '>= 03', false], [3, '>= 1.5', false], [3, '>= 1e0', false],
    [3, '>= 1 || true', false], [3, '; globalThis.eosAuditMarker = true; true', false],
    [3, '>= 1\n; throw 1', false], [3, '> ' + '1'.repeat(10000), false]];
test('backend and frontend compare data and reject executable/malformed conditions', () => {
    for (const [count, expression, expected] of cases) {
        assert.equal(backend.matchesObjectCount(count, expression), expected);
        assert.equal(frontend.matchesObjectCount(count, expression), expected);
    }
    assert.equal(globalThis.eosAuditMarker, undefined);
});
test('shipped Admin chunks have no subscriber or evaluator for provider news', () => {
    const dir = path.join(root, 'adminWww/assets');
    const files = fs.readdirSync(dir).filter(name => name.endsWith('.js'));
    assert.ok(files.some(name => /^bootstrap-/.test(name)), 'Missing admin bootstrap');
    for (const file of files) {
        const bundle = fs.readFileSync(path.join(dir, file), 'utf8');
        assert.doesNotMatch(bundle, /number-of-objects|\.info\.newsFeed|["'\x60]newsFeed["'\x60]|iobroker\.live\/repo\/news/, file);
    }
});
test('shipped adapter checks Node versions once per day without provider news, even after errors', async () => {
    const built = fs.readFileSync(path.join(root, 'build/main.js'), 'utf8');
    // Evaluate the emitted class against an isolated ioBroker boundary. No compiler or
    // development dependency is needed, and no startup handler is invoked.
    const module = { exports: {}, parent: {} };
    const sandbox = {
        module, exports: module.exports, __dirname: path.join(root, 'build'),
        process: { env: {}, version: 'v24.22.1' },
        require(name) {
            if (name === 'node:fs') return { readFileSync: () => '{"name":"iobroker.eos-admin"}' };
            if (name === 'node:os') return { platform: () => 'linux' };
            if (name.startsWith('node:')) return require(name);
            if (name === '@iobroker/adapter-core') return { Adapter: class { on() {} }, commonTools: {} };
            if (name === './lib/eosNewsSecurity') return backend;
            if (name === './lib/eosStateSubscriptions') return { installEosStateSubscriptions: () => ({}) };
            if (name === './lib/eosUiSessionRegistry') return require('../build/lib/eosUiSessionRegistry.js');
            return {};
        },
    };
    vm.runInNewContext(built, sandbox, { timeout: 5000, filename: 'build/main.js' });
    assert.equal(typeof module.exports, 'function');
    const instance = module.exports({});
    assert.equal(instance.registerNewsNotifications, undefined);
    assert.equal(instance.updateNews, undefined);
    assert.doesNotMatch(built, /iobroker\.live\/repo\/news|info\.news(?:ETag|Feed|LastId)|number-of-objects/);
    const tasks = [];
    let checks = 0, warnings = 0;
    let finish;
    const target = {
        log: { warn() { warnings++; } },
        setTimeout(fn, ms) { tasks.push({ fn, ms }); return tasks.length; },
        async checkNodeJsVersion() {
            checks++;
            if (checks === 1) throw new Error('test outage');
            if (checks === 3) await new Promise(resolve => { finish = resolve; });
        },
    };
    const flush = () => new Promise(resolve => setImmediate(resolve));
    const start = () => instance.startNodeVersionChecks.call(target);
    start();
    start();
    await flush();
    assert.equal(checks, 1);
    assert.equal(warnings, 1);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].ms, 24 * 3600000 + 1);
    tasks.shift().fn();
    await flush();
    assert.equal(checks, 2);
    assert.equal(tasks.length, 1);
    tasks.shift().fn();
    target.nodeVersionSchedule = 'stopped';
    finish();
    await flush();
    start();
    assert.equal(checks, 3);
    assert.equal(tasks.length, 0);
});
test('Node index validates bounded schema and strips unused data', () => {
    assert.throws(() => backend.validateNodeReleaseIndex({}), /SCHEMA/);
    assert.throws(() => backend.validateNodeReleaseIndex(new Array(5001)), /SCHEMA/);
    assert.deepEqual(backend.validateNodeReleaseIndex([{ version: 'v24.22.1', npm: '11.9.0', extra: 'discard' }, null,
        { version: {}, npm: '11.9.0' }, { version: 'v1.2.3', npm: 'bad' }]), [{ version: 'v24.22.1', npm: '11.9.0' }]);
    const source = fs.readFileSync(path.join(root, 'src/main.ts'), 'utf8');
    assert.match(source, /allowedHosts:\s*\['nodejs\.org'\],\s*maxBytes:\s*2_097_152,\s*budgetMs:\s*5000/);
    assert.ok(!source.includes('axios'));
});
