'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { HeatingRodControlModule } = require('../../ems/modules/heating-rod-control');
const { ThermalControlModule } = require('../../ems/modules/thermal-control');
const { DatapointRegistry } = require('../../ems/datapoints');

async function heatingFixture(stageNumbers = [1, 2]) {
    const adapter = { config: { heatingRod: { staleTimeoutSec: 15 } }, namespace: 'eos-admin.0',
        log: { info() {}, warn() {}, debug() {} }, setForeignStateAsync: async () => {} };
    const dp = new DatapointRegistry(adapter, []);
    const controller = new HeatingRodControlModule(adapter, dp);
    controller._setStateIfChanged = async () => {};
    const stages = stageNumbers.map(n => ({ readKey: 'r' + n, writeKey: 'w' + n, powerW: 1000 }));
    for (const key of new Set(stages.flatMap(s => [s.readKey, s.writeKey]))) {
        await dp.upsert({ key, objectId: 'test.' + key, dataType: 'boolean', direction: key.startsWith('w') ? 'out' : 'in' });
    }
    const device = { id: 'rod', stages, stageCount: stages.length, wiredStages: stages.length, maxPowerW: 5000, requireReadback: true };
    const sample = (key, value, extra = {}) => dp.handleStateChange('test.' + key, { val: value, ack: true, q: 0, ts: Date.now(), ...extra }, true);
    const apply = target => controller._applyStageState(device, target, controller._readStageFeedback(device, 15000));
    return { sample, apply, device, controller };
}

test('an energized higher relay keeps an OFF order pending even when the first relay is already OFF', async () => {
    const f = await heatingFixture();
    f.sample('r1', false);
    f.sample('r2', true);
    const first = await f.apply(0);
    assert.equal(first.contract.pending, true);
    assert.equal(first.readbackOk, false);
    assert.equal((await f.apply(0)).applied, false, 'subsequent tick cannot confirm the outstanding target');
    f.sample('r2', false);
    const confirmed = await f.apply(0);
    assert.equal(confirmed.readbackOk, true);
    assert.equal(confirmed.applied, true);
});

test('missing, old, bad-quality or unacknowledged feedback cannot confirm a configured stage', async () => {
    for (const extra of [null, { ts: Date.now() - 60000 }, { q: 64 }, { ack: false }]) {
        const f = await heatingFixture();
        f.sample('r1', true);
        f.sample('w2', false);
        if (extra) f.sample('r2', false, extra);
        assert.equal((await f.apply(1)).contract.pending, true, JSON.stringify(extra));
    }
    const missing = await heatingFixture();
    assert.equal((await missing.apply(0)).contract.pending, true);
    missing.device.requireReadback = false;
    assert.equal((await missing.apply(1)).contract.status, 'applied-write-accepted');
});

test('an unacknowledged relay OFF cannot clear the persisted automatic stop', async () => {
    const f = await heatingFixture([1]);
    for (const value of [{ ack: false }, { q: 64 }]) {
        f.sample('r1', false, value);
        assert.equal(f.controller._automaticHeatingOffConfirmed(f.device), false);
    }
    f.sample('r1', false);
    assert.equal(f.controller._automaticHeatingOffConfirmed(f.device), true);
    f.sample('r1', 'fault');
    assert.equal((await f.apply(1)).contract.pending, true);
});

test('a relay shared by two virtual stages confirms its one physical ON target', async () => {
    const f = await heatingFixture([1, 1]);
    f.sample('r1', true);
    assert.equal((await f.apply(1)).readbackOk, true);
});

test('thermal power and enable must both be confirmed by valid device replies', async () => {
    const now = Date.now();
    const samples = { power: { val: 0, ts: now, ack: true }, enable: { val: false, ts: now, ack: true } };
    const adapter = { config: { enableThermalControl: true }, getForeignStateAsync: async id => samples[id] };
    const controller = new ThermalControlModule(adapter, { getEntry: key => ({ objectId: key }) });
    const device = { setWKey: 'power', enableKey: 'enable' };
    const matches = async () => controller._thermalReadbackMatches(device, 'power', { targetW: 0 }, await controller._readThermalReadback(device, 'power'));
    assert.equal(await matches(), true);
    for (const broken of [null, { val: false, ts: now, ack: false }, { val: false, ts: now, ack: true, q: 64 },
        { val: false, ts: now - 100000, ack: true }, { val: 'fault', ts: now, ack: true }]) {
        samples.enable = broken;
        assert.equal(await matches(), null, JSON.stringify(broken));
    }
    samples.enable = { val: false, ts: now, ack: true };
    samples.power = { val: null, ts: now, ack: true };
    assert.equal(await matches(), null);
    samples.power = { val: 1000, ts: now, ack: true };
    assert.equal(await matches(), false);
});

test('thermal PV-Auto release retains its native watt target unless a numerical strategy limit is provided', async () => {
    const sourceId = 'thermal:1';
    const link = { sourceId, enabled: true, controlMode: 'active', commissioningConfirmed: true, writeEnabled: true };
    const config = { enableThermalControl: true,
        emsApps: { apps: { operatingStrategies: { installed: true, enabled: true } } },
        operatingStrategies: { enabled: true, mode: 'active', commissioningConfirmed: true, controlTakeoverEnabled: true,
            writeExecutionEnabled: true, autoControl: { enabled: true, stage: 'active' }, resourceLinks: [link] } };
    const request = { selected: true, controlEligible: true, issuedAt: Date.now(), expiresAt: Date.now() + 10000,
        sourceId, action: 'release', status: 'safety', requestedPowerW: null };
    const adapter = { config, _nwOperatingStrategyRuntime: { activeControl: true, appEnabled: true, requestsByResource: { [sourceId]: request } } };
    const controller = new ThermalControlModule(adapter, {});
    controller._devices = [{ id: 'c1', enabled: true, mode: 'pvAuto', type: 'power', maxPowerW: 3000 }];
    controller._computePvAvailableW = () => ({ availableW: 1500 });
    const published = new Map();
    const targets = [];
    controller._setStateIfChanged = async (id, value) => published.set(id, value);
    controller._applyThermalCommand = async (_d, _type, _consumer, target) => { targets.push(target.targetW); return { accepted: true }; };
    for (const [limit, expected] of [[null, 3000], [0, 0], [750, 750]]) {
        request.requestedPowerW = limit;
        await controller.tick();
        assert.equal(published.get('thermal.devices.c1.strategyRequestedPowerW'), limit);
        assert.equal(targets.at(-1), expected);
    }
});

test('a strategy starts a binary PV consumer only when its whole load fits, including during cheap grid imports', async () => {
    const sourceId = 'thermal:1';
    const link = { sourceId, enabled: true, controlMode: 'active', commissioningConfirmed: true, writeEnabled: true };
    const config = { enableThermalControl: true, emsApps: { apps: { operatingStrategies: { installed: true, enabled: true } } },
        operatingStrategies: { enabled: true, mode: 'active', commissioningConfirmed: true, controlTakeoverEnabled: true,
            writeExecutionEnabled: true, autoControl: { enabled: true, stage: 'active' }, resourceLinks: [link] } };
    const request = { sourceId, selected: true, controlEligible: true, issuedAt: Date.now(), expiresAt: Date.now() + 10000,
        action: 'on', status: 'request', energySourcePolicy: 'pv-only', requestedPowerW: null };
    let pvW = 0;
    const adapter = { config, _nwOperatingStrategyRuntime: { activeControl: true, appEnabled: true, requestsByResource: { [sourceId]: request } },
        _emsBudget: { getPvGrant: () => ({ grantW: pvW }) } };
    const controller = new ThermalControlModule(adapter, {});
    for (const type of ['sgready', 'setpoint']) {
        controller._devices = [{ id: type, type, enabled: true, mode: 'pvAuto', estimatedPowerW: 2000, maxPowerW: 2000 }];
        const commands = [];
        controller._setStateIfChanged = async () => {};
        controller._applyThermalCommand = async (_d, _type, _consumer, target) => {
            commands.push(type === 'setpoint' ? target.enable : target.state === 'on');
            return { accepted: true };
        };
        for (const [total, pv, tariff, cap, expected] of [
            [0, 0, false, null, false], [1000, 1000, false, null, false], [2000, 2000, false, null, true],
            [4000, 0, true, null, false], [4000, 2000, true, 1900, false], [4000, 2000, true, 2000, true],
        ]) {
            request.requestedPowerW = cap;
            pvW = pv;
            controller._computePvAvailableW = () => ({ availableW: total, source: tariff ? 'ems.budget.tariffNegative' : 'ems.budget.central-grant' });
            await controller.tick();
            assert.equal(commands.at(-1), expected, [type, total, pv, tariff, cap].join('/'));
        }
    }
});
