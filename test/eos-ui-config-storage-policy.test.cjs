'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const { resolveStorageOperatingPolicy } = require('../ui/ems/services/storage-self-consumption-policy');

// Exercise the shipped form handlers and the relevant sections of the generic Save
// routine. Unrelated app panels, the browser DOM and the controller are fixtures.
const ui = path.join(__dirname, '../ui/www');
const html = fs.readFileSync(path.join(ui, 'ems-apps.html'), 'utf8');
const script = ts.createSourceFile('ems-apps.js', fs.readFileSync(path.join(ui, 'ems-apps.js'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const functions = new Map();
function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node);
    ts.forEachChild(node, visit);
}
visit(script);
test('installer displays the watchdog retry interval returned by the farm handover', async () => {
    const message = 'In 47 s erneut speichern. Ohne Übernahme setzt die bisherige Regelung 30 s später wieder ein.';
    const payload = { ok: false, error: 'EOS_STORAGE_FARM_WATCHDOG_PENDING', message };
    const fetch = async () => ({ ok: false, status: 409, json: async () => payload });
    const request = vm.runInNewContext('(' + functions.get('fetchJson').getText(script) + ')', { fetch });
    await assert.rejects(request('/api/installer/config'), { message });
    payload.error = 'UNRECOGNIZED_ERROR';
    await assert.rejects(request('/api/installer/config'), { message: 'UNRECOGNIZED_ERROR' });
});
const declarations = ['storageMultiUseFormValues', 'buildStorageMultiUseUI', '_renderStorageMultiUseSummary', '_clampInt', 'numOrEmpty', 'deepMerge']
    .map(name => functions.get(name).getText(script)).join('\n');
const statements = functions.get('collectPatchFromUI').body.statements.map(node => node.getText(script));
function section(first, last) {
    const start = statements.findIndex(text => text.startsWith(first));
    const end = statements.findIndex(text => text.startsWith(last));
    assert.ok(start >= 0 && end >= start);
    return statements.slice(start, end + 1).join('\n');
}
const save = [
    section('const patch =', 'for (const app of APP_CATALOG)'),
    section('const sched =', 'if (Number.isFinite(sched)'),
    section('patch.storage = deepMerge', 'patch.storage = deepMerge'),
    section('const raw =', 'return applyReleaseSafetyGateToPatch'),
].join('\n');
const formScript = new vm.Script(`${declarations}
buildStorageMultiUseUI();
function collect() { ${save} }`);

function fixture({ minSocPct = 5, installed = false, enabled = false, multiUse } = {}) {
    const config = { storage: { selfMinSocPct: minSocPct }, installerConfig: {}, emsApps: { apps: { multiuse: { installed, enabled } } } };
    if (multiUse) config.installerConfig.storageMultiUse = structuredClone(multiUse);
    const controls = Object.fromEntries([...html.matchAll(/<input\b[^>]*\bid="(mu\w+)"/g)].map(match => [match[1], {}]));
    controls.rawPatch = { value: '' };
    controls.schedulerIntervalMs = { value: '750' };
    const toggles = { app_multiuse_installed: { checked: installed }, app_multiuse_enabled: { checked: enabled } };
    const context = vm.createContext({ els: controls, currentConfig: config, APP_CATALOG: [{ id: 'multiuse' }],
        document: { getElementById: id => toggles[id] }, _isAppLicensed: () => true,
        applyReleaseSafetyGateToPatch: patch => patch, scheduleValidation() {} });
    formScript.runInContext(context);
    return { controls, toggles, rebuild: () => context.buildStorageMultiUseUI(), save: () => JSON.parse(JSON.stringify(context.collect())) };
}
function policy(patch) {
    return resolveStorageOperatingPolicy({ selectedTopology: 'farm', storageConfig: patch.storage,
        multiUseConfig: patch.installerConfig.storageMultiUse, multiUseActive: patch.emsApps.apps.multiuse.enabled && patch.installerConfig.storageMultiUse?.enabled });
}

test('a farm override is optional and leaves single-storage and inherited policy untouched', () => {
    const storageConfig = { selfMinSocPct: 7, selfMaxSocPct: 85, selfDischargeEnabled: false };
    const input = { selectedTopology: 'farm', storageConfig };
    const inherited = resolveStorageOperatingPolicy(input);
    assert.equal(inherited.self.minSocPct, 7);
    for (const value of [null, '', false, ' ', '0', -1, 101]) {
        assert.deepEqual(resolveStorageOperatingPolicy({ ...input, storageFarmConfig: { selfMinSocPct: value } }), inherited);
    }
    for (const value of [0, 5, 6.5]) {
        const storageFarmConfig = { selfMinSocPct: value };
        const edited = resolveStorageOperatingPolicy({ ...input, storageFarmConfig });
        assert.deepEqual(edited.self, { ...inherited.self, minSocPct: value });
        const single = resolveStorageOperatingPolicy({ ...input, selectedTopology: 'single', storageFarmConfig });
        assert.equal(single.self.minSocPct, 7);
    }
});

test('invalid farm minimum rejects both installer save and backup import before persistence', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const token = await h.login('installer');
    const revision = h.adapter._nwInstallerConfigRevision();
    for (const route of ['/api/installer/config', '/api/installer/backup/import']) {
        for (const value of [true, '', '5', -0.1, 100.1]) {
            const result = await h.request(route, { method: 'POST', token,
                body: { expectedConfigurationRevision: revision, mode: 'merge', patch: { storageFarm: { selfMinSocPct: value } } } });
            assert.equal(result.status, 400);
            assert.equal(result.data.error, 'INVALID_FARM_MIN_SOC');
        }
    }
    assert.equal(h.adapter._nwInstallerConfigRevision(), revision);
    assert.equal(h.saved.length, 0);
});

test('saving a different installer setting keeps legacy farm limits including explicit zero with MultiUse absent or installed inactive', () => {
    for (const installed of [false, true]) {
        for (const minSocPct of [5, 0]) {
            const form = fixture({ minSocPct, installed });
            const patch = form.save();
            assert.equal(patch.schedulerIntervalMs, 750);
            assert.equal(Object.hasOwn(patch.installerConfig, 'storageMultiUse'), false);
            assert.equal(policy(patch).self.minSocPct, minSocPct);
        }
    }
});

test('an already disabled MultiUse configuration is retained verbatim and keeps its existing standalone fallback', () => {
    const stored = { enabled: false, selfMinSocPct: 18, selfEnabled: false };
    const patch = fixture({ installed: true, multiUse: stored }).save();
    assert.deepEqual(patch.installerConfig.storageMultiUse, stored);
    assert.equal(policy(patch).self.minSocPct, 10);
});

test('activating an unconfigured MultiUse app creates the same first-install zone defaults', () => {
    const form = fixture({ installed: true });
    form.toggles.app_multiuse_enabled.checked = true;
    const patch = form.save();
    assert.equal(patch.installerConfig.storageMultiUse.enabled, true);
    assert.equal(policy(patch).self.minSocPct, 50);
    assert.equal(policy(patch).reserve.minSocPct, 10);
});

test('explicit edits to an installed inactive MultiUse zone survive while the policy stays inactive', () => {
    const form = fixture({ installed: true });
    form.controls.muReserveMinSoc.value = '14';
    form.controls.muReserveMinSoc.onchange();
    const patch = form.save();
    assert.equal(patch.installerConfig.storageMultiUse.enabled, false);
    assert.equal(patch.installerConfig.storageMultiUse.reserveMinSocPct, 14);
    assert.equal(policy(patch).self.minSocPct, 10);
});

test('an existing app flag alone does not activate an absent policy on an unrelated save', () => {
    const patch = fixture({ installed: true, enabled: true }).save();
    assert.equal(Object.hasOwn(patch.installerConfig, 'storageMultiUse'), false);
    assert.equal(policy(patch).self.minSocPct, 5);
});

test('explicit activation in the zone form and saved active zones remain effective', () => {
    const form = fixture({ installed: true, enabled: true });
    form.controls.muStorageEnabled.checked = true;
    form.controls.muSelfMinSoc.value = '61';
    form.controls.muStorageEnabled.onchange();
    const edited = form.save();
    assert.equal(policy(edited).self.minSocPct, 61);
    const saved = fixture({ installed: true, enabled: true, multiUse: edited.installerConfig.storageMultiUse }).save();
    assert.deepEqual(saved.installerConfig.storageMultiUse, edited.installerConfig.storageMultiUse);
});

test('a newly installed and activated MultiUse can be configured before its first save and retains explicit 0–100 on reload', () => {
    const form = fixture({ minSocPct: 5 });
    assert.equal(form.controls.muSelfMinSoc.disabled, true);
    form.toggles.app_multiuse_installed.checked = true;
    form.toggles.app_multiuse_enabled.checked = true;
    form.rebuild();
    assert.equal(form.controls.muStorageEnabled.checked, true);
    assert.equal(form.controls.muSelfMinSoc.disabled, false);
    form.controls.muReserveEnabled.checked = false;
    form.controls.muPeakEnabled.checked = false;
    form.controls.muSelfMinSoc.value = '0';
    form.controls.muSelfMaxSoc.value = '100';
    form.controls.muSelfMinSoc.onchange();
    const saved = form.save();
    const reopened = fixture({ minSocPct: 5, installed: true, enabled: true, multiUse: saved.installerConfig.storageMultiUse });
    assert.equal(reopened.controls.muSelfMinSoc.value, '0');
    assert.equal(reopened.controls.muSelfMaxSoc.value, '100');
    assert.equal(policy(reopened.save()).self.minSocPct, 0);
    assert.equal(policy(reopened.save()).reserve.enabled, false);
    assert.equal(policy(reopened.save()).lsk.enabled, false);
});

test('blank input keeps the previous boundary and active reserve and peak zones still constrain self discharge', () => {
    const form = fixture({ installed: true, enabled: true, multiUse: { enabled: true, reserveEnabled: false,
        peakEnabled: false, selfEnabled: true, reserveMinSocPct: 12, lskMaxSocPct: 40, selfMinSocPct: 7, selfMaxSocPct: 95 } });
    form.controls.muSelfMinSoc.value = '';
    form.controls.muSelfMinSoc.onchange();
    assert.equal(policy(form.save()).self.minSocPct, 7);
    form.controls.muReserveEnabled.checked = true;
    form.controls.muSelfMinSoc.value = '0';
    form.controls.muSelfMinSoc.onchange();
    assert.equal(policy(form.save()).self.minSocPct, 12);
    form.controls.muPeakEnabled.checked = true;
    form.controls.muSelfMinSoc.value = '0';
    form.controls.muSelfMaxSoc.value = '101';
    form.controls.muSelfMinSoc.onchange();
    assert.equal(policy(form.save()).self.minSocPct, 40);
    assert.equal(policy(form.save()).self.maxSocPct, 100);
});

for (const route of ['save', 'merge', 'replace']) {
    test(`installer ${route} preserves inactive FENECON mappings and rejects altered or activated incomplete profiles before persistence`, async t => {
        const { createHarness } = require('../ui/test/unified/http-harness.cjs');
        const h = await createHarness(), a = h.adapter;
        t.after(async () => { await new Promise(done => a.onUnload(done)); await h.close(); });
        h.bridge.getLicense = () => ({ valid: true, coreEnabled: true, edition: 'pro', ...require('../src/lib/eosLicensePolicy').editionPolicy('pro') });
        a.config = structuredClone(require('../ui/io-package.json').native);
        a.config.port = 8188;
        a._hostedStartup = { state: 'ready' };
        a.startHistorieExportTimer = () => {};
        h.owner.subscribeForeignStates = () => {};
        h.owner.unsubscribeForeignStates = () => {};
        delete a.persistInstallerConfigToState;
        const inactive = { installed: true, enabled: false };
        const active = { installed: true, enabled: true };
        const farmRow = { id: 'legacy', enabled: false, name: 'Legacy FENECON', vendorProfile: 'fenecon-openems',
            coupling: 'dc', feneconControlMode: 'direct-ess', setSignedPowerId: 'test.legacy.target' };
        const seed = { emsApps: { apps: { storage: inactive, storagefarm: inactive, multiuse: active } },
            storage: { vendorProfile: 'fenecon-openems', coupling: 'dc', feneconControlMode: 'direct-ess', datapoints: {} },
            storageFarm: { selfMinSocPct: 5, storages: [farmRow] } };
        const key = a.namespace + '.installer.configJson';
        h.states.set(key, { val: JSON.stringify(seed), ts: Date.now(), ack: true });
        await a.migrateNativeConfig();
        await a.loadInstallerConfigFromState();
        const token = await h.login('installer');
        const post = delta => {
            // A replace snapshot contains the entire stored profile, while a merge submits the edited section.
            const base = route === 'replace' ? JSON.parse(h.states.get(key).val) : {};
            return h.request(route === 'save' ? '/api/installer/config' : '/api/installer/backup/import', { token, method: 'POST',
                body: { expectedConfigurationRevision: a._nwInstallerConfigRevision(), mode: route, restartEms: false, patch: a.nwDeepMerge(base, delta) } });
        };
        const soc = { enabled: true, reserveEnabled: false, peakEnabled: false, selfEnabled: true, selfMinSocPct: 0, selfMaxSocPct: 100 };
        const saved = await post({ installerConfig: { storageMultiUse: soc } });
        assert.equal(saved.status, 200, JSON.stringify(saved.data));
        const reloaded = (await h.request('/api/installer/config', { token })).data.config;
        assert.deepEqual(reloaded.installerConfig.storageMultiUse, soc);
        assert.equal(reloaded.storageFarm.selfMinSocPct, 5);
        assert.equal(reloaded.storageFarm.storages[0].setSignedPowerId, farmRow.setSignedPowerId);
        const committed = h.states.get(key).val;
        const cases = [
            [{ emsApps: { apps: { storage: active } } }, 'fenecon_single_config_invalid'],
            [{ storage: { datapoints: { targetPowerObjectId: 'test.invalid.command' } } }, 'fenecon_single_config_invalid'],
            [{ storageFarm: { storages: [{ ...farmRow, setSignedPowerId: 'test.changed.target' }] } }, 'fenecon_farm_config_invalid'],
            [{ emsApps: { apps: { storagefarm: active } }, storageFarm: { storages: [{ ...farmRow, enabled: true }] } }, 'fenecon_farm_config_invalid'],
        ];
        for (const [delta, expected] of cases) {
            const rejected = await post(delta);
            assert.equal(rejected.status, 400, JSON.stringify(rejected.data));
            assert.equal(rejected.data.error, expected);
            assert.equal(h.states.get(key).val, committed);
        }
        const activated = await post({ emsApps: { apps: { storage: active } }, storage: { datapoints: {
            targetPowerObjectId: 'test.valid.target', feneconEssActualPowerObjectId: 'test.valid.actual',
        } } });
        assert.equal(activated.status, 200, JSON.stringify(activated.data));
        assert.equal(activated.data.config.emsApps.apps.storage.enabled, true);
    });
}
