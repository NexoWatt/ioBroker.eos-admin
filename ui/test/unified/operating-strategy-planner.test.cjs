'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { OperatingStrategiesModule } = require('../../ems/modules/operating-strategies');

// Local calendar dates deliberately avoid assumptions about the host time zone.
const at = (day, hour, minute = 0) => new Date(2026, 10, day, hour, minute);
const planner = config => new OperatingStrategiesModule({ config, setStateAsync: async () => {} }, null);

test('a night window belongs to its start day, including the Sunday-to-Monday boundary', () => {
    const plan = planner({});
    for (const schedule of [
        { mode: 'timeWindow', startTime: '23:30', endTime: '00:30' },
        { mode: 'dailyTime', atTime: '23:30', windowMinutes: 60 },
    ]) {
        const rule = { schedule: { ...schedule, weekdays: ['sun'] } };
        for (const [date, expected] of [
            [at(29, 0, 15), false], [at(29, 23, 29), false], [at(29, 23, 30), true],
            [at(30, 0, 29), true], [at(30, 0, 30), false], [at(30, 23, 30), false],
        ]) assert.equal(plan._schedule(rule, date).active, expected, `${schedule.mode} at ${date}`);
    }
});

test('a 1440-minute daily check starts at the configured time on the selected day', () => {
    const plan = planner({});
    const rule = { schedule: { mode: 'dailyTime', atTime: '14:00', windowMinutes: 1440, weekdays: ['sun'] } };
    for (const [date, expected] of [
        [at(29, 13, 59), false], [at(29, 14), true], [at(30, 13, 59), true], [at(30, 14), false],
    ]) assert.equal(plan._schedule(rule, date).active, expected, String(date));
});

test('an explicit empty day selection stays inactive, while a legacy schedule defaults to every day', () => {
    const plan = planner({});
    for (const schedule of [{ mode: 'continuous' }, { mode: 'dailyTime', atTime: '00:00' }, { mode: 'timeWindow', startTime: '00:00', endTime: '01:00' }]) {
        assert.equal(plan._schedule({ schedule }, at(30, 0)).active, true);
        assert.equal(plan._schedule({ schedule: { ...schedule, weekdays: [] } }, at(30, 0)).active, false);
    }
});

test('rules distinguish an unavailable tariff price from a confirmed free or negative price', async () => {
    const plan = planner({});
    const tariff = {};
    plan.adapter._emsBudget = { gates: { tariff } };
    const resource = { sourceId: 'evcs:car', strategyEnabled: true };
    const rule = {
        ruleType: 'switchState', targetResourceId: resource.sourceId, target: { state: 'on' },
        conditions: [{ sourceRef: 'system', metric: 'electricityPriceCtKWh', operator: 'lte', value: 0 }],
    };
    for (const [price, expected, status] of [[null, null, 'blocked'], ['', null, 'blocked'], [false, null, 'blocked'], [0, 0, 'request'], [-0.05, -5, 'request'], [0.35, 35, 'inactive']]) {
        tariff.currentPriceEurKwh = price;
        const system = await plan._systemState({});
        assert.equal(system.electricityPriceCtKWh, expected);
        const outcome = plan._evaluateRule(rule, 'winter', { [resource.sourceId]: resource }, { [resource.sourceId]: { online: true, fresh: true } }, system, at(30, 0));
        assert.equal(outcome.status, status);
    }
});

test('a resource diagnosis names the same rule as its selected request', async () => {
    const sourceId = 'custom:pump';
    const rule = { ruleType: 'switchState', targetResourceId: sourceId, safety: { requireOnline: false, requireFresh: false } };
    const config = { operatingStrategies: {
        customResources: [{ id: 'pump', mappings: { powerReadId: 'pump.power' } }],
        resourceLinks: [{ sourceId, enabled: true }],
        rules: [
            { ...rule, id: 'low', priority: 10, target: { state: 'off' } },
            { ...rule, id: 'high', priority: 80, target: { state: 'on' } },
        ],
    } };
    const plan = planner(config);
    await plan.tick();
    const runtime = plan.adapter._nwOperatingStrategyRuntime;
    assert.equal(runtime.requestsByResource[sourceId].ruleId, 'high');
    assert.equal(runtime.decisionsByResource[sourceId].ruleId, 'high');
    assert.equal(runtime.decisionsByResource[sourceId].selected, true);
    assert.equal(runtime.decisions.find(entry => entry.ruleId === 'low').status, 'shadowed');
});

test('a night reserve never moves from an explicitly selected device to a different battery', () => {
    const plan = planner({});
    const battery = { sourceId: 'storage:2', resourceType: 'storage', strategyEnabled: true };
    const wallbox = { sourceId: 'evcs:1', resourceType: 'charging', strategyEnabled: true };
    const resources = { [battery.sourceId]: battery, [wallbox.sourceId]: wallbox };
    const reading = { online: true, fresh: true, socFresh: true, socPct: 40 };
    const states = { [battery.sourceId]: reading, [wallbox.sourceId]: reading };
    const forStorage = storageResourceId => plan._evaluateNightReserve({
        profiles: [{ id: 'winter', nightReserve: { enabled: true, storageResourceId, targetSocPct: 60, absoluteMinSocPct: 5 } }],
    }, 'winter', resources, states, at(30, 12));
    assert.equal(forStorage('').targetResourceId, battery.sourceId);
    assert.equal(forStorage(battery.sourceId).status, 'request');
    for (const id of ['storage:missing', wallbox.sourceId]) {
        assert.equal(forStorage(id).status, 'blocked');
        assert.equal(forStorage(id).targetResourceId, id);
        assert.equal(forStorage(id).action, 'none');
    }
});

test('a missing or disabled active profile cannot run a seasonal rule or a different profile reserve', async () => {
    const sourceId = 'custom:pump';
    const baseRule = { ruleType: 'switchState', targetResourceId: sourceId, safety: { requireOnline: false, requireFresh: false } };
    for (const profiles of [
        [{ id: 'summer', nightReserve: { enabled: true } }],
        [{ id: 'winter', enabled: false }, { id: 'summer', nightReserve: { enabled: true } }],
    ]) {
        const plan = planner({ operatingStrategies: {
            activeProfileId: 'winter', profiles,
            customResources: [{ id: 'pump', mappings: { powerReadId: 'pump.power' } }],
            resourceLinks: [{ sourceId, enabled: true }],
            rules: [
                { ...baseRule, id: 'seasonal', profileScope: 'profile:winter', priority: 90 },
                { ...baseRule, id: 'general', profileScope: 'all', priority: 50 },
            ],
        } });
        await plan.tick();
        const runtime = plan.adapter._nwOperatingStrategyRuntime;
        assert.equal(runtime.requestsByResource[sourceId].ruleId, 'general');
        assert.equal(runtime.decisions.find(entry => entry.ruleId === 'seasonal').status, 'inactive');
        assert.equal(runtime.decisions.some(entry => entry.ruleType === 'nightReserve'), false);
    }
});

test('a farm battery cannot borrow power or SoC from the primary battery', async () => {
    const now = Date.now();
    const values = new Map([['st.socPct', 89], ['st.powerW', 2100]]);
    const dp = {
        getVerifiedMeasurementTimestampMs: key => values.has(key) ? now : null,
        getNumber: key => values.get(key),
    };
    const plan = new OperatingStrategiesModule({ config: {} }, dp);
    const read = sourceId => plan._resourceState({ sourceId, nativeType: 'storage' }, null, now);
    const primary = await read('storage:primary');
    assert.equal(primary.socPct, 89);
    assert.equal(primary.powerW, 2100);
    const member = await read('storagefarm:1');
    assert.equal(member.socPct, null);
    assert.equal(member.powerW, null);
    assert.equal(member.socFresh, false);
});
