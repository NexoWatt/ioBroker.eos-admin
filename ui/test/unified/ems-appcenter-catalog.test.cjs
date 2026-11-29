'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createHarness } = require('./http-harness.cjs');

test('installer shows the same installed and active apps as startup for legacy configurations', async t => {
    const h = await createHarness();
    t.after(() => h.close());
    const token = await h.login('installer');
    const legacy = {
        enableStorageFarm: true,
        emsApps: { apps: {
            heatingRod: { installed: true, enabled: false },
            peakShaving: { installed: true, enabled: true },
            energyLedger: { installed: true },
            charging: { installed: true, enabled: false },
        } },
    };
    h.adapter._nwLicenseAllowsAppId = () => true;
    h.adapter._nwInstallerConfigPatch = structuredClone(legacy);
    Object.assign(h.adapter.config, structuredClone(legacy));
    const expected = h.adapter.nwNormalizeEmsApps(h.adapter.config).apps;
    const snapshot = await h.request('/api/installer/config', { token });
    assert.equal(snapshot.status, 200);
    const apps = snapshot.data.config.emsApps.apps;
    assert.equal(Object.keys(expected).length, 23);
    assert.equal(expected.heatingrod.installed, true);
    assert.equal(expected.heatingrod.enabled, false);
    assert.equal(expected.storagefarm.installed, false);
    assert.deepEqual(apps, expected);
});

test('installer save and backup reject invalid P1 bindings without changing the stored configuration', async t => {
    const h = await createHarness();
    t.after(() => h.close());
    const token = await h.login('installer');
    for (const path of ['/api/installer/config', '/api/installer/backup/import']) {
        for (const nlP1 of [{ enabled: 'false' }, { staleTimeoutSec: 0 }, { returnValueEurPerKwh: null },
            { datapoints: { importPowerW: ['meter.0.power'] } }, { datapoints: { netPowerW: 'meter.0.*' } }]) {
            const response = await h.request(path, { method: 'POST', token, body: { patch: { nlP1 }, restartEms: false } });
            assert.equal(response.status, 400);
            assert.equal(response.data.error, 'INVALID_NL_P1_CONFIG');
        }
    }
    assert.equal(h.saved.length, 0);
});
