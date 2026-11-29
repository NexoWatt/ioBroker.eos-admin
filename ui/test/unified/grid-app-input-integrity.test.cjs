'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { MeshMicrogridModule } = require('../../ems/modules/mesh-microgrid');
const { PeakShavingModule } = require('../../ems/modules/peak-shaving');
const { Para14aModule } = require('../../ems/modules/para14a');
const { resolvePara14aSignal } = require('../../lib/ts-mirrors/ems/para14a/para14a-constraint');
const { NetOperatorInterfaceModule } = require('../../ems/modules/netoperator-interface');
const { buildCanonicalSnapshot, canonicalValue } = require('../../ems/services/netoperator-canonical-model');

test('Mesh reports the measured flow of a storage node once and retains unknown readings', () => {
    let power = 2500;
    const mesh = new MeshMicrogridModule({ config: {} }, { getNumber: key => key.endsWith('.powerW') ? power : null });
    const storage = { id: 'house', enabled: true, role: 'storage' };
    const exportRow = mesh._nodeSnapshot(storage);
    assert.equal(exportRow.intent.availablePowerW, 2500);
    assert.equal(exportRow.generationW, 2500);
    assert.equal(exportRow.socPercent, null);
    power = -1800;
    assert.equal(mesh._nodeSnapshot(storage).intent.neededPowerW, 1800);
    power = null;
    assert.equal(mesh._nodeSnapshot(storage).powerW, null);
    power = 0;
    assert.equal(mesh._nodeSnapshot(storage).powerW, 0);
});

test('Peak-Shaving only books a required 0 W feedback when the meter actually confirms it', async () => {
    let measurement = null, stamp = Date.now();
    const states = new Map();
    const adapter = {config: {}, setStateAsync: async (key,val) => states.set(key,val), setObjectNotExistsAsync: async () => {}};
    const dp = {upsert:async () => {}, getNumber:key => key.endsWith('.measureW') ? 3000 : null,
        getNumberFresh:() => measurement, getVerifiedMeasurementTimestampMs:() => stamp,
        getEntry:() => null, writeNumber:async () => true};
    const module = new PeakShavingModule(adapter, dp);
    const actuator = { id:'lp', mode:'limitW', min:0, max:3000, measurePowerId:'hardware.meter',
        setpointId:'hardware.limit', readbackId:'hardware.applied', requireReadback:true };
    const apply = () => module._applyActuators([actuator],3000,230);
    assert.equal((await apply()).confirmedReductionW,0);
    for (const time of [null, Date.now()-60000, Date.now()+60000]) {
        measurement = 0; stamp = time;
        assert.equal((await apply()).confirmedReductionW,0);
    }
    stamp = Date.now();
    assert.equal((await apply()).confirmedReductionW,3000);
});

test('a mapped §14a release needs an acknowledged signal and its own original timestamp', () => {
    const signal = {enabled:true, mapped:true, rawValue:false, stalePolicy:'local-pmin', maxAgeMs:1000};
    for (const ageMs of [null,undefined,'',false,-1,Infinity]) {
        assert.equal(resolvePara14aSignal({...signal,ageMs}).active,true);
    }
    assert.equal(resolvePara14aSignal({...signal,ageMs:0}).active,false);
    assert.equal(resolvePara14aSignal({...signal,ageMs:0,rawValue:'  '}).active,true);
    const now=Date.now();
    const adapter={ config:{installerConfig:{para14a:true,para14aStalePolicy:'local-pmin',para14aSignalMaxAgeSec:5}} };
    let stamp = null;
    const module=new Para14aModule(adapter,{getRaw:()=>false,getAgeMs:()=>0,getVerifiedMeasurementTimestampMs:()=>stamp});
    module._activeDpKey='ctl';
    for (const value of [null,now+60000,now-60000]) {
        stamp=value; assert.equal(module._readActiveSignal().active,true);
    }
    stamp=now; assert.equal(module._readActiveSignal().active,false);
});

test('Net operator state-map keeps bad primary data, absent timestamps and bad metadata out of an export allowance', async () => {
    const now=Date.now(), initial={val:75,ts:now,ack:true,q:0};
    const states = { limit:{...initial}, quality:{...initial,val:1}, time:{...initial,val:now} };
    const module=new NetOperatorInterfaceModule({config:{},getForeignStateAsync:async key=>states[key]},null);
    const mapping={access:'read',objectId:'limit',quality:{objectId:'quality',goodValues:[1]},timestamp:{objectId:'time'}};
    const profile={signals:{'grid.p.limit_kw':mapping}};
    const poll=async () => {
        const result=await module.readStateMap(profile);
        const snapshot=buildCanonicalSnapshot({rawValues:result.rawValues,metadata:result.metadata,receivedAt:now,maxAgeMs:5000});
        return canonicalValue(snapshot,'grid.p.limit_kw');
    };
    assert.equal(await poll(),75);
    for (const [key,patch] of [['limit',{q:32}],['limit',{ack:false}],['quality',{ack:false}],
        ['time',{q:16}],['limit',{ts:null}],['limit',{ts:now-6001}],['quality',{ts:now-6001}],['time',{val:now-6001}]]) {
        const saved=states[key];states[key]={...saved,...patch};
        assert.equal(await poll(),null,key+' '+JSON.stringify(patch));
        states[key]=saved;
    }
});

test('a fresh online signal or a second SoC state cannot redate an old mapped vehicle SoC', async () => {
    const { OperatingStrategiesModule } = require('../../ems/modules/operating-strategies');
    const now = Date.now(), own = { val:80, ack:true, ts:now };
    let stamp = now - 120000;
    const dp = { upsert:async () => {}, getAgeMs:()=>0, getRaw:()=>20,
        getVerifiedMeasurementTimestampMs:()=>stamp };
    const planner = new OperatingStrategiesModule({ config:{},getStateAsync:async id=>id.endsWith('vehicleSoc') ? own : null },dp);
    const car = { sourceId:'evcs:lp1', nativeType:'chargingPoint', runtimeId:'lp1', evcsIndex:1, nativeMappings:{socReadId:'car.soc'} };
    const read = () => planner._resourceState(car, {staleTimeoutSec:30}, now);
    assert.equal((await read()).socFresh,false);
    stamp=now; own.ts=now-120000;
    const state=await read();
    assert.equal(state.socPct,20);
    assert.equal(state.socFresh,true);
    assert.equal(state.powerW,null);
    assert.equal(state.energyKWh,null);
});

test('an operating strategy requires the stationary battery SoC for its night reserve', () => {
    const { OperatingStrategiesModule } = require('../../ems/modules/operating-strategies');
    const plan = new OperatingStrategiesModule({config:{}},null);
    const profile = {id:'home',enabled:true,nightReserve:{enabled:true,storageResourceId:'battery',targetSocPct:65,absoluteMinSocPct:10,startTime:'18:00',endTime:'07:00'}};
    const resource = {sourceId:'battery',resourceType:'storage',strategyEnabled:true};
    const run = state => plan._evaluateNightReserve({profiles:[profile]}, 'home',{battery:resource},
        {battery:{online:true,fresh:true,alarm:false,...state}},new Date(2026,10,28,22));
    assert.equal(run({socFresh:false,socPct:50}).status,'blocked');
    assert.equal(run({socFresh:true,socPct:null}).status,'blocked');
    assert.notEqual(run({socFresh:true,socPct:50}).status,'blocked');
});

test('the same textual fault means offline on an online tag and active on an alarm tag', async () => {
    const { OperatingStrategiesModule } = require('../../ems/modules/operating-strategies');
    const dp = {
        upsert: async () => {},
        getRaw: () => 'fault',
        getVerifiedMeasurementTimestampMs: (_key, now) => now,
    };
    const planner = new OperatingStrategiesModule({ config: {} }, dp);
    const readings = await planner._readMappings('thermal:room', { alarmReadId: 'hw.alarm', onlineReadId: 'hw.ready' }, 30);
    assert.equal(readings.online, false);
    assert.equal(readings.alarm, true);
});
