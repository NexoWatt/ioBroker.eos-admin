'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dgram = require('node:dgram');
const { once } = require('node:events');
const { UdpDriver } = require('../lib/drivers/udp');
const { templates } = require('../lib/templates.json');
const { guardDriver } = require('../operation-guard');
const { DeviceRuntime } = require('../lib/deviceRuntime');
const template = templates.find(item => item.id === 'evcs.keba.udp.KeContactP20P30');

async function peer(t) {
  const socket = dgram.createSocket('udp4');
  const ready = once(socket, 'listening');
  socket.bind(0, '127.0.0.1');
  await ready;
  t.after(() => new Promise(resolve => socket.close(resolve)));
  return socket;
}

async function freePort() {
  const s = dgram.createSocket('udp4');
  const ready = once(s, 'listening');
  s.bind(0);
  await ready;
  const port = s.address().port;
  await new Promise(resolve => s.close(resolve));
  return port;
}

function station(t, socket, localPort) {
  const driver = new UdpDriver({ log: { warn() {} } }, {
    id: 'station', connection: { host: '127.0.0.1', port: socket.address().port, timeoutMs: 650 },
  }, { ...template, driverHints: { ...template.driverHints, udp: { ...template.driverHints.udp, localPort } } });
  t.after(() => driver.disconnect());
  return driver;
}

const dp = id => template.datapoints.find(item => item.id === id);
const respond = (socket, port, value) => socket.send(typeof value === 'string' ? value : JSON.stringify(value), port, '127.0.0.1');

test('KEBA reads reports through the fixed receiver port with correct W/A/V, zero and string identity', async t => {
  const socket = await peer(t);
  const localPort = await freePort();
  const driver = station(t, socket, localPort);
  const commands = [];
  socket.on('message', (msg, from) => {
    commands.push([msg.toString(), from.port]);
    respond(socket, localPort, { State: 99 }); // asynchronous one-field device notification
    if (msg.toString() === 'report 2') respond(socket, localPort, { ID: '2', State: 3, Plug: 7, 'Enable user': 1 });
    else respond(socket, localPort, { ID: '3', P: 10547580, U1: 233, I1: 15180, I2: 0, I3: null,
      PF: 997, 'E pres': 120700, Serial: '00012345' });
  });
  const values = await driver.readDatapoints(template.datapoints);
  assert.deepEqual(commands, [['report 2', localPort], ['report 3', localPort]]);
  assert.equal(values.state, 3);
  assert.equal(values.power_W, 10547.58);
  assert.equal(values.voltageL1_V, 233);
  assert.equal(values.currentL1_A, 15.18);
  assert.equal(values.currentL2_A, 0);
  assert.equal(values.currentL3_A, null);
  assert.equal(values.energySession_Wh, 12070);
  assert.equal(values.pf_percent, 99.7);
  assert.equal(values.serial, '00012345');
});

test('KEBA holds a command for its confirmation and rejects an explicit negative response', async t => {
  const socket = await peer(t);
  const localPort = await freePort();
  const driver = station(t, socket, localPort);
  const commands = [];
  socket.on('message', msg => {
    commands.push(msg.toString());
    respond(socket, localPort, { ID: '2', 'Curr user': 16000 });
    respond(socket, localPort, msg.toString() === 'curr 16000' ? 'TCH-OK :done' : 'TCH-ERR: rejected');
  });
  assert.equal(await driver.writeDatapoint(dp('currentUser_mA'), 16000), true);
  await assert.rejects(driver.writeDatapoint(dp('enableUser'), 0));
  assert.deepEqual(commands, ['curr 16000', 'report 2', 'ena 0']);
});

test('KEBA verifies the written setpoint against report 2 and rejects invalid commands locally', async t => {
  const socket = await peer(t);
  const localPort = await freePort();
  const driver = station(t, socket, localPort);
  const commands = [];
  socket.on('message', msg => {
    commands.push(msg.toString());
    respond(socket, localPort, msg.toString() === 'report 2' ? { ID: '2', 'Curr user': 6000 } : 'TCH-OK: done');
  });
  for (const value of [0, 1000, null, 64000]) await assert.rejects(driver.writeDatapoint(dp('currentUser_mA'), value));
  await assert.rejects(driver.writeDatapoint(dp('currentUser_mA'), 12000), /not confirmed/);
  assert.deepEqual(commands, ['curr 12000', 'report 2']);
});

test('two KEBA endpoints share the local port, preserve station identity and cancel queued writes on stop', async t => {
  const first = await peer(t);
  const second = await peer(t);
  const localPort = await freePort();
  const a = station(t, first, localPort);
  const b = station(t, second, localPort);
  const commands = [];
  first.on('message', msg => commands.push(msg.toString()));
  second.on('message', () => respond(second, localPort, { ID: '3', P: 1000000 }));
  const started = once(first, 'message');
  const failedRead = assert.rejects(a.readDatapoints([dp('power_W')]), /disconnect|cancel/i);
  await started;
  const abandonedWrite = assert.rejects(a.writeDatapoint(dp('enableUser'), 1), /disconnect|cancel/i);
  assert.equal((await b.readDatapoints([dp('power_W')])).power_W, 1000);
  await a.disconnect();
  await Promise.all([failedRead, abandonedWrite]);
  assert.equal((await b.readDatapoints([dp('power_W')])).power_W, 1000);
  first.once('message', () => respond(first, localPort, { ID: '3', P: 0 }));
  assert.equal((await a.readDatapoints([dp('power_W')])).power_W, 0);
  assert.deepEqual(commands, ['report 3', 'report 3']);
});

test('revoking the hosted lease during KEBA command pacing prevents the write from being transmitted', async t => {
  const socket = await peer(t);
  const localPort = await freePort();
  let allowed = true;
  const driver = guardDriver(station(t, socket, localPort), () => allowed);
  const commands = [];
  socket.on('message', msg => {
    commands.push(msg.toString());
    respond(socket, localPort, { ID: '3', P: 1000 });
  });
  await driver.readDatapoints([dp('power_W')]);
  const rejected = assert.rejects(driver.writeDatapoint(dp('enableUser'), 1), { code: 'EOS_DEVICES_NOT_AUTHORIZED' });
  await new Promise(resolve => setImmediate(resolve));
  allowed = false;
  await rejected;
  assert.deepEqual(commands, ['report 3']);
});

test('existing KEBA device reuses its IDs and historian settings while the trusted catalog refreshes the source scale', async () => {
  const config = { id: 'existing', templateId: template.id, protocol: 'udp', connection: { host: '127.0.0.1' },
    pollIntervalMs: 12000, ems: { slot: 2 } };
  const original = structuredClone(config);
  const prefix = 'devices.existing.';
  const objects = new Map();
  const changes = new Map();
  const custom = { 'history.0': { enabled: true } };
  for (const id of ['power_W', 'voltageL1_V', 'currentL1_A']) {
    objects.set(prefix + id, { common: { custom }, native: { source: { scaleFactor: -1 } } });
  }
  const adapter = {
    namespace: 'nexowatt-devices.0', log: { debug() {}, warn() {}, info() {}, error() {} },
    async setObjectNotExistsAsync(id, obj) { if (!objects.has(id)) objects.set(id, obj); },
    async extendObjectAsync(id, next) {
      const old = objects.get(id) || {};
      objects.set(id, { ...old, common: { ...old.common, ...next.common }, native: {
        ...old.native, ...next.native, source: { ...old.native?.source, ...next.native?.source },
      } });
    },
    async getStateAsync() { return null; },
    async setStateAsync(id, val) { changes.set(id, val); },
  };
  const runtime = new DeviceRuntime(adapter, config, template, {});
  await runtime.initObjects();
  for (const [id, factor] of [['power_W', -3], ['voltageL1_V', 0], ['currentL1_A', -3]]) {
    assert.deepEqual(objects.get(prefix + id).common.custom, custom);
    assert.equal(objects.get(prefix + id).native.source.scaleFactor, factor);
    assert.equal(runtime.dpById.get(id).source.scaleFactor, factor);
    assert.equal(changes.has(prefix + id), false);
  }
  assert.deepEqual(config, original);
});

test('ordinary UDP text/JSON devices still support a dynamic port, writes, timeout and a replaced receiver', async t => {
  const socket = await peer(t);
  const driver = new UdpDriver({ log: { warn() {} } }, { connection: {
    host: '127.0.0.1', port: socket.address().port, timeoutMs: 120,
  } }, {});
  t.after(() => driver.disconnect());
  const point = { id: 'measured', rw: 'rw', source: { kind: 'udp', read: { cmd: 'get', jsonPath: '$.actual' }, write: { cmdTemplate: 'set ${value}' } } };
  let answering = false;
  let expiredPort;
  socket.on('message', (message, from) => {
    if (answering) {
      respond(socket, expiredPort, { actual: 123 });
      respond(socket, from.port, message.toString() === 'get' ? { actual: 0 } : { ok: true });
    } else {
      expiredPort = from.port;
    }
  });
  await assert.rejects(driver.readDatapoints([point]), /timeout/);
  answering = true;
  assert.deepEqual(await driver.readDatapoints([point]), { measured: 0 });
  const old = driver.socket;
  const closed = once(old, 'close');
  old.close();
  await closed;
  assert.equal(await driver.writeDatapoint(point, 3), true);
  assert.notEqual(driver.socket, old);
});
