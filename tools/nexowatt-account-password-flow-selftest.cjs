#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const io = JSON.parse(read('io-package.json'));
const { eosPasswordSetupRequired, EosCredentialOperations } = require('../build/lib/eosAccountPolicy');
for (const file of ['src/main.ts', 'build/main.js']) {
  const code = read(file);
  assert.ok(code.includes('disabledForCredentialMigration: true'));
  assert.ok(code.includes('eosPasswordSetupRequired.has(userId)'));
  assert.doesNotMatch(code, /setPassword(?:Async)?\([^)]*EOS_STABLE_INITIAL_PASSWORD/);
}
assert.equal(io.native.eosRequireFirstLoginPassword, true);
assert.equal(io.native.eosRequireFirstLoginPasswordChange, true);
assert.ok(read('adminWww/js/eos-role-bootstrap.js').includes('showFirstLoginPassword(resolved, base);'));
assert.ok(read('adminWww/index.html').includes('eos-account-management.js'));
for (const role of ['admin', 'installer', 'enduser']) {
  const initialized = { passwordInitialized: true, passwordSetupVersion: 1 };
  assert.equal(eosPasswordSetupRequired({ nexowattEosAccount: initialized }, role), false);
  for (const key of ['forcePasswordChange', 'initialProvisioningPending', 'disabledForCredentialMigration']) {
    assert.equal(eosPasswordSetupRequired({ nexowattEosAccount: { ...initialized, [key]: true } }, role), true, key);
  }
  for (const key of ['nexowattPasswordChangeRequired', 'eosPasswordChangeRequired', 'nexowattFirstLoginPending', 'eosFirstLoginRequired']) {
    assert.equal(eosPasswordSetupRequired({ nexowattEosAccount: initialized, [key]: true }, role), true, key);
  }
}
const operations = new EosCredentialOperations();
const user = 'system.user.user';
assert.equal(operations.acquire(user, 'system.user.installer'), true);
assert.equal(operations.acquire(user, user), false, 'A reset cannot overlap a personal change');
operations.release(user);
for (let i = 0; i < 10; i++) {
  assert.equal(operations.acquire(user, user), true);
  operations.release(user);
}
assert.equal(operations.acquire(user, user), false, 'Repeated attempts must be throttled');
assert.equal(operations.acquire(user, 'system.user.admin'), true, 'An independent administrator can still recover the account');
operations.release(user);
require('./nexowatt-security-boundaries-selftest.cjs');
