'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DatapointRegistry } = require('../ui/ems/datapoints');
const { ThresholdControlModule } = require('../ui/ems/modules/threshold-control');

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
