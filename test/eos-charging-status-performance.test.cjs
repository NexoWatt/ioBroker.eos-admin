'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chargingPool, liveCard } = require('./fixtures/eos-charging-status-performance.cjs');

test('multi-point storage approval rechecks current configuration in linear time and honors the first matching assignment', () => {
    const f = chargingPool();
    assert.equal(f.credit(), 4000);
    assert.ok(f.reads() <= 50);
    f.wallboxes[0].storageAssistCustomerAllowed = false;
    f.wallboxes.push({ key: 'lp0', storageAssistCustomerAllowed: true, enabled: true });
    assert.equal(f.credit(), 0);
});
test('unchanged audit text is parsed once while direct safety changes, new readings and locale stay live', () => {
    const f = liveCard();
    for (let i = 0; i < 3; i++) assert.equal(f.read().chargingCount, 24);
    assert.deepEqual(f.counts(), {parses:1, formats:1});
    f.values['chargingManagement.wallboxes.lp0.faultActive'] = true;
    assert.equal(f.read().errorCount, 1);
    f.page.document.documentElement.lang = 'en';
    assert.match(f.read().items[1].headline, /3\.2/);
    f.wallboxes[1].measuredPowerW = 4200;
    f.values['chargingManagement.audit.snapshotJson'] = JSON.stringify({wallboxes:f.wallboxes});
    assert.match(f.read().items[1].headline, /4\.2/);
    assert.deepEqual(f.counts(), {parses:2, formats:2});
});

test('dashboard resolves competing EMS reports by station, sample time and quality', () => {
    const f = liveCard();
    const now = Date.now(), old = now - 10000;
    const auditKey = 'chargingManagement.audit.snapshotJson';
    const prefix = 'chargingManagement.wallboxes.';
    const metadata = f.page.window.latestState = {};
    function state(key, value, ts, q = 0, ack = true) {
        f.values[key] = value;
        metadata[key] = {value, ts, q, ack};
    }
    const west = {safe:'lp1', name:'West', online:true, connected:true, charging:true,
        measurementQuality:'measured', measuredPowerW:3700, vehicleDemandConfirmed:true};
    const east = {...west, safe:'lp2', name:'East', online:false, charging:false, measuredPowerW:0};
    function audit(rows, ts = now, q = 0) {
        state(auditKey, JSON.stringify({schemaVersion:1, ts, wallboxes:rows}), now, q);
    }
    audit([west, east]);
    state(prefix+'lp1.cfgEnabled', true, old);
    state(prefix+'lp1.online', false, old);
    state(prefix+'lp1.reason', 'OFFLINE', old);
    state(prefix+'retired.cfgEnabled', true, old);
    state(prefix+'retired.name', 'Alte Zuordnung', old);
    state(prefix+'retired.online', false, old);
    let m = f.read();
    assert.deepEqual(Array.from(m.items, x=>x.name), ['West','East']);
    assert.match(m.items[0].headline, /3,7 kW/);
    assert.match(m.items[1].headline, /offline/i);
    assert.equal(m.chargingCount, 1);
    state(prefix+'lp1.online', false, now + 1);
    m = f.read();
    assert.match(m.items[0].headline, /offline/i);
    assert.equal(m.items[0].charging, false, 'a previous power sample cannot keep a disconnected point charging');
    state(prefix+'lp1.online', false, now + 1, 0x40);
    assert.match(f.read().items[0].headline, /3,7 kW/);
    state(prefix+'lp1.online', false, now + 1, 0, false);
    assert.match(f.read().items[0].headline, /3,7 kW/);
    state(prefix+'lp1.online', true, now + 1);
    audit([{...west, online:false}, east], old, 0x40);
    assert.doesNotMatch(f.read().items[0].headline, /offline/i);
    state(prefix+'lp1.online', false, old, 0x40);
    state(prefix+'lp1.name', 'West', old);
    assert.match(f.read().items[0].headline, /unbekannt/i);
    state(prefix+'lp1.online', false, now - 90000);
    state(prefix+'retired.cfgEnabled', true, now - 90000);
    audit([west, east], now - 60000);
    m = f.read();
    assert.deepEqual(Array.from(m.items, x=>x.name), ['West','East']);
    assert.match(m.items[0].headline, /unbekannt/i);
    assert.equal(m.items[0].hasMeterSample, false);
    state(prefix+'lp1.online', true, now, 0x40);
    assert.match(f.read().items[0].headline, /unbekannt/i);
    audit([west], now + 90000);
    assert.match(f.read().items[0].headline, /unbekannt/i);
});
