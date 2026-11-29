'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');

async function fixture(t) {
  const h = await createHarness();
  const adapter = h.adapter;
  t.after(async () => { await new Promise(resolve => adapter.onUnload(resolve)); await h.close(); });
  adapter.config = structuredClone(require('../ui/io-package.json').native);
  await adapter.migrateNativeConfig();
  await adapter.loadInstallerConfigFromState();
  const member = { name: 'FEMS', enabled: true, vendorProfile: 'fenecon-openems', coupling: 'dc',
    feneconControlMode: 'fems-grid', feneconGridSetpointId: 'battery.gridTarget', feneconEssActualPowerId: 'battery.actual',
    dischargeAllowedId: 'battery.allow', socId: 'battery.soc', signedPowerId: 'battery.actual',
    maxChargeW: 5000, maxDischargeW: 5000 };
  adapter.config.emsApps.apps.storagefarm = { installed: true, enabled: true };
  adapter.config.enableStorageFarm = true;
  adapter.config.storageFarm = { enabled: true, mode: 'pool', storages: [member] };
  adapter.config.storage.staleTimeoutSec = 15;
  const rawGridId = adapter.namespace + '.ems.gridPowerRawW';
  function set(id, val, unit = 'W', extra = {}) {
    h.states.set(id, { val, ack: true, ts: Date.now(), ...extra });
    h.objects.set(id, { type: 'state', common: { unit, type: typeof val, read: true, write: id === member.feneconGridSetpointId } });
  }
  set(member.socId, 80, '%');
  set(member.signedPowerId, 250);
  set(member.dischargeAllowedId, true, '');
  set(member.feneconGridSetpointId, 0);
  set(rawGridId, 350);
  await adapter.ensureStorageFarmStates();
  const refresh = () => adapter.updateStorageFarmDerived('fems-measurement-test');
  await refresh();
  const writes = [];
  const originalWrite = h.owner.setForeignStateAsync;
  h.owner.setForeignStateAsync = async (id, value, ack) => {
    if (id === member.feneconGridSetpointId) writes.push(value);
    return originalWrite(id, value, ack);
  };
  const dispatch = () => adapter.applyStorageFarmTargetW(600, { source: 'eigenverbrauch' });
  return { adapter, member, rawGridId, writes, set, refresh, dispatch };
}

function assertUnconfirmed(result, writes, reason) {
  assert.equal(result.applied, false);
  assert.equal(result.commandEffective, false);
  assert.equal(result.writeOk, false);
  assert.equal(result.requestSatisfied, false);
  assert.equal(result.acceptedDeliveredW, 0);
  assert.equal(result.unservedW, 600);
  assert.equal(result.results[0].gridTargetW, null);
  assert.match(result.reason, reason);
  assert.deepEqual(writes, []);
}

test('after a FEMS discharge, a BMS veto requires current ESS and NVP data for a neutral command', async t => {
  const f = await fixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const initial = await f.dispatch();
  assert.equal(initial.acceptedDeliveredW, 600);
  assert.equal(initial.results[0].gridTargetW, 0);
  const initialWriteTs = f.adapter._sfFeneconNativeActive.lastWriteTs;
  now += 1000;
  f.set(f.member.dischargeAllowedId, false, '');
  await f.refresh();
  for (const [id, valid, reason] of [[f.rawGridId, 350, /nvp-missing/], [f.member.signedPowerId, 250, /ess-actual-missing/]]) {
    for (const extra of [{ ts: now - 16000 }, { ts: now + 1 }, { ack: false }, { q: 64 }, { ts: null }]) {
      f.set(id, 999, 'W', extra);
      f.writes.length = 0;
      assertUnconfirmed(await f.dispatch(), f.writes, reason);
      assert.equal(f.adapter._sfFeneconNativeActive.lastWriteTs, initialWriteTs, 'the prior hardware watchdog must expire normally');
    }
    f.set(id, valid);
  }
  f.set(f.member.signedPowerId, 0.25, 'kW');
  const recovered = await f.dispatch();
  assert.equal(recovered.writeOk, true);
  assert.equal(recovered.acceptedDeliveredW, 0);
  assert.equal(recovered.unservedW, 600);
  assert.deepEqual(f.writes, [600], '350 W grid import plus 250 W battery discharge produces the neutral grid target');
});

test('an authoritative unusable NVP snapshot vetoes newly timestamped mirrors; a confirmed zero is valid', async t => {
  const f = await fixture(t);
  const now = Date.now();
  for (const snapshot of [
    { ts: now, netW: 350, measurementAgeMs: 20000, usable: true, connected: true },
    { ts: now, netW: 350, measurementAgeMs: 0, usable: false, connected: false },
  ]) {
    f.adapter._nvpFreshnessSnapshot = snapshot;
    assertUnconfirmed(await f.dispatch(), f.writes, /nvp-missing/);
  }
  f.adapter._nvpFreshnessSnapshot = { ts: now, netW: 0, measurementAgeMs: 0, usable: true, connected: true };
  f.set(f.member.signedPowerId, 0);
  const valid = await f.dispatch();
  assert.equal(valid.acceptedDeliveredW, 600);
  assert.deepEqual(f.writes, [-600]);
});

test('a bound FEMS power limit or ESS measurement with unusable unit cannot become a grid target', async t => {
  const f = await fixture(t);
  f.member.feneconMaxPowerId = 'battery.max';
  f.set('battery.max', 1000, 'W', { ack: false });
  await f.refresh();
  assertUnconfirmed(await f.dispatch(), f.writes, /power-limits-invalid/);
  f.set('battery.max', 0.5, 'kW');
  f.set(f.member.signedPowerId, 250, 'Wh');
  assertUnconfirmed(await f.dispatch(), f.writes, /ess-actual-missing/);
  f.set(f.member.signedPowerId, 250);
  const valid = await f.dispatch();
  assert.equal(valid.acceptedDeliveredW, 500);
  assert.equal(valid.unservedW, 100);
  assert.deepEqual(f.writes, [100]);
});
