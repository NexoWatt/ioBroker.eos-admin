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
    for (const reason of ['NO_INSTALLER', 'NO_PACKAGEKIT', 'NO_BACKEND', 'NOT_AUTHORIZED', 'MANUAL_REVIEW', 'INDEX_STALE', 'BUSY', null]) {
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

test('selected scope is held by the server through confirmation and the second APT preview', async () => {
    for (const selection of ['node', 'security', 'npm', 'all']) {
        const scopes = [];
        const service = new EosSystemUpdates({
            permitted: allow, log() {},
            inspect: async (_, selected) => { scopes.push(selected); return input(); },
            bridge: async (_, __, permit) => permit && await permit() ? { completion: Promise.resolve('SUCCESS') } : 'READY',
        });
        const signal = new AbortController().signal;
        const plan = await service.check(allow, signal, binding, selection);
        assert.equal(plan.selection, selection);
        const result = await service.start(plan.planId, allow, signal, binding);
        assert.equal(result.selection, selection);
        assert.equal(result.state, 'submitted');
        assert.deepEqual(scopes, [selection, selection]);
    }
});

test('summary is coalesced, excludes package details and never prepares or authorizes installation', async () => {
    const f = fixture();
    f.data.packages.push({ name:'nodejs:arm64', arch:'arm64', version:'24.24.0-1', installed:'24.22.1-1', security:false });
    f.data.packages.push({ name:'new-lib', arch:'all', version:'1.0', installed:'neu', security:false });
    for (let i=0; i<10; i++) assert.equal(f.service.summary().state, 'checking');
    await new Promise(resolve => setImmediate(resolve));
    const summary = f.service.summary();
    assert.deepEqual(summary, { state:'available', checkedAt:summary.checkedAt, count:2, securityCount:1,
        nodeAvailable:true, npmAvailable:false, rebootRequired:false });
    assert.equal(f.counter.scans, 1);
    assert.equal(f.counter.handovers, 0);
    assert.equal(f.service.busy, false);
    const plan = await f.check();
    assert.equal(f.service.summary().state,'available');
    assert.equal((await f.start(plan.planId)).state, 'submitted');
    assert.equal(f.service.summary().state, 'installing');
    f.job.resolve('UNKNOWN');
    await f.job.promise;
    assert.equal(f.service.summary().state,'unconfirmed');
});

test('a late read cannot replace a newer admin check and stale metadata never presents a clean host', async () => {
    const pending = Promise.withResolvers();
    let first = true;
    const service = new EosSystemUpdates({ permitted:allow, log() {}, inspect: async signal => {
        if (first) { first = false; return pending.promise; }
        assert.equal(signal.aborted,false);
        return {...input(), reason:'INDEX_STALE'};
    } });
    assert.equal(service.summary().state,'checking');
    const view = await service.check(allow, new AbortController().signal, binding);
    assert.equal(view.reason,'INDEX_STALE');
    pending.resolve({...input(), packages:[]});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(service.summary().state, 'stale');
    service.stop();
    assert.equal(service.summary().state, 'unknown');
});

test('refresh is a separate, rate-limited maintenance action. It retires plans and checks rights again', async () => {
    const job=Promise.withResolvers(), signal=new AbortController().signal;
    const logs=[];
    let valid=true, submissions=0;
    const service = new EosSystemUpdates({
        inspect: async () => input(), supported:allow, permitted:allow, log:event=>logs.push(event),
        bridge:async ()=>'READY',
        refresh: async (_, permit) => {
            if (!await permit()) throw new Error('UPDATE_AUTH');
            submissions++;
            return {completion:job.promise};
        },
    });
    const { planId } = await service.check(allow, signal, binding);
    await assert.rejects(service.refresh(async () => { const result=valid;valid=false;return result; }, signal), /UPDATE_AUTH/);
    assert.equal(submissions,0);
    await assert.rejects(service.start(planId, allow, signal, binding), /PLAN_EXPIRED/);
    assert.equal((await service.refresh(allow,signal)).state, 'refreshing');
    assert.equal(service.summary().state,'refreshing');
    await assert.rejects(service.check(allow,signal,binding), /UPDATE_BUSY/);
    job.resolve('SUCCESS');
    await job.promise;
    await assert.rejects(service.refresh(allow,signal), /UPDATE_BUSY/);
    assert.deepEqual(logs,['INDEX_SUBMITTED','INDEX_SUCCESS']);
    assert.equal(service.busy,false);
    assert.equal(submissions,1);
});

test('24 November stale index → December refresh → new Node preview → separate install confirmation', async () => {
    const signal = new AbortController().signal;
    for (const updated of [false, true]) {
        let fresh = false, installs = 0, previews = 0;
        const job = Promise.withResolvers();
        const service = new EosSystemUpdates({
            supported: allow, permitted: allow, log() {},
            inspect: async (_, selection) => ({
                ...input(), nodeVersion: '24.22.3',
                indexAt: fresh ? Date.parse('2026-12-18T12:23Z') : Date.parse('2026-11-24T18:43Z'),
                reason: fresh ? null : 'INDEX_STALE',
                packages: selection === 'node' && fresh ? [
                    { name:'nodejs', arch:'arm64', installed:'24.22.3-1', version:'24.24.0-1', security:false },
                ] : [],
            }),
            refresh: async (_, permit) => {
                assert.equal(await permit(), true);
                return { completion: job.promise };
            },
            bridge: async (rows, _, permit) => {
                assert.equal(rows[0].name, 'nodejs');
                if (!permit) { previews++; return 'READY'; }
                assert.equal(await permit(), true);
                installs++;
                return { completion: Promise.resolve('SUCCESS') };
            },
        });
        const check = () => service.check(allow, signal, binding, 'node');
        assert.equal((await check()).reason, 'INDEX_STALE');
        assert.equal((await service.refresh(allow, signal)).state, 'refreshing');
        fresh = updated;
        job.resolve('SUCCESS');
        await job.promise;
        assert.equal(previews, 0);
        assert.equal(installs, 0);
        const plan = await check();
        assert.equal(installs, 0);
        if (updated) {
            assert.equal(plan.state, 'ready');
            assert.equal(previews, 1);
            assert.equal((await service.start(plan.planId, allow, signal, binding)).state, 'submitted');
            assert.equal(installs, 1);
        } else {
            assert.equal(plan.reason, 'INDEX_STALE');
            assert.equal(plan.planId, null);
            assert.equal(previews, 0);
        }
    }
});

test('unknown or unreadable OS cannot refresh. No APT simulation is required for a supported refresh', async () => {
    for (const [supported, reason] of [[async () => false, 'UNSUPPORTED'],
        [async () => { throw new Error('IO'); }, 'CHECK_FAILED'], [allow, 'NOT_AUTHORIZED']]) {
        let called = 0;
        const service = new EosSystemUpdates({
            supported, permitted: allow, log() {}, inspect: async () => assert.fail('unnecessary simulation'),
            refresh: async () => { called++; return 'NOT_AUTHORIZED'; },
        });
        assert.equal((await service.refresh(allow, new AbortController().signal)).reason, reason);
        assert.equal(called, reason === 'NOT_AUTHORIZED' ? 1 : 0);
    }
});

test('a different selection is immediately checkable and a successful refresh cannot clear a lost install result', async () => {
    const signal = new AbortController().signal;
    const service = new EosSystemUpdates({
        supported: allow, permitted: allow, log() {}, inspect: async () => input(),
        bridge: async (_, __, permit) => permit && await permit() ? { completion: Promise.resolve('UNKNOWN') } : 'READY',
        refresh: async (_, permit) => await permit() ? { completion: Promise.resolve('SUCCESS') } : 'NOT_AUTHORIZED',
    });
    const previous = await service.check(allow, signal, binding);
    const scoped = await service.check(allow, signal, binding, 'security');
    await assert.rejects(service.check(allow, signal, binding, 'security'), /BUSY/);
    await assert.rejects(service.start(previous.planId, allow, signal, binding), /PLAN_EXPIRED/);
    await service.start(scoped.planId, allow, signal, binding);
    assert.equal(service.summary().state, 'unconfirmed');
    await service.refresh(allow, signal);
    assert.equal(service.summary().state, 'unconfirmed');
    assert.equal((await service.check(allow, signal, binding)).reason, 'MANUAL_REVIEW');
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
    let argumentsPassed;
    mod.require = id => id === './eosAptInventory' ? {} : id === 'node:child_process' ? {
        spawn(program, args, options) {
            assert.equal(program, '/usr/bin/python3');
            assert.deepEqual(args.slice(0, 2), ['-I', '-B']);
            assert.match(args[2], /eos-packagekit\.py$/);
            assert.equal(options.shell, false);
            argumentsPassed = args.slice(3);
            return child;
        },
    } : original(id);
    mod._compile('const process = {platform:"linux", getuid:()=>1000};\n' +
        ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: {
            module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        }}).outputText, filename);
    const request = new AbortController();
    return { child, request, written: () => written, args:()=>argumentsPassed,
        refresh: (auth, proof) => mod.exports.refreshPackageLists(request.signal,auth,proof),
        run: (auth, proof) => mod.exports.runPackageKit(input().packages, request.signal, auth,proof) };
}

const proof = { nonce: '0a'.repeat(32), signature: 'bc'.repeat(64) };
function signedFixture() {
    const calls = [];
    const signal = new AbortController().signal;
    const service = new EosSystemUpdates({
        inspect: async () => input(), permitted: allow, supported: allow, log: () => {},
        async challenge() { return { mode: 'signed', nonce: proof.nonce }; },
        async bridge(rows, unused, authorize, evidence) {
            if (!authorize) return 'READY';
            assert.equal(await authorize(), true);
            calls.push(['install', evidence]);
            return { completion: Promise.resolve('SUCCESS') };
        },
        async refresh(unused, authorize, evidence) {
            assert.equal(await authorize(), true);
            calls.push(['refresh', evidence]);
            return { completion: Promise.resolve('SUCCESS') };
        },
    });
    return {service, calls, signal};
}

test('signed confirmation belongs to the reviewed plan, session and action, then expires on use', async () => {
    const {service, calls, signal} = signedFixture();
    const {planId} = await service.check(allow, signal, binding);
    await assert.rejects(service.challenge('install', planId, allow, signal, 'other'), /PLAN_EXPIRED/);
    await assert.rejects(service.challenge('refresh', planId, allow, signal, binding), /PLAN_EXPIRED/);
    assert.deepEqual(await service.challenge('install', planId, allow, signal, binding), {mode:'signed', nonce:proof.nonce});
    assert.equal((await service.challenge('install', planId, allow, signal, binding)).reason, 'BUSY');
    await assert.rejects(service.refresh(allow, signal, binding, proof), /PLAN_EXPIRED/);
    await assert.rejects(service.start(planId, allow, signal, binding), /PLAN_EXPIRED/);
    await assert.rejects(service.start(planId, allow, signal, binding, {...proof, nonce:'1'.repeat(64)}), /PLAN_EXPIRED/);
    assert.deepEqual(calls, []);
    assert.equal((await service.start(planId, allow, signal, binding, proof)).state, 'submitted');
    await assert.rejects(service.start(planId, allow, signal, binding, proof), /PLAN_EXPIRED/);
    assert.deepEqual(calls, [['install',proof]]);
});

test('signed cache refresh refuses a different session, expired authorization and stopped service', async () => {
    for (const reason of ['ok', 'expired', 'revoked', 'stopped']) {
        const {service, calls, signal} = signedFixture();
        if (reason === 'revoked') {
            let n = 0;
            await assert.rejects(service.challenge('refresh', null, async () => ++n === 1, signal, binding), /UPDATE_AUTH/);
        } else {
            await service.challenge('refresh', null, allow, signal, binding);
            await assert.rejects(service.refresh(allow,signal,'other',proof), /PLAN_EXPIRED/);
        }
        if (reason === 'expired') service.pending.deadline = 0;
        if (reason === 'stopped') service.stop();
        const sending = service.refresh(allow,signal,binding,proof);
        if (reason === 'ok') {
            assert.equal((await sending).state,'refreshing');
            assert.deepEqual(calls,[['refresh',proof]]);
        } else {
            await assert.rejects(sending, /UPDATE_(AUTH|PLAN_EXPIRED|BUSY)/);
            assert.deepEqual(calls,[]);
        }
    }
});

test('only stdin carries the signed proof and a separate renewed authorization permits CONFIRM', async () => {
    for (const method of ['refresh','run']) {
        const f = pipeFixture();
        const dispatch = f[method](allow,proof);
        assert.deepEqual(f.args(),[method === 'refresh' ? '--signed-refresh' : '--signed-install']);
        const lines = f.written().trim().split('\n').map(line => JSON.parse(line));
        assert.deepEqual(lines[0],proof);
        assert.equal(lines.length,method === 'refresh' ? 1 : 2);
        f.child.stdout.write('READY\n');
        const receipt = await dispatch;
        assert.match(f.written(),/\nCONFIRM\n$/);
        f.child.stdout.write('SUCCESS\n');
        f.child.emit('close',0);
        assert.equal(await receipt.completion,'SUCCESS');
    }
});

test('PackageKit refresh cannot accept package input and exposes specific host denials only', async () => {
    const f=pipeFixture();
    const accepted=f.refresh(allow);
    assert.deepEqual(f.args(),['--refresh-index']);
    assert.equal(f.written(),'');
    f.child.stdout.write('READY\n');
    const receipt=await accepted;
    assert.equal(f.written(),'CONFIRM\n');
    f.child.stdout.write('SUCCESS\n');
    f.child.emit('close',0);
    assert.equal(await receipt.completion,'SUCCESS');
    for (const reason of ['NO_PACKAGEKIT','PACKAGEKIT_SECURITY','NO_BACKEND','NOT_AUTHORIZED','host_details']) {
        const denied=pipeFixture();
        const pending=denied.run();
        assert.deepEqual(denied.args(),[]);
        denied.child.stdout.write(reason+'\n');
        denied.child.emit('close',0);
        assert.equal(await pending,reason==='host_details'?'CHECK_FAILED':reason);
    }
});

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
