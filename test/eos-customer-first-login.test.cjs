'use strict';
// Exercise the shipped Web handlers with real OAuth and EOS sessions. The controller
// double models disabled users, atomic object events and a display name distinct from the ID.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
const { UnifiedSessions } = require('../build/lib/eosUnifiedBoundary');
const { EosSessionSecurity } = require('../build/lib/eosSessionSecurity');
const code = readFileSync(join(__dirname, '../build/lib/web.js'), 'utf8');
const shipped = {};
vm.runInNewContext(code, {
    exports: shipped, module: { exports: shipped }, __dirname: join(__dirname, '../build/lib'), Buffer, URL, console, process: { env: {} },
    require(name) {
        if (name.startsWith('node:')) return require(name);
        if (['./eosAccountPolicy', './eosRolePolicy', './eosRequestSecurity'].includes(name)) {
            return require('../build/lib/' + name.substring(2));
        }
        return {};
    },
}, { timeout: 5000 });
const source = readFileSync(join(__dirname, 'fixtures/oauth2-model-v1.4.0.ts'), 'utf8');
const modelModule = import('data:text/javascript;base64,' + Buffer.from(
    stripTypeScriptTypes(source, { mode: 'transform' }).replace("import 'oauth2-server';", ''),
).toString('base64'));

function response() {
    return {
        headers: {}, status(code) { this.code = code; return this; }, json(value) { this.body = value; return this; },
        setHeader(key, value) { this.headers[key] = value; }, clearCookie() {},
    };
}
const customer = 'system.user.user';
const technician = 'system.user.installer';
const admin = 'system.user.admin';
const dashboard = 'system.group.endkunde';
async function setup(t) {
    const sessions = new Map(), credentials = new Map(), users = {}, logs = [], writes = [];
    const groups = [
        ['system.group.administrator', [admin]], ['system.group.installateur', [technician]], [dashboard, [customer]],
    ].map(([id, members]) => ({ _id: id, type: 'group', common: { members, acl: { users: { write: false, create: false, delete: false }, other: { execute: false } } } }));
    for (const id of [admin, technician, customer]) {
        credentials.set(id, 'FixtureOnly!' + id);
        users[id] = { _id: id, type: 'user', common: { name: 'Display ' + id, enabled: id !== customer, password: 'fixture-hash' },
            native: { nexowattManaged: true, nexowattRole: id === customer ? 'customer' : 'installer', otherSetting: 'retained',
                nexowattEosAccount: { provisionedBy: 'NexoWatt EOS', passwordInitialized: id !== customer, forcePasswordChange: id === customer,
                    disabledForCredentialMigration: id === customer, initialProvisioningPending: id === customer, initialRoleGroup: dashboard } } };
    }
    const adapter = {
        config: {}, log: { debug() {}, info(s) { logs.push(s); }, warn(s) { logs.push(s); } },
        getSession(id, cb) { cb(structuredClone(sessions.get(id)) ?? null); },
        setSession(id, ttl, data, cb) { sessions.set(id, structuredClone(data)); cb?.(null); },
        async destroySession(id) { sessions.delete(id); },
        async getForeignObjectAsync(id) { return structuredClone(users[id]); },
        async getObjectViewAsync() { return { rows: structuredClone(groups).map(value => ({ value })) }; },
        checkPassword(name, value, cb) {
            const id = 'system.user.' + name;
            cb(users[id]?.common.enabled && credentials.get(id) === value, id);
        },
        async checkPasswordAsync(id, value) {
            assert.ok(id.startsWith('system.user.'));
            return [users[id].common.enabled && credentials.get(id) === value, id];
        },
        async setPasswordAsync(id, value) {
            assert.ok(id.startsWith('system.user.'));
            assert.equal(users[id].native.nexowattEosAccount.forcePasswordChange, true);
            writes.push(id);
            credentials.set(id, value);
            await this.extendForeignObjectAsync(id, { common: { password: 'fixture-hash-' + writes.length } });
        },
        async extendForeignObjectAsync(id, patch) {
            const old = structuredClone(users[id]);
            if (patch.common) Object.assign(users[id].common, patch.common);
            if (patch.native) Object.assign(users[id].native, patch.native);
            this.eosSessionSecurity.handleObjectChange(id, users[id], old);
        },
    };
    const security = new EosSessionSecurity(adapter);
    adapter.eosSessionSecurity = security;
    t.after(() => security.stop());
    const model = new (await modelModule).OAuth2Model(adapter, { noBasicAuth: true });
    security.bindOAuthModel(model);
    const web = Object.assign(Object.create(shipped.default.prototype), {
        adapter, settings: { auth: true, secure: true }, instanceProxy: { invalidate() {} },
        unified: new UnifiedSessions({}, { secure: true }),
    });
    let serial = 0;
    const login = async (id, password = credentials.get(id)) => {
        const user = await model.getUser(id.slice('system.user.'.length), password);
        if (!user) return null;
        const pair = { accessToken: 'access-fixture-user-' + ++serial, refreshToken: 'refresh-fixture-user-' + serial,
            accessTokenExpiresAt: new Date(Date.now() + 60000), refreshTokenExpiresAt: new Date(Date.now() + 120000) };
        await model.saveToken(pair, { id: 'ioBroker' }, user);
        return pair;
    };
    const call = async (token, method, body, extraHeaders) => {
        const res = response();
        await web[method]({ headers: { host: 'eos.test', origin: 'https://eos.test', cookie: 'access_token=' + token.accessToken,
            'x-nexowatt-eos-account-reset': '1', 'x-nexowatt-eos-first-login': '1', ...extraHeaders }, body }, res);
        return res;
    };
    return { users, credentials, groups, adapter, model, logs, writes, web, login, call,
        list: token => call(token, 'sendEosAccountManagement'),
        reset: (token, user = customer, headers) => call(token, 'resetEosAccountPassword', { user }, headers),
        complete: (token, currentPassword, password, passwordRepeat = password) =>
            call(token, 'saveEosFirstLoginPassword', { currentPassword, password, passwordRepeat }),
    };
}

for (const issuer of [admin, technician]) {
    test(issuer + ' issues a personal start credential, only the customer chooses the permanent password', async t => {
        const f = await setup(t);
        const manager = await f.login(issuer);
        assert.equal(await f.login(customer), null);
        const view = await f.list(manager);
        assert.equal(view.code, 200);
        assert.equal(view.body.accounts.find(a => a.id === customer).canReset, true);
        assert.equal(view.body.accounts.some(a => a.id === admin), false);
        assert.equal(view.body.accounts.some(a => a.id === technician), issuer === admin);
        const issued = await f.reset(manager);
        assert.equal(issued.code, 200);
        assert.match(issued.headers['Cache-Control'], /no-store/);
        const start = issued.body.temporaryPassword;
        assert.ok(start.length >= 32);
        const token = await f.login(customer, start);
        assert.ok(token);
        assert.equal((await f.list(token)).code, 403);
        assert.equal((await f.call(token, 'sendEosSecuritySession')).body.mustChangePassword, true);
        const permanent = 'DifferentLocal!985';
        assert.equal((await f.complete(token, start, start)).code, 400);
        assert.equal((await f.complete(token, 'Invalid!', permanent)).code, 403);
        assert.equal((await f.complete(token, start, permanent, 'mismatch')).code, 400);
        assert.equal((await f.complete(token, start, permanent)).body.logoutRequired, true);
        assert.equal(await f.login(customer, start), null);
        assert.ok(!await f.model.getRefreshToken(token.refreshToken));
        const signedIn = await f.login(customer, permanent);
        assert.ok(signedIn);
        assert.equal((await f.call(signedIn, 'sendEosSecuritySession')).body.mustChangePassword, false);
        assert.equal((await f.reset(signedIn, technician)).code, 403);
        assert.equal((await f.list(manager)).code, 200, 'the issuer keeps a valid session');
        const renewed = await f.reset(manager);
        assert.equal(renewed.code, 200);
        assert.notEqual(renewed.body.temporaryPassword, start);
        assert.equal(await f.login(customer, permanent), null);
        assert.ok(!await f.model.getAccessToken(signedIn.accessToken));
        assert.ok(!await f.model.getRefreshToken(signedIn.refreshToken));
        assert.equal(f.users[customer].native.otherSetting, 'retained');
        const exposed = JSON.stringify([f.logs, f.users, (await f.list(manager)).body]);
        for (const value of [start, permanent, renewed.body.temporaryPassword]) assert.ok(!exposed.includes(value));
    });
}

test('installer cannot reset other technicians, privileged, foreign, disabled or ambiguously assigned accounts', async t => {
    const f = await setup(t);
    const other = 'system.user.other';
    const foreign = 'system.user.foreign';
    f.users[other] = { ...structuredClone(f.users[technician]), _id: other };
    f.users[foreign] = { ...structuredClone(f.users[customer]), _id: foreign, native: {} };
    f.groups[1].common.members.push(other);
    f.groups[2].common.members.push(other, admin);
    f.groups.push({ _id: 'system.group.users', type: 'group', common: { members: [foreign], acl: {} } });
    f.users[customer].native.nexowattEosAccount.initialProvisioningPending = false;
    f.users[customer].native.nexowattEosAccount.disabledForCredentialMigration = false;
    const installer = await f.login(technician);
    for (const id of [other, admin, technician, customer, foreign, 'system.user.missing', { name: 'user' }]) {
        assert.ok([400, 403, 409].includes((await f.reset(installer, id)).code));
    }
    assert.equal((await f.reset(await f.login(admin))).code, 409);
    assert.equal((await f.reset(installer, customer, { origin: 'https://different.test' })).code, 403);
    assert.equal((await f.reset(installer, customer, { 'x-nexowatt-eos-account-reset': '' })).code, 403);
    assert.equal((await f.call(installer, 'resetEosAccountPassword', { user: customer, password: 'ignored' })).code, 400);
    assert.equal(f.writes.length, 0);
});

test('no change or failed controller verification on first issue leaves a disabled customer', async t => {
    for (const mode of ['no-op', 'bad-check']) {
        const f = await setup(t);
        const installer = await f.login(technician);
        if (mode === 'no-op') f.adapter.setPasswordAsync = async () => {};
        else f.adapter.checkPasswordAsync = async () => false;
        await assert.rejects(f.reset(installer), /password(Write|Verification)Failed/);
        assert.equal(f.users[customer].common.enabled, false);
        assert.equal(f.users[customer].native.nexowattEosAccount.forcePasswordChange, true);
    }
});

test('only Admin can review and reissue a migrated disabled account lacking the new-account marker', async t => {
    const f = await setup(t);
    delete f.users[customer].native.nexowattEosAccount.initialProvisioningPending;
    const manager = await f.login(admin);
    const installer = await f.login(technician);
    assert.equal((await f.reset(installer)).code, 409);
    assert.deepEqual(f.writes, []);
    assert.equal((await f.reset(manager)).code, 200);
    assert.equal((await f.reset(installer)).code, 200);
    assert.equal(f.users[customer].common.enabled, true);
});

test('unknown or elevated ACL flags, conflicting ownership and a pending installer all prevent delegated reset', async t => {
    const f = await setup(t);
    const installer = await f.login(technician);
    const acl = f.groups[2].common.acl;
    for (const prop of ['create', 'write', 'delete']) {
        delete acl.users[prop];
        assert.equal((await f.reset(installer)).code, 403);
        acl.users[prop] = true;
        assert.equal((await f.reset(installer)).code, 403);
        acl.users[prop] = false;
    }
    f.users[customer].native.nexowattRole = 'installer';
    assert.equal((await f.reset(installer)).code, 403);
    f.users[customer].native.nexowattRole = 'customer';
    f.users[technician].native.nexowattEosAccount.forcePasswordChange = true;
    assert.equal((await f.list(installer)).code, 403);
    assert.equal((await f.reset(installer)).code, 403);
    assert.deepEqual(f.writes, []);
});

test('ignoring the final metadata write cannot falsely complete setup or grant dashboard access', async t => {
    const f = await setup(t);
    const issued = await f.reset(await f.login(admin));
    const start = issued.body.temporaryPassword;
    const token = await f.login(customer, start);
    const original = f.adapter.extendForeignObjectAsync.bind(f.adapter);
    f.adapter.extendForeignObjectAsync = (id, patch) => patch.native ? Promise.resolve() : original(id, patch);
    await assert.rejects(f.complete(token, start, 'DifferentLocal!985'), /passwordSetupUnconfirmed/);
    assert.ok(!await f.model.getAccessToken(token.accessToken));
    const fresh = await f.login(customer, 'DifferentLocal!985');
    assert.equal((await f.call(fresh, 'sendEosSecuritySession')).body.mustChangePassword, true);
});

test('temporary password issue rate is bounded per actor, including repeated calls on one target', async t => {
    const f = await setup(t);
    const issuer = await f.login(admin);
    for (let i = 0; i < 10; i++) assert.equal((await f.reset(issuer)).code, 200);
    assert.equal((await f.reset(issuer)).code, 429);
    assert.equal(f.writes.length, 10);
    assert.equal((await f.reset(await f.login(technician))).code, 200);
});

test('parallel reset and first-password attempts cannot interleave or disclose an older password', async t => {
    const f = await setup(t);
    const manager = await f.login(admin);
    const first = await f.reset(manager);
    const token = await f.login(customer, first.body.temporaryPassword);
    const write = f.adapter.setPasswordAsync.bind(f.adapter);
    const started = Promise.withResolvers(), proceed = Promise.withResolvers();
    f.adapter.setPasswordAsync = async (...args) => { started.resolve(); await proceed.promise; await write(...args); };
    const save = f.complete(token, first.body.temporaryPassword, 'DifferentLocal!985');
    await started.promise;
    try { assert.equal((await f.reset(manager)).code, 429); } finally { proceed.resolve(); }
    assert.equal((await save).code, 200);
    assert.equal(f.writes.length, 2);
});
