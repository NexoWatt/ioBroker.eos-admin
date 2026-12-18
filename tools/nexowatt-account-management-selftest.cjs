#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const info = JSON.parse(read('NEXOWATT_EOS_BUILD_INFO.json'));
const sourceUi = read('src-admin/public/js/eos-account-management.js');
const css = read('adminWww/css/nexowatt-native-shell.css');
const roleUi = read('adminWww/js/eos-role-ui.js');
const index = read('adminWww/index.html');
const { eosAccountTarget } = require('../build/lib/eosAccountPolicy');
const markers = (name, code, required) => {
    for (const key of required) assert.ok(code.includes(key), name + ': missing ' + key);
};
for (const file of ['src/main.ts', 'build/main.js']) {
    markers(file, read(file), ['ensureEosStableInitialAccounts', 'isEosOwnedAccount',
        'individual credential provisioning required', 'eosPasswordSetupRequired', 'account disabled or password change required']);
}
for (const file of ['src/lib/web.ts', 'build/lib/web.js']) {
    const code = read(file);
    markers(file, code, ['getEosManagedAccounts', 'sendEosAccountManagement', 'resetEosAccountPassword',
        '/nexowatt/account/manage', '/nexowatt/account/reset', 'x-nexowatt-eos-account-reset',
        'canResetInstaller', 'canResetEndUser', "targetUserId === 'system.user.admin'", 'targetUserId === access.userId',
        'passwordResetAt', 'passwordResetBy', "passwordResetMode = 'unique-temporary-password'",
        'setEosUserPassword(targetUserId, temporaryPassword, disabledHash)', 'passwordlessFirstLoginAllowed = false',
        'initialPasswordRequired: true', 'accountDisabled', 'setPasswordAsync(userId, password',
        'checkPasswordAsync(userId, password', 'updateEosAccountMetadata', 'extendForeignObjectAsync', 'invalidRequestOrigin']);
    const reset = code.slice(code.indexOf('async resetEosAccountPassword('), code.indexOf('async getEosHistoryInstances('));
    markers('reset', reset, ['eosAccountTarget', 'operations.acquire', 'operations.release', 'target.canReset',
        'readTarget()', 'accountChanged', 'getEosRequestAccess', 'Object.keys(body).length !== 1', 'no-store']);
    assert.ok(reset.indexOf('account.forcePasswordChange = true') >= 0 &&
        reset.indexOf('account.forcePasswordChange = true') < reset.indexOf('this.setEosUserPassword('));
    assert.match(reset, /randomBytes[^\n]{0,20}24/);
    assert.doesNotMatch(reset, /setForeignObjectAsync\(targetUserId/);
}

const admin = { userId: 'system.user.admin', role: 'admin' };
const installer = { userId: 'system.user.installer', role: 'installer' };
const customer = { _id: 'system.user.user', type: 'user', common: { enabled: true }, native: {} };
const group = id => ({ _id: 'system.group.' + id, type: 'group', common: {
    acl: { users: { write: false, create: false, delete: false }, other: { execute: false } },
} });
const target = (actor, user, ...groups) => eosAccountTarget({}, actor, user, groups.map(group));
for (const actor of [admin, installer]) {
    assert.equal(target(actor, customer, 'endkunde')?.canReset, true);
    assert.equal(target(actor, customer), null, 'fallback dashboard role cannot imply reset privileges');
    assert.equal(target(actor, customer, 'users'), null, 'generic membership does not prove ownership');
    assert.equal(target(actor, customer, 'administrator', 'endkunde'), null);
    assert.equal(target(actor, { ...customer, _id: actor.userId }, 'endkunde'), null);
    assert.equal(target(actor, { ...customer, _id: admin.userId }, 'endkunde'), null);
    assert.equal(target(actor, { ...customer, common: { enabled: false } }, 'endkunde')?.canReset, false);
}
assert.equal(target({ userId: 'system.user.other', role: 'enduser' }, customer, 'endkunde'), null);
assert.equal(target(installer, customer, 'installateur'), null);
assert.equal(target(installer, customer, 'endkunde', 'other'), null);
const incomplete = group('endkunde');
delete incomplete.common.acl.other.execute;
assert.equal(eosAccountTarget({}, installer, customer, [incomplete]), null);
assert.equal(target(admin, { ...customer, _id: installer.userId }, 'installateur')?.canReset, true);

markers('account UI', sourceUi, ["['admin', 'installer']", 'nexowatt/account/manage', 'nexowatt/account/reset',
    'X-NexoWatt-EOS-Account-Reset', 'data.canResetInstaller === true', "account.role === 'enduser'",
    'account.canReset !== true', 'accountErrorText', 'invalidRequestOrigin', "credentials: 'include'",
    'NEXOWATT_EOS_ACCOUNT_MANAGEMENT', 'ensureEntrySurface', "currentRoute() !== 'tab-users'",
    'eos-account-management-entry', 'eos-account-installer-entry', 'forgetPassword', 'request.current()']);
assert.doesNotMatch(sourceUi, /eos-account-management-launcher|new MutationObserver|localStorage|sessionStorage/);
assert.ok(sourceUi === read('adminWww/js/eos-account-management.js'), 'Account UI source/build drift');
assert.ok(roleUi.includes("route !== 'tab-users'"), 'The native platform user editor is Admin-only');
// The wrapper stamps the package release onto the source URL. The standalone
// shell cache series can differ from the source bundle's version.
const scriptUrl = html => {
    const scripts = [...html.matchAll(/src="(js\/eos-account-management\.js\?[^"]+)"/g)];
    assert.equal(scripts.length, 1, 'Expected one account management script');
    return new URL(scripts[0][1].replaceAll('&amp;', '&'), 'https://eos.test/');
};
const input = scriptUrl(read('src-admin/index.html'));
const output = scriptUrl(index);
for (const key of ['v', 'security', 'accounts']) {
    assert.match(input.searchParams.get(key), /^\d+$/);
    assert.deepEqual(output.searchParams.getAll(key), [input.searchParams.get(key)], 'Account asset cache mismatch: ' + key);
}
assert.deepEqual(output.searchParams.getAll('eos-release'), [info.version]);
assert.equal(info.version, JSON.parse(read('package.json')).version);
markers('account CSS', css, ['.eos-account-management-entry', '.eos-account-management-overlay', '.eos-account-management-dialog',
    '.eos-account-row', '.eos-account-reset', '.eos-account-installer-entry']);
console.log('[NexoWatt EOS account management] OK');
