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
