'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const templates = require('../lib/templates.json').templates;
const { DeviceRuntime } = require('../lib/deviceRuntime');
const { modbusAuthentication } = require('../admin/modbus-authentication');

function profile(unit) {
  return templates.find(t => t.id === 'heat.ovum.mira.' + unit);
}
test('migration preflight checks protocol, unit and login format for compatible meters before takeover', async t => {
  const meter = structuredClone(profile('wpm'));
  meter.id = 'heat.fixture.compatible';
  meter.protocols = ['modbusTcp'];
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const source = require.resolve('../lib/templates.json');
  const readFile = fs.readFile.bind(fs);
  t.mock.method(fs, 'readFile', (filename, ...args) =>
    path.resolve(filename) === source ? Promise.resolve(JSON.stringify({ templates: [meter] })) : readFile(filename, ...args));
  const { preflightLegacyConfig } = require('../index');
  const config = (unitId, writePassword, protocol = 'modbusTcp') => ({
    devices: [{ id: 'meter', templateId: meter.id, protocol, connection: { host: '127.0.0.1', unitId, writePassword } }],
  });
  assert.equal((await preflightLegacyConfig(config(111, '0'))).config.devices[0].connection.writePassword, '0');
  await assert.rejects(preflightLegacyConfig(config(110, '0')), { code: 'EOS_MIRA_CONNECTION' });
  await assert.rejects(preflightLegacyConfig(config(111, 'invalid')), { code: 'EOS_MIRA_LOGIN' });
  await assert.rejects(preflightLegacyConfig(config(111, '0', 'modbusRtu')), { code: 'EOS_DEVICES_TEMPLATE_PROTOCOL' });
});

test('only approved MIRA profiles select the login driver in the device and editor catalogues', () => {
  const editor = require('../admin/templates.json').templates;
  for (const catalogue of [templates, editor]) {
    const secured = catalogue.filter(t => modbusAuthentication(t));
    assert.deepEqual(secured.map(t => t.id).sort(), ['heat.ovum.mira.hsm', 'heat.ovum.mira.wpm']);
    for (const t of secured) {
      assert.equal(t.driverHints.modbus.authentication, 'ovumMiraLoginV1');
      assert.equal(t.driverHints.modbus.writeUnlock, undefined);
      assert.deepEqual(t.protocols, ['modbusTcp', 'modbusRtu']);
    }
  }
});

test('an invalid authentication declaration fails before a transport is opened, including on an unrelated profile', () => {
  for (const change of [
    t => { delete t.driverHints.modbus.authentication; },
    t => { t.driverHints.modbus.authentication = 'unimplementedLogin'; },
    t => { t.driverHints.modbus.authentication = { method: 'ovumMiraLoginV1', address: 0 }; },
    t => { t.protocols = ['modbusTcp','modbusAscii']; },
    t => { t.driverHints.ovumMira.module = 'hsm'; },
    t => { t.id = 'meter.future'; t.driverHints.ovumMira.module = 'hsm'; },
    t => { t.id = 'meter.future'; t.datapoints[0].rw = 'rw'; },
    t => { t.id = 'meter.future'; t.datapoints[0].source.read.address = 101; },
  ]) {
    const t = structuredClone(profile('wpm'));
    change(t);
    assert.throws(() => build(t).runtime._createDriver(), { code: 'EOS_DEVICES_TEMPLATE_AUTHENTICATION' });
  }
  const other = {id: 'meter.future', protocols: ['modbusTcp'], driverHints: {modbus: {authentication: 'unknown'}}};
  assert.throws(() => modbusAuthentication(other), {code: 'EOS_DEVICES_TEMPLATE_AUTHENTICATION'});
});

function build(template) {
  const written = new Map();
  const adapter = {
    log: { debug() {}, info() {}, warn() {}, error() {} },
    async setStateAsync(id, state) { written.set(id, { ...state, at: Date.now() }); },
  };
  const runtime = new DeviceRuntime(adapter, { id: 'm', protocol: 'modbusTcp', templateId: template.id, connection: {} }, template, {});
  for (const dp of template.datapoints) runtime.dpById.set(dp.id, dp);
  runtime.aliasDefs = runtime._buildAliasDefinitions();
  runtime._liveAliasRefreshMs = runtime._computeLiveAliasRefreshMs({ fastIntervalMs: 5000 });
  return { runtime, written, find: path => runtime.aliasDefs.find(def => def.relId === 'devices.m.aliases.v1.' + path) };
}

test('MIRA reports loss of permission immediately, retains the error and warns once until a measurement recovers', async t => {
  const { runtime, written } = build(profile('wpm'));
  const warnings = [];
  runtime.adapter.log.warn = message => warnings.push(message);
  runtime._createDriver = () => ({
    async readDatapoints() { return { 'measurement.electricalPowerW': 1400 }; },
    async disconnect() {},
  });
  t.after(() => runtime.stop());
  const denied = Object.assign(new Error('MIRA Unit 111: Login erforderlich'), {code: 'EOS_MIRA_LOGIN', operation: 'write'});
  await runtime.start();
  assert.equal(runtime.getDashboardReachability(), 'online');
  await runtime._setError(denied);
  runtime._lastErrorLogTs -= 120_000;
  await runtime._setError(denied);
  assert.equal(runtime.getDashboardReachability(), 'offline');
  assert.equal(written.get(runtime._hbRelId('online')).val, false);
  assert.equal(written.get('devices.m.info.connection').val, false);
  assert.equal(written.get('devices.m.info.lastError').val, denied.message);
  assert.equal(warnings.filter(message => message.includes(denied.message)).length, 1);
  await runtime.stop();
  await runtime.start();
  assert.equal(runtime.getDashboardReachability(), 'online');
  assert.equal(written.get('devices.m.info.lastError').val, '');
  await runtime._setError(denied);
  assert.equal(warnings.filter(message => message.includes(denied.message)).length, 2);
});

test('OVUM MIRA START uses distinct physical units, zero-based FC03 addresses and atomic writes only to five volatile HSM inputs', () => {
  const writable = new Map([
    ['control.pvStatus', [55070, 1, 'int16', 6]],
    ['control.batterySocPct', [55071, 1, 'int16', 6]],
    ['control.gridPowerW', [55072, 2, 'int32', 16]],
    ['control.inverterPowerW', [55074, 2, 'int32', 16]],
    ['control.pvPowerTargetW', [55076, 2, 'int32', 16]],
  ]);
  for (const [unit, uid, count] of [['hsm', 110, 34], ['wpm', 111, 8]]) {
    const t = profile(unit);
    assert.deepEqual(t.protocols, ['modbusTcp', 'modbusRtu']);
    assert.equal(t.driverHints.modbus.unitIdDefault, uid);
    assert.equal(t.driverHints.modbus.forceAddressOffset, 0);
    assert.equal(t.datapoints.length, count);
    for (const dp of t.datapoints) {
      const { read, write } = dp.source;
      assert.ok(read.address >= 55000, 'login code must never be exposed as a state');
      assert.equal(read.fc, 3);
      assert.equal(read.byteOrder, 'be');
      assert.equal(read.wordOrder, 'be');
      if (unit === 'hsm' && writable.has(dp.id)) {
        assert.equal(dp.rw, 'rw');
        assert.deepEqual([write.address, write.length, write.dataType, write.fc], writable.get(dp.id));
        assert.equal(read.address, write.address);
      } else {
        assert.equal(dp.rw, 'ro');
        assert.equal(write, undefined);
      }
    }
  }
  const wpm = build(profile('wpm'));
  assert.equal(wpm.find('r.power').dpId, 'measurement.electricalPowerW');
  const dp = wpm.runtime.dpById.get('measurement.electricalPowerW');
  assert.equal(dp.source.read.address, 56021);
  assert.equal(dp.source.scaleFactor, 3);
  assert.equal(wpm.find('r.power').unit, 'W');
  assert.equal(wpm.find('r.power').fromDevice(null), null);
  assert.equal(wpm.find('r.power').fromDevice(Infinity), null);
  assert.equal(wpm.find('ctrl.pvStatus'), undefined);
  const hsm = build(profile('hsm'));
  assert.equal(hsm.find('r.power'), undefined);
  assert.equal(hsm.find('ctrl.pvPowerTargetW').writeDpId, 'control.pvPowerTargetW');
  assert.equal(hsm.find('ctrl.pvStatus').writeDpId, 'control.pvStatus');
  assert.equal(hsm.find('ctrl.run'), undefined);
  assert.equal(hsm.find('ctrl.powerLimitW'), undefined);
});

test('remapped measurement or command never becomes the built-in MIRA energy-flow or control alias', () => {
  const t = structuredClone(profile('wpm'));
  t.datapoints.find(dp => dp.id === 'measurement.electricalPowerW').source.read.address = 56023;
  assert.equal(build(t).find('r.power'), undefined);
  const hsm = structuredClone(profile('hsm'));
  hsm.datapoints.find(dp => dp.id === 'control.pvStatus').source.write.address = 55000;
  assert.equal(build(hsm).find('ctrl.pvStatus'), undefined);
});

test('MIRA command acknowledgement never becomes physical FC03 readback; constant real samples refresh, unrelated polls do not', async t => {
  let now = 500000;
  t.mock.method(Date, 'now', () => now);
  const { runtime, written, find } = build(profile('hsm'));
  const pv = runtime.dpById.get('control.pvStatus');
  const target = runtime.dpById.get('control.pvPowerTargetW');
  const statusId = find('r.pvStatus').relId;
  const targetId = find('r.pvPowerTargetW').relId;
  await runtime._ackWrittenValue(pv, 1);
  await runtime._ackWrittenValue(target, 3500);
  assert.equal(written.has(statusId), false);
  assert.equal(written.has(targetId), false);
  const observation = { [pv.id]: 0, [target.id]: 2400 };
  await runtime._updateAliases(observation, { connected: true });
  assert.equal(written.get(statusId).val, 0);
  assert.equal(written.get(targetId).val, 2400);
  now += 6000;
  await runtime._updateAliases({ 'hc.roomTemp': 19 }, { connected: true });
  assert.equal(written.get(targetId).at, now - 6000);
  await runtime._updateAliases(observation, { connected: true });
  assert.equal(written.get(targetId).at, now);
  assert.equal(written.get(statusId).at, now);
  const wpm = build(profile('wpm'));
  const power = wpm.find('r.power').relId;
  await wpm.runtime._updateAliases({ 'measurement.electricalPowerW': 0 }, { connected: true });
  now += 6500;
  await wpm.runtime._updateAliases({ 'measurement.thermalPowerW': 10000 }, { connected: true });
  assert.equal(wpm.written.get(power).at, now - 6500);
  await wpm.runtime._updateAliases({ 'measurement.electricalPowerW': 0 }, { connected: true });
  assert.deepEqual(wpm.written.get(power), { val: 0, ack: true, at: now });
});
