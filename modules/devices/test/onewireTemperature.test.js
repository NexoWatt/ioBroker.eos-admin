'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { OneWireDriver } = require('../lib/drivers/onewire');
const { templates } = require('../lib/templates.json');

test('DS18B20 profile accepts only complete CRC-confirmed temperatures and recovers after sensor removal', async t => {
  const template = templates.find(item => item.id === 'io.onewire.OneWireDs18b20Temperature.V1');
  const basePath = await fs.mkdtemp(path.join(os.tmpdir(), 'eos-w1-test-'));
  t.after(() => fs.rm(basePath, { recursive: true, force: true }));
  const sensorId = '28-000000000001';
  const dir = path.join(basePath, sensorId);
  const file = path.join(dir, 'w1_slave');
  await fs.mkdir(dir);
  const driver = new OneWireDriver({}, { id: 'sensor', connection: { basePath, sensorId } }, template);
  const read = async () => (await driver.readDatapoints(template.datapoints)).temperature;
  const write = (crc, value) => fs.writeFile(file,
    '4d 01 4b 46 7f ff 0c 10 7a : crc=7a ' + crc + '\n4d 01 4b 46 7f ff 0c 10 7a t=' + value + '\n');
  await write('YES', '20625');
  assert.equal(await read(), 20.625);
  await write('NO', '20625');
  assert.equal(await read(), null);
  await write('YES', '20x');
  assert.equal(await read(), null);
  await fs.unlink(file);
  assert.equal(await read(), null);
  await write('YES', '-5125');
  assert.equal(await read(), -5.125);
  await write('YES', '0');
  assert.equal(await read(), 0);
  await driver.disconnect();
});
