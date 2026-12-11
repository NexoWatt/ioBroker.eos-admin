'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { setImmediate: nextTurn } = require('node:timers/promises');
const { CanbusDriver } = require('../lib/drivers/canbus');

function receiver() {
  const states = new Map();
  let heartbeats = 0;
  const driver = new CanbusDriver({
    setStateAsync: async (id, state) => states.set(id, state.val),
    log: { warn: assert.fail },
  }, {}, {}, {}, dp => dp.id, undefined, 'devices.test', () => { heartbeats++; });
  driver.iface = 'can0';
  driver._metaDps = [{ id: 'rx.lastData', source: { computed: 'lastData' } },
    { id: 'rx.lastRtr', source: { computed: 'lastRtr' } }];
  driver._dpByCanId.set(0x123, [{ id: 'value', type: 'number', source: { dataType: 'uint16', byteOrder: 'be' } }]);
  return { states, receive: token => driver._onLine('(10) can0 ' + token), heartbeats: () => heartbeats };
}

test('compact CAN FD publishes identical payload bytes and field values for every flag nibble', () => {
  const bus = receiver();
  for (const flag of '0123456789ABCDEF') {
    bus.receive('123##' + flag + 'AABB');
    assert.equal(bus.states.get('rx.lastData'), 'AABB');
    assert.equal(bus.states.get('value'), 0xAABB);
  }
  bus.receive('123##1.' + Array(64).fill('E7').join('.'));
  assert.equal(bus.states.get('rx.lastData'), 'E7'.repeat(64));
  bus.receive('123##0');
  assert.equal(bus.states.get('rx.lastData'), '');
  assert.equal(bus.heartbeats(), 18);
});

test('classic CAN payloads, optional raw DLC and remote requests retain their byte boundaries', () => {
  const bus = receiver();
  bus.receive('123#AA.BB');
  assert.equal(bus.states.get('value'), 0xAABB);
  bus.receive('123#1122334455667788_B');
  assert.equal(bus.states.get('rx.lastData'), '1122334455667788');
  bus.receive('123#R8_E');
  assert.equal(bus.states.get('rx.lastRtr'), true);
  assert.equal(bus.states.get('rx.lastData'), '');
  bus.receive('123 [2] 00 00');
  assert.equal(bus.states.get('value'), 0);
});

test('incomplete and malformed frames cannot refresh the receiver or overwrite a measured field', () => {
  const bus = receiver();
  bus.receive('123##10077');
  for (const token of ['123##', '123##XABB', '123##1AAB', '123##1AAZB', '123##1AA..BB',
    '123##1' + 'BB'.repeat(65), '123#AABBCC112233445566', '123 [2] 10', '123 [2] 10 ZZ']) {
    bus.receive(token);
  }
  assert.equal(bus.heartbeats(), 1);
  assert.equal(bus.states.get('value'), 0x77);
  bus.receive('123##1EE');
  assert.equal(bus.states.get('rx.lastData'), 'EE');
  assert.equal(bus.states.get('value'), 0x77, 'a one-byte frame supplies no uint16 measurement');
});

test('missing candump reports an offline device even when ioBroker status writes are asynchronous', async t => {
  const statuses = [];
  const driver = new CanbusDriver({
    async setStateAsync(id, state) {
      await nextTurn();
      statuses.push([id, state.val]);
    },
    log: { info() {}, warn() {}, error() {} },
  }, { id: 'can', connection: { candumpPath: path.join(__dirname, 'missing-fixture', 'candump') } });
  t.after(() => driver.disconnect());
  await assert.rejects(driver.connect([]), { code: 'ENOENT' });
  assert.deepEqual(statuses.filter(([id]) => id.endsWith('.connection')), [['devices.can.info.connection', false]]);
  assert.match(statuses.find(([id]) => id.endsWith('.lastError'))[1], /ENOENT/);
});

test('receiver events from a stopped subprocess leave the current connection and measurements alone', async () => {
  const statuses = [];
  const driver = new CanbusDriver({
    async setStateAsync(id, state) { statuses.push([id, state.val]); },
    log: { info() {}, warn() {}, error() {} },
  }, { id: 'can', connection: { candumpPath: process.execPath } });
  const pending = driver.connect([]);
  const child = driver.proc;
  const lines = driver.rl;
  try {
    await pending;
    await driver.disconnect();
    const count = statuses.length;
    child.emit('exit', 1, null);
    child.emit('error', new Error('an old receiver failed'));
    lines.emit('line', '(10) can0 123##1AABB');
    await nextTurn();
    assert.equal(statuses.length, count);
    assert.equal(driver._lastFrameById.size, 0);
  } finally { await driver.disconnect(); }
});
