'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { DatapointRegistry } = require('../ui/ems/datapoints');
const { resolveOcppRuntimeAlive, ocppConnectionConfirmed } = require('../ui/lib/ocpp-limit-feedback');

// Expose the shipped adapter class without starting listeners or physical devices.
const file = require.resolve('../ui/main.js');
const implementation = new Module(file, module);
implementation.filename = file;
implementation.paths = Module._nodeModulePaths(path.dirname(file));
implementation._compile(fs.readFileSync(file, 'utf8') + '\nmodule.exports = NexoWattVis;', file);
const Runtime = implementation.exports;

function fixture(config = {}) {
    const subscriptions = new Set();
    const logs = [];
    const owner = {
        namespace: 'eos-admin.3', config,
        log: Object.fromEntries(['silly', 'debug', 'info', 'warn', 'error'].map(level => [level, message => logs.push(message)])),
        async getForeignStateAsync() { return null; },
        async getForeignObjectAsync() { return null; },
        async subscribeForeignStatesAsync(id) { subscriptions.add(id); },
    };
    const runtime = new Runtime({ owner, bridge: {
        canWrite: () => false, resolveAccess() {}, getLicense: () => null, originAllowed: () => false,
    } });
    return { runtime, logs, subscriptions };
}

for (const retained of [false, true]) {
    test(`a lost worker or station event recovers from the original controller states (retained: ${retained})`, async t => {
        const { runtime } = fixture(retained ? { eosUiMigration: { preserveNamespace: true, source: 'nexowatt-ui.2' } } : {});
        const dp = new DatapointRegistry(runtime, []);
        runtime.emsEngine = { dp };
        const ns = retained ? 'ocpp21.1' : 'eos-admin.3.ocpp';
        const root = ns + '.Garage';
        const alive = ns + '.info.runtimeAlive', socket = root + '.info.socketConnected';
        const session = root + '.info.sessionId', marker = ns + '.info.eosHostedRuntime';
        const power = root + '.measurements.reportedInletPowerW_c1';
        const now = Date.now();
        t.mock.method(Date, 'now', () => now);
        const state = (val, age = 0) => ({ val, ack: true, ts: now - age, q: 0 });
        const db = new Map([[alive, state(true, 16000)], [socket, state(false, 16000)], [session, state('old', 16000)],
            [marker, state(true, 16000)], [power, state(2804, 20000)]]);
        const reads = [];
        runtime.getForeignStateAsync = async id => { reads.push(id); return db.get(id) ?? null; };
        for (const id of db.keys()) await dp.upsert({ key: id, objectId: id, direction: 'in', dataType: 'mixed' });
        runtime.config.chargingManagement = { wallboxes: [{ actualPowerWId: power }, { actualPowerWId: power },
            { actualPowerWId: 'eos-admin.5.ocpp.Other.measurements.powerW' }] };
        const worker = () => resolveOcppRuntimeAlive({ hostedNamespace: !retained, marker: dp.cacheByObjectId.get(marker),
            runtimeAlive: dp.cacheByObjectId.get(alive), now }).alive;
        const connected = () => ocppConnectionConfirmed(dp.cacheByObjectId.get(socket), now);
        assert.equal(worker(), false);
        db.set(alive, state(true, 1000));
        db.set(socket, state(true, 2000));
        db.set(session, state('new', 2000));
        reads.length = 0;
        await runtime._nwRefreshLiveCoreDatapoints('missed-event');
        assert.equal(worker(), true, 'controller has a live OCPP process');
        assert.equal(connected(), true);
        assert.equal(dp.getRaw(session), 'new');
        assert.equal(dp.getVerifiedMeasurementTimestampMs(power), now - 20000);
        assert.equal(reads.filter(id => id === alive).length, 1);
        assert.equal(reads.some(id => id.startsWith('eos-admin.5.ocpp.') && id.endsWith('.runtimeAlive')), false);
        db.set(alive, state(true, 16000));
        db.set(socket, state(false));
        await runtime._nwRefreshLiveCoreDatapoints();
        assert.equal(connected(), false, 'a real disconnect still blocks the station');
        assert.equal(worker(), false, 'a poll is never a new heartbeat');
        db.set(alive, { ...state(true), ack: false });
        db.set(socket, { ...state(true), q: 0x40 });
        await runtime._nwRefreshLiveCoreDatapoints();
        assert.equal(worker() || connected(), false);
        runtime.getForeignStateAsync = async id => {
            if (id === socket) {
                dp.handleStateChange(id, state(false));
                return state(true, 100);
            }
            return db.get(id) ?? null;
        };
        await runtime._nwRefreshLiveCoreDatapoints();
        assert.equal(dp.getRaw(socket), false, 'a later disconnect wins over a delayed read');
    });
}

test('shadow, candidate and diagnostic history preserve unavailable building load and confirmed zero', t => {
    const { runtime, logs } = fixture();
    runtime.config.datapoints = { gridPointPower: 'meter.site', consumptionTotal: 'meter.building' };
    const rows = [
        { grid: 930, direct: null, complete: false, expected: null },
        { grid: 940, direct: null, complete: false, expected: null },
        { grid: 940, direct: null, complete: true, expected: 940 },
        { grid: 940, direct: 0, complete: false, expected: 0 },
        { grid: 940, direct: 725, complete: false, expected: 725 },
        { grid: -940, direct: null, complete: true, expected: null },
    ];
    let clock = Date.now();
    t.mock.method(Date, 'now', () => clock);
    for (const { grid, direct, complete, expected } of rows) {
        clock += 16000;
        // A stale direct measurement remains in the raw cache while the live
        // calculation has already rejected it, including on an incomplete balance.
        runtime.stateCache.consumptionTotal = { value: 7200, ts: clock - 600000 };
        const ctx = { ts: clock, mode: 'ts', productionW: 0, gridBuyW: Math.max(0, grid), gridSellW: Math.max(0, -grid),
            gridNetRaw: grid, storageFlow: {}, chargeW: 0, dischargeW: 0, consumptionMapped: true,
            directLoadTotalW: direct, balanceObserved: complete, loadTotalW: expected };
        const shadow = runtime._nwRunEnergyFlowTsShadowComparison(ctx);
        assert.equal(shadow.runtime.buildingLoadW, expected);
        assert.equal(shadow.ts.buildingLoadW, expected);
        assert.deepEqual(shadow.mismatches, []);
        assert.equal(shadow.candidateSafety.ok, expected !== null);
        const effective = runtime._nwBuildEffectiveEnergyFlowValues({ ...shadow.runtime, loadTotalW: expected }, shadow);
        assert.equal(effective.buildingLoadW, expected);
        assert.equal(effective.activeTest.latest.buildingLoadW, expected);
        assert.equal(effective.activeTest.latest.runtime.buildingLoadW, expected);
        assert.equal(effective.activeTest.latest.ts.buildingLoadW, expected);
        assert.equal(effective.activeTest.recentSamples.at(-1).ts, clock);
        const audit = effective.candidate.diffs.find(row => row.key === 'buildingLoadW');
        assert.deepEqual(audit, { key: 'buildingLoadW', js: expected, ts: expected, diff: expected === null ? null : 0 });
    }
    assert.equal(logs.some(message => String(message).includes('Runtime/TS mismatch')), false);
    assert.equal(runtime._nwRunEnergyFlowTsShadowComparison({ mode: 'js', loadTotalW: null }).runtime.buildingLoadW, null);
    const inconsistent = runtime._nwRunEnergyFlowTsShadowComparison({ mode: 'shadow', gridBuyW: 930, gridSellW: 0,
        gridNetRaw: 930, productionW: 0, chargeW: 0, dischargeW: 0, loadTotalW: 0, directLoadTotalW: null, balanceObserved: true });
    assert.deepEqual(inconsistent.mismatches, ['buildingLoadW: js=0W ts=930W'], 'keep reporting genuine discrepancies');
});

for (const retained of [false, true]) {
    test(`OCPP state events reach the subscribed charging registry after 15 seconds (retained UI: ${retained})`, async t => {
        const { runtime, subscriptions } = fixture(retained ? { eosUiMigration: { preserveNamespace: true, source: 'nexowatt-ui.2' } } : {});
        const dp = new DatapointRegistry(runtime, []);
        runtime.emsEngine = { dp };
        assert.equal(runtime.namespace, retained ? 'nexowatt-ui.2' : 'eos-admin.3');
        let clock = Date.now();
        const initial = clock;
        t.mock.method(Date, 'now', () => clock);
        const events = [
            ['native.run', 'eos-admin.3.ocpp.info.runtimeAlive', true],
            ['native.online', 'eos-admin.3.ocpp.CP_01.info.connection', true],
            ['native.power', 'eos-admin.3.ocpp.CP_01.measurements.powerW', 925],
            ['retained.run', 'ocpp21.1.info.runtimeAlive', true],
            ['legacy.run', 'system.adapter.ocpp21.1.alive', true],
            ['legacy.online', 'ocpp21.1.CP_01.info.connection', true],
            ['legacy.power', 'ocpp21.1.CP_01.measurements.powerW', 925],
        ];
        for (const [key, id] of events) {
            await dp.upsert({ key, objectId: id, direction: 'in', dataType: 'mixed' });
            assert.ok(subscriptions.has(id), id);
        }
        for (const elapsed of [0, 5000, 10000, 15000, 20000]) {
            clock = initial + elapsed;
            for (const [key, id, val] of events) {
                await runtime.onStateChange(id, { val, ack: true, ts: clock, lc: initial, q: 0 });
                assert.equal(dp.getRaw(key), val);
                assert.equal(dp.getVerifiedMeasurementTimestampMs(key), clock, id);
            }
        }
        for (const [key, id, val] of events) {
            await runtime.onStateChange(id, { val: typeof val === 'boolean' ? false : 0, ack: true, ts: clock, lc: clock, q: 0 });
            assert.equal(dp.getRaw(key), typeof val === 'boolean' ? false : 0, id);
            await runtime.onStateChange(id, null);
            assert.equal(dp.getRaw(key), null, id);
        }
    });
}
