'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DeviceRuntime } = require('../lib/deviceRuntime');
const { ModbusDriver } = require('../lib/drivers/modbus');
const { templates } = require('../lib/templates.json');

const adapter = { log:{ info() {}, warn() {}, error() {}, debug() {} } };

// Each synthetic SunSpec model has space for the sampled value. The common
// Modbus driver performs its normal discovery, grouping, decoding and scaling.
function simulatedRegisters(points) {
  const modelIds = new Set(points.map(dp => (dp.source.read ?? dp.source).sunspecModel).filter(Number.isInteger));
  const words = new Map();
  if (modelIds.size) {
    words.set(40000, 0x5375);
    words.set(40001, 0x6e53);
    let header = 40002;
    for (const id of modelIds) {
      words.set(header, id);
      words.set(header + 1, 180);
      header += 182;
    }
    words.set(header, 65535);
    words.set(header + 1, 0);
  }
  return (start, length) => ({ data:Array.from({ length }, (_, i) => words.get(start + i) ?? 1) });
}

test('every catalogue profile using the common Modbus driver decodes a typed sample', async () => {
  for (const profile of templates) {
    const protocol = profile.protocols.find(item => item.startsWith('modbus'));
    if (!protocol) continue;
    const config = { id:'catalogue', protocol, templateId:profile.id, connection:{ path:'/dev/null', minCommandIntervalMs:0 } };
    const driver = new DeviceRuntime(adapter, config, profile, {})._createDriver();
    try {
      // Deye, VARTA and MIRA handle their own transport/poll sequence and have
      // dedicated manufacturer test suites.
      if (driver.constructor !== ModbusDriver) continue;
      const points = profile.datapoints.filter(dp => {
        const source = dp.source?.read ?? dp.source;
        return dp.rw !== 'wo' && dp.source?.kind === 'modbus' && [1, 2, 3, 4].includes(source.fc)
          && dp.source.poll !== false && source.poll !== false && !source.disabled;
      });
      const sample = points.find(dp => dp.type === 'number' && !(dp.source.read ?? dp.source).scaleFactorRef) ?? points[0];
      assert.ok(sample, profile.id);
      const readRegisters = simulatedRegisters(points);
      let reads = 0;
      driver.ensureConnected = async () => {};
      driver._mbReadHoldingRegisters = driver._mbReadInputRegisters = async (start, length) => {
        reads++;
        return readRegisters(start, length);
      };
      driver._mbReadCoils = driver._mbReadDiscreteInputs = async (_start, length) => {
        reads++;
        return { data:Array(length).fill(true) };
      };
      const result = await driver.readDatapoints([sample]);
      assert.ok(reads > 0, profile.id);
      assert.equal(typeof result[sample.id], sample.type, profile.id);
      if (sample.type === 'number') assert.ok(Number.isFinite(result[sample.id]), profile.id);
    } finally { await driver.disconnect(); }
  }
});
