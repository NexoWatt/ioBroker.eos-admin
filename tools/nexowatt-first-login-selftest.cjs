#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const io = JSON.parse(read('io-package.json'));
const boot = read('adminWww/js/eos-role-bootstrap.js');
const css = read('adminWww/css/nexowatt-native-shell.css');
const login = read('src-admin/src/login/Login.tsx');
const built = read('build/lib/web.js');
const policy = require('../build/lib/eosAccountPolicy');
const routes = [
    ['passwordless-status', 'getEosPasswordlessFirstLoginStatus'],
    ['passwordless-claim', 'startEosPasswordlessFirstLogin'],
    ['passwordless-password', 'saveEosPasswordlessFirstLogin'],
];

for (const file of ['src/lib/web.ts', 'build/lib/web.js']) {
    const code = read(file);
    for (const marker of [
        'getEosFirstLoginPasswordState', 'validateEosFirstLoginPassword', 'setEosUserPassword',
        'saveEosFirstLoginPassword', '/nexowatt/account/first-password', 'x-nexowatt-eos-first-login',
        'passwordInitialized', 'passwordSetupVersion', 'forcePasswordChange', 'logoutRequired',
        'setPasswordAsync', 'EOS_PASSWORD_SERVICE_USER', 'passwordComplexity', 'passwordUnchanged',
        'isEosSameOriginWrite', 'authenticated', 'destroyEosRequestSessions', 'destroySession', 'clearCookie',
        'verifyEosPassword', 'currentPasswordInvalid', 'passwordSetupUnconfirmed', 'eosPasswordSetupRequired',
        'passwordOperationBusy', 'operations.release(access.userId)', 'denyEosAnonymousActivation',
    ]) assert.ok(code.includes(marker), file + ': missing ' + marker);
    for (const [route, method] of routes) {
        const index = code.indexOf('/nexowatt/account/' + route);
        assert.ok(index >= 0 && code.slice(index, index + 350).includes('this.' + method + '('), file + ': missing legacy denial ' + route);
    }
    assert.ok(!code.includes("req.headers['x-forwarded-for']"), 'Never authorize a claim based on forwarded address text');
}

for (const file of ['src/main.ts', 'build/main.js']) {
    const main = read(file);
    for (const marker of ['ensureEosStableInitialAccounts', 'setForeignObjectNotExistsAsync', 'isEosOwnedAccount',
        'disabledForCredentialMigration: true', 'forcePasswordChange: true', 'passwordlessFirstLoginAllowed: false',
        'eosPasswordSetupRequired', 'nexowattPasswordChangeRequired: true']) {
        assert.ok(main.includes(marker), file + ': missing ' + marker);
    }
    assert.match(main, /randomBytes[^\n]{0,40}32/, 'Missing account-specific random credential');
    assert.doesNotMatch(main, /setPassword(?:Async)?\([^)]*EOS_STABLE_INITIAL_PASSWORD/, 'Legacy shared credentials are never issued');
}

for (const role of ['installer', 'enduser']) {
    assert.equal(policy.eosPasswordSetupRequired({}, role), true);
    for (const verified of [{ passwordInitialized: true }, { passwordSetupVersion: '1' }]) {
        assert.equal(policy.eosPasswordSetupRequired({ nexowattEosAccount: verified }, role), false);
        assert.equal(policy.eosPasswordSetupRequired({ nexowattEosAccount: { ...verified, forcePasswordChange: true } }, role), true);
    }
}
for (const marker of [
    'showFirstLoginPassword', 'eos-first-login-overlay', 'mustChangePassword', 'X-NexoWatt-EOS-First-Login',
    'autocomplete="current-password"', 'autocomplete="new-password"', 'autocomplete="username"',
    'location.replace(logoutUrl)', 'showSecurityRecovery', 'authenticated === false', 'passwordUnchanged',
    'currentPassword.value', 'passwordRepeat', "input(form, 'username').value = userName", 'form.reset()',
]) assert.ok(boot.includes(marker), 'Missing mandatory sign-in UI: ' + marker);
assert.doesNotMatch(boot, /passwordless-(status|claim|password|launcher)|showPasswordlessClaimPassword|installIntegratedFirstLogin|data-eos-account=|selector\.innerHTML|ensureFirstLoginSubmitProxy|eos-first-login-submit-proxy|claim\.userName/i);
assert.match(login, /!this\.state\.username\s*\|\|\s*!this\.state\.password/);
assert.doesNotMatch(login, /isManagedFirstLogin|scheduleFirstLoginEligibilityCheck|NEXOWATT_EOS_FIRST_LOGIN|passwordless-claim/);
assert.doesNotMatch(read('adminWww/static/js/nexowatt-stable-v7109.js'), /eos-first-login-overlay|eos-first-login-active/, 'Legacy cleanup must leave mandatory sign-in intact');
for (const marker of ['.eos-first-login-overlay', '.eos-first-login-card', '.eos-first-login-submit']) {
    assert.ok(css.includes(marker), 'Missing first login styling: ' + marker);
}
assert.ok(boot === read('src-admin/public/js/eos-role-bootstrap.js'), 'First-login bootstrap source/build drift');
for (const flag of ['auth', 'eosRequireFirstLoginPassword', 'eosRequireFirstLoginPasswordChange', 'eosAutoAssignDefaultRoleUsers', 'eosPasswordlessFirstLoginPrivateNetworkOnly']) {
    assert.equal(io.native[flag], true, flag);
}
for (const flag of ['eosPasswordlessFirstLogin', 'eosAllowPasswordlessFirstLogin']) assert.equal(io.native[flag], false, flag);
assert.ok(io.native.eosPasswordClaimTtlMinutes >= 3 && io.native.eosPasswordClaimTtlMinutes <= 30);
assert.ok(io.native.eosFirstLoginPasswordMinLength >= 10);

// Exercise all retired anonymous endpoints even when an old installation has
// enabled the historical flags and supplied a cookie from a previous release.
async function verifyDeniedClaims() {
    const shipped = {};
    vm.runInNewContext(built, {
        module: { exports: shipped }, exports: shipped, __dirname: path.join(root, 'build/lib'),
        require: name => name.startsWith('node:') ? require(name) : {},
        process: { env: {} }, Buffer, URL, console,
    }, { timeout: 5000 });
    const web = Object.assign(Object.create(shipped.default.prototype), {
        settings: { eosPasswordlessFirstLogin: true, eosAllowPasswordlessFirstLogin: true },
    });
    for (const [, method] of routes) {
        const res = {
            setHeader(key, value) { this[key] = value; }, clearCookie(key, options) { this.cleared = [key, options.path]; },
            status(value) { this.code = value; return this; }, json(value) { this.body = value; },
        };
        await web[method]({ ip: '127.0.0.1', headers: { cookie: 'nexowatt_eos_first_login=invalid' }, body: { user: 'user' } }, res);
        assert.equal(res.code, 410);
        assert.equal(res['Cache-Control'], 'no-store');
        assert.deepEqual(res.cleared, ['nexowatt_eos_first_login', '/nexowatt/account']);
        assert.deepEqual(structuredClone(res.body), { error: 'passwordlessActivationDisabled', eligible: false });
    }
}
verifyDeniedClaims().then(() => console.log('[NexoWatt EOS first login] OK')).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
