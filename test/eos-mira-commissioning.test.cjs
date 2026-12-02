'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { planDeviceEms, getDeviceEmsReferences } = require('../src/lib/eosDeviceEmsPlan');
const { EosDeviceEmsService, projectDeviceEmsConfig } = require('../src/lib/eosDeviceEmsService');

const requestId = '12b3b927-0326-414c-a8be-12a576e44ae4';
const bus = 'a'.repeat(64);
function device(id, role, extra = {}) {
    const baseId = `eos-admin.0.devices.${id}`;
    const row = {baseId, devId:id, name:`MIRA ${id}`, deviceClass:'heat', templateId:`heat.ovum.mira.${role}`,
        protocol:'modbusTcp', miraBus:bus, miraUnit:role === 'hsm' ? 110 : 111, enabled:true, ems:{mode:'auto'}, aliasMeta:{}, ...extra};
    const add = (key, unit, target, write = false) => {
        row.aliasMeta[key] = {id:`${baseId}.aliases.v1.${key}`, type:'number', unit, read:true, write, targetId:`${baseId}.${target}`};
    };
    if (role === 'wpm') add('r.power','W','measurement.electricalPowerW');
    else {
        add('ctrl.pvStatus','','control.pvStatus',true);
        add('r.pvStatus','','control.pvStatus');
        add('ctrl.pvPowerTargetW','W','control.pvPowerTargetW',true);
        add('r.pvPowerTargetW','W','control.pvPowerTargetW');
    }
    return row;
}
const hsm = device('hydro','hsm'), meter = device('meter','wpm');
const commissioned = {...hsm, ems:{mode:'auto',activation:{requested:true,requestId,limits:{maxPowerW:4500,miraSources:'confirmed'}}}};
const baseConfig = {datapoints:{gridPointPower:'meter.grid'}};
function plan(devices, config = baseConfig, more = {}) {
    return planDeviceEms({config,devices,allowedApps:['thermal'],referenceMeta:{'meter.grid':{type:'number',unit:'W',read:true}},...more});
}

test('commissioning both units maps one measured electrical flow and a prepared, inactive PV controller', () => {
    const r = plan([hsm,meter]);
    assert.equal(r.config.datapoints.consumer1Power, meter.aliasMeta['r.power'].id);
    assert.equal(r.config.datapoints.consumer2Power, undefined);
    assert.equal(r.config.settings.flowPowerDpIsW.consumer1Power, true);
    assert.equal(r.config.vis.flowSlots.consumers[0].consumerType, 'heatPump');
    const row = r.config.thermal.devices[0];
    assert.equal(row.slot,1);
    assert.equal(row.enabled,false);
    assert.equal(row.miraPvStatusId,hsm.aliasMeta['ctrl.pvStatus'].id);
    assert.equal(row.miraPvStatusReadId,hsm.aliasMeta['r.pvStatus'].id);
    assert.equal(row.miraPowerTargetId,hsm.aliasMeta['ctrl.pvPowerTargetW'].id);
    assert.equal(row.miraPowerTargetReadId,hsm.aliasMeta['r.pvPowerTargetW'].id);
    assert.equal(r.config.emsApps,undefined);
    assert.equal(plan([meter,hsm],r.config).changed,false);
    const refs=getDeviceEmsReferences(r.config);
    assert.ok(refs.read.includes(row.miraPvStatusReadId) && refs.write.includes(row.miraPvStatusId));
});

test('one explicit HSM confirmation activates the licensed thermal app, respecting later app/row disable and changed sources', () => {
    const r=plan([commissioned,meter]); const c=r.config;
    assert.equal(c.thermal.devices[0].enabled,true);
    assert.equal(c.thermal.devices[0].miraSourcesConfirmed,true);
    assert.equal(c.thermal.devices[0].maxPowerW,4500);
    assert.equal(c.eosDeviceEms.bindings[hsm.baseId].miraCommissionedMaxW,4500);
    assert.equal(c.emsApps.apps.thermal.enabled,true);
    assert.equal(plan([commissioned,meter],c).changed,false);
    const disabled=structuredClone(c); disabled.thermal.devices[0].enabled=false;
    assert.equal(plan([commissioned,meter],disabled).config.thermal.devices[0].enabled,false);
    const changed={...commissioned, ems: structuredClone(commissioned.ems)};
    changed.ems.activation.limits.maxPowerW=8000;
    assert.equal(plan([changed,meter],c).config.thermal.devices[0].enabled,false);
});

test('a configured WPM meter is adopted in the same slot across current and legacy exports, preserving readings and manual settings', () => {
    const physical = meter.aliasMeta['r.power'].targetId;
    const chosen = 'alias.0.waermepumpe.kW';
    const readTargets = { [chosen]: physical };
    const existing = { datapoints: { ...baseConfig.datapoints, consumer4Power: chosen, consumptionHeating: chosen },
        settings: { flowPowerDpIsW: { consumer4Power: false } },
        flowSlots: { consumers: [{}, {}, {}, {name:'WP Nord', dp:chosen, icon:'custom', alertWatts:1875}] } };
    const r = plan([commissioned, meter], existing, {readTargets});
    const id = meter.baseId, slot = r.config.vis.flowSlots.consumers[3];
    assert.deepEqual(r.config.datapoints, existing.datapoints);
    assert.deepEqual(r.config.settings, existing.settings);
    assert.deepEqual(r.config.flowSlots, existing.flowSlots);
    assert.equal(slot.name,'WP Nord'); assert.equal(slot.icon,'custom'); assert.equal(slot.alertWatts,1875);
    assert.equal(slot._eosDevice.baseId,id); assert.equal(slot.consumerType,'heatPump');
    const {bindings} = r.config.eosDeviceEms;
    assert.equal(bindings[id].miraFlowPowerId,chosen);
    assert.equal(bindings[id].miraPowerReadTargetId,physical);
    const thermalRow = r.config.thermal.devices[0];
    assert.equal(thermalRow.enabled,true); assert.equal(thermalRow.slot,4);
    const { miraBinding } = require('../ui/ems/consumers/ovum-mira');
    assert.equal(miraBinding(thermalRow, chosen, bindings, 4).powerReadId, meter.aliasMeta['r.power'].id);
    assert.equal(miraBinding(thermalRow, 'unrelated.0.power', bindings, 4), null);
    assert.equal(miraBinding(thermalRow, chosen, bindings, 3), null);
    assert.ok(getDeviceEmsReferences({flowSlots:existing.flowSlots}).read.includes(chosen));
    assert.equal(plan([meter,commissioned], r.config, {readTargets}).changed,false);
    const disabled = plan([commissioned,{...meter,enabled:false}], r.config, {readTargets});
    assert.deepEqual(disabled.config.datapoints,existing.datapoints);
    assert.equal(disabled.config.thermal.devices[0].enabled,false);
});

test('an unchanged legacy-owned WPM on explicit consumer 2 survives takeover without reclaiming edited or foreign slots', () => {
    const wpm = {...meter, ems:{mode:'heatPump',flowSlot:2}};
    const id = wpm.aliasMeta['r.power'].id, physical = wpm.aliasMeta['r.power'].targetId;
    const old = 'alias.0.customer.WP_kW', readTargets = {[old]:physical};
    const identity = {v:1,baseId:wpm.baseId,devId:wpm.devId,mode:'consumptionMeter'};
    const legacy = {datapoints:{consumer2Power:old},settings:{flowPowerDpIsW:{consumer2Power:false}},
        flowSlots:{core:{pvName:'Dach Ost'},producers:[{name:'Nebengebäude',powerId:'legacy.pv'}],
            consumers:[{name:'Büro',powerId:'legacy.office'}, {name:'WP Kunde',icon:'custom',consumerType:'heatPump',powerId:old,_eosDevice:identity}]},
        eosDeviceEms:{v:1,bindings:{[wpm.baseId]:{target:'consumer2Power',mode:'consumptionMeter',miraWpm:true}}}};
    const expected = structuredClone(legacy);
    const first = plan([wpm],legacy,{readTargets});
    assert.equal(first.statuses[0].code,'MEASUREMENT_MAPPED');
    assert.deepEqual(legacy,expected);
    assert.deepEqual(first.config.flowSlots,legacy.flowSlots);
    assert.deepEqual(first.config.datapoints,legacy.datapoints);
    assert.deepEqual(first.config.settings,legacy.settings);
    assert.deepEqual(first.config.vis.flowSlots,legacy.flowSlots);
    assert.equal(first.config.eosDeviceEms.bindings[wpm.baseId].miraPowerReadTargetId,physical);
    assert.equal(first.config.eosDeviceEms.bindings[wpm.baseId].miraPreserveMeter,undefined);
    assert.equal(first.config.thermal,undefined);
    assert.equal(plan([wpm],first.config,{readTargets}).changed,false);
    const withModernProducers = structuredClone(legacy);
    withModernProducers.vis = {flowSlots:{producers:[{name:'Aktuelle PV'}],core:{pvName:'Dach West'}}};
    const mixed = plan([wpm],withModernProducers,{readTargets});
    assert.equal(mixed.statuses[0].code,'MEASUREMENT_MAPPED');
    assert.deepEqual(mixed.config.vis.flowSlots,{...withModernProducers.vis.flowSlots,consumers:legacy.flowSlots.consumers});
    const readOnly = structuredClone(legacy);
    Object.assign(readOnly.flowSlots.consumers[0],{type:'Heizstab',dpId:'legacy.office',
        ctrl:{enabled:true,switchReadId:'meter.0.readback',stages:[{writeDp:'unused.in.flow.slot'}]}});
    readOnly.heatingRod = {devices:[{slot:4,stages:[{writeDp:'relay.0.other'}]}]};
    const passive = plan([wpm],readOnly,{readTargets});
    assert.equal(passive.statuses[0].code,'MEASUREMENT_MAPPED');
    assert.deepEqual(passive.config.vis.flowSlots,readOnly.flowSlots);
    for (const edit of [
        c => {c.datapoints.consumer2Power = '';},
        c => {c.datapoints.consumer2Power = 'another.0.power';},
        c => {c.flowSlots.consumers[1].powerId = 'another.0.power';},
        c => {c.flowSlots.consumers[1].consumerType = 'generic';},
        c => {c.flowSlots.consumers[1]._eosDevice.baseId = 'external.0.devices.meter';},
        c => {delete c.flowSlots.consumers[1]._eosDevice;},
        c => {c.flowSlots.consumers[0]._eosDevice = {...identity};},
        c => {c.flowSlots.consumers[0].ctrl = {switchWriteId:'customer.0.manualControl'};},
        c => {
            Object.assign(c.flowSlots.consumers[0],{category:'immersion',ctrl:{dpId:'relay.0.stage1'}});
            c.heatingRod = {devices:[{stageCount:1}]};
        },
        c => {
            c.flowSlots.consumers[0].consumerType = 'heatingRod';
            c.heatingRod = {devices:[{slot:4}, {consumerSlot:1,stages:[{writeDp:'relay.0.stage1'}]}]};
        },
        c => {c.datapoints.consumer1Power = id;},
        c => {c.vis = {flowSlots:{consumers:[]}};},
        c => {c.vis = {flowSlots:null};},
        c => {c.vis = {flowSlots:{consumers:[{}, {consumerType:'heatPump',name:'Manuell'}]}};},
        c => {c.vis = {flowSlots:{consumers:[{}, {_eosDevice:{...identity,baseId:'other.0.devices.wp'}}]}};},
        c => {c.eosDeviceEms.bindings[wpm.baseId].miraPowerReadTargetId = 'old.0.power';},
    ]) {
        const modified = structuredClone(legacy);
        edit(modified);
        const rerun = plan([wpm],modified,{readTargets});
        assert.notEqual(rerun.statuses[0].status,'mapped');
        assert.deepEqual(rerun.config,modified);
    }
});

test('explicit heat pump meter uses the chosen slot for a plain meter or WPM and rejects actual conflicting assignments', () => {
    const flowSlot = 7;
    for (const dev of [meter,{...meter,templateId:'meter.fixture',deviceClass:'meter'}]) {
        const selected = {...dev, ems:{mode:'heatPump', flowSlot}};
        const r = plan([selected]);
        assert.equal(r.config.datapoints.consumer7Power,dev.aliasMeta['r.power'].id);
        assert.equal(r.config.vis.flowSlots.consumers[6].consumerType,'heatPump');
        assert.equal(r.config.thermal,undefined);
        const changed = {...selected,ems:{mode:'heatPump',flowSlot:3}};
        assert.equal(plan([changed],r.config).statuses[0].status,'conflict');
        const duplicate = {...r.config, datapoints:{...r.config.datapoints,consumer2Power:dev.aliasMeta['r.power'].targetId}};
        assert.equal(plan([selected],duplicate).statuses[0].code,'MEASUREMENT_ALREADY_ASSIGNED');
        const occupied = {datapoints:{consumer7Power:'other.0.measurement'}};
        assert.deepEqual(plan([selected],occupied).config,occupied);
    }
});

test('one integrated owner retains imported and newly added meters under the historic namespace after takeover', () => {
    const namespace = 'nexowatt-devices.0';
    const historical = row => JSON.parse(JSON.stringify(row).replaceAll('eos-admin.0.devices.', namespace + '.devices.'));
    const old = historical(device('wpAlt', 'wpm', {name:'Wärmepumpe'}));
    const added = historical(device('wpNeu', 'wpm', {name:'Wärmepumpe', miraBus:'b'.repeat(64)}));
    const external = 'alias.0.altanlage.waermepumpeLeistung';
    const readTargets = {[external]:old.aliasMeta['r.power'].targetId};
    const initial = {datapoints:{consumer5Power:external, consumptionHeating:external},
        settings:{flowPowerDpIsW:{consumer5Power:false}},
        flowSlots:{consumers:[{}, {}, {}, {}, {name:'Bestehende WP', dp:external, icon:'custom'}]}};
    const integrated = plan([old],initial,{namespace,readTargets}).config;
    const updated = plan([added,old],integrated,{namespace,readTargets}).config;
    assert.equal(updated.datapoints.consumer1Power,added.aliasMeta['r.power'].id);
    assert.equal(updated.datapoints.consumer5Power,external);
    assert.equal(updated.datapoints.consumptionHeating,external);
    assert.deepEqual(updated.vis.flowSlots.consumers[4],integrated.vis.flowSlots.consumers[4]);
    assert.deepEqual(updated.eosDeviceEms.bindings[old.baseId],integrated.eosDeviceEms.bindings[old.baseId]);
    assert.equal(updated.settings.flowPowerDpIsW.consumer5Power,false);
    assert.equal(updated.thermal,undefined);
    assert.equal(plan([old,added],updated,{namespace,readTargets}).changed,false);
});

test('parallel device namespaces with identical device IDs retain separate live heat pumps across save, empty inventory and removal', () => {
    const external = dev => JSON.parse(JSON.stringify(dev).replaceAll('eos-admin.0.devices.', 'nexowatt-devices.0.devices.'));
    const foreignMeter = external(meter), foreignHsm = external(commissioned);
    const installed = plan([foreignHsm, foreignMeter], baseConfig, { namespace: 'nexowatt-devices.0' }).config;
    installed.datapoints.consumptionHeating = foreignMeter.aliasMeta['r.power'].id;
    installed.settingsConfig = { evcsList:[{ enabled:true, _eosDevice:{v:1,baseId:'nexowatt-devices.0.devices.charger'},
        setCurrentAId:'nexowatt-devices.0.devices.charger.aliases.v1.ctrl.currentLimitA' }] };
    const local = plan([commissioned,meter], installed, {namespace:'eos-admin.0'}).config;
    assert.equal(local.datapoints.consumer1Power,foreignMeter.aliasMeta['r.power'].id);
    assert.equal(local.datapoints.consumer2Power,meter.aliasMeta['r.power'].id);
    assert.equal(local.datapoints.consumptionHeating,installed.datapoints.consumptionHeating);
    assert.equal(local.thermal.devices.length,2);
    assert.deepEqual(local.thermal.devices[0],installed.thermal.devices[0]);
    assert.equal(local.thermal.devices[1].enabled,true);
    assert.deepEqual(local.settingsConfig,installed.settingsConfig);
    const removed = plan([],local,{namespace:'eos-admin.0'}).config;
    assert.equal(removed.datapoints.consumer2Power,'');
    assert.equal(removed.thermal.devices[1].enabled,false);
    assert.equal(removed.datapoints.consumer1Power,installed.datapoints.consumer1Power);
    assert.deepEqual(removed.thermal.devices[0],installed.thermal.devices[0]);
    assert.deepEqual(removed.settingsConfig,installed.settingsConfig);
    assert.equal(plan([],removed,{namespace:'eos-admin.0'}).changed,false);
    assert.throws(() => plan([foreignMeter],installed,{namespace:'eos-admin.0'}), {code:'EOS_EMS_PLAN_DEVICE_NAMESPACE'});
});

test('license, grid, confirmed source and electrical limit are individually enforced before enabling the writer', () => {
    for (const scenario of ['license','grid','miraSources','maxPowerW']) {
        const dev=structuredClone(commissioned);
        if (['miraSources','maxPowerW'].includes(scenario)) delete dev.ems.activation.limits[scenario];
        const r=plan([dev,meter],baseConfig, scenario==='license'?{allowedApps:[]}:scenario==='grid'?{referenceMeta:{}}:{});
        assert.equal(r.config.thermal.devices[0].enabled,false,scenario);
        assert.equal(r.config.emsApps?.apps?.thermal?.enabled,undefined);
        assert.equal(r.statuses.find(s=>s.devId===hsm.devId).code,'ACTIVATION_PENDING');
    }
});

test('different buses, ambiguous cascades and removed pumps cannot retain or create an HSM writer', () => {
    assert.equal(plan([hsm]).config.thermal,undefined);
    const r=plan([commissioned,meter]);
    const meter2=device('other','wpm',{miraUnit:112});
    const casc=plan([commissioned,meter,meter2],r.config);
    assert.equal(casc.config.thermal.devices[0].enabled,false);
    assert.ok(casc.config.datapoints.consumer2Power);
    assert.equal(casc.config.thermal.devices.length,1);
    assert.equal(plan([commissioned,meter],casc.config).config.thermal.devices[0].enabled,false);
    const missing=plan([commissioned],r.config);
    assert.equal(missing.config.thermal.devices[0].enabled,false);
    assert.equal(missing.config.datapoints.consumer1Power,'');
    const restored=plan([commissioned,meter],missing.config);
    assert.equal(restored.config.datapoints.consumer1Power,meter.aliasMeta['r.power'].id);
    assert.equal(restored.config.thermal.devices[0].enabled,false);
    assert.equal(plan([commissioned,{...meter,miraBus:'b'.repeat(64)}]).config.thermal,undefined);
    assert.equal(plan([commissioned, {...meter,miraBus:'b'.repeat(64)}],r.config).config.thermal.devices[0].enabled,false);
    assert.equal(plan([{...commissioned,miraWpmDeviceId:''},meter]).config.thermal,undefined);
    assert.equal(plan([{...commissioned,miraWpmDeviceId:'missing'},meter]).config.thermal,undefined);
});

test('deliberately selected separate RTU links are supported once and never shared by two managers', () => {
    const pair={...commissioned,protocol:'modbusRtu',miraWpmDeviceId:'meter'};
    const local={...meter,protocol:'modbusRtu',miraBus:'b'.repeat(64)};
    assert.equal(plan([pair,local]).config.thermal.devices[0].enabled,true);
    assert.equal(plan([{...pair,miraFraming:'1'.repeat(64)}, {...local,miraBus:bus,miraFraming:'2'.repeat(64)}]).config.thermal,undefined);
    const rival=device('rival','hsm',{protocol:'modbusRtu',miraBus:'c'.repeat(64),miraWpmDeviceId:'meter'});
    assert.equal(plan([pair,local,rival]).config.thermal,undefined);
});

test('manual slots and control targets survive, repeated discovery cannot reinsert a deleted mapping', () => {
    const c=structuredClone(baseConfig);
    c.datapoints.consumer1Power='manual.kW';
    c.vis={flowSlots:{consumers:[{name:'Küche'}, {name:'Kältekreis'}]}};
    c.thermal={devices:[{slot:3,enabled:false,type:'sgready',name:'manuell'}]};
    const r=plan([commissioned,meter],c);
    assert.equal(r.config.datapoints.consumer1Power,'manual.kW');
    assert.equal(r.config.datapoints.consumer4Power,meter.aliasMeta['r.power'].id);
    assert.deepEqual(r.config.thermal.devices[0],c.thermal.devices[0]);
    const edited=structuredClone(r.config); edited.datapoints.consumer4Power='';
    const replay=plan([commissioned,meter],edited);
    assert.equal(replay.config.datapoints.consumer4Power,'');
    assert.equal(replay.config.thermal.devices[1].enabled,false);
    const other={...baseConfig,thermal:{devices:[{slot:3,enabled:true,setpointId:hsm.aliasMeta['ctrl.pvPowerTargetW'].targetId}]}};
    assert.equal(plan([commissioned,meter],other).config.thermal.devices.length,1);
    const legacy=projectDeviceEmsConfig({...baseConfig, flowSlots:{consumers:[{powerId:'manual.preexisting'}]}});
    assert.equal(plan([hsm,meter],legacy).config.thermal.devices[0].slot,2);
    assert.ok(getDeviceEmsReferences(legacy).read.includes('manual.preexisting'));
    const full=structuredClone(baseConfig); for(let idx=1;idx<=10;idx++) full.datapoints[`consumer${idx}Power`]=`other.${idx}`;
    assert.equal(plan([hsm,meter],full).statuses.find(s=>s.devId==='meter').code,'MIRA_FLOW_FULL');
    delete full.datapoints.consumer10Power;
    assert.equal(plan([hsm,meter],full).config.thermal.devices[0].slot,10);
});

test('restart inventory transports protocol+unit grouping without hostnames or login values',async () => {
    const devices=[{id:'hydro',templateId:hsm.templateId,protocol:'modbusTcp',connection:{host:'Heating.local',unitId:110,miraWpmDeviceId:'meter',login:'not-shared'}},
        {id:'meter',templateId:meter.templateId,protocol:'modbusTcp',connection:{host:'heating.local',port:502,unitId:111}}];
    const snap={namespace:'eos-admin.0',devices,moduleEnabled:true,ready:true,generation:1};
    const service=new EosDeviceEmsService({owner:{getForeignStateAsync:async()=>null,getForeignObjectsAsync:async()=>({})},getSnapshot:()=>snap,canRun:()=>true,apply:async()=>{}});
    const inv=await service.inventory(snap);
    assert.match(inv[0].miraBus,/^[a-f0-9]{64}$/); assert.equal(inv[0].miraBus,inv[1].miraBus);
    assert.equal(inv[0].miraWpmDeviceId,'meter'); assert.equal(inv[1].miraUnit,111);
    assert.doesNotMatch(JSON.stringify(inv),/heating.local|not-shared/i);
    await service.stop();
});
