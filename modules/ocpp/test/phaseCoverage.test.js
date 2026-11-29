'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { StationTelemetry } = require('../ocpp/eos-contract');
const { registerV2Handlers } = require('../ocpp/v2base');

for (const protocol of ['ocpp2.0.1', 'ocpp2.1']) {
  test(`${protocol} electric phase totals follow fresh transaction evidence on the same EVSE`, async t => {
    let now = 1700000000000;
    t.mock.method(Date, 'now', () => now);
    const handlers = new Map();
    const directWrites = new Map();
    const station = new StationTelemetry(protocol, ['1:1']);
    const writes = [];
    let work;
    registerV2Handlers({ identity: 'cp', handle(method, fn) { if (fn) handlers.set(method, fn); } }, {
      config: { telemetryMaxAgeSec: 15 },
      states: {
        ensureConnectorStructure: async () => null,
        ensureMeasurementState: async (id, key) => `${id}.measurements.${key}`,
        ensureTextMeasurementState: async (id, key) => `${id}.measurements.${key}`,
        pushTransactionEvent: async (_id, event) => station.transaction(event),
      },
      setStateFreshAsync: async (id, value) => { directWrites.set(id, value); },
      runtime: {
        getMeterPhaseReport: (_id, evse, connector, tx) => station.phaseReport(evse, connector, tx),
        async publishScopedMeter(_id, evse, connector, values, at, sourceAt) {
          writes.push(values);
          station.meter(evse, connector, values, at, sourceAt);
        },
      },
      defer(_id, _label, task) { work = task(); return true; },
    }, protocol);

    const metric = (value, phase) => ({ measurand: 'Power.Active.Import', value, phase, unitOfMeasure: { unit: 'W' } });
    const frame = (values, at = now) => [{ timestamp: new Date(at).toISOString(), sampledValue: values }];
    async function call(handler, params) {
      await handlers.get(handler)({ params });
      await work;
    }
    async function transaction(id, eventType, seqNo, count, values) {
      await call('TransactionEvent', { transactionInfo: { transactionId: id, chargingState: 'Charging' },
        eventType, seqNo, timestamp: new Date(now).toISOString(), evse: { id: 1, connectorId: 1 },
        numberOfPhasesUsed: count, meterValue: values && frame(values) });
    }
    async function read(values, at = now, evseId = 1) {
      await call('MeterValues', { evseId, meterValue: frame(values, at) });
      return writes.at(-1);
    }

    await transaction('A', 'Started', 1, 3, [metric(3600, 'L1'), metric(3600, 'L2'), metric(3600, 'L3')]);
    const original = writes.at(-1).powerW;
    assert.equal(original.val, 10800);
    now += 1000;
    const partial = await read([metric(3500, 'L1')]);
    assert.equal(partial.powerW, undefined);
    assert.equal(partial.powerWL1.val, 3500);
    assert.equal(station.snapshot(now, 15000, 15000).result.powerW.sourceAt, original.sourceAt);
    assert.equal(directWrites.get('cp.transactions.numberPhases'), 3);
    assert.equal((await read([metric(9000), metric(3500, 'L1')])).powerW.val, 9000);
    now += 16000;
    assert.equal((await read([metric(3550, 'L1')])).powerW, undefined);
    assert.equal(station.snapshot(now, 15000, 15000).result.powerW, undefined);
    assert.equal(station.phaseReport(2, 0), undefined);
    await transaction('A', 'Ended', 2, undefined);
    assert.equal(station.phaseReport(1, 1), undefined);
    now += 1000;
    await transaction('B', 'Started', 1, 1, [metric(0, 'L1')]);
    assert.equal(writes.at(-1).powerW.val, 0);
    now += 1000;
    assert.equal((await read([metric(3200, 'L1')])).powerW.val, 3200);
    assert.equal((await read([metric(4000, 'L1')], now - 2000)).powerW, undefined);
  });
}
