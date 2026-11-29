'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CoreLimitsModule } = require('../ui/ems/modules/core-limits');
const { DatapointRegistry } = require('../ui/ems/datapoints');
const { GridConstraintsModule } = require('../ui/ems/modules/grid-constraints');
const { collectZeroExportSample, updateZeroExportProbe, requestZeroExportProbe, isZeroExportGrantValid,
    confirmedZeroExportPvW, measuredFlexibleLoadW } = require('../ui/ems/services/zero-export-pv-coordinator');

test('zero-export competition uses confirmed physical measurements and retains their original expiry at both writers', async t => {
    let now = 1795610000000;
    t.mock.method(Date, 'now', () => now);
    const adapter = {
        config: { gridConstraints: { zeroExportEnabled: true }, datapoints: { pvPower: 'meter.pv' },
            heatingRod: { devices: [{ enabled: true, slot: 1 }] } },
        stateCache: { 'heatingRod.devices.c1.effectiveMode': { value: 'pvAuto' } },
        _zeroExportEvcsMeters: { ts: now, keys: ['cm.wb.one.pW'] },
        _zeroExportPvOwnedHeatingRod: { c1: { ts: now, owned: true } },
        _nvpFreshnessSnapshot: { usable: true, netW: 0, ts: now, measurementAgeMs: 0 },
        _emsSafetyEnvelope: { valid: true, expiresAt: now + 6000 },
        _emsBudget: { ts: now },
    };
    const dp = new DatapointRegistry(adapter);
    const maps = [['ps.pvW', 'meter.pv'], ['cm.wb.one.pW', 'meter.ev'], ['hr.c1.pW', 'meter.rod']];
    for (const [key, objectId] of maps) await dp.upsert({ key, objectId });
    function meter(id, val, ack, q, ts) {
        dp.handleStateChange(id, { val, ack, q, ts });
        if (id === 'meter.pv') adapter.stateCache.pvPower = { value: val, ts, q, ack };
    }
    for (const [ack, q, ts] of [[false, 0, now], [true, 128, now], [true, 0, now + 1], [true, 0, null]]) {
        for (const [, id] of maps) meter(id, 2000, ack, q, ts);
        const sample = collectZeroExportSample(adapter, dp, {}, now);
        assert.equal(sample.pvFresh, false, 'bad, commanded or undated PV cannot start a search');
        assert.equal(measuredFlexibleLoadW(adapter, dp, 'evcs', new Set(), now), 0);
        assert.equal(measuredFlexibleLoadW(adapter, dp, 'heatingRod', new Set(), now), 0);
    }
    for (const [, id] of maps) meter(id, 2000, true, 0, now);
    const seen = new Set();
    assert.equal(measuredFlexibleLoadW(adapter, dp, 'evcs', seen, now), 2000);
    assert.equal(measuredFlexibleLoadW(adapter, dp, 'heatingRod', seen, now), 2000);
    const ask = (key, priority) => requestZeroExportProbe(adapter, { key, now, priority,
        eligible: true, actualFresh: true, actualW: 0, baseW: 0, nextW: 1400, technicalMinW: 1400, maxW: 4000 });
    updateZeroExportProbe(adapter, collectZeroExportSample(adapter, dp, {}, now));
    ask('evcs:one', 10);
    ask('heatingRod:c1', 20);
    now += 4900;
    adapter._emsBudget.ts = now;
    updateZeroExportProbe(adapter, collectZeroExportSample(adapter, dp, {}, now));
    assert.equal(ask('heatingRod:c1', 20).granted, false);
    const grant = ask('evcs:one', 10);
    assert.equal(grant.granted, true);
    assert.equal(confirmedZeroExportPvW(adapter, 1800, now), 1800);
    now += 101;
    assert.equal(isZeroExportGrantValid(adapter, 'evcs:one', grant.leaseId, now), false, 'consumer writer must respect original source time');
    assert.equal(confirmedZeroExportPvW(adapter, 1800, now), 0, 'expired physical basis grants no additional PV to a grid-limited EV');
    assert.equal(ask('heatingRod:c1', 20).granted, false);
});

test('inverter feed-forward requires actual PV; recent publication of a stale budget cannot replace it', t => {
    const now = 1795610000000;
    t.mock.method(Date, 'now', () => now);
    const stateCache = { 'ems.budget.pvPowerW': { value: 14000, ts: now } };
    const module = new GridConstraintsModule({ config: {}, stateCache }, null);
    for (const record of [{ value: 1000 }, { value: 1000, ts: now + 1 }, { value: 1000, ts: now - 30001 },
        { value: null, ts: now }, { value: 1000, ts: now, ack: false }, { value: 1000, ts: now, q: 128 }]) {
        stateCache.pvPower = record;
        assert.equal(module._getCurrentPvPowerW({}).usable, false);
    }
    stateCache.pvPower = { value: 0, ts: now, ack: true, q: 0 };
    assert.deepEqual(module._getCurrentPvPowerW({}), { usable: true, valueW: 0, source: 'pvPower' });
});

function fixture(now) {
    const adapter = {
        config: { chargingManagement: { pvChargeReserveW: 0 } },
        stateCache: {
            'ems.gridPowerRawW': { value: 0, ts: now },
            'derived.core.pv.totalW': { value: 4000, ts: now },
            'chargingManagement.control.pvEvcsPhysicalPvManagedW': { value: 4000, ts: now },
        },
        _nwResolveBatteryFlowFromCache(options) {
            assert.equal(options.strictStale, true, 'central budget must request strict battery observation age');
            assert.equal(options.now, now);
            return { chargeW: 0, dischargeW: 0, src: 'missing' };
        },
    };
    const module = new CoreLimitsModule(adapter, null);
    return { adapter, module };
}

test('central PV budget rejects null, bad quality, future/missing timestamps and recovers from a real measurement', t => {
    const now = 1795610000000;
    t.mock.method(Date, 'now', () => now);
    for (const field of ['ems.gridPowerRawW', 'derived.core.pv.totalW', 'chargingManagement.control.pvEvcsPhysicalPvManagedW']) {
        for (const variant of ['null', 'boolean', 'quality', 'future', 'noTimestamp', 'stale']) {
            const { adapter, module } = fixture(now);
            const sample = adapter.stateCache[field];
            if (variant === 'null') sample.value = null;
            if (variant === 'boolean') sample.value = false;
            if (variant === 'quality') sample.q = 64;
            if (variant === 'future') sample.ts = now + 1;
            if (variant === 'noTimestamp') delete sample.ts;
            if (variant === 'stale') sample.ts = now - 90000;
            assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 0, `${field} ${variant}`);
            adapter.stateCache[field] = { value: field === 'ems.gridPowerRawW' ? 0 : 4000, ts: now };
            assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 4000, `${field} ${variant} recovery`);
        }
    }
});

test('fresh canonical PV including zero cannot be overruled by a higher parallel alias', t => {
    const now = 1795610000000;
    t.mock.method(Date, 'now', () => now);
    const { adapter, module } = fixture(now);
    adapter.stateCache.pvPower = { value: 9000, ts: now - 30000 };
    adapter.stateCache['derived.core.pv.totalW'] = { value: 2000, ts: now };
    adapter.stateCache['ems.gridPowerRawW'] = { value: 1000, ts: now };
    adapter.stateCache['chargingManagement.control.pvEvcsPhysicalPvManagedW'] = { value: 5700, ts: now };
    const snapshot = module._makeBudgetSnapshot(now, {});
    assert.equal(snapshot.gates.pv.effectiveW, 2000, '5.7kW existing EV demand is not evidence of 5.7kW available PV');
    assert.equal(snapshot.raw.pvPowerW, 2000);
    adapter.stateCache['derived.core.pv.totalW'] = { value: 0, ts: now };
    assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 0, 'importing system has no valid PV hold at zero generation');
});

test('trusted PV hold expires even under repeated snapshots, then real evidence can restore the budget', t => {
    let now = 1795610000000;
    t.mock.method(Date, 'now', () => now);
    const { adapter, module } = fixture(now);
    adapter._nwResolveBatteryFlowFromCache = options => {
        assert.equal(options.strictStale, true);
        return { chargeW: 0, dischargeW: 0, src: 'missing' };
    };
    assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 4000);
    const lastObserved = module._lastTrustedPvPhysicalCapTs;
    for (const elapsed of [10000, 20000, 30000, 40000]) {
        now = lastObserved + elapsed;
        adapter.stateCache['ems.gridPowerRawW'] = { value: 0, ts: now };
        adapter.stateCache['derived.core.pv.totalW'] = { value: 0, ts: now };
        adapter.stateCache['chargingManagement.control.pvEvcsPhysicalPvManagedW'] = { value: 4000, ts: now };
        const snapshot = module._makeBudgetSnapshot(now, {});
        assert.equal(snapshot.gates.pv.physicalHeld, true);
        assert.equal(module._lastTrustedPvPhysicalCapTs, lastObserved, 'holding cannot renew its own evidence time');
    }
    now = lastObserved + 45001;
    adapter.stateCache['ems.gridPowerRawW'] = { value: 0, ts: now };
    adapter.stateCache['derived.core.pv.totalW'] = { value: 0, ts: now };
    adapter.stateCache['chargingManagement.control.pvEvcsPhysicalPvManagedW'] = { value: 4000, ts: now };
    assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 0);
    adapter.stateCache['derived.core.pv.totalW'] = { value: 3000, ts: now };
    assert.equal(module._makeBudgetSnapshot(now, {}).gates.pv.effectiveW, 3000);
    assert.equal(module._lastTrustedPvPhysicalCapTs, now);
});
