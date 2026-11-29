/** Copyright (c) 2026 NexoWatt. All rights reserved. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { GeneratorControlModule } = require('../ui/ems/modules/generator-control');
const { BhkwControlModule } = require('../ui/ems/modules/bhkw-control');

test('hosted prime mover controls address the selected device and retain the last accepted setting', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const token = await h.login('kunde');
    h.adapter.config.enableBhkwControl = true;
    h.adapter.config.enableGeneratorControl = true;
    for (const [kind, prefix] of [['bhkw', 'b'], ['generator', 'g']]) {
        h.adapter.config[kind] = { devices: [{ idx: 1, enabled: true }] };
        const set = (key, value) => h.request('/api/set', { token, method: 'POST', body: { scope: kind, key, value } });
        const state = key => h.states.get('eos-admin.0.' + kind + '.user.' + prefix + '1.' + key)?.val;
        for (const [raw, canonical] of [['aus', 'off'], ['auto', 'auto'], ['manuell', 'manual']]) {
            assert.equal((await set(prefix + '1.mode', raw)).status, 200);
            assert.equal(state('mode'), canonical);
        }
        for (const val of ['', null, {}, ['auto'], 'unknown']) assert.equal((await set(prefix + '1.mode', val)).status, 400);
        assert.equal(state('mode'), 'manual');
        assert.equal((await set(prefix + '0.mode', 'auto')).status, 400);
        assert.equal((await set(prefix + '1.command', 'on')).status, 200);
        assert.equal(state('command'), 'start');
        assert.equal((await set(prefix + '1.command', 'invalid')).status, 400);
        assert.equal(state('command'), 'start');
        assert.equal((await set(prefix + '1.command', 'off')).status, 200);
        assert.equal(state('command'), 'stop');
    }
});

function plant(kind, command, config = {}) {
    const id = kind === 'bhkw' ? 'b1' : 'g1';
    const base = `${kind}.devices.${id}`;
    const user = `${kind}.user.${id}`;
    const journal = `${base}.pulseResetPending`;
    const local = new Map(), foreign = new Map(), writes = [], timers = [];
    const state = val => ({ val, ts: Date.now(), lc: Date.now(), ack: true });
    local.set(`${user}.mode`, state('manual'));
    local.set(`${user}.command`, state(command));
    foreign.set('motor.running', state(command === 'stop'));
    const row = { enabled: true, idx: 1, commandType: 'pulse', startWriteId: 'motor.start', stopWriteId: 'motor.stop',
        runningReadId: 'motor.running', requireReadback: false, retryDelaySec: 1, commandTimeoutSec: 30, ...config };
    const adapter = {
        config: { [kind]: { devices: [row] } }, log: { warn() {} },
        async setObjectNotExistsAsync() {},
        async setStateAsync(key, value) { local.set(key, state(value)); },
        async getStateAsync(key) { return local.get(key) ?? null; },
        async getForeignStateAsync(key) { return foreign.get(key) ?? null; },
        async setForeignStateAsync(key, value) { writes.push([key, value]); foreign.set(key, state(value)); },
        _nwSetTimeout(callback) { timers.push(callback); },
    };
    const Module = kind === 'bhkw' ? BhkwControlModule : GeneratorControlModule;
    return { adapter, row, local, foreign, writes, timers, base, user, journal, state,
        async init() { const module = new Module(adapter, null); await module.init(); return module; } };
}

for (const kind of ['generator', 'bhkw']) {
    test(`${kind}: auto uses confirmed running feedback and requires an observed farm SoC even when debug aggregates show zero`, async () => {
        const p = plant(kind, '', { commandType: 'runLevel', runWriteId: 'motor.run', minRunMin: 0, minOffMin: 0,
            requireGridImportForAutoStart: false, gridImportStartW: 0 });
        p.local.set(p.user + '.mode', p.state('auto'));
        p.adapter._nwGetStorageControlAuthority = () => ({ selectedTopology: 'farm' });
        p.adapter._stageAActuatorOwnerById = Object.fromEntries(['motor.start', 'motor.stop', 'motor.run'].map(key =>
            [key, { activeOwners: [kind + '.' + (kind === 'generator' ? 'g1' : 'b1')] }]));
        p.local.set('storageFarm.totalSocOnline', p.state(0));
        p.local.set('storageFarm.totalSoc', p.state(0));
        p.local.set('storageFarm.controlSocPct', p.state(45));
        p.foreign.set('motor.running', p.state(true));
        const module = await p.init(); await module.tick();
        assert.equal(p.local.get(p.base + '.running').val, true);
        assert.equal(p.local.get(p.base + '.socPct').val, 45);
        assert.deepEqual(p.writes, []);

        p.local.set('storageFarm.controlSocPct', p.state(0));
        for (const invalid of [{ ack: false }, { q: 0x40 }, { ts: Date.now() + 60000 }, { ts: 0 }, { val: NaN }]) {
            p.foreign.set('motor.running', { ...p.state(false), ...invalid });
            await module.tick();
            assert.equal(p.local.get(p.base + '.runningFresh').val, false);
            assert.equal(p.local.get(p.base + '.running').val, true);
            assert.deepEqual(p.writes, []);
        }
        p.foreign.set('motor.running', p.state(false));
        for (const invalid of [{ val: null }, { val: -1 }, { val: '   ' }, { ack: false }, { q: 0x40 }, { ts: Date.now() + 60000 }]) {
            p.local.set('storageFarm.controlSocPct', { ...p.state(0), ...invalid });
            await module.tick();
            assert.equal(p.local.get(p.base + '.socFresh').val, false);
            assert.deepEqual(p.writes, []);
        }
        p.local.set('storageFarm.controlSocPct', p.state(0));
        await module.tick();
        assert.equal(p.local.get(p.base + '.socFresh').val, true);
        assert.deepEqual(p.writes, [['motor.run', true]]);
    });

    for (const command of ['start', 'stop']) {
        test(`${kind}: a restart during the ${command} pulse releases only that relay and does not replay the request`, async () => {
            const p = plant(kind, command);
            const originalRequest = p.local.get(`${p.user}.command`);
            const module = await p.init();
            assert.deepEqual(p.writes, []);
            await module.tick();
            assert.deepEqual(p.writes, [[`motor.${command}`, true]]);
            assert.equal(JSON.parse(p.local.get(p.journal).val).command, command);
            p.local.set(`${p.user}.command`, originalRequest); // Process died before acknowledging the request.
            p.adapter._nwShuttingDown = true;
            p.timers.shift()();
            await new Promise(resolve => setImmediate(resolve));
            p.adapter._nwShuttingDown = false;
            const restarted = await p.init();
            await restarted.tick();
            assert.deepEqual(p.writes, [[`motor.${command}`, true], [`motor.${command}`, false]]);
            assert.equal(p.local.get(p.journal).val, '');
            assert.equal(p.local.get(`${p.user}.command`).val, '');
            await p.init();
            assert.equal(p.writes.length, 2);
        });
    }
}
test('failed pulse persistence never energises the relay', async () => {
    const p = plant('generator', 'start');
    const module = await p.init();
    const store = p.adapter.setStateAsync.bind(p.adapter);
    p.adapter.setStateAsync = async (key, value) => {
        if (key === p.journal) throw new Error('state store unavailable');
        return store(key, value);
    };
    await module.tick();
    assert.deepEqual(p.writes, []);
});
test('a failed pulse reset is retried after restart and never energises a new mapping', async () => {
    const p = plant('generator', 'start');
    const original = await p.init(); await original.tick();
    const write = p.adapter.setForeignStateAsync.bind(p.adapter);
    p.adapter.setForeignStateAsync = async (key, value) => value === false ? false : write(key, value);
    p.timers.shift()();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(p.local.get(p.journal).val);
    p.row.startWriteId = 'different.device'; await p.init();
    assert.equal(p.writes.length, 1);
    p.row.startWriteId = 'motor.start'; p.adapter.setForeignStateAsync = write; await p.init();
    assert.deepEqual(p.writes, [['motor.start', true], ['motor.start', false]]);
    assert.equal(p.local.get(p.journal).val, '');
});
test('completed pulse leaves no restart write and preserves automatic settling while feedback catches up', async () => {
    const p = plant('bhkw', 'start', { requireReadback: true });
    const module = await p.init();
    await module.tick();
    p.timers.shift()();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(p.local.get(p.journal).val, '');
    const restarted = await p.init();
    const device = restarted.devices[0];
    const feedback = await restarted.operationalFeedback(device);
    await restarted.requestState(device, true, 'auto:low_soc', false, feedback.running);
    assert.equal(p.local.get(p.base+'.writeContractStatus').val, 'command-settle-wait');
    assert.deepEqual(p.writes, [['motor.start', true], ['motor.start', false]]);
});

test('an unsuccessful falling edge is retried in a later tick without restarting', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const p = plant('generator', 'stop');
    const module = await p.init();
    await module.tick();
    const write = p.adapter.setForeignStateAsync.bind(p.adapter);
    let rejected = 0;
    p.adapter.setForeignStateAsync = async (key, value) => {
        if (!value && !rejected++) throw new Error('temporary transport outage');
        return write(key, value);
    };
    p.timers.shift()();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(p.local.get(p.journal).val);
    await module.tick();
    assert.deepEqual(p.writes, [['motor.stop', true]]);
    t.mock.timers.tick(1100);
    await module.tick();
    assert.deepEqual(p.writes, [['motor.stop', true], ['motor.stop', false]]);
    assert.equal(p.local.get(p.journal).val, '');
    assert.equal(p.local.get(p.base+'.writeContractStatus').val, 'pulse-reset-complete');
});

for (const kind of ['generator', 'bhkw']) {
    test(kind + ': confirmed positive grid import is required when the installer selects import-only auto start', async () => {
        const p = plant(kind, '', { commandType: 'runLevel', runWriteId: 'motor.run', minOffMin: 0,
            requireGridImportForAutoStart: true, gridImportStartW: 0 });
        p.adapter._nwGetStorageControlAuthority = () => ({ selectedTopology: 'farm' });
        p.adapter._stageAActuatorOwnerById = { 'motor.run': { activeOwners: [kind + '.' + (kind === 'generator' ? 'g1' : 'b1')] } };
        p.local.set(p.user + '.mode', p.state('auto'));
        p.local.set('storageFarm.controlSocPct', p.state(10));
        const mod = await p.init();
        for (const netW of [-1000, 0]) {
            p.adapter._nvpFreshnessSnapshot = { usable: true, ts: Date.now(), netW };
            await mod.tick();
            assert.deepEqual(p.writes, []);
            assert.equal(p.local.get(p.base + '.reason').val, 'auto:start_blocked_grid_import');
        }
        p.adapter._nvpFreshnessSnapshot = { usable: true, ts: Date.now(), netW: 1 };
        await mod.tick();
        assert.deepEqual(p.writes, [['motor.run', true]]);
    });

    test(kind + ': an unreadable or unknown mode cannot replace a saved manual choice or run the automatic controller', async () => {
        const p = plant(kind, 'start', { commandType: 'runLevel', runWriteId: 'motor.run', minOffMin: 0 });
        p.adapter._nwGetStorageControlAuthority = () => ({ selectedTopology: 'farm' });
        p.adapter._stageAActuatorOwnerById = { 'motor.run': { activeOwners: [kind + '.' + (kind === 'generator' ? 'g1' : 'b1')] } };
        p.local.set('storageFarm.controlSocPct', p.state(10));
        const original = p.adapter.getStateAsync.bind(p.adapter);
        let unreadable = true;
        p.adapter.getStateAsync = async key => {
            if (key === p.user + '.mode' && unreadable) throw new Error('mode temporarily unavailable');
            return original(key);
        };
        const mod = await p.init();
        assert.equal(p.local.get(p.user + '.mode').val, 'manual');
        await mod.tick();
        assert.equal(p.local.get(p.user + '.command').val, 'start');
        assert.deepEqual(p.writes, []);
        unreadable = false;
        p.local.set(p.user + '.mode', p.state('invalid'));
        await mod.tick();
        assert.deepEqual(p.writes, []);
        assert.equal(p.local.get(p.user + '.command').val, 'start');
        p.local.set(p.user + '.mode', p.state('manual'));
        await mod.tick();
        assert.deepEqual(p.writes, [['motor.run', true]]);
        assert.equal(p.local.get(p.user + '.command').val, '');
    });
}
