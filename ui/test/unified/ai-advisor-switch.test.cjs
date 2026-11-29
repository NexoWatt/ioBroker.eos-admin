'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { AiAdvisorModule } = require('../../ems/modules/ai-advisor');

test('customer switch updates both persisted advisory outputs immediately while repeated ticks stay throttled', async () => {
    const states = new Map();
    const targets = new Set();
    let writes = 0;
    const enabled = { value: true, ts: Date.now() };
    const advisor = new AiAdvisorModule({
        config: { aiAdvisor: { enabled: true, minIntervalSec: 3600 } },
        stateCache: { 'settings.aiAdvisorEnabled': enabled },
        async setObjectNotExistsAsync() {},
        async getStateAsync() { return null; },
        async setStateAsync(id, state) {
            targets.add(id);
            assert.ok(state);
            states.set(id, state.val);
            writes++;
        },
    }, null);
    for (const on of [true, false, true, false]) {
        enabled.value = on;
        await advisor.tick();
        assert.equal(states.get('aiAdvisor.enabled'), on);
        assert.equal(states.get('aiAdvisor.advisoryOnly'), true);
        assert.equal(JSON.parse(states.get('aiAdvisor.snapshotJson')).enabled, on);
        const count = writes;
        await advisor.tick();
        assert.equal(writes, count);
    }
    assert.ok([...targets].every(id => id.startsWith('aiAdvisor.')));
});
