'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const templates = require('../lib/templates.json').templates;
const { recordReadResponse } = require('../lib/modbusReadEvidence');
const { buildSemanticAliasDefinitions } = require('../lib/deviceAliasSemantics');

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'modbus-serial') return class ModbusRTU {};
  if (request === 'serialport') return { SerialPort: class SerialPort {} };
  if (request === 'mqtt') return { connect() { throw new Error('unexpected device connection'); } };
  if (request === 'axios') return {};
  return originalLoad.call(this, request, parent, isMain);
};
let DeviceRuntime;
let ModbusDriver;
let MqttDriver;
try {
  DeviceRuntime = require('../lib/deviceRuntime').DeviceRuntime;
  ModbusDriver = require('../lib/drivers/modbus').ModbusDriver;
  MqttDriver = require('../lib/drivers/mqtt').MqttDriver;
} finally { Module._load = originalLoad; }

function createRuntime(templateId, protocol = 'modbusTcp', config = {}) {
  const template = templates.find(item => item.id === templateId);
  assert.ok(template);
  const writes = [];
  const adapter = {
    log: { debug() {}, info() {}, warn() {}, error() {} },
    async setStateAsync(id, state) { writes.push({ id, ...state, ts: Date.now() }); },
  };
  const cfg = { id: 'sample', templateId, category: template.category, protocol, connection: {}, ...config };
  const runtime = new DeviceRuntime(adapter, cfg, template, {});
  for (const dp of template.datapoints) runtime.dpById.set(dp.id, dp);
  runtime.aliasDefs = runtime._buildAliasDefinitions();
  runtime._liveAliasRefreshMs = runtime._computeLiveAliasRefreshMs({ fastIntervalMs: 1000 });
  return { runtime, writes, template, adapter, cfg };
}

function lastWrite(writes, suffix) { return writes.findLast(item => item.id.endsWith(suffix)); }

for (const lp of [1, 2]) {
  test(`openWB LP${lp} republish, reconnect and status packets only refresh their own live samples`, async t => {
    let now = 400000;
    t.mock.method(Date, 'now', () => now);
    const { runtime, writes, template, adapter, cfg } = createRuntime(`evcs.openwb.lp${lp}.mqtt.v1`, 'mqtt');
    let heartbeat = 0;
    const driver = new MqttDriver(adapter, cfg, template, {}, null, null,
      () => { heartbeat += 1; }, (values, meta) => runtime._handleMqttSnapshot(values, meta));
    runtime.driver = driver;
    for (const dp of template.datapoints) {
      driver.dpById.set(dp.id, dp);
      driver.dpsByTopic.set(dp.source.topic, [dp]);
    }
    const sample = (id, value, retain = false) => driver._handleMessage(driver.dpById.get(id).source.topic,
      Buffer.from(String(value)), { retain });
    const power = () => lastWrite(writes, '.aliases.v1.r.power');
    await sample('aCTIVE_POWER', 10547);
    assert.equal(power().val, 10547);
    const first = power().ts;
    now += 100;
    await sample('aCTIVE_POWER', 10547);
    now += 30000;
    await sample('vOLTAGE_L1', 231);
    assert.equal(power().ts, first, 'voltage cannot give a suppressed old power sample a later timestamp');
    await runtime._handleMqttConnectionState(false, 'fixture disconnected');
    await runtime._handleMqttConnectionState(true, '');
    const heartbeatBeforeReplay = heartbeat;
    now += 10000;
    await sample('aCTIVE_POWER', 999, true);
    assert.equal(heartbeat, heartbeatBeforeReplay, 'stored broker value has no measurement timestamp');
    assert.deepEqual([power().val, power().ts], [10547, first]);
    await sample('vOLTAGE_L1', 232);
    assert.deepEqual([power().val, power().ts], [10547, first]);
    now += 3000;
    await sample('aCTIVE_POWER', 10547);
    assert.deepEqual([power().val, power().ts], [10547, now], 'a repeated real measurement renews its own timestamp');
    now += 1000;
    await sample('aCTIVE_POWER', 0);
    assert.deepEqual([power().val, power().ts], [0, now], 'fresh measured zero remains valid');
    await sample('aCTIVE_POWER', 100);
    assert.equal(power().val, 100, 'an actual second packet in the same millisecond is valid');
    await sample('fAULT_STATE', 0);
    const status = () => lastWrite(writes, '.aliases.v1.r.statusCode');
    const initial = status().ts;
    now += 60000;
    await sample('aCTIVE_POWER', 3000);
    assert.equal(status().ts, initial, 'a stale fault status cannot be refreshed by active power');
    await sample('fAULT_STATE', 1);
    assert.deepEqual([status().val, status().ts], [1, now]);
  });
}

test('SMA net power uses both directions from the same telegram and clears the measured aliases on an incomplete sample', async t => {
  const { SpeedwireDriver, isLikelyMeterTelegram } = require('../lib/drivers/speedwire');
  const { runtime, writes, template, cfg, adapter } = createRuntime('meter.sma.SmaEnergyMeterSpeedwireImpl', 'speedwire');
  const driver = new SpeedwireDriver(adapter, cfg, template);
  runtime.driver = driver;
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(driver, '_ensureListener', async () => {});
  async function sample(obis, expectedKw) {
    now += 2000;
    driver.lastSeen = now;
    driver.lastParsed = { valuesByCde: new Map(obis) };
    assert.equal(isLikelyMeterTelegram(driver.lastParsed), true);
    const values = await driver.readDatapoints(template.datapoints);
    assert.equal(values.aCTIVE_POWER, expectedKw);
    await runtime._updateAliases(values, { connected: true });
    assert.equal(lastWrite(writes, '.aliases.r.power').val, expectedKw);
    assert.equal(lastWrite(writes, '.aliases.v1.r.power').val, expectedKw === null ? null : expectedKw * 1000);
  }
  await sample([['1.4.0', 4], ['2.4.0', 0]], 4);
  await sample([['1.8.0', 23]], null);
  await sample([['1.4.0', 4]], null);
  await sample([['2.4.0', 1]], null);
  await sample([['1.4.0', 0], ['2.4.0', 0]], 0);
  await sample([['1.4.0', 0], ['2.4.0', 2.5]], -2.5);
});

test('constant SMA grid samples stay fresh for 30 minutes; cached telegrams, failed polls and counters do not', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { runtime, writes } = createRuntime('meter.sma.SmaEnergyMeterSpeedwireImpl', 'speedwire');
  runtime.driver = { lastSeen: now };
  const values = { aCTIVE_POWER: 1.234, aCTIVE_CONSUMPTION_POWER: 1.234, aCTIVE_PRODUCTION_POWER: 0 };
  for (let i = 0; i <= 1800; i++) {
    runtime.driver.lastSeen = now;
    await runtime._updateAliases(values, { connected: true });
    assert.equal(lastWrite(writes, '.aliases.v1.r.power').val, 1234);
    assert.ok(now - lastWrite(writes, '.aliases.v1.r.power').ts < 2000, 'constant measured power must remain current');
    now += 1000;
  }
  const freshAt = lastWrite(writes, '.aliases.v1.r.power').ts;
  now += 30000;
  await runtime._updateAliases(values, { connected: true });
  assert.equal(lastWrite(writes, '.aliases.v1.r.power').ts, freshAt, 'old Speedwire telegram cannot renew measurement');
  await runtime._updateAliases({}, { connected: false, lastError: 'timeout' });
  assert.equal(lastWrite(writes, '.aliases.v1.r.power').ts, freshAt);
  assert.equal(lastWrite(writes, '.aliases.v1.comm.connected').val, false);
  assert.equal(runtime._liveAliasRefreshOptions('devices.sample.aliases.v1.r.energyImport', values, {}, ['aCTIVE_POWER']), undefined);
});

test('FENECON real battery, SOC, PV, converter and grid samples refresh within bound while commands remain change-only', async t => {
  let now = 500000;
  t.mock.method(Date, 'now', () => now);
  const { runtime, writes } = createRuntime('ess.fenecon.FeneconHomeEssImpl');
  const values = { bATTERY_AC_POWER: -2, eSS_SOC_IN: 60, pV_POWER_SUM: 3, pV_DC_POWER: 3, pV_AC_POWER: 0, eSS0_ACTIVE_POWER: 1, gRID_POWER: 0.2 };
  await runtime._updateAliases(values, { connected: true });
  const checks = new Map([
    ['r.power', -2000], ['r.soc', 60], ['r.pvPower', 3000], ['r.pvPowerDc', 3000],
    ['r.pvPowerAc', 0], ['r.essActivePower', 1000], ['r.nvpPower', 200],
  ]);
  const initialCount = writes.length;
  now += 200;
  await runtime._updateAliases(values, { connected: true });
  assert.equal(writes.length, initialCount, 'polls before the refresh bound must not flood unchanged states');
  now += 1000;
  await runtime._updateAliases(values, { connected: true });
  for (const [path, expected] of checks) {
    const state = lastWrite(writes, `.aliases.v1.${path}`);
    assert.equal(state.val, expected, path);
    assert.equal(state.ts, now, path);
  }
  const pvAt = lastWrite(writes, '.aliases.v1.r.pvPowerDc').ts;
  now += 30000;
  await runtime._updateAliases({ eSS_SOC_IN: 60 }, { connected: true });
  assert.equal(lastWrite(writes, '.aliases.v1.r.pvPowerDc').ts, pvAt, 'unrelated SOC sample cannot refresh PV');
  assert.equal(runtime._liveAliasRefreshOptions('devices.sample.aliases.v1.ctrl.powerSetpointW', values, {}, ['eSS0_ACTIVE_POWER']), undefined);
});

test('SolaX applied-target readback refreshes only from actual poll, never write acknowledgement or unrelated packet', async t => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const { runtime, writes } = createRuntime('ess.solax.SolaXHybridX1X3Ess');
  const actual = { sET_CONTROL_MODE: 4, sET_ACTIVE_POWER: 900 };
  recordReadResponse(actual, Object.keys(actual));
  await runtime._updateAliases(actual, { connected: true });
  const path = '.aliases.v1.r.powerSetpointReadbackW';
  now += 5000;
  await runtime._ackWrittenValue(runtime.dpById.get('sET_ACTIVE_POWER'), 1200);
  assert.equal(lastWrite(writes, path).ts, 1000000);
  assert.equal(lastWrite(writes, path).val, 900);
  await runtime._updateAliases({ bMS1_SOC: 55 }, { connected: true });
  assert.equal(lastWrite(writes, path).ts, 1000000);
  const nextActual = { sET_CONTROL_MODE: 4, sET_ACTIVE_POWER: 900 };
  recordReadResponse(nextActual, Object.keys(nextActual));
  await runtime._updateAliases(nextActual, { connected: true });
  assert.equal(lastWrite(writes, path).ts, now);
});

test('MQTT full caches and diagnostic packets cannot refresh an old source or a partially updated computed alias', async t => {
  let now = 2000000;
  t.mock.method(Date, 'now', () => now);
  const { runtime, writes } = createRuntime('ess.solax.SolaXHybridX1X3Ess', 'mqtt');
  runtime.driver = { updatedAtByDpId: new Map([['bATTERY_POWER', now], ['pV_POWER', now]]) };
  const values = { bATTERY_POWER: 1500, pV_POWER: 500 };
  await runtime._updateAliases(values, { connected: true });
  const powerPath = '.aliases.v1.r.power';
  now += 5000;
  runtime.driver.updatedAtByDpId.set('pV_POWER', now);
  await runtime._updateAliases(values, { connected: true });
  assert.equal(lastWrite(writes, powerPath).ts, 2000000);
  assert.equal(lastWrite(writes, '.aliases.v1.r.pvPowerTotal').ts, now);
  runtime.driver.updatedAtByDpId.set('bATTERY_POWER', now);
  await runtime._updateAliases(values, { connected: true, diagnosticsOnly: true });
  assert.equal(lastWrite(writes, powerPath).ts, 2000000);
  await runtime._updateAliases(values, { connected: true });
  assert.equal(lastWrite(writes, powerPath).ts, now);
  // A composite measurement requires renewed evidence for every source it uses.
  runtime.aliasDefs = [{ relId: 'devices.sample.aliases.v1.r.power', type: 'number', rw: 'ro', kind: 'computed', get: v => v.bATTERY_POWER + v.pV_POWER }];
  await runtime._updateAliases(values, { connected: true });
  const compositeAt = lastWrite(writes, powerPath).ts;
  now += 5000;
  runtime.driver.updatedAtByDpId.set('bATTERY_POWER', now);
  await runtime._updateAliases(values, { connected: true });
  assert.equal(lastWrite(writes, powerPath).ts, compositeAt);
});

test('FENECON 780 controller block / 882 target changes only controller route and retains all verified read aliases', () => {
  const { runtime, template, adapter, cfg } = createRuntime('ess.fenecon.FeneconHomeEssImpl', 'modbusTcp', { feneconCtrlBalancingOffset: -110 });
  const driver = new ModbusDriver(adapter, cfg, template, {});
  const target = template.datapoints.find(dp => dp.id === 'sET_GRID_ACTIVE_POWER');
  assert.equal(driver._addr(target.source.write), 882);
  const before = buildSemanticAliasDefinitions({ baseId: runtime.baseId, template });
  const after = buildSemanticAliasDefinitions({ baseId: runtime.baseId, template, getDpById: id => runtime.dpById.get(id) });
  assert.deepEqual(after.coverage, before.coverage);
  for (const [id, address] of [['eSS0_ACTIVE_POWER', 604], ['gRID_POWER', 315], ['pV_DC_POWER', 339], ['mIN_POWER_SETPOINT', 702]]) {
    assert.equal(driver._addr(runtime.dpById.get(id).source.read), address);
  }
  assert.equal(after.definitions.length, 8);
});
