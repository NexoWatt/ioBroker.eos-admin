'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const runtime = fs.readFileSync(path.join(__dirname, '../../www/operating-strategies-rule-builder.js'), 'utf8');
function loadBuilder(document = { getElementById: () => null, querySelectorAll: () => [] }) {
  const window = {};
  vm.runInNewContext(runtime, { window, document });
  return window.NexoWattOperatingStrategiesRuleBuilder;
}

const storage = { sourceId: 'storage:one', resourceType: 'storage', strategyEnabled: true };
const rule = { id: 'power', ruleType: 'targetPower', targetResourceId: storage.sourceId, target: { value: 900 } };
const winter = { id: 'winter', name: 'Winter', nightReserve: { enabled: false } };
const config = { profiles: [winter], activeProfileId: 'winter', rules: [rule] };
const simulation = { activeProfileId: 'winter', nowLocal: '2026-11-28T00:30', resourceStates: {} };

test('cross-midnight schedules belong to the selected starting weekday', () => {
  const builder = loadBuilder();
  for (const schedule of [
    { mode: 'timeWindow', startTime: '22:00', endTime: '07:00' },
    { mode: 'dailyTime', atTime: '22:00', windowMinutes: 540 },
  ]) {
    const active = (time, days) => builder.scheduleEvaluation({ schedule: { ...schedule, weekdays: days } }, time).active;
    assert.equal(active('2026-11-27T21:59', ['fri']), false);
    assert.equal(active('2026-11-27T22:00', ['fri']), true);
    assert.equal(active('2026-11-28T06:59', ['fri']), true);
    assert.equal(active('2026-11-28T06:59', ['sat']), false);
    assert.equal(active('2026-11-28T07:00', ['fri']), false);
    assert.equal(active('2026-11-30T00:05', ['sun']), true);
  }
});

test('24-hour intervals keep their defined start, whole-day and legacy schedules keep their weekday', () => {
  const builder = loadBuilder();
  const active = (schedule, time) => builder.scheduleEvaluation({ schedule }, time).active;
  const daily = { mode: 'dailyTime', atTime: '08:00', windowMinutes: 1440, weekdays: ['fri'] };
  assert.equal(active(daily, '2026-11-27T07:59'), false);
  assert.equal(active(daily, '2026-11-27T08:00'), true);
  assert.equal(active(daily, '2026-11-28T07:59'), true);
  assert.equal(active(daily, '2026-11-28T08:00'), false);
  const calendarDay = { mode: 'timeWindow', startTime: '08:00', endTime: '08:00', weekdays: ['fri'] };
  assert.equal(active(calendarDay, '2026-11-27T07:59'), true);
  assert.equal(active(calendarDay, '2026-11-28T07:59'), false);
  assert.equal(active({ mode: 'continuous', weekdays: [] }, simulation.nowLocal), false);
  assert.equal(active({ mode: 'continuous' }, simulation.nowLocal), true);
  const saved = { ...config, rules: [{ ...rule, schedule: { weekdays: ['mon'] } }] };
  assert.deepEqual(Array.from(builder.syncFromDom(saved, [storage]).rules[0].schedule.weekdays), ['mon']);
});

test('an unconfigured measurement blocks a simulation condition, zero remains usable', () => {
  const builder = loadBuilder();
  const governed = { ...rule, conditions: [{ sourceRef: 'system', metric: 'gridPowerW', operator: 'eq', value: 0 }] };
  function result(gridPowerW) {
    return builder.simulate({ ...config, rules: [governed] }, [storage], { ...simulation, gridPowerW });
  }
  for (const invalid of ['', ' ', null, undefined, false, [], 'error', Infinity]) {
    const attempt = result(invalid);
    assert.equal(attempt.decisions[0].status, 'blocked');
    assert.equal(attempt.selectedRequests.length, 0);
  }
  assert.equal(result('0').selectedRequests.length, 1);
  assert.equal(result(0).hardwareWrites, 0);
});

test('adding an example and reopening do not widen the scope of a profile-specific rule', () => {
  const builder = loadBuilder();
  const scoped = { ...rule, profileScope: 'profile:summer' };
  const after = builder.createCustomerExampleRules([storage], [scoped])[0];
  assert.equal(after.profileScope, 'profile:summer');
  const draft = { ...config, rules: [after] };
  assert.match(builder.render(draft, [storage]), /value="profile:summer" selected>Zugeordnetes Profil fehlt/);
  const active = (profiles, activeProfileId) => builder.simulate({ ...draft, profiles }, [storage], { ...simulation, activeProfileId }).selectedRequests.length;
  assert.equal(active([winter], 'winter'), 0);
  assert.equal(active([winter], 'summer'), 0);
  const summer = { ...winter, id: 'summer' };
  assert.equal(active([winter, { ...summer, enabled: false }], 'summer'), 0);
  assert.equal(active([winter, summer], 'summer'), 1);
});

test('only automatic night reserves may use another registered battery', () => {
  const builder = loadBuilder();
  const supplied = { ...simulation, resourceStates: { [storage.sourceId]: { socPct: 0, online: true, fresh: true, alarm: false } } };
  const reserve = (storageResourceId) => builder.evaluateNightReserve({
    profiles: [{ ...winter, nightReserve: { storageResourceId, enabled: true, absoluteMinSocPct: 0 } }],
  }, [storage], supplied);
  assert.equal(reserve('storage:absent').status, 'blocked');
  assert.equal(reserve('storage:absent').targetResourceId, 'storage:absent');
  assert.equal(reserve('').targetResourceId, storage.sourceId);
  assert.equal(reserve('').status, 'safety');
});

test('the active reserve wins over an optional request for the same battery, an absent profile stays inactive', () => {
  const builder = loadBuilder();
  const profile = { ...winter, nightReserve: { targetSocPct: 40, absoluteMinSocPct: 0, storageResourceId: storage.sourceId } };
  const draft = { ...config, profiles: [profile], rules: [{ ...rule, requirement: 'can' }] };
  const inputs = { ...simulation, resourceStates: { [storage.sourceId]: { socPct: 65, fresh: true, online: true } } };
  for (const [hour, action] of [['12:00', 'protect-reserve'], ['23:00', 'release-for-night-load']]) {
    const result = builder.simulate(draft, [storage], { ...inputs, nowLocal: `2026-11-28T${hour}` });
    assert.equal(result.selectedRequests.length, 1);
    assert.equal(result.selectedRequests[0].action, action);
  }
  const missing = { ...inputs, activeProfileId: 'absent' };
  assert.equal(builder.evaluateNightReserve(draft, [storage], missing), null);
  assert.match(builder.render({ ...draft, simulation: missing }, [storage]), /value="absent" selected>Zugeordnetes Profil fehlt/);
});

test('examples assign only an unambiguous participating device for the requested function', () => {
  const builder = loadBuilder();
  const cooling = { sourceId: 'thermal:1', resourceType: 'thermal', resourceSubtype: 'cooling', strategyEnabled: true };
  const rod = { ...cooling, sourceId: 'heatingRod:1', resourceSubtype: 'heatingRod' };
  const generic = { ...cooling, sourceId: 'thermal:2', resourceSubtype: 'heatPump', name: 'Heizstab oder Kühlhaus' };
  const targets = (devices) => Object.fromEntries(builder.createCustomerExampleRules(devices).map((entry) => [entry.templateKey, entry.targetResourceId]));
  assert.equal(targets([rod, generic])['customer-cooling-night-pause'], '');
  assert.equal(targets([generic])['customer-heating-rod-surplus'], '');
  assert.equal(targets([{ ...rod, resourceSubtype: 'cooling' }])['customer-cooling-night-pause'], '');
  assert.equal(targets([rod, { ...cooling, strategyEnabled: false }])['customer-cooling-night-pause'], '');
  const selected = targets([cooling, rod, generic]);
  assert.equal(selected['customer-cooling-night-pause'], cooling.sourceId);
  assert.equal(selected['customer-heating-rod-surplus'], rod.sourceId);
  assert.equal(targets([cooling, { ...cooling, sourceId: 'thermal:3' }])['customer-cooling-night-pause'], '');
  assert.equal(targets([storage, { ...storage, sourceId: 'storage:two' }])['customer-storage-80'], '');
});

test('example rules require individual activation and repeated insertion preserves explicit choices', () => {
  const builder = loadBuilder();
  const inserted = builder.createCustomerExampleRules([storage], [rule]);
  assert.equal(inserted[0].enabled, true);
  const examples = inserted.slice(1);
  assert.equal(examples.length, 5);
  assert.ok(examples.every((entry) => entry.enabled === false));
  const firstRun = builder.simulate({ ...config, rules: examples }, [storage], simulation);
  assert.equal(firstRun.selectedRequests.length, 0);
  examples[0].enabled = true;
  examples[0].targetResourceId = 'thermal:customer-choice';
  const repeated = builder.createCustomerExampleRules([storage], examples);
  assert.equal(repeated.length, examples.length);
  assert.equal(repeated[0].enabled, true);
  assert.equal(repeated[0].targetResourceId, 'thermal:customer-choice');
});

test('editing a rule immediately refreshes the displayed priority order without replacing the form', () => {
  const order = { innerHTML: '' };
  const results = { innerHTML: 'old result' };
  const callbacks = {};
  const controls = ['enabled', 'priority'].map((field) => ({
    getAttribute: () => field,
    addEventListener(event, callback) { callbacks[field] = callback; },
  }));
  const builder = loadBuilder({
    getElementById(id) { return { osRuleOrder: order, osSimulationResult: results }[id]; },
    querySelectorAll(selector) { return selector.startsWith('[data-os-rule-field],') ? controls : []; },
  });
  const draft = { rules: [{ ...rule, name: 'First', requirement: 'can', priority: 50 }, { ...rule, name: 'Second', requirement: 'can', priority: 10, enabled: false }] };
  let pending = { enabled: true };
  builder.bindEvents({
    getConfig: () => draft, getResources: () => [storage],
    syncAll() { Object.assign(draft.rules[1], pending); },
    rerender() { assert.fail('The form must stay mounted'); },
  });
  callbacks.enabled();
  assert.match(order.innerHTML, /First[\s\S]*Second/);
  assert.notEqual(results.innerHTML, 'old result');
  pending = { priority: 100 };
  callbacks.priority();
  assert.match(order.innerHTML, /Second[\s\S]*First/);
  pending = { enabled: false };
  callbacks.enabled();
  assert.doesNotMatch(order.innerHTML, /Second/);
});
