/* Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const Module = require('node:module');
const ts = require('typescript');
const filename = resolve(__dirname, '../src/lib/eosSystemUpdates.ts');
const { EosSystemUpdates } = require('tsx/cjs/api').require(filename, __filename);
const allow = async () => true;
const binding = 'a'.repeat(64);
const input = () => ({
    nodeVersion: '24.22.1', npmSource: 'bundled', npmVersion: '11.19.1', reason: null,
    indexAt: 12345, rebootRequired: false,
    packages: [{ name: 'openssl', arch: 'arm64', installed: '3.2.0', version: '3.2.1', security: true }],
});

function fixture() {
    const data = input(), events = [], request = new AbortController();
    const job = Promise.withResolvers();
    const counter = { scans: 0, handovers: 0, available: true, bridge: 'READY', effect: true };
    const service = new EosSystemUpdates({
        inspect: async () => { counter.scans++; return structuredClone(data); },
        permitted: async () => counter.available, log: event => events.push(event),
        async bridge(rows, signal, authorize) {
            assert.deepEqual(rows, data.packages);
            if (counter.bridge !== 'READY' || !authorize) return counter.bridge;
            if (!counter.effect) request.abort();
            if (!await authorize() || signal.aborted) throw new Error('UPDATE_AUTH');
            counter.handovers++;
            return { completion: job.promise };
        },
    });
    const check = () => service.check(allow, request.signal, binding);
    const start = (id, auth = allow, key = binding) => service.start(id, auth, request.signal, key);
    return { data, service, events, job, counter, check, start };
}

test('check is read only, plan is one-use and session-bound, installation has a separate receipt', async () => {
    const { check, start, counter, service, job, events } = fixture();
    const view = await check();
    assert.equal(view.state, 'ready');
    assert.match(view.planId, /^[0-9a-f]{48}$/);
    assert.equal(counter.handovers, 0);
    await assert.rejects(start(view.planId, allow, 'b'.repeat(64)), /PLAN_EXPIRED/);
    const dispatch = start(view.planId);
    await assert.rejects(start(view.planId), /UPDATE_BUSY/);
    assert.equal((await dispatch).state, 'submitted');
    assert.deepEqual(events, ['SUBMITTED']);
    assert.equal(counter.scans, 2);
    assert.equal(counter.handovers, 1);
    assert.equal(service.busy, true);
    await assert.rejects(check(), /UPDATE_BUSY/);
    job.resolve('SUCCESS');
    await job.promise;
    assert.equal(service.busy, false);
    assert.deepEqual(events, ['SUBMITTED', 'SUCCESS']);
    await assert.rejects(start(view.planId), /PLAN_EXPIRED/);
});

test('no plan for unavailable PackageKit, interrupted maintenance, stale lists or an empty preview', async () => {
    for (const reason of ['NO_INSTALLER', 'MANUAL_REVIEW', 'INDEX_STALE', 'BUSY', null]) {
        const f = fixture();
        if (reason === 'BUSY') f.counter.available = false;
        else if (reason === 'INDEX_STALE') f.data.reason = reason;
        else if (!reason) f.data.packages = [];
        else f.counter.bridge = reason;
        const result = await f.check();
        assert.equal(result.state, reason ? 'blocked' : 'current');
        assert.equal(result.reason, reason);
        assert.equal(result.planId, null);
        assert.equal(f.counter.handovers, 0);
    }
});

test('changed package, index or running Node.js invalidates confirmation before the effect', async () => {
    for (const change of [data => data.indexAt++, data => data.nodeVersion = '24.23.0',
        data => data.packages[0].version = '3.2.2', data => data.packages[0].arch = 'amd64']) {
        const f = fixture();
        const { planId } = await f.check();
        change(f.data);
        assert.equal((await f.start(planId)).reason, 'RECHECK');
        assert.equal(f.counter.handovers, 0);
        await assert.rejects(f.start(planId), /PLAN_EXPIRED/);
    }
});

test('cancel, lost admin, expiry and process stop fail closed even after a valid check', async t => {
    for (const kind of ['cancel', 'revoke', 'stop', 'expire']) {
        const f = fixture();
        const { planId, expiresAt } = await f.check();
        if (kind === 'cancel') f.counter.effect = false;
        if (kind === 'stop') f.service.stop();
        if (kind === 'expire') t.mock.method(Date, 'now', () => expiresAt + 1);
        let calls = 0;
        await assert.rejects(f.start(planId, async () => kind !== 'revoke' || ++calls === 1), /AUTH|PLAN_EXPIRED/);
        assert.equal(f.counter.handovers, 0);
        assert.equal(f.service.busy, false);
    }
});

// Intercept the executable at the child_process boundary. Even on Linux no real client is launched.
function pipeFixture() {
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.exitCode = null;
    let written = '';
    child.stdin.on('data', chunk => { written += chunk; });
    child.kill = () => { process.nextTick(() => child.emit('close', null)); return true; };
    const mod = new Module(filename, module);
    mod.filename = filename;
    const original = mod.require.bind(mod);
    mod.require = id => id === './eosAptInventory' ? {} : id === 'node:child_process' ? {
        spawn(program, args, options) {
            assert.equal(program, '/usr/bin/python3');
            assert.deepEqual(args.slice(0, 2), ['-I', '-B']);
            assert.match(args[2], /eos-packagekit\.py$/);
            assert.equal(options.shell, false);
            return child;
        },
    } : original(id);
    mod._compile('const process = {platform:"linux", getuid:()=>1000};\n' +
        ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: {
            module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        }}).outputText, filename);
    const request = new AbortController();
    return { child, request, written: () => written, run: auth => mod.exports.runPackageKit(input().packages, request.signal, auth) };
}

test('bridge sends just the preview, waits for READY and sends CONFIRM only after renewed authorization', async () => {
    const preview = pipeFixture();
    const pre = preview.run();
    preview.child.stdout.write('READY\n');
    preview.child.emit('close', 0);
    assert.equal(await pre, 'READY');
    assert.deepEqual(JSON.parse(preview.written()), [{name:'openssl', arch:'arm64', installed:'3.2.0', version:'3.2.1'}]);
    const start = pipeFixture();
    const gate = Promise.withResolvers();
    const result = start.run(() => gate.promise);
    start.child.stdout.write('REA');
    start.child.stdout.write('DY\n');
    assert.doesNotMatch(start.written(), /CONFIRM/);
    gate.resolve(true);
    const accepted = await result;
    assert.match(start.written(), /\nCONFIRM\n$/);
    start.request.abort();
    start.child.stdout.write('SUCCESS\n');
    start.child.emit('close', 0);
    assert.equal(await accepted.completion, 'SUCCESS');
});

test('missing permissions, revoked access, truncated output and interrupted updates never report success', async () => {
    const unavailable = pipeFixture();
    const check = unavailable.run();
    unavailable.child.stdout.write('NO_INSTALLER\n');
    unavailable.child.emit('close', 0);
    assert.equal(await check, 'NO_INSTALLER');
    const revoked = pipeFixture();
    const rejected = revoked.run(async () => false);
    revoked.child.stdout.write('READY\n');
    await assert.rejects(rejected, /UPDATE_AUTH/);
    assert.doesNotMatch(revoked.written(), /CONFIRM/);
    for (const line of ['SUCCESS', '', 'FAILED\n']) {
        const f = pipeFixture();
        const result = f.run(allow);
        f.child.stdout.write('READY\n');
        const accepted = await result;
        f.child.stdout.write(line);
        f.child.emit('close', 0);
        assert.equal(await accepted.completion, line === 'FAILED\n' ? 'FAILED' : 'UNKNOWN');
    }
});
