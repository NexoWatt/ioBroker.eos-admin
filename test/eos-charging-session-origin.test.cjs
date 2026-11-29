'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EnergyOriginLedgerRuntime } = require('../ui/ems/services/energy-origin-ledger-runtime');
const { normalizeSessionEntry } = require('../ui/ems/modules/energy-ledger');
const { meterSampleFromState } = require('../ui/ems/services/energy-origin-accounting');

test('charge sessions distinguish measured zero, a reported split and unassigned energy', () => {
    function mix(fields) {
        return normalizeSessionEntry({ id: 'station' }, 'lp1', { endTs: 900000, energyKwh: 10, ...fields })?.kwhSourceMix;
    }
    for (const fields of [{}, { solarKwh: null, gridKwh: '', solarSharePercent: false },
        { solarKwh: 0, gridKwh: 0, solarSharePercent: 0 }]) {
        assert.equal(mix(fields).unknownKwh, 10);
        assert.equal(mix(fields).gridKwh, 0);
    }
    assert.equal(mix({ solarKwh: 4 }).unknownKwh, 6);
    assert.equal(mix({ solarKwh: 4, gridKwh: 0 }).unknownKwh, 6);
    assert.equal(mix({ solarSharePercent: 0 }).gridKwh, 10);
    assert.equal(mix({ solarSharePercent: 35 }).gridKwh, 6.5);
    assert.equal(mix({ solarKwh: 0, gridKwh: 0, solarSharePercent: 35 }).gridKwh, 6.5);
    assert.equal(mix({ solarKwh: 3, gridKwh: 7 }).solarKwh, 3);
    assert.equal(mix({ energyKwh: true }), undefined);
});

test('origin ledger counter evidence requires numeric acknowledged good-quality observations with original time', () => {
    const meter = { unit: 'kWh', factor: 1 };
    const now = 900000;
    const good = { val: 0, ack: true, q: 0, ts: now };
    for (const patch of [{ val: null }, { val: false }, { val: '' }, { val: [] }, { val: -1 }, { ack: false },
        { ack: undefined }, { q: 128 }, { ts: undefined }, { ts: now + 1 }]) {
        assert.equal(meterSampleFromState(meter, { ...good, ...patch }, now).valid, false, JSON.stringify(patch));
    }
    assert.equal(meterSampleFromState(meter, good, now).valueKwh, 0);
    assert.equal(meterSampleFromState(meter, { ...good, val: '1.25' }, now).valueKwh, 1.25);
});

test('quarter-hour origin evidence cannot turn stale counters into fresh boundaries or assign recovery energy to a gap', async t => {
    let now = 900000;
    t.mock.method(Date, 'now', () => now);
    const foreign = new Map(), states = new Map();
    const adapter = { config: { energyLedger: { origin: {
        enabled: true, staleSeconds: 60, dataPoints: { gridImportEnergyKwh: 'grid', gridExportEnergyKwh: 'export', pvGenerationEnergyKwh: 'pv' },
        chargePoints: [{ id: 'lp1', energyMeterKwhId: 'ev' }],
    } } }, _nwCurrentLicenseEdition: () => 'hems', async getForeignStateAsync(id) { return foreign.get(id); },
    async getStateAsync(id) { return states.get(id); }, async setStateAsync(id, state) { states.set(id, state); } };
    function observe(value) {
        for (const key of ['grid','ev','pv','export']) foreign.set(key, { val: ['grid','ev'].includes(key) ? value : 0, ts: now, ack: true });
    }
    function last() { return JSON.parse(states.get('energyLedger.origin.lastIntervalJson').val); }
    const ledger = new EnergyOriginLedgerRuntime(adapter);
    observe(100); await ledger.init();
    now += 900000; await ledger.tick(); // Same old counter, even though the database is reachable.
    assert.equal(last().quality.formallyUsable, false);
    assert.equal(last().quality.status, 'incomplete');
    now += 900000; observe(109); await ledger.tick();
    assert.equal(last().quality.formallyUsable, false, 'the missing starting counter cannot be reconstructed from one newer number');
    assert.equal(last().evcs.totalKwh, 0);
    now += 900000; observe(111); await ledger.tick();
    assert.equal(last().quality.status, 'complete');
    assert.equal(last().evcs.totalKwh, 2);
});
