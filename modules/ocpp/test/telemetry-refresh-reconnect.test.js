'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { setImmediate: drain } = require('node:timers/promises');
const net = require('node:net');
const { RPCClient, RPCPropertyConstraintViolationError, TimeoutError } = require('ocpp-rpc');
const { createOcppRuntime } = require('../runtime');
const defaults = require('../native-defaults.json');

class StationStates {
  constructor() {
    this.namespace = 'eos-admin.0.ocpp';
    this.config = { ...defaults, autoConfigurationRefresh: true };
    this.log = { debug() {}, info() {}, warn() {}, error() {} };
    this.states = new Map();
  }
  on() {}
  async setStateAsync(id, value) { this.states.set(id, value); }
  async setStateChangedAsync(id, value) { await this.setStateAsync(id, value); }
  async getStateAsync(id) { return this.states.get(id); }
  async setObjectNotExistsAsync() {}
  async extendObjectAsync() {}
  async getObjectAsync() {}
  async subscribeStatesAsync() {}
}
const Runtime = createOcppRuntime(StationStates);
const station = 'cp';
function connect(runtime, responder = () => ({ status: 'Accepted' })) {
  const calls = [];
  const client = { close() {}, async call(method, payload) { calls.push([method, payload]); return responder(method); } };
  runtime._indexClient(station, 'ocpp1.6', client, station);
  return { entry: runtime.runtimeIndex.get(station), calls, client };
}
const read = (runtime, field) => runtime.states.get(station + '.' + field)?.val;
async function tick(runtime) { await runtime._watchdogCycle(); await drain(); }
async function meter(runtime) {
  runtime._noteMessage(station, 'MeterValues');
  await runtime._publishScopedMeter(station, 1, 1, { voltageVL1: { val: 232, category: 'realtime' } }, Date.now(), Date.now());
}

test('idle display evidence expires across an activity gap, boot, disconnect and replacement socket', async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now: start });
  const runtime = new Runtime({});
  runtime.config.activeRefresh = false;
  const first = connect(runtime);
  const field = 'health.availableIdleSinceMs';
  const status = (at = Date.now()) => runtime._noteStatus(station, 1, 1, 'Available', new Date(at).toISOString());
  const available = () => read(runtime, field);
  runtime._noteBoot(station, 10);
  t.mock.timers.tick(100);
  await status();
  assert.equal(available(), start + 100);
  t.mock.timers.tick(30_000);
  runtime._noteMessage(station, 'Heartbeat');
  await tick(runtime);
  assert.equal(available(), start + 100);
  t.mock.timers.tick(91_000);
  await runtime._noteMessage(station, 'Heartbeat');
  assert.equal(available(), 0, 'resuming before the watchdog runs must still revoke the previous idle status');
  await tick(runtime);
  await status(start + 300);
  assert.equal(available(), 0);
  await status();
  assert.equal(available(), Date.now());
  await runtime._noteBoot(station, 10);
  await tick(runtime);
  assert.equal(available(), 0);
  t.mock.timers.tick(100);
  await status();
  assert.equal(available(), Date.now());
  t.mock.timers.tick(91_000);
  await tick(runtime);
  assert.equal(available(), 0);
  runtime._noteMessage(station, 'Heartbeat');
  await tick(runtime);
  assert.equal(available(), 0);
  await status();
  assert.equal(available(), Date.now());
  await runtime._noteDisconnect(station, first.client);
  runtime._unindexClient(station, first.client);
  await runtime._setDisconnectedHealth(station, 'socket-disconnected', first.entry);
  assert.equal(available(), 0);
  t.mock.timers.tick(200);
  connect(runtime);
  await tick(runtime);
  await status(Date.now() - 150);
  assert.equal(available(), 0);
});

test('a registered station reconnects without Boot and resumes bounded MeterValues queries only after new meter traffic', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  runtime.config.refreshStatusNotification = true;
  const first = connect(runtime);
  runtime._noteBoot(station, 300);
  await tick(runtime);
  await runtime._noteDisconnect(station, first.client);
  runtime._unindexClient(station, first.client);
  await runtime._setDisconnectedHealth(station, 'socket-disconnected', first.entry);
  assert.equal(read(runtime, 'health.refreshStatus'), 'offline');
  const second = connect(runtime);
  await tick(runtime);
  assert.notEqual(read(runtime, 'health.refreshStatus'), 'offline');
  t.mock.timers.tick(61_000);
  await tick(runtime);
  assert.deepEqual(second.calls, []);
  await meter(runtime);
  await tick(runtime);
  assert.deepEqual(second.calls, [['TriggerMessage', { requestedMessage: 'MeterValues', connectorId: 1 }]]);
  assert.equal(read(runtime, 'health.refreshStatus'), 'requested');
  assert.equal(read(runtime, 'health.powerFresh'), false);
  assert.equal(second.entry.booted, false);
  await tick(runtime);
  assert.equal(second.calls.length, 1);
});

test('a late response from the old socket cannot change refresh results or contact the replacement', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  runtime.config.refreshStatusNotification = true;
  let release;
  const reply = new Promise(resolve => { release = resolve; });
  const previous = connect(runtime, () => reply);
  runtime._noteBoot(station, 300);
  await previous.entry.refreshHistory;
  t.mock.timers.tick(61_000);
  const pending = runtime._requestFreshData(station, previous.entry);
  await drain();
  assert.equal(previous.calls.length, 1);
  await runtime._noteDisconnect(station, previous.client);
  runtime._unindexClient(station, previous.client);
  const next = connect(runtime);
  await meter(runtime);
  await tick(runtime);
  assert.equal(read(runtime, 'health.refreshStatus'), 'suppressed');
  release({ status: 'Accepted' });
  await pending;
  assert.deepEqual(next.calls, []);
  assert.equal(read(runtime, 'health.refreshStatus'), 'suppressed');
});

test('controller restart restores the prior registration and cooldown without treating a saved meter as current', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  const blockedUntil = Date.now() + 3_600_000;
  for (const [field, val] of Object.entries({
    'info.protocol': 'ocpp1.6', 'info.identity': station, 'health.lastBoot': new Date(Date.now() - 86400_000).toISOString(),
    'health.refreshSuppressedUntil': new Date(blockedUntil).toISOString(),
    'health.refreshSuppressedReason': 'disconnect-after-MeterValues',
    'health.lastMeterValue': new Date().toISOString(), 'health.refreshStatus': 'offline',
  })) runtime.states.set(station + '.' + field, { val, ack: true, q: 0 });
  const resumed = connect(runtime);
  await drain();
  await meter(runtime);
  await tick(runtime);
  assert.equal(read(runtime, 'health.refreshStatus'), 'suppressed');
  assert.equal(resumed.calls.length, 0);
  t.mock.timers.tick(3_600_001);
  await meter(runtime);
  await tick(runtime);
  assert.deepEqual(resumed.calls, [['TriggerMessage', { requestedMessage: 'MeterValues', connectorId: 1 }]]);
});

test('unregistered, foreign and disabled sessions cannot initiate diagnostic calls using current or stored meter traffic', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  for (const source of ['new', 'other-identity', 'different-protocol', 'unconfirmed-boot', 'read-error', 'disabled']) {
    const runtime = new Runtime({});
    runtime.config.activeRefresh = source !== 'disabled';
    if (source !== 'new') {
      runtime.states.set('cp.info.identity', { val: source === 'other-identity' ? 'other' : station, ack: true });
      runtime.states.set('cp.info.protocol', { val: source === 'different-protocol' ? 'ocpp2.0.1' : 'ocpp1.6', ack: true });
      runtime.states.set('cp.health.lastBoot', { val: new Date().toISOString(), ack: source !== 'unconfirmed-boot' });
      runtime.states.set('cp.health.refreshSuppressedUntil', { val: '', ack: true });
    }
    if (source === 'read-error') {
      const readState = runtime.getStateAsync.bind(runtime);
      runtime.getStateAsync = async id => {
        if (id === 'cp.health.refreshSuppressedUntil') throw new Error('test controller unavailable');
        return readState(id);
      };
    }
    const session = connect(runtime);
    if (source === 'disabled') runtime._noteBoot(station, 300);
    await drain();
    await meter(runtime);
    t.mock.timers.tick(61_000);
    await tick(runtime);
    assert.equal(session.calls.filter(([method]) => method === 'TriggerMessage').length, 0, source);
    assert.equal(read(runtime, 'health.refreshStatus'), source === 'disabled' ? 'disabled' : 'awaiting-boot', source);
  }
});

test('an addressed 1.6 meter rejection waits for its retry deadline before trying the form without connectorId', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  const requests = [];
  session.client.call = async (method, payload) => {
    assert.equal(method, 'TriggerMessage');
    requests.push(payload);
    return { status: Object.hasOwn(payload, 'connectorId') ? 'Rejected' : 'Accepted' };
  };
  const query = async ms => {
    t.mock.timers.tick(ms);
    await runtime._requestFreshData(station, session.entry);
  };
  await query(61_000);
  await query(120_000);
  assert.deepEqual(requests, [{ requestedMessage: 'MeterValues', connectorId: 1 }]);
  await query(480_000);
  assert.deepEqual(requests[1], { requestedMessage: 'MeterValues' });
  assert.notEqual(read(runtime, 'health.powerFresh'), true);
  const measuredAt = Date.now();
  await runtime._publishScopedMeter(station, 1, 1, { powerW: { val: 10547.58, category: 'realtime' } }, measuredAt, measuredAt);
  await query(61_000);
  assert.deepEqual(requests[2], { requestedMessage: 'MeterValues' });
  assert.equal(read(runtime, 'measurements.powerW'), 10547.58);
});

test('1.6 retries the station-wide meter form after a connector payload CALLERROR; transport timeouts keep their scope', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  for (const [failure, expected] of [
    [new RPCPropertyConstraintViolationError('connectorId'), { requestedMessage: 'MeterValues' }],
    [new TimeoutError('request timed out'), { requestedMessage: 'MeterValues', connectorId: 1 }],
  ]) {
    const runtime = new Runtime({});
    const session = connect(runtime);
    runtime._noteBoot(station, 300);
    const requests = [];
    session.client.call = async (method, payload) => {
      assert.equal(method, 'TriggerMessage');
      requests.push(payload);
      if (requests.length === 1) throw failure;
      return { status: 'Accepted' };
    };
    t.mock.timers.tick(61_000);
    await runtime._requestFreshData(station, session.entry);
    t.mock.timers.tick(300_000);
    await runtime._requestFreshData(station, session.entry);
    assert.deepEqual(requests, [{ requestedMessage: 'MeterValues', connectorId: 1 }]);
    t.mock.timers.tick(300_000);
    await runtime._requestFreshData(station, session.entry);
    assert.deepEqual(requests.slice(1), [expected]);
    assert.notEqual(read(runtime, 'health.powerFresh'), true);
  }
});

test('a station-wide query replaces all connector requests for that cycle and respects rejection backoff', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  runtime.config.refreshStatusNotification = false;
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  session.entry.connectors.add('1:1');
  session.entry.connectors.add('1:2');
  const query = async () => {
    t.mock.timers.tick(61_000);
    await runtime._requestFreshData(station, session.entry);
  };
  await query();
  assert.deepEqual(session.calls.map(([, p]) => p.connectorId), [1, 2]);
  const queries = [];
  session.client.call = async (_method, payload) => {
    queries.push(payload);
    return { status: Object.hasOwn(payload, 'connectorId') ? 'Accepted' : 'Rejected' };
  };
  await query();
  assert.deepEqual(queries, [{ requestedMessage: 'MeterValues' }]);
  await query();
  assert.deepEqual(queries.slice(1).map(p => p.connectorId), [1, 2]);
  t.mock.timers.tick(600_000);
  await query();
  assert.deepEqual(queries.slice(3), [{ requestedMessage: 'MeterValues' }]);
});

test('a reconnecting OCPP 1.6 station with voltage-only connector replies supplies real power on a subsequent station-wide query', async t => {
  const runtime = new Runtime({});
  const availablePort = net.createServer();
  await new Promise(resolve => availablePort.listen(0, '127.0.0.1', resolve));
  runtime.config.port = availablePort.address().port;
  await new Promise(resolve => availablePort.close(resolve));
  const clients = [];
  t.after(async () => {
    for (const client of clients) await client.close({ force: true });
    await runtime.onUnload(() => {});
  });
  const open = async () => {
    const client = new RPCClient({
      endpoint: `ws://127.0.0.1:${runtime.config.port}`, identity: station, protocols: ['ocpp1.6'], reconnect: false,
    });
    clients.push(client);
    await client.connect();
    return client;
  };
  const until = async predicate => {
    const limit = performance.now() + 3000;
    while (!predicate() && performance.now() < limit) await drain();
    assert.ok(predicate(), 'expected station state within the local loopback deadline');
  };
  await runtime.onReady();
  const original = await open();
  const boot = await original.call('BootNotification', { chargePointModel: 'Meter', chargePointVendor: 'Test' });
  assert.equal(boot.status, 'Accepted');
  await original.close({ force: true });
  await until(() => read(runtime, 'health.refreshStatus') === 'offline');
  const replacement = await open();
  const calls = [];
  replacement.handle('TriggerMessage', ({ params }) => { calls.push(params); return { status: 'Accepted' }; });
  await replacement.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: new Date().toISOString(),
    sampledValue: [{ measurand: 'Voltage', phase: 'L1', value: '232', unit: 'V' }] }] });
  await until(() => read(runtime, 'measurements.voltageVL1') === 232);
  // Advance only the scheduling deadline, leaving both OCPP sessions and the IO path real.
  runtime.runtimeIndex.get(station).nextRefreshAt = Date.now() - 1;
  await tick(runtime);
  await until(() => read(runtime, 'health.refreshStatus') === 'requested');
  assert.deepEqual(calls, [{ requestedMessage: 'MeterValues', connectorId: 1 }]);
  assert.equal(read(runtime, 'health.meterFresh'), true);
  assert.equal(read(runtime, 'health.powerFresh'), false);

  // The station accepted the connector request but only returned a voltage.
  await replacement.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: new Date().toISOString(),
    sampledValue: [{ measurand: 'Voltage', phase: 'L1', value: '233', unit: 'V' }] }] });
  await until(() => read(runtime, 'measurements.voltageVL1') === 233);
  const entry = runtime.runtimeIndex.get(station);
  entry.nextRefreshAt = 0;
  entry.lastOutboundAt = 0;
  await tick(runtime);
  await until(() => calls.length === 2);
  assert.deepEqual(calls[1], { requestedMessage: 'MeterValues' });
  assert.equal(read(runtime, 'health.powerFresh'), false);
  await replacement.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: new Date().toISOString(),
    sampledValue: [{ measurand: 'Power.Active.Import', value: '10547.58', unit: 'W' }] }] });
  await until(() => read(runtime, 'health.powerFresh') && read(runtime, 'measurements.powerW') === 10547.58);
  await until(() => !entry.refreshInFlight);
  entry.nextRefreshAt = 0;
  entry.lastOutboundAt = 0;
  await tick(runtime);
  await until(() => !entry.refreshInFlight);
  assert.equal(calls.length, 2);
});
