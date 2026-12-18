/* Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = name => readFileSync(resolve(__dirname, '../deploy/maintenance', name), 'utf8');
const unit = 'nexowatt-updates.service';
const subject = { user: 'eos-maintenance', system_unit: unit, no_new_privileges: true };
const actions = ['system-sources-refresh', 'system-update'];
const packageKit = suffix => ({ id: 'org.freedesktop.packagekit.' + suffix });
const Result = { YES: 'yes', NO: 'no', NOT_HANDLED: null };
const rules = [];
// Die versionierte Regel unter einem minimalen Polkit-Testobjekt ausführen.
runInNewContext(source('00-nexowatt-updates.rules'), { polkit: { Result, addRule: rule => rules.push(rule) } });
assert.equal(rules.length, 1);
const [decide] = rules;

test('only the hardened service unit may ask for refresh and system update', () => {
    for (const action of actions) {
        assert.equal(decide(packageKit(action), subject), Result.YES);
        for (const other of [{ system_unit: 'iobroker.service' }, { system_unit: undefined },
            { no_new_privileges: false }, { no_new_privileges: undefined }, { no_new_privileges: 'true' }]) {
            assert.equal(decide(packageKit(action), { ...subject, ...other }), Result.NO);
        }
        for (const user of ['iobroker', 'root', 'eos-maintenance-test']) {
            assert.equal(decide(packageKit(action), { ...subject, user }), Result.NOT_HANDLED);
        }
    }
});

test('the service cannot install arbitrary packages, change sources or install untrusted payloads', () => {
    for (const action of ['package-install', 'package-install-untrusted', 'package-remove', 'system-sources-configure',
        'system-upgrade', 'system-update-any', 'system-sources-refresh-extra']) {
        assert.equal(decide(packageKit(action), subject), Result.NO);
    }
    assert.equal(decide({ id: 'org.freedesktop.login1.reboot' }, subject), Result.NOT_HANDLED);
});

test('the dedicated service cannot gain privileges and only the local socket is exposed', () => {
    const config = source(unit).split(/\r?\n/);
    for (const line of ['Type=notify', 'NotifyAccess=main', 'NoNewPrivileges=yes', 'CapabilityBoundingSet=',
        'User=eos-maintenance', 'Group=eos-maintenance', 'RestrictAddressFamilies=AF_UNIX', 'ProtectSystem=strict',
        'KillMode=control-group', 'Restart=no', 'ExecStart=/usr/bin/python3 -I -B /usr/local/lib/nexowatt-updates/broker.py']) {
        assert.ok(config.includes(line), line);
    }
    const socket = source('nexowatt-updates.socket').split(/\r?\n/);
    assert.deepEqual(socket.filter(line => line.startsWith('Listen')), ['ListenStream=/run/nexowatt-updates/control.sock']);
    for (const line of ['SocketUser=root', 'SocketGroup=iobroker', 'SocketMode=0660', 'DirectoryMode=0755', 'Accept=no']) {
        assert.ok(socket.includes(line), line);
    }
});
