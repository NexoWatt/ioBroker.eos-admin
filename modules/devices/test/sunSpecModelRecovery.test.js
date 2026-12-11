'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ModbusDriver } = require('../lib/drivers/modbus');

const power = { id: 'power', rw: 'ro', source: { kind: 'modbus', fc: 3, length: 1, dataType: 'uint16', sunspecModel: 103, sunspecOffset: 2 } };

function fixture(t, read, options = {}) {
  const logs = [];
  const adapter = { log: Object.fromEntries(['debug', 'info', 'warn', 'error'].map(level => [level, message => logs.push(message)])) };
  const driver = new ModbusDriver(adapter, {
    id: 'sun', protocol: 'modbusTcp', connection: { autoSunSpec: true, minCommandIntervalMs: 0, ...options.connection },
  }, { id: 'sun', datapoints: [power], driverHints: { modbus: { sunSpecScanBases: [40000], sunSpecScanFunctionCodes: [3] } } }, {});
  const calls = [];
  driver.ensureConnected = async () => {};
  driver.client = { setID() {}, setTimeout() {}, close() {}, async readHoldingRegisters(address, length) {
    calls.push(address);
    if (address === (options.base ?? 40000)) return { data: (typeof options.signature === 'function' ? options.signature() : options.signature) ?? [0x5375, 0x6e53] };
    return read(address, length);
  } };
  t.after(() => driver.disconnect());
  return { driver, calls };
}

for (const [label, interrupted] of [
  ['temporary device failure', () => { throw Object.assign(new Error('Modbus exception 6: device busy'), { modbusCode: 6 }); }],
  ['short header', () => ({ data: [103] })],
  ['invalid end marker', () => ({ data: [0xffff, 12] })],
  ['missing header word', () => ({ data: [103, null] })],
]) {
  test('SunSpec polling recovers a later model after ' + label + ' without repeatedly scanning in the same interval', async t => {
    const now = Date.now.bind(Date);
    let advance = 0;
    t.mock.method(Date, 'now', () => now() + advance);
    let recovered = false;
    const { driver, calls } = fixture(t, address => {
      if (address === 40002) return { data: [1, 2] };
      if (address === 40006) return recovered ? { data: [103, 2] } : interrupted();
      if (address === 40008) return { data: [10548] };
      if (address === 40010) return { data: [0xffff, 0] };
      throw new Error('Unexpected register ' + address);
    });
    assert.deepEqual(await driver.readDatapoints([power]), {});
    const first = calls.length;
    recovered = true;
    assert.deepEqual(await driver.readDatapoints([power]), {});
    assert.equal(calls.length, first, 'no metadata reads during cooldown');
    advance = 61000;
    assert.deepEqual(await driver.readDatapoints([power]), { power: 10548 });
    calls.length = 0;
    assert.deepEqual(await driver.readDatapoints([power]), { power: 10548 });
    assert.deepEqual(calls, [40008], 'completed chain is reused for each later poll');
  });
}

test('a correctly terminated empty SunSpec chain is cached', async t => {
  const { driver, calls } = fixture(t, address => {
    assert.equal(address, 40002);
    return { data: [0xffff, 0] };
  });
  assert.deepEqual(await driver.readDatapoints([power]), {});
  assert.deepEqual(await driver.readDatapoints([power]), {});
  assert.deepEqual(calls, [40000, 40002]);
  assert.equal(await driver._maybeScanSunSpecModels(), true);
});

test('a verified model remains usable when the device omits the final header', async t => {
  const { driver, calls } = fixture(t, address => {
    if (address === 40002) return { data: [103, 1] };
    if (address === 40004) return { data: [8623] };
    throw Object.assign(new Error('Illegal data address'), { modbusCode: 2 });
  });
  assert.deepEqual(await driver.readDatapoints([power]), { power: 8623 });
  calls.length = 0;
  assert.deepEqual(await driver.readDatapoints([power]), { power: 8623 });
  assert.deepEqual(calls, [40004]);
});

test('concurrent SunSpec model scans read a single chain', async t => {
  const { driver, calls } = fixture(t, address => {
    assert.equal(address, 40002);
    return { data: [0xffff, 0] };
  });
  assert.deepEqual(await Promise.all([driver._maybeScanSunSpecModels(), driver._maybeScanSunSpecModels()]), [true, true]);
  assert.deepEqual(calls, [40000, 40002]);
});

test('a configured register offset keeps subsequent reads at the detected physical SunS base', async t => {
  const { driver, calls } = fixture(t, address => {
    if (address === 40003) return { data: [103, 1] };
    if (address === 40005) return { data: [4735] };
    if (address === 40006) return { data: [0xffff, 0] };
    throw new Error('Unexpected register ' + address);
  }, { connection: { addressOffset: 1 }, base: 40001 });
  assert.deepEqual(await driver.readDatapoints([power]), { power: 4735 });
  assert.deepEqual(calls, [40001, 40003, 40006, 40005]);
});

test('a device without SunS keeps its configured unit for static template datapoints', async t => {
  const { driver } = fixture(t, () => { throw new Error('Unexpected model read'); }, { connection: { unitId: 7 }, signature: [0, 0] });
  assert.equal(await driver._maybeDiscoverSunSpec(), false);
  assert.equal(driver.unitId, 7);
});

test('byte-swapped SunSpec stations use detected byte order for each of the two independent header fields', async t => {
  const { driver } = fixture(t, address => {
    if (address === 40002) return { data: [0x6700, 0x0100] };
    if (address === 40005) return { data: [0xffff, 0] };
    if (address === 40004) return { data: [0x3412] };
    throw new Error('Unexpected register ' + address);
  }, { signature: [0x7553, 0x536e] });
  assert.deepEqual(await driver.readDatapoints([power]), { power: 0x1234 });
});

test('a late SunS signature is rediscovered without reading arbitrary model registers while the station boots', async t => {
  const now = Date.now.bind(Date);
  let elapsed = 0;
  t.mock.method(Date, 'now', () => now() + elapsed);
  const { driver, calls } = fixture(t, address => {
    if (address === 40002) return { data: [103, 1] };
    if (address === 40004) return { data: [9745] };
    if (address === 40005) return { data: [0xffff, 0] };
    throw new Error('Unexpected register ' + address);
  }, { signature: () => elapsed ? [0x5375, 0x6e53] : [0, 0] });
  assert.deepEqual(await driver.readDatapoints([power]), {});
  assert.ok(calls.every(address => address === 40000));
  calls.length = 0;
  assert.deepEqual(await driver.readDatapoints([power]), {});
  assert.deepEqual(calls, []);
  elapsed = 61000;
  assert.deepEqual(await driver.readDatapoints([power]), { power: 9745 });
});

for (const boundary of ['disconnect', 'transport loss']) {
  test('a ' + boundary + ' invalidates the previous SunSpec target before dispatching a new write', async t => {
    const { driver } = fixture(t, address => {
      if (address === 40002) return { data: [103, 1] };
      if (address === 40005) return { data: [0xffff, 0] };
      if (address === 40004) return { data: [753] };
      throw new Error('Unexpected register ' + address);
    });
    assert.deepEqual(await driver.readDatapoints([power]), { power: 753 });
    if (boundary === 'disconnect') await driver.disconnect();
    else driver._markDisconnected(Object.assign(new Error('Connection reset'), { code: 'ECONNRESET' }));
    const writes = [];
    driver.client = { setID() {}, setTimeout() {}, close() {},
      async readHoldingRegisters(address) {
        return { data: address === 40000 ? [0x5375, 0x6e53] : [0xffff, 0] };
      },
      async writeRegister(address) { writes.push(address); },
    };
    const target = { ...power, rw: 'rw', source: { ...power.source, fc: 6 } };
    await assert.rejects(driver.writeDatapoint(target, 15), /Invalid Modbus address/);
    assert.deepEqual(writes, []);
    assert.deepEqual(await driver.readDatapoints([power]), {});
  });
}

test('point width is checked against the declared model payload for reads and actuator writes', async t => {
  const { driver } = fixture(t, address => {
    if (address === 40002) return { data: [103, 1] };
    return { data: [0xffff, 0] };
  });
  const writes = [];
  driver.client.writeRegisters = async address => { writes.push(address); };
  const wide = { ...power, source: { ...power.source, length: 2, dataType: 'uint32' } };
  const target = { ...wide, rw: 'rw', source: { ...wide.source, fc: 16 } };
  assert.deepEqual(await driver.readDatapoints([wide]), {});
  await assert.rejects(driver.writeDatapoint(target, 15), /Invalid Modbus address/);
  assert.deepEqual(writes, []);
});

test('a queued SunSpec write cannot reach a replacement socket with a previously resolved address', async t => {
  const { driver } = fixture(t, address => {
    if (address === 40002) return { data: [103, 1] };
    if (address === 40005) return { data: [0xffff, 0] };
    return { data: [1000] };
  });
  assert.deepEqual(await driver.readDatapoints([power]), { power: 1000 });
  const queued = Promise.withResolvers();
  const release = Promise.withResolvers();
  driver._ioQueue = release.promise;
  const enqueue = driver._mbWriteRegister.bind(driver);
  driver._mbWriteRegister = (...args) => { const operation = enqueue(...args); queued.resolve(); return operation; };
  const target = { ...power, rw: 'rw', source: { ...power.source, fc: 6 } };
  const pending = driver.writeDatapoint(target, 15);
  await queued.promise;
  await driver.disconnect();
  const writes = [];
  driver.client = { setID() {}, close() {}, async writeRegister(address) { writes.push(address); } };
  release.resolve();
  await assert.rejects(pending, { code: 'E_MODBUS_CONNECT_CANCELLED' });
  assert.deepEqual(writes, []);
});

test('a silent probe unit does not indefinitely hide a later SunSpec unit on reconnect', async t => {
  const { driver } = fixture(t, () => { throw new Error('Unexpected read'); }, { connection: { unitId: 7 } });
  const probed = [];
  function connection() {
    let uid;
    return { close() {}, setID(next) { uid = next; }, setTimeout() {},
      async readHoldingRegisters() {
        probed.push(uid);
        if (uid === 7) throw Object.assign(new Error('Timed out'), { errno: 'ETIMEDOUT' });
        return { data: [0x5375, 0x6e53] };
      },
    };
  }
  driver.client = connection();
  await assert.rejects(driver._maybeDiscoverSunSpec());
  driver.client = connection();
  assert.equal(await driver._maybeDiscoverSunSpec(), true);
  assert.deepEqual(probed, [7, 130]);
  assert.equal(driver.unitId, 130);
});
