'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { registerHandlers } = require('../ocpp/v16');

function harness(clock, transactionAccepted = true) {
  const handlers = new Map(), writes = [];
  let deferred, failWrite = false;
  registerHandlers({ identity: 'test', handle: (name, fn) => handlers.set(name, fn) }, {
    config: { telemetryMaxAgeSec: 90 }, states: {},
    defer(_id, _action, run) { deferred = Promise.resolve().then(run); return true; },
    runtime: { acceptsTransactionEvent: () => transactionAccepted },
    async setStateFreshAsync(id, value, ack) {
      if (id !== 'test.health.meterSampleProfile') return;
      assert.equal(ack, true);
      if (failWrite) { failWrite = false; throw new Error('test write'); }
      writes.push(JSON.parse(value));
    },
  });
  return { writes, failNext() { failWrite = true; }, async send(samples, at = clock(), extra = {}) {
    const meterValue = [{ timestamp: new Date(at).toISOString(), sampledValue: samples }];
    const reply = await handlers.get('MeterValues')({ params: { connectorId: 1, meterValue, ...extra } });
    assert.deepEqual(reply, {});
    await deferred;
  } };
}
const sample = (measurand, unit, location, phase) => ({ measurand, unit, location, phase, value: 'customer-value' });

test('1.6 profile reports only bounded metering descriptors without customer values and distinguishes physical scopes', async t => {
  const now = Date.now(); t.mock.method(Date, 'now', () => now);
  const h = harness(Date.now);
  const fields = [sample('Power.Active.Import', 'kW', 'Inlet'), sample('Power.Active.Import', 'W', 'Outlet', 'L1'),
    sample('Voltage', 'V', 'Body', 'L3'), sample('Energy.Active.Import.Interval', 'Wh'), sample('Current.Import', 'A', 'EV', 'L2'),
    sample('CustomerIdent', 'CustomerUnit', 'CustomerLocation', 'CustomerPhase'), sample('Power.Offered', 'CustomerUnit', 'CustomerLocation', 'CustomerPhase')];
  await h.send(fields, now, { connectorId: 0 });
  const profile = h.writes[0];
  assert.ok(profile);
  assert.equal(profile.scope, 'station');
  assert.equal(profile.sampledAt, new Date(now).toISOString());
  for (const [measurand, unit, location, phase] of [
    ['Power.Active.Import','kW','Inlet',null], ['Power.Active.Import','W','Outlet','L1'],
    ['Voltage','V','Body','L3'], ['Energy.Active.Import.Interval','Wh',null,null], ['Current.Import','A','EV','L2'],
    ['Power.Offered','other','other','other']]) {
    assert.ok(profile.measurements.some(m => m.measurand === measurand && m.unit === unit && m.location === location && m.phase === phase));
  }
  assert.doesNotMatch(JSON.stringify(profile), /customer|transactionId|connectorId/i);
});

test('1.6 profile ignores older deliveries, suppresses repeats and recovers after a diagnostic write failure', async t => {
  let now = Date.now(); t.mock.method(Date, 'now', () => now);
  const h = harness(Date.now);
  const v = [sample('Voltage', 'V', 'Outlet', 'L1')];
  const w = [sample('Power.Active.Import', 'W', 'Body')];
  await h.send(v);
  await h.send(w, now - 1000);
  await h.send(v, now + 240000);
  now += 1000;
  await h.send(v);
  assert.equal(h.writes.length, 1);
  h.failNext();
  await h.send(w);
  await h.send(w);
  assert.equal(h.writes.length, 2);
  now += 31000;
  await h.send(w);
  assert.equal(h.writes.at(-1).sampledAt, new Date(now).toISOString());
  await h.send(v, now - 120000);
  assert.equal(h.writes.length, 3);
});

test('1.6 profile flags limited inspection and mismatched transaction without IDs or raw data', async t => {
  const now = Date.now(); t.mock.method(Date, 'now', () => now);
  const h = harness(Date.now, false);
  await h.send(Array.from({ length: 600 }, () => sample('Voltage','V')), now, { transactionId: 123456 });
  const profile = h.writes[0];
  assert.equal(profile.scope, 'connector');
  assert.equal(profile.truncated, true);
  assert.equal(profile.transactionMismatch, true);
  assert.equal(profile.measurements.length, 1);
  assert.doesNotMatch(JSON.stringify(profile), /123456/);
});

test('1.6 profile identifies standard non-power measurements with their reported units', async () => {
  const h = harness(Date.now);
  const descriptors = [['Frequency', undefined], ['SoC', 'Percent'], ['Temperature', 'Fahrenheit'], ['RPM', undefined]];
  await h.send(descriptors.map(([measurand, unit]) => sample(measurand, unit, 'Body')));
  const profile = h.writes[0];
  assert.equal(profile.otherMeasurands, false);
  for (const [measurand, unit] of descriptors) {
    assert.ok(profile.measurements.some(m => m.measurand === measurand && m.unit === (unit ?? null)));
  }
});
