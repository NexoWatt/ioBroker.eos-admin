'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { RPCClient } = require('ocpp-rpc');
const { createHostedModule, validateConfig, preflightLegacyConfig } = require('../index');

async function port() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const value = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return value;
}
async function until(read, check, ms = 7000) {
  const deadline = Date.now() + ms;
  let value;
  while (Date.now() < deadline) {
    value = await read();
    if (check(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  throw new Error(`Condition timed out: ${JSON.stringify(value)}`);
}
function fixture(namespace = 'eos-admin.0.ocpp') {
  const states = new Map(), objects = new Map(), logs = [];
  let authorized = true, epoch = 1;
  const adapter = {
    namespace, instance: 0,
    log: Object.fromEntries(['warn','info','error','debug'].map(level => [level, message => logs.push({ level, message })])),
    async getStateAsync(id) { return states.get(id) || null; },
    async getStatesAsync(pattern) {
      const match = new RegExp('^' + pattern.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
      return Object.fromEntries([...states].filter(([id]) => match.test(id)));
    },
    async getObjectAsync(id) { return objects.get(id) || null; },
    async getObjectViewAsync(_design, _search, options) {
      return { rows: [...objects].filter(([id]) => `${namespace}.${id}` >= options.startkey && `${namespace}.${id}` <= options.endkey).map(([id,value]) => ({ id: `${namespace}.${id}`, value })) };
    },
    async setObjectNotExistsAsync(id, obj) {
      if (!objects.has(id)) {
        objects.set(id, structuredClone(obj));
        if (obj.common?.def !== undefined && !states.has(id)) states.set(id, { val: obj.common.def, ack: true, ts: Date.now(), q: 0 });
      }
    },
    async extendObjectAsync(id, patch) {
      const previous = objects.get(id) || {};
      objects.set(id, { ...previous, ...patch, native: { ...previous.native, ...patch.native }, common: { ...previous.common, ...patch.common } });
    },
    async setStateAsync(id, state) { states.set(id, { ts: Date.now(), q: 0, ...state }); },
    async setStateChangedAsync(id, state) { return this.setStateAsync(id, state); },
    async subscribeStatesAsync() {}, async unsubscribeStatesAsync() {}, async delObjectAsync(id) { objects.delete(id); },
  };
  return { adapter, states, objects, logs, canOperate: () => authorized, getAuthorityGeneration: () => epoch,
    revoke() { authorized = false; epoch++; }, grant() { authorized = true; } };
}
async function startStation(t, protocol = 'ocpp1.6', namespace, { sendBoot = true, connectorDetails = false } = {}) {
  const f = fixture(namespace), listenerPort = await port();
  const module = createHostedModule({ ...f, config: { enabled: true, port: listenerPort, activeRefresh: false, smartChargingMinIntervalMs: 1000, connectorDetails } });
  const client = new RPCClient({ endpoint: `ws://127.0.0.1:${listenerPort}`, identity: 'cp', protocols: [protocol], strictMode: false, reconnect: false });
  const limits = [];
  client.handle('SetChargingProfile', ({ params }) => {
    limits.push(protocol === 'ocpp1.6' ? params.csChargingProfiles.chargingSchedule.chargingSchedulePeriod[0].limit : params.chargingProfile.chargingSchedule[0].chargingSchedulePeriod[0].limit);
    return { status: 'Accepted' };
  });
  t.after(async () => { await client.close({ force: true }).catch(() => {}); await module.stop(); });
  await module.start();
  await client.connect();
  if (sendBoot) {
    const boot = await client.call('BootNotification', protocol === 'ocpp1.6' ? { chargePointVendor: 'Test', chargePointModel: 'Loopback' } : { chargingStation: { vendorName: 'Test', model: 'Loopback' }, reason: 'PowerUp' });
    assert.equal(boot.status, 'Accepted');
  }
  await until(() => f.states.get('cp.info.sessionId'), state => typeof state?.val === 'string' && state.val.length > 16);
  const write = async (id, val) => {
    const state = { val, ack: false, ts: Date.now(), q: 0 };
    f.states.set(id, state);
    await module.onStateChange(`${f.adapter.namespace}.${id}`, state);
  };
  return { ...f, module, client, limits, write, port: listenerPort };
}

test('configured OCPP connector details publish measured outlet watts with their device timestamp', async t => {
  const f = await startStation(t, 'ocpp1.6', undefined, { connectorDetails: true });
  const ts = Date.now() - 1500;
  await f.client.call('MeterValues', { connectorId: 2, meterValue: [{ timestamp: new Date(ts).toISOString(),
    sampledValue: [{ measurand: 'Power.Active.Import', location: 'Outlet', unit: 'W', value: '10547.58' }] }] });
  const id = 'cp.connectors.1_2.powerW';
  const measurement = await until(() => f.states.get(id), state => state?.val === 10547.58);
  assert.equal(measurement.ts, ts);
  assert.equal(f.objects.get(id).common.write, false);
});

test('hosted OCPP 1.6 publishes current-session availability independently of the physical inlet meter', async t => {
  const f = await startStation(t);
  const idleKey = 'cp.health.availableIdleSinceMs';
  const inletKey = 'cp.measurements.reportedInletPowerW_c1';
  const status = (state, at) => f.client.call('StatusNotification', {
    connectorId: 1, errorCode: 'NoError', status: state, timestamp: new Date(at).toISOString(),
  });
  const inlet = (at, watts) => f.client.call('MeterValues', { connectorId: 1, meterValue: [{
    timestamp: new Date(at).toISOString(), sampledValue: [{ measurand: 'Power.Active.Import', location: 'Inlet', unit: 'W', value: String(watts) }],
  }] });
  const before = Date.now();
  await inlet(before, 10547);
  await until(() => f.states.get(inletKey), state => state?.val === 10547);
  const idleAt = Date.now();
  await status('Available', idleAt);
  await until(() => f.states.get(idleKey), state => state?.val === idleAt);
  assert.equal(f.states.get(inletKey).ts, before);
  assert.equal(f.states.get(inletKey).val, 10547);
  assert.equal(f.objects.get(idleKey).common.write, false);
  const newer = Date.now();
  await inlet(newer, 8600);
  await until(() => f.states.get(inletKey), state => state?.val === 8600);
  assert.equal(f.states.get(idleKey).val, 0);
  await status('Available', idleAt);
  await f.client.call('Heartbeat', {});
  assert.equal(f.states.get(idleKey).val, 0);
  await status('Available', Date.now());
  await until(() => f.states.get(idleKey), state => state?.val > newer);
  await f.client.close({ force: true });
  await until(() => f.states.get(idleKey), state => state?.val === 0);
});

test('buffered OCPP 1.6 messages before an undated Available cannot reopen its previous charge', async t => {
  const f = await startStation(t, 'ocpp1.6', undefined, { connectorDetails: true });
  const read = key => f.states.get('cp.' + key)?.val;
  const idleKey = 'health.availableIdleSinceMs';
  await f.client.call('StatusNotification', { connectorId: 1, errorCode: 'NoError', status: 'Available' });
  const idleAt = await until(() => read(idleKey), value => value > 0);
  const old = new Date(idleAt - 3000).toISOString();
  await f.client.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: old, sampledValue: [
    { measurand: 'Power.Active.Import', location: 'Outlet', unit: 'W', value: '10600' },
  ] }] });
  await f.client.call('StatusNotification', { connectorId: 1, timestamp: old, errorCode: 'NoError', status: 'Charging' });
  await f.client.call('FirmwareStatusNotification', { status: 'Downloaded' });
  await until(() => read('info.firmwareStatus'), value => value === 'Downloaded');
  assert.equal(read(idleKey), idleAt);
  assert.equal(read('connectors.1_1.status'), 'Available');
  assert.equal(read('info.status'), 'Available');
  assert.equal(read('measurements.powerW'), 0);
  const current = new Date().toISOString();
  await f.client.call('StatusNotification', { connectorId: 1, timestamp: current, errorCode: 'NoError', status: 'Charging' });
  await until(() => read(idleKey), value => value === 0);
  assert.equal(read('connectors.1_1.status'), 'Charging');
  assert.equal(read('measurements.powerW'), null);
});

for (const protocol of ['ocpp2.0.1', 'ocpp2.1']) {
  test(`hosted ${protocol} station and EVSE status cannot confirm a physical outlet`, async t => {
    const f = await startStation(t, protocol, undefined, { connectorDetails: true });
    const read = key => f.states.get('cp.' + key)?.val;
    const status = (evseId, connectorId, connectorStatus) => f.client.call('StatusNotification', {
      evseId, connectorId, connectorStatus, timestamp: new Date().toISOString(),
    });
    const flush = async marker => {
      await f.client.call('FirmwareStatusNotification', { status: marker });
      await until(() => read('info.firmwareStatus'), value => value === marker);
    };
    const idle = 'health.availableIdleSinceMs';
    await status(0, 0, 'Available');
    await flush('Downloaded');
    assert.equal(read('info.connectorCount'), 0);
    assert.equal(read(idle), 0);
    await status(1, 1, 'Available');
    await until(() => read(idle), value => value > 0);
    await status(2, 0, 'Available');
    await flush('Installing');
    assert.equal(read('info.connectorCount'), 1);
    assert.equal(read(idle), 0, 'the second EVSE has no known physical outlet yet');
    await status(2, 2, 'Occupied');
    await status(0, 0, 'Available');
    await status(2, 0, 'Available');
    await flush('Installed');
    assert.equal(read('info.connectorCount'), 2);
    assert.equal(read('connectors.2_2.status'), 'Occupied');
    assert.equal(read(idle), 0);
    await status(2, 2, 'Available');
    await until(() => read(idle), value => value > 0);
    await status(2, 0, 'Unavailable');
    await until(() => read(idle), value => value === 0);
    assert.equal(read('connectors.2_2.status'), 'Available');
  });
}

test('a live OCPP 1.6 Available frame without a timestamp confirms idle until the vehicle starts a transaction', async t => {
  const f = await startStation(t);
  const key = 'cp.health.availableIdleSinceMs';
  const start = Date.now();
  await f.client.call('StatusNotification', { connectorId: 1, errorCode: 'NoError', status: 'Available' });
  const state = await until(() => f.states.get(key), value => value?.val >= start);
  await f.client.call('Heartbeat', {});
  assert.equal(f.states.get(key).val, state.val);
  await f.client.call('StartTransaction', { connectorId: 1, idTag: 'test', meterStart: 1000, timestamp: new Date().toISOString() });
  await until(() => f.states.get(key), value => value?.val === 0);
});

for (const protocol of ['ocpp2.0.1', 'ocpp2.1']) {
  test(`hosted ${protocol} keeps a new vehicle's power, SoC and transaction details when earlier events arrive late`, async t => {
    const f = await startStation(t, protocol);
    const base = Date.now() - 8000;
    const send = async (tx, type, seqNo, second, power, soc, count = 1) => {
      const timestamp = new Date(base + second * 1000).toISOString();
      await f.client.call('TransactionEvent', {
        eventType: type, seqNo, timestamp, triggerReason: 'MeterValuePeriodic',
        transactionInfo: { transactionId: tx, chargingState: 'Charging' },
        evse: { id: 1, connectorId: 1 }, numberOfPhasesUsed: count,
        meterValue: [{ timestamp, sampledValue: [
          { measurand: 'Power.Active.Import', value: power, unitOfMeasure: { unit: 'W' } },
          { measurand: 'SoC', value: soc, unitOfMeasure: { unit: 'Percent' } },
          { measurand: 'Energy.Active.Import.Register', value: 1000 + second * 100, unitOfMeasure: { unit: 'Wh' } },
        ] }],
      });
    };
    const flush = async status => {
      await f.client.call('FirmwareStatusNotification', { status });
      await until(() => f.states.get('cp.info.firmwareStatus')?.val, v => v === status);
    };
    const read = key => f.states.get('cp.' + key)?.val;
    await send('first', 'Started', 0, 1, 9000, 90, 3);
    await send('first', 'Ended', 2, 2, 0, 95, 3);
    await send('next', 'Started', 0, 2, 3600, 20);
    // Stations with second-resolution timestamps can report the two sessions in the same second.
    await send('first', 'Updated', 1, 2, 11000, 96, 3);
    await flush('Downloaded');
    assert.equal(read('measurements.powerW'), 3600);
    assert.equal(read('vehicle.socPercent'), 20);
    assert.equal(read('transactions.lastId'), 'next');
    assert.equal(read('transactions.numberPhases'), 1);
    await send('next', 'Updated', 3, 5, 4100, 22);
    await send('next', 'Updated', 2, 6, 8000, 80, 3);
    await send('next', 'Ended', 1, 4, 0, 99, 3);
    await send('first', 'Started', 0, 1, 9000, 90, 3);
    await send('first', 'Ended', 2, 2, 0, 100, 3);
    await flush('Installed');
    assert.equal(read('measurements.powerW'), 4100);
    assert.equal(read('vehicle.socPercent'), 22);
    assert.equal(read('transactions.seqNo'), 3);
    assert.equal(read('transactions.numberPhases'), 1);
    assert.equal(read('transactions.transactionActive'), true);
    await send('next', 'Ended', 4, 8, 0, 23);
    await flush('Idle');
    assert.equal(read('transactions.transactionActive'), false);
    assert.equal(read('measurements.powerW'), 0);
    assert.equal(read('transactions.lastTransactionConsumption'), 600);
  });
}

test('hosted OCPP 1.6 keeps measuring the active vehicle when a buffered older transaction starts and stops', async t => {
  const f = await startStation(t, 'ocpp1.6', undefined, { connectorDetails: true });
  const now = Date.now();
  const stamp = ageMs => new Date(now - ageMs).toISOString();
  const start = async (idTag, meterStart, ageMs) => (await f.client.call('StartTransaction',
    { connectorId: 1, idTag, meterStart, timestamp: stamp(ageMs) })).transactionId;
  const meter = (transactionId, watts, ageMs) => f.client.call('MeterValues', { connectorId: 1, transactionId,
    meterValue: [{ timestamp: stamp(ageMs), sampledValue: [{ measurand: 'Power.Active.Import', value: String(watts), unit: 'W' }] }] });
  const read = key => f.states.get('cp.' + key)?.val;
  const flush = async status => {
    await f.client.call('FirmwareStatusNotification', { status });
    await until(() => read('info.firmwareStatus'), value => value === status);
  };
  const active = await start('active', 10000, 30000);
  await meter(active, 10547.58, 3000);
  await flush('Downloading');
  assert.equal(read('measurements.powerW'), 10547.58);

  const buffered = await start('buffered', 3000, 3600000);
  await meter(buffered, 22000, 2000);
  await flush('Downloaded');
  assert.equal(read('transactions.lastId'), String(active));
  assert.equal(read('connectors.1_1.energyWh'), 10000);
  assert.equal(read('measurements.powerW'), 10547.58);
  await f.client.call('StopTransaction', { transactionId: buffered, meterStop: 3800, timestamp: stamp(600000) });
  await meter(active, 10325.5, 0);
  await flush('Installed');
  assert.equal(read('transactions.lastTransactionConsumption'), 800);
  assert.equal(read('transactions.transactionActive'), true);
  assert.equal(read('measurements.powerW'), 10325.5);
  assert.equal(f.states.get('cp.measurements.powerW').ts, now);
  assert.equal(read('health.powerFresh'), true);
  assert.deepEqual(f.limits, []);
});

test('hosted OCPP 1.6 ignores transaction-bound readings from a different vehicle while retaining connector-only meters', async t => {
  const f = await startStation(t);
  const time = new Date().toISOString();
  const start = async idTag => (await f.client.call('StartTransaction',
    { connectorId: 1, idTag, meterStart: 1000, timestamp: time })).transactionId;
  const message = (watts, soc) => [{ timestamp: time, sampledValue: [
    { measurand: 'Power.Active.Import', value: String(watts), unit: 'W' },
    { measurand: 'SoC', value: String(soc), unit: 'Percent' },
  ] }];
  const read = key => f.states.get('cp.' + key)?.val;
  const old = await start('first');
  const current = await start('second');
  await f.client.call('MeterValues', { connectorId: 1, transactionId: current, meterValue: message(3600, 20) });
  await f.client.call('MeterValues', { connectorId: 1, transactionId: old, meterValue: message(11000, 95) });
  await f.client.call('StopTransaction', {
    transactionId: old, meterStop: 1800, timestamp: time, transactionData: message(0, 99),
  });
  await f.client.call('FirmwareStatusNotification', { status: 'Downloaded' });
  await until(() => read('info.firmwareStatus'), v => v === 'Downloaded');
  assert.equal(read('measurements.powerW'), 3600);
  assert.equal(read('vehicle.socPercent'), 20);
  assert.equal(read('transactions.lastId'), String(current));
  assert.equal(read('transactions.transactionActive'), true);
  assert.equal(read('transactions.lastTransactionConsumption'), 800);
  await f.client.call('MeterValues', { connectorId: 1, meterValue: message(0, 21) });
  await until(() => read('vehicle.socPercent'), v => v === 21);
  assert.equal(read('measurements.powerW'), 0);
});

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(`hosted ${protocol} withdraws idle zero while charging until actual power is measured`, async t => {
    const f = await startStation(t, protocol);
    const read = key => f.states.get('cp.' + key)?.val;
    const waitFor = (key, value) => until(() => read(key), current => current === value);
    const v16 = protocol === 'ocpp1.6';
    const timestamp = () => new Date().toISOString();
    await f.client.call('StatusNotification', v16
      ? { connectorId: 1, status: 'Available', errorCode: 'NoError' }
      : { evseId: 1, connectorId: 1, connectorStatus: 'Available', timestamp: timestamp() });
    await waitFor('health.safeZeroApplied', true);
    assert.equal(read('measurements.powerW'), 0);

    if (v16) {
      await f.client.call('StatusNotification', { connectorId: 1, status: 'Charging', errorCode: 'NoError' });
    } else {
      await f.client.call('TransactionEvent', { eventType: 'Started', seqNo: 0, timestamp: timestamp(),
        triggerReason: 'ChargingStateChanged', transactionInfo: { transactionId: 'meter-test', chargingState: 'Charging' },
        evse: { id: 1, connectorId: 1 } });
    }
    const send = (measurand, value, unit, phase, location) => f.client.call('MeterValues', {
      ...(v16 ? { connectorId: 1 } : { evseId: 1 }),
      meterValue: [{ timestamp: timestamp(), sampledValue: [{
        measurand, ...(phase ? { phase } : {}), ...(location ? { location } : {}),
        ...(v16 ? { value: String(value), unit } : { value, unitOfMeasure: { unit } }),
      }] }],
    });
    await send('Voltage', 235.45, 'V', 'L1');
    await waitFor('measurements.voltageVL1', 235.45);
    await waitFor('health.safeZeroApplied', false);
    assert.equal(read('measurements.powerW'), null);
    assert.equal(read('measurements.powerExportW'), null);
    assert.equal(read('health.powerFresh'), false);
    await send('Power.Active.Import', 11, 'kW', undefined, 'Body');
    await waitFor('health.powerFresh', true);
    assert.equal(read('measurements.powerW'), 11000);
    await send('Power.Active.Import', 0, 'W');
    await waitFor('measurements.powerW', 0);
    assert.equal(read('health.powerFresh'), true);
    assert.equal(read('health.safeZeroApplied'), false);
    assert.deepEqual(f.limits, []);
  });
}

test('a resumed charging session with a persistent idle zero needs its own power sample', async t => {
  const f = await startStation(t, 'ocpp2.0.1');
  f.states.set('cp.measurements.powerW', { val: 0, ack: true, ts: Date.now() - 300000 });
  const timestamp = new Date().toISOString();
  await f.client.call('TransactionEvent', { eventType: 'Updated', seqNo: 4, timestamp,
    triggerReason: 'MeterValuePeriodic', transactionInfo: { transactionId: 'resumed', chargingState: 'Charging' },
    evse: { id: 1, connectorId: 1 }, meterValue: [{ timestamp, sampledValue: [
      { measurand: 'Temperature', value: 20, unitOfMeasure: { unit: 'Celsius' } },
    ] }] });
  await until(() => f.states.get('cp.measurements.temperatureC'), s => s?.val === 20);
  assert.equal(f.states.get('cp.measurements.powerW')?.val, null);
  assert.equal(f.states.get('cp.health.powerFresh')?.val, false);
});

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(`hosted ${protocol} keeps a newer power reading when an earlier Available status arrives late`, async t => {
    const f = await startStation(t, protocol);
    const v16 = protocol === 'ocpp1.6';
    const baseTime = Date.now() - 15000;
    const stamp = seconds => new Date(baseTime + seconds * 1000).toISOString();
    const status = (value, at) => f.client.call('StatusNotification', { connectorId: 1, timestamp: stamp(at),
      ...(v16 ? { status: value, errorCode: 'NoError' } : { evseId: 1, connectorStatus: value }) });
    await status(v16 ? 'Charging' : 'Occupied', 2);
    await f.client.call('MeterValues', { ...(v16 ? { connectorId: 1 } : { evseId: 1 }),
      meterValue: [{ timestamp: stamp(6), sampledValue: [{ measurand: 'Power.Active.Import',
        ...(v16 ? { value: '11', unit: 'kW' } : { value: 11, unitOfMeasure: { unit: 'kW' } }) }] }] });
    await until(() => f.states.get('cp.health.powerFresh')?.val, Boolean);
    await status('Available', 4);
    await f.client.call('FirmwareStatusNotification', { status: 'Downloaded' });
    await until(() => f.states.get('cp.info.firmwareStatus')?.val, s => s === 'Downloaded');
    assert.equal(f.states.get('cp.measurements.powerW').val, 11000);
    assert.equal(f.states.get('cp.health.safeZeroApplied').val, false);
    assert.equal(f.states.get('cp.info.status').val, v16 ? 'Charging' : 'Occupied');
    await status('Available', 7);
    await until(() => f.states.get('cp.health.safeZeroApplied')?.val, Boolean);
    assert.equal(f.states.get('cp.measurements.powerW').val, 0);
  });
}

test('hosted OCPP 1.6 retains connector 1 output power when another connector is idle and the same call contains newer body power', async t => {
  const f = await startStation(t, 'ocpp1.6', 'ocpp21.2');
  const at = Date.now() - 15000;
  await f.client.call('StatusNotification', { connectorId: 2, timestamp: new Date(at).toISOString(),
    status: 'Available', errorCode: 'NoError' });
  await until(() => f.states.get('cp.info.connectorCount'), state => state?.val === 1);
  const frame = (ms, watts, location) => ({ timestamp: new Date(at + ms).toISOString(),
    sampledValue: [{ measurand: 'Power.Active.Import', location, unit: 'W', value: String(watts) }] });
  await f.client.call('MeterValues', { connectorId: 1, meterValue: [frame(1000, 11000, 'Outlet'), frame(2000, 13000, 'Body')] });
  await until(() => f.states.get('cp.info.connectorCount'), state => state?.val === 2);
  const power = await until(() => f.states.get('cp.measurements.powerW'), state => state?.val === 11000);
  assert.equal(power.ts, at + 1000);
  await until(() => f.states.get('cp.health.powerFresh'), state => state?.val === true);
  assert.deepEqual(f.limits, []);
});

test('hosted OCPP 1.6 binds input power only to a single connector and invalidates it on discovery of a second', async t => {
  const f = await startStation(t, 'ocpp1.6', 'ocpp21.2');
  const baseTime = Date.now() - 15000;
  const timestamp = offset => new Date(baseTime + offset).toISOString();
  await f.client.call('StatusNotification', { connectorId: 1, timestamp: timestamp(0), status: 'Charging', errorCode: 'NoError' });
  const sample = (value, extra = {}) => ({ measurand: 'Power.Active.Import', location: 'Inlet', unit: 'W', value, ...extra });
  const send = (connectorId, offset, sampledValue) => f.client.call('MeterValues', { connectorId,
    meterValue: [{ timestamp: timestamp(offset), sampledValue }] });
  const inletId = 'cp.measurements.reportedInletPowerW_c1';
  await send(1, 2000, [sample('11', { unit: 'kW' }), { measurand: 'Energy.Active.Import.Interval', value: '12070', unit: 'Wh' },
    { measurand: 'Voltage', phase: 'L1', value: '235.45', unit: 'V' }]);
  const first = await until(() => f.states.get(inletId), state => state?.val === 11000);
  assert.equal(first.ts, baseTime + 2000);
  assert.equal(first.q, 0);
  assert.deepEqual(f.module.getStatus().stations[0].lastInletReading, { connector: 1, watts: 11000, deviceTime: baseTime + 2000 });
  assert.equal(first.ack, true);
  assert.equal(f.objects.get(inletId).common.write, false);
  assert.equal(f.objects.get(inletId).common.unit, 'W');
  await until(() => f.states.get('cp.measurements.energyIntervalWh'), state => state?.val === 12070);
  assert.equal(f.states.get('cp.measurements.voltageVL1').val, 235.45);
  assert.equal(f.states.get('cp.measurements.powerW').val, 11000);
  assert.equal(f.states.get('cp.measurements.powerW').ts, first.ts);
  assert.equal(f.states.get('cp.health.powerSource').val, 'single-inlet');
  assert.equal(f.states.get('cp.health.powerFresh').val, true);
  assert.equal(f.states.get('cp.health.dataFresh').val, true);

  await send(1, 1000, [sample('4000')]);
  await send(1, 3000, [sample('18', { phase: 'L1' }), sample('9900', { format: 'SignedData' }), sample('123', { unit: 'Wh' })]);
  await send(2, 4000, [sample('8000')]);
  await until(() => f.states.get('cp.measurements.reportedInletPowerW_c2'), state => state?.val === 8000);
  assert.equal(f.states.get(inletId).ts, baseTime + 2000);
  assert.equal(f.states.get(inletId).val, 11000);
  await send(1, 5000, [sample('0')]);
  const zero = await until(() => f.states.get(inletId), state => state?.val === 0);
  assert.equal(zero.ts, baseTime + 5000);
  assert.equal(f.states.get('cp.info.connectorCount').val, 2);
  assert.equal(f.states.get('cp.measurements.powerW').val, null);
  assert.equal(f.states.get('cp.health.powerFresh').val, false);
  assert.equal(f.states.get('cp.health.dataFresh').val, false);
  const lastOutletUpdate = f.states.get('cp.measurements.lastUpdate');
  assert.equal(lastOutletUpdate.val, timestamp(2000));

  await f.client.close({ force: true });
  const resumed = new RPCClient({ endpoint: `ws://127.0.0.1:${f.port}`, identity: 'cp', protocols: ['ocpp1.6'], reconnect: false });
  t.after(() => resumed.close({ force: true }));
  await resumed.connect();
  await resumed.call('BootNotification', { chargePointVendor: 'Test', chargePointModel: 'Loopback' });
  await resumed.call('MeterValues', { connectorId: 1, meterValue: [{ timestamp: timestamp(3500), sampledValue: [sample('1400')] }] });
  await resumed.call('FirmwareStatusNotification', { status: 'Downloaded' });
  await until(() => f.states.get('cp.info.firmwareStatus'), state => state?.val === 'Downloaded');
  assert.equal(f.states.get(inletId).val, 0);
  assert.equal(f.states.get(inletId).ts, baseTime + 5000);
  assert.deepEqual(f.limits, []);
});

test('hosted OCPP 1.6 advances unchanged inlet watts on each five-second meter sample only', async t => {
  const f = await startStation(t, 'ocpp1.6');
  const settings = new Map([
    ['MeterValueSampleInterval', '60'],
    ['MeterValuesSampledData', 'Energy.Active.Import.Register,Power.Active.Import'],
  ]);
  const changes = [];
  f.client.handle('GetConfiguration', ({ params }) => ({
    configurationKey: params.key.map(key => ({ key, readonly: false, value: settings.get(key) })),
  }));
  f.client.handle('ChangeConfiguration', ({ params }) => {
    changes.push(params);
    settings.set(params.key, params.value);
    return { status: 'Accepted' };
  });
  await f.write('cp.configuration.configureFiveSecondMetering', true);
  await until(() => f.states.get('cp.configuration.status'), state => state?.val === 'metering-verified');
  assert.deepEqual(changes, [{ key: 'MeterValueSampleInterval', value: '5' }]);
  const id = 'cp.measurements.reportedInletPowerW_c1';
  assert.equal(f.states.has(id), false);
  const base = Date.now() - 15000;
  const inlet = value => ({ measurand: 'Power.Active.Import', location: 'Inlet', unit: 'W', value });
  const send = (offset, sample) => f.client.call('MeterValues', { connectorId: 1, meterValue: [{
    timestamp: new Date(base + offset).toISOString(), sampledValue: [sample],
  }] });
  for (const offset of [0, 5000, 10000]) {
    await send(offset, inlet('10547.58'));
    const state = await until(() => f.states.get(id), value => value?.ts === base + offset);
    assert.equal(state.val, 10547.58);
    const canonical = f.states.get('cp.measurements.powerW');
    assert.equal(canonical.val, state.val);
    assert.equal(canonical.ts, state.ts);
    assert.equal(canonical.ack, true);
    assert.equal(f.states.get('cp.health.powerFresh').val, true);
    assert.equal(state.q, 0);
    assert.equal(state.ack, true);
  }
  const latest = f.states.get(id);
  const latestPower = f.states.get('cp.measurements.powerW');
  await send(10000, inlet('0'));
  await send(5000, inlet('700'));
  await send(15000, { measurand: 'Voltage', phase: 'L1', unit: 'V', value: '232.28' });
  await until(() => f.states.get('cp.measurements.voltageVL1'), state => state?.val === 232.28);
  assert.deepEqual(f.states.get(id), latest);
  assert.deepEqual(f.states.get('cp.measurements.powerW'), latestPower);
});

test('a fresh EOS station accepts measured inlet and outlet power without waiting for another OCPP 1.6 boot', async t => {
  const f = await startStation(t, 'ocpp1.6', 'eos-admin.0.ocpp', { sendBoot: false });
  const base = Date.now() - 15000;
  const inletId = 'cp.measurements.reportedInletPowerW_c1';
  const outletId = 'cp.measurements.powerW';
  const frame = (offset, watts, location) => ({ timestamp: new Date(base + offset).toISOString(),
    sampledValue: [{ measurand: 'Power.Active.Import', location, unit: 'W', value: String(watts) }] });
  const meter = (...frames) => f.client.call('MeterValues', { connectorId: 1, meterValue: frames });
  assert.equal(f.objects.has(inletId), false);
  await meter(frame(1000, 11000, 'Inlet'));
  await until(() => f.states.get(inletId), s => s?.val === 11000);
  assert.equal(f.states.get(outletId).val, 11000);
  assert.equal(f.states.get(outletId).ts, base + 1000);
  assert.equal(f.states.get('cp.health.powerFresh')?.val, true);
  await meter(frame(2000, 7200, 'Outlet'), frame(3000, 13000, 'Inlet'));
  await until(() => f.states.get(inletId), s => s?.val === 13000);
  assert.equal(f.states.get(outletId).val, 7200);
  assert.equal(f.states.get(outletId).ts, base + 2000);
  assert.equal(f.states.get('cp.health.powerFresh').val, true);
  await f.client.call('StatusNotification', { connectorId: 1, timestamp: new Date(base + 4000).toISOString(),
    status: 'Available', errorCode: 'NoError' });
  await until(() => f.states.get('cp.health.safeZeroApplied'), s => s?.val === true);
  assert.equal(f.states.get(outletId).val, 0);
  await meter(frame(-120000, 99, 'Inlet'), frame(120000, 88, 'Inlet'));
  await f.client.call('FirmwareStatusNotification', { status: 'Downloaded' });
  await until(() => f.states.get('cp.info.firmwareStatus'), s => s?.val === 'Downloaded');
  assert.equal(f.states.get(inletId).val, 13000);
  assert.equal(f.states.get(inletId).ts, base + 3000);
  assert.deepEqual(f.limits, []);
});

test('hosted config preserves native defaults and rejects unsafe or unsupported migration settings', async () => {
  assert.equal(validateConfig({}).enabled, false);
  assert.equal(validateConfig({}).maximumPhaseVoltageV, 253);
  assert.equal(validateConfig({ zeroLimitBehavior: 'keepLast' }).zeroLimitBehavior, 'keepLast');
  for (const config of [{ port: 80 }, { port: '9220' }, { enabled: true, enable16: false, enable201: false, enable21: false }, { identityAllowlist: ['bad/name'] }]) assert.throws(() => validateConfig(config), /EOS_OCPP_CONFIG/);
  await assert.rejects(preflightLegacyConfig({ tls: true }, { sourceVersion: '0.4.3' }), /TRANSPORT_REVIEW_REQUIRED/);
  await assert.rejects(preflightLegacyConfig({}, { sourceVersion: '0.1.0' }), /LEGACY_VERSION/);
});
for (const protocol of ['ocpp1.6','ocpp2.0.1','ocpp2.1']) {
  test(`actual hosted ${protocol} station keeps W profile, atomic feedback and separate child-alive contract`, async t => {
    const f = await startStation(t, protocol);
    assert.equal(f.states.get('info.eosHostedRuntime').val, true);
    assert.equal(f.states.get('info.runtimeAlive').val, true);
    assert.equal(f.objects.get('cp').native.controlScope, 'station');
    await f.write('cp.control.chargeLimit', 4200);
    await f.write('cp.control.chargeLimit', 0);
    assert.deepEqual(f.limits, [4200, 0]);
    const status = JSON.parse(f.states.get('cp.control.chargeLimitStatus').val);
    assert.equal(status.valid, true);
    assert.equal(status.appliedW, 0);
    assert.equal(status.sessionId, f.states.get('cp.info.sessionId').val);
    assert.equal(f.module.getStatus().stations.length, 1);
    await f.module.stop();
    assert.equal(f.states.get('info.runtimeAlive').val, false);
    // Let the socket close handler finish, including rejected host calls.
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(f.logs.filter(({ message }) =>
      /EOS_OCPP_DISCONNECT_PUBLICATION_FAILED|invalidate charging limit on disconnect|persist disconnect diagnostics/.test(message)), []);
    assert.deepEqual(f.limits, [4200, 0]);
  });
}
test('hosted OCPP 1.6 keeps a 4200 W profile separate from inlet, station and newer single-outlet measurements', async t => {
  const f = await startStation(t);
  await f.write('cp.control.chargeLimit', 4200);
  const base = Date.now() - 15000;
  const send = (connectorId, location, offset, watts) => f.client.call('MeterValues', {
    connectorId, meterValue: [{ timestamp: new Date(base + offset).toISOString(),
      sampledValue: [{ measurand: 'Power.Active.Import', location, unit: 'W', value: String(watts) }] }],
  });
  const power = () => f.states.get('cp.measurements.powerW');
  const inlet = () => f.states.get('cp.measurements.reportedInletPowerW_c1');
  await send(0, 'Inlet', 0, 2804);
  await until(power, state => state?.val === 2804);
  await send(1, 'Inlet', 5000, 4137);
  await until(inlet, state => state?.val === 4137);
  assert.equal(inlet().ts, base + 5000);
  assert.equal(power().val, 4137);
  assert.equal(power().ts, base + 5000);
  assert.equal(f.states.get('cp.health.powerSource').val, 'single-inlet');
  await send(1, 'Outlet', 10000, 4096);
  await until(power, state => state?.val === 4096);
  assert.equal(power().ts, base + 10000);
  assert.equal(inlet().val, 4137);
  assert.equal(inlet().ts, base + 5000);
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).appliedW, 4200);
  assert.deepEqual(f.limits, [4200]);
});

test('a station disconnect while the OCPP host is active still invalidates the applied profile', async t => {
  const f = await startStation(t);
  await f.write('cp.control.chargeLimit', 4200);
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).valid, true);
  await f.client.close({ force: true });
  await until(() => f.states.get('cp.health.staleReason'), state => state?.val === 'socket-disconnected');
  assert.equal(f.states.get('cp.health.online').val, false);
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).valid, false);
  assert.equal(f.states.get('info.runtimeAlive').val, true);
  assert.deepEqual(f.limits, [4200]);
});
test('the replacement OCPP worker clears the previous session before reconnect and never replays its profile', async t => {
  const f = await startStation(t);
  await f.write('cp.control.chargeLimit', 4200);
  const previousSession = f.states.get('cp.info.sessionId').val;
  await f.module.stop();
  const replacement = createHostedModule({ ...f, config: { enabled: true, port: f.port, activeRefresh: false } });
  t.after(() => replacement.stop());
  await replacement.start();
  assert.equal(f.states.get('cp.health.online').val, false);
  assert.equal(f.states.get('cp.health.staleReason').val, 'adapter-restarted-awaiting-station');
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).valid, false);
  const client = new RPCClient({ endpoint: `ws://127.0.0.1:${f.port}`, identity: 'cp', protocols: ['ocpp1.6'], reconnect: false });
  t.after(() => client.close({ force: true }));
  client.handle('SetChargingProfile', () => { f.limits.push('replayed'); return { status: 'Accepted' }; });
  await client.connect();
  await client.call('BootNotification', { chargePointVendor: 'Test', chargePointModel: 'Loopback' });
  await until(() => f.states.get('cp.info.sessionId'), state => state?.val && state.val !== previousSession);
  await until(() => f.states.get('cp.health.online'), state => state?.val === true);
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).valid, false);
  assert.deepEqual(f.limits, [4200]);
});
for (const [protocol, namespace] of [['ocpp1.6', 'ocpp21.2'], ['ocpp2.0.1', 'eos-admin.0.ocpp']]) {
  test(`hosted ${protocol} keeps measured 11 kW and its device timestamp alongside later energy`, async t => {
    const f = await startStation(t, protocol, namespace);
    const sourceTime = Date.now() - 6000;
    const counterTime = sourceTime + 2500;
    const v16 = protocol === 'ocpp1.6';
    const scope = v16 ? { connectorId: 1 } : { evseId: 1 };
    const counter = at => ({ timestamp: new Date(at).toISOString(), sampledValue: [
      v16 ? { value: '60000', unit: 'Wh' } : { value: 60000, unitOfMeasure: { unit: 'Wh' } },
    ] });
    const power = v16 ? { value: '11', unit: 'kW' } : { value: 11, unitOfMeasure: { unit: 'kW' } };
    await f.client.call('MeterValues', { ...scope, meterValue: [
      counter(counterTime),
      { timestamp: new Date(sourceTime).toISOString(), sampledValue: [{ measurand: 'Power.Active.Import', ...power }] },
    ] });
    const actual = await until(() => f.states.get('cp.measurements.powerW'), state => state?.val === 11000);
    assert.equal(actual.ts, sourceTime);
    await until(() => f.states.get('cp.health.dataFresh'), state => state?.val === true);
    assert.equal(f.states.get('cp.health.lastPowerValue').val, new Date(sourceTime).toISOString());
    assert.equal(f.states.get('cp.measurements.energyWh').ts, counterTime);
    const laterCounter = Date.now();
    await f.client.call('MeterValues', { ...scope, meterValue: [counter(laterCounter)] });
    await until(() => f.states.get('cp.measurements.energyWh'), state => state?.ts === laterCounter);
    assert.equal(f.states.get('cp.measurements.powerW').ts, sourceTime);
    assert.deepEqual(f.limits, []);
  });
}

test('legacy namespace retains native station IDs and needs no separate adapter instance', async t => {
  const f = await startStation(t, 'ocpp1.6', 'ocpp21.2');
  assert.equal(f.module.getStatus().namespace, 'ocpp21.2');
  await f.write('cp.control.chargeLimit', 0);
  assert.equal(f.limits.at(-1), 0);
});
test('hosted EOS lease expires independently and actual station confirms zero without automatic resume', async t => {
  const f = await startStation(t);
  await f.write('cp.control.eosLeaseUntilMs', Date.now() + 1200);
  await f.write('cp.control.chargeLimit', 4200);
  await until(() => f.states.get('cp.control.eosLeaseState'), state => state?.val === 'expired-zero-confirmed');
  assert.deepEqual(f.limits, [4200, 0]);
  assert.equal(JSON.parse(f.states.get('cp.control.chargeLimitStatus').val).valid, false);
  await f.write('cp.control.eosLeaseUntilMs', Date.now() + 15000);
  assert.deepEqual(f.limits, [4200, 0]);
});
test('listener bind failure rejects module startup without crashing or affecting another listener', async t => {
  const f = await startStation(t);
  const secondFixture = fixture('eos-admin.1.ocpp');
  const second = createHostedModule({ ...secondFixture, config: { enabled: true, port: f.port } });
  t.after(() => second.stop());
  await assert.rejects(second.start(), /EOS_OCPP_START_FAILED/);
  assert.equal(f.module.getStatus().started, true);
  assert.equal(typeof (await f.client.call('Heartbeat', {})).currentTime, 'string');
});
test('unavailable authority never starts a socket and revocation closes an existing station', async t => {
  const f = await startStation(t);
  f.revoke();
  await until(() => f.module.getStatus().state, state => state === 'stopped');
  f.grant();
  await assert.rejects(f.write('cp.control.chargeLimit', 4200), /REVOKED/);
  assert.deepEqual(f.limits, []);
});
test('immediate revoke and regrant cannot replay a positive command waiting for a configuration read', async t => {
  const f = await startStation(t);
  const original = f.adapter.getStateAsync;
  let entered = false, release;
  const wait = new Promise(resolve => { release = resolve; });
  f.adapter.getStateAsync = async id => { if (id === 'cp.control.chargeLimitType') { entered = true; await wait; } return original(id); };
  const writing = f.write('cp.control.chargeLimit', 4200);
  const rejected = assert.rejects(writing, /REVOKED|HOST/);
  await until(() => entered, Boolean);
  f.revoke(); f.grant(); release();
  await rejected;
  assert.deepEqual(f.limits, []);
});

test('hosted status never labels an inactive open idle station as fresh', async t => {
  const f = await startStation(t);
  await f.client.call('StatusNotification', { connectorId: 1, status: 'Available', errorCode: 'NoError' });
  await until(() => f.module.getStatus().stations[0]?.dataFresh, Boolean);
  const originalNow = Date.now;
  const later = originalNow() + 751000;
  Date.now = () => later;
  try {
    const station = f.module.getStatus().stations[0];
    assert.equal(station.connected, true);
    assert.equal(station.dataFresh, false);
  } finally { Date.now = originalNow; }
});

test('dashboard health follows proven OCPP sessions, preserves identity privately and clears after a confirmed reconnect', async t => {
  const f = fixture(), listenerPort = await port();
  const hosted = createHostedModule({...f, config:{enabled:true,port:listenerPort,activeRefresh:false}});
  const disabled = createHostedModule({...f, config:{enabled:false}});
  const empty = {state:'ok',offline:[],totalOffline:0,tracked:[],complete:false};
  assert.deepEqual(disabled.getDashboardDeviceHealth(),{...empty,complete:true});
  assert.deepEqual(hosted.getDashboardDeviceHealth(),{...empty,state:'unknown'});
  const identity = 'secret-serial-888264902', clients = [];
  const connect = async () => {
    const client = new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity,protocols:['ocpp1.6'],reconnect:false});
    clients.push(client);
    await client.connect();
    return client;
  };
  t.after(async () => {
    await Promise.all(clients.map(c => c.close({force:true}).catch(()=>{})));
    await hosted.stop();
  });
  await hosted.start();
  assert.deepEqual(hosted.getDashboardDeviceHealth(),empty);
  const measure = () => hosted.getDashboardDeviceHealth();
  const waitState = state => until(measure,result => result.tracked[0]?.state === state);
  const first = await connect();
  const pending = await waitState('unknown');
  assert.equal(pending.state,'unknown');
  assert.equal(pending.totalOffline,0);
  await first.close({force:true});
  await until(measure,result => !result.tracked.length);
  assert.deepEqual(measure(),empty);

  const station = await connect();
  const boot = await station.call('BootNotification',{chargePointVendor:'Test',chargePointModel:'Local station'});
  assert.equal(boot.status,'Accepted');
  await station.call('StatusNotification',{connectorId:1,status:'Available',errorCode:'NoError'});
  const online = await waitState('online');
  const key = require('node:crypto').createHash('sha256').update(identity).digest('hex');
  assert.deepEqual(online,{...empty,tracked:[{key,name:'Ladestation 1',state:'online'}]});
  const systemNow = Date.now;
  try {
    const later = systemNow() + 751000;
    Date.now = () => later;
    assert.equal(measure().state,'fault','the native activity window also covers a silent open socket');
  } finally { Date.now = systemNow; }
  await station.close({force:true});
  const offline = await waitState('offline');
  assert.deepEqual(offline,{state:'fault',complete:false,offline:[{name:'Ladestation 1'}],totalOffline:1,tracked:[{key,name:'Ladestation 1',state:'offline'}]});
  assert.doesNotMatch(JSON.stringify(offline),/secret-serial|888264902|127\.0\.0\.1/);
  const reconnecting = await connect();
  await waitState('unknown');
  await reconnecting.close({force:true});
  await waitState('offline');
  const final = await connect();
  await final.call('Heartbeat',{});
  assert.deepEqual(await waitState('online'),online,'an accepted heartbeat confirms an existing station after reconnection');
  f.revoke();
  assert.deepEqual(measure(),{...empty,state:'unknown'});
});

test('ocpp1.6 confirms station reachability on its first accepted StartTransaction or StopTransaction', async t => {
  const f = fixture('ocpp21.0'), listenerPort = await port(), clients = [];
  const host = createHostedModule({...f,config:{enabled:true,port:listenerPort,activeRefresh:false}});
  const state = () => host.getDashboardDeviceHealth().tracked[0]?.state;
  const connect = async () => {
    const client = new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity:'tx16',protocols:['ocpp1.6'],reconnect:false});
    clients.push(client);
    await client.connect();
    await until(state,v=>v==='unknown');
    return client;
  };
  t.after(async () => { await Promise.all(clients.map(c=>c.close({force:true}).catch(()=>{}))); await host.stop(); });
  await host.start();
  const first = await connect();
  const started = await first.call('StartTransaction',{connectorId:1,idTag:'test',meterStart:100,timestamp:new Date().toISOString()});
  assert.equal(state(),'online');
  await first.close({force:true});
  await until(state,v=>v==='offline');
  const next = await connect();
  await next.call('StopTransaction',{transactionId:started.transactionId,meterStop:150,timestamp:new Date().toISOString()});
  assert.equal(state(),'online');
});

for (const protocol of ['ocpp2.0.1', 'ocpp2.1']) test(protocol + ' confirms a resumed station from transaction traffic without inventing scope, power or a heartbeat', async t => {
  const f = fixture('ocpp21.0'), listenerPort = await port(), identity = 'resume';
  const host = createHostedModule({...f,config:{enabled:true,port:listenerPort,activeRefresh:false}});
  const clients = [];
  const connect = async () => {
    const client = new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity,protocols:[protocol],reconnect:false});
    clients.push(client);
    await client.connect();
    return client;
  };
  t.after(async () => { await Promise.all(clients.map(c=>c.close({force:true}).catch(()=>{}))); await host.stop(); });
  const state = () => host.getDashboardDeviceHealth().tracked[0]?.state;
  const read = key => f.states.get(identity + '.' + key)?.val;
  const event = {eventType:'Updated',timestamp:new Date().toISOString(),triggerReason:'ChargingStateChanged',
    seqNo:7,transactionInfo:{transactionId:'previous-transaction',chargingState:'Charging'}};
  await host.start();
  const original = await connect();
  await original.call('Heartbeat',{});
  await until(state,v=>v==='online');
  await original.close({force:true});
  await until(state,v=>v==='offline');
  const resumed = await connect();
  await until(state,v=>v==='unknown');
  await resumed.call('TransactionEvent',{...event,offline:true});
  assert.equal(state(),'unknown');
  await resumed.call('TransactionEvent',event);
  assert.equal(state(),'online');
  assert.equal(host.getStatus().stations[0].dataFresh,false);
  assert.notEqual(read('transactions.lastId'),'previous-transaction');
  assert.notEqual(read('health.heartbeatAlive'),true);
  await resumed.call('TransactionEvent',{...event,seqNo:8,evse:{id:2,connectorId:1},meterValue:[{
    timestamp:new Date().toISOString(),sampledValue:[{measurand:'Power.Active.Import',value:3630,unitOfMeasure:{unit:'W'}}]}]});
  await until(()=>read('measurements.powerW'),value=>value===3630);
  assert.equal(host.getStatus().stations[0].dataFresh,true);
  await resumed.close({force:true});
  await until(state,v=>v==='offline');
});

test('dashboard reports the offline count and at most twelve synthetic station names',async t => {
  const f = fixture(),listenerPort = await port();
  const identityAllowlist = Array.from({length:13},(_,i) => 'private-address-'+i);
  const hosted = createHostedModule({...f,config:{enabled:true,port:listenerPort,activeRefresh:false,identityAllowlist}});
  t.after(()=>hosted.stop());
  await hosted.start();
  assert.equal(hosted.getDashboardDeviceHealth().complete,false);
  for(let i=0;i<13;i++){
    const client = new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity:'private-address-'+i,protocols:['ocpp1.6'],reconnect:false});
    try {
      await client.connect();
      await client.call('Heartbeat',{});
    } finally { await client.close({force:true}); }
  }
  const summary=await until(()=>hosted.getDashboardDeviceHealth(),v=>v.totalOffline===13);
  assert.equal(summary.state,'fault');
  assert.equal(summary.complete,true,'every identity on the closed admission list has been confirmed');
  assert.equal(summary.offline.length,12);
  assert.equal(summary.tracked.length,13);
  assert.deepEqual(summary.offline[11],{name:'Ladestation 12'});
  assert.equal(new Set(summary.tracked.map(x=>x.key)).size,13);
  assert.doesNotMatch(JSON.stringify(summary),/private-address/);
});

test('known stations survive worker replacement with the same native states; inactive admission entries and a bare socket are never promoted', async t => {
  const f = fixture(), identity='Garage West', listenerPort=await port();
  const config={enabled:true,port:listenerPort,activeRefresh:false,identityAllowlist:[identity,'Future Spare'],heartbeatIntervalSec:10,activityTimeoutSec:90};
  const boot = async () => {
    const hosted=createHostedModule({...f,config});
    t.after(()=>hosted.stop()); await hosted.start(); return hosted;
  };
  const socket=async () => {
    const client=new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity,protocols:['ocpp1.6'],reconnect:false});
    t.after(()=>client.close({force:true}).catch(()=>{}));
    await client.connect();return client;
  };
  const original=await boot();
  await until(()=>original.getDashboardDeviceHealth(),r=>r.state==='ok'&&!r.tracked.length);
  const client=await socket();
  await client.call('Heartbeat',{});
  await until(()=>original.getDashboardDeviceHealth(),r=>r.tracked[0]?.state==='online');
  await until(()=>[...f.states.keys()],ids=>ids.some(k=>k.endsWith('.health.dashboardConfirmedKey')&&
    /^[a-f0-9]{64}$/.test(String(f.states.get(k).val))));
  await client.close({force:true});
  const firstLost=await until(()=>original.getDashboardDeviceHealth(),r=>r.totalOffline===1);
  await original.stop();
  const reloaded=await boot();
  const waiting=await until(()=>reloaded.getDashboardDeviceHealth(),r=>r.tracked[0]?.key===firstLost.tracked[0].key);
  assert.notEqual(waiting.state,'ok');assert.equal(waiting.tracked.length,1);
  const dt=Date.now;
  try {const afterWindow=dt()+91000;Date.now=()=>afterWindow;
    assert.deepEqual(reloaded.getDashboardDeviceHealth().offline,[{name:'Ladestation 1'}]);
  } finally {Date.now=dt;}
  const replacement=await socket();
  assert.equal((await until(()=>reloaded.getDashboardDeviceHealth(),r=>r.tracked[0]?.state==='unknown')).state,'unknown');
  await replacement.call('BootNotification',{chargePointModel:'Local',chargePointVendor:'Fixture'});
  const online=await until(()=>reloaded.getDashboardDeviceHealth(),r=>r.tracked[0]?.state==='online');
  assert.equal(online.totalOffline,0);assert.equal(online.tracked[0].key,firstLost.tracked[0].key);
});

test('legacy ocpp21 namespace restores acknowledged Boot evidence and prior physical disconnect, rejects defaults, bad quality and handshakes', async t=>{
  const ns='ocpp21.3',f=fixture(ns),listenerPort=await port();
  const add=(id,val,q=0)=>f.states.set(ns+'.'+id,{val,ack:true,q,ts:Date.now()});
  add('Primary.info.identity','Raw With Space');
  add('Primary.info.heartbeatInterval',300);add('Primary.health.staleReason','socket-disconnected');add('Primary.health.online',false);
  add('Never.info.identity','Whitelist Only');add('Never.info.heartbeatInterval',0);add('Never.health.online',false);
  add('Bad.info.identity','Bad device');add('Bad.health.lastBoot',new Date().toISOString(),32);
  add('Opening.info.identity','Websocket only');add('Opening.health.lastSeenMs',Date.now());
  const hosted=createHostedModule({...f,config:{enabled:true,port:listenerPort,activeRefresh:false}});
  t.after(()=>hosted.stop());await hosted.start();
  const health=await until(()=>hosted.getDashboardDeviceHealth(),r=>r.totalOffline===1);
  assert.equal(health.tracked.length,1);assert.equal(health.tracked[0].key,require('node:crypto').createHash('sha256').update('Raw With Space').digest('hex'));
  assert.doesNotMatch(JSON.stringify(health),/With Space|Primary|ocpp21/);
});

test('an unavailable historical inventory does not prevent the port from accepting stations and cannot declare all devices healthy',async t=>{
  const f=fixture(),listenerPort=await port();
  f.adapter.getStatesAsync=async()=>{throw Error('controller unavailable')};
  const hosted=createHostedModule({...f,config:{enabled:true,port:listenerPort}});
  t.after(()=>hosted.stop());await hosted.start();
  assert.equal(hosted.getStatus().started,true);assert.equal(hosted.getDashboardDeviceHealth().state,'unknown');
  assert.equal(hosted.getDashboardDeviceHealth().complete,false);
});

test('deferred history does not delay the WebSocket listener and is neutral until loaded',async t=>{
  const f=fixture(), read=f.adapter.getStatesAsync,listenerPort=await port();
  let resume,waiting=true;const blocked=new Promise(resolve=>{resume=resolve;});
  f.adapter.getStatesAsync=async pattern=>{
    if(pattern==='*.health.dashboardConfirmedKey' && waiting) await blocked;
    return read(pattern);
  };
  const hosted=createHostedModule({...f,config:{enabled:true,port:listenerPort,activeRefresh:false}});
  t.after(async()=>{waiting=false;resume();await hosted.stop();});
  await hosted.start();assert.equal(hosted.getDashboardDeviceHealth().state,'unknown');
  const client=new RPCClient({endpoint:'ws://127.0.0.1:'+listenerPort,identity:'Live',protocols:['ocpp1.6'],reconnect:false});
  try {
    await client.connect();
    await client.call('Heartbeat',{});
    await until(()=>hosted.getDashboardDeviceHealth(),r=>r.tracked[0]?.state==='online');
    waiting=false;resume();await until(()=>hosted.getDashboardDeviceHealth(),r=>r.state==='ok');
  } finally {await client.close({force:true});}
});
