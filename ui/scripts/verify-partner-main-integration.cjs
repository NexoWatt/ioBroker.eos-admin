#!/usr/bin/env node
/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
'use strict';
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Prüft den echten Adapterkern mit isoliertem ioBroker-I/O gegen Partner-Lifecycle- und Versionsfehler.
 * Daten und Wirkung: Lokale Testkonfigurationen; kein Serverstart, kein Fremdnetz und keine Geräteansteuerung.
 * Bei Änderungen: Appnormalisierung, Mutation-Lock und zentrale Persistenzgrenze gemeinsam nachweisen.
 */
const assert = require('node:assert/strict');
const Module = require('node:module');
const { defaultPartnerConfig } = require('../lib/partner-contracts');
const adapterModule = require('../lib/hosted-adapter');
const mainFilename = require.resolve('../main');
const main = new Module(mainFilename, module);
let captured;
class TestHostedAdapter extends adapterModule.HostedAdapter {
  constructor(options) {
    super(options);
    captured = this;
  }
}
// Capture the instance constructed by the production factory, preserving its actual ioBroker facade.
// The test-owned module loader leaves other tests and the normal require cache untouched.
main.require = function (id) {
  if (id === './lib/hosted-adapter') return { ...adapterModule, HostedAdapter: TestHostedAdapter };
  return Module.prototype.require.call(this, id);
};
main.load(mainFilename);
function createAdapter() {
  const states = new Map();
  const owner = {
    namespace: 'eos-admin.0', instance: 0, config: { eosUi: {} },
    log: { info() {}, warn() {}, error() {}, debug() {} },
    getForeignStateAsync: async id => states.get(id) ?? null,
    setForeignStateAsync: async (id, state) => { states.set(id, structuredClone(state)); },
  };
  const bridge = {
    canWrite: () => true, resolveAccess: async () => null, originAllowed: () => false,
    getLicense: () => ({ valid: true, coreEnabled: true, edition: 'home', features: ['energy'],
      limits: { chargePoints: 1, batteries: 1 } }),
  };
  captured = undefined;
  main.exports.createHostedRuntime(owner, bridge);
  assert.ok(captured && captured.namespace === owner.namespace, 'EOS owns the tested partner runtime');
  return { adapter: captured, states };
}

(async () => {
  const { adapter, states } = createAdapter();
  adapter._nwLicenseOk = true;
  adapter._nwLicenseInfo = { ok: true, edition: 'hems', type: 'full' };
  adapter.config = { partnerIntegrations: defaultPartnerConfig(), emsApps: { apps: { arbitrage: { installed: true, enabled: true } } } };
  const normalized = adapter.nwApplyEmsAppsToLegacyFlags(structuredClone(adapter.config));
  assert.equal(normalized.enableArbitrage, true, 'Household license permits independent arbitrage');
  assert.equal(normalized.enableDynamicGrid, false, 'No implicit dynamic-grid dependency');
  assert.equal(adapter._nwPartnerAppActive('arbitrage'), true);
  assert.equal(adapter._nwPartnerAppActive('energyLedger'), false, 'Arbitrage never grants balance access');
  adapter.config.emsApps.apps.grid = { installed: true, enabled: true };
  assert.equal(adapter._nwPartnerAppActive('directMarketing'), true, 'Direct marketing belongs to existing grid/PV app');
  adapter._nwLicenseOk = false;
  assert.equal(adapter._nwPartnerAppActive('arbitrage'), false);
  adapter._nwLicenseOk = true;
  let stopped = 0; let refreshed = 0;
  adapter._partnerRuntime = { stop() { stopped++; }, async refresh() { refreshed++; } };
  const token = adapter._nwBeginInstallerConfigMutation();
  assert.ok(token); assert.equal(stopped, 1);
  assert.equal(adapter._nwPartnerAppActive('arbitrage'), false, 'Mutation immediately denies old grants');
  assert.equal(adapter._nwBeginInstallerConfigMutation(), null);
  adapter._nwEndInstallerConfigMutation({});
  assert.equal(refreshed, 0, 'Foreign token cannot release mutation');
  adapter._nwEndInstallerConfigMutation(token);
  assert.equal(refreshed, 1);
  assert.equal(adapter._nwPartnerAppActive('arbitrage'), true);
  const changed = defaultPartnerConfig(); changed.configVersion = 2; changed.arbitrage.maxCommandSeconds = 30;
  await assert.rejects(adapter.persistInstallerConfigToState({ partnerIntegrations: changed }), /Partnerfreigaben/, 'Generic persistence cannot change grants');
  const bad = defaultPartnerConfig(); bad.configVersion = 9;
  adapter._nwPartnerCommitInFlight = true;
  await assert.rejects(adapter.persistInstallerConfigToState({ partnerIntegrations: bad }), /zwischenzeitlich/, 'Dedicated commit still requires CAS');
  adapter._nwPartnerCommitInFlight = false;
  assert.equal(states.size, 0, 'Rejected partner changes never reach the ioBroker state database');
  const { adapter: fresh } = createAdapter(); fresh.config = {};
  const migrated = fresh.nwApplyEmsAppsToLegacyFlags({ enableArbitrage: true });
  assert.equal(migrated.enableArbitrage, false, 'Legacy flag never auto-installs new control app');
  console.log(JSON.stringify({ result: 'PASS', checks: 17, scope: 'Hosted EOS partner runtime with isolated ioBroker state I/O; no hardware or network' }));
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
