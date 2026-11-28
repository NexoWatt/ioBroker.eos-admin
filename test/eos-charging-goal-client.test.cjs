'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const directory = path.resolve(__dirname, '../ui/src-ts/runtime-executables/www');
const prefix = 'chargingManagement.wallboxes.lp1.';

function station(states, transport) {
    const handlers = new Map();
    const context = vm.createContext({
        window: {}, AbortController, setTimeout, clearTimeout, fetch: transport,
        document: {
            addEventListener: (name, handler) => handlers.set(name, handler),
            getElementById: () => null, querySelectorAll: () => [],
        },
    });
    const source = fs.readFileSync(path.join(directory, 'evcs.ts'), 'utf8');
    vm.runInContext(source, context);
    vm.runInContext('scheduleRender = () => {}; bindControls();', context);
    context._replaceStateSnapshot({ 'chargingManagement.wallboxCount': { value: 1 }, ...states });
    return {
        context, html: () => context.buildEvcsModalBodyHtml(1),
        change: (selector, attributes) => handlers.get('change')({ target: {
            matches: candidate => candidate === selector, getAttribute: () => '1', ...attributes,
        } }),
    };
}

test('reopening a PV-only charge point keeps the stored morning goal and explains that it is paused', () => {
    const finish = new Date(2026, 10, 28, 7).getTime();
    for (const mode of ['pv', 'auto', undefined]) {
        const f = station({
            [prefix + 'userMode']: { value: mode },
            [prefix + 'goalEnabled']: { value: true },
            [prefix + 'goalFinishTs']: { value: finish },
        }, () => assert.fail('rendering must not send commands'));
        const html = f.html();
        assert.match(html, /data-ems-goal-time="1" value="07:00"/);
        assert.equal(/class="active" data-ems-mode-btn="1" data-mode="auto"/.test(html), mode === 'auto');
        assert.equal(/Zielladen pausiert.*Auto wählen/.test(html), mode === 'pv');
    }
});

test('a rejected goal time write cannot replace the backend value in the reopened dialog', async () => {
    const finish = new Date(2026, 10, 28, 7).getTime();
    const saved = {
        [prefix + 'userMode']: { value: 'auto' },
        [prefix + 'goalEnabled']: { value: true },
        [prefix + 'goalFinishTs']: { value: finish, ts: 123 },
    };
    const calls = [];
    const f = station(saved, async (url, options) => {
        calls.push({ url, options });
        const ok = url === '/api/state';
        return { ok, status: ok ? 200 : 403, json: async () => ok ? saved : { ok: false } };
    });
    await f.change('input[type="time"][data-ems-goal-time]', { value: '05:00' });
    assert.equal(f.context.d(prefix + 'goalFinishTs'), finish);
    assert.match(f.html(), /data-ems-goal-time="1" value="07:00"/);
    assert.match(f.html(), /nicht bestätigt/);
    assert.deepEqual(calls.filter(call => call.url === '/api/set').map(call => JSON.parse(call.options.body).key), ['evcs.1.goalFinishTs']);
});

test('a lost goal-toggle response is reconciled from ioBroker without rewriting the mode or deadline', async () => {
    const finish = new Date(2026, 10, 28, 7).getTime();
    const saved = {
        [prefix + 'userMode']: { value: 'auto' },
        [prefix + 'goalEnabled']: { value: false, ts: 10 },
        [prefix + 'goalFinishTs']: { value: finish, ts: 10 },
    };
    const commands = [];
    const f = station(saved, async (url, options) => {
        if (url === '/api/set') {
            commands.push(JSON.parse(options.body));
            saved[prefix + 'goalEnabled'] = { value: true, ts: 20 };
            throw new Error('response lost');
        }
        return { ok: true, status: 200, json: async () => saved };
    });
    await f.change('input[type="checkbox"][data-ems-goal-enabled]', { checked: true });
    f.context._mergeUpdatePayload({ [prefix + 'goalEnabled']: { value: false, ts: 15 } });
    assert.equal(f.context.d(prefix + 'goalEnabled'), true);
    assert.match(f.html(), /data-ems-goal-time="1" value="07:00"/);
    assert.doesNotMatch(f.html(), /Änderung am Ladeziel nicht bestätigt/);
    assert.deepEqual(commands, [{ scope: 'ems', key: 'evcs.1.goalEnabled', value: true }]);
});

test('a refresh during a pending goal command keeps its editor disabled and the confirmed time visible', async () => {
    const finish = new Date(2026, 10, 28, 7).getTime();
    const saved = {
        [prefix + 'userMode']: { value: 'auto' }, [prefix + 'goalEnabled']: { value: true },
        [prefix + 'goalFinishTs']: { value: finish, ts: 1 },
    };
    let release;
    const waiting = new Promise(resolve => { release = resolve; });
    let writes = 0;
    const f = station(saved, async (url, options) => {
        if (url === '/api/set') {
            writes++;
            await waiting;
            saved[prefix + 'goalFinishTs'] = { value: JSON.parse(options.body).value, ts: 2 };
            return { ok: true, status: 200, json: async () => ({ ok: true }) };
        }
        return { ok: true, status: 200, json: async () => saved };
    });
    const selector = 'input[type="time"][data-ems-goal-time]';
    const first = f.change(selector, { value: '08:00' });
    assert.match(f.html(), /disabled data-ems-goal-time="1" value="07:00"/);
    await f.change(selector, { value: '09:00' });
    release();
    await first;
    assert.match(f.html(), /data-ems-goal-time="1" value="08:00"/);
    assert.doesNotMatch(f.html(), /disabled data-ems-goal-time/);
    assert.equal(writes, 1);
});

test('the single-wallbox dashboard distinguishes saved target, effective PV and missing mode after a refresh', async () => {
    const nodes = new Map();
    for (const id of ['evcsGoalRow', 'evcsGoalHint', 'evcsGoalStatus', 'evcsGoalTime', 'evcsGoalToggle']) {
        const handlers = new Map();
        nodes.set(id, { id, style: {}, parentElement: { style: {} }, handlers, addEventListener: (name, handler) => handlers.set(name, handler) });
    }
    const calls = [];
    const context = vm.createContext({
        window: { __nwCfg: { ems: { chargingEnabled: true } } },
        document: { getElementById: id => nodes.get(id), querySelector: () => null },
        nwAsBool: (value, fallback) => typeof value === 'boolean' ? value : fallback,
        getEvcsPowerW: () => null, scheduleRender: () => apply(),
        chargingControlFetch: async (url, options) => {
            calls.push(JSON.parse(options.body));
            return { ok: false, status: 403 };
        },
        AbortController, setTimeout, clearTimeout,
    });
    const app = fs.readFileSync(path.join(directory, 'app.ts'), 'utf8');
    const start = app.indexOf('// --- EVCS modal ---');
    const end = app.indexOf('\n})();', start);
    new vm.Script(app, { filename: 'www/app.js' });
    vm.runInContext(app.slice(start, end + '\n})();'.length), context);
    const finish = new Date(2026, 10, 28, 7).getTime();
    const snapshot = {
        [prefix + 'userMode']: { value: 'pv' }, [prefix + 'goalFinishTs']: { value: finish },
        [prefix + 'goalEnabled']: { value: true }, 'settings.evcsMode': { value: 1 },
        [prefix + 'effectiveMode']: { value: 'pv' }, [prefix + 'goalStatus']: { value: 'active' },
    };
    function apply() { context.window.__evcsApply(key => snapshot[key]?.value, snapshot); }
    apply();
    assert.equal(nodes.get('evcsGoalStatus').textContent, 'Pausiert');
    assert.match(nodes.get('evcsGoalHint').textContent, /Auto wählen/);
    snapshot[prefix + 'userMode'] = { value: 'auto', ts: 1 };
    apply();
    assert.equal(nodes.get('evcsGoalTime').value, '07:00');
    assert.equal(nodes.get('evcsGoalToggle').checked, true);
    assert.equal(nodes.get('evcsGoalStatus').textContent, 'Aktiv');
    assert.equal(calls.length, 0);
    const input = nodes.get('evcsGoalTime');
    input.value = '05:00';
    await input.handlers.get('change')();
    assert.equal(input.value, '07:00');
    assert.match(nodes.get('evcsGoalHint').textContent, /nicht bestätigt/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].key, 'evcs.1.goalFinishTs');
    delete snapshot[prefix + 'userMode'];
    apply();
    assert.equal(nodes.get('evcsGoalRow').style.display, 'none');
    assert.equal(calls.length, 1);
});
