'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {DeviceRuntime} = require('../lib/deviceRuntime');
const {templates} = require('../lib/templates.json');

const snapshot = (val, ts, patch = {}) => ({val, ts, ack: true, q: 0, ...patch});
async function fixture(kind, values) {
    const template = templates.find(item => item.id === 'evcs.alfen.ng9xx.ace.' + kind + '.modbusTcp');
    const id = kind === 'station' ? 'sCN_MAX_CURRENT' : 'sET_CHARGING_CURRENT';
    const database = new Map();
    const writes = [];
    const adapter = {
        log: {info() {}, warn() {}, debug() {}, error() {}},
        getStateAsync: async key => database.get(key) ?? null,
        setStateAsync: async (key, state) => database.set(key, {...state, ts: Date.now()}),
        setObjectNotExistsAsync: async () => {},
        extendObjectAsync: async () => {},
        getObjectAsync: async () => null,
    };
    const runtime = new DeviceRuntime(adapter, {id: 'local', templateId: template.id, protocol:'modbusTcp'}, template, {});
    for (const [key, state] of Object.entries(values)) {
        const path = key === 'memory' ? runtime._setpointMemoryRelId(id) : runtime._aliasRelId(key);
        database.set(path, state);
    }
    await runtime.initObjects();
    runtime._restoreCfg = runtime._getRestoreSetpointsConfig();
    runtime._restoreDpIds = new Set(runtime._restoreCfg.dpIds);
    runtime._connOk = true;
    runtime.driver = {writeDatapoint: async (dp, val) => { writes.push([dp.id, val]); }};
    return {runtime, database, id, writes};
}

for (const kind of ['socket1', 'socket2', 'station']) {
    for (const current of [0, 16]) test('Alfen ' + kind + ' resumes the acknowledged ' + current + ' A choice after restart', async () => {
        const now = Date.now() - 1000;
        const f = await fixture(kind, {
            'ctrl.currentLimitA': snapshot(current, now), 'ctrl.run': snapshot(current > 0, now),
            'ctrl.chargeEnable': snapshot(current > 0, now), memory: snapshot(current ? 0 : 16, now - 86400000),
        });
        await f.runtime._restoreSetpointsOnce('reconnect');
        assert.deepEqual(f.writes, [], 'independent reconnect must never resend last-day memory');
        await f.runtime._seedSetpointKeepaliveFromCommandAliases();
        assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), current);
        assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.currentLimitA')).val, current);
        assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.run')).val, current > 0);
        assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.chargeEnable')).val, current > 0);
    });
}

test('Alfen never turns a missing, conflicting or unconfirmed command into a new setpoint', async () => {
    const now = Date.now() - 1000;
    for (const signals of [
        {},
        {'ctrl.currentLimitA':snapshot(16,now), 'ctrl.run':snapshot(false,now)},
        {'ctrl.currentLimitA':snapshot(16,now), 'ctrl.run':snapshot(false,now+1,{ack:false})},
        {'ctrl.currentLimitA':snapshot(16,now,{q:0x40})},
        {'ctrl.currentLimitA':snapshot(16,now+60000)},
        {'ctrl.currentLimitA':snapshot(16,0)},
        {'ctrl.currentLimitA':snapshot('16 A',now)},
        {'ctrl.currentLimitA':snapshot(100,now)},
        {'ctrl.currentLimitA':snapshot(16,now-86400000)},
    ]) {
        const f = await fixture('socket1', {...signals, memory:snapshot(20,now-86400000)});
        await f.runtime._seedSetpointKeepaliveFromCommandAliases();
        await f.runtime._restoreSetpointsOnce('reconnect');
        assert.equal(f.runtime._lastCommandedValueByDpId.has(f.id), false, JSON.stringify(signals));
        assert.deepEqual(f.writes, [], JSON.stringify(signals));
    }
});

test('Alfen uses the newest confirmed current or release, including versioned aliases', async () => {
    const now = Date.now() - 1000;
    for (const [current, release, expected] of [[16,false,0], [16,true,16]]) {
        const f = await fixture('socket1', {'ctrl.currentLimitA':snapshot(current,now-100),
            'v1.ctrl.run':snapshot(release,now), 'ctrl.run':snapshot(!release,now-300)});
        await f.runtime._seedSetpointKeepaliveFromCommandAliases();
        assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), expected);
    }
});

test('a new device command arriving while restart reads are pending wins', async () => {
    const f = await fixture('socket1', {'ctrl.currentLimitA':snapshot(16,Date.now()-1000)});
    const read = f.runtime.adapter.getStateAsync;
    f.runtime.adapter.getStateAsync = async key => {
        f.runtime._lastCommandedValueByDpId.set(f.id, 0);
        return read(key);
    };
    await f.runtime._seedSetpointKeepaliveFromCommandAliases();
    assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), 0);
    assert.deepEqual(f.writes, []);
});

test('older saved settings require fresh matching readback from this device generation', async () => {
    const now = Date.now() - 100;
    const signal = {'ctrl.currentLimitA':snapshot(16, now - 86400000)};
    for (const [kind, readback, expected] of [
        ['socket1', {at:now, values:{aCTUAL_APPLIED_MAX_CURRENT:16, sETPOINT_ACCOUNTED_FOR:1}}, 16],
        ['socket1', {at:now, values:{aCTUAL_APPLIED_MAX_CURRENT:0, sETPOINT_ACCOUNTED_FOR:1}}, undefined],
        ['socket1', {at:now, values:{aCTUAL_APPLIED_MAX_CURRENT:16, sETPOINT_ACCOUNTED_FOR:0}}, undefined],
        ['socket1', {at:now-86400000, values:{aCTUAL_APPLIED_MAX_CURRENT:16, sETPOINT_ACCOUNTED_FOR:1}}, undefined],
        ['station', {at:now, values:{sCN_MAX_CURRENT_ENABLE:1, sCN_ACTUAL_MAX_CURRENT_L1:16,
            sCN_ACTUAL_MAX_CURRENT_L2:16, sCN_ACTUAL_MAX_CURRENT_L3:16}}, 16],
        ['station', {at:now, values:{sCN_MAX_CURRENT_ENABLE:1, sCN_ACTUAL_MAX_CURRENT_L1:16}}, undefined],
    ]) {
        const f = await fixture(kind, signal);
        await f.runtime._seedSetpointKeepaliveFromCommandAliases(readback);
        assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), expected);
        assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.currentLimitA')).val, 16);
    }
});

test('a transport loss fences Alfen current memory and queued writes before the next connection', async () => {
    const now = Date.now() - 1000;
    const f = await fixture('socket1', {'ctrl.currentLimitA':snapshot(16,now)});
    await f.runtime._seedSetpointKeepaliveFromCommandAliases();
    assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), 16);
    f.runtime._writeQueue.set(f.id, {deviceValue:16});
    await f.runtime._setError(Object.assign(new Error('connection lost'), {code:'ECONNRESET'}));
    assert.equal(f.runtime._lastCommandedValueByDpId.has(f.id), false);
    assert.equal(f.runtime._writeQueue.has(f.id), false);
    assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.currentLimitA')).val, 16);
    f.database.set(f.runtime._aliasRelId('ctrl.run'), snapshot(false,Date.now()));
    await f.runtime._seedSetpointKeepaliveFromCommandAliases();
    assert.equal(f.runtime._lastCommandedValueByDpId.get(f.id), 0);
});

for (const desired of [0,16]) test('device start and first watchdog refresh respect the confirmed ' + desired + ' A', async t => {
    const now = Date.now() - 1000;
    const old = desired > 0 ? 0 : 16;
    const f = await fixture('socket1', {
        'ctrl.currentLimitA':snapshot(desired,now), 'ctrl.run':snapshot(desired>0,now), 'ctrl.chargeEnable':snapshot(desired>0,now),
        memory:snapshot(old,now-86400000),
    });
    let wrote;
    const firstWrite = new Promise(resolve => { wrote = resolve; });
    f.runtime._connOk = false;
    f.runtime._createDriver = () => ({
        readDatapoints: async () => ({aCTUAL_APPLIED_MAX_CURRENT:desired, sETPOINT_ACCOUNTED_FOR:1}),
        writeDatapoint: async (dp, amps) => { f.writes.push([dp.id, amps]); wrote(); },
        disconnect: async () => {},
    });
    t.after(() => f.runtime.stop());
    await f.runtime.start();
    let timer;
    try {
        await Promise.race([firstWrite, new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('no confirmed current refresh')), 10000);
        })]);
    } finally { clearTimeout(timer); }
    assert.deepEqual(f.writes[0], [f.id,desired]);
    assert.ok(f.writes.every(([,value]) => value === desired));
});

test('a fresh plant limit of 8 A supersedes restart replay of a 15-second-old 16 A request', async t => {
    const old = Date.now() - 15000;
    const f = await fixture('socket1', {'ctrl.currentLimitA':snapshot(16,old), 'ctrl.run':snapshot(true,old),
        'ctrl.chargeEnable':snapshot(true,old), memory:snapshot(16,old)});
    f.runtime._connOk = false;
    f.runtime._createDriver = () => ({
        readDatapoints: async () => ({aCTUAL_APPLIED_MAX_CURRENT:8, sETPOINT_ACCOUNTED_FOR:1}),
        writeDatapoint: async (dp, val) => { f.writes.push([dp.id,val]); },
        disconnect: async () => {},
    });
    t.after(() => f.runtime.stop());
    await f.runtime.start();
    await new Promise(resolve => setTimeout(resolve,2250)); // includes both restore timers
    assert.equal(f.runtime._lastCommandedValueByDpId.has(f.id), false);
    assert.deepEqual(f.writes, []);
    assert.equal(f.database.get(f.runtime._aliasRelId('ctrl.currentLimitA')).val,16);
});
