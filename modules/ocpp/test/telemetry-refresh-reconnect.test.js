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
function connect(runtime, responder = () => ({ status: 'Accepted' }), protocol = 'ocpp1.6') {
  const calls = [];
  const client = { close() {}, async call(method, payload) { calls.push([method, payload]); return responder(method); } };
  runtime._indexClient(station, protocol, client, station);
  return { entry: runtime.runtimeIndex.get(station), calls, client };
}
const read = (runtime, field) => runtime.states.get(station + '.' + field)?.val;
async function tick(runtime) { await runtime._watchdogCycle(); await drain(); }
async function meter(runtime) {
  runtime._noteMessage(station, 'MeterValues');
  await runtime._publishScopedMeter(station, 1, 1, { voltageVL1: { val: 232, category: 'realtime' } }, Date.now(), Date.now());
}

test('1.6 reconnect ignores only genuine previous meter timestamps and never replays their watts', async () => {
  const now = Date.now();
  const id = 'cp.measurements.reportedInletPowerW_c1';
  const power = 'cp.measurements.powerW';
  for (const prior of [{ ack: false }, { q: 32 }, { ts: now + 600000 }, { val: null }, { val: -1 }, {}]) {
    const runtime = new Runtime({});
    connect(runtime);
    runtime.states.set(id, { val: 1234, ts: now - 1000, ack: true, q: 0, ...prior });
    const send = async (watts, time) => {
      await runtime._publishScopedMeter(station, 1, 1, {
        inletPowerW: { val: watts, location: 'Inlet', category: 'realtime', deviceTime: time },
      }, now, time);
      await runtime._publishReportedInletPower(station, 1, watts, time);
    };
    await send(2804, now - 2000);
    if (!Object.keys(prior).length) {
      assert.equal(runtime.states.get(id).val, 1234);
      assert.equal(runtime.states.has(power), false);
    } else {
      assert.equal(runtime.states.get(id).val, 2804);
      assert.equal(runtime.states.get(power).val, 2804);
    }
    await send(4137, now);
    assert.equal(runtime.states.get(power).ts, now);
    assert.equal(runtime.states.get(id).ts, now);
    assert.equal(runtime.states.get(power).val, 4137);
  }
});

test('a late inlet observation cannot overwrite the replacement session while idle confirmation is cleared', async t => {
  const runtime = new Runtime({});
  const { entry } = connect(runtime);
  entry.availableIdlePublished = Date.now() - 15000;
  const meterId = station + '.measurements.reportedInletPowerW_c1';
  const ts = Date.now();
  t.mock.method(runtime, '_publishAvailableIdle', async () => {
    connect(runtime);
    await runtime._publishReportedInletPower(station, 1, 4200, ts);
  });
  await runtime._publishReportedInletPower(station, 1, 2804, ts - 5000);
  assert.equal(runtime.states.get(meterId).val, 4200);
  assert.equal(runtime.states.get(meterId).ts, ts);
});

test('a delayed transaction publication cannot start a transaction on a replacement socket', async t => {
  const { OcppRpcServer } = require('../ocpp/server');
  t.mock.method(OcppRpcServer.prototype, 'listen', async () => {});
  t.mock.method(OcppRpcServer.prototype, 'close', async () => {});
  const runtime = new Runtime({});
  t.after(() => runtime.onUnload(() => {}));
  await runtime.onReady();
  connect(runtime);
  const write = runtime.setStateAsync.bind(runtime);
  t.mock.method(runtime, 'setStateAsync', async (id, value) => {
    await write(id, value);
    if (id === station + '.transactions.lastType') connect(runtime);
  });
  await runtime.server.ctx.states.pushTransactionEvent(station, {
    type: 'Start', txId: 'old', evseId: 1, connectorId: 1, meterStart: 1000, ts: new Date().toISOString(),
  });
  const current = runtime.runtimeIndex.get(station);
  assert.equal(current.transactionActive, false);
  assert.equal(current.transactionMeterStarts?.has('old') ?? false, false);
  assert.notEqual(read(runtime, 'transactions.lastId'), 'old');
});

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(`${protocol} requests missing active power on charge start, while real readings and pauses cancel the request`, async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const runtime = new Runtime({});
    const session = connect(runtime, undefined, protocol);
    runtime.config.maxConnectorsPerRefresh = 1;
    runtime._noteBoot(station, 300);
    await runtime._noteStatus(station, 1, 1, 'Available', new Date().toISOString());
    const charging = () => runtime._noteTransaction(station, {
      type: 'Update', txId: 'live', evseId: 1, connectorId: 2, ts: new Date().toISOString(), chargingState: 'Charging',
    });
    const pause = () => runtime._noteTransaction(station, {
      type: 'Update', txId: 'live', evseId: 1, connectorId: 2, ts: new Date().toISOString(), chargingState: 'SuspendedEV',
    });
    await charging();
    await pause();
    await tick(runtime);
    assert.deepEqual(session.calls, []);
    t.mock.timers.tick(1000);
    await charging();
    await runtime._publishScopedMeter(station, 1, 2, { powerW: { val: 4140, category: 'realtime' } }, Date.now(), Date.now());
    await tick(runtime);
    assert.deepEqual(session.calls, []);
    await pause();
    t.mock.timers.tick(1000);
    await charging();
    session.entry.smartChargingPending = 1;
    await tick(runtime);
    assert.deepEqual(session.calls, []);
    session.entry.smartChargingPending = 0;
    t.mock.timers.tick(5000);
    await tick(runtime);
    const target = protocol === 'ocpp1.6' ? { connectorId: 2 } : { evse: { id: 1, connectorId: 2 } };
    assert.deepEqual(session.calls, [['TriggerMessage', { requestedMessage: 'MeterValues', ...target }]]);
    assert.equal(read(runtime, 'health.dataFresh'), false);
    await charging();
    t.mock.timers.tick(5000);
    await tick(runtime);
    if (protocol === 'ocpp1.6') {
      assert.deepEqual(session.calls[1], ['TriggerMessage', { requestedMessage: 'MeterValues' }]);
      t.mock.timers.tick(5000);
      await tick(runtime);
      assert.equal(session.calls.length, 2, 'two unproductive requests fall back to the normal schedule');
      session.entry.nextRefreshAt = Date.now();
      await runtime._callClient(station, 'SetChargingProfile', { connectorId: 2 });
      await tick(runtime);
      assert.equal(session.calls.length, 4, 'the scheduled retry survives regular profile traffic');
      assert.equal(session.calls[3][1].requestedMessage, 'MeterValues');
      assert.ok(session.entry.nextRefreshAt > Date.now());
    } else assert.equal(session.calls.length, 1);
  });
}

test('completed five-second profile updates cannot starve 1.6 power requests', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  await session.entry.refreshHistory;
  for (let cycle = 0; cycle < 3; cycle++) {
    await runtime._publishScopedMeter(station, 1, 1, {
      inletPowerW: { val: 4137, category: 'realtime', location: 'Inlet', deviceTime: Date.now() },
    }, Date.now(), Date.now());
    t.mock.timers.tick(100);
    await runtime._callClient(station, 'SetChargingProfile', { connectorId: 1 });
    t.mock.timers.tick(3900);
    if (cycle === 1) session.entry.nextRefreshAt = Date.now();
    if (cycle === 0) runtime._pollChargingMeters();
    else await tick(runtime);
    await drain();
    const requests = session.calls.filter(([, payload]) => payload.requestedMessage === 'MeterValues');
    assert.equal(requests.length, cycle + 1);
    t.mock.timers.tick(1000);
  }
});

test('charging 1.6 requests overdue active power within five seconds without renewing the sample or polling status', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  runtime.config.refreshStatusNotification = true;
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  const power = () => runtime._publishScopedMeter(station, 1, 1, {
    inletPowerW: { val: 10547.58, category: 'realtime', location: 'Inlet', deviceTime: Date.now() },
  }, Date.now(), Date.now());
  const first = Date.now();
  await power();
  const regular = session.entry.nextRefreshAt;
  t.mock.timers.tick(3999);
  await meter(runtime);
  await tick(runtime);
  assert.deepEqual(session.calls, []);
  t.mock.timers.tick(1);
  await tick(runtime);
  const request = ['TriggerMessage', { requestedMessage: 'MeterValues', connectorId: 1 }];
  assert.deepEqual(session.calls, [request]);
  assert.equal(session.entry.nextRefreshAt, regular);
  assert.equal(runtime.states.get('cp.measurements.powerW').ts, first);
  assert.equal(session.entry.lastPowerAt, first);
  t.mock.timers.tick(500);
  await power();
  t.mock.timers.tick(3500);
  await tick(runtime);
  assert.deepEqual(session.calls, [request]);
  t.mock.timers.tick(500);
  await tick(runtime);
  assert.deepEqual(session.calls, [request, request], 'a genuine response keeps the working connector scope');
  await runtime._noteStatus(station, 1, 1, 'Available', new Date().toISOString());
  t.mock.timers.tick(5000);
  await tick(runtime);
  assert.deepEqual(session.calls, [request, request]);
});

test('slow health checks do not delay the charging meter or add a timer that survives shutdown', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: Date.now() });
  const { OcppRpcServer } = require('../ocpp/server');
  t.mock.method(OcppRpcServer.prototype, 'listen', async () => {});
  t.mock.method(OcppRpcServer.prototype, 'close', async () => {});
  const runtime = new Runtime({});
  runtime.config.healthCheckIntervalSec = 60;
  const health = t.mock.method(runtime, '_watchdogCycle');
  const meters = t.mock.method(runtime, '_pollChargingMeters');
  await runtime.onReady();
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  await runtime._publishScopedMeter(station, 1, 1, { powerW: { val: 4200, category: 'realtime' } }, Date.now(), Date.now());
  t.mock.timers.tick(3999);
  await drain();
  assert.deepEqual(session.calls, []);
  t.mock.timers.tick(1);
  await drain();
  assert.deepEqual(session.calls, [['TriggerMessage', { requestedMessage: 'MeterValues', connectorId: 1 }]]);
  assert.equal(health.mock.callCount(), 1, 'full health publication still runs on the configured schedule');
  await runtime.onUnload(() => {});
  const before = meters.mock.callCount();
  t.mock.timers.tick(120000);
  await drain();
  assert.equal(meters.mock.callCount(), before);
  assert.equal(health.mock.callCount(), 1);
});

test('charging polling respects opt-outs, recovery gates, RPC priority, queue pressure and rejected requests', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const runtime = new Runtime({});
  const session = connect(runtime, () => ({ status: 'Rejected' }));
  runtime._noteBoot(station, 300);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  await session.entry.refreshHistory;
  const { entry } = session;
  const poll = async () => { runtime._pollChargingMeters(); await drain(); };
  for (const [object, key, value] of [
    [runtime.config, 'activeRefresh', false], [runtime.config, 'refreshMeterValues', false],
    [entry, 'refreshHistoryPending', true], [entry, 'refreshSuppressedUntil', Date.now() + 50000],
    [entry, 'smartChargingPending', 1], [entry, 'configurationPending', 1],
    [entry, 'configurationRefreshInFlight', true], [entry, 'deferredDepth', 200],
    [entry, 'refreshInFlight', true], [entry, 'lastMeterTriggerAt', Date.now() - 3999],
    [entry, 'socketConnected', false], [runtime, '_shuttingDown', true],
  ]) {
    const old = object[key];
    object[key] = value;
    await poll();
    assert.deepEqual(session.calls, [], key);
    object[key] = old;
  }
  await poll();
  assert.equal(session.calls.length, 1);
  t.mock.timers.tick(5000);
  await poll();
  await tick(runtime);
  assert.equal(session.calls.length, 1);
  assert.equal(entry.triggerRetryAt.MeterValues, Date.now() + 595000);
});

test('a late power report between scheduling and sending cancels the 1.6 fallback', async t => {
  const runtime = new Runtime({});
  const session = connect(runtime);
  runtime._noteBoot(station, 300);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  await session.entry.refreshHistory;
  const write = runtime.setStateAsync.bind(runtime);
  t.mock.method(runtime, 'setStateAsync', async (id, value) => {
    if (id === 'cp.health.refreshLastAttempt') {
      await runtime._publishScopedMeter(station, 1, 1, { powerW: { val: 4200, category: 'realtime' } }, Date.now(), Date.now());
    }
    return write(id, value);
  });
  await runtime._requestFreshData(station, session.entry);
  assert.deepEqual(session.calls, []);
  assert.equal(read(runtime, 'measurements.powerW'), 4200);
  assert.equal(session.entry.refreshInFlight, false);
});

test('a concurrent watchdog cannot overwrite fresh power or revive the previous idle status', async () => {
  const runtime = new Runtime({});
  const { entry } = connect(runtime);
  runtime.config.activeRefresh = false;
  await runtime._noteStatus(station, 1, 1, 'Available', new Date().toISOString());
  const write = runtime.setStateAsync.bind(runtime);
  let release;
  const paused = new Promise(resolve => { release = resolve; });
  let started;
  const blocked = new Promise(resolve => { started = resolve; });
  runtime.setStateAsync = async (id, value) => {
    if (id === 'cp.health.heartbeatAlive') {
      started();
      await paused;
    }
    return write(id, value);
  };
  const pending = tick(runtime);
  await blocked;
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  await runtime._publishScopedMeter(station, 1, 1, { powerW: { val: 4200, category: 'realtime' } }, Date.now(), Date.now());
  assert.ok(entry.lastPowerAt > 0);
  release();
  await pending;
  assert.equal(read(runtime, 'measurements.powerW'), 4200);
  assert.equal(read(runtime, 'health.powerFresh'), true);
  assert.equal(read(runtime, 'health.safeZeroApplied'), false);
  assert.equal(read(runtime, 'health.staleReason'), '');
});

test('a failed ioBroker measurement write cannot be reclassified as fresh by the watchdog', async () => {
  const runtime = new Runtime({});
  connect(runtime);
  await runtime._noteStatus(station, 1, 1, 'Charging', new Date().toISOString());
  const write = runtime.setStateAsync.bind(runtime);
  runtime.setStateAsync = async (id, value) => {
    if (id === 'cp.measurements.powerW') throw new Error('test write interrupted');
    return write(id, value);
  };
  const measure = () => runtime._publishScopedMeter(station, 1, 1, { powerW: { val: 4200, category: 'realtime' } }, Date.now(), Date.now());
  await assert.rejects(measure(), /test write interrupted/);
  await tick(runtime);
  assert.equal(read(runtime, 'health.dataFresh'), false);
  assert.equal(read(runtime, 'health.powerFresh'), false);
  runtime.setStateAsync = write;
  await measure();
  assert.equal(read(runtime, 'measurements.powerW'), 4200);
  assert.equal(read(runtime, 'health.dataFresh'), true);
});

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

test('a reconnecting OCPP 1.6 station with voltage-only replies recovers on a station-wide query', async t => {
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
  await replacement.call('StatusNotification', { connectorId: 1, status: 'Charging', errorCode: 'NoError' });
  await until(() => read(runtime, 'info.status') === 'Charging');
  await tick(runtime);
  assert.equal(read(runtime, 'health.refreshStatus'), 'awaiting-meter');
  assert.deepEqual(calls, []);
  await replacement.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: new Date().toISOString(),
    sampledValue: [{ measurand: 'Voltage', phase: 'L1', value: '232', unit: 'V' }] }] });
  await until(() => read(runtime, 'measurements.voltageVL1') === 232);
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
