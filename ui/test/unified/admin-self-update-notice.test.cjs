'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { adminInstanceHost, runningEosAdminUpdate } = require('../../../src-admin/src/helpers/eosAdminUpdateNotice.ts');

test('the socket response must identify an instance with a string host before it can select an update notice', () => {
    for (const value of [null, {}, { type: 'instance' }, { type: 'instance', common: null },
        { type: 'instance', common: { host: false } }, { type: 'adapter', common: { host: 'plant' } }]) {
        assert.equal(adminInstanceHost(value), '');
    }
    assert.equal(adminInstanceHost({ type: 'instance', common: { host: 'plant' } }), 'plant');
});

test('Admin disconnect shows the version requested by the running local EOS upgrade', () => {
    assert.equal(runningEosAdminUpdate('upgrade eos-admin@9.0.44', true, 'system.host.plant', 'plant'), '9.0.44');
    assert.equal(runningEosAdminUpdate('upgrade eos-admin@9.0.44-rc.1 --debug', true, 'plant', 'plant'), '9.0.44-rc.1');
});

test('ordinary connection loss keeps its usual message when a local self-update was not dispatched', () => {
    for (const [cmd, running, commandHost, instanceHost] of [
        [null, false, null, 'plant'],
        ['upgrade eos-admin@9.0.44', false, 'plant', 'plant'],
        ['upgrade eos-admin@9.0.44', true, 'remote', 'plant'],
        ['upgrade eos-admin@9.0.44', true, 'plant', ''],
        ['upgrade admin@8.0.0', true, 'plant', 'plant'],
        ['del eos-admin@9.0.44', true, 'plant', 'plant'],
        ['upgrade eos-admin@9.0.44 --unrelated', true, 'plant', 'plant'],
    ]) {
        assert.equal(runningEosAdminUpdate(cmd, running, commandHost, instanceHost), undefined);
    }
});
