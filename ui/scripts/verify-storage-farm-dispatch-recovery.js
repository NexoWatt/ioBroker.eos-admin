#!/usr/bin/env node
/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
'use strict';

/**
 * Regression 0.8.122: Eine aktive Speicherfarm startet die Basis-
 * Eigenverbrauchsoptimierung und verteilt den zentralen Sollwert anhand stabiler
 * Hardware-IDs. Ein leeres/veraltetes Status-JSON muss vor dem Dispatch neu
 * aufgebaut werden; nackte Array-Indizes dürfen die Speicher nicht vertauschen.
 */
const assert = require('node:assert/strict');
const { createHarness } = require('../test/unified/http-harness.cjs');
const { SpeicherRegelungModule } = require('../ems/modules/storage-control');
const { installActuatorShadowArbiter, withActuatorShadowContext } = require('../ems/services/actuator-shadow-arbiter');

async function check() {
  const h = await createHarness();
  const adapter = h.adapter;
  try {
    adapter.config = structuredClone(require('../io-package.json').native);
    await adapter.migrateNativeConfig();
    await adapter.loadInstallerConfigFromState();
    adapter.config.emsApps.apps.storagefarm = { installed: true, enabled: true };
    adapter.config.enableStorageFarm = true;
    adapter.config.enableStorageControl = false;
    const rows = ['a', 'b'].map((name, i) => ({
      name, enabled: true, socId: `farm.${name}.soc`, signedPowerId: `farm.${name}.actual`,
      setSignedPowerId: `farm.${name}.set`, capacityKWh: i === 0 ? 10 : 20,
      maxChargeW: i === 0 ? 1000 : 5000, maxDischargeW: i === 0 ? 1000 : 5000,
    }));
    adapter.config.storageFarm = { enabled: true, mode: 'pool', schedulerIntervalMs: 2000, storages: rows };
    const statusId = adapter.namespace + '.storageFarm.storagesStatusJson';
    const set = (id, val, unit, write = false) => {
      h.objects.set(id, { type: 'state', common: { type: 'number', read: true, write, unit }, native: {} });
      h.states.set(id, { val, ack: true, ts: Date.now(), lc: Date.now() });
    };
    for (const [i, row] of rows.entries()) {
      set(row.socId, i === 0 ? 50 : 60, '%');
      set(row.signedPowerId, 0, 'W');
      set(row.setSignedPowerId, 0, 'W', true);
    }
    const writes = [];
    const originalWrite = h.owner.setForeignStateAsync;
    h.owner.setForeignStateAsync = async (id, value, ack) => {
      if (rows.some(row => row.setSignedPowerId === id)) writes.push({ id, val: Number(value) });
      return originalWrite(id, value, ack);
    };
    await adapter.ensureStorageFarmStates();
    await adapter.updateStorageFarmDerived('regression-initial');
    const status = JSON.parse(h.states.get(statusId).val);
    assert.equal(status.length, 2);
    assert.deepEqual(new Set(status.map(row => row.dispatchKey)), new Set(rows.map(row => 'set-signed:' + row.setSignedPowerId)));
    assert.ok(status.every(row => row.chargeDispatchAvailable));
    const controller = new SpeicherRegelungModule(adapter, {});
    const authority = controller._getStorageControlAuthority();
    assert.equal(authority.selectedTopology, 'farm');
    assert.equal(authority.writerActive, true);
    assert.equal(authority.singleAppActive, false);

    // A reversed snapshot must still distribute against the correct device limits.
    h.states.set(statusId, { val: JSON.stringify(status.reverse()), ack: true, ts: Date.now() });
    let result = await adapter.applyStorageFarmTargetW(-5000, { source: 'pv' });
    assert.equal(result.writeOk, true);
    assert.equal(result.requestSatisfied, true);
    assert.deepEqual(new Map(writes.map(row => [row.id, row.val])), new Map([['farm.a.set', -1000], ['farm.b.set', -4000]]));
    assert.ok(result.results.every(row => row.statusMatch === 'dispatch-key'));

    writes.length = 0;
    result = await adapter.applyStorageFarmTargetW(3000, { source: 'eigenverbrauch' });
    assert.equal(result.applied, true);
    assert.equal(writes.length, 2);
    assert.ok(writes.every(row => row.val > 0), 'direct reversal must not insert a zero command');
    assert.equal(writes.reduce((sum, row) => sum + row.val, 0), 3000);

    // An empty, expired snapshot must be refreshed before the next command.
    h.states.set(statusId, { val: '[]', ack: true, ts: Date.now() - 60000 });
    result = await adapter.applyStorageFarmTargetW(-3000, { source: 'pv' });
    assert.equal(result.deliveredW, -3000);
    assert.equal(JSON.parse(h.states.get(statusId).val).length, 2);
    assert.ok(result.results.every(row => row.statusMatch === 'dispatch-key'));

    // Acquire a real safety lease on one output, then on both. Count only
    // requests that pass the production arbiter and reach the device IO.
    adapter._stageAActuatorOwnerById = Object.fromEntries(rows.map(row =>
      [row.setSignedPowerId, { activeOwners: ['storageFarm'] }]));
    installActuatorShadowArbiter(adapter);
    const owner = 'safety.test-owner';
    const claim = id => withActuatorShadowContext(adapter, { owner }, () => adapter.setForeignStateAsync(id, 0, false));
    await claim(rows[1].setSignedPowerId);
    writes.length = 0;
    result = await adapter.applyStorageFarmTargetW(3000, { source: 'eigenverbrauch' });
    assert.equal(result.applied, true);
    assert.equal(result.commandEffective, true);
    assert.equal(result.writeOk, false);
    assert.equal(result.requestSatisfied, false);
    assert.equal(result.partiallyAccepted, true);
    assert.equal(result.status, 'farm-partial');
    assert.equal(result.requestedW, 3000);
    assert.equal(result.plannedDeliveredW, 3000);
    assert.equal(result.unservedW, 0);
    assert.ok(result.acceptedDeliveredW > 0 && result.acceptedDeliveredW < result.plannedDeliveredW);
    assert.equal(result.failedW, result.plannedDeliveredW - result.acceptedDeliveredW);
    assert.deepEqual(writes, [{ id: rows[0].setSignedPowerId, val: result.acceptedDeliveredW }]);

    await claim(rows[0].setSignedPowerId);
    const previousCommands = new Map(adapter._sfLastSetpoints);
    const previousTimes = new Map(adapter._sfLastSetpointsTs);
    writes.length = 0;
    result = await adapter.applyStorageFarmTargetW(-2000, { source: 'pv' });
    assert.equal(result.applied, false);
    assert.equal(result.reason, 'blocked-by-actuator-authority');
    assert.equal(result.authorityBlockedCount, 2);
    assert.deepEqual(result.blockedByOwners, [owner]);
    assert.deepEqual(writes, []);
    assert.deepEqual(adapter._sfLastSetpoints, previousCommands);
    assert.deepEqual(adapter._sfLastSetpointsTs, previousTimes);
    const diagnostic = JSON.parse(h.states.get(adapter.namespace + '.storageFarm.lastDispatchJson').val);
    assert.ok(diagnostic.results.every(row => row.authorityBlocked && row.blockedByOwners.includes(owner)));
    console.log('[storage-farm-dispatch-recovery] OK: Zuordnung, Richtungswechsel, Refresh, Teilannahme und Steuerhoheit.');
  } finally {
    await new Promise(resolve => adapter.onUnload(resolve));
    await h.close();
  }
}

check().catch(error => {
  console.error('[storage-farm-dispatch-recovery] ERROR:', error);
  process.exitCode = 1;
});
