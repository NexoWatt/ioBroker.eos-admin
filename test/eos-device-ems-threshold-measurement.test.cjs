'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DatapointRegistry } = require('../ui/ems/datapoints');
const { ThresholdControlModule } = require('../ui/ems/modules/threshold-control');

test('hosted threshold settings accept defined control values without rewriting another rule or fabricating zero', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    const token = await h.login('kunde');
    h.adapter.config.enableThresholdControl = true;
    h.adapter.config.threshold = { rules: [{ idx: 1, enabled: true }] };
    const set = (key, value) => h.request('/api/set', { token, method: 'POST', body: { scope: 'threshold', key, value } });
    const state = key => h.states.get('eos-admin.0.threshold.user.r1.' + key)?.val;
    assert.equal((await set('r1.enabled', 'false')).status, 200);
    assert.equal(state('enabled'), false);
    assert.equal(state('mode'), 0);
    assert.equal((await set('r1.mode', '2')).status, 200);
    assert.equal(state('mode'), 2);
    for (const [key, val] of [['r0.enabled', false], ['r1.mode', 3], ['r1.mode', []], ['r1.enabled', 'unknown'],
        ['r1.threshold', null], ['r1.minOnSec', '  '], ['r1.minOffSec', false]]) {
        assert.equal((await set(key, val)).status, 400);
    }
    assert.equal(state('mode'), 2);
    assert.equal(state('enabled'), true);
    assert.equal((await set('r1.minOffSec', 0)).status, 200);
    assert.equal(state('minOffSec'), 0);
});

async function makeRule(config = {}) {
    const namespace = 'eos-admin.0';
    const inputId = namespace + '.derived.temperature';
    const outputId = 'field.heater.enable';
    const states = new Map();
    const foreign = new Map();
    const relayWrites = [];
    const adapter = {
        namespace, log: { warn() {}, debug() {}, info() {} },
        config: { enableThresholdControl: true, threshold: { rules: [{ idx: 1, enabled: true, inputId, outputId,
            outputType: 'boolean', compare: 'above', threshold: 20, maxAgeMs: 5000,
            onValue: true, offValue: false, safetyRelevant: false, ...config }] } },
        async setObjectNotExistsAsync() {},
        async getStateAsync(id) { return states.get(id) ?? null; },
        async getForeignStateAsync(id) { return foreign.get(id) ?? null; },
        async setStateAsync(id, val) { states.set(id, { val, ack: true, ts: Date.now() }); },
        async setForeignStateAsync(id, value) {
            if (id === outputId) relayWrites.push(value);
            dp.handleStateChange(id, { val: value, ack: true, ts: Date.now() });
        },
    };
    const dp = new DatapointRegistry(adapter, []);
    const rule = new ThresholdControlModule(adapter, dp);
    await rule.init();
    const sample = async (metadata = {}) => {
        dp.handleStateChange(inputId, { val: 25, ack: true, ts: Date.now(), ...metadata });
        await rule.tick();
    };
    return { namespace, dp, sample, relayWrites, states, foreign, outputId };
}

test('threshold automatic switching requires a confirmed, dated measurement before a relay can turn on', async () => {
    const { namespace, dp, sample, relayWrites, states } = await makeRule();
    for (const invalid of [{ ack: false }, { q: 0x40 }, { ts: undefined }, { ts: Date.now()+60000 }, { ts: Date.now()-60000 }]) {
        await sample();
        assert.equal(relayWrites.at(-1), true, 'confirmed local measurement must switch on');
        await sample(invalid);
        assert.equal(relayWrites.at(-1), false);
        assert.equal(states.get('threshold.rules.r1.status').val, 'stale-safe-stop');
    }
    dp.handleStateChange(namespace + '.threshold.user.r1.mode', { val: 2, ack: true, ts: Date.now() });
    await sample({ ack: false });
    assert.equal(relayWrites.at(-1), true, 'explicit manual on remains available');
    dp.handleStateChange(namespace + '.threshold.user.r1.mode', { val: 0, ack: true, ts: Date.now() });
    await sample({ ack: false });
    assert.equal(relayWrites.at(-1), false, 'manual off remains available');
});

test('required relay feedback distinguishes a new acknowledgement from an old reading or an echoed command', async t => {
    const start = Date.now();
    t.mock.timers.enable({ apis: ['Date'], now: start });
    const { sample, relayWrites, states, foreign, outputId } = await makeRule({ requireReadback: true });
    const status = () => states.get('threshold.rules.r1.status').val;
    const report = (val, flags = {}) => foreign.set(outputId, { val, ack: true, ts: Date.now(), ...flags });
    report(true, { ts: start-100 });
    await sample();
    assert.equal(status(), 'readback_pending', 'old matching status cannot acknowledge new write');
    for (const extra of [{ ack: false }, { q: 0x80 }, { ts: start+60000 }, { ts: start-60000 }, { val: 'unexpected' }]) {
        t.mock.timers.tick(100);
        report(true, extra); await sample();
        assert.equal(status(), 'readback_pending');
    }
    report('false'); await sample();
    assert.equal(status(), 'readback_pending', 'string false cannot confirm on');
    report(1); await sample();
    assert.equal(status(), 'active');
    assert.deepEqual(relayWrites, [true], 'await asynchronous feedback without another normal command');
    t.mock.timers.tick(100);
    report(false, { ack: false });
    await assert.rejects(sample({ ack: false }), /threshold-stale-stop-failed/);
    assert.equal(status(), 'readback_pending');
    t.mock.timers.tick(100);
    report(0); await sample({ ack: false });
    assert.equal(status(), 'stale-safe-stop');
    assert.deepEqual(relayWrites, [true,false]);
});

test('required numeric feedback respects the configured raw on/off levels', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const { sample, states, foreign, outputId } = await makeRule({ requireReadback: true, outputType: 'number', onValue: 2, offValue: -2 });
    await sample();
    t.mock.timers.tick(100);
    for (const val of [true, '', -2]) {
        foreign.set(outputId, { val, ack: true, ts: Date.now() });
        await sample();
        assert.equal(states.get('threshold.rules.r1.readbackOk').val, false);
    }
    foreign.set(outputId, { val: '2', ack: true, ts: Date.now() });
    await sample();
    assert.equal(states.get('threshold.rules.r1.readbackOk').val, true);
});

test('threshold retains customer dwell times across weeks and reports a pending transition until it is allowed', async t => {
    const now = Date.now();
    t.mock.timers.enable({ apis: ['Date'], now });
    const { namespace, dp, sample, relayWrites, states } = await makeRule({ minOnSec: 0, minOffSec: 0 });
    for (const key of ['minOnSec', 'minOffSec']) {
        dp.handleStateChange(namespace + '.threshold.user.r1.' + key, { val: 60, ack: true, ts: now - 8 * 86400000 });
    }
    const status = () => states.get('threshold.rules.r1.status').val;
    await sample();
    t.mock.timers.tick(1000);
    await sample({ val: 10 });
    assert.deepEqual(relayWrites, [true], 'keep running until the configured minimum on-time expires');
    assert.equal(status(), 'pending_off');
    t.mock.timers.tick(59000);
    await sample({ val: 10 });
    assert.equal(status(), 'inactive');
    await sample();
    assert.deepEqual(relayWrites, [true, false], 'keep stopped until the configured minimum off-time expires');
    assert.equal(status(), 'pending_on');
    t.mock.timers.tick(60000);
    await sample();
    assert.equal(status(), 'active');
    assert.deepEqual(relayWrites, [true, false, true]);
});

test('relay customer settings, typed commands and bounds survive the hosted API round trip', async t => {
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const h = await createHarness();
    t.after(() => h.close());
    h.adapter.config.enableRelayControl = true;
    h.adapter.config.relay = { relays: [
        { idx: 1, type: 'boolean', writeId: 'field.switch', readId: 'field.actual' },
        { idx: 2, type: 'number', writeId: 'field.level', min: null, max: null, step: null },
        { idx: 3, type: 'number', writeId: 'field.limit', min: 0, max: 9, step: 5 },
        { idx: 4, type: 'boolean', writeId: 'field.locked', userCanToggle: false },
        { idx: 5, type: 'number', writeId: 'field.locked.number', userCanSetValue: false },
    ] };
    const customer = await h.login('kunde');
    const admin = await h.login('admin');
    const set = (key, value, token = customer) => h.request('/api/set', { token, method: 'POST', body: { scope: 'relay', key, value } });
    for (const [input, output] of [[false, false], ['false', false], ['0', false], [0, false], [true, true], ['1', true], [1, true]]) {
        const res = await set('r1.switch', input);
        assert.equal(res.status, 200, res.text);
        assert.equal(h.states.get('field.switch').val, output);
    }
    for (const val of [null, 'unknown', [], 2]) assert.equal((await set('r1.switch', val)).status, 400);
    assert.equal((await set('r0.switch', false)).status, 400);
    assert.equal(h.states.get('field.switch').val, true);
    h.states.set('field.actual', { val: 'false', ack: true, ts: Date.now() });
    const list = async () => (await h.request('/api/relay/snapshot', { token: customer })).data.relays;
    let rows = await list();
    assert.equal(rows[0].val, false);
    assert.equal(rows[3].userCanToggle, false);
    assert.equal(rows[4].userCanSetValue, false);
    assert.equal((await set('r4.switch', true)).status, 403);
    assert.equal((await set('r5.value', 4)).status, 403);
    assert.equal(h.states.has('field.locked'), false);
    assert.equal(h.states.has('field.locked.number'), false);
    assert.equal((await set('r4.switch', true, admin)).status, 200);
    assert.equal(h.states.get('field.locked').val, true);
    assert.equal((await set('r2.value', '50')).status, 200);
    assert.equal(h.states.get('field.level').val, 50);
    for (const val of [null, true, '', []]) assert.equal((await set('r2.value', val)).status, 400);
    assert.equal(h.states.get('field.level').val, 50);
    assert.equal((await set('r3.value', 10)).status, 200);
    assert.ok(h.states.get('field.limit').val <= 9);
    h.states.set('field.actual', { val: 'unavailable', ack: true, ts: Date.now() });
    rows = await list();
    assert.equal(rows[0].val, null);
    assert.equal(rows[1].min, null);
    assert.equal(rows[1].max, null);
});

for (const compare of ['above', 'below']) {
    test(compare + ': a stable sample exactly at a zero-hysteresis threshold never alternates the relay', async () => {
        const { sample, relayWrites } = await makeRule({ compare, threshold: 20, hysteresis: 0 });
        for (let n = 0; n < 4; n++) await sample({ val: 20 });
        assert.deepEqual(relayWrites, [true]);
        await sample({ val: compare === 'above' ? 19 : 21 });
        assert.deepEqual(relayWrites, [true, false]);
    });
}
