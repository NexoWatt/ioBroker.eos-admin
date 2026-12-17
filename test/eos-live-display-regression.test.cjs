/** Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), ts=require('typescript');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'ui/www/app.js'),'utf8');
const ast=ts.createSourceFile('app.js',app,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
const functions=new Map(ast.statements.filter(ts.isFunctionDeclaration).map(n=>[n.name.text,n.getText(ast)]));
const helper=ts.transpileModule(fs.readFileSync(path.join(root,'ui/src-ts/runtime-executables/www/live-display.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
function fixture(){
 let now=Date.parse('2026-11-24T19:00:00Z');
 class Clock extends Date {static now(){return now}}
 const elements=new Map();
 const element=id=>{if(!elements.has(id)){const classes=new Set(id==='liveDot'?['live']:[]);elements.set(id,{textContent:'',style:{},classList:{toggle(k,on){if(on)classes.add(k);else classes.delete(k)},add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)}})}return elements.get(id)};
 const ctx=vm.createContext({Date:Clock,console,state:{},window:{__nwFlowConnection:"ready",latestState:{},__nwCfg:{datapoints:{gridPointPower:'meter.power',batteryPower:'ess.power'},settings:{deviceStaleTimeoutSec:30}}},document:{getElementById:element},
  nwStorageFarmFeatureFromConfig:()=>false,getEvcsPowerW:()=>null,nwEvcsFeatureFromConfig:()=>false,flowExtras:{meta:{evcsAvailable:false}},updateEnergyWebExtras:()=>0,
  stabilizeFlowAbs:(_,n)=>n,stabilizeFlowSigned:(_,n)=>n,formatFlowPower:n=>`${n} W`,formatPower:n=>`${n} W`,
  setText:(id,v)=>element(id).textContent=v,nwApplyCustomerFeatureVisibility(){},nwLatestStateTimestamp:()=>now,nwFormatDashboardTimestamp:String,updateEmsControlUi(){}});
 vm.runInContext(helper,ctx);
 vm.runInContext(ts.transpileModule(fs.readFileSync(path.join(root,'ui/src-ts/runtime-executables/www/power-measurements.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText,ctx);
 for(const name of ['coerceNumber','isMappedDatapoint','getGridImportExport','getStateAgeMs','getFlowFreshMaxAgeMs','getFreshFlowNumber','getEvcsPowerW','getStableFlowNumber','getConfiguredDatapointId','getBalanceDerivedBatteryFlow','getNormalizedBatteryFlow','getCanonicalPvPowerW','getLiveMeasurementView','getEvcsPowerMeasurement','computeDerived','flowDisplayWatts','setEnergyFlowLine','updateEnergyWeb','updateDashboardShellUi','nwDashboardAlarmChanged','nwRefreshDashboardStatus','nwRenderDashboardStatus','nwSetLiveOnline'])vm.runInContext(functions.get(name),ctx);
 function state(values){ctx.state=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,ts:now}]));ctx.window.latestState=ctx.state;}
 return {ctx,element,state,now:()=>now,advance:ms=>now+=ms,flow(){ctx.updateEnergyWeb()},side(){ctx.updateDashboardShellUi({})},text:id=>element(id).textContent};
}
const valid={ 'derived.core.pv.totalW':5000,consumptionTotal:0,storageSoc:0,gridPointPower:-5000,batteryPower:0 };
test('a disconnected dashboard clears cached live charging cards until the next snapshot', () => {
    const f = fixture();
    const available = [];
    f.ctx.nwEvcsFeatureFromConfig = () => true;
    f.ctx.window.NexoWattLpStatusPresenter = { render(_get, visible) { available.push(visible); } };
    for (const connection of ['ready', 'disconnected', 'connecting', 'snapshot']) {
        f.ctx.window.__nwFlowConnection = connection;
        f.side();
    }
    assert.deepEqual(available, [true, false, false, true]);
});
test('a charging start, delayed meter and recovery keep the dashboard headline and point card in sync', () => {
    const f = fixture();
    const { document, window } = f.ctx;
    document.documentElement = { lang: 'de' };
    document.getElementById = id => id === 'sideEvcsStatusDetails' ? null : f.element(id);
    document.createElement = () => ({ setAttribute() {}, append() {} });
    const rendered = [];
    f.element('sideEvcsStatusList').appendChild = row => rendered.push(row);
    vm.runInContext(fs.readFileSync(path.join(root, 'ui/www/dashboard-lp-status.js'), 'utf8'), f.ctx);
    window.NexoWattDashboardProcesses = {current: () => ({state:'ok', observedAt:f.now(), failed:[], paused:[],
        deviceHealth:{state:'ok', offline:[], totalOffline:0}})};
    f.ctx.nwEvcsFeatureFromConfig = () => true;
    const auditKey = 'chargingManagement.audit.snapshotJson';
    const rawStale = 'chargingManagement.wallboxes.lp1.meterRawStale';
    const point = { safe:'lp1', name:'Wallbox', online:true, connected:true, statusFresh:true, statusEffective:'Charging',
        meterStale:true, limiter:'stale-meter-failsafe', measuredPowerW:null, measurementQuality:'missing',
        measuredPowerConfirmed:false, targetPowerW:4200 };
    const audit = row => JSON.stringify({schemaVersion:1, ts:f.now(), wallboxes:[row]});
    f.state({...valid, 'ems.core.schedulerAlive':true, 'ems.core.schedulerHeartbeatAt':f.now(),
        'ems.gridMeasurementFresh':true, [rawStale]:true, [auditKey]:audit(point)});
    f.side();
    assert.match(f.text('sideStatusText'), /ohne aktuelle Leistungsmessung/);
    assert.equal(f.text('sideEvcsStatusSummary'), f.text('sideStatusText'));
    assert.match(rendered.at(-1).title, /Wallbox meldet Laden/);
    assert.doesNotMatch(rendered.at(-1).title, /pausiert/);
    f.ctx.nwRefreshDashboardStatus();
    assert.equal(rendered.length, 1, 'unchanged process events do not rebuild charging cards');
    f.advance(5000);
    f.ctx.state[auditKey] = {ts:f.now(), value:audit({...point, limiter:'none', meterStale:false,
        measurementQuality:'measured', measuredPowerW:4160, measuredPowerConfirmed:true,
        meterSampleAgeMs:1000, meterValidUntil:f.now()+29000})};
    f.ctx.nwRefreshDashboardStatus();
    assert.equal(f.text('sideStatusText'), 'Alle Systeme normal');
    assert.match(rendered.at(-1).title, /Lädt/);
    assert.doesNotMatch(f.text('sideEvcsStatusSummary'), /ohne aktuelle Leistungsmessung/);
    f.advance(1);
    f.ctx.state[rawStale] = {ts:f.now(), value:true};
    f.ctx.nwRefreshDashboardStatus();
    assert.match(f.text('sideStatusText'), /ohne aktuelle Leistungsmessung/);
    assert.equal(f.text('sideEvcsStatusSummary'), f.text('sideStatusText'));
});
test('only an explicitly restarting station shows reconnection instead of a confirmed failure', () => {
    const f = fixture();
    f.ctx.document.documentElement = { lang: 'de' };
    vm.runInContext(fs.readFileSync(path.join(root, 'ui/www/dashboard-lp-status.js'), 'utf8'), f.ctx);
    const show = (onlineSource, extra = {}) => {
        const row = { safe: 'lp1', online: false, onlineSource, connected: true, cfgEnabled: true,
            actualPowerW: 2804, reason: 'OFFLINE', ...extra };
        return f.ctx.window.NexoWattLpStatusPresenter.build({
            'chargingManagement.audit.snapshotJson': JSON.stringify({ schemaVersion: 1, ts: f.now(), wallboxes: [row] }),
        });
    };
    const pending = show('ocpp-reconnecting');
    assert.equal(pending.chargingCount, 0);
    assert.equal(pending.overallLevel, 'warn');
    assert.match(pending.items[0].headline, /verbindet sich erneut/);
    assert.equal(show('ocpp-reconnecting', { faultActive: true }).overallLevel, 'error');
    assert.equal(show('ocpp-socket-unconfirmed').overallLevel, 'error');
    assert.equal(show('ocpp-worker-not-alive').overallLevel, 'error');
});
test('a current charging report cannot refresh expired inlet watts in the card or the energy flow', () => {
    const f = fixture();
    f.ctx.document.documentElement = { lang: 'de' };
    vm.runInContext(fs.readFileSync(path.join(root, 'ui/www/dashboard-lp-status.js'), 'utf8'), f.ctx);
    const presenter = f.ctx.window.NexoWattLpStatusPresenter;
    const getter = key => f.ctx.state[key]?.value;
    const meterKey = 'evcs.totalPowerW';
    f.ctx.nwEvcsFeatureFromConfig = () => true;
    f.ctx.flowExtras.meta.evcsAvailable = true;
    const show = (age, watts) => {
        const ts = f.now();
        const charging = { safe: 'lp1', online: true, connected: true, cfgEnabled: true, statusFresh: true,
            statusEffective: 'Charging', measurementQuality: 'measured', measuredPowerW: watts,
            meterSampleAgeMs: age, measuredPowerConfirmed: true, meterValidUntil: ts - age + 300000 };
        f.state({ ...valid, consumptionTotal: 13200, [meterKey]: watts,
            'chargingManagement.audit.snapshotJson': JSON.stringify({ schemaVersion: 1, ts, wallboxes: [charging] }) });
        f.ctx.state[meterKey].ts = ts - age;
        f.flow();
        return presenter.read(getter, f.ctx.getFlowFreshMaxAgeMs()).items[0];
    };
    assert.equal(show(30000, 10600).actualPowerW, 10600);
    assert.equal(f.text('centerPower'), '2600 W');
    const stale = show(31000, 10600);
    assert.equal(stale.hasMeterSample, false);
    assert.equal(stale.charging, true, 'the charger still confirms Charging');
    assert.equal(f.text('c2Val'), '--');
    assert.equal(f.text('centerPower'), '--');
    f.ctx.updateEnergyWebExtras = () => null;
    assert.equal(show(0, 0).hasMeterSample, true);
    assert.equal(f.text('c2Val'), '0 W', 'a missing building contributor does not hide a measured EV zero');
});
test('actual flow keeps measured zero during export and never invents 100 W or indefinitely holds a previous load',()=>{
 const f=fixture();f.state({...valid,consumptionTotal:1200});f.flow();assert.equal(f.text('centerPower'),'1200 W');
 for(let i=0;i<40;i++){f.advance(10000);f.state(valid);f.flow();assert.equal(f.text('centerPower'),'0 W')}
 assert.equal(f.ctx.window.__nwLastGoodLoadDisplayTs,undefined);
});
test('actual flow differentiates null, missing, bool and zero SoC and does not suppress valid raw PV behind null derived PV',()=>{
 const f=fixture();for(const bad of [null,undefined,false,'',NaN]){f.state({...valid,storageSoc:bad});f.flow();assert.equal(f.text('batterySocIn'),'-- %')}
 f.state({...valid,'derived.core.pv.totalW':null,pvPower:3500});f.flow();assert.equal(f.text('pvVal'),'3500 W');assert.equal(f.text('batterySocIn'),'0 %');
});
test('stale, future, absent or offline measurements stay unknown in the same flow and sidebar; fresh unchanged zero recovers',()=>{
 const f=fixture();f.state(valid);f.advance(31000);f.flow();f.side();
 for(const id of ['pvVal','gridVal','restVal','centerPower','sidePvPower','sideBuildingPower','sideBatteryPower'])assert.equal(f.text(id),'--',id);
 f.state({...valid,'derived.core.pv.totalW':0,gridPointPower:0});f.flow();f.side();assert.equal(f.text('pvVal'),'0 W');assert.equal(f.text('sidePvPower'),'0 W');
 f.ctx.state['derived.core.pv.totalW'].ts=f.now()+6000;f.flow();assert.equal(f.text('pvVal'),'--');
 f.ctx.nwSetLiveOnline(false);assert.equal(f.text('centerPower'),'--');assert.equal(f.text('sideEms'),'Verbindung unterbrochen');
});
test('no measurement/engine data never claims active engine, stable grid or healthy system',()=>{
 const f=fixture();f.state({});f.side();assert.equal(f.text('sideEms'),'EMS-Betriebsmeldung fehlt');assert.equal(f.text('sideGridStatus'),'NVP-Bestätigung fehlt');assert.equal(f.text('sideStatusText'),'EMS-Betriebsmeldung fehlt');
 f.state({...valid,'ems.core.schedulerAlive':true,'ems.core.schedulerHeartbeatAt':f.now(),'ems.gridMeasurementFresh':true});f.side();assert.equal(f.text('sideEms'),'Aktiv');assert.equal(f.text('sideGridStatus'),'Messung aktuell');
 f.advance(31000);f.side();assert.equal(f.text('sideEms'),'EMS-Betriebsmeldung veraltet');assert.equal(f.text('sideGridStatus'),'NVP-Bestätigung veraltet');
});
test('a status-only refresh keeps headline and rows synchronized between power frames', () => {
 const f=fixture();
 const alive='ems.core.schedulerAlive', heartbeat='ems.core.schedulerHeartbeatAt', nvp='ems.gridMeasurementFresh';
 f.ctx.window.NexoWattDashboardProcesses={current:()=>({state:'ok',observedAt:f.now(),failed:[],paused:[],deviceHealth:{state:'ok',offline:[],totalOffline:0}})};
 f.state({...valid,[alive]:true,[heartbeat]:f.now(),'derived.core.grid.netW':0});
 f.ctx.nwRefreshDashboardStatus();
 assert.equal(f.text('sideEms'),'Aktiv');
 assert.equal(f.text('sideGridStatus'),'Messwert vorhanden · Bestätigung fehlt');
 assert.equal(f.text('sideStatusText'),'NVP-Bestätigung fehlt');
 f.advance(1);
 const previous=f.ctx.state;
 const sample=(value,extra={})=>({ts:f.now(),value,q:0,ack:true,...extra});
 const update=patch=>{
  const changed=f.ctx.nwDashboardAlarmChanged(patch,previous);
  Object.assign(previous,patch);
  if(changed) f.ctx.nwRefreshDashboardStatus();
  return changed;
 };
 assert.equal(update({[heartbeat]:sample(f.now())}),false);
 assert.equal(update({[nvp]:null}),false);
 assert.equal(update({[nvp]:sample(true)}),true);
 assert.equal(f.text('sideGridStatus'),'Messung aktuell');
 assert.equal(f.text('sideStatusText'),'Alle Systeme normal');
 assert.equal(update({[nvp]:sample(true,{ts:f.now()-31000})}),true);
 assert.equal(f.text('sideGridStatus'),'NVP-Bestätigung veraltet');
 assert.equal(f.text('sideStatusText'),'NVP-Bestätigung veraltet');
 assert.equal(update({[nvp]:sample(true)}),true);
 assert.equal(update({[heartbeat]:sample(f.now()-31000)}),true);
 assert.equal(f.text('sideEms'),'EMS-Herzschlag veraltet');
 assert.equal(f.text('sideStatusText'),'EMS-Herzschlag veraltet');
 assert.equal(update({[heartbeat]:sample(f.now())}),true);
 assert.equal(f.text('sideEms'),'Aktiv');
 assert.equal(f.text('sideStatusText'),'Alle Systeme normal');
 assert.equal(f.text('centerPower'),'');
});

test('canonical NVP-invalid signal prevents a stale fallback from appearing as import/export or 100 percent self-sufficiency',()=>{
 const f=fixture();f.state({...valid,consumptionTotal:5000,gridPointPower:5000,'ems.gridMeasurementFresh':false});f.flow();assert.equal(f.text('gridVal'),'--');assert.equal(f.ctx.computeDerived().autarky,undefined);
});
test('farm flow uses complete atomic gross sums and arithmetic SoC; partial and stale overview do not revive old aggregate values',()=>{
 const f=fixture();f.ctx.nwStorageFarmFeatureFromConfig=()=>true;
 const overview={v:1,updatedAt:f.now(),members:{total:2,fresh:2},battery:{complete:true,total:2,valid:2,chargeW:2000,dischargeW:3000},soc:{complete:true,total:2,valid:2,meanPct:40}};
 f.state({...valid,'storageFarm.totalPowerW':1000,'storageFarm.totalSoc':75,'storageFarm.overviewJson':JSON.stringify(overview)});f.flow();assert.equal(f.text('batterySocIn'),'40 %');assert.equal(f.text('restVal'),'1000 W');
 overview.battery.complete=false;overview.battery.valid=1;overview.soc.complete=false;overview.soc.valid=1;
 f.state({...valid,'storageFarm.totalPowerW':1000,'storageFarm.totalSoc':75,'storageFarm.overviewJson':JSON.stringify(overview)});f.flow();assert.equal(f.text('restVal'),'--');assert.equal(f.text('batterySocIn'),'-- %');
 f.advance(31000);f.flow();assert.equal(f.text('restVal'),'--');
 f.state({'storageFarm.totalPvPowerW':0});f.flow();assert.equal(f.text('pvVal'),'0 W');
 f.state({'storageFarm.totalPvPowerW':null});f.flow();assert.equal(f.text('pvVal'),'--');
});
test('strict read rejects malformed values, absent timestamps and future samples but accepts newly confirmed constant zero',()=>{
 const f=fixture(),read=f.ctx.window.NexoWattLiveDisplay.read;
 for(const bad of [null,false,undefined,'',' ','12W','0x10','1e3','.','+','--1','1,2,3','1.2.3','9'.repeat(65),{},NaN,Infinity])assert.equal(read({x:{value:bad,ts:f.now()}},'x',f.now(),30000,true),null);
 for(const [raw,expected] of [['.5',.5],['1.',1],['+1,5',1.5],['-0.5',-.5],[' 0 ',0]])assert.equal(read({x:{value:raw,ts:f.now()}},'x',f.now(),30000,true),expected);
 assert.equal(read({x:{value:0}},'x',f.now(),30000,true),null);
 assert.equal(read({x:{value:0,ts:f.now(),lc:f.now()-999999}},'x',f.now(),30000,true),0);
 assert.equal(read({x:{value:2,ts:f.now()+6000}},'x',f.now(),30000,true),null);
});
test('both shipped entry pages load the strict live helper before the actual dashboard renderer',()=>{
 for(const name of ['index.html','settings.html']){const html=fs.readFileSync(path.join(root,'ui/www',name),'utf8');assert.ok(html.indexOf('/static/live-display.js')>0);assert.ok(html.indexOf('/static/live-display.js')<html.indexOf('<script src="/static/app.js">'))}
});
test('missing split-meter sides and missing NVP cannot manufacture a complete flow or a balance-derived battery',()=>{
 const f=fixture();f.ctx.window.__nwCfg.datapoints={gridBuyPower:'grid.buy',gridSellPower:'grid.sell',storageChargePower:'ess.charge',storageDischargePower:'ess.discharge'};
 f.state({gridBuyPower:500,storageChargePower:1000,consumptionTotal:2000,pvPower:0,storageSoc:50});
 f.flow();assert.equal(f.text('gridVal'),'--');assert.equal(f.text('restVal'),'--');
 f.ctx.window.__nwCfg.datapoints={gridPointPower:'grid.power',consumptionTotal:'meter.load'};
 f.state({consumptionTotal:2000,pvPower:0,storageSoc:50});
 assert.equal(f.ctx.getBalanceDerivedBatteryFlow(),null);f.flow();assert.equal(f.text('restVal'),'--');
 f.state({consumptionTotal:2000,pvPower:0,storageSoc:50,gridPointPower:1000,'ems.gridMeasurementFresh':false});
 assert.equal(f.ctx.getBalanceDerivedBatteryFlow(),null);
});
test('extra producer and consumer nodes never display command power or missing measurements as measured zero',()=>{
 const f=fixture();
 for(const name of ['isHeatingRodFlowItem','resolveHeatingRodFlowPower','updateEnergyWebExtras'])vm.runInContext(functions.get(name),f.ctx);
 f.ctx.flowExtras={meta:{evcsAvailable:false},producers:[{stateKey:'producer1Power',valId:'producerVal'}],consumers:[{idx:1,stateKey:'consumer1Power',valId:'consumerVal',consumerType:'heatingrod'}],special:[{role:'bhkw',valId:'specialVal',devices:[{idx:1},{idx:2}]}]};
 f.state({...valid,'heatingRod.devices.c1.targetW':5000,'heatingRod.devices.c1.appliedW':5000,'bhkw.devices.b1.powerW':1500});
 f.flow();for(const id of ['producerVal','consumerVal','specialVal','centerPower'])assert.equal(f.text(id),'--',id);
 f.state({...valid,producer1Power:0,consumer1Power:0,'bhkw.devices.b1.powerW':1500,'bhkw.devices.b2.powerW':0,'heatingRod.devices.c1.targetW':5000});
 f.flow();assert.equal(f.text('producerVal'),'0 W');assert.equal(f.text('consumerVal'),'0 W');assert.equal(f.text('specialVal'),'1500 W');assert.equal(f.text('centerPower'),'0 W');
 f.advance(31000);f.flow();for(const id of ['producerVal','consumerVal','specialVal'])assert.equal(f.text(id),'--',id);
});
test('visible dashboard ages measurements even without a new SSE event; hidden and non-dashboard pages do not rerender',()=>{
 const f=fixture();vm.runInContext(functions.get('refreshLiveMeasurementAge'),f.ctx);let calls=0;f.ctx.scheduleLiveTelemetryRender=()=>calls++;
 f.ctx.document.visibilityState='visible';f.ctx.refreshLiveMeasurementAge();assert.equal(calls,1);
 f.ctx.document.visibilityState='hidden';f.ctx.refreshLiveMeasurementAge();assert.equal(calls,1);
 f.ctx.document.visibilityState='visible';f.ctx.document.getElementById=()=>null;f.ctx.refreshLiveMeasurementAge();assert.equal(calls,1);
});

test('real 80 W measurement is retained for the balance while the diagram stays at zero',()=>{
 const f=fixture();
 f.ctx.FLOW_UI_STABILITY={decimals:1};f.ctx.nxTryTsDashboardFormat=()=>null;
 vm.runInContext(functions.get('formatFlowPower'), f.ctx);
 f.ctx.stabilizeFlowAbs=()=>{throw Error('numeric display must not smooth independently')};
 f.ctx.stabilizeFlowSigned=f.ctx.stabilizeFlowAbs;
 f.state({...valid,'derived.core.pv.totalW':80,consumptionTotal:80,gridPointPower:0});f.flow();f.side();
 assert.equal(f.ctx.getLiveMeasurementView().pv,80);assert.equal(f.ctx.getLiveMeasurementView().load,80);
 for (const id of ['centerPower','pvVal','sidePvPower','sideBuildingPower','sideConsumptionTotal']) assert.equal(f.text(id),'0.0 kW',id);
 f.state({...valid,'derived.core.pv.totalW':0,consumptionTotal:0,gridPointPower:0});f.flow();
 assert.equal(f.ctx.getLiveMeasurementView().load,0);assert.equal(f.text('centerPower'),'0.0 kW');
});
test('extra producers, consumers and generators follow the same threshold without rounding the balance inputs', () => {
    const f = fixture();
    f.ctx.FLOW_UI_STABILITY = { decimals: 1 };
    f.ctx.nxTryTsDashboardFormat = () => null;
    for (const name of ['formatFlowPower', 'isHeatingRodFlowItem', 'resolveHeatingRodFlowPower', 'updateEnergyWebExtras']) {
        vm.runInContext(functions.get(name), f.ctx);
    }
    const extra = (name, stateKey) => ({stateKey, valId: name, nodeId: name + 'Node', lineId: name + 'Line'});
    const pv = extra('roof', 'producer1Power');
    const consumer = extra('pump', 'consumer1Power');
    const generator = {...extra('generator'), role: 'generator', devices: [{idx: 1}]};
    f.ctx.flowExtras = {meta: {evcsAvailable: false}, producers: [pv], consumers: [consumer], special: [generator]};
    for (const [watts, expectedText, active] of [[150, '0.2 kW', true], [99.9, '0.0 kW', false], [100, '0.1 kW', true]]) {
        const values = {producer1Power: watts, consumer1Power: -watts, 'generator.devices.g1.powerW': watts};
        const sum = f.ctx.updateEnergyWebExtras(key => values[key]);
        assert.equal(sum, watts);
        assert.equal(f.ctx.window.__nwFlowExtraProductionW, watts * 2);
        for (const item of [pv, consumer, generator]) {
            assert.equal(f.text(item.valId), expectedText);
            assert.equal(f.element(item.lineId).classList.contains('is-flowing'), active);
            assert.equal(f.element(item.lineId).classList.contains('rev'), active && item === consumer);
        }
    }
});
test('EV freshness, offline, bad-quality and future timestamp use the same measured-data contract as the rest of the flow',()=>{
 const f=fixture();f.ctx.nwEvcsFeatureFromConfig=()=>true;f.ctx.flowExtras.meta.evcsAvailable=true;
 f.state({...valid,consumptionTotal:13000,'evcs.totalPowerW':10700,gridPointPower:3800,'derived.core.pv.totalW':2500,batteryPower:2800});f.flow();
 assert.equal(f.text('centerPower'),'2300 W');assert.match(f.text('energyFlowQuality'),/Bilanzabweichung 3900 W/);
 f.ctx.state['evcs.totalPowerW'].ts=f.now()-31000;f.flow();assert.equal(f.text('c2Val'),'--');assert.equal(f.text('centerPower'),'--');
 f.ctx.state['evcs.totalPowerW'].ts=f.now();f.ctx.state['evcs.totalPowerW'].q=64;f.flow();assert.equal(f.text('c2Val'),'--');
 delete f.ctx.state['evcs.totalPowerW'].q;f.ctx.state['evcs.totalPowerW'].ts=f.now()+6000;f.flow();assert.equal(f.text('c2Val'),'--');
 f.ctx.state['evcs.totalPowerW'].ts=f.now();f.ctx.window.__nwTariffLiveOnline=false;f.flow();assert.equal(f.text('c2Val'),'--');
});
test('consumer greater than total is reported as inconsistent, and fresh balance can recover stale total without fabricating zero',()=>{
 const f=fixture();f.ctx.nwEvcsFeatureFromConfig=()=>true;f.ctx.flowExtras.meta.evcsAvailable=true;
 f.state({...valid,consumptionTotal:3000,'evcs.totalPowerW':10000});f.flow();assert.equal(f.text('centerPower'),'--');assert.match(f.text('energyFlowQuality'),/Teilverbrauch größer/);
 f.state({...valid,consumptionTotal:null,'derived.core.building.loadTotalW':12000,'evcs.totalPowerW':10000});f.flow();assert.equal(f.text('centerPower'),'2000 W');
 f.ctx.state['derived.core.building.loadTotalW'].ts=f.now()-31000;f.flow();assert.equal(f.text('centerPower'),'--');
});

test('the EV share and each independent consumer are deducted once using the active EV meter', () => {
    const f = fixture();
    for (const name of ['isHeatingRodFlowItem', 'resolveHeatingRodFlowPower', 'updateEnergyWebExtras']) {
        vm.runInContext(functions.get(name), f.ctx);
    }
    f.ctx.nwEvcsFeatureFromConfig = () => true;
    f.ctx.window.__nwCfg.datapoints.consumptionEvcs = 'meter.ev';
    const slot = { idx: 1, stateKey: 'consumer1Power', valId: 'evSlot' };
    f.ctx.flowExtras = { meta: { evcsAvailable: true }, consumers: [
        slot, { idx: 2, stateKey: 'consumer2Power', valId: 'pump' },
    ] };
    const values = { ...valid, consumptionTotal: 13200, consumptionEvcs: 10600, 'evcs.totalPowerW': 10600,
        consumer1Power: 10600, consumer2Power: 500 };
    slot.evMeterOverlap = { override: true, aggregate: false };
    f.state(values); f.flow(); assert.equal(f.text('centerPower'), '2100 W');
    assert.equal(f.text('evSlot'), '10600 W'); assert.equal(f.text('pump'), '500 W');
    f.state({ ...values, consumer1Power: null }); f.flow(); assert.equal(f.text('centerPower'), '2100 W');
    f.state({ ...values, consumer2Power: null }); f.flow(); assert.equal(f.text('centerPower'), '--');
    f.state({ ...values, consumptionEvcs: null, consumer1Power: 800 }); f.flow(); assert.equal(f.text('centerPower'), '1300 W');
    slot.evMeterOverlap = { override: false, aggregate: true };
    f.flow(); assert.equal(f.text('centerPower'), '2100 W');
    f.state({ ...values, consumer1Power: 800, 'settings.flowSubtractEvFromBuilding': false });
    f.flow(); assert.equal(f.text('centerPower'), '11900 W');
});
test('signed split flows retain conservation for simultaneous import/export and battery charge/discharge',()=>{
 const f=fixture();f.ctx.window.__nwCfg.datapoints={gridBuyPower:'grid.buy',gridSellPower:'grid.sell',storageChargePower:'bat.charge',storageDischargePower:'bat.discharge'};
 f.state({...valid,'derived.core.pv.totalW':0,consumptionTotal:2500,gridBuyPower:5000,gridSellPower:1500,storageChargePower:3000,storageDischargePower:2000});f.flow();
 assert.equal(f.text('gridVal'),'3500 W');assert.equal(f.text('restVal'),'-1000 W');assert.equal(f.text('centerPower'),'2500 W');
});

test('second field screenshot rejects impossible negative building remainder instead of clamping it to 0 W',()=>{
 const f=fixture();f.ctx.nwEvcsFeatureFromConfig=()=>true;f.ctx.flowExtras.meta.evcsAvailable=true;
 f.state({...valid,'derived.core.pv.totalW':2100,consumptionTotal:4400,gridPointPower:4500,batteryPower:-2200,'evcs.totalPowerW':5700,storageSoc:92});f.flow();
 assert.equal(f.text('pvVal'),'2100 W');assert.equal(f.text('gridVal'),'4500 W');assert.equal(f.text('restVal'),'-2200 W');
 assert.equal(f.text('c2Val'),'5700 W');assert.equal(f.text('centerPower'),'--');assert.match(f.text('energyFlowQuality'),/Teilverbrauch größer/);
});

test('negative load and out-of-range state of charge cannot masquerade as measured zero or valid percent',()=>{
 const f=fixture();f.state({...valid,consumptionTotal:-500,storageSoc:101});f.flow();f.side();
 assert.equal(f.text('centerPower'),'--');assert.equal(f.text('sideBuildingPower'),'--');assert.equal(f.text('batterySocIn'),'-- %');
 f.state({...valid,storageSoc:-1});f.flow();assert.equal(f.text('batterySocIn'),'-- %');
});

test('backend deduplicated extra production is authoritative and invalid published totals cannot be revived by browser sums',()=>{
 const f=fixture();f.ctx.flowExtras.producers=[{stateKey:'producer1Power'}];f.ctx.window.__nwFlowExtraProductionW=5000;
 f.state({...valid,'derived.core.pv.totalW':5000,consumptionTotal:5000,gridPointPower:0,'derived.core.production.extraW':0});f.flow();assert.equal(f.text('energyFlowQuality'),'');
 f.ctx.state['derived.core.production.extraW'].value=null;f.flow();assert.match(f.text('energyFlowQuality'),/unvollständig/);
});

test('complete farm gross readings survive the presence of a canonical net observation', () => {
 const f = fixture();
 f.ctx.nwStorageFarmFeatureFromConfig = () => true;
 const farm = {v:1, updatedAt:f.now(), members:{total:2}, battery:{complete:true,total:2,valid:2,chargeW:2000,dischargeW:3000}, soc:{complete:true,total:2,valid:2,meanPct:40}};
 f.state({'derived.core.storage.netW':1000, 'storageFarm.overviewJson':JSON.stringify(farm)});
 let view = f.ctx.getLiveMeasurementView();
 assert.equal(view.charge, 2000);
 assert.equal(view.discharge, 3000);
 farm.battery.complete = false;
 f.state({'derived.core.storage.netW':1000, 'storageFarm.overviewJson':JSON.stringify(farm)});
 view = f.ctx.getLiveMeasurementView();
 assert.equal(view.charge, null);
 assert.equal(view.discharge, null);
});

test('canonical missing single-battery observation permits only an explicitly calculated display from fresh independent inputs', () => {
 const f = fixture();
 f.ctx.window.__nwCfg.datapoints = {consumptionTotal:'house.w',pvPower:'pv.w',gridPointPower:'grid.w',storageSoc:'bat.soc'};
 const values = {consumptionTotal:3500,pvPower:1000,gridPointPower:500,storageSoc:50,
  'derived.core.storage.netW':null,'derived.core.grid.netW':500,'derived.core.pv.totalW':1000};
 f.state(values);
 let view = f.ctx.getLiveMeasurementView();
 assert.equal(view.discharge,2000);
 assert.equal(view.batteryDerived,true);
 f.state({...values,'derived.core.pv.totalW':null});
 assert.equal(f.ctx.getLiveMeasurementView().discharge,null);
 f.state(values);
 f.ctx.window.__nwCfg.datapoints.batteryPower = 'bat.w';
 assert.equal(f.ctx.getLiveMeasurementView().discharge,null);
});

test('a new direct house meter sample between flow frames shows immediately, without reviving an unmapped mirror', () => {
 const f=fixture(); f.ctx.window.__nwCfg.datapoints.consumptionTotal='meter.house.power';
 f.state({'derived.core.building.loadTotalW':null,'derived.core.building.quality':'missing-grid',consumptionTotal:1200});
 f.ctx.state['derived.core.building.loadTotalW'].ts -= 3000;
 f.ctx.state['derived.core.building.quality'].ts -= 3000;
 f.ctx.state.consumptionTotal.lc = f.now()-86400000;
 f.flow(); assert.equal(f.text('centerPower'),'1200 W');
 f.ctx.state.consumptionTotal.value=0; f.flow(); assert.equal(f.text('centerPower'),'0 W');
 f.ctx.state.consumptionTotal.q=32; f.flow(); assert.equal(f.text('centerPower'),'--');
 delete f.ctx.state.consumptionTotal.q;
 f.ctx.state.consumptionTotal.ts -= 4500;
 f.ctx.window.__nwPendingDirectSample = f.ctx.state.consumptionTotal;
 assert.equal(f.ctx.getLiveMeasurementView().load,0);
 delete f.ctx.window.__nwCfg.datapoints.consumptionTotal;
 assert.equal(f.ctx.getLiveMeasurementView().load,null);
});

test('a direct house meter stays visible when the matching balance frame acknowledges the sample', () => {
    const f = fixture();
    f.ctx.window.__nwCfg.datapoints.consumptionTotal = 'house.meter.power';
    const source = 'derived.core.building.loadSource', derived = 'derived.core.building.loadTotalW';
    for (const watts of [2600, 0]) {
        f.state({ ...valid, consumptionTotal: watts, [derived]: watts, [source]: 'mapped:consumptionTotal' });
        f.ctx.state[derived].ts -= 5000;
        f.ctx.window.__nwPendingDirectSample = f.ctx.state.consumptionTotal;
        f.flow();
        assert.equal(f.text('centerPower'), watts + ' W');
        f.ctx.state[derived].ts = f.ctx.state.consumptionTotal.ts;
        f.ctx.window.__nwPendingDirectSample = null;
        f.flow(); f.side();
        assert.equal(f.text('centerPower'), watts + ' W');
        assert.equal(f.text('sideBuildingPower'), watts + ' W');
        assert.equal(f.ctx.getLiveMeasurementView().load, watts);
    }
});

test('newer bad-quality direct sample invalidates a preceding frame from that meter without discarding an independent balance', () => {
 const f=fixture();f.ctx.window.__nwCfg.datapoints.consumptionTotal='meter.house.power';
 f.state({'derived.core.building.loadTotalW':900, 'derived.core.building.loadSource':'mapped:consumptionTotal', consumptionTotal:1200});
 f.ctx.state.consumptionTotal.q=32;
 assert.equal(f.ctx.getLiveMeasurementView().load,null);
 f.ctx.state['derived.core.building.loadSource'].value='balance:pv+nvp+storage';
 assert.equal(f.ctx.getLiveMeasurementView().load,900);
});

test('expired observations, loss of connection, and initial synchronization each show their own reason', () => {
 const f=fixture();f.state({'derived.core.building.loadTotalW':350,'derived.core.building.quality':'ok'});
 f.ctx.state['derived.core.building.loadTotalW'].ts -= 31000;
 f.flow();assert.equal(f.text('centerPower'),'--');assert.match(f.text('energyFlowQuality'),/Messalter/);
 f.ctx.window.__nwTariffLiveOnline=false;
 f.flow();assert.match(f.text('energyFlowQuality'),/Live-Verbindung unterbrochen/);
 f.ctx.window.__nwFlowConnection='connecting';
 f.flow();assert.match(f.text('energyFlowQuality'),/erste Messstand/);
});

test('the dashboard timestamp uses a confirmed measurement even when its value is constant and never uses UI activity or wall time', () => {
 const f=fixture();vm.runInContext(functions.get('nwLatestStateTimestamp'), f.ctx);
 f.state({'ui.lastAction':1});assert.equal(f.ctx.nwLatestStateTimestamp(['consumptionTotal']),null);
 f.state({consumptionTotal:0,'ui.lastAction':1});f.ctx.state.consumptionTotal.lc=f.now()-60000;f.ctx.state.consumptionTotal.ts-=1000;
 assert.equal(f.ctx.nwLatestStateTimestamp(['consumptionTotal']),f.now()-1000);
 f.advance(31000);assert.equal(f.ctx.nwLatestStateTimestamp(['consumptionTotal']),null);
});

test('actual SSE reconnect waits for a full snapshot, rejects degraded/incomplete sessions and preserves source ordering', () => {
 const f=fixture();f.ctx.window.__nwCfg.datapoints.consumptionTotal='house.w';
 let start;
 function visit(node){if(ts.isFunctionDeclaration(node) && node.name?.text === 'startEvents') start=node.getText(ast); else ts.forEachChild(node,visit);}
 visit(ast);assert.ok(start);
 const clients=[],timers=[];
 Object.assign(f.ctx, {
  EventSource:class {constructor(){clients.push(this)}close(){this.closed=true}},
  setTimeout:cb=>{timers.push(cb)},scheduleLiveTelemetryRender(){},lastInstallerConfigJson:null,refreshConfig(){},
 });
 vm.runInContext(start+';startEvents();',f.ctx);
 const send=(client,msg)=>client.onmessage({data:JSON.stringify(msg)});
 const row=(value,age=0)=>({value,ts:f.now()-age});
 send(clients[0],{type:'init',payload:{'derived.core.building.loadTotalW':row(null,3000),
   'derived.core.building.quality':row('missing-grid'),consumptionTotal:row(null,3000)}});
 send(clients[0],{type:'update',payload:{consumptionTotal:row(1200,1000)}});
 assert.equal(f.ctx.getLiveMeasurementView().load,1200);
 send(clients[0],{type:'update',payload:{consumptionTotal:row(300,2000)}});
 assert.equal(f.ctx.getLiveMeasurementView().load,1200);
 clients[0].onerror();assert.equal(f.ctx.window.__nwTariffLiveOnline,false);
 timers.shift()();
 send(clients[1],{type:'update',payload:{consumptionTotal:row(1500)}});
 assert.equal(f.ctx.getLiveMeasurementView().load,null);
 send(clients[1],{type:'init',payload:{},degraded:true});
 assert.equal(clients[1].closed,true);assert.equal(f.ctx.window.__nwTariffLiveOnline,false);
 timers.shift()();send(clients[2],{type:'init',payload:{consumptionTotal:row(1700)}});
 assert.equal(f.ctx.getLiveMeasurementView().load,1700);
});

test('the reported 1.2 kW PV case shows the battery direction and distinguishes a negative balance from a valid 2.5 kW load', () => {
 const f=fixture(); f.state({'derived.core.pv.totalW':1200,'derived.core.grid.netW':-500,'derived.core.storage.netW':-1800,
  'derived.core.building.loadTotalW':null,'derived.core.building.quality':'invalid-balance','evcs.totalPowerW':0});
 f.flow();assert.equal(f.text('centerPower'),'--');assert.equal(f.text('batteryFlowDirection'),'Laden');assert.match(f.text('energyFlowQuality'),/Energiebilanz ist negativ/);
 delete f.ctx.state['derived.core.building.quality'];f.flow();assert.match(f.text('energyFlowQuality'),/Energiebilanz ist negativ/);
 f.ctx.state['derived.core.storage.netW'].value=1800;f.ctx.state['derived.core.building.loadTotalW'].value=2500;
 f.flow();assert.equal(f.text('centerPower'),'2500 W');assert.equal(f.text('batteryFlowDirection'),'Entladen');assert.equal(f.text('energyFlowQuality'),'');
});

test('the missing source diagnostic identifies absent, expired and invalid grid observations', () => {
 const f=fixture();f.state({'derived.core.grid.netW':null,'derived.core.building.loadTotalW':null,'derived.core.building.quality':'missing-grid'});
 f.flow();assert.match(f.text('energyFlowQuality'),/keine gültige Netzmessung/);
 f.ctx.state.gridPointPower={value:0,ts:f.now()-31000,lc:f.now()-86400000,q:0};
 f.flow();assert.match(f.text('energyFlowQuality'),/Netzmessung ist zu alt/);
 f.ctx.state.gridPointPower.q=32;f.flow();assert.match(f.text('energyFlowQuality'),/keine gültige Netzmessung/);
});

test('real dashboard keeps routine farm samples in the power frame and announces a specific affected member', () => {
 const f = fixture(), key = 'storageFarm.storagesStatusJson';
 f.ctx.window.NexoWattDashboardProcesses = {current:()=>({state:'ok',observedAt:f.now(),failed:[],paused:[],deviceHealth:{state:'ok',offline:[],totalOffline:0}})};
 f.state({'ems.core.schedulerAlive':true,'ems.core.schedulerHeartbeatAt':f.now(),'ems.gridMeasurementFresh':true});
 const sample = (differenceW, options = {}) => ({ dispatchKey:'a', name:'Speicher Nord', online:true,
   powerComparison:{v:1,targetW:636,measuredW:636-differenceW,differenceW,commandAt:f.now()-300,sampledAt:f.now()-100,validUntil:f.now()+1000,warning:differenceW>200}, ...options });
 const push = rows => {
   const patch = {[key]:{value:JSON.stringify(rows),ts:f.now()}};
   const changed = f.ctx.nwDashboardAlarmChanged(patch,f.ctx.state);
   Object.assign(f.ctx.state, patch);
   if (changed) f.ctx.nwRefreshDashboardStatus();
   return changed;
 };
 f.ctx.nwRefreshDashboardStatus();
 assert.equal(push([sample(60)]),false);
 assert.equal(push([sample(200)]),false);
 assert.equal(f.text('sideStatusText'),'Alle Systeme normal');
 assert.equal(push([sample(201)]),true);
 assert.equal(f.text('sideStatusText'),'Speicherabweichung: Speicher Nord · 201 W');
 assert.equal(push([sample(202)]),false);
 assert.equal(f.text('sideStatusText'),'Speicherabweichung: Speicher Nord · 201 W');
 f.side();
 assert.equal(f.text('sideStatusText'),'Speicherabweichung: Speicher Nord · 202 W');
 assert.equal(push([sample(202),sample(250,{name:'Süd',dispatchKey:'b'})]),true);
 assert.equal(f.text('sideStatusText'),'Speicherabweichung: Speicher Nord · 202 W (+1)');
 assert.match(f.text('sideStatusDeviceNames'),/Süd · 250 W/);
 assert.equal(push([sample(199)]),true);
 assert.equal(f.text('sideStatusText'),'Alle Systeme normal');
 assert.equal(f.text('sideStatusDeviceNames'),'');
 assert.equal(push([sample(201)]),true);
 f.advance(1001);f.side();
 assert.equal(f.text('sideStatusText'),'Alle Systeme normal');
});
