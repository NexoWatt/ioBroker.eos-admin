/** Copyright (c) 2026 NexoWatt. Local, deterministic device and inverter measurements. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { makeHarness } = require('../ui/scripts/verify-rc60-universal-auto-wallbox');
const { computePvBudgetFlowRawW, makeBudgetRuntime, buildPvSurplusAllocation } = require('../ui/ems/modules/core-limits');
const { updateZeroExportProbe } = require('../ui/ems/services/zero-export-pv-coordinator');

function fixture(t, initialPhase, extra = {}) {
  let timestamp = Date.now();
  t.mock.method(Date, 'now', () => timestamp);
  const h = makeHarness({ userMode: 'boost', totalBudgetW: 11000, wallbox: {
    phaseMode: 'auto-pv', phases: 3, phaseSwitchId: 'test.phase', phaseFeedbackId: 'test.phaseFeedback',
    phaseSwitchUpStableSec: 2, phaseSwitchDownStableSec: 2, phaseSwitchSettleSec: 2, phaseSwitchCooldownSec: 3,
    boostMaxPowerW: 3700, zeroExportPvOnlySupplement: true, stepA: 1, ...extra,
  }, objectValues: { 'test.phaseFeedback': initialPhase } });
  h.adapter.config.gridConstraints = { zeroExportEnabled: true };
  for (const name of ['_publishChargingAllocationTsShadow', '_publishChargingPhaseSelectionRuntimeStates',
    '_publishChargingStationDiagnosticsFromAllocationPlan']) delete h.module[name];
  t.after(() => h.stop());
  const tick = async (actualW, deliveredPvW, phase, status = actualW ? 'Charging' : 'B2') => {
    timestamp += 1000;
    h.setObject('test.wallbox.powerW', actualW);
    h.setObject('test.wallbox.status', status);
    if (phase !== undefined) h.setObject('test.phaseFeedback', phase);
    const houseW = 400;
    const gridW = houseW + actualW - deliveredPvW;
    const availableW = Math.min(deliveredPvW, computePvBudgetFlowRawW({ gridW, flexUsedW: actualW,
      storageChargeW: 0, storageDischargeW: 0 }));
    h.adapter._nvpFreshnessSnapshot = { ...h.adapter._nvpFreshnessSnapshot, ts: timestamp, netW: gridW, measurementAgeMs: 0 };
    h.adapter._emsBudget = makeBudgetRuntime(h.adapter, { ts: timestamp, raw: {}, gates: {
      total: { effectiveW: 11000 }, pv: { rawW: availableW, effectiveW: availableW },
      pvAllocation: buildPvSurplusAllocation(availableW, 'emobility', 100, { storageEligible: false }),
    } });
    updateZeroExportProbe(h.adapter, { now: timestamp, validUntil: timestamp + 5000, gridW, gridFresh: true, pvW: deliveredPvW, pvFresh: true,
      storageFresh: true, storageDischargeW: 0, safetyReady: true, externalBlocked: false, tariffCurtail: false });
    h.writes.length = 0;
    return (await h.tick()).targetPowerW;
  };
  const switches = () => h.writes.filter(w => w.key.endsWith('.phaseSet')).map(w => w.value);
  return { h, tick, switches };
}

test('zero export follows a load-following inverter at 3700 W authorized grid share, then withdraws on a cloud', async t => {
  const { tick, switches } = fixture(t, 1);
  assert.equal(await tick(0, 400, 1), 3680);
  for (let i = 0; i < 5; i++) {
    assert.equal(await tick(3680, 400, 1), 3680, 'available inverter nameplate is no PV contribution');
    assert.deepEqual(switches(), []);
  }
  for (let i = 0; i < 3; i++) {
    await tick(3680, 4080, 1);
    assert.deepEqual(switches(), [], 'no switching at 16 A');
  }
  // The stopped inverter still delivers measured export here, which covers a three-phase restart.
  for (let i = 0; i < 40 && !switches().length; i++) await tick(0, 2400, 1);
  assert.deepEqual(switches(), [3]);
  assert.equal(await tick(0, 2400, 1), 0);
  assert.equal(await tick(0, 2400, 1), 0, 'expired settle timer alone cannot acknowledge the phase');
  assert.equal(await tick(0, 2400, 1), 0, 'no repeated switching while waiting for hardware feedback');
  assert.deepEqual(switches(), []);
  const targetW = await tick(0, 2400, 3);
  assert.ok(targetW >= 4140 && targetW <= 5700, String(targetW));
  const onCloudW = await tick(targetW, 600, 3);
  assert.equal(onCloudW, 0, '3900 W supported after cloud is below the three-phase minimum');
  for (let i = 0; i < 40 && !switches().length; i++) await tick(0, 600, 3);
  assert.deepEqual(switches(), [1], '3.9 kW must recover on one phase after stable low budget');
});

test('phase writer checks acknowledged standstill again after planning', async t => {
  const { h, tick, switches } = fixture(t, 1);
  const execute = h.module._executeChargingTsSetpointPlan;
  let intercepted = false;
  h.module._executeChargingTsSetpointPlan = async function (...args) {
    if (this._chargingPhaseSelectionTsLast?.wallboxes[0]?.switchCommandAllowed) {
      intercepted = true;
      // New device measurement arriving after the 0 W plan, before the relay write.
      h.setObject('test.wallbox.powerW', 690);
      await h.dp.upsert(h.dp.getEntry('cm.wb.lp1.pW'));
    }
    return execute.apply(this, args);
  };
  for (let i = 0; i < 5; i++) {
    await tick(0, 2400, 1);
    assert.deepEqual(switches(), [], 'switching at a measured 690 W');
  }
  assert.equal(intercepted, true);
});

test('strictly load-following inverter resumes one phase without repeated stops when PV vanishes at standstill', async t => {
  const { tick, switches } = fixture(t, 1);
  assert.equal(await tick(0, 400, 1), 3680);
  let requestedW = 3680;
  for (let i = 0; i < 6 && requestedW > 0; i++) requestedW = await tick(3680, 4080, 1);
  assert.equal(requestedW, 0, 'initial attempt stops before switching');
  assert.equal(await tick(0, 400, 1), 3680, 'no remaining measured solar after stopping; immediately return to the grid-authorized 1p charge');
  for (let i = 0; i < 12; i++) {
    assert.equal(await tick(3680, 4080, 1), 3680, 'load-dependent PV alone must not trigger another interruption');
    assert.deepEqual(switches(), []);
  }
  // A new measured 2 kW of export beyond the current load allows another attempt.
  for (let i = 0; i < 3; i++) requestedW = await tick(3680, 6080, 1);
  assert.equal(requestedW, 0);
});

test('after a restart strict phase regulation waits for an acknowledged phase sample in the running generation', async t => {
  const { h, tick } = fixture(t, 1);
  h.setObject('test.phaseFeedback', 1, Date.now() - 30000);
  assert.equal(await tick(0, 400), 0);
  assert.equal(h.localStates.get('chargingManagement.wallboxes.lp1.phaseSwitchReason'), 'waiting-for-phase-feedback');
  assert.equal(await tick(0, 400, 1.2), 0, 'an invalid fractional sensor value cannot certify one phase');
  assert.equal(await tick(0, 400, 1), 3680);
});

test('relay waits on old or unacknowledged 0 W while normal station heartbeat and budget stay fresh', async t => {
  const { h, tick, switches } = fixture(t, 1);
  const verified = h.dp.getVerifiedMeasurementTimestampMs.bind(h.dp);
  let stamp = null;
  h.dp.getVerifiedMeasurementTimestampMs = (key, now) => key.endsWith('.pW') ? stamp : verified(key, now);
  for (let i = 0; i < 5; i++) {
    stamp = i % 2 ? Date.now() - 9000 : null;
    await tick(0, 2400, 1);
    assert.deepEqual(switches(), []);
  }
  stamp = Date.now();
  await tick(0, 2400, 1);
  assert.deepEqual(switches(), [3], 'fresh device 0 W permits the requested switch');
});

test('strict current writer withdraws a 16 A one-phase plan when hardware reports three phases before dispatch', async t => {
  const { h, tick } = fixture(t, 1);
  const execute = h.module._executeChargingTsSetpointPlan;
  h.module._executeChargingTsSetpointPlan = async function (...args) {
    h.setObject('test.phaseFeedback', 3);
    await h.dp.upsert(h.dp.getEntry('cm.wb.lp1.phaseFb'));
    return execute.apply(this, args);
  };
  assert.equal(await tick(0, 400, 1), 0);
  assert.equal(h.writes.some(write => write.key.endsWith('.setA') && write.value > 0), false);
});
