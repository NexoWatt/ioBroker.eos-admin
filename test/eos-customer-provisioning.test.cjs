'use strict';

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const { getEosRoleGroups } = require('../src/lib/eosRolePolicy');
const { eosPasswordSetupRequired, eosAccountTarget } = require('tsx/cjs/api').require(
    '../src/lib/eosAccountPolicy.ts',
    __filename,
);

// Exercise the real startup and socket methods without starting a controller or its device modules.
const file = path.resolve(__dirname, '../src/main.ts');
const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
const admin = source.statements.find(node => ts.isClassDeclaration(node) && node.name.text === 'Admin');
const methods = new Set([
    'getEosRoleGroupIds',
    'getEosRoleGroupName',
    'getEosRoleGroupAcl',
    'ensureEosRoleGroup',
    'ensureEosRoleModel',
    'refreshEosRoleCache',
    'isEosCachedAccountReady',
    'getEosCachedRole',
    'installEosSocketCommandGuard',
]);
const declarations = source.statements.filter(
    node =>
        (ts.isVariableStatement(node) &&
            node.declarationList.declarations.some(item =>
                /^EOS_(?:SERVICE_GROUP|INSTALLER_GROUP|ENDUSER_GROUP|STABLE_ACCOUNTS|STABLE_INITIAL_PASSWORD|LEGACY_GUEST)$/.test(
                    item.name.getText(source),
                ),
            )) ||
        (ts.isFunctionDeclaration(node) &&
            ['isEosOwnedAccount', 'ensureEosStableInitialAccounts'].includes(node.name?.text)),
);
const program = ts.transpileModule(
    `${declarations.map(node => node.getText(source)).join('\n')}
    class Fixture { ${admin.members
        .filter(node => methods.has(node.name?.getText(source)))
        .map(node => node.getText(source))
        .join('\n')} }
    module.exports = { Fixture, ensureEosStableInitialAccounts };`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;

const customer = 'system.user.user';
const installer = 'system.user.installer';
const guest = 'system.user.guest';
const customers = 'system.group.endkunde';
const installers = 'system.group.installateur';
function user(enabled, password = 'hash-individual') {
    return {
        type: 'user',
        common: { enabled, password },
        native: {
            nexowattManaged: true,
            nexowattRole: 'customer',
            nexowattEosAccount: {
                provisionedBy: 'NexoWatt EOS',
                passwordInitialized: true,
            },
        },
    };
}
function fixture(initial = {}, config = {}) {
    const objects = structuredClone(initial);
    const context = {
        module: { exports: {} },
        getEosRoleGroups,
        eosPasswordSetupRequired,
        randomBytes,
        objects,
        ERROR_PERMISSION: 'permissionError',
    };
    vm.runInNewContext(program, context, { filename: file, timeout: 1000 });
    const writes = [];
    const adapter = Object.assign(new context.module.exports.Fixture(), {
        config,
        eosRoleCache: new Map(),
        eosDisabledUsers: new Set(),
        eosPasswordSetupRequired: new Set(),
        eosRoleRevision: 0,
        eosSessionSecurity: { epoch: 1, isSocketAllowed: () => true },
        log: { warn() {} },
        async getForeignObjectAsync(id) {
            return structuredClone(objects[id] ?? null);
        },
        async setForeignObjectNotExistsAsync(id, value) {
            if (!objects[id]) {
                writes.push(id);
                objects[id] = { _id: id, ...structuredClone(value) };
            }
        },
        async extendForeignObjectAsync(id, changes) {
            writes.push(id);
            for (const [k, v] of Object.entries(changes)) {
                objects[id][k] = { ...objects[id][k], ...structuredClone(v) };
            }
        },
        async checkPasswordAsync(id) {
            assert.match(id, /^system\.user\.(?:user|installer|guest)$/);
            assert.equal(objects[id].common.enabled, true);
            return objects[id].common.password === 'hash-legacy';
        },
        async setPasswordAsync(id, password) {
            assert.match(id, /^system\.user\.(?:user|installer|guest)$/);
            assert.equal(objects[id].common.enabled, false);
            assert.ok(password.length >= 40);
            writes.push(id);
            objects[id].common.password = 'hash-random';
        },
    });
    const socket = { commands: { _checkPermissions: () => true } };
    adapter.installEosSocketCommandGuard(socket);
    return {
        adapter,
        objects,
        writes,
        allowed: id => socket.commands._checkPermissions({ _acl: { user: id } }, 'getState', () => {}, 'test.status'),
        async bootstrap() {
            await context.module.exports.ensureEosStableInitialAccounts(adapter);
            await adapter.ensureEosRoleModel();
        },
    };
}

test('fresh setup has three EOS groups, two disabled accounts and one installer-eligible first issuance', async () => {
    const f = fixture();
    await f.bootstrap();
    assert.equal(f.objects[guest], undefined);
    assert.deepEqual(
        Object.values(f.objects)
            .filter(o => o.type === 'group')
            .map(o => o.common.name.de)
            .sort(),
        ['Admin', 'Installateur', 'User'],
    );
    for (const [id, group, eligible] of [
        [customer, customers, true],
        [installer, installers, false],
    ]) {
        const account = f.objects[id];
        assert.equal(account.common.enabled, false);
        assert.equal(account.native.nexowattEosAccount.initialProvisioningPending, eligible);
        assert.equal(account.native.nexowattEosAccount.disabledForCredentialMigration, true);
        assert.equal(account.native.nexowattEosAccount.forcePasswordChange, true);
        assert.deepEqual(f.objects[group].common.members, [id]);
        assert.equal(f.objects[group].common.acl.users.write, false);
        assert.equal(f.allowed(id), false);
    }
    const actor = { userId: installer, role: 'installer' };
    assert.equal(eosAccountTarget({}, actor, f.objects[customer], [f.objects[customers]])?.canReset, true);
    assert.equal(eosAccountTarget({}, actor, f.objects[installer], [f.objects[installers]]), null);
    f.writes.length = 0;
    await f.bootstrap();
    assert.deepEqual(f.writes, []);
});

test('a failed credential write resumes with the original disabled account and the first-login marker', async () => {
    const f = fixture();
    const save = f.adapter.setPasswordAsync;
    f.adapter.setPasswordAsync = async (name, value) => {
        if (name === customer) throw new Error('test persistence failure');
        return save(name, value);
    };
    await assert.rejects(f.bootstrap(), /persistence failure/);
    assert.equal(f.objects[customer].common.enabled, false);
    f.adapter.setPasswordAsync = save;
    await f.bootstrap();
    assert.deepEqual(f.objects[customers].common.members, [customer]);
    assert.equal(f.objects[customer].native.nexowattEosAccount.initialProvisioningPending, true);
    assert.equal(f.objects[customer].common.password, 'hash-random');
});

test('existing accounts, removed group grants and customer-managed groups are preserved', async () => {
    const initial = {
        [guest]: user(true),
        [customer]: user(true),
        [installers]: { type: 'group', common: { members: ['system.user.firm'], acl: { custom: true } }, native: {} },
    };
    const f = fixture(initial);
    await f.bootstrap();
    for (const [key, value] of Object.entries(initial)) assert.deepEqual(f.objects[key], value);
    assert.deepEqual(f.objects[customers].common.members, []);
    assert.equal(f.objects[installer].common.enabled, false);
});

test('credential retirement does not turn a voluntary disable into a reset-and-enable entitlement', async () => {
    const f = fixture({ [customer]: user(false, ''), [guest]: user(true, 'hash-legacy') });
    await f.bootstrap();
    assert.equal(f.objects[customer].common.enabled, false);
    assert.equal(f.objects[customer].native.nexowattEosAccount.disabledForCredentialMigration, false);
    assert.equal(f.objects[guest].common.enabled, false);
    assert.equal(f.objects[guest].native.nexowattEosAccount.initialProvisioningPending, false);
    assert.deepEqual(f.objects[customers].common.members, []);
});

test('a disabled legacy account without the migration flag stays blocked for both reset actors', async () => {
    const old = { _id: customer, ...user(false, 'hash-legacy') };
    const group = {
        _id: customers,
        type: 'group',
        common: { members: [customer], acl: { users: { write: false, create: false, delete: false }, other: { execute: false } } },
    };
    const f = fixture({ [customer]: old, [customers]: group });
    await f.bootstrap();
    assert.deepEqual(f.objects[customer], old);
    assert.equal(f.writes.includes(customer), false);
    assert.equal(f.allowed(customer), false);
    for (const role of ['admin', 'installer']) {
        const actor = { userId: `system.user.${role}`, role };
        assert.equal(eosAccountTarget({}, actor, f.objects[customer], [group])?.canReset, false);
    }
});

test('opt-out or a privileged alias collision never grants the affected customer group', async () => {
    for (const config of [
        { eosAutoAssignDefaultRoleUsers: false },
        { eosInstallerGroups: [customers] },
        { eosServiceGroups: [customers] },
    ]) {
        const f = fixture({}, config);
        await f.bootstrap();
        assert.deepEqual(f.objects[customers].common.members, []);
        assert.equal(f.allowed(customer), false);
    }
});

test('socket access enforces the same first-login status, including users outside the explicit role groups', async () => {
    for (const assigned of [false, true]) {
        const f = fixture({
            [customer]: user(true),
            [customers]: { type: 'group', common: { members: assigned ? [customer] : [] } },
        });
        const account = f.objects[customer];
        await f.adapter.refreshEosRoleCache();
        assert.equal(f.allowed(customer), true);
        for (const flag of [
            'nexowattFirstLoginPending',
            'eosFirstLoginRequired',
            'nexowattPasswordChangeRequired',
            'eosPasswordChangeRequired',
        ]) {
            account.native[flag] = true;
            await f.adapter.refreshEosRoleCache();
            assert.equal(f.allowed(customer), false, flag);
            delete account.native[flag];
        }
        delete account.native.nexowattEosAccount.passwordInitialized;
        await f.adapter.refreshEosRoleCache();
        assert.equal(f.allowed(customer), false);
        account.native.nexowattEosAccount.passwordSetupVersion = 1;
        await f.adapter.refreshEosRoleCache();
        assert.equal(f.allowed(customer), true);
        account.common.enabled = false;
        await f.adapter.refreshEosRoleCache();
        assert.equal(f.allowed(customer), false);
        assert.equal(f.allowed('system.user.missing'), false);
    }
});

test('a user change during cache rebuild cannot publish stale permissions even at an unchanged global epoch', async () => {
    const f = fixture({ [customer]: user(true), [customers]: { type: 'group', common: { members: [customer] } } });
    const reading = f.adapter.refreshEosRoleCache();
    f.adapter.eosRoleRevision++;
    await reading;
    assert.equal(f.adapter.eosRoleCacheHealthy, false);
    assert.equal(f.allowed(customer), false);
});
