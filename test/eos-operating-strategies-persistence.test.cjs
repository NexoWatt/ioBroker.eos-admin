'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');
const { editionPolicy } = require('../src/lib/eosLicensePolicy');
const defaults = require('../ui/io-package.json').native;

// Hosted installer routes and state persistence are real. Sessions, license and plant are fixtures.
async function boot(t, seed, edition = 'pro') {
  const h = await createHarness();
  const a = h.adapter;
  t.after(async () => { await new Promise(resolve => a.onUnload(resolve)); await h.close(); });
  h.bridge.getLicense = () => ({ valid: true, coreEnabled: true, edition, ...editionPolicy(edition) });
  a.config = structuredClone(defaults);
  a.config.port = 8188;
  a._hostedStartup = { state: 'ready' };
  a._nwApplyInstallerRuntime = async () => {};
  a.nwWriteUserdataBackup = async () => {};
  a.startHistorieExportTimer = () => {};
  h.owner.subscribeForeignStates = () => {};
  h.owner.unsubscribeForeignStates = () => {};
  delete a.persistInstallerConfigToState;
  const key = a.namespace + '.installer.configJson';
  h.states.set(key, { val: JSON.stringify(seed), ack: true, ts: Date.now() });
  await a.migrateNativeConfig();
  await a.loadInstallerConfigFromState();
  const token = await h.login('installer');
  const url = '/api/installer/config';
  return {
    adapter: a,
    stored: () => JSON.parse(h.states.get(key).val),
    read: async () => {
      const response = await h.request(url, { token });
      assert.equal(response.status, 200, response.text);
      return response.data.config;
    },
    save: (patch, access = token) => h.request(url, { method: 'POST', token: access, body: { patch, restartEms: false } }),
    customer: await h.login('kunde'),
  };
}

function installation() {
  return {
    emsApps: { apps: { operatingStrategies: { installed: true, enabled: true } } },
    operatingStrategies: {
      mode: 'active', commissioningConfirmed: true, controlTakeoverEnabled: true, writeExecutionEnabled: true,
      autoControl: { enabled: true, stage: 'active', requestTtlSeconds: 22, fallback: 'pause' },
      activeProfileId: 'custom', profiles: [{ id: 'custom', nightReserve: { enabled: false, targetSocPct: 0 } }],
      rules: [{ id: 'one', enabled: true, profileScope: 'profile:removed', schedule: { weekdays: [] } },
        { id: 'older' }, { id: 'invalid-days', schedule: { weekdays: ['invalid'] } }],
      simulation: { gridPowerW: 0, outsideTemperatureC: null, pvForecastKWh: '', electricityPriceCtKWh: false },
      resourceLinks: [{ sourceId: 'thermal:1', enabled: true, controlMode: 'active', commissioningConfirmed: true }],
    },
  };
}

test('installer save and fresh start preserve disabled days, explicit profile scope and unknown test values', async t => {
  const seed = installation();
  const site = await boot(t, seed);
  assert.deepEqual(site.stored(), seed, 'boot alone does not rewrite existing state');
  const denied = await site.save({ operatingStrategies: { mode: 'observe' } }, site.customer);
  assert.equal(denied.status, 403);
  assert.deepEqual(site.stored(), seed);
  const result = await site.save({ operatingStrategies: { simulation: { pvSurplusW: 1234 } } });
  assert.equal(result.status, 200, result.text);
  const reloaded = await boot(t, site.stored());
  for (const cfg of [site.stored().operatingStrategies, (await reloaded.read()).operatingStrategies, reloaded.adapter.config.operatingStrategies]) {
    assert.deepEqual(cfg.rules[0].schedule.weekdays, []);
    assert.equal(cfg.rules[0].profileScope, 'profile:removed');
    assert.deepEqual(cfg.rules[1].schedule.weekdays, ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    assert.deepEqual(cfg.rules[2].schedule.weekdays, []);
    assert.equal(cfg.simulation.gridPowerW, 0);
    assert.equal(cfg.simulation.pvSurplusW, 1234);
    assert.equal(cfg.simulation.outsideTemperatureC, null);
    assert.equal(cfg.simulation.pvForecastKWh, null);
    assert.equal(cfg.simulation.electricityPriceCtKWh, null);
    assert.equal(cfg.activeProfileId, 'custom');
    assert.equal(cfg.profiles[0].nightReserve.enabled, false);
    assert.equal(cfg.profiles[0].nightReserve.targetSocPct, 0);
  }
});

test('temporarily disabling the app preserves its configured operating mode without enabling any writes', async t => {
  const site = await boot(t, installation());
  const result = await site.save({ emsApps: { apps: { operatingStrategies: { enabled: false } } } });
  assert.equal(result.status, 200, result.text);
  const saved = site.stored();
  assert.equal(saved.emsApps.apps.operatingStrategies.enabled, false);
  assert.equal(saved.operatingStrategies.mode, 'active');
  assert.equal(saved.operatingStrategies.writeExecutionEnabled, true);
  assert.equal(site.adapter.config.operatingStrategies.enabled, false);
  assert.equal(site.adapter.config.operatingStrategies.resourceLinks[0].writeEnabled, false);
  const reloaded = await boot(t, saved);
  assert.equal((await reloaded.read()).operatingStrategies.controlTakeoverEnabled, true);
  assert.equal(reloaded.adapter.config.operatingStrategies.resourceLinks[0].writeEnabled, false);
  const enabled = await reloaded.save({ emsApps: { apps: { operatingStrategies: { enabled: true } } } });
  assert.equal(enabled.status, 200, enabled.text);
  assert.equal(reloaded.adapter.config.operatingStrategies.resourceLinks[0].writeEnabled, true);
});

test('opting out of existing EOS devices revokes their participation and keeps mappings after restart', async t => {
  const seed = installation();
  const link = { ...seed.operatingStrategies.resourceLinks[0], priority: 17, mappings: { powerReadId: 'site.meter' } };
  seed.operatingStrategies.resourceLinks = [link];
  const site = await boot(t, seed);
  assert.equal(site.adapter.config.operatingStrategies.resourceLinks[0].writeEnabled, true);
  const result = await site.save({ operatingStrategies: { autoImportExisting: false, resourceLinks: [link] } });
  assert.equal(result.status, 200, result.text);
  const restarted = await boot(t, site.stored());
  // Re-enable discovery alone. Each device still needs its own commissioning.
  const discovered = await restarted.save({ operatingStrategies: { autoImportExisting: true } });
  assert.equal(discovered.status, 200, discovered.text);
  for (const row of [site.stored(), site.adapter.config, discovered.data.config, restarted.adapter.config].map(cfg => cfg.operatingStrategies.resourceLinks[0])) {
    assert.equal(row.enabled, false);
    assert.equal(row.controlMode, 'observe');
    assert.equal(row.commissioningConfirmed, false);
    assert.equal(row.observeOnly, true);
    assert.equal(row.writeEnabled, false);
    assert.equal(row.priority, 17);
    assert.equal(row.mappings.powerReadId, 'site.meter');
  }
});

test('deleting a selected profile never silently selects another profile or widens a rule scope', async t => {
  const seed = installation();
  seed.operatingStrategies.simulation.activeProfileId = 'removed-test-profile';
  const site = await boot(t, seed);
  const result = await site.save({ operatingStrategies: { profiles: [{ id: 'replacement' }] } });
  assert.equal(result.status, 200, result.text);
  const reloaded = await boot(t, site.stored());
  const cfg = reloaded.adapter.config.operatingStrategies;
  assert.equal(cfg.activeProfileId, 'custom');
  assert.equal(cfg.simulation.activeProfileId, 'removed-test-profile');
  assert.equal(cfg.rules[0].profileScope, 'profile:removed');

  delete seed.operatingStrategies.activeProfileId;
  const legacy = await boot(t, seed);
  assert.equal(legacy.adapter.config.operatingStrategies.activeProfileId, 'custom');
  const cleared = await legacy.save({ operatingStrategies: { profiles: [], activeProfileId: '' } });
  assert.equal(cleared.status, 200, cleared.text);
  const withoutProfiles = await boot(t, legacy.stored());
  assert.deepEqual(withoutProfiles.adapter.config.operatingStrategies.profiles, []);
  assert.equal(withoutProfiles.adapter.config.operatingStrategies.activeProfileId, '');
  delete seed.operatingStrategies.profiles;
  const defaults = await boot(t, seed);
  assert.deepEqual(defaults.adapter.config.operatingStrategies.profiles.map(profile => profile.id), ['winter', 'summer']);
});

test('a restricted license and unrelated form save preserve previous Pro settings for a licensed restart', async t => {
  const seed = installation();
  const site = await boot(t, seed, 'home');
  const view = await site.read();
  assert.equal(view.emsApps.apps.operatingStrategies.installed, false);
  assert.equal(view.operatingStrategies.enabled, false);
  assert.equal(view.operatingStrategies.resourceLinks[0].writeEnabled, false);
  assert.deepEqual(site.stored(), seed);
  const result = await site.save({ schedulerIntervalMs: 2000, emsApps: view.emsApps,
    operatingStrategies: { ...view.operatingStrategies, rules: [], autoControl: { stage: 'shadow' } } });
  assert.equal(result.status, 200, result.text);
  assert.equal(result.data.config.emsApps.apps.operatingStrategies.enabled, false);
  assert.equal(site.adapter.config.emsApps.apps.operatingStrategies.enabled, false);
  assert.equal(site.adapter.config.operatingStrategies.enabled, false);
  assert.equal(site.adapter.config.operatingStrategies.resourceLinks[0].writeEnabled, false);
  const reloaded = await boot(t, site.stored());
  const cfg = (await reloaded.read()).operatingStrategies;
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.mode, 'active');
  assert.equal(cfg.autoControl.stage, 'active');
  assert.equal(cfg.autoControl.requestTtlSeconds, 22);
  assert.equal(cfg.rules.length, 3);
  assert.equal(cfg.resourceLinks[0].writeEnabled, true);
});
