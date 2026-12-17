'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { numericMeasurement } = require('../ui/lib/installer-lifecycle');
const { readFlowMeasurement, sumFlowMeasurements, consumerFlowSources, sumAdditionalConsumerPower } = require('../ui/lib/flow-measurement');
const { resolveNvpDisplay } = require('../ui/ems/services/measurement-freshness');
const { physicalPvSourceKey: nwPhysicalPvSourceKey, applyPvCapacityPlausibility: nwApplyPvCapacityPlausibility } = require('../ui/ems/services/pv-source-identity');
const source = fs.readFileSync(path.join(__dirname, '../ui/main.js'), 'utf8');
const parsed = ts.createSourceFile('main.js', source, ts.ScriptTarget.ES2022, true);
const names = new Set(['updateDerivedFlowStates', 'scheduleDerivedFlowUpdate', 'updateValue', '_nwScheduleSseFlush', '_nwPublishEvcsInputBinding',
    '_nwMissingTemplatePvSource', '_nwLiveInputMaxAgeMs', '_nwIsBatterySignInverted', '_nwResolveGridImportExportFromCache', '_nwResolveBatteryFlowFromCache', '_nwResolveStorageFarmMetricsFromCache', '_nwMergeStorageFarmPvWithBase']);
const methods = [];
function visit(node) {
    if (ts.isMethodDeclaration(node) && names.has(node.name?.getText(parsed))) methods.push(node.getText(parsed));
    ts.forEachChild(node, visit);
}
visit(parsed);
assert.equal(methods.length, names.size);
let now = 1795608000000;
const Actual = vm.runInNewContext(`class Actual { ${methods.join('\n')} }; Actual`, {
    numericMeasurement, readFlowMeasurement, sumFlowMeasurements, consumerFlowSources, sumAdditionalConsumerPower, resolveNvpDisplay, nwPhysicalPvSourceKey, nwApplyPvCapacityPlausibility,
    nwDefaultFlowMappings: require('../ui/io-package.json').native.datapoints,
    nwNormalizeStorageDatapointsConfig: require('../ui/ems/services/storage-datapoint-config').normalizeStorageDatapointsConfig,
    nwCombineStorageFarmPv: require('../ui/ems/services/storage-farm-aggregation').combineStorageFarmPv,
    Date: class extends Date { static now() { return now; } },
});
function fixture(values = {}, options = {}) {
    const a = new Actual();
    a.config = { settings: { deviceStaleTimeoutSec: 60 }, datapoints: { pvPower: 'solar.power', gridPointPower: 'meter.power', batteryPower: 'battery.power', ...options.dps } };
    a.stateCache = Object.fromEntries(Object.entries({ pvPower: 2500, gridPointPower: 3800, batteryPower: 2800, ...values }).map(([key, value]) => [key, { value, ts: now - 1000 }]));
    a._derivedFlow = { last: {}, auto: { pvInverters: { list: [], cache: new Map() } } };
    a.evcsCount = options.evcsCount ?? 0;
    a.writes = {};
    a.setStateAsync = async (key, value) => { a.writes[key] = value; };
    a._derivedRefreshPvInvertersCache = async () => {};
    a._nwHasMappedDatapoint = key => !!a.config.datapoints[key];
    a._nwResolveGridImportExportFromCache = () => {
        const rec = readFlowMeasurement(a.stateCache, 'gridPointPower', now, 60000);
        const net = rec?.value;
        return { gridBuyRaw: net === undefined ? null : Math.max(0, net), gridSellRaw: net === undefined ? null : Math.max(0, -net), gridNetRaw: net ?? null,
            gridBuyW: Math.max(0, net ?? 0), gridSellW: Math.max(0, -(net ?? 0)), hasGrid: rec !== null, src: 'net-fresh', observedAt: rec?.ts ?? null };
    };
    a._nwResolveBatteryFlowFromCache = opts => {
        assert.equal(opts.strictStale, true);
        const rec = readFlowMeasurement(a.stateCache, 'batteryPower', now, 60000);
        return { chargeW: Math.max(0, -(rec?.value ?? 0)), dischargeW: Math.max(0, rec?.value ?? 0), src: rec ? 'batterySigned' : 'mapped-missing', observedAt: rec?.ts ?? null };
    };
    a._nwResolveStorageFarmMetricsFromCache = () => null;
    a._nwGetStorageControlAuthority = () => ({ selectedTopology: 'single', writerActive: false });
    a._nwConfiguredPvCapacityW = () => 0;
    a._nwGetCacheAgeMs = key => a.stateCache[key] ? now - a.stateCache[key].ts : null;
    a._nwRunEnergyFlowTsShadowComparison = () => ({});
    a._nwGetEnergyFlowTsMode = () => 'js';
    a._nwBuildEffectiveEnergyFlowValues = runtime => ({ ...runtime, buildingLoadW: runtime.loadTotalW, switchState: {} });
    a._nwEnergyFlowTsLiveTestStateFromSwitch = () => 'test';
    a.scheduleDerivedFlowUpdate = () => {};
    a.maybeUpdateEvcsSessionTracker = () => {};
    a.log = { debug() {} };
    return a;
}
const value = (a, key) => a.stateCache[key]?.value;

test('derived balance preserves observation age and valid zero during activity', async () => {
    const a = fixture({ pvPower: 5000, gridPointPower: -5000, batteryPower: 0 });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 0);
    assert.equal(value(a, 'derived.core.building.loadRestW'), 0);
    assert.equal(value(a, 'derived.core.building.quality'), 'ok');
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, now - 1000);
    const stamp = a.stateCache['derived.core.building.loadTotalW'].ts;
    now += 1000;
    await a.updateDerivedFlowStates();
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, stamp, 'recalculation is not a new observation');
});

test('a new meter sample received during PV discovery is eligible in the same balance', async () => {
    const a = fixture({ pvPower: null, gridPointPower: -1800, batteryPower: 2800 });
    const meterTimestamp = a.stateCache.gridPointPower.ts;
    a._derivedRefreshPvInvertersCache = async () => {
        await Promise.resolve();
        now += 250;
        a.stateCache.pvPower = { value: 1500, ts: now, q: 0 };
    };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 2500);
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, meterTimestamp);
});

test('new balance requests coalesce while a previous frame is being published', async () => {
    const a = fixture();
    const schedule = Actual.prototype.scheduleDerivedFlowUpdate.bind(a);
    a.scheduleDerivedFlowUpdate = schedule;
    const callbacks = [];
    a._nwSetTimeout = callback => { callbacks.push(callback); };
    let release;
    const firstWrite = new Promise(resolve => { release = resolve; });
    const reasons = [];
    a.updateDerivedFlowStates = async reason => {
        reasons.push(reason);
        if (reasons.length === 1) await firstWrite;
    };
    schedule('first');
    assert.equal(callbacks.length, 1);
    callbacks.shift()();
    schedule('meter');
    schedule('battery');
    assert.equal(callbacks.length, 0, 'do not start a frame while the prior one is publishing');
    release();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(callbacks.length, 1, 'process pending measurements once');
    callbacks.shift()();
    assert.deepEqual(reasons, ['first', 'battery']);
});

test('a direct meter update triggers a new frame and a derived mirror does not', () => {
    const a = fixture();
    const triggers = [];
    a.scheduleDerivedFlowUpdate = reason => triggers.push(reason);
    a.updateValue('consumptionTotal', 1000, now);
    a.updateValue('consumptionTotal', 1500, now, { raw: false });
    a.updateValue('settings.flowInvertGrid', true, now);
    assert.deepEqual(triggers, ['key:consumptionTotal', 'key:settings.flowInvertGrid']);
});

function useMeterResolvers(a) {
    a._nwRawValueCache = { ...a.stateCache };
    a._nwResolveGridImportExportFromCache = Actual.prototype._nwResolveGridImportExportFromCache;
    a._nwResolveBatteryFlowFromCache = Actual.prototype._nwResolveBatteryFlowFromCache;
    a._nwIsBatterySignInverted = () => false;
}

test('building and dashboard NVP use the same normalized sign and physical observation time', async () => {
    const a = fixture({ pvPower: 1500, gridPointPower: 1800, batteryPower: 2800 });
    useMeterResolvers(a);
    a.config.settings.flowInvertGrid = true;
    a._nwRawValueCache.gridPointPower.ts = now - 12000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 2500);
    assert.equal(value(a, 'derived.core.grid.netW'), -1800);
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, now - 12000);
    assert.equal(a.stateCache['derived.core.grid.netW'].ts, now - 12000);
    a._nwRawValueCache.batteryPower = { value: -2800, ts: now, q: 0 };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'invalid-balance');
});

test('a signed grid mirror cannot replace a stale or bad-quality physical observation', async () => {
    const a = fixture({ 'ems.gridPowerRawW': 3100, 'ems.gridMeasurementFresh': true });
    useMeterResolvers(a);
    a._nwRawValueCache.gridPointPower = { value: 3100, ts: now - 61000, q: 0 };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.grid.netW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'missing-grid');
    a._nwRawValueCache.gridPointPower = { value: 3100, ts: now, q: 64 };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    delete a._nwRawValueCache.gridPointPower;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.grid.netW'), null, 'public cache alone cannot establish provenance');
});

test('split grid power uses the selected direction timestamp and requires both configured meters', async () => {
    const a = fixture({ gridBuyPower: 3500, gridSellPower: 1800 }, {
        dps: { gridPointPower: '', gridBuyPower: 'meter.import', gridSellPower: 'meter.export' },
    });
    useMeterResolvers(a);
    a._nwRawValueCache.gridBuyPower.ts = now - 12000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.grid.netW'), -1800);
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 3500);
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, now - 1000);
    a._nwRawValueCache.gridBuyPower.q = 64;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'missing-grid');
});

test('farm balance validates battery-side power independently from converter power', async () => {
    const a = fixture({ pvPower: 1500, gridPointPower: -1800, 'storageFarm.totalBatteryPowerW': 2800 });
    useMeterResolvers(a);
    a._nwGetStorageControlAuthority = () => ({ selectedTopology: 'farm' });
    a._nwResolveStorageFarmMetricsFromCache = Actual.prototype._nwResolveStorageFarmMetricsFromCache;
    a._nwStorageFarmIsActiveFromCache = () => true;
    a._nwGetNumberFromCache = key => numericMeasurement(a.stateCache[key]?.value);
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 2500);
    a.stateCache['storageFarm.totalPowerW'] = { value: 2800, ts: now, q: 0 };
    a.stateCache['storageFarm.totalBatteryPowerW'].q = 64;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'missing-storage');
});

test('impossible negative balance is unknown, never fabricated 100W or retained load', async () => {
    const a = fixture({ pvPower: 0, gridPointPower: 0, batteryPower: -2800 });
    a._derivedFlow.good = { loadTotalW: 4500, loadRestW: 3000, ts: now };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    assert.equal(value(a, 'consumptionTotal'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'invalid-balance');
    assert.equal(a.writes['derived.core.building.loadTotalW'].val, null);
});

test('fresh direct consumption is authoritative, including a measured zero', async () => {
    const a = fixture({ consumptionTotal: 0 }, { dps: { consumptionTotal: 'house.power' } });
    a._nwBuildEffectiveEnergyFlowValues = runtime => ({ ...runtime, buildingLoadW: 9000, switchState: {} });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 0);
    assert.equal(value(a, 'derived.core.building.loadSource'), 'mapped:consumptionTotal');
});

test('missing, stale, future, invalid and bad quality sources cannot produce fresh building demand', async () => {
    for (const key of ['pvPower', 'gridPointPower', 'batteryPower']) {
        for (const variant of ['null', 'boolean', 'stale', 'future', 'noTimestamp', 'quality']) {
            const a = fixture();
            if (variant === 'null') a.stateCache[key].value = null;
            if (variant === 'boolean') a.stateCache[key].value = false;
            if (variant === 'stale') a.stateCache[key].ts = now - 60001;
            if (variant === 'future') a.stateCache[key].ts = now + 1;
            if (variant === 'noTimestamp') delete a.stateCache[key].ts;
            if (variant === 'quality') a.stateCache[key].q = 64;
            await a.updateDerivedFlowStates();
            assert.equal(value(a, 'derived.core.building.loadTotalW'), null, `${key} ${variant}`);
        }
    }
});

test('negative remaining demand and missing consumers remain distinct from zero', async () => {
    const a = fixture({ consumptionTotal: 2300, 'evcs.totalPowerW': 10700 }, { evcsCount: 1, dps: { consumptionTotal: 'house.power' } });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 2300);
    assert.equal(value(a, 'derived.core.building.loadRestW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'invalid-rest-balance');
    const diag = JSON.parse(value(a, 'derived.core.building.inputsJson'));
    assert.equal(diag.balance.rawLoadRestW, -8400);
    a.stateCache['evcs.totalPowerW'].ts = now - 70000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), null);
    assert.equal(value(a, 'derived.core.building.quality'), 'missing-consumer');
});

test('EV meter fallback keeps the measured building residual when the explicit meter expires', async () => {
    const a = fixture({ consumptionTotal: 11100, consumptionEvcs: 0, 'evcs.totalPowerW': 11000 },
        { evcsCount: 1, dps: { consumptionTotal: 'site.power', consumptionEvcs: 'parking.meter' } });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 11100, 'a fresh explicitly measured zero wins');
    a.stateCache.consumptionEvcs.ts = now - 90000;
    a.stateCache['evcs.totalPowerW'].ts = now - 30000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 100);
    assert.equal(a.stateCache['derived.core.building.loadRestW'].ts, now - 30000);
    a.stateCache['evcs.totalPowerW'].q = 64;
    a.stateCache['chargingManagement.summary.totalTargetPowerW'] = { value: 11000, ts: now };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), null);
});

test('configured missing extra producers/consumers do not silently disappear', async () => {
    const producer = fixture({}, { dps: { producer1Power: 'other.power' } });
    await producer.updateDerivedFlowStates();
    assert.equal(value(producer, 'derived.core.building.loadTotalW'), null);
    const consumer = fixture({}, { dps: { consumer1Power: 'heat.power' } });
    await consumer.updateDerivedFlowStates();
    assert.equal(value(consumer, 'derived.core.building.loadTotalW'), 9100);
    assert.equal(value(consumer, 'derived.core.building.loadRestW'), null);
});

test('duplicate physical PV aliases are counted once in the backend balance', async () => {
    const a = fixture({ producer1Power: 2500 }, { dps: { producer1Power: 'solar.power' } });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 9100);
    a.config.datapoints.producer1Power = 'other.power';
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 11600);
});

test('EV aggregate becomes unknown if a configured member is unavailable, and retains oldest source time', () => {
    const a = fixture({ 'evcs.2.powerW': 7000 }, { evcsCount: 2 });
    a.stateCache['evcs.2.powerW'].ts = now - 30000;
    a.updateValue('evcs.1.powerW', 3700, now);
    assert.equal(value(a, 'evcs.totalPowerW'), 10700);
    assert.equal(a.stateCache['evcs.totalPowerW'].ts, now - 30000);
    a.stateCache['evcs.2.powerW'].ts = now - 70000;
    a.updateValue('evcs.1.powerW', 3700, now);
    assert.equal(value(a, 'evcs.totalPowerW'), null);
    a.updateValue('evcs.2.powerW', 0, now);
    assert.equal(value(a, 'evcs.totalPowerW'), 3700);
});

test('a migrated connector feeds the flow from its saved actualPowerWId and honors a later explicit power mapping', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness({ legacyNamespace: 'nexowatt-ui.2' });
    t.after(() => h.close());
    const a = h.adapter;
    const meter = 'ocpp21.0.garage.measurements.powerW';
    const userMeter = 'meter.0.ev.watts';
    a._nwLicenseMaxWallboxes = () => 1;
    a.config.settingsConfig = { evcsCount: 1, evcsList: [{ enabled: true, actualPowerWId: meter }] };
    await a.syncSettingsConfigToStates();
    const sourceTs = Date.now() - 2500;
    h.states.set(meter, { val: 10980, ts: sourceTs, ack: true, q: 0 });
    await a._nwReadAndApplyEvcsConfiguredId(meter, 'test');
    assert.equal(a.stateCache['evcs.totalPowerW']?.value, 10980);
    assert.equal(a.stateCache['evcs.totalPowerW'].ts, sourceTs);
    h.states.set(meter, { val: 11000, ts: sourceTs + 500, ack: false, q: 0 });
    await a._nwReadAndApplyEvcsConfiguredId(meter, 'test');
    assert.equal(a.stateCache['evcs.totalPowerW'].value, null, 'an unacknowledged write is not an observed load');
    assert.equal(a._nwScaleMappedValue('consumptionEvcs', meter, 11000, false), null);
    a.config.settingsConfig.evcsList[0].powerId = userMeter;
    await a.syncSettingsConfigToStates();
    assert.equal(a._nwEvcsInputBindingsByConfiguredId.has(meter), false);
    h.states.set(userMeter, { val: 0, ts: sourceTs + 1000, ack: true, q: 0 });
    await a._nwReadAndApplyEvcsConfiguredId(userMeter, 'test');
    assert.equal(a.stateCache['evcs.totalPowerW'].value, 0);
});

for (const [meter, namespace] of [
    ['eos-admin.0.ocpp.Garage.measurements.powerW', 'eos-admin.0'],
    ['eos-admin.0.ocpp.Garage.measurements.reportedInletPowerW_c1', 'eos-admin.0'],
    ['eos-admin.0.ocpp.Garage.connectors.1_2.powerW', 'eos-admin.0'],
    ['ocpp21.1.Garage.measurements.powerW', 'eos-admin.0'],
    ['eos-admin.0.ocpp.Garage.measurements.powerW', 'nexowatt-ui.2'],
    ['ocpp21.1.Garage.measurements.powerW', 'nexowatt-ui.2'],
]) {
    test(`one OCPP meter updates both the dedicated EV flow and connector mirror: ${meter} / ${namespace}`, async t => {
        const { createHarness } = require('../ui/test/unified/http-harness.cjs');
        const h = await createHarness(namespace === 'eos-admin.0' ? {} : { legacyNamespace: namespace });
        t.after(() => h.close());
        const a = h.adapter;
        const ts = Date.now() - 3000;
        const state = (val, offset) => ({ val, ts: ts + offset, ack: true, q: 0 });
        a.config.datapoints = { consumptionEvcs: meter };
        const station = meter.split(/\.(?:measurements|connectors)\./)[0];
        const connectorEnergy = station + '.connectors.1_1.energyKWh';
        a.config.settingsConfig = { evcsCount: 1, evcsList: [{ powerId: meter, energyTotalId: connectorEnergy }] };
        a._nwLicenseMaxWallboxes = () => 1;
        await a.syncSettingsConfigToStates();
        a.subscribeForeignStates = () => {};
        a._nwStartLiveCoreRefresh = () => {};
        const refresh = a._nwRefreshLiveCoreDatapoints.bind(a);
        a._nwRefreshLiveCoreDatapoints = async () => {};
        h.states.set(meter, state(0, 0));
        await a.subscribeConfiguredStates();

        const check = (watts, offset) => {
            for (const key of ['consumptionEvcs', 'evcs.1.powerW', 'evcs.totalPowerW']) {
                assert.equal(a.stateCache[key]?.value, watts, key);
                assert.equal(a.stateCache[key].ts, ts + offset, key);
            }
        };
        await a.onStateChange(meter, state(10547.58, 1000));
        check(10547.58, 1000);
        const liveInputs = a._nwBuildLiveCoreRefreshPlan();
        assert.ok(liveInputs.some(entry => entry.id === connectorEnergy), 'compact connector energy is read on recovery');
        if (station.startsWith(namespace + '.')) {
            const { isSharedDeviceInput } = require('../ui/lib/flow-measurement');
            assert.equal(isSharedDeviceInput(station + '.control.chargeLimit', namespace), false);
            assert.equal(isSharedDeviceInput(namespace + '.evcs.1.powerW', namespace), false);
        }
        const plan = liveInputs.filter(entry => entry.id === meter);
        assert.equal(plan.length, 1, 'one read per source');
        assert.deepEqual(plan[0].keys, ['consumptionEvcs']);
        assert.deepEqual(plan[0].evcsBindings.map(b => b.key), ['evcs.1.powerW']);
        h.states.set(meter, state(10800, 2000));
        await refresh('missed-event');
        check(10800, 2000);
        const started = Promise.withResolvers();
        const delayed = Promise.withResolvers();
        const originalRead = a.getForeignStateAsync.bind(a);
        a.getForeignStateAsync = async id => {
            if (id !== meter) return originalRead(id);
            started.resolve();
            return delayed.promise;
        };
        const pending = refresh('delayed-poll');
        await started.promise;
        await a.onStateChange(meter, null);
        delayed.resolve(state(10800, 2000));
        await pending;
        for (const key of ['consumptionEvcs', 'evcs.1.powerW', 'evcs.totalPowerW']) {
            assert.equal(a.stateCache[key].value, null, key + ' after source removal');
        }
        await a.onStateChange(meter, state(0, 3000));
        check(0, 3000);
    });
}

test('direct building and grid measurements survive a delayed initial database read and recover after removal', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const house = 'eos-admin.0.devices.house.aliases.v1.r.power';
    const grid = 'eos-admin.0.devices.grid.aliases.v1.r.power';
    a.config.datapoints = { consumptionTotal: house, gridPointPower: grid };
    a.subscribeForeignStates = () => {};
    a._nwStartLiveCoreRefresh = () => {};
    a._nwRefreshLiveCoreDatapoints = async () => {};
    const pending = Promise.withResolvers();
    const started = Promise.withResolvers();
    const timestamp = Date.now() - 2000;
    const sample = (val, ts) => ({ val, ts, q: 0, ack: true });
    const originalRead = a.getForeignStateAsync.bind(a);
    a.getForeignStateAsync = async id => {
        if (id !== house) return originalRead(id);
        started.resolve();
        return pending.promise;
    };
    const startup = a.subscribeConfiguredStates();
    await started.promise;
    await a.onStateChange(house, sample(2620, timestamp));
    pending.resolve(sample(null, timestamp - 5000));
    await startup;
    assert.equal(a.stateCache.consumptionTotal.value, 2620);
    assert.equal(a.stateCache.consumptionTotal.ts, timestamp);

    await a.onStateChange(house, sample(null, timestamp - 1000));
    assert.equal(a.stateCache.consumptionTotal.value, 2620, 'an earlier source observation cannot invalidate the house meter');
    await a.onStateChange(grid, sample(1100, timestamp));
    await a.onStateChange(grid, sample(9000, timestamp - 1000));
    assert.equal(a.stateCache.gridPointPower.value, 1100, 'the balance keeps its latest grid sample');
    await a.onStateChange(house, { ...sample(2620, timestamp + 250), q: 64 });
    assert.equal(readFlowMeasurement(a.stateCache, 'consumptionTotal', Date.now(), 60000), null);
    await a.onStateChange(house, null);
    await a.onStateChange(grid, null);
    for (const key of ['consumptionTotal', 'gridPointPower']) {
        assert.equal(readFlowMeasurement(a.stateCache, key, Date.now(), 60000), null);
    }
    await a.onStateChange(house, sample(0, timestamp + 1000));
    assert.deepEqual(readFlowMeasurement(a.stateCache, 'consumptionTotal', Date.now(), 60000), { value: 0, ts: timestamp + 1000 });
    await a.onStateChange(house, sample(10000, Date.now() + 86400000));
    assert.equal(readFlowMeasurement(a.stateCache, 'consumptionTotal', Date.now(), 60000), null);
    await a.onStateChange(house, sample(1400, timestamp + 1250));
    assert.equal(a.stateCache.consumptionTotal.value, 1400, 'corrected device clock restores the measurement immediately');

    const replacement = 'meter.0.replacement.watts';
    const remapRead = Promise.withResolvers();
    const remapStarted = Promise.withResolvers();
    a.getForeignStateAsync = async id => {
        if (id !== house) return originalRead(id);
        remapStarted.resolve();
        return remapRead.promise;
    };
    const previousSetup = a.subscribeConfiguredStates();
    await remapStarted.promise;
    a.config.datapoints = { consumptionTotal: replacement, gridPointPower: grid };
    await a.subscribeConfiguredStates();
    assert.equal(readFlowMeasurement(a.stateCache, 'consumptionTotal', Date.now(), 60000), null, 'the replacement has not reported yet');
    await a.onStateChange(replacement, sample(700, timestamp - 3000));
    remapRead.resolve(sample(null, timestamp + 1450));
    await previousSetup;
    await a.onStateChange(house, sample(null, timestamp + 1500));
    assert.deepEqual(readFlowMeasurement(a.stateCache, 'consumptionTotal', Date.now(), 60000), { value: 700, ts: timestamp - 3000 });
});

test('five-second inlet samples survive delayed echoes of the local power sum', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const meter = 'eos-admin.0.ocpp.Garage.measurements.reportedInletPowerW_c1';
    const total = 'evcs.totalPowerW';
    const totalId = `${a.namespace}.${total}`;
    a._nwLicenseMaxWallboxes = () => 1;
    a.config.settingsConfig = { evcsCount: 1, evcsList: [{ powerId: meter }] };
    await a.syncSettingsConfigToStates();
    const latest = Date.now();
    const sample = (val, ts) => ({ val, ts, q: 0, ack: true });
    await a.onStateChange(meter, sample(10600, latest - 5000));
    await a.onStateChange(meter, sample(10600, latest));
    for (const echo of [sample(null, latest - 10000), sample(10600, latest - 5000)]) {
        await a.onStateChange(totalId, echo);
        assert.equal(a.stateCache[total].value, 10600);
        assert.equal(a.stateCache[total].ts, latest);
    }
    await a.onStateChange(meter, null);
    await a.onStateChange(totalId, sample(10600, latest));
    assert.equal(a.stateCache[total].value, null, 'a persisted sum cannot resurrect a removed source');
});

test('charging start retains the newest actual load across delayed events, recovery reads and meter changes', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    a._nwLicenseMaxWallboxes = () => 1;
    const stamp = Date.now() - 15000;
    const sample = (val, offset, q = 0) => ({ val, ts: stamp + offset, ack: true, q });
    const meters = ['eos-admin.0.ocpp.Garage.measurements.reportedInletPowerW_c1',
        'eos-admin.0.ocpp.Garage.measurements.powerW', 'eos-admin.0.devices.Wallbox.aliases.v1.r.power', 'meter.0.ev.watts'];
    const total = () => a.stateCache['evcs.totalPowerW']?.value;
    for (const meter of meters) {
        a.config.settingsConfig = { evcsCount: 1, evcsList: [{ powerId: meter }] };
        await a.syncSettingsConfigToStates();
        assert.equal(total() ?? null, null, 'no reading from the previous mapping');
        await a.onStateChange(meter, sample(0, 0));
        assert.equal(total(), 0, 'replacement source may have an earlier clock');
        await a.onStateChange(meter, sample(4135, 5000));
        await a.onStateChange(meter, sample(0, 1000));
        assert.equal(total(), 4135, 'delayed idle event');
        h.states.set(meter, sample(null, 3000, 64));
        await a._nwReadAndApplyEvcsConfiguredId(meter, 'recovery');
        assert.equal(total(), 4135, 'delayed error in database');
        assert.equal(a.stateCache['evcs.1.powerW'].ts, stamp + 5000);
        assert.equal(h.states.get(a.namespace + '.evcs.1.powerW').val, 4135);
        if (meter.includes('.ocpp.')) assert.equal(a.stateCache['evcs.displayPowerW'].value, 4135);
        await a.onStateChange(meter, sample(4135, 5000, 64));
        assert.equal(total(), null, 'a quality change of the current sample is authoritative');
        await a.onStateChange(meter, sample(4250, 10000));
        assert.equal(total(), 4250);
    }
});

test('periodic recovery reconciles hosted charge status, socket, freshness and power after missed events', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const root = 'eos-admin.0.ocpp.Garage';
    const timestamp = Date.now() - 1500;
    const inputs = [
        ['powerId', 'measurements.powerW', 'powerW', 4125],
        ['statusId', 'info.status', 'status', 'Charging'],
        ['chargingStateId', 'transactions.chargingState', 'chargingState', 'Charging'],
        ['activeId', 'transactions.transactionActive', 'active', true],
        ['onlineId', 'info.socketConnected', 'online', true],
        ['dataFreshId', 'health.dataFresh', 'dataFresh', true],
        ['heartbeatId', 'health.lastSeenMs', 'heartbeat', timestamp],
    ];
    const wallbox = { lockWriteId: root + '.control.availability' };
    for (const [field, suffix, , val] of inputs) {
        wallbox[field] = root + '.' + suffix;
        h.states.set(wallbox[field], { val, ack: true, q: 0, ts: timestamp });
    }
    a._nwLicenseMaxWallboxes = () => 1;
    a.config.settingsConfig = { evcsCount: 1, evcsList: [wallbox] };
    await a.syncSettingsConfigToStates();
    a._nwLiveCoreRefreshPlan = a._nwBuildLiveCoreRefreshPlan();
    assert.ok(!a._nwLiveCoreRefreshPlan.some(entry => entry.id === wallbox.lockWriteId));
    await a._nwRefreshLiveCoreDatapoints('missed-event');
    for (const [, , key, val] of inputs) {
        const row = a.stateCache['evcs.1.' + key];
        assert.equal(row?.value, val, key);
        assert.equal(row.ts, timestamp);
    }
});

test('a hosted station clearing its idle zero must accept the first physical reading sampled before status publication', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const root = 'eos-admin.0.ocpp.Garage';
    const meter = root + '.measurements.powerW';
    const idle = root + '.health.availableIdleSinceMs';
    a._nwLicenseMaxWallboxes = () => 1;
    a.config.settingsConfig = { evcsCount: 1, evcsList: [{ powerId: meter }] };
    await a.syncSettingsConfigToStates();
    const stamp = Date.now() - 15000;
    const sample = (val, offset) => ({ val, ts: stamp + offset, lc: stamp + offset, ack: true, q: 0, from: 'system.adapter.' + a.namespace });
    await a.onStateChange(idle, sample(stamp + 1000, 1100));
    await a.onStateChange(meter, sample(0, 1300));
    await a.onStateChange(meter, sample(null, 5100));
    await a.onStateChange(idle, sample(0, 5300));
    await a.onStateChange(meter, sample(11000, 50));
    assert.equal(a.stateCache['evcs.displayPowerW'].value, null, 'the prior charge remains excluded');
    await a.onStateChange(meter, sample(4135, 5000));
    assert.deepEqual(a.stateCache['evcs.displayPowerW'], { value: 4135, ts: stamp + 5000, source: 'aggregate' });
});

test('two connectors mapped to one station meter contribute its observation only once', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const meter = 'ocpp21.0.garage.measurements.powerW';
    const other = 'ocpp21.0.outside.measurements.powerW';
    a._nwLicenseMaxWallboxes = () => 3;
    a.config.settingsConfig = { evcsCount: 3, evcsList: [
        { connectorNo: 1, powerId: meter }, { connectorNo: 2, powerId: meter }, { connectorNo: 1, powerId: other },
    ] };
    await a.syncSettingsConfigToStates();
    assert.deepEqual(a._nwEvcsPowerMeterIds, new Set([meter, other]));
    const ts = Date.now() - 2000;
    h.states.set(meter, { val: 11000, ts, ack: true, q: 0 });
    await a._nwReadAndApplyEvcsConfiguredId(meter);
    assert.equal(a.stateCache['evcs.totalPowerW'].value, null, 'the second station must also have a reading');
    h.states.set(other, { val: 0, ts: ts + 1000, ack: true, q: 0 });
    await a._nwReadAndApplyEvcsConfiguredId(other);
    assert.equal(a.stateCache['evcs.totalPowerW'].value, 11000);
    assert.equal(a.stateCache['evcs.totalPowerW'].ts, ts);
    assert.equal(a.stateCache['evcs.2.powerW'].value, 11000, 'both rows can still observe the shared meter');
});

test('hosted OCPP idle confirmation reaches LIVE while the selected inlet meter retains its last physical sample', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const a = h.adapter;
    const root = 'eos-admin.0.ocpp.Garage';
    const meter = root + '.measurements.reportedInletPowerW_c1';
    const idle = root + '.health.availableIdleSinceMs';
    a._nwLicenseMaxWallboxes = () => 2;
    a.config.settingsConfig = { evcsCount: 1, evcsList: [{ powerId: meter }] };
    a.config.datapoints = { consumptionEvcs: meter };
    await a.syncSettingsConfigToStates();
    const stamp = Date.now() - 15000;
    const owner = 'system.adapter.eos-admin.0';
    const sample = (val, ts, lc = ts) => ({ val, ts, lc, ack: true, q: 0, from: owner });
    const display = () => a.stateCache['evcs.displayPowerW'];
    const publish = async (id, state) => {
        h.states.set(id, state);
        await a.onStateChange(id, state);
    };
    await publish(meter, sample(10600, stamp));
    assert.equal(display().value, 10600);
    await publish(idle, sample(stamp + 1000, stamp + 1400));
    assert.deepEqual(display(), { value: 0, ts: stamp + 1400, source: 'aggregate' });
    assert.equal(a.stateCache['evcs.totalPowerW'].value, 10600);
    assert.equal(a.stateCache['evcs.1.powerW'].ts, stamp);
    assert.equal(h.states.has(a.namespace + '.evcs.displayPowerW'), false, 'display never becomes a physical ioBroker measurement');
    await publish(idle, sample(stamp + 1000, stamp + 5000, stamp + 1400));
    assert.equal(display().ts, stamp + 5000, 'only a new owner confirmation renews the idle result');
    await publish(idle, sample(0, stamp + 6000)); // new transaction, no physical sample yet
    assert.equal(display().value, null);
    await publish(meter, sample(7400, stamp + 5900));
    assert.equal(display().value, 7400, 'a physical sample that revoked Available can precede its health publication');
    await publish(meter, sample(8200, stamp + 7000));
    assert.equal(display().value, 8200);
    await publish(idle, sample(stamp + 8000, stamp + 8100));
    await publish(meter, sample(9900, stamp + 9000));
    assert.equal(display().value, 9900, 'a newer physical observation wins immediately');
    await publish(idle, { ...sample(stamp + 11000, stamp + 12000), from: 'system.adapter.foreign.0' });
    assert.equal(display().value, 9900);
    a.config.settingsConfig.evcsCount = 2;
    a.config.settingsConfig.evcsList.push({ powerId: 'meter.0.secondWallbox' });
    await a.syncSettingsConfigToStates();
    a.config.datapoints = {};
    await publish(idle, sample(stamp + 11000, stamp + 13000));
    assert.equal(display().value, null, 'even confirmed idle cannot account for another unobserved wallbox');
    await publish('meter.0.secondWallbox', sample(3200, stamp + 12500));
    assert.deepEqual(display(), { value: 3200, ts: stamp + 12500, source: 'aggregate' });
    await a.onStateChange(idle, null);
    assert.equal(display().value, null, 'removed evidence cannot resurrect a physical sample from the previous session');
});

test('measurement reader does not evaluate accessors or inherited cache records', () => {
    const fail = () => { throw new Error('must never invoke'); };
    for (const field of ['value', 'ts', 'q']) {
        const record = { value: 12, ts: now };
        Object.defineProperty(record, field, { get: fail });
        assert.equal(readFlowMeasurement({ sample: record }, 'sample', now, 60000), null);
    }
    assert.equal(readFlowMeasurement(Object.create({ sample: { value: 12, ts: now } }), 'sample', now, 60000), null);
});

test('Auto PV rejects bad quality and missing timestamps; persistent PV agrees with API snapshot', async () => {
    for (const variant of ['quality', 'noTimestamp', 'future', 'invalid']) {
        const a = fixture();
        delete a.config.datapoints.pvPower;
        const sample = { val: 2500, ts: now - 1000 };
        if (variant === 'quality') sample.q = 64;
        if (variant === 'noTimestamp') delete sample.ts;
        if (variant === 'future') sample.ts = now + 1;
        if (variant === 'invalid') sample.val = false;
        a._derivedFlow.auto.pvInverters = { list: [{ powerId: 'pv.raw' }], cache: new Map([['pv.raw', sample]]) };
        await a.updateDerivedFlowStates();
        assert.equal(value(a, 'derived.core.pv.totalW'), null, variant);
        assert.equal(a.writes['derived.core.pv.totalW'].val, null, variant);
        assert.equal(value(a, 'derived.core.building.loadTotalW'), null, variant);
    }
    const a = fixture();
    await a.updateDerivedFlowStates();
    assert.equal(a.writes['derived.core.pv.totalW'].val, 2500);
    assert.equal(a.writes['derived.core.pv.totalW'].ts, now - 1000);
});

test('TS candidate cannot resurrect an invalid balance or overwrite a fresh direct observation', async () => {
    const a = fixture({ pvPower: null });
    a._nwBuildEffectiveEnergyFlowValues = runtime => ({ ...runtime, buildingLoadW: 99999, switchState: { publishedSource: 'ts-normal' } });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
});

test('extra production adds distinct configured BHKW and generator sources once with shared snapshot contract', async () => {
    const a = fixture({ producer1Power: 2000, 'bhkw.devices.b1.powerW': 2000, 'generator.devices.g1.powerW': 1000 }, { dps: { producer1Power: 'chp.power' } });
    a.config.bhkw = { devices: [{ enabled: true, powerReadId: 'chp.power', idx: 1 }] };
    a.config.generator = { devices: [{ enabled: true, powerReadId: 'generator.power', idx: 1 }] };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.production.extraW'), 3000);
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 12100);
    a.stateCache['generator.devices.g1.powerW'].ts = now - 70000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.production.extraW'), null);
    assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
});

test('source timestamps include only selected contributors and numeric text has bounded decimal syntax', async () => {
    const a = fixture({ producer1Power: 5000 });
    a.stateCache.producer1Power.ts = now - 59000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 9100);
    assert.equal(a.stateCache['derived.core.pv.totalW'].ts, now - 1000);
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, now - 1000);
    assert.equal(readFlowMeasurement({ p: { value: '1,5', ts: now } }, 'p', now, 60000).value, 1.5);
    for (const invalid of ['0x10', '1e99', '1'.repeat(65), '', ' ', false, null]) {
        assert.equal(readFlowMeasurement({ p: { value: invalid, ts: now } }, 'p', now, 60000), null);
    }
});

test('legacy flow-slot aliases remain part of the balance and duplicate consumer mappings subtract once', async () => {
    const a = fixture({ 'flow.pv1': 1000, 'flow.heat1': 500 });
    a._nwGetFlowSlotInfo = (kind, index) => index === 1 || (kind === 'consumers' && index === 2)
        ? { objectId: kind === 'producers' ? 'extra.pv' : 'heat.power', stateKey: kind === 'producers' ? 'flow.pv1' : 'flow.heat1' } : null;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 10100);
    assert.equal(value(a, 'derived.core.building.loadRestW'), 9600);
});

test('remaining building load subtracts only overlapping meters in the selected EV source', async () => {
    const meter = 'eos-admin.0.ocpp.Garage.measurements.reportedInletPowerW_c1';
    const other = 'meter.0.ev-parking.power';
    const a = fixture({
        pvPower: 0, gridPointPower: 13200, batteryPower: 0,
        'evcs.totalPowerW': 10600, consumer1Power: 10600, consumer2Power: 350,
    }, { evcsCount: 1, dps: { consumer1Power: meter, consumer2Power: 'meter.0.rod.power' } });
    a._nwEvcsPowerMeterIds = new Set([meter]);
    const remaining = async () => {
        await a.updateDerivedFlowStates();
        return value(a, 'derived.core.building.loadRestW');
    };
    assert.equal(await remaining(), 2250, '10.6 kW appears in both EV and slot 1');
    a.config.datapoints.consumptionEvcs = other;
    a.stateCache.consumptionEvcs = { value: 0, ts: now };
    assert.equal(await remaining(), 2250, 'independent 0 W override leaves slot 1 as a consumer');
    a.stateCache.consumptionEvcs.q = 64;
    assert.equal(await remaining(), 2250, 'quality loss switches overlap detection to connector meters');
    a.config.datapoints.consumer1Power = other;
    assert.equal(await remaining(), null, 'fallback cannot exclude the expired override ID from independent slots');
    a.config.datapoints.consumptionEvcs = meter;
    a.config.datapoints.consumer1Power = meter;
    a.stateCache.consumptionEvcs = { value: 10800, ts: now };
    assert.equal(await remaining(), 2050, 'explicit override overlaps slot 1');
    a.stateCache.consumer2Power.q = 64;
    assert.equal(await remaining(), null, 'independent consumer still requires its own valid sample');
});

test('a legacy heat meter is accounted once; separate pumps and stale or missing measurements stay distinct', async () => {
    const a = fixture({ consumptionHeating: 750, consumer10Power: 750 }, { dps: { consumptionHeating: 'heat.one', consumer10Power: 'heat.one' } });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 8350);
    a.config.datapoints.consumer10Power = 'heat.two';
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 7600);
    delete a.config.datapoints.consumer10Power;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 8350);
    a.stateCache.consumptionHeating.ts = now - 121_000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), null);
    a.stateCache.consumptionHeating = { value: 0, ts: now };
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadRestW'), 9100);
});

test('EV mirror carries source quality and timestamp through actual updateValue aggregation', async () => {
    const a = fixture({}, { evcsCount: 1 });
    a.namespace = 'eos-admin.0';
    a._nwScaleMappedValue = (_key, _id, raw) => raw;
    a._nwEvcsMirrorValue = (_binding, raw) => raw;
    const binding = { key: 'evcs.1.powerW', configuredId: 'charger.power' };
    await a._nwPublishEvcsInputBinding(binding, { val: 3700, ts: now - 1000, q: 64 }, 'charger.power');
    assert.equal(a.stateCache['evcs.1.powerW'].q, 64);
    assert.equal(a._nwRawValueCache['evcs.1.powerW'].q, 64);
    assert.equal(value(a, 'evcs.totalPowerW'), null);
    await a._nwPublishEvcsInputBinding(binding, { val: 3700, ts: now - 1000, q: 0 }, 'charger.power');
    assert.equal(value(a, 'evcs.totalPowerW'), 3700, 'quality change with same value/time must be applied');
    await a._nwPublishEvcsInputBinding(binding, { val: 3700 }, 'charger.power');
    assert.equal(a.stateCache['evcs.1.powerW'].ts, null);
    assert.equal(value(a, 'evcs.totalPowerW'), null);
    assert.equal(a.writes['evcs.1.powerW'].q, 64);
});

test('a failed building state write is retried for the same physical observation', async () => {
    const meter = 'derived.core.building.loadTotalW';
    const a = fixture({consumptionTotal: 900}, {dps: {consumptionTotal: 'house.w'}});
    await a.updateDerivedFlowStates();
    const store = a.setStateAsync;
    let attempts = 0;
    a.setStateAsync = async (id, row) => {
        if (id === meter && ++attempts === 1) throw Error('simulated write failure');
        return store(id, row);
    };
    a.stateCache.consumptionTotal = {value: 1300, ts: now};
    await assert.rejects(a.updateDerivedFlowStates(), /simulated write failure/);
    await a.updateDerivedFlowStates();
    assert.equal(a.writes[meter].val, 1300);
    assert.equal(a.stateCache[meter].value, 1300);
    assert.equal(a.writes[meter].ts, now);
    await a.updateDerivedFlowStates();
    assert.equal(attempts, 2);
});


test('independent AC and DC PV add at equal power, and a missing configured DC meter invalidates the balance', async () => {
    const a = fixture({ pvPower: 1000, gridPointPower: 300, batteryPower: 0, 'speicher.dcPvPowerW': 1000 });
    a.config.storage = { coupling: 'dc', datapoints: { dcPvPowerObjectId: 'hybrid.dc' } };
    a._nwGetStorageControlAuthority = () => ({ selectedTopology: 'single' });
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 2300);
    for (const sample of [{value: null, ts: now}, {value: 1000, ts: now, q: 64}, {value: 1000, ts: now - 61000}]) {
        a.stateCache['speicher.dcPvPowerW'] = sample;
        await a.updateDerivedFlowStates();
        assert.equal(value(a, 'derived.core.building.quality'), 'missing-pv');
        assert.equal(value(a, 'derived.core.building.loadTotalW'), null);
    }
    a.config.storage.datapoints.dcPvPowerObjectId = a.config.datapoints.pvPower;
    await a.updateDerivedFlowStates();
    assert.equal(value(a, 'derived.core.building.loadTotalW'), 1300);
});

test('measured zero from DC-only and farm-only PV remains an observation, and farm missing is a gap', async () => {
    for (const selectedTopology of ['single', 'farm']) {
        const a = fixture({pvPower: null, gridPointPower: 300, batteryPower: 0, 'speicher.dcPvPowerW': 0,
            'storageFarm.totalBatteryPowerW': 0, 'storageFarm.totalPvPowerW': 0,
            'storageFarm.pvSourcesTotal': 1, 'storageFarm.pvSourcesOnline': 1}, {dps:{pvPower:''}});
        a._nwGetStorageControlAuthority = () => ({selectedTopology});
        a.config.storage = {coupling:'dc', datapoints:{dcPvPowerObjectId:'hybrid.dc'}};
        if (selectedTopology === 'farm') {
            a._nwStorageFarmIsActiveFromCache = () => true;
            a._nwGetNumberFromCache = key => numericMeasurement(a.stateCache[key]?.value);
            a._nwResolveStorageFarmMetricsFromCache = Actual.prototype._nwResolveStorageFarmMetricsFromCache;
        }
        await a.updateDerivedFlowStates();
        assert.equal(value(a,'derived.core.building.loadTotalW'), 300);
        assert.equal(value(a,'derived.core.pv.totalW'), 0);
        const pvKey = selectedTopology === 'farm' ? 'storageFarm.totalPvPowerW' : 'speicher.dcPvPowerW';
        a.stateCache[pvKey] = {value:0, ts:now, q:64};
        await a.updateDerivedFlowStates();
        assert.equal(value(a,'derived.core.building.loadTotalW'), null);
    }
});

test('persisted meter timeout applies to a direct building meter without refreshing the timestamp', async () => {
    const a = fixture({ consumptionTotal:1200, pvPower:null }, {dps:{consumptionTotal:'house.power'}});
    delete a.config.settings.deviceStaleTimeoutSec;
    a.stateCache['settings.deviceStaleTimeoutSec'] = {value:300, ts:now-86400000};
    a.stateCache.consumptionTotal.ts = now-90000;
    await a.updateDerivedFlowStates();
    assert.equal(value(a,'derived.core.building.loadTotalW'),1200);
    assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts,now-90000);
});

test('scheduled publication retries once after a transient error even without another meter event', async () => {
    const a = fixture();
    const timers = new Map();
    a._nwSetTimeout = (cb, ms) => { const ref = Symbol(); timers.set(ref, { cb, ms }); return ref; };
    a._nwClearTimeout = ref => timers.delete(ref);
    a.scheduleDerivedFlowUpdate = Actual.prototype.scheduleDerivedFlowUpdate.bind(a);
    let attempts = 0;
    a.updateDerivedFlowStates = async () => { if (++attempts === 1) throw Error('unavailable'); };
    async function next() {
        const [ref, item] = timers.entries().next().value;
        timers.delete(ref);
        await item.cb();
    }
    a.scheduleDerivedFlowUpdate('meter');
    await next();
    assert.equal(timers.size, 1);
    assert.equal([...timers.values()][0].ms, 1000);
    await next();
    await next();
    assert.equal(attempts, 2);
    assert.equal(timers.size, 0);
});

test('headless measurement updates do not allocate SSE batches and connected clients share one patch', () => {
    const a = fixture();
    a.sseClients = new Set();
    a.updateValue('pvPower', 701, now);
    assert.equal(a.stateCache.pvPower.value, 701);
    assert.equal(a._ssePendingPayload, null);
    const scheduled = [];
    a._nwSetTimeout = callback => { scheduled.push(callback); return 1; };
    const chunks = [];
    a._nwSseGuard = { broadcast: payload => chunks.push(payload) };
    a.sseClients.add({internal: true});
    a.updateValue('pvPower', 800, now);
    const patch = a._ssePendingPayload;
    a.updateValue('gridPointPower', 300, now);
    assert.equal(a._ssePendingPayload, patch);
    assert.equal(scheduled.length, 1);
    scheduled[0]();
    assert.equal(chunks.length, 1);
    const data = JSON.parse(chunks[0].internalChunk.slice('data: '.length)).payload;
    assert.equal(data.pvPower.value, 800);
    assert.equal(data.gridPointPower.value, 300);
    assert.equal(a._ssePendingPayload, null);
});

test('equal zero readings remain reliable through refresh, expire once at the actual timeout and recover with new physical timestamp', async () => {
    const a = fixture({pvPower:0, gridPointPower:300, batteryPower:0, consumptionTotal:0}, {dps:{consumptionTotal:'house.meter'}});
    useMeterResolvers(a);
    a.stateCache['settings.deviceStaleTimeoutSec'] = { value: 300, ts: now-900000 };
    const sourceTime = now;
    for (const key of ['pvPower','gridPointPower','batteryPower','consumptionTotal']) a.stateCache[key].ts = sourceTime;
    try {
        for (const age of [0, 90000, 299999, 300000]) {
            now = sourceTime + age;
            await a.updateDerivedFlowStates('poll');
            assert.equal(value(a,'derived.core.building.loadTotalW'),0, String(age));
            assert.equal(a.stateCache['derived.core.building.loadTotalW'].ts, sourceTime, String(age));
        }
        now++;
        await a.updateDerivedFlowStates('poll');
        assert.equal(value(a,'derived.core.building.loadTotalW'),null);
        for (const key of ['pvPower','gridPointPower','batteryPower']) a.stateCache[key].ts = now;
        await a.updateDerivedFlowStates('new physical telemetry');
        assert.equal(value(a,'derived.core.building.loadTotalW'),300);
        assert.match(value(a,'derived.core.building.loadSource'),/^balance/);
        a.stateCache.consumptionTotal.ts = now;
        await a.updateDerivedFlowStates('direct meter recovered');
        assert.equal(value(a,'derived.core.building.loadTotalW'),0);
    } finally { now = sourceTime; }
});

test('DC mapping keeps real zero and source time, skips identical polls and clears invalid measurements', async () => {
    const { SpeicherMappingModule } = require('../ui/ems/modules/storage-mapping');
    const { DatapointRegistry } = require('../ui/ems/datapoints');
    const writes = [];
    const adapter = {config:{storage:{coupling:'dc',datapoints:{dcPvPowerObjectId:'hybrid.dc'}}},
        log:{debug(){}}, async getStateAsync(){ return null; }, async setStateAsync(key,state){ if(key==='speicher.dcPvPowerW') writes.push(state); }};
    const registry = new DatapointRegistry(adapter);
    registry.byKey.set('st.dcPvPowerW',{objectId:'hybrid.dc',scale:1,offset:0,unitScale:1});
    const physical = (value, ts, q = 0) => registry.cacheByObjectId.set('hybrid.dc',{val:value,ts,sourceTs:ts,q,ack:true});
    const t = Date.now()-1000;
    const mapping = new SpeicherMappingModule(adapter,registry);
    physical(0,t);
    await mapping.tick();
    assert.deepEqual(writes.at(-1), {val:0,ack:true,ts:t});
    await mapping.tick();
    assert.equal(writes.length,1);
    physical(0,t+100);
    await mapping.tick();
    assert.equal(writes.at(-1).ts,t+100);
    physical(2500,t+200,64);
    await mapping.tick();
    assert.equal(writes.at(-1).val,null);
    registry.cacheByObjectId.clear();
    await mapping.tick();
    assert.equal(writes.length,3);
});

test('a complete farm may replace a confirmed absent template meter; an actual invalid meter is still required', async () => {
    const template = require('../ui/io-package.json').native.datapoints.pvPower;
    const a = fixture({gridPointPower:300,batteryPower:0,'storageFarm.totalPvPowerW':5000,
        'storageFarm.totalPvDcPowerW':5000, 'storageFarm.pvSourcesTotal':1,
        'storageFarm.pvSourcesJson':JSON.stringify([{id:'hybrid.farm',coupling:'dc',online:true,powerW:5000}])},
        {dps:{pvPower:template}});
    delete a.stateCache.pvPower;
    a._nwGetStorageControlAuthority = () => ({selectedTopology:'farm'});
    a._nwStorageFarmIsActiveFromCache = () => true;
    a._nwGetNumberFromCache = key => numericMeasurement(a.stateCache[key]?.value);
    a._nwResolveStorageFarmMetricsFromCache = Actual.prototype._nwResolveStorageFarmMetricsFromCache;
    let exists = true;
    a.getForeignObjectAsync = async () => exists ? {type:'state'} : null;
    await a.updateDerivedFlowStates();
    assert.equal(value(a,'derived.core.pv.totalW'),null);
    exists = false;
    a._nwTemplatePvCheck = null;
    await a.updateDerivedFlowStates();
    assert.equal(value(a,'derived.core.pv.totalW'),5000);
    a.stateCache.pvPower = {value:1000,q:64,ts:now};
    await a.updateDerivedFlowStates();
    assert.equal(value(a,'derived.core.pv.totalW'),null);
});

test('unrelated automatic inverter cannot replace a failed configured AC meter', async () => {
    const a = fixture({pvPower:null,gridPointPower:300,batteryPower:0});
    a._derivedFlow.auto.pvInverters = {list:[{powerId:'other.inverter'}],cache:new Map([['other.inverter',{val:1000,ts:now}]])};
    await a.updateDerivedFlowStates();
    assert.equal(value(a,'derived.core.building.quality'),'missing-pv');
    assert.equal(value(a,'derived.core.building.loadTotalW'),null);
});

test('field readings of 1.2 kW PV, 0.5 kW export and a negative 1.8 kW battery distinguish raw direction, measured demand and incomplete telemetry', async () => {
    function field({ invert = true, direct = false } = {}) {
        const mappedHouse = direct ? { consumptionTotal: 'house.activePower' } : {};
        const values = { pvPower: 1200, gridPointPower: -500, batteryPower: -1800, 'evcs.totalPowerW': 0, storageSoc: 27 };
        if (direct) values.consumptionTotal = 2500;
        const a = fixture(values, { evcsCount: 1, dps: mappedHouse });
        useMeterResolvers(a);
        a._nwIsBatterySignInverted = Actual.prototype._nwIsBatterySignInverted;
        a.config.settings.flowInvertBattery = invert;
        return a;
    }
    for (const direct of [true, false]) {
        const a = field({ direct });
        await a.updateDerivedFlowStates();
        assert.equal(value(a, 'evcs.totalPowerW'), 0);
        assert.equal(value(a, 'storageSoc'), 27);
        assert.equal(value(a, 'derived.core.pv.totalW'), 1200);
        assert.equal(value(a, 'derived.core.grid.netW'), -500);
        assert.equal(value(a, 'derived.core.storage.netW'), 1800, 'canonical battery direction is positive during discharge');
        assert.equal(a.writes['derived.core.building.loadTotalW'].val, 2500);
        assert.equal(a.writes['derived.core.building.loadRestW'].val, 2500);
        assert.equal(a.writes['derived.core.building.loadSource'].val, direct ? 'mapped:consumptionTotal' : 'balance:pv+nvp+storage');
        assert.equal(a.writes['derived.core.building.quality'].val, 'ok');
    }

    const charging = field({ invert: false });
    await charging.updateDerivedFlowStates();
    assert.equal(value(charging, 'derived.core.storage.netW'), -1800, 'a negative value already displayed by EOS is charging');
    assert.equal(charging.writes['derived.core.building.loadTotalW'].val, null);
    assert.equal(charging.writes['derived.core.building.loadSource'].val, 'invalid:negative-balance');
    assert.equal(charging.writes['derived.core.building.quality'].val, 'invalid-balance');

    const missing = field();
    missing._nwRawValueCache.gridPointPower.q = 64;
    await missing.updateDerivedFlowStates();
    assert.equal(missing.writes['derived.core.building.loadTotalW'].val, null);
    assert.equal(missing.writes['derived.core.building.quality'].val, 'missing-grid');
});
