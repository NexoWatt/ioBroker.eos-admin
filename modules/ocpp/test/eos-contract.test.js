'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {StationTelemetry,normalizeEosLimit,shouldSendLimit,scopeKey}=require('../ocpp/eos-contract');
const sample=(val,category='realtime')=>({val,category});
const now=Date.now(), ttl=90000;
test('a station-wide available timestamp covers each actual port and survives only uncontradicted idle', () => {
  const base = Date.now() - 15000;
  const iso = offset => new Date(base + offset).toISOString();
  const t = new StationTelemetry('ocpp1.6', ['1:1', '1:2']);
  const available = () => t.availableIdleSinceMs(base);
  t.status(1, 0, 'Available', iso(100));
  t.status(1, 1, 'Available', iso(200));
  assert.equal(available(), 0);
  t.status(1, 2, 'SuspendedEV', iso(300));
  assert.equal(available(), 0);
  t.status(1, 2, 'Available', iso(400));
  assert.equal(available(), base + 400);
  t.meter(1, 2, { currentA: sample(15) }, base + 600, base + 500);
  t.status(1, 2, 'Available', iso(450));
  assert.equal(available(), 0);
  t.status(1, 2, 'Available', iso(500));
  assert.equal(available(), 0);
  t.status(1, 2, 'Available', iso(700));
  assert.equal(available(), base + 700);
  t.transaction({ type: 'Start', txId: 'live', evseId: 1, connectorId: 2, ts: iso(800) });
  t.status(1, 2, 'Available', iso(900));
  assert.equal(available(), 0);
  t.transaction({ type: 'Stop', txId: 'live', evseId: 1, connectorId: 2, ts: iso(1000) });
  assert.equal(available(), 0);
  t.status(1, 2, 'Available', iso(1100));
  assert.equal(available(), base + 1100);
  t.status(1, 2, 'Faulted', iso(1200));
  t.status(1, 2, 'Available', iso(1150));
  assert.equal(available(), 0);
  t.status(1, 2, 'Available');
  assert.equal(available(), 0);
  t.status(1, 2, 'Available', iso(1300));
  assert.equal(available(), base + 1300);
  t.status(1, 3, 'Available', iso(1400));
  assert.equal(available(), 0, 'the charger disclosed a port beyond its commissioned inventory');
});
test('a late undated OCPP 1.6 frame uses ingress time and cannot override newer flow or a new connection', () => {
  const t = new StationTelemetry('ocpp1.6', ['1:1']);
  const start = Date.now() - 10000;
  t.meter(1, 1, { powerW: sample(4200) }, start + 3000, start + 2000);
  t.status(1, 1, 'Available', undefined, start + 1000);
  assert.equal(t.availableIdleSinceMs(start), 0);
  t.status(1, 1, 'Available', undefined, start + 4000);
  assert.equal(t.availableIdleSinceMs(start), start + 4000);
  assert.equal(t.availableIdleSinceMs(start + 4500), 0);
  t.status(1, 1, 'Available', 'bad-date', start + 5000);
  assert.equal(t.availableIdleSinceMs(start), 0);
});
test('an EVSE without any known physical port blocks station availability after its transaction ends', () => {
  const start = Date.now() - 20000;
  const t = new StationTelemetry('ocpp2.0.1');
  t.status(1, 1, 'Available', new Date(start + 1000).toISOString());
  assert.equal(t.availableIdleSinceMs(start), start + 1000);
  t.transaction({ type: 'Stop', evseId: 2, connectorId: 0, txId: 'done', ts: new Date(start + 2000).toISOString() });
  assert.equal(t.availableIdleSinceMs(start), 0);
  t.status(2, 1, 'Available', new Date(start + 3000).toISOString());
  assert.equal(t.availableIdleSinceMs(start), start + 3000);
});
test('EOS cap never exceeds requested W; zero is a real limit; DC values not raised',()=>{
  for(const v of [0,50,500,1380,4200,11000])assert.equal(normalizeEosLimit(v,'W',3).effectiveLimit,v);
  assert.equal(normalizeEosLimit(5,'A',1).effectiveLimit,0);
  assert.throws(()=>normalizeEosLimit(null,'W',3)); assert.throws(()=>normalizeEosLimit(-1,'W',3));
  const p=normalizeEosLimit(4000,'W',3);assert.equal(shouldSendLimit(p,normalizeEosLimit(3999,'W',3)),true);assert.equal(shouldSendLimit(p,normalizeEosLimit(4050,'W',3)),false);
});
test('zero minimum is retained and explicitly uses the AC default until the operator specifies a device minimum', () => {
  const {validateConfig} = require('../index');
  const zero = validateConfig({minimumChargingCurrentA:0});
  const restored = validateConfig(JSON.parse(JSON.stringify(zero)));
  assert.equal(restored.minimumChargingCurrentA, 0);
  const result = normalizeEosLimit(1000, 'A', 1, restored);
  assert.equal(result.effectiveLimit, 0);
  assert.equal(result.reason, 'below-automatic-ac-minimum-paused');
  assert.equal(normalizeEosLimit(1518, 'A', 1, restored).effectiveLimit, 6);
  assert.equal(normalizeEosLimit(0, 'A', 1, restored).reason, 'explicit-zero-ceiling');
  assert.equal(normalizeEosLimit(1000, 'W', 1, restored).effectiveLimitW, 1000);
  const limits = validateConfig({minimumChargingCurrentA:10});
  assert.equal(normalizeEosLimit(2500, 'A', 1, limits).effectiveLimit, 0);
  assert.equal(normalizeEosLimit(2530, 'A', 1, limits).effectiveLimit, 10);
  assert.equal(normalizeEosLimit(1000, 'A', 1, validateConfig({minimumChargingCurrentA:3})).effectiveLimit, 3.9);
});
test('declared two-connector station never treats a partial measurement as total',()=>{
  const t=new StationTelemetry('ocpp1.6',['1:1','1:2']);
  t.meter(1,1,{powerW:sample(4200)},now,now);assert.equal(t.snapshot(now,ttl,ttl).result.powerW,undefined);
  t.meter(1,2,{powerW:sample(3000)},now,now);assert.equal(t.snapshot(now,ttl,ttl).result.powerW.val,7200);
  t.status(1,2,'Available');assert.equal(t.snapshot(now,ttl,ttl).result.powerW.val,4200);
  t.status(1,1,'Available');assert.equal(t.snapshot(now,ttl,ttl).result.powerW.val,0);
});
test('EVSE zero is station total; alternative connectors on one EVSE are not added',()=>{
  const t=new StationTelemetry('ocpp2.0.1',['1:1','1:2','2:1']);assert.equal(scopeKey('ocpp2.1',0,0),'station');
  t.meter(1,0,{powerW:sample(2000)},now,now);t.meter(2,0,{powerW:sample(3000)},now,now);
  assert.equal(t.snapshot(now,ttl,ttl).result.powerW.val,5000);
  t.meter(0,0,{powerW:sample(5100)},now,now);assert.equal(t.snapshot(now,ttl,ttl).result.powerW.val,5100);
  assert.equal(t.snapshot(now+ttl+1,ttl,ttl).result.powerW,undefined);
});
test('per-outlet transaction stop does not stop another charging transaction',()=>{
  const t=new StationTelemetry('ocpp1.6',['1:1','1:2']);
  t.transaction({type:'Start',txId:'a',evseId:1,connectorId:1,chargingState:'Charging'});
  t.transaction({type:'Start',txId:'b',evseId:1,connectorId:2,chargingState:'Charging'});
  t.transaction({type:'Stop',txId:'b',evseId:1,connectorId:2,chargingState:'Idle'});
  assert.equal(t.snapshot(now,ttl,ttl).active,true);
  t.transaction({type:'Stop',txId:'wrong',evseId:1,connectorId:1,chargingState:'Idle'});assert.equal(t.snapshot(now,ttl,ttl).active,true);
});
for (const protocol of ['ocpp2.0.1', 'ocpp2.1']) {
  test(`${protocol}: omitted chargingState belongs only to the same active transaction`, () => {
    for (const oldState of ['SuspendedEV', 'Charging']) {
      const telemetry = new StationTelemetry(protocol, ['1:1']);
      const snapshot = () => telemetry.snapshot(now, ttl, ttl);
      const event = (type, txId, seqNo, state) => telemetry.transaction({
        type, txId, seqNo, evseId: 1, connectorId: 1, chargingState: state,
      });
      event('Start', 'first', 0, oldState);
      event('Update', 'first', 1);
      assert.equal(snapshot().chargingState, oldState);
      event('Stop', 'first', 2);
      assert.equal(snapshot().active, false);
      assert.equal(snapshot().chargingState, 'Idle');
      event('Update', 'first', 3, 'Charging');
      assert.equal(snapshot().active, false, 'a delayed update cannot reopen the ended session');
      event('Start', 'second', 0);
      assert.equal(snapshot().active, true);
      assert.equal(snapshot().chargingState, '', 'the new session has not reported a charging state');
      event('Stop', 'first', 3, 'SuspendedEV');
      assert.equal(snapshot().active, true, 'late event from the old transaction is ignored');
      event('Update', 'second', 1, 'SuspendedEV');
      event('Update', 'second', 2);
      assert.equal(snapshot().chargingState, 'SuspendedEV', 'a pause in the current session is retained');
    }
  });
}
test('old and repeated source timestamps do not renew samples',()=>{
  const t=new StationTelemetry('ocpp1.6',['1:1']);t.meter(1,1,{powerW:sample(5000)},now,now);
  t.meter(1,1,{powerW:sample(9000)},now+500,now-100);assert.equal(t.snapshot(now+500,ttl,ttl).result.powerW.val,5000);
  t.meter(1,1,{powerW:sample(5000)},now+800,now);assert.equal(t.snapshot(now+800,ttl,ttl).result.powerW.at,now);
});
test('vehicle SOC not assigned to wrong vehicle and clears on Available',()=>{
  const t=new StationTelemetry('ocpp2.1',['1:1']);t.meter(1,0,{socPercent:sample(80,'soc')},now,now);assert.equal(t.snapshot(now,ttl,ttl).result.socPercent.val,80);
  t.status(1,1,'Available');assert.equal(t.snapshot(now,ttl,ttl).result.socPercent,undefined);
  t.status(2,1,'Occupied');t.meter(2,0,{socPercent:sample(40,'soc')},now,now);assert.equal(t.snapshot(now,ttl,ttl).result.socPercent,undefined);
});

test('unknown EVSE invalidates commissioned topology, even with a station meter',()=>{
  const t=new StationTelemetry('ocpp2.1',['1:1']);
  t.meter(0,0,{powerW:sample(4000)},now,now);
  t.meter(2,0,{powerW:sample(2000)},now,now);
  assert.equal(t.snapshot(now,ttl,ttl).result.powerW,undefined);
  assert.equal(t.snapshot(now,ttl,ttl).topologySource,'inventory-mismatch');
});
test('SoC does not leak between different EVSEs',()=>{
  const t=new StationTelemetry('ocpp2.1',['1:1','2:1']);
  t.meter(1,1,{socPercent:sample(70,'soc')},now,now);
  assert.equal(t.snapshot(now,ttl,ttl).result.socPercent,undefined);
});
test('real MeterValues handler normalizes kW and multiplier and rejects old samples',async()=>{
  const {applyMeterValues}=require('../ocpp/common');
  const received=[];
  const ctx={config:{connectorDetails:false},states:{ensureStructure:async()=>{},ensureConnectorStructure:async()=>null,ensureMeasurementState:async(id,k)=>`${id}.measurements.${k}`,ensureTextMeasurementState:async(id,k)=>`${id}.measurements.${k}`},setStateFreshAsync:async()=>{},runtime:{publishScopedMeter:async(...args)=>received.push(args)}};
  const at=new Date().toISOString();
  await applyMeterValues(ctx,'cp',1,0,[{timestamp:at,sampledValue:[{measurand:'Power.Active.Import',value:7.2,unitOfMeasure:{unit:'kW'}},{measurand:'SoC',value:43,unitOfMeasure:{unit:'Percent'}}]}],'ocpp2.1');
  assert.equal(received.length,1);assert.equal(received[0][3].powerW.val,7200);
  await applyMeterValues(ctx,'cp',1,0,[{timestamp:new Date(Date.now()-300000).toISOString(),sampledValue:[{measurand:'Power.Active.Import',value:5,unitOfMeasure:{unit:'kW'}}]}],'ocpp2.1');
  assert.equal(received.length,1);
});

test('a mixed MeterValues call keeps the fresh 11 kW at its source time when later frames contain only counters', async () => {
  const { applyMeterValues } = require('../ocpp/common');
  const received = [];
  const telemetry = new StationTelemetry('ocpp1.6', ['1:1']);
  const ctx = {
    config: { telemetryMaxAgeSec: 90 },
    states: {
      ensureMeasurementState: async (id, key) => `${id}.measurements.${key}`,
      ensureTextMeasurementState: async (id, key) => `${id}.measurements.${key}`,
    },
    setStateFreshAsync: async () => {},
    runtime: { publishScopedMeter: async (_id, evse, connector, values, at, sourceAt) => {
      received.push(values);
      telemetry.meter(evse, connector, values, at, sourceAt);
    } },
  };
  const receivedAt = Date.now();
  const time = offset => new Date(receivedAt + offset).toISOString();
  const power = (phase, value) => ({ measurand: 'Power.Active.Import', value, phase, unit: 'W' });
  await applyMeterValues(ctx, 'cp', 1, 1, [
    { timestamp: time(-1000), sampledValue: [{ value: '60000', unit: 'Wh' }] },
    { timestamp: time(-5000), sampledValue: [power('L1', '3600'), power('L2', '3700'), power('L3', '3700')] },
    { timestamp: time(-120000), sampledValue: [power(undefined, '0')] },
    { timestamp: time(-9000), sampledValue: [power(undefined, '4200')] },
    { timestamp: time(-1000), sampledValue: [
      { measurand: 'Power.Active.Import', value: '22', unit: 'Wh' },
      { measurand: 'Power.Active.Import', value: false, unit: 'W' },
      { measurand: 'Power.Active.Import', value: '4', multiplier: true, unit: 'W' },
    ] },
  ], 'ocpp1.6');
  assert.equal(received.length, 1);
  const first = telemetry.snapshot(receivedAt, ttl, ttl);
  assert.equal(first.result.energyWh.val, 60000);
  assert.equal(first.result.powerW?.val, 11000);
  assert.equal(first.result.powerW.sourceAt, receivedAt - 5000);
  assert.equal(first.result.powerW.source, 'single-outlet');
  assert.equal(telemetry.snapshot(receivedAt + ttl - 4999, ttl, ttl).result.powerW, undefined);
  assert.equal(telemetry.snapshot(receivedAt + ttl, ttl, ttl).result.energyWh.val, 60000);
});
