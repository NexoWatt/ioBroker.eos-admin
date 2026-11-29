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
    return { controls, toggles, save: () => JSON.parse(JSON.stringify(context.collect())) };
}
function policy(patch) {
    return resolveStorageOperatingPolicy({ selectedTopology: 'farm', storageConfig: patch.storage,
        multiUseConfig: patch.installerConfig.storageMultiUse, multiUseActive: patch.emsApps.apps.multiuse.enabled && patch.installerConfig.storageMultiUse?.enabled });
}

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
