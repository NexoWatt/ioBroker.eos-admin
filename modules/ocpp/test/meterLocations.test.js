'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { registerHandlers: register16 } = require('../ocpp/v16');
const { registerV2Handlers } = require('../ocpp/v2base');
const { StationTelemetry } = require('../ocpp/eos-contract');
const { extractEnergyImportRegisterWh } = require('../ocpp/common');

function station(protocol, declared = []) {
  const telemetry = new StationTelemetry(protocol, declared);
  const handlers = new Map(), written = new Map();
  const client = { identity: 'cp', handle(method, fn) { if (fn) handlers.set(method, fn); } };
  let deferred;
  const ctx = {
    config: { telemetryMaxAgeSec: 90 }, setStateFreshAsync: async (id, value) => written.set(id, value),
    states: {
      ensureMeasurementState: async (_id, name) => 'cp.measurements.' + name,
      ensureTextMeasurementState: async (_id, name) => 'cp.measurements.' + name,
      upsertEvseState: async () => {},
      pushTransactionEvent: async (_id, event) => telemetry.transaction(event),
    },
    runtime: {
      publishScopedMeter: async (_id, ...args) => telemetry.meter(...args),
      allowsSharedMeter: (_id, evse, connector) => telemetry.allowsSharedMeter(evse, connector),
      getMeterPhaseReport: (_id, evse, connector, tx) => telemetry.phaseReport(evse, connector, tx),
      noteStatus: async (_id, evse, connector, value, timestamp) => telemetry.status(evse, connector, value, timestamp),
    },
    defer(_id, _method, fn) { deferred = fn(); return true; },
  };
  const v16 = protocol === 'ocpp1.6';
  if (v16) register16(client, ctx); else registerV2Handlers(client, ctx, protocol);
  const at = Date.now() - 15000;
  const sample = (value, { measurand = 'Power.Active.Import', location = 'Outlet', phase, unit = 'W' } = {}) => ({
    measurand, location, phase, ...(v16 ? { value: String(value), unit } : { value, unitOfMeasure: { unit } }),
  });
  const frame = (sampledValue, offset = 0) => ({ sampledValue, timestamp: new Date(at + offset).toISOString() });
  const call = async (method, params) => { await handlers.get(method)({ params }); await deferred; };
  const meter = (frames, scope = 1) => call('MeterValues', { ...(v16 ? { connectorId: scope } : { evseId: scope }), meterValue: frames });
  const snapshot = () => telemetry.snapshot(Date.now(), 90000, 90000).result;
  return { at, call, frame, meter, sample, snapshot, telemetry, written, client, ctx };
}

test('1.6 routes a sole input meter to the standard W state and ages only the actual sample', async () => {
  const s = station('ocpp1.6', ['1:1']);
  const input = (watts, extra = {}) => s.sample(watts, { location: 'Inlet', ...extra });
  for (const offset of [0, 5000, 10000]) {
    await s.meter([s.frame([input('10.54758', { unit: 'kW' }), s.sample(235, { measurand: 'Voltage', unit: 'V' })], offset)]);
    const power = s.snapshot().powerW;
    assert.equal(power?.val, 10547.58);
    assert.equal(power.sourceAt, s.at + offset);
    assert.equal(power.source, 'single-inlet');
  }
  await s.meter([s.frame([input(999)], 5000), s.frame([input(0)], 10000)]);
  await s.meter([s.frame([input(500), input(501)], 11000)]);
  await s.meter([s.frame([input(9000, { phase: 'L1' }), input(-42), input(7000, { unit: 'Wh' })], 12000)]);
  assert.equal(s.snapshot().powerW.val, 10547.58);
  assert.equal(s.snapshot().powerW.sourceAt, s.at + 10000);
  assert.equal(s.telemetry.snapshot(s.at + 100001, 90000, 90000).result.powerW, undefined);
  await s.meter([s.frame([input(0)], 14000)]);
  assert.equal(s.snapshot().powerW.val, 0);
  assert.equal(s.snapshot().powerW.category, 'realtime');
});

test('1.6 input power is never summed across connectors or carried through idle', async () => {
  const s = station('ocpp1.6');
  const input = s.sample(10600, { location: 'Inlet' });
  await s.meter([s.frame([input])]);
  assert.equal(s.snapshot().powerW?.val, 10600);
  s.telemetry.status(1, 1, 'Available', new Date(s.at + 1000).toISOString());
  assert.equal(s.snapshot().powerW.val, 0);
  s.telemetry.status(1, 1, 'Charging', new Date(s.at + 2000).toISOString());
  assert.equal(s.snapshot().powerW, undefined);
  await s.meter([s.frame([input], 3000)]);
  await s.meter([s.frame([input], 4000)], 2);
  assert.equal(s.snapshot().powerW, undefined);
  await s.meter([s.frame([s.sample(3200)], 5000)]);
  await s.meter([s.frame([s.sample(4100)], 5000)], 2);
  assert.equal(s.snapshot().powerW.val, 7300);
});

test('1.6 invalid connector numbers never impersonate a station meter', async () => {
  const s = station('ocpp1.6');
  for (const connectorId of [undefined, null, false, '', 'bad', -1, 1.5]) {
    await s.call('MeterValues', { connectorId, meterValue: [s.frame([s.sample(9900)])] });
  }
  assert.equal(s.snapshot().powerW, undefined);
});

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(protocol + ' ignores queued and in-flight readings when the same station replaces its socket', async () => {
    for (const when of ['queued', 'during-setup', 'connected']) {
      const s = station(protocol, ['1:1']);
      let active = s.client;
      const replace = () => { active = { identity: s.client.identity }; };
      const inlet = [];
      s.ctx.runtime.getClient = () => active;
      s.ctx.runtime.publishReportedInletPower = async (_id, _port, watts) => inlet.push(watts);
      let queued;
      if (when === 'queued') s.ctx.defer = (_id, _label, fn) => { queued = fn; return true; };
      if (when === 'during-setup') s.ctx.states.ensureConnectorStructure = async () => { replace(); };
      await s.meter([s.frame([s.sample(2804), s.sample(2820, { location: 'Inlet' })])]);
      if (when === 'queued') { replace(); await queued(); }
      assert.equal(s.snapshot().powerW?.val, when === 'connected' ? 2804 : undefined, when);
      assert.deepEqual(inlet, protocol === 'ocpp1.6' && when === 'connected' ? [2820] : [], when);
      if (when !== 'connected') assert.equal(s.written.size, 0, when);
    }
  });

  test(protocol + ' a delayed final meter cannot stop the replacement session', async () => {
    const s = station(protocol, ['1:1']);
    let active = s.client;
    s.ctx.runtime.getClient = () => active;
    s.ctx.states.ensureConnectorStructure = async () => { active = { identity: s.client.identity }; };
    const events = [];
    s.ctx.states.pushTransactionEvent = async (_id, event) => events.push(event);
    const frame = s.frame([s.sample(2804)]);
    if (protocol === 'ocpp1.6') {
      await s.call('StopTransaction', { transactionId: 7, timestamp: frame.timestamp, meterStop: 5000, transactionData: [frame] });
    } else {
      await s.call('TransactionEvent', { eventType: 'Ended', evse: { id: 1, connectorId: 1 }, seqNo: 1,
        timestamp: frame.timestamp, transactionInfo: { transactionId: 'old' }, meterValue: [frame] });
    }
    assert.equal(s.snapshot().powerW, undefined);
    assert.equal(events.length, 0);
  });

  if (protocol !== 'ocpp1.6') {
    test(protocol + ' transaction metering retains the sender across the transaction write', async () => {
      const s = station(protocol, ['1:1']);
      let active = s.client;
      s.ctx.runtime.getClient = () => active;
      s.ctx.states.pushTransactionEvent = async () => { active = { identity: s.client.identity }; };
      const frame = s.frame([s.sample(2804)]);
      await s.call('TransactionEvent', { eventType: 'Started', evse: { id: 1, connectorId: 1 }, seqNo: 0,
        timestamp: frame.timestamp, transactionInfo: { transactionId: 'old', chargingState: 'Charging' }, meterValue: [frame] });
      assert.notEqual(active, s.client);
      assert.equal(s.snapshot().powerW, undefined);
      assert.equal(s.written.size, 0);
    });
  }

  test(protocol + ' switches between station and a single complete outlet import power by sample time', async () => {
    const s = station(protocol, ['1:1']);
    const meter = (scope, offset, readings) => s.meter([s.frame(readings, offset)], scope);
    const check = (val, offset, source) => {
      const power = s.snapshot().powerW;
      assert.equal(power.val, val);
      assert.equal(power.sourceAt, s.at + offset);
      assert.equal(power.source, source);
      assert.equal(power.category, 'realtime');
    };
    await meter(0, 0, [s.sample(2804)]);
    await meter(1, 1000, [s.sample(1400, { phase: 'L1' }), s.sample(1400, { phase: 'L2' })]);
    check(2804, 0, 'station-meter');
    await meter(1, 1000, [s.sample(1400, { phase: 'L3' })]);
    check(4200, 1000, 'single-outlet');
    await meter(0, 500, [s.sample(2900)]);
    check(4200, 1000, 'single-outlet');
    await meter(0, 1000, [s.sample(4210)]);
    check(4210, 1000, 'station-meter');
    await meter(1, 2000, [s.sample(0)]);
    check(0, 2000, 'single-outlet');
    await meter(0, 3000, [s.sample(3100)]);
    check(3100, 3000, 'station-meter');
    await meter(1, 3000, [s.sample(3200)]);
    check(3100, 3000, 'station-meter');
    assert.equal(s.telemetry.snapshot(s.at + 93001, 90000, 90000).result.powerW, undefined);
  });

  test(protocol + ' a partial or complete multi-port update cannot displace the station meter', async () => {
    const ports = protocol === 'ocpp1.6' ? ['1:1', '1:2'] : ['1:1', '2:1'];
    const s = station(protocol, ports);
    await s.meter([s.frame([s.sample(7200)])], 0);
    await s.meter([s.frame([s.sample(4200)], 1000)], 1);
    assert.equal(s.snapshot().powerW.val, 7200);
    await s.meter([s.frame([s.sample(3100)], 1000)], 2);
    assert.equal(s.snapshot().powerW.val, 7200);
    assert.equal(s.snapshot().powerW.sourceAt, s.at);
    assert.equal(s.telemetry.snapshot(s.at + 90001, 90000, 90000).result.powerW.val, 7300);
  });

  test(protocol + ' idle confirmation does not refresh or override the measured station zero', async () => {
    const s = station(protocol, ['1:1']);
    const timestamp = s.frame([]).timestamp;
    await s.call('StatusNotification', protocol === 'ocpp1.6'
      ? { connectorId: 1, timestamp, errorCode: 'NoError', status: 'Available' }
      : { connectorId: 1, evseId: 1, timestamp, connectorStatus: 'Available' });
    assert.equal(s.snapshot().powerW.category, 'safeZero');
    await s.meter([s.frame([s.sample(0)], 1000)], 0);
    await s.meter([s.frame([s.sample(232, { measurand: 'Voltage', unit: 'V' })], 2000)]);
    assert.equal(s.snapshot().powerW.category, 'realtime');
    assert.equal(s.snapshot().powerW.sourceAt, s.at + 1000);
    assert.equal(s.snapshot().powerW.source, 'station-meter');
    assert.equal(s.telemetry.snapshot(s.at + 91001, 90000, 90000, false).result.powerW, undefined);
  });

  test(protocol + ' keeps the latest usable outlet reading when a multi-port batch ends in a shared meter', async () => {
    const v16 = protocol === 'ocpp1.6';
    const ports = v16 ? ['1:1', '1:2'] : ['1:1', '2:1'];
    for (const phases of [false, true]) {
      const s = station(protocol, ports);
      s.telemetry.status(v16 ? 1 : 2, v16 ? 2 : 1, 'Available', s.frame([]).timestamp);
      const outlet = phases
        ? [3600, 3700, 3700].map((watts, i) => s.sample(watts, { phase: 'L' + (i + 1) }))
        : [s.sample(11, { unit: 'kW' })];
      await s.meter([s.frame(outlet), s.frame([s.sample(13000, { location: 'Body' }), s.sample(13500, { location: 'Inlet' })], 1000)]);
      assert.equal(s.snapshot().powerW?.val, 11000);
      assert.equal(s.snapshot().powerW.sourceAt, s.at);

      await s.meter([s.frame([s.sample(0)], 2000), s.frame([s.sample(13000, { location: 'Body' })], 3000)]);
      assert.equal(s.snapshot().powerW.val, 0);
      assert.equal(s.snapshot().powerW.sourceAt, s.at + 2000);
      await s.meter([s.frame([s.sample(14000, { location: 'Body' })], 4000)], 0);
      assert.equal(s.snapshot().powerW.val, 14000);
    }
    const single = station(protocol, ['1:1']);
    await single.meter([single.frame([single.sample(8000)]), single.frame([single.sample(11000, { location: 'Body' })], 1000)]);
    assert.equal(single.snapshot().powerW.val, 11000);
    assert.equal(single.snapshot().powerW.sourceAt, single.at + 1000);
  });

  test(protocol + ' accepts a real Body meter with live voltage and keeps newer partial samples separate', async () => {
    const s = station(protocol, ['1:1']);
    const body = (value, options = {}) => s.sample(value, { location: 'Body', ...options });
    const initial = s.frame([body(11, { unit: 'kW' }), body(1.2, { measurand: 'Energy.Active.Import.Register', unit: 'kWh' }),
      body(235.45, { measurand: 'Voltage', phase: 'L1', unit: 'V' })]);
    if (protocol === 'ocpp1.6') await s.meter([initial]);
    else await s.call('TransactionEvent', { eventType: 'Started', evse: { id: 1, connectorId: 1 }, seqNo: 0,
      timestamp: initial.timestamp, transactionInfo: { transactionId: 'live', chargingState: 'Charging' }, meterValue: [initial] });
    assert.equal(s.snapshot().powerW.val, 11000);
    assert.equal(s.snapshot().energyWh.val, 1200);
    assert.equal(s.written.get('cp.measurements.voltageVL1'), 235.45);
    await s.meter([initial, s.frame([body(3100, { phase: 'L1' })], 1000)]);
    assert.equal(s.snapshot().powerW.sourceAt, s.at);
    assert.equal(s.snapshot().powerWL1.val, 3100);
    await s.meter([s.frame([body(0)], 2000)]);
    assert.equal(s.snapshot().powerW.val, 0);
    assert.equal(s.snapshot().powerW.sourceAt, s.at + 2000);
  });

  test(protocol + ' resolves same-time competing locations and split unequal phases in either packet order', async () => {
    for (const reverse of [false, true]) {
      const s = station(protocol);
      const body = s.sample(9, { unit: 'kW', location: 'Body' });
      const outlet = [3600, 3700, 3750].map((watts, i) => s.sample(watts, { phase: 'L' + (i + 1) }));
      const packets = [[body], ...outlet.map(p => [p])];
      for (const packet of reverse ? packets.reverse() : packets) await s.meter([s.frame(packet)]);
      assert.equal(s.snapshot().powerW.val, 11050);
      assert.equal(s.snapshot().powerW.sourceAt, s.at);
      // An explicitly measured total at the preferred location takes precedence over its phases.
      await s.meter([s.frame([s.sample(0)])]);
      await s.meter([s.frame([...outlet, body])]);
      assert.equal(s.snapshot().powerW.val, 0);
      const together = station(protocol);
      const values = reverse ? [...outlet, body] : [body, ...outlet];
      await together.meter([together.frame(values)]);
      assert.equal(together.snapshot().powerW.val, 11050);
      // The first packet contains two different physical meters. Preserve its
      // body L1 candidate if only the other body phases arrive in a later RPC.
      const competing = station(protocol);
      const first = [competing.sample(3400, { phase: 'L1', location: 'Body' }), competing.sample(100, { phase: 'L2' })];
      const last = [competing.sample(3500, { phase: 'L2', location: 'Body' }), competing.sample(3600, { phase: 'L3', location: 'Body' })];
      for (const packet of reverse ? [last, first] : [first, last]) await competing.meter([competing.frame(packet)]);
      assert.equal(competing.snapshot().powerW.val, 10500);
    }
  });

  test(protocol + ' never sums a shared meter twice or combines different locations or timestamps', async () => {
    const ports = protocol === 'ocpp1.6' ? ['1:1', '1:2'] : ['1:1', '2:1'];
    const s = station(protocol, ports);
    const shared = s.frame([s.sample(11, { unit: 'kW', location: 'Body' })]);
    await s.meter([shared], 1); await s.meter([shared], 2);
    assert.equal(s.snapshot().powerW, undefined);
    await s.meter([shared], 0);
    assert.equal(s.snapshot().powerW.val, 11000);

    const one = station(protocol);
    const part = (phase, location) => one.sample(3600, { phase, location });
    await one.meter([one.frame([part('L1', 'Body'), part('L2', 'Outlet')])]);
    await one.meter([one.frame([part('L3', 'Outlet')])]);
    assert.equal(one.snapshot().powerW, undefined);
    await one.meter([one.frame([part('L1', 'Outlet')], 1)]);
    assert.equal(one.snapshot().powerW, undefined);
    const apparent = one.sample(11000, { unit: 'VA', measurand: 'Power.Apparent.Import' });
    const offered = one.sample(11000, { measurand: 'Power.Offered' });
    await one.meter([one.frame([apparent, offered], 2)]);
    assert.equal(one.snapshot().powerW, undefined);
  });
}

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(protocol + ' holds timestamped idle against older power and partial phases, accepts an equal-time real reading', async () => {
    const s = station(protocol, ['1:1']);
    const idle = new Date(s.at + 1000).toISOString();
    await s.call('StatusNotification', protocol === 'ocpp1.6'
      ? { connectorId: 1, timestamp: idle, errorCode: 'NoError', status: 'Available' }
      : { connectorId: 1, evseId: 1, timestamp: idle, connectorStatus: 'Available' });
    const beforeIdle = s.frame([s.sample(11000), s.sample(11000, { phase: 'L1' }),
      s.sample(40, { measurand: 'Energy.Active.Import.Register', unit: 'Wh' })]);
    await s.meter([beforeIdle]);
    assert.equal(s.snapshot().powerW.val, 0);
    assert.equal(s.snapshot().powerW.category, 'safeZero');
    assert.equal(s.snapshot().energyWh.val, 40);
    assert.equal(s.telemetry.phaseGroups.size, 0);
    await s.meter([beforeIdle], 0);
    assert.equal(s.snapshot().powerW.category, 'safeZero');
    s.telemetry.status(1, 1, protocol === 'ocpp1.6' ? 'Charging' : 'Occupied', new Date(s.at + 1250).toISOString());
    await s.meter([beforeIdle]);
    assert.equal(s.snapshot().powerW, undefined);
    await s.meter([s.frame([s.sample(8000)], 1000)]);
    assert.equal(s.snapshot().powerW.val, 8000);
    assert.equal(s.snapshot().powerW.sourceAt, s.at + 1000);
    await s.meter([s.frame([s.sample(11000)], 1500)]);
    assert.equal(s.snapshot().powerW.val, 11000);
  });
  test(protocol + ' applies idle evidence per scope and resets station-wide assumptions when another outlet is discovered', async () => {
    const s = station(protocol), date = new Date(s.at + 1000).toISOString();
    s.telemetry.status(1, 1, 'Available', date);
    const earlier = s.frame([s.sample(4200)]);
    await s.meter([earlier], 2);
    assert.equal(s.snapshot().powerW.val, 4200);
    await s.meter([s.frame([s.sample(4500)])], 0);
    assert.equal(s.snapshot().powerW.val, 4500);
    const second = protocol === 'ocpp1.6' ? [1, 2] : [2, 1];
    s.telemetry.status(...second, 'Available', new Date(s.at + 2000).toISOString());
    await s.meter([earlier], 0);
    assert.equal(s.snapshot().powerW.category, 'safeZero');
    const restarted = station(protocol);
    await restarted.meter([earlier]);
    assert.equal(restarted.snapshot().powerW.val, 4200);
  });
}

test('confirmed end of one transaction fences earlier live power and preserves the ending energy counter', () => {
  const s = station('ocpp2.0.1', ['1:1']);
  const start = { type: 'Start', txId: 'old', evseId: 1, connectorId: 1, seqNo: 0,
    ts: new Date(s.at).toISOString(), chargingState: 'Charging' };
  s.telemetry.transaction(start);
  s.telemetry.transaction({ ...start, type: 'Stop', seqNo: 1, ts: new Date(s.at + 1300).toISOString() });
  s.telemetry.meter(1, 0, { powerW: { val: 11000 }, energyWh: { val: 32000 } }, Date.now(), s.at + 100);
  assert.equal(s.snapshot().powerW.category, 'safeZero');
  assert.equal(s.snapshot().energyWh.val, 32000);
  s.telemetry.transaction({ ...start, txId: 'new', ts: new Date(s.at + 1400).toISOString() });
  s.telemetry.meter(1, 0, { powerW: { val: 11000 } }, Date.now(), s.at + 200);
  assert.equal(s.snapshot().powerW, undefined);
  s.telemetry.meter(1, 0, { powerW: { val: 7000 } }, Date.now(), s.at + 1600);
  assert.equal(s.snapshot().powerW.val, 7000);
});

test('a transaction meter register must be a raw, whole-meter electrical energy reading', () => {
  const data = [{ sampledValue: [
    { value: '800', format: 'SignedData', unit: 'Wh' },
    { value: '350', phase: 'L1', unit: 'Wh' },
    { value: '123', unit: 'W' },
    { value: '2', unit: 'kWh' },
  ] }];
  assert.equal(extractEnergyImportRegisterWh(data, 'ocpp1.6'), 2000);
});

for (const protocol of ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1']) {
  test(protocol + ' keeps the compact temperature in Celsius across unit changes', async () => {
    const s = station(protocol);
    const key = 'cp.measurements.temperatureC';
    const readings = [[68, 'Fahrenheit', 20], [273.15, 'K', 0], [-4, 'Celsius', -4], [11, 'Celcius', 11]];
    for (const [value, unit, expected] of readings) {
      await s.meter([s.frame([s.sample(value, { measurand: 'Temperature', unit })])]);
      assert.equal(s.written.get(key), expected);
    }
    await s.meter([s.frame([s.sample(125, { measurand: 'Temperature', unit: 'W' })])]);
    assert.equal(s.written.get(key), 11);
  });

  test(protocol + ' preserves the physical unit of each named meter and accepts vendor measurements', async () => {
    const s = station(protocol);
    const cases = [
      ['Frequency', 'Hz', 50, 'frequencyHz', 50],
      ['RPM', 'rpm', 1500, 'fanRpm', 1500],
      ['Power.Reactive.Import', 'kvar', 2, 'reactivePowerVar', 2000],
      ['Energy.Reactive.Import.Register', 'kvarh', 3, 'reactiveEnergyVarh', 3000],
      ['Power.Apparent.Import', 'kVA', 4, 'apparentPowerVA', 4000],
      ['Energy.Apparent.Import', 'kVAh', 5, 'apparentEnergyVAh', 5000],
      ['Display.RemainingTimeToTargetSOC', 's', 60, 'remainingTimeToTargetSocSec', 60],
    ];
    await s.meter([s.frame(cases.map(([measurand, unit, value]) => s.sample(value, { measurand, unit })))]);
    await s.meter([s.frame(cases.map(([measurand]) => s.sample(999, { measurand, unit: 'W' })), 500)]);
    for (const [measurand, , , key, expected] of cases) {
      assert.equal(s.written.get('cp.measurements.' + key), expected, measurand);
    }

    await s.meter([s.frame([
      s.sample(77, { measurand: 'Vendor.Sound', unit: 'dB' }),
      s.sample(10.54758, { unit: 'kW' }),
    ])]);
    await s.meter([s.frame([s.sample(11, { unit: 'A' })], 500)]);
    assert.equal(s.written.get('cp.measurements.extra_Vendor_Sound'), 77);
    assert.equal(s.snapshot().powerW.val, 10547.58);
    assert.equal(s.snapshot().powerW.sourceAt, s.at);
  });

  test(protocol + ' keeps power factor dimensionless', async () => {
    const s = station(protocol);
    const key = 'cp.measurements.powerFactor';
    const omitted = protocol === 'ocpp1.6' ? { value: '0.95' } : { value: 0.95 };
    await s.meter([s.frame([{ measurand: 'Power.Factor', ...omitted }])]);
    assert.equal(s.written.get(key), 0.95);
    await s.meter([s.frame([s.sample(90, { measurand: 'Power.Factor', unit: 'Percent' })], 500)]);
    assert.equal(s.written.get(key), 0.9);
    await s.meter([s.frame([s.sample(42, { measurand: 'Power.Factor', unit: 'W' })], 1000)]);
    assert.equal(s.written.get(key), 0.9);
  });
}
