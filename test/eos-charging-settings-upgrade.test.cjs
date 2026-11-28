/** Copyright (c) 2026 NexoWatt. Local controller fixtures, no device writes. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');
const { chargingFallbackKw, deriveChargingConnectorCapacityW } = require('../ui/ems/charging-budget-helpers');
const { EmsEngine } = require('../ui/ems/engine');
const { resolveStoragePvSeason } = require('../ui/ems/modules/storage-control');
const { makeHarness } = require('../ui/scripts/verify-rc60-universal-auto-wallbox');
const { installerSettingDefinitions } = require('../ui/lib/installer-scalar-settings');
const prefix = 'eos-admin.0.';
const configId = prefix + 'installer.configJson';

async function runtime(t, patch = {}) {
    const h = await createHarness();
    t.after(h.close);
    // Keep the actual persistence function and the actual HTTP boundary. Only the
    // controller storage, authenticated session and clock of the fixture are simulated.
    delete h.adapter.persistInstallerConfigToState;
    h.states.set(configId, { val: JSON.stringify(patch), ack: true, ts: 100 });
    await h.adapter.loadInstallerConfigFromState();
    const token = await h.login('installer');
    h.set = (scope, key, value) => h.request('/api/set', { token, method: 'POST', body: { scope, key, value } });
    return h;
}

test('an explicit zero fallback survives Installer JSON, customer config, engine and capacity calculation', async t => {
    const h = await runtime(t, { settingsConfig: { evcsMaxPowerKw: 0, evcsCount: 0, evcsList: [] } });
    await h.adapter.syncSettingsConfigToStates();
    assert.equal(h.states.get(prefix + 'settings.evcsMaxPower').val, 0);
    assert.equal((await h.request('/config', { token: await h.login('kunde') })).data.settingsConfig.evcsMaxPowerKw, 0);
    assert.equal(EmsEngine.prototype._buildChargingConfig.call({ adapter: h.adapter }).chargingCfg.infrastructurePerConnectorFallbackW, 0);
    for (const raw of [0, '0']) assert.equal(chargingFallbackKw(raw), 0);
    for (const raw of [null, '', false, true, 'invalid', -4, Infinity]) assert.equal(chargingFallbackKw(raw), 11);
    const box = { setCurrentAId: 'synthetic.set', phases: 3 };
    assert.equal(deriveChargingConnectorCapacityW(box, 0), 0);
    assert.equal(deriveChargingConnectorCapacityW({ ...box, maxCurrentA: 12 }, 0), 8280);
    assert.equal(deriveChargingConnectorCapacityW({ ...box, maxPowerW: 8000 }, 0), 8000);
    assert.equal(deriveChargingConnectorCapacityW({ ...box, chargerType: 'dc' }, 0), 0);
});

test('zero fallback and missing ratings cannot turn a boost into a positive command', async t => {
    const h = makeHarness({ userMode: 'boost', status: 'Charging', wallbox: { maxA: 0, maxPowerW: 0 } });
    t.after(() => h.stop());
    h.adapter.config.chargingManagement.infrastructurePerConnectorFallbackW = 0;
    const out = await h.tick();
    assert.equal(out.targetPowerW, 0);
    assert.equal(h.localStates.get('chargingManagement.wallboxes.lp1.electricalLimitsValid'), false);
    assert.equal(h.writes.some(write => /\.(setA|setW)$/.test(write.key) && write.value > 0), false);
});

test('groups-only legacy state reaches both dispatch configuration and Installer while an explicit empty list wins', async t => {
    const h = await runtime(t);
    const groups = [{ name: 'West', enabled: true, socMin: 12, priority: 0 }, { name: 'Ost', enabled: false, priority: 0 }];
    const raw = JSON.stringify(groups, null, 2);
    h.states.set(prefix + 'storageFarm.configJson', { val: '[{"name":"Pack","group":"West"}]', ack: true });
    h.states.set(prefix + 'storageFarm.groupsJson', { val: raw, ack: true, ts: 1 });
    h.states.set(prefix + 'storageFarm.mode', { val: 'groups', ack: true, ts: 2 });
    const token = await h.login('installer');
    await h.adapter.syncStorageFarmDefaultsToStates();
    await h.adapter.syncStorageFarmConfigFromAdmin();
    await h.adapter.syncStorageFarmConfigFromAdmin();
    assert.equal(h.states.get(prefix + 'storageFarm.groupsJson').val, raw);
    assert.equal(h.states.get(prefix + 'storageFarm.mode').ts, 2);
    assert.equal(h.adapter._sfGetNormalizedFarmConfig().mode, 'groups');
    assert.deepEqual(h.adapter._sfGetNormalizedFarmConfig().groups.map(g => g.name), ['West']);
    assert.deepEqual((await h.request('/api/installer/config', { token })).data.config.storageFarm.groups, groups);
    h.states.set(configId, { val: JSON.stringify({ storageFarm: { mode: 'pool', groups: [] } }), ack: true });
    await h.adapter.loadInstallerConfigFromState();
    assert.deepEqual((await h.request('/api/installer/config', { token })).data.config.storageFarm.groups, []);
    await h.adapter.syncStorageFarmConfigFromAdmin();
    assert.equal(h.states.get(prefix + 'storageFarm.groupsJson').val, '[]');
    assert.equal(h.states.get(prefix + 'storageFarm.mode').val, 'pool');
});

test('unreadable or malformed legacy farm settings fail before any group or mode write', async t => {
    const h = await runtime(t);
    h.states.set(prefix + 'storageFarm.groupsJson', { val: '{broken', ack: true });
    h.states.set(prefix + 'storageFarm.mode', { val: 'groups', ack: true, ts: 1 });
    await assert.rejects(h.adapter.syncStorageFarmConfigFromAdmin(), /EOS_STORAGE_FARM_STATE_INIT_FAILED/);
    const read = h.adapter.getStateAsync.bind(h.adapter);
    h.adapter.getStateAsync = key => key === 'storageFarm.groupsJson' ? Promise.reject(new Error('offline')) : read(key);
    await assert.rejects(h.adapter.syncStorageFarmConfigFromAdmin(), /EOS_STORAGE_FARM_STATE_INIT_FAILED/);
    assert.equal(h.states.get(prefix + 'storageFarm.mode').ts, 1);
    assert.equal(h.states.get(prefix + 'storageFarm.groupsJson').val, '{broken');
});

test('confirmed local installer values survive a new owner and preserve unrelated installer configuration', async t => {
    const h = await runtime(t, { installerConfig: { socMin: 18, siteCustom: 'previous' } });
    const values = { adminUrl: '', gridConnectionPower: 0, para14a: false, chargepoints: 0, storageCount: 0,
        storagePower: 0, emsMode: 0, socMin: 33, socPeakRange: 0, chargePowerMax: 2, dischargePowerMax: 3,
        chargeLimitMax: 4, dischargeLimitMax: 5 };
    assert.deepEqual(Object.keys(values).sort(), Object.keys(installerSettingDefinitions).sort());
    for (const [key, value] of Object.entries(values)) {
        const response = await h.set('installer', key, value);
        assert.equal(response.status, 200, key);
        assert.equal(h.states.get(prefix + 'installer.' + key).ack, true, key);
    }
    const disk = JSON.parse(h.states.get(configId).val);
    assert.equal(disk.installerConfig.siteCustom, 'previous');
    const reboot = await runtime(t, disk);
    await reboot.adapter.syncInstallerConfigToStates();
    for (const [key, value] of Object.entries(values)) assert.equal(reboot.states.get(prefix + 'installer.' + key).val, value, key);
    assert.equal((await h.set('installer', 'socMin', 101)).status, 400);
    assert.equal((await h.set('installer', 'configJson', '{}')).status, 400);
    h.adapter.config.installer = { storagePower: 'synthetic.station.power' };
    assert.equal((await h.set('installer', 'storagePower', 2500)).status, 200);
    assert.equal(h.states.get('synthetic.station.power').val, 2500);
    assert.equal(JSON.parse(h.states.get(configId).val).installerConfig.storagePower, 0);
});

test('a stalled or failed config commit never confirms a local installer write or overwrites an unrelated concurrent edit', async t => {
    const h = await runtime(t, { installerConfig: { socMin: 18 } });
    const commit = h.adapter.persistInstallerConfigToState.bind(h.adapter);
    const entered = Promise.withResolvers(), release = Promise.withResolvers();
    h.adapter.persistInstallerConfigToState = async patch => { entered.resolve(); await release.promise; return commit(patch); };
    const first = h.set('installer', 'socMin', 33);
    await entered.promise;
    const busy = await h.set('installer', 'gridConnectionPower', 7000);
    release.resolve();
    assert.equal((await first).status, 200);
    assert.equal(busy.status, 409);
    h.adapter.persistInstallerConfigToState = async () => false;
    assert.equal((await h.set('installer', 'socMin', 45)).status, 503);
    assert.equal(h.states.get(prefix + 'installer.socMin').val, 33);
    assert.equal(JSON.parse(h.states.get(configId).val).installerConfig.socMin, 33);
    h.adapter._nwInstallerConfigHydrated = false;
    assert.equal((await h.set('installer', 'socMin', 55)).status, 503);
});

test('upgrade recovers only newer local installer values authored by the adapter and never replays a mapped command', async t => {
    const h = await runtime(t, { installerConfig: { socMin: 18, storagePower: 100, socPeakRange: 20, chargepoints: 2 } });
    h.adapter.config.installer = { storagePower: 'synthetic.station.power' };
    const install = (key, val, ts, from = 'system.adapter.eos-admin.0') =>
        h.states.set(prefix + 'installer.' + key, { ack: false, ts, from, val });
    install('socMin', 33, 101);
    install('storagePower', 3000, 104);
    install('socPeakRange', 51, 99);
    install('chargepoints', 4, 106, 'system.adapter.other.0');
    await h.adapter.loadInstallerConfigFromState();
    await h.adapter.syncInstallerConfigToStates();
    const stored = JSON.parse(h.states.get(configId).val).installerConfig;
    assert.equal(stored.socMin, 33);
    assert.equal(stored.storagePower, 100);
    assert.equal(stored.socPeakRange, 20);
    assert.equal(stored.chargepoints, 2);
    assert.equal(h.states.has('synthetic.station.power'), false);
});

test('PV season preference supports explicit off/on and retains manual quarter factors', async t => {
    const h = await runtime(t);
    await h.adapter.ensureSettingsStates();
    const key = 'tariffPvSeasonAiEnabled';
    const value = () => h.states.get(prefix + 'settings.' + key).val;
    assert.equal(value(), true, 'fresh default');
    const dp = { getBoolean: name => name.endsWith('AiEnabled') ? value() : true, getNumber: () => 0.6 };
    const season = () => resolveStoragePvSeason(dp, new Date(2026, 0, 1), 10, 10);
    assert.equal((await h.set('settings', key, false)).status, 200);
    await h.adapter.ensureSettingsStates();
    assert.equal(value(), false);
    assert.equal(season().pvSeasonFactor, 0.6);
    assert.equal((await h.set('settings', key, true)).status, 200);
    assert.equal(season().pvSeasonAiUsed, true);
    assert.ok(Math.abs(season().pvSeasonFactor - 0.69) < 1e-9);
    assert.equal((await h.set('settings', key, 'false')).status, 400);
    assert.equal(resolveStoragePvSeason({ getBoolean: () => false }, Date.now(), 20, 10).pvSeasonFactor, 1);
    assert.equal(resolveStoragePvSeason({ getBoolean() { throw Error('unavailable'); } }, Date.now(), 20, 10).pvSeasonAiUsed, false);
});

test('rendering a saved PV season setting does not send commands, and a subsequent operator action still saves', async t => {
    const vm = require('node:vm');
    const ts = require('typescript');
    const source = require('node:fs').readFileSync(require.resolve('../ui/www/app.js'), 'utf8');
    const ast = ts.createSourceFile('app.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const functionNamed = name => ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
    const binding = functionNamed('bindInputValue');
    const render = functionNamed('initSettingsPanel').body.statements.find(node => ts.isVariableStatement(node)
        && node.declarationList.declarations.some(decl => decl.name.getText(ast) === 'updatePvSeasonUi'));
    const h = await runtime(t);
    for (const enabled of [true, false]) {
        const calls = [];
        const input = Object.assign(new EventTarget(), { checked: false, type: 'checkbox', dataset: { key: 'tariffPvSeasonAiEnabled' } });
        const context = vm.createContext({ Event, pvSeasonToggle: { checked: enabled }, pvSeasonAiToggle: input,
            pvSeasonBlock: { style: {} }, pvSeasonAiHint: { style: {} }, pvSeasonManualBlock: null,
            pvSeasonManualBtn: null, pvSeasonManualOpen: false, window: { latestState: { 'settings.tariffPvSeasonAiEnabled': { value: false } } },
            chargingControlFetch: (url, options) => { const write = JSON.parse(options.body); calls.push(h.set(write.scope, write.key, write.value)); return calls.at(-1); } });
        vm.runInContext(binding.getText(ast) + '\n' + render.getText(ast)
            + "\nbindInputValue(pvSeasonAiToggle, 'settings.tariffPvSeasonAiEnabled'); updatePvSeasonUi();", context);
        assert.equal(input.checked, false);
        assert.equal(calls.length, 0);
        input.checked = true;
        input.dispatchEvent(new Event('change'));
        assert.equal((await calls[0]).status, 200);
    }
});
