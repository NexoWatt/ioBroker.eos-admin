'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');

function openAppCenterFarm(config) {
    const file = require.resolve('../ui/www/ems-apps.js');
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const names = new Set(['_clampInt', 'normalizeStorageVendorProfile', '_normalizeRecoveredStorageFarmRow', '_ensureStorageFarmCfg']);
    const declarations = [];
    function visit(node) {
        if (ts.isFunctionDeclaration(node) && names.has(node.name?.text)) declarations.push(node.getText(source));
        ts.forEachChild(node, visit);
    }
    visit(source);
    assert.equal(declarations.length, names.size, 'all farm form functions must come from the shipped browser');
    return vm.runInNewContext(declarations.join('\n') + '\n_ensureStorageFarmCfg()', { currentConfig: structuredClone(config) });
}

async function plant(t, native = false, commissionOnly = false, previous = null) {
    const h = await createHarness();
    const a = h.adapter;
    if (previous) {
        for (const [id, value] of previous.objects) {
            if (id === a.namespace + '.storageFarm' || id.startsWith(a.namespace + '.storageFarm.')) {
                h.objects.set(id, structuredClone(value));
            }
        }
        for (const [id, value] of previous.states) {
            if (id.startsWith(a.namespace + '.storageFarm.')) h.states.set(id, structuredClone(value));
        }
    }
    const submit = h.owner.setForeignStateAsync;
    h.owner.setForeignStateAsync = (id, value, ack) => submit(id, { from: 'system.adapter.' + h.owner.namespace,
        ...(value && typeof value === 'object' ? value : { val: value, ack }) });
    t.after(async () => { await new Promise(done => a.onUnload(done)); await h.close(); });
    a.config = structuredClone(require('../ui/io-package.json').native);
    a.config.port = 8188;
    a._hostedStartup = { state: 'ready' };
    a.startHistorieExportTimer = () => {};
    h.owner.subscribeForeignStates = () => {};
    h.owner.unsubscribeForeignStates = () => {};
    delete a.persistInstallerConfigToState;
    await a.migrateNativeConfig();
    await a.loadInstallerConfigFromState();
    const members = (native ? ['west'] : ['west', 'east']).map(name => ({
        name, enabled: true, socId: 'meter.' + name + '.soc', signedPowerId: 'meter.' + name + '.power',
        setSignedPowerId: 'driver.' + name + '.target', maxChargeW: 5000, maxDischargeW: 5000,
    }));
    if (native) {
        const row = members[0];
        row.vendorProfile = 'fenecon-openems';
        row.coupling = 'dc';
        row.feneconControlMode = 'fems-grid';
        row.feneconGridSetpointId = row.setSignedPowerId;
        row.feneconEssActualPowerId = row.signedPowerId;
        delete row.setSignedPowerId;
    }
    function point(id, val, unit, write = false) {
        h.states.set(id, { val, ts: Date.now(), ack: true, q: 0 });
        h.objects.set(id, { type: 'state', common: { type: 'number', unit, read: true, write }, native: {} });
    }
    for (const member of members) {
        point(member.socId, 80, '%');
        point(member.signedPowerId, 0, 'W');
        point(member.setSignedPowerId || member.feneconGridSetpointId, 0, 'W', true);
    }
    const token = await h.login('installer');
    const save = (patch, path = '/api/installer/config') => h.request(path, { token, method: 'POST',
        body: { patch, mode: 'merge', restartEms: false, expectedConfigurationRevision: a._nwInstallerConfigRevision() } });
    const startup = await save({ storageFarm: { enabled: true, mode: 'pool', feneconApiTimeoutSec: 5, storages: members },
        enableStorageFarm: true, emsApps: { ...a.config.emsApps, apps: { ...a.config.emsApps.apps,
            storagefarm: { installed: true, enabled: true } } } });
    assert.equal(startup.status, 200, JSON.stringify(startup.data));
    if (native) {
        point(a.namespace + '.ems.gridPowerRawW', 1000, 'W');
        point(a.namespace + '.ems.gridMeasurementFresh', true, '');
        await a.updateStorageFarmDerived('fixture');
    }
    const dispatch = () => a.applyStorageFarmTargetW(600, { source: 'eigenverbrauch' });
    const values = () => members.map(row => h.states.get(row.setSignedPowerId || row.feneconGridSetpointId).val);
    if (!commissionOnly) {
        await dispatch();
        assert.deepEqual(values(), native ? [400] : [300, 300]);
    }
    return { ...h, a, members, save, dispatch, values, point };
}

test('installer removal drains previous writes, requires the old driver ACK and retains the other active member', async t => {
    const f = await plant(t);
    const [west, east] = f.members;
    const oldWrite = f.a.setForeignStateAsync.bind(f.a);
    let start, release;
    const entered = new Promise(resolve => { start = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    const writes = [];
    f.a.setForeignStateAsync = async (id, value, ack) => {
        if (id === west.setSignedPowerId && value === 400) { start(); await gate; }
        writes.push([id, value]);
        const result = await oldWrite(id, value, ack);
        if (id === west.setSignedPowerId && value === 0) {
            setTimeout(() => f.point(id, 0, 'W', true), 100);
        }
        return result;
    };
    const tick = f.a.applyStorageFarmTargetW(800, { source: 'eigenverbrauch' });
    await entered;
    const saving = f.save({ storageFarm: { storages: [east] } });
    try {
        for (let i = 0; i < 100 && !f.a._sfReleasingConfig; i++) await new Promise(resolve => setTimeout(resolve, 10));
        assert.equal((await f.dispatch()).reason, 'farm-config-handover');
        assert.equal(f.a.config.storageFarm.storages.length, 2);
    } finally { release(); }
    await tick;
    const result = await saving;
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.deepEqual(f.values(), [0, 400]);
    await f.dispatch();
    assert.deepEqual(f.values(), [0, 600]);
    assert.deepEqual(writes.filter(([id]) => id === west.setSignedPowerId).map(([, value]) => value), [400, 0]);
});

test('unconfirmed release rejects the installer commit and an unrelated edit preserves both running setpoints', async t => {
    const f = await plant(t);
    const [west, east] = f.members;
    const previous = f.a._nwInstallerConfigRevision();
    const failed = await f.save({ storageFarm: { storages: [{ ...west, enabled: false }, east] } });
    assert.equal(failed.status, 409, JSON.stringify(failed.data));
    assert.equal(failed.data.error, 'EOS_STORAGE_FARM_RELEASE_UNCONFIRMED');
    assert.equal(f.a._nwInstallerConfigRevision(), previous);
    assert.equal(f.a.config.storageFarm.storages[0].enabled, true);
    await f.dispatch();
    assert.deepEqual(f.values(), [300, 300]);
    const unchanged = await f.save({ storageFarm: { schedulerIntervalMs: 750 } });
    assert.equal(unchanged.status, 200);
    assert.deepEqual(f.values(), [300, 300]);
});

async function saveEvcsWithRunningFarm(t, multiUseActive) {
    // Keep scheduled control cycles separate from the HTTP transaction. Driver ACK
    // deadlines and the EMS restart still run, and the fixture dispatches explicitly.
    t.mock.timers.enable({ apis: ['setInterval'] });
    const f = await plant(t, false, true);
    const license = f.bridge.getLicense();
    f.bridge.getLicense = () => ({ ...license, edition: 'pro', features: [...license.features, 'multiUse'] });
    const owned = f.members.map(member => ({ ...member, id: 'farm-' + member.name,
        _eosDevice: { v: 1, devId: member.name, baseId: 'nexowatt-devices.0.devices.' + member.name } }));
    const obsoleteOverride = 'ocpp21.0.garage.transactions.transactionActive';
    const policy = { enabled: multiUseActive, selfEnabled: true, selfMinSocPct: 0, selfMaxSocPct: 100,
        reserveEnabled: false, peakEnabled: false };
    const assigned = await f.save({ storageFarm: { storages: owned }, datapoints: { consumptionEvcs: obsoleteOverride },
        emsApps: { apps: { multiuse: { installed: true, enabled: multiUseActive } } },
        installerConfig: { storageMultiUse: policy } });
    assert.equal(assigned.status, 200, JSON.stringify(assigned.data));
    await f.dispatch();
    assert.deepEqual(f.values(), [300, 300]);

    const targets = owned.map(row => row.setSignedPowerId);
    const pending = targets.map(id => structuredClone(f.states.get(id)));
    assert.ok(pending.every(state => state.ack === false), 'both drivers have pending setpoints');
    const station = { name: 'OCPP Wallbox', enabled: true, stationKey: 'garage', minCurrentA: 6, maxCurrentA: 16,
        powerId: 'eos-admin.0.ocpp.garage.measurements.powerW', setPowerWId: 'eos-admin.0.ocpp.garage.control.chargeLimit' };
    f.point(station.powerId, 10547.58, 'W');
    f.point(station.setPowerWId, 11000, 'W', true);
    const hardwareWrites = [];
    const submit = f.owner.setForeignStateAsync;
    f.owner.setForeignStateAsync = (id, ...args) => {
        if (targets.includes(id) || id === station.setPowerWId) hardwareWrites.push(id);
        return submit(id, ...args);
    };

    const token = await f.login('installer');
    const loaded = await f.request('/api/installer/config', { token });
    assert.equal(loaded.status, 200, JSON.stringify(loaded.data));
    assert.equal(loaded.data.config.datapoints.consumptionEvcs, obsoleteOverride);
    assert.equal(loaded.data.config.emsApps.apps.multiuse.enabled, multiUseActive);
    const storageFarm = openAppCenterFarm(loaded.data.config);
    const saved = await f.request('/api/installer/config', { token, method: 'POST', body: {
        patch: { storageFarm, datapoints: { consumptionEvcs: '' }, settingsConfig: { evcsCount: 1, evcsList: [station] } },
        restartEms: true, expectedConfigurationRevision: loaded.data.configurationRevision,
    } });
    assert.equal(saved.status, 200, JSON.stringify(saved.data));
    assert.equal(saved.data.config.settingsConfig.evcsList[0].powerId, station.powerId);
    const reopened = await f.request('/api/installer/config', { token });
    assert.equal(reopened.status, 200);
    assert.equal(reopened.data.config.datapoints.consumptionEvcs, '');
    assert.equal(reopened.data.config.settingsConfig.evcsList[0].powerId, station.powerId);
    assert.equal(f.a.config.enableMultiUse, multiUseActive);
    for (const [key, value] of Object.entries(policy)) assert.equal(reopened.data.config.installerConfig.storageMultiUse[key], value, key);
    assert.equal(saved.data.config.storageFarm.storages.length, owned.length);
    for (const [i, row] of saved.data.config.storageFarm.storages.entries()) {
        for (const [key, value] of Object.entries(owned[i])) assert.deepEqual(row[key], value, key);
    }
    assert.deepEqual(targets.map(id => f.states.get(id)), pending);
    assert.deepEqual(hardwareWrites, []);

    const changed = structuredClone(saved.data.config.storageFarm.storages);
    changed[0]._eosDevice.baseId = 'nexowatt-devices.0.devices.replacement';
    const rejected = await f.save({ storageFarm: { storages: changed } });
    assert.equal(rejected.status, 409, JSON.stringify(rejected.data));
    assert.equal(rejected.data.error, 'EOS_STORAGE_FARM_RELEASE_UNCONFIRMED');
    assert.deepEqual(f.a.config.storageFarm.storages[0]._eosDevice, owned[0]._eosDevice);
    assert.deepEqual(f.states.get(targets[1]), pending[1]);
}
for (const active of [false, true]) {
    test(`App Center saves an EVCS mapping alongside a device-owned farm with pending hardware targets (MultiUse ${active})`,
        t => saveEvcsWithRunningFarm(t, active));
}

test('all disabled or intentionally removed members cannot return from the previous runtime mirror', async t => {
    const f = await plant(t);
    const write = f.a.setForeignStateAsync.bind(f.a);
    f.a.setForeignStateAsync = async (id, value, ack) => {
        const result = await write(id, value, ack);
        if (f.members.some(row => row.setSignedPowerId === id)) f.point(id, value, 'W', true);
        return result;
    };
    const disabled = await f.save({ storageFarm: { storages: f.members.map(row => ({ ...row, enabled: false })) } });
    assert.equal(disabled.status, 200, JSON.stringify(disabled.data));
    assert.deepEqual(f.values(), [0, 0]);
    assert.equal(f.a._nwGetStorageFarmRuntimeInfo().dispatchActive, false);
    const removed = await f.save({ storageFarm: { storages: [], __allowEmptyStorages: true } });
    assert.equal(removed.status, 200, JSON.stringify(removed.data));
    assert.deepEqual(removed.data.config.storageFarm.storages, []);
    assert.equal(f.states.get(f.a.namespace + '.storageFarm.configJson').val, '[]');
});

test('a new mapping or device identity cannot supersede an active external writer via installer import', async t => {
    const f = await plant(t);
    const [west, east] = f.members;
    const old = west.setSignedPowerId;
    const replacement = { ...west, setSignedPowerId: 'driver.replacement.target' };
    const patch = { storageFarm: { storages: [replacement, east] } };
    const original = { ...f.states.get(old) };
    f.states.set(old, { ...original, val: 715, ack: false, from: 'system.adapter.another.0' });
    let response = await f.save(patch, '/api/installer/backup/import');
    assert.equal(response.status, 409, JSON.stringify(response.data));
    assert.equal(f.states.get(old).val, 715);
    assert.equal(f.a.config.storageFarm.storages[0].setSignedPowerId, old);
    f.states.set(old, { ...original, val: 715, ack: true, from: 'system.adapter.driver.0' });
    response = await f.save(patch, '/api/installer/backup/import');
    assert.equal(response.status, 409, 'a confirmed different owner target must not be overwritten either');
    assert.equal(f.states.get(old).val, 715);
    f.states.set(old, { ...original, val: 0, ack: true, ts: Date.now(), from: 'system.adapter.driver.0' });
    response = await f.save(patch, '/api/installer/backup/import');
    assert.equal(response.status, 200, JSON.stringify(response.data));
    assert.equal(f.a.config.storageFarm.storages[0].setSignedPowerId, replacement.setSignedPowerId);
    assert.equal(f.a.config.emsApps.apps.storagefarm.enabled, true);
    assert.equal(f.states.get(east.setSignedPowerId).val, 300, 'an unrelated member retains its active target');
    assert.equal(f.states.get(old).val, 0);
});

test('a revoked installer cannot commit a device change after a delayed driver confirmation', async t => {
    const f = await plant(t);
    const [west, east] = f.members;
    const write = f.a.setForeignStateAsync.bind(f.a);
    f.a.setForeignStateAsync = async (id, value, ack) => {
        const result = await write(id, value, ack);
        if (id === west.setSignedPowerId && value === 0) {
            f.bridge.resolveAccess = async () => null;
            f.point(id, 0, 'W', true);
        }
        return result;
    };
    const denied = await f.save({ storageFarm: { storages: [east] } });
    assert.equal(denied.status, 403);
    assert.equal(f.a.config.storageFarm.storages.length, 2);
});

test('a partial merge import retains an untouched farm and can explicitly apply an old module flag', async t => {
    const f = await plant(t);
    for (const enabled of [true, false]) {
        const response = await f.save({ enableChargingManagement: enabled }, '/api/installer/backup/import');
        assert.equal(response.status, 200, JSON.stringify(response.data));
        assert.equal(f.a.config.emsApps.apps.charging.enabled, enabled);
    }
    assert.equal(f.a.config.emsApps.apps.storagefarm.enabled, true);
    assert.deepEqual(f.values(), [300, 300]);
});

test('an exclusive FEMS command expires without renewal or a zero grid write before the mapping changes', async t => {
    const f = await plant(t, true);
    const id = f.members[0].feneconGridSetpointId;
    const last = f.a._sfFeneconNativeActive.lastWriteTs;
    const commandTs = f.a._sfLastSetpointsTs.get(id);
    assert.equal(f.a._sfFeneconNativeActive.timeoutMs, 5000);
    const patch = { storageFarm: { storages: [{ ...f.members[0], enabled: false }] } };
    const response = await f.save(patch);
    assert.equal(response.status, 409, JSON.stringify(response.data));
    assert.equal(response.data.error, 'EOS_STORAGE_FARM_WATCHDOG_PENDING');
    assert.equal((await f.dispatch()).reason, 'farm-native-watchdog-release');
    assert.equal(f.a.config.storageFarm.storages[0].enabled, true);
    const earlyRetry = await f.save(patch);
    assert.equal(earlyRetry.status, 409);
    const denied = await f.request('/api/installer/config', { method: 'POST', body: { patch } });
    assert.equal(denied.status, 401);
    await new Promise(resolve => setTimeout(resolve, Math.max(0, last + 5000 - Date.now()) + 25));
    assert.equal(f.a.config.storageFarm.storages[0].enabled, true, 'expiry alone must never commit a change');
    assert.equal((await f.dispatch()).reason, 'farm-native-watchdog-release');
    const result = await f.save(patch);
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.ok(Date.now() - last >= 5000);
    assert.equal(f.a._sfLastSetpointsTs.get(id), commandTs);
    assert.equal(f.states.get(id).val, 400);
    assert.equal(f.a.config.storageFarm.storages[0].enabled, false);
});

test('an abandoned native transfer resumes the previous assignment after the bounded retry window', async t => {
    const f = await plant(t, true);
    const patch = { storageFarm: { storages: [{ ...f.members[0], enabled: false }] } };
    assert.equal((await f.save(patch)).status, 409);
    const resumeAt = f.a._sfNativeReleaseWindow.resumeAt;
    assert.ok(resumeAt - performance.now() <= 35000);
    t.mock.method(performance, 'now', () => resumeAt + 1);
    const next = await f.a.applyStorageFarmTargetW(200, { source: 'eigenverbrauch' });
    assert.equal(next.commandEffective, true);
    assert.deepEqual(f.values(), [800]);
    assert.equal(f.a.config.storageFarm.storages[0].enabled, true);
});

test('first commissioning with only offline safety zeros releases the mappings without issuing another command', async t => {
    const f = await plant(t, false, true);
    const journal = f.a.namespace + '.storageFarm.lastDispatchJson';
    for (const member of f.members) f.states.delete(member.setSignedPowerId);
    f.states.set(journal, { val: '{}', ack: true, ts: Date.now() });
    await f.a.applyStorageFarmTargetW(0, { source: 'eigenverbrauch' });
    const pending = f.members.map(member => ({ ...f.states.get(member.setSignedPowerId) }));
    assert.ok(pending.every(state => state.val === 0 && state.ack === false));
    const result = await f.save({ storageFarm: { enabled: false } });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.deepEqual(f.members.map(member => f.states.get(member.setSignedPowerId)), pending);
});

test('a safety zero following an active command still requires confirmation including after a process restart', async t => {
    const old = await plant(t);
    await old.a.applyStorageFarmTargetW(0, { source: 'eigenverbrauch' });
    const restart = await plant(t, false, true, old);
    for (const member of old.members) {
        const command = old.states.get(member.setSignedPowerId);
        assert.equal(command.val, 0);
        assert.equal(command.ack, false);
        restart.states.set(member.setSignedPowerId, { ...command });
    }
    const journal = old.a.namespace + '.storageFarm.lastDispatchJson';
    restart.states.set(journal, { ...old.states.get(journal) });
    await restart.a.applyStorageFarmTargetW(0, { source: 'eigenverbrauch' });
    for (const f of [old, restart]) {
        const [removed, kept] = f.members;
        const patch = { storageFarm: { storages: [kept] } };
        const rejected = await f.save(patch);
        assert.equal(rejected.status, 409);
        assert.equal(rejected.data.error, 'EOS_STORAGE_FARM_RELEASE_UNCONFIRMED');
        assert.equal(f.a.config.storageFarm.storages.length, 2);
        f.point(removed.setSignedPowerId, 0, 'W', true);
        assert.equal((await f.save(patch)).status, 200);
    }
});

test('a zero from an unknown writer and a later safety keepalive after an intervening foreign command cannot release ownership', async t => {
    const f = await plant(t, false, true);
    const [west, east] = f.members;
    const id = west.setSignedPowerId;
    for (const member of f.members) f.states.delete(member.setSignedPowerId);
    f.states.set(f.a.namespace + '.storageFarm.lastDispatchJson', { val: '{}', ack: true, ts: Date.now() });
    await f.a.applyStorageFarmTargetW(0, { source: 'eigenverbrauch' });
    const first = f.states.get(id);
    assert.equal(first.from, 'system.adapter.' + f.a.hostNamespace);
    const patch = { storageFarm: { storages: [east] } };
    for (const from of [undefined, 'system.adapter.another.0']) {
        f.states.set(id, { ...first, from });
        assert.equal((await f.save(patch)).status, 409);
        assert.equal(f.states.get(id).from, from);
    }
    f.states.set(id, { ...first, from: 'system.adapter.another.0', val: 640, ts: first.ts + 100 });
    const later = Date.now() + 1500;
    t.mock.method(Date, 'now', () => later);
    await f.a.applyStorageFarmTargetW(0, { source: 'eigenverbrauch' });
    assert.equal(f.states.get(id).ts, later);
    assert.equal(f.states.get(id).val, 0);
    assert.equal(f.states.get(id).from, first.from);
    assert.equal((await f.save(patch)).status, 409);
    f.point(id, 0, 'W', true);
    assert.equal((await f.save(patch)).status, 200);
});

test('a restarted native owner with retained FEMS dispatch waits the watchdog even if the command state disappeared', async t => {
    const old = await plant(t, true);
    const fresh = await plant(t, true, true, old);
    const journal = old.a.namespace + '.storageFarm.lastDispatchJson';
    fresh.states.set(journal, { ...old.states.get(journal) });
    const id = fresh.members[0].feneconGridSetpointId;
    fresh.states.delete(id);
    const patch = { storageFarm: { storages: [{ ...fresh.members[0], enabled: false }] } };
    const pending = await fresh.save(patch);
    assert.equal(pending.status, 409);
    assert.equal(pending.data.error, 'EOS_STORAGE_FARM_WATCHDOG_PENDING');
    const releaseAt = fresh.a._sfNativeReleaseWindow.releaseAt;
    assert.ok(releaseAt - performance.now() > 4000);
    t.mock.method(performance, 'now', () => releaseAt + 1);
    assert.equal((await fresh.save(patch)).status, 200);
    assert.equal(fresh.states.has(id), false);
});

test('a previously issued nonzero target with a missing readback blocks release even after restart', async t => {
    const old = await plant(t, false, true);
    const [west, east] = old.members;
    const id = west.setSignedPowerId;
    const write = old.a.setForeignStateAsync.bind(old.a);
    old.a.setForeignStateAsync = async (key, value, ack) => {
        const result = await write(key, value, ack);
        if (key === id && value !== 0) old.states.delete(id);
        return result;
    };
    await old.dispatch();
    const journal = old.a.namespace + '.storageFarm.lastDispatchJson';
    const saved = old.states.get(journal);
    const issue = JSON.parse(saved.val).results[0].writes.signed;
    assert.equal(issue.reason, 'command_dp_mismatch');
    assert.equal(issue.readback.objectId, id);
    assert.equal(issue.readback.expected, 300);
    const restart = await plant(t, false, true, old);
    restart.states.delete(id);
    restart.states.set(journal, { ...saved });
    const patch = { storageFarm: { storages: [east] } };
    for (const f of [old, restart]) {
        const rejected = await f.save(patch);
        assert.equal(rejected.status, 409);
        assert.equal(rejected.data.error, 'EOS_STORAGE_FARM_RELEASE_UNCONFIRMED');
        assert.equal(f.states.has(id), false);
        for (const val of ['{}', '{', JSON.stringify({ results: [] })]) {
            f.states.set(journal, { val, ack: true, ts: Date.now() });
            assert.equal((await f.save(patch)).status, 409, 'overwritten or damaged history cannot prove commissioning');
        }
        f.point(id, 0, 'W', true);
        assert.equal((await f.save(patch)).status, 200);
    }
});

test('an attempted native grid zero with lost readback and reset dispatch history still waits the device watchdog', async t => {
    const f = await plant(t, true, true);
    const id = f.members[0].feneconGridSetpointId;
    const write = f.a.setForeignStateAsync.bind(f.a);
    const sent = [];
    f.a.setForeignStateAsync = async (key, value, ack) => {
        const result = await write(key, value, ack);
        if (key === id) { sent.push(value); f.states.delete(id); }
        return result;
    };
    await f.a.applyStorageFarmTargetW(1000, { source: 'eigenverbrauch' });
    assert.deepEqual(sent, [0], 'zero grid reference is an active native device command');
    f.states.set(f.a.namespace + '.storageFarm.lastDispatchJson', { val: '{}', ack: true, ts: Date.now() });
    f.objects.delete(id);
    const patch = { storageFarm: { storages: [{ ...f.members[0], enabled: false }] } };
    const pending = await f.save(patch);
    assert.equal(pending.status, 409);
    assert.equal(pending.data.error, 'EOS_STORAGE_FARM_WATCHDOG_PENDING');
    assert.deepEqual(sent, [0]);
});
