'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MbusDriver } = require('../lib/drivers/mbus');

const points = [
  { id: 'watts', rw: 'ro', source: { kind: 'mbus', field: 'powerW' } },
  { id: 'verified', rw: 'ro', source: { kind: 'mbus', field: 'checksumOk' } },
];

function reply(address, count, control = 0x08, vif = 0x2b, length = 19) {
  const body = Buffer.alloc(length);
  body.fill(0x2f, 19); // optional idle fillers following the measurement
  body.set([control, address, 0x72]);
  body.set([2, vif], 15); // 16-bit instantaneous value
  body.writeInt16LE(count, 17);
  const checksum = body.reduce((sum, byte) => sum + byte, 0) & 255;
  return Buffer.concat([Buffer.from([0x68, body.length, body.length, 0x68]), body, Buffer.from([checksum, 0x16])]);
}

function driverFor(t, address) {
  const driver = new MbusDriver({}, { connection: { path: t.name, unitId: address, sendNke: false, timeoutMs: 30 } });
  driver.bus.connected = true;
  t.after(() => driver.disconnect());
  return driver;
}

function fixture(t, address, frames) {
  const driver = driverFor(t, address);
  driver.bus._write = async () => driver.bus._onData(Buffer.concat(frames));
  return (datapoints = points) => driver.readDatapoints(datapoints);
}

test('M-Bus retains a split maximum-length read across callbacks and drops idle traffic', async t => {
  const driver = driverFor(t, 11);
  const bus = driver.bus;
  const full = reply(11, 440, 0x08, 0x2b, 255);
  bus._onData(full);
  assert.equal(bus.rxBuffer.length, 0);
  bus._write = async () => {
    bus._onData(Buffer.concat([Buffer.from([0]), reply(12, 303), full.subarray(0, 17)]));
    assert.equal(bus.rxBuffer.length, 17);
    bus._onData(full.subarray(17, 260));
    assert.equal(bus.rxBuffer.length, 260);
    bus._onData(Buffer.concat([full.subarray(260), reply(12, 840)]));
    assert.equal(bus.rxBuffer.length, 0);
  };
  assert.deepEqual(await driver.readDatapoints(points), { watts: 440, verified: true });
});

test('M-Bus keeps early replies during write/drain and serializes two meters on the same bus', async t => {
  const first = driverFor(t, 11);
  const second = driverFor(t, 12);
  const bus = first.bus;
  assert.equal(second.bus, bus);
  const draining = Promise.withResolvers();
  const drained = Promise.withResolvers();
  const addresses = [];
  bus.port = {
    write(request, callback) {
      const address = request[2];
      addresses.push(address);
      bus._onData(reply(address, address === 11 ? 440 : 870));
      callback();
    },
    drain(callback) {
      if (addresses.length === 1) {
        draining.resolve();
        drained.promise.then(() => callback());
      } else callback();
    },
    removeAllListeners() {},
    close(callback) { callback(); },
  };
  const firstRead = first.readDatapoints(points);
  const secondRead = second.readDatapoints(points);
  await draining.promise;
  assert.deepEqual(addresses, [11]);
  bus._onData(reply(12, 303));
  assert.equal(bus.rxBuffer.length, 0);
  drained.resolve();
  assert.deepEqual(await firstRead, { watts: 440, verified: true });
  assert.deepEqual(await secondRead, { watts: 870, verified: true });
  assert.deepEqual(addresses, [11, 12]);
});

test('M-Bus drops partial data on a failed write and accepts the next wake-up and read', async t => {
  const driver = driverFor(t, 11);
  const bus = driver.bus;
  bus._write = async () => {
    bus._onData(reply(11, 390).subarray(0, 10));
    throw new Error('write failed');
  };
  await assert.rejects(driver.readDatapoints(points), /write failed/);
  assert.equal(bus.rxBuffer.length, 0);
  const commands = [];
  bus._write = async request => {
    commands.push(request[1]);
    bus._onData(request[1] === 0x40 ? Buffer.from([0xe5]) : reply(11, 419));
  };
  assert.deepEqual(await bus.request(11, { sendNke: true, timeoutMs: 30 }), reply(11, 419));
  assert.deepEqual(commands, [0x40, 0x5b]);
});

test('M-Bus read skips a late reply from another primary address and accepts zero from the requested meter', async t => {
  const read = fixture(t, 11, [reply(15, 823), reply(11, 0, 0x38)]);
  assert.deepEqual(await read(), { watts: 0, verified: true });
});

test('M-Bus read discards a checksum error and accepts the next intact reply in the same read', async t => {
  const damaged = reply(9, 921);
  damaged[damaged.length - 2] ^= 1;
  const read = fixture(t, 9, [damaged, reply(9, 311)]);
  assert.deepEqual(await read(), { watts: 311, verified: true });
});

test('M-Bus read without a valid matching response rejects instead of publishing or renewing a measurement', async t => {
  const damaged = reply(7, 314);
  damaged[damaged.length - 2] ^= 1;
  const read = fixture(t, 7, [Buffer.from([0xe5]), reply(7, 900, 0x53), damaged, reply(1, 502)]);
  await assert.rejects(read(), /M-Bus timeout/);
});

test('M-Bus point-to-point test address allows the meter to report its own primary address', async t => {
  const read = fixture(t, 254, [reply(17, 840)]);
  assert.deepEqual(await read(), { watts: 840, verified: true });
});

test('M-Bus primary address zero preserves the same reply check as a configured meter', async t => {
  const read = fixture(t, 0, [reply(2, 390), reply(0, 280)]);
  assert.deepEqual(await read(), { watts: 280, verified: true });
});

test('M-Bus selected secondary-link address accepts its own response and the no-reply broadcast cannot read', async t => {
  const selected = fixture(t, 253, [reply(8, 903), reply(253, 122)]);
  assert.deepEqual(await selected(), { watts: 122, verified: true });
  const noReply = fixture(t, 255, []);
  await assert.rejects(noReply(), /invalid primary address/);
});

for (const [field, vif, expected] of [
  ['energyWh', 0x00, 0.123], ['energyWh', 0x03, 123], ['energyWh', 0x07, 1230000],
  ['volumeM3', 0x13, 0.123], ['powerW', 0x2b, 123], ['flowM3h', 0x3b, 0.123],
  ['temperatureC', 0x58, 0.123], ['temperatureC', 0x5b, 123],
  ['temperatureC', 0x5c, 0.123], ['temperatureC', 0x5f, 123],
]) {
  test(`M-Bus VIF 0x${vif.toString(16)} converts sample to ${expected} in ${field}`, async t => {
    const read = fixture(t, 9, [reply(9, 123, 0x08, vif)]);
    assert.deepEqual(await read([{ id: 'sample', source: { kind: 'mbus', field } }]), { sample: expected });
  });
}
