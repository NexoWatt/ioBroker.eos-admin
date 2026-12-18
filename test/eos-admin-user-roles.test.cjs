'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { require: load } = require('tsx/cjs/api');
const { getEosRoleGroups } = require('../src/lib/eosRolePolicy');
const { eosAccountTarget, eosPasswordSetupRequired } = load('../src/lib/eosAccountPolicy.ts', __filename);
const { roleViews, membershipPatch, newEosAccount, needsStartPassword, mayManageUsers } = load(
    '../src-admin/src/components/Users/eosRoles.ts',
    __filename,
);

const admin = { userId: 'system.user.admin', role: 'admin' };
const installer = { userId: 'system.user.installer', role: 'installer' };
const id = 'system.user.kunde_1';
const settings = { eosInstallerGroups: ['technik'], eosEndUserGroups: ['kunden_alt'] };
const policy = {
    role: 'admin',
    authenticated: true,
    mustChangePassword: false,
    capabilities: { userManagement: true },
    adminGroups: getEosRoleGroups(settings, 'service'),
    installerGroups: getEosRoleGroups(settings, 'installer'),
    endUserGroups: getEosRoleGroups(settings, 'enduser'),
};

function group(name, members, role) {
    return {
        type: 'group',
        _id: 'system.group.' + name,
        native: role ? { nexowattManagedRole: true, nexowattEosRole: role } : {},
        common: {
            members,
            name: 'Admin',
            acl: { users: { write: false, create: false, delete: false }, other: { execute: false } },
        },
    };
}

test('three cards retain exact historical sources, deduplicate members and never write projected groups', () => {
    const groups = [
        group('administrator', [admin.userId]),
        group('nexowatt-service', [], 'service'),
        group('technik', [installer.userId]),
        group('endkunde', [id], 'enduser'),
        group('kunden_alt', [id, 'system.user.other']),
        group('unknown', ['system.user.unrelated']),
    ];
    const snapshot = structuredClone(groups);
    const views = roleViews(groups, policy);
    assert.deepEqual(views.map(view => view.title), ['Admin', 'Installateur', 'User']);
    assert.deepEqual([...views[0].members.keys()], [admin.userId]);
    assert.deepEqual([...views[1].members.keys()], [installer.userId]);
    assert.deepEqual(views[2].members.get(id), ['system.group.endkunde', 'system.group.kunden_alt']);
    assert.equal(views[2].members.size, 2);
    assert.deepEqual(membershipPatch(groups[4], id, 'remove', policy), { common: { members: ['system.user.other'] } });
    assert.equal(membershipPatch(groups[4], 'system.user.new', 'add', policy), null);
    assert.equal(membershipPatch(groups[5], 'system.user.unrelated', 'remove', policy), null);
    assert.deepEqual(groups, snapshot);
});

test('only an explicit canonical assignment allows the Admin to issue the initial password for a disabled new account', () => {
    const user = newEosAccount({
        _id: id,
        common: { name: 'User', password: 'NOT_A_CREDENTIAL', enabled: true },
        native: { role: 'admin' },
    });
    assert.equal(user.common.enabled, false);
    assert.equal(user.common.password, '');
    assert.equal(user.native.role, undefined);
    assert.equal(needsStartPassword(user), true);
    assert.equal(eosPasswordSetupRequired(user.native, 'enduser'), true);
    assert.equal(eosAccountTarget(settings, admin, user, []), null);
    for (const [name, role] of [['endkunde', 'enduser'], ['installateur', 'installer']]) {
        const canonical = group(name, [], role);
        const patch = membershipPatch(canonical, id, 'add', policy);
        assert.deepEqual(patch, { common: { members: [id] } });
        const assigned = [{ ...canonical, common: { ...canonical.common, ...patch.common } }];
        assert.deepEqual(eosAccountTarget(settings, admin, user, assigned), { role, migrationDisabled: true, canReset: true });
        assert.ok(!eosAccountTarget(settings, installer, user, assigned)?.canReset);
        const active = { ...user, common: { ...user.common, enabled: true } };
        assert.equal(!!eosAccountTarget(settings, installer, active, assigned)?.canReset, role === 'enduser');
    }
    assert.throws(() => newEosAccount({ _id: admin.userId, common: {} }));
});

test('no account can be added to Admin, an ambiguous privileged alias or an unmanaged group', () => {
    const overlap = { ...policy, adminGroups: [...policy.adminGroups, 'system.group.endkunde'] };
    const managed = group('endkunde', [], 'enduser');
    assert.equal(membershipPatch(managed, id, 'add', overlap), null);
    assert.equal(membershipPatch(group('nexowatt-service', [], 'service'), id, 'add', policy), null);
    assert.equal(membershipPatch(group('administrator', [id]), id, 'remove', policy), null);
    assert.equal(membershipPatch(group('endkunde', []), id, 'add', policy), null);
    assert.equal(membershipPatch(managed, admin.userId, 'add', policy), null);
    for (const denied of [null, { ...policy, authenticated: false }, { ...policy, role: 'installer' }, { ...policy, mustChangePassword: true }]) {
        assert.equal(mayManageUsers(denied), false);
        assert.equal(membershipPatch(managed, id, 'add', denied), null);
    }
    managed.common.acl.other.execute = true;
    assert.equal(membershipPatch(managed, id, 'add', policy), null);
});
