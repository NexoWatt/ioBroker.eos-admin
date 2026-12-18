#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const built = read('build/lib/web.js');
const source = read('src/lib/web.ts');
const begin = built.indexOf('async verifyEosPassword(');
const end = built.indexOf('async destroyEosRequestSessions', begin);
assert(begin >= 0 && end > begin, 'password methods not found in built backend');
const methods = built.slice(begin, end);
const sandbox = { EOS_PASSWORD_SERVICE_USER: 'system.user.admin' };
const Harness = vm.runInNewContext(`(class Harness {
  constructor(adapter) { this.adapter = adapter; }
  invalidateProxySessions() { this.adapter.invalidateProxySessions(); }
  ${methods}
})`, sandbox, { timeout: 5000 });

(async () => {
    const calls = [];
    const id = 'system.user.user';
    const password = require('node:crypto').randomBytes(24).toString('base64url');
    const userObject = { _id: id, type: 'user', common: { name: 'Other display name', password: 'fixture-hash', enabled: true }, native: { keep: true } };
    const adapter = {
        eosSessionSecurity: { revokeAccount(target) { calls.push(['revoke-account', target]); } },
        invalidateProxySessions() { calls.push(['proxy-revoke']); },
        async setPasswordAsync(user, value, options) {
            assert.equal(options.user, 'system.user.admin');
            assert.equal(value, password);
            calls.push(['set', user]);
        },
        async checkPasswordAsync(user, value, options) {
            assert.equal(options.user, 'system.user.admin');
            assert.equal(value, password);
            calls.push(['check', user]);
            return [true, user];
        },
        async getForeignObjectAsync(target) {
            assert.equal(target, id);
            return structuredClone(userObject);
        },
        async extendForeignObjectAsync(target, patch, options) { calls.push(['extend', target, patch, options]); },
        async setForeignObjectAsync() { throw new Error('full user object replacement must not be used'); },
    };
    const harness = new Harness(adapter);
    await harness.setEosUserPassword(id, password);
    assert.deepEqual(calls, [['revoke-account', id], ['proxy-revoke'], ['set', id], ['check', id]],
        'Revoke the target and proxy sessions before writing or checking the exact account ID');
    const fallback = new Harness({ ...adapter, eosSessionSecurity: { revoke() { calls.push(['revoke']); } } });
    await fallback.setEosUserPassword(id, password);
    assert.deepEqual(calls.slice(-4), [['revoke'], ['proxy-revoke'], ['set', id], ['check', id]]);
    for (const overrides of [{ eosSessionSecurity: undefined }, { checkPasswordAsync: undefined }]) {
        const before = calls.length;
        await assert.rejects(new Harness({ ...adapter, ...overrides }).setEosUserPassword(id, password),
            /passwordVerificationUnavailable|sessionSecurityUnavailable/);
        assert.equal(calls.length, before, 'Missing session or verification boundary must prevent all credential writes');
    }
    const before = calls.length;
    await assert.rejects(harness.setEosUserPassword('user', password));
    assert.equal(calls.length, before, 'Display names and short IDs are not valid targets');
    for (const invalid of [false, [false, id], [1, id], 'true', null]) {
        const denied = new Harness({ ...adapter, checkPasswordAsync: async () => invalid });
        await assert.rejects(denied.setEosUserPassword(id, password), /passwordVerificationFailed/);
    }

    await harness.updateEosAccountMetadata(id, (native, account) => {
        account.passwordInitialized = true;
        native.nexowattPasswordChangeRequired = false;
    });
    const extend = calls.find(row => row[0] === 'extend');
    assert(extend, 'native metadata was not extended');
    assert.equal(extend[1], id);
    assert.equal(extend[2].native.keep, true);
    assert.equal(extend[2].native.nexowattEosAccount.passwordInitialized, true);
    assert.deepEqual(Object.keys(extend[2]), ['native'], 'metadata updates must preserve password and common');
    assert.equal(extend[3].user, 'system.user.admin');
    assert.equal(JSON.stringify(extend).includes(password), false);
    for (const code of [source, built]) {
        assert.match(code, /setPasswordAsync\(userId, password/);
        assert.match(code, /checkPasswordAsync\(userId, password/);
        assert.match(code, /extendForeignObjectAsync/);
        assert.match(code, /passwordVerificationFailed/);
    }
    console.log('[NexoWatt EOS password write] OK: verified full account ID, revocation and metadata-only update');
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
