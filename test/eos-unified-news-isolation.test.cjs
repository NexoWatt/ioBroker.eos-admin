'use strict';
// Execute the production worker and the actual notification counter with a
// simulated controller. No host messages are acknowledged or deleted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const read = file => fs.readFileSync(path.resolve(__dirname, '../src-admin/src', file), 'utf8');
const appSource = read('App.tsx');
const ast = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const app = ast.statements.find(node => ts.isClassDeclaration(node) && node.name.text === 'App');
const count = app.members.find(node => node.name?.getText(ast) === 'handleNewNotifications');
function load(source, deps = {}) {
    const module = { exports: {} };
    const compiled = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    // Socket and worker share a Promise constructor in the browser. The worker
    // uses instanceof Promise to distinguish pending reads from missing entries.
    vm.runInNewContext(compiled, { module, exports: module.exports, Promise, ...deps }, { timeout: 1000 });
    return module.exports;
}
const Counter = load('class Counter { ' + count.getText(ast) + ' }\nmodule.exports = Counter;');
const category = (text, severity = 'info') => ({
    severity, instances: { 'system.adapter.admin.0': { messages: [{ message: text }] } },
});
function fixture(answer) {
    const calls = [];
    let callback;
    const { HostsWorker } = load(read('Workers/HostsWorker.tsx'), {
        require(name) {
            assert.equal(name, './GenericWorker');
            return { GenericWorker: class { constructor(socket) { this.socket = socket; } } };
        },
        setTimeout(fn, _ms, host) { callback = () => fn(host); return 1; },
        clearTimeout() { callback = undefined; },
        console,
    });
    const worker = new HostsWorker({
        async getState(id) { calls.push(id); return { val: !id.includes('offline') }; },
        async getNotifications(id, filter) { calls.push([id, filter]); return answer; },
        async getCompactHosts() { return [{ _id: 'system.host.local' }, { _id: 'system.host.offline' }]; },
    });
    return { worker, calls, fire: () => callback() };
}

test('EOS does not subscribe to, show or acknowledge even a previously cached provider feed', () => {
    assert.doesNotMatch(appSource, /newsFeed|newsLastId|NewsAdminDialog|subscribeOwnNews|renderNewsDialog/);
    const wizard = read('components/Wizard/WizardPortForwarding.tsx');
    assert.doesNotMatch(wizard, /iobroker\.(?:net|pro)|window\.open/i);
    assert.match(wizard, /Do not expose .*port forwarding/);
    assert.doesNotMatch(read('components/Wizard/WizardAdaptersTab.tsx'), /cloud wizard category/);
});

test('host cache and bell exclude provider bulletins but retain password, update, system and device alerts', async () => {
    const admin = {
        infoNews: category('Cloud 25 %'), warningNews: category('promotion'), dangerNews: category('provider', 'alert'),
        adapterUpdates: category('module update'), wellKnownPassword: category('change password', 'alert'),
    };
    const result = {
        admin: { categories: Object.freeze(admin) },
        system: { categories: { diskFull: category('disk full', 'alert') } },
        devices: { categories: { sensorNews: category('sensor offline', 'alert') } },
    };
    const { worker, calls } = fixture({ result: Object.freeze(result) });
    const answers = await worker.getNotifications();
    const local = answers['system.host.local'].result;
    assert.deepEqual(Object.keys(local.admin.categories), ['adapterUpdates', 'wellKnownPassword']);
    assert.equal(local.system, result.system);
    assert.equal(local.devices, result.devices);
    assert.equal(answers['system.host.offline'], null);
    assert.equal(Object.keys(admin).length, 5);
    assert.equal((await worker.getNotifications('system.host.local'))['system.host.local'].result, local);
    assert.deepEqual(calls, ['system.host.local.alive', 'system.host.offline.alive', ['system.host.local', '']]);
    const counter = new Counter();
    counter.instancesWorker = { getObjects: async () => ({}) };
    counter.setState = state => { counter.state = state; };
    await counter.handleNewNotifications(answers);
    assert.equal(counter.state.noNotifications.warning, 2);
    assert.equal(counter.state.noNotifications.other, 1);
    assert.doesNotMatch(JSON.stringify(counter.state), /Cloud 25|promotion|provider/);
});

test('a later controller event cannot restore a news-only category or leave a phantom notification', async () => {
    const { worker, fire } = fixture({ result: { admin: { categories: { infoNews: category('Cloud 25 %') } } } });
    const event = new Promise(resolve => worker.registerNotificationHandler(resolve));
    worker.onNotificationHandler('system.host.local.notifications.admin');
    fire();
    const refreshed = await event;
    assert.deepEqual(Object.keys(refreshed['system.host.local'].result), []);
    const cached = await worker.getNotifications('system.host.local');
    assert.equal(cached, refreshed);
});
