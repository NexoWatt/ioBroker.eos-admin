'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const service = require('../../ems/services/operating-strategy-runtime');
const { applyStrategyOverlay } = require('../../ems/services/forecast-target-runtime-bridge');
const { OperatingStrategiesModule } = require('../../ems/modules/operating-strategies');
const { DatapointRegistry } = require('../../ems/datapoints');

const now = 1800000000000;
const auto = { userMode: 'auto', autoSource: 'strategy', now };
const heat = { effectiveMode: 'pvAuto', now };
const ids = ['evcs:lp1', 'thermal:1', 'heatingRod:1', 'storagefarm:1'];

function plant() {
    const request = { selected: true, controlEligible: true, issuedAt: now - 250, expiresAt: now + 14750,
        action: 'release', requestedPowerW: null, targetSocPct: null, targetEnergyKWh: null };
    return {
        config: {
            emsApps: { apps: { operatingStrategies: { installed: true, enabled: true } } },
            operatingStrategies: { enabled: true, mode: 'active', commissioningConfirmed: true,
                controlTakeoverEnabled: true, writeExecutionEnabled: true, autoControl: { enabled: true, stage: 'active' },
                resourceLinks: ids.map(sourceId => ({ sourceId, enabled: true, commissioningConfirmed: true,
                    controlMode: 'active', writeEnabled: true, autoSource: 'strategy', fallback: 'pause' })) },
        },
        _nwOperatingStrategyRuntime: {
            appEnabled: true, activeControl: true, resourceAliases: { 'thermal:c4': 'thermal:1' },
            requestsByResource: Object.fromEntries(ids.map(id => [id, { ...request, targetResourceId: id }])),
            storageOverlaysByResource: { 'storagefarm:1': { ...request, minSocPct: 40 } },
            decisionsByResource: { 'thermal:1': { headline: 'Bisherige Anforderung' } },
        },
    };
}

test('revoking an installation or commissioning gate immediately relinquishes all four controllers', () => {
    for (const revoke of [
        a => { a.config.emsApps.apps.operatingStrategies.enabled = false; },
        a => { a.config.operatingStrategies.mode = 'observe'; },
        a => { a.config.operatingStrategies.writeExecutionEnabled = false; },
        a => { a.config.operatingStrategies.autoControl.stage = 'shadow'; },
    ]) {
        const a = plant();
        const read = () => [service.resolveChargingStrategyOverlay(a, [ids[0]], auto),
            service.resolveThermalStrategyOverlay(a, ['thermal:c4'], heat),
            service.resolveHeatingRodStrategyOverlay(a, [ids[2]], heat),
            service.resolveStorageStrategyOverlay(a, [ids[3]], { now })];
        assert.ok(read().every(value => value.active));
        revoke(a);
        for (const result of read()) {
            assert.equal(result.active, false);
            assert.ok(!result.fallbackPause);
        }
    }
});

test('a wallbox named lp2 cannot borrow the other connector’s request or its commissioning', () => {
    const a = plant();
    const cfg = a.config.operatingStrategies;
    const requests = a._nwOperatingStrategyRuntime.requestsByResource;
    cfg.resourceLinks.unshift({ ...cfg.resourceLinks[0], sourceId: 'evcs:lp2' });
    requests['evcs:lp2'] = { ...requests[ids[0]], targetResourceId: 'evcs:lp2', requestedPowerW: 7500 };
    const read = () => service.resolveChargingStrategyOverlay(a, ['evcs:lp1', 'evcs:lp2'], auto);
    delete requests['evcs:lp1'];
    assert.equal(read().active, false);
    assert.equal(read().fallbackPause, true);
    cfg.resourceLinks.find(r => r.sourceId === 'evcs:lp1').enabled = false;
    assert.equal(read().fallbackPause, false);
    assert.equal(service.resolveChargingStrategyOverlay(a, ['evcs:lp2'], auto).targetPowerW, 7500);
});

test('the same timestamp contract applies to storage reserves and device requests', () => {
    for (const timestamps of [
        { issuedAt: null }, { issuedAt: false }, { issuedAt: now + 10000 }, { expiresAt: now },
        { expiresAt: now + 3600000 }, { issuedAt: now + 2000, expiresAt: now + 1000 }, { selected: false },
    ]) {
        const a = plant(), runtime = a._nwOperatingStrategyRuntime;
        Object.assign(runtime.requestsByResource['thermal:1'], timestamps);
        Object.assign(runtime.storageOverlaysByResource['storagefarm:1'], timestamps);
        const heating = service.resolveThermalStrategyOverlay(a, ['thermal:1'], heat);
        assert.equal(heating.active, false);
        assert.equal(heating.fallbackPause, true);
        assert.notEqual(heating.reason, 'Bisherige Anforderung');
        assert.equal(service.resolveStorageStrategyOverlay(a, ['storagefarm:1'], { now }).active, false);
    }
});

test('cheap-grid allows thermal grid power only during a confirmed cheap interval', () => {
    const a = plant(), runtime = a._nwOperatingStrategyRuntime;
    const request = runtime.requestsByResource['thermal:1'];
    request.energySourcePolicy = 'cheap-grid';
    const canImport = () => service.resolveThermalStrategyOverlay(a, ['thermal:1'], heat).allowGridImport;
    for (const cheapTariff of [undefined, null, false, 'true']) {
        runtime.systemState = { cheapTariff };
        assert.equal(canImport(), false);
    }
    runtime.systemState.cheapTariff = true;
    assert.equal(canImport(), true);
    request.energySourcePolicy = 'pv-only';
    assert.equal(canImport(), false);
    request.status = 'safety';
    assert.equal(canImport(), true);
    request.status = 'request';
    request.energySourcePolicy = 'grid-allowed';
    runtime.systemState.cheapTariff = false;
    assert.equal(canImport(), true);
});

test('releasing a controller without a numeric limit preserves its output, while an explicit zero still stops it', () => {
    const a = plant(), runtime = a._nwOperatingStrategyRuntime;
    const charging = () => service.resolveChargingStrategyOverlay(a, [ids[0]], auto);
    const apply = () => applyStrategyOverlay({ ...auto, targetW: 3700, targetA: 16, strategy: charging() });
    assert.equal(service.resolveThermalStrategyOverlay(a, [ids[1]], heat).requestedPowerW, null);
    assert.equal(charging().targetSocPct, null);
    assert.equal(charging().targetEnergyKWh, null);
    assert.equal(apply().targetW, 3700);
    for (const id of ids) Object.assign(runtime.requestsByResource[id], { action: 'target-power', requestedPowerW: 0 });
    assert.equal(service.resolveThermalStrategyOverlay(a, [ids[1]], heat).requestedPowerW, 0);
    assert.equal(apply().targetW, 0);
    assert.equal(apply().targetA, 0);
});

test('empty installer overrides inherit the native farm sensor, explicit overrides stay authoritative even if stale', async () => {
    const bindings = new Map();
    const values = new Map([['farm.device.soc', 42], ['strategy.soc', 63]]);
    const registry = {
        upsert: async ({key, objectId}) => bindings.set(key, objectId),
        getRaw: key => values.get(bindings.get(key)),
        getVerifiedMeasurementTimestampMs: (key, at) => values.has(bindings.get(key)) ? at : null,
    };
    const plan = new OperatingStrategiesModule({config: {}}, registry);
    const resource = { sourceId: 'storagefarm:1', nativeType: 'storage', nativeMappings: { socReadId: 'farm.device.soc' } };
    const read = socReadId => plan._resourceState(resource, { staleTimeoutSec: 30, mappings: { socReadId } }, now);
    assert.equal((await read('')).socPct, 42);
    assert.equal((await read('strategy.soc')).socPct, 63);
    values.delete('strategy.soc');
    assert.equal((await read('strategy.soc')).socPct, null);
    assert.equal((await read('')).socPct, 42);
});

test('a failed save of thermal pause memory is retried and survives a fresh planner instance', async () => {
    const key = 'operatingStrategies.summary.thermalLatchesJson';
    const states = new Map(), attempts = [];
    const adapter = { config: {}, getStateAsync: async id => ({val: states.get(id)}),
        setObjectNotExistsAsync: async () => {}, setStateAsync: async (id, value) => {
            if (id === key && attempts.push(value) === 1) throw new Error('temporary store failure');
            states.set(id, value);
        } };
    const plan = new OperatingStrategiesModule(adapter, null);
    const latch = { status: 'release', releaseUntil: Date.now() + 300000 };
    plan._setThermalLatch('cooling::thermal:1', latch);
    await assert.rejects(plan.tick(), /temporary store failure/);
    await plan.tick();
    await plan.tick();
    assert.equal(attempts.length, 2);
    const restarted = new OperatingStrategiesModule(adapter, null);
    await restarted.init();
    assert.deepEqual(restarted._thermalLatches.get('cooling::thermal:1'), latch);
});

test('real registry converts configured units before comparing a rule threshold', async () => {
    const samples = {
        inverter: [3.7, 'kW'], meter: [1750, 'Wh'], price: [0.47, 'EUR/kWh'],
        oldPrice: [-2, ''], wholesale: [-15, 'EUR/MWh'], current: [16, 'A'], idlePv: [1250, 'mW'],
    };
    const adapter = { config: {}, log: { warn() {} },
        getForeignObjectAsync: async id => ({ common: { unit: samples[id][1] } }),
        getForeignStateAsync: async id => ({ val: samples[id][0], ack: true, ts: Date.now() }),
    };
    const planner = new OperatingStrategiesModule(adapter, new DatapointRegistry(adapter));
    const resource = { sourceId: 'custom:load', strategyEnabled: true };
    const rule = { ruleType: 'switchState', targetResourceId: resource.sourceId, target: {state: 'on'},
        conditions: [{ sourceRef: 'system', metric: 'pvSurplusW', operator: 'gte', value: 3000 }] };
    const system = await planner._systemState({ systemMappings: { pvSurplusReadId: 'inverter', electricityPriceReadId: 'price' } });
    assert.equal(system.pvSurplusW, 3700);
    assert.equal(system.electricityPriceCtKWh, 47);
    const evaluate = input => planner._evaluateRule(rule, '', { [resource.sourceId]: resource },
        { [resource.sourceId]: { online: true, fresh: true } }, input, new Date());
    assert.equal(evaluate(system).status, 'request');
    const idle = await planner._systemState({ systemMappings: { pvSurplusReadId: 'idlePv' } });
    assert.equal(idle.pvSurplusW, 1.25);
    assert.equal(evaluate(idle).status, 'inactive');
    assert.equal((await planner._readMappings('test', { energyReadId: 'meter', powerReadId: 'current' }, 60)).energyKWh, 1.75);
    assert.equal((await planner._readMappings('test', { powerReadId: 'current' }, 60)).powerW, null);
    for (const [id, expected] of [['wholesale', -1.5], ['oldPrice', -2]]) {
        assert.equal((await planner._systemState({ systemMappings: { electricityPriceReadId: id } })).electricityPriceCtKWh, expected);
    }
});
