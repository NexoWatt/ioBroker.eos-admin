'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');

async function fixture(t, native = false) {
  const h = await createHarness();
  const a = h.adapter;
  t.after(async () => { await new Promise(resolve => a.onUnload(resolve)); await h.close(); });
  a.config = structuredClone(require('../ui/io-package.json').native);
  a.config.port = 8188;
  await a.migrateNativeConfig();
  await a.loadInstallerConfigFromState();
  a.config.emsApps.apps.storagefarm = { installed: true, enabled: true };
  a.config.enableStorageFarm = true;
  a.config.settings.deviceStaleTimeoutSec = 30;
  const members = (native ? ['first'] : ['first', 'second']).map(name => ({
    enabled: true, name, socId: 'farm.' + name + '.soc', signedPowerId: 'farm.' + name + '.actual',
    setSignedPowerId: 'farm.' + name + '.target', maxChargeW: 5000, maxDischargeW: 5000,
  }));
  const first = members[0];
  if (native) Object.assign(first, { vendorProfile: 'fenecon-openems', coupling: 'dc',
    feneconControlMode: 'fems-grid', feneconGridSetpointId: 'farm.first.grid-target', setSignedPowerId: '',
    feneconEssActualPowerId: first.signedPowerId });
  const set = (id, val, unit, options = {}) => {
    h.states.set(id, { val, ts: Date.now(), ack: true, ...options });
    h.objects.set(id, { type: 'state', common: { type: typeof val, unit, read: true,
      write: id.endsWith('target') }, native: {} });
  };
  a.config.storageFarm = { enabled: true, mode: 'pool', storages: members };
  for (const row of members) {
    set(row.socId, 80, '%');
    set(row.signedPowerId, 0, 'W');
    set(row.setSignedPowerId || row.feneconGridSetpointId, 0, 'W');
  }
  set(a.namespace + '.ems.gridPowerRawW', 600, 'W');
  await a.ensureStorageFarmStates();
  const refresh = () => a.updateStorageFarmDerived('member-freshness-test');
  const dispatch = async (target = 600) => {
    await a.applyStorageFarmTargetW(target, { source: 'eigenverbrauch' });
    return members.map(row => {
      const watts = h.states.get(row.setSignedPowerId || row.feneconGridSetpointId).val;
      return Object.is(watts, -0) ? 0 : watts;
    });
  };
  const read = key => JSON.parse(h.states.get(a.namespace + '.storageFarm.' + key).val);
  return { ...h, a, members, first, set, refresh, dispatch, read };
}

test('a fresh power heartbeat cannot renew one member\'s expired or cached SoC for discharge', async t => {
  const f = await fixture(t);
  const now = Date.now();
  f.set(f.first.socId, 80, '%', { ts: now - 600000 });
  await f.refresh();
  const [stale] = f.read('storagesStatusJson');
  assert.equal(stale.online, true);
  assert.equal(stale.soc, 80, 'last measurement remains visible');
  assert.deepEqual(await f.dispatch(), [0, 600]);
  assert.ok(f.read('lastDispatchJson').results[0].blockedReasons.includes('soc_unconfirmed_or_stale'));
  f.states.delete(f.first.socId);
  await f.refresh();
  assert.equal(f.read('storagesStatusJson')[0].socFromCache, true);
  assert.deepEqual(await f.dispatch(), [0, 600]);
  assert.ok((await f.dispatch(-600))[0] < 0, 'the discharge gate does not disable charging');
  f.set(f.first.socId, 80, '%');
  await f.refresh();
  const recovered = await f.dispatch();
  assert.ok(recovered.every(value => value > 0));
  assert.equal(recovered[0] + recovered[1], 600);
});

test('member SoC expires at its source time even within a recent farm status', async t => {
  const f = await fixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  f.set(f.first.socId, 80, '%', { ts: now - 29500 });
  await f.refresh();
  assert.ok((await f.dispatch())[0] > 0);
  now += 1000;
  assert.deepEqual(await f.dispatch(), [0, 600]);
});

test('member dispatch uses only confirmed SoC and refreshes a pre-update farm status on demand', async t => {
  const f = await fixture(t);
  for (const invalid of [{ ack: false }, { q: 64 }, { ts: Date.now() + 60000 }]) {
    f.set(f.first.socId, 80, '%', invalid);
    await f.refresh();
    assert.deepEqual(await f.dispatch(), [0, 600]);
  }
  f.set(f.first.socId, 80, '%');
  const key = f.a.namespace + '.storageFarm.storagesStatusJson';
  const legacyRows = f.read('storagesStatusJson');
  for (const row of legacyRows) delete row.confirmedSocTs;
  f.states.set(key, { ...f.states.get(key), val: JSON.stringify(legacyRows) });
  const recovered = await f.dispatch();
  assert.ok(recovered.every(value => value > 0));
  assert.equal(recovered[0] + recovered[1], 600);
});

test('native FEMS converts blocked discharge to the correct neutral battery target and recovers', async t => {
  const f = await fixture(t, true);
  f.set(f.first.socId, 80, '%', { ts: Date.now() - 600000 });
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [600]);
  const row = f.read('lastDispatchJson').results[0];
  assert.equal(row.effectiveBatteryTargetW, 0);
  assert.ok(row.blockedReasons.includes('soc_unconfirmed_or_stale'));
  f.set(f.first.socId, 80, '%');
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [0]);
  f.set(f.first.socId, 10, '%');
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [600], 'fresh SoC at the discharge floor still blocks');
  f.first.socId = '';
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [0], 'native controller without a bound SoC keeps its existing mode');
  f.first.dischargeAllowedId = 'farm.first.dischargeAllowed';
  f.set(f.first.dischargeAllowedId, false, '');
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [600], 'device veto remains effective without a numeric W binding');
});

function groupConfig(farm, groups, assignments) {
  farm.a.config.storageFarm.mode = 'groups';
  farm.a.config.storageFarm.groups = groups;
  farm.members.forEach((member, index) => { member.group = assignments[index] || ''; });
}

test('configured group SoC windows remain binding in both directions even with no eligible group', async t => {
  const f = await fixture(t);
  groupConfig(f, [{ name: 'A', socMin: 82 }, { name: 'B', socMax: 78 }], ['A', 'B']);
  await f.refresh();
  for (const target of [600, -600]) {
    assert.deepEqual(await f.dispatch(target), [0, 0]);
    const diag = f.read('lastDispatchJson');
    assert.equal(diag.dispatchStorages, 0);
    assert.ok(diag.results.every(row => !row.directionDispatchAvailable && row.blockedReasons.includes('group_soc_outside_window')));
  }
  f.set(f.first.socId, 82, '%');
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [600, 0], 'the lower end of a zone is inclusive');
  f.set(f.first.socId, 80, '%');
  f.set(f.members[1].socId, 78, '%');
  await f.refresh();
  assert.deepEqual(await f.dispatch(-600), [0, -600], 'the upper end of a zone is inclusive');
  f.set(f.members[1].socId, 78, '%', { ts: Date.now() - 600000 });
  await f.refresh();
  assert.deepEqual(await f.dispatch(-600), [0, 0], 'only a confirmed member measurement can satisfy a configured group window');
});

test('group priority uses smaller numbers first, then available headroom and equal-rank weighting', async t => {
  const f = await fixture(t);
  groupConfig(f, [{ name: 'second', priority: 10 }, { name: 'first', priority: 0, socMin: 0 }], ['first', 'second']);
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [600, 0]);
  assert.deepEqual(await f.dispatch(-600), [-600, 0]);
  f.first.maxDischargeW = 190;
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [190, 410]);
  f.a.config.storageFarm.groups[0].priority = 0;
  f.first.maxDischargeW = 5000;
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [300, 300]);
  f.first.capacityKWh = 10;
  f.members[1].capacityKWh = 20;
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [200, 400], 'equal priority retains grouping by installed capacity');
  f.set(f.first.socId, 0, '%');
  f.set(f.members[1].socId, 80, '%');
  f.a.config.storageFarm.groups[0].priority = 10;
  await f.refresh();
  assert.deepEqual(await f.dispatch(-600), [-600, 0], 'a genuine 0% value can satisfy a 0% lower boundary');
});

test('unassigned groups preserve pool fallback until a writable member is explicitly assigned', async t => {
  const f = await fixture(t);
  groupConfig(f, [], ['', '']);
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [300, 300]);
  groupConfig(f, [{ name: 'unused', socMin: 90 }], ['', '']);
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [300, 300]);
  f.first.group = 'unused';
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [0, 0], 'an unassigned member cannot bypass a bound group window');
  f.a.config.storageFarm.groups[0] = { name: 'unused', enabled: false };
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [0, 0], 'disabling the assigned group cannot enable the fallback');
  f.a.config.storageFarm.mode = 'pool';
  await f.refresh();
  assert.deepEqual(await f.dispatch(), [300, 300], 'explicit pool mode keeps its established distribution');
});

test('native FEMS applies an assigned window to charging and discharging at the actual grid output', async t => {
  const f = await fixture(t, true);
  groupConfig(f, [{ name: 'native battery', socMin: 30, socMax: 70 }], ['native battery']);
  await f.refresh();
  assert.deepEqual(await f.dispatch(-600), [600], 'neutral battery target retains 600W grid import');
  assert.deepEqual(await f.dispatch(600), [600]);
  f.set(f.first.socId, 65, '%');
  await f.refresh();
  assert.deepEqual(await f.dispatch(-600), [1200]);
  assert.deepEqual(await f.dispatch(600), [0]);
});
