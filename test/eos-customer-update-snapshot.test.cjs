/* Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../src/lib/eosUpdateSnapshot.ts');
const loaded = new Module(filename, module); loaded.filename = filename; loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { readEosUpdateConfiguration, normalizeUpdateConfiguration } = loaded.exports;
const namespace = 'eos-admin.0';
const acl = { owner: 'system.user.admin', ownerGroup: 'system.group.administrator', object: 0x600 };
const encoded = value => `cipher:${Buffer.from(JSON.stringify(value)).toString('base64')}`;
const view = value => JSON.parse(JSON.stringify(value));
function fixture() {
    const reads = []; const objects = new Map(); const states = new Map(); let busy = false;
    objects.set(`system.adapter.${namespace}`, { _id: `system.adapter.${namespace}`, type: 'instance', native: { enabledFeature: false, zero: 0, title: '', secret: 'private-fixture-only' } });
    const reader = { namespace,
        async getForeignObjectAsync(id) { reads.push(id); return structuredClone(objects.get(id) || null); },
        async getForeignStateAsync(id) { reads.push(id); return structuredClone(states.get(id) || null); },
        async getForeignStatesAsync(pattern) { reads.push(pattern); const [prefix, suffix] = pattern.split('*'); return Object.fromEntries([...states].filter(([id]) => id.startsWith(prefix) && id.endsWith(suffix)).map(([id, state]) => [id, structuredClone(state)])); },
        decrypt(value) { if (!value.startsWith('cipher:')) throw new Error('private-fixture-decryption-details'); return Buffer.from(value.slice(7), 'base64').toString(); },
        isBusy: () => busy,
    };
    const setModule = (id, config, migration, metadata = {}) => {
        const objectId = `${namespace}.modules.${id}.configuration`;
        const envelope = { v: 1, encrypted: encoded(config), ...(migration ? { migration } : {}), ...metadata };
        objects.set(objectId, { _id: objectId, type: 'config', acl: { ...acl }, native: { v: 2, revision: '00000000-0000-4000-8000-000000000001', encrypted: encoded(envelope) } });
    };
    return { reader, objects, states, reads, setModule, busy(value) { busy = value; } };
}

test('snapshot preserves every configured module and false/zero/empty customer values without any write API', async () => {
    const f = fixture();
    for (const id of ['devices', 'eebus', 'ocpp', 'backup', 'ui', 'migration']) f.setModule(id, { enabled: false, customer: id, zero: 0, empty: '' });
    f.states.set(`${namespace}.installer.configJson`, { val: JSON.stringify({ datapoints: {}, settingsConfig: { evcsList: [] }, history: { credentialEnvelope: 'opaque' } }), ack: true });
    f.states.set(`${namespace}.settings.flowInvertGrid`, { val: false });
    f.states.set(`${namespace}.settings.limit`, { val: 0 });
    f.states.set(`${namespace}.settings.label`, { val: '' });
    f.states.set(`${namespace}.simulation.active`, { val: false });
    const before = structuredClone([...f.objects]);
    const result = view(await readEosUpdateConfiguration(f.reader));
    assert.equal(result.modules.devices.customer, 'devices');
    assert.equal(Object.keys(result.modules).length, 6);
    assert.equal(result.instanceNative.enabledFeature, false);
    assert.equal(result.values['settings.flowInvertGrid'], false);
    assert.equal(result.values['settings.limit'], 0);
    assert.equal(result.values['settings.label'], '');
    assert.equal(result.values['simulation.active'], false);
    assert.deepEqual(result.values['installer.configJson'].settingsConfig.evcsList, []);
    assert.deepEqual([...f.objects], before);
    assert.ok(f.reads.every(id => id === `system.adapter.${namespace}` || id.startsWith(`${namespace}.`)));
    assert.equal(f.reads.filter(id => id.endsWith('.settings.*')).length, 2);
});

test('OCPP update snapshot retains protected station config and original namespace without replaying live control states', async () => {
    const f = fixture();
    const migration = { source: 'ocpp21.3', preserveNamespace: true, sourceVersion: '0.4.3' };
    const config = { enabled: true, port: 8095, identityAllowlist: ['station-01'], customerLimitW: 0, password: 'fixture-secret-only' };
    f.setModule('ocpp', config, migration);
    f.states.set('ocpp21.3.station-01.control.eosLeaseArmed', { val: true, ack: true });
    f.states.set('ocpp21.3.station-01.control.eosLeaseUntilMs', { val: Date.now() + 15000, ack: true });
    f.states.set('ocpp21.3.station-01.control.chargeLimit', { val: 5700, ack: true });
    const before = structuredClone([...f.objects]);
    const result = view(await readEosUpdateConfiguration(f.reader));
    assert.deepEqual(result.modules.ocpp, config);
    assert.deepEqual(result.moduleMigrations.ocpp, migration);
    assert.equal(f.reads.filter(id => id === `${namespace}.modules.ocpp.configuration`).length, 2);
    assert.equal(f.reads.some(id => id.startsWith('ocpp21.')), false, 'configuration snapshot must not read live setpoints or leases for replay');
    assert.deepEqual([...f.objects], before, 'reading a snapshot must not migrate or modify the authoritative store');
    assert.equal(JSON.stringify(result).includes('eosLeaseUntilMs'), false);
});

test('changing or damaged OCPP config blocks update capture and never falls back to an old native envelope', async () => {
    const f = fixture();
    f.objects.get(`system.adapter.${namespace}`).native.eosModules = { ocpp: { v: 1, encrypted: encoded({ port: 8080 }) } };
    f.setModule('ocpp', { port: 8095 });
    let passes = 0;
    const read = f.reader.getForeignObjectAsync;
    f.reader.getForeignObjectAsync = async id => {
        if (id === `${namespace}.modules.ocpp.configuration` && ++passes === 2) f.setModule('ocpp', { port: 8096 });
        return read(id);
    };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_CHANGED/);
    f.reader.getForeignObjectAsync = read;
    f.objects.get(`${namespace}.modules.ocpp.configuration`).native.encrypted = 'damaged-fixture-only';
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
});

test('protected kiosk activation, enabling account and revision survive the update snapshot', async () => {
    const f = fixture();
    const id = `${namespace}.kiosk.configuration`;
    f.objects.set(id, { _id: id, type: 'config', acl: { ...acl }, native: {
        schemaVersion: 1, enabled: false, revision: 0, enabledBy: null,
    } });
    const before = structuredClone(f.objects.get(id));
    const result = view(await readEosUpdateConfiguration(f.reader));
    assert.deepEqual(result.kioskConfiguration, { schemaVersion: 1, enabled: false, revision: 0, enabledBy: null });
    assert.deepEqual(f.objects.get(id), before);
    assert.equal(f.reads.filter(value => value === id).length, 2);
    f.objects.get(id).native = { schemaVersion: 1, enabled: true, revision: 1, enabledBy: 'system.user.admin' };
    assert.equal((await readEosUpdateConfiguration(f.reader)).kioskConfiguration.enabled, true);
});

test('invalid or concurrently changed kiosk authority blocks the update snapshot', async () => {
    const id = `${namespace}.kiosk.configuration`;
    const create = () => {
        const f = fixture();
        f.objects.set(id, { _id: id, type: 'config', acl: { ...acl }, native: { schemaVersion: 1, enabled: true, revision: 1, enabledBy: 'system.user.admin' } });
        return f;
    };
    for (const change of [
        object => { object._id = 'eos-admin.1.kiosk.configuration'; },
        object => { object.acl.object = 0x664; },
        object => { object.native.schemaVersion = 2; },
        object => { object.native.enabled = 'true'; },
        object => { object.native.revision = -1; },
        object => { object.native.enabledBy = 'system.group.administrator'; },
        object => { object.native.enabledBy = null; },
        object => { object.native.enabledBy = 'system.user.admin☃'; },
        object => { object.native.unexpected = true; },
    ]) {
        const f = create(); change(f.objects.get(id));
        await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
    }
    const f = create(); let reads = 0; const read = f.reader.getForeignObjectAsync;
    f.reader.getForeignObjectAsync = async value => {
        if (value === id && ++reads === 2) f.objects.get(id).native.revision++;
        return read(value);
    };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_CHANGED/);
});

test('protected UI-store migration selects the real legacy installer and customer namespace', async () => {
    const f = fixture();
    const migration = { preserveNamespace: true, source: 'nexowatt-ui.3', sourceVersion: '1.0.37', requiredStates: ['installer.configJson'] };
    f.setModule('ui', { customerName: 'Saved legacy site' }, migration);
    f.states.set('nexowatt-ui.3.installer.configJson', { val: JSON.stringify({ datapoints: { gridPower: 'alias.0.customer.nvp' } }), ack: true });
    f.states.set('nexowatt-ui.3.settings.flowInvertBattery', { val: true });
    const result = view(await readEosUpdateConfiguration(f.reader));
    assert.equal(result.uiNamespace, 'nexowatt-ui.3');
    assert.equal(result.values['installer.configJson'].datapoints.gridPower, 'alias.0.customer.nvp');
    assert.equal(result.values['settings.flowInvertBattery'], true);
    assert.deepEqual(result.moduleMigrations.ui, migration);
    assert.ok(f.reads.includes('nexowatt-ui.3.settings.*'));
    assert.ok(!f.reads.includes('eos-admin.0.installer.configJson'));
});

test('old native module envelope remains supported only in the absence of its authoritative store', async () => {
    const f = fixture(); const native = f.objects.get(`system.adapter.${namespace}`).native;
    native.eosModules = { devices: { v: 1, encrypted: encoded({ devices: [{ id: 'old-meter' }], enabled: false }) } };
    let result = view(await readEosUpdateConfiguration(f.reader));
    assert.equal(result.modules.devices.devices[0].id, 'old-meter');
    f.setModule('devices', { devices: [], enabled: false });
    result = view(await readEosUpdateConfiguration(f.reader));
    assert.deepEqual(result.modules.devices.devices, []);
    assert.equal(Object.hasOwn(result.instanceNative, 'eosModules'), false);
});

test('legacy namespace and protected store identity are validated before reading unrelated data', async () => {
    for (const mutate of [
        f => { f.objects.get(`system.adapter.${namespace}`)._id = 'system.adapter.admin.0'; },
        f => { f.objects.get(`${namespace}.modules.ui.configuration`).acl.object = 0x664; },
        f => { f.objects.get(`${namespace}.modules.ui.configuration`)._id = `${namespace}.modules.devices.configuration`; },
        f => { f.setModule('ui', {}, { preserveNamespace: true, source: 'admin.0' }); },
    ]) {
        const f = fixture(); f.setModule('ui', {}); mutate(f);
        await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
        assert.ok(!f.reads.some(id => id.startsWith('admin.0.')));
    }
});

test('configured legacy required states cannot silently disappear from the update snapshot', async () => {
    const f = fixture(); f.setModule('ui', {}, { preserveNamespace: true, source: 'nexowatt-ui.0', requiredStates: ['installer.configJson'] });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
    for (const val of ['', ' ', 'null', '[]', 'false', false, 0]) {
        f.states.set('nexowatt-ui.0.installer.configJson', { val });
        await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
    }
});

test('busy and changing customer configuration fail closed rather than returning a mixed snapshot', async () => {
    const f = fixture(); f.busy(true);
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_BUSY/);
    assert.equal(f.reads.length, 0);
    f.busy(false); let passes = 0; const get = f.reader.getForeignObjectAsync;
    f.reader.getForeignObjectAsync = async id => {
        if (id === `system.adapter.${namespace}` && ++passes === 2) f.objects.get(id).native.zero = 1;
        return get(id);
    };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_CHANGED/);
    const late = fixture(); const states = late.reader.getForeignStatesAsync;
    late.reader.getForeignStatesAsync = async pattern => { const result = await states(pattern); late.busy(true); return result; };
    await assert.rejects(readEosUpdateConfiguration(late.reader), /(?:EOS_)?UPDATE_CONFIGURATION_BUSY/);
});

test('bounded decoder refuses nested v2 chains and malformed ciphertext without exposing plaintext errors', async () => {
    const f = fixture(); f.setModule('devices', {});
    const object = f.objects.get(`${namespace}.modules.devices.configuration`);
    object.native.encrypted = encoded({ v: 2, encrypted: encoded({ v: 2, encrypted: encoded({ v: 1, encrypted: encoded({}) }) }) });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
    object.native.encrypted = 'private-invalid-cipher';
    await assert.rejects(readEosUpdateConfiguration(f.reader), error => /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/.test(error.message) && !error.message.includes('private'));
});

test('normalization bounds size/depth/node count and rejects dangerous keys or non-JSON values', () => {
    const sorted = view(normalizeUpdateConfiguration({ b: false, a: [0, '', null] }));
    assert.deepEqual(Object.keys(sorted), ['a', 'b']);
    for (const invalid of [undefined, NaN, Infinity, JSON.parse('{"__proto__":{"x":true}}'), 'x'.repeat(8 * 1024 * 1024 + 1), new Array(100001).fill(0)]) {
        assert.throws(() => normalizeUpdateConfiguration(invalid), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
    }
    let deep = {}; for (let i = 0; i < 41; i++) deep = { child: deep };
    assert.throws(() => normalizeUpdateConfiguration(deep), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
});

test('settings scope and count are bounded without an all-state database scan', async () => {
    const f = fixture();
    f.reader.getForeignStatesAsync = async pattern => { assert.equal(pattern, `${namespace}.settings.*`); return { 'admin.0.password': { val: 'private' } }; };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
    f.reader.getForeignStatesAsync = async () => Object.fromEntries(Array.from({ length: 513 }, (_, n) => [`${namespace}.settings.${n}`, { val: 0 }]));
    await assert.rejects(readEosUpdateConfiguration(f.reader), /(?:EOS_)?UPDATE_CONFIGURATION_INVALID/);
});

test('runtime opt-outs and standby are captured from the authoritative object including the old combined pause', async () => {
    const f = fixture();
    const enabled = { ui: false, devices: true, eebus: true, backup: false, ocpp: true };
    const native = f.objects.get('system.adapter.' + namespace).native;
    native.eosModules = { runtime: { v: 1, encrypted: encoded({ v: 1, enabled }), standbyModules: ['eebus', 'devices'] } };
    const read = async () => view(await readEosUpdateConfiguration(f.reader));
    const original = await read();
    assert.deepEqual(original.modules.runtime, { enabled: { ...enabled, ems: false }, standbyModules: ['devices', 'eebus'] });
    f.setModule('runtime', { v: 2, enabled: { ...enabled, ems: true } }, null, { standbyModules: ['devices'] });
    assert.deepEqual((await read()).modules.runtime, { enabled: { ...enabled, ems: true }, standbyModules: ['devices'] });
    f.setModule('runtime', { v: 2, enabled }, null, {});
    await assert.rejects(read(), /EOS_UPDATE_CONFIGURATION_INVALID/);
    f.setModule('runtime', { v: 1, enabled }, null, { standbyModules: ['backup'] });
    await assert.rejects(read(), /EOS_UPDATE_CONFIGURATION_INVALID/);
});

test('capture retains genuine individual operator choices under the migrated UI namespace and never reads external targets', async () => {
    const f = fixture(); const migrated = 'nexowatt-ui.4';
    f.setModule('ui', { installer: { gridConnectionPower: 'foreign.0.setpoint' } }, { preserveNamespace: true, source: migrated });
    const preferences = {
        'chargingManagement.wallboxes.alt_12.userStationEnabled': false,
        'chargingManagement.wallboxes.lp1.userMode': 'auto',
        'chargingManagement.wallboxes.lp1.userPhaseMode': '',
        'chargingManagement.wallboxes.lp1.goalEnabled': true,
        'chargingManagement.wallboxes.lp1.goalTargetSocPct': 0,
        'chargingManagement.wallboxes.lp1.goalFinishTs': 0,
        'evcs.50.mode': 0,
        'installer.socMin': 32, 'installer.adminUrl': '',
        'storageFarm.mode': 'groups', 'storageFarm.enabled': false, 'evcs.rfid.enabled': false,
        'threshold.user.r4.mode': 0, 'threshold.user.r4.minOnSec': 0, 'threshold.user.r4.threshold': -5,
        'thermal.user.c1.mode': 'manual', 'heatingRod.user.c3.regEnabled': false,
        'bhkw.user.b4.mode': 'manual', 'generator.user.g10.mode': 'off',
    };
    for (const [key, val] of Object.entries(preferences)) f.states.set(migrated + '.' + key, { val, ack: false });
    f.states.set(migrated + '.evcs.rfid.whitelistJson', { val: '[]' });
    for (const key of ['installer.gridConnectionPower', 'generator.user.g10.command', 'evcs.rfid.learning.active', 'chargingManagement.wallboxes.lp1.boostUntil', 'chargingManagement.wallboxes.lp1.actualPowerW']) f.states.set(migrated + '.' + key, { val: 159 });
    assert.deepEqual(view(await readEosUpdateConfiguration(f.reader)).values, { ...preferences, 'evcs.rfid.whitelistJson': [] });
    assert.ok(!f.reads.includes(migrated + '.installer.gridConnectionPower'));
    assert.ok(!f.reads.some(id => id.startsWith('foreign.') || id.includes('actualPowerW') || id.endsWith('.command')));
});

test('mixed, invalid, overbroad and failed preference reads cannot produce a successful snapshot', async () => {
    const key = namespace + '.chargingManagement.wallboxes.lp1.userMode';
    const f = fixture(); const read = f.reader.getForeignStatesAsync;
    let count = 0;
    f.states.set(key, { val: 'auto' });
    f.reader.getForeignStatesAsync = async pattern => {
        if (pattern.endsWith('*.userMode') && ++count === 2) f.states.set(key, { val: 'pv' });
        return read(pattern);
    };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_CHANGED/);
    f.reader.getForeignStatesAsync = read; f.states.set(key, { val: false });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
    for (const result of [null, { 'eos-admin.1.chargingManagement.wallboxes.lp1.userMode': { val: 'auto' } },
        { [namespace + '.evcs.1.mode']: { val: 'auto' } }, { [key]: {} }]) {
        f.reader.getForeignStatesAsync = async pattern => pattern.endsWith('*.userMode') ? result : {};
        await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
    }
    f.reader.getForeignStatesAsync = async pattern => { if (pattern.endsWith('*.userMode')) throw Error('database unavailable'); return {}; };
    await assert.rejects(readEosUpdateConfiguration(f.reader), /database unavailable/);
});

test('active charging identity transfer fences capture; completed ownership is part of comparison', async () => {
    const f = fixture(); const id = namespace + '.chargingManagement.controlIdentityRegistry';
    const revision = '00000000-0000-4000-8000-000000000001';
    const registry = { schema: 1, revision, layout: [], protectedSlots: [], layoutChanged: false };
    f.states.set(id, { val: JSON.stringify(registry) });
    assert.deepEqual(view(await readEosUpdateConfiguration(f.reader)).values['chargingManagement.controlIdentityRegistry'], registry);
    f.states.set(id, { val: JSON.stringify({ ...registry, schema: 19 }) });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /CONFIGURATION_INVALID/);
    const entry = { slot: 1, identity: 'a'.repeat(64), commands: 'b'.repeat(64), token: revision };
    const values = { userMode: 'auto', userAutoSource: 'standard', userPhaseMode: '', userEnabled: true, userStationEnabled: true, userStorageAssistEnabled: false, goalEnabled: true,
        goalTargetSocPct: 80, goalFinishTs: 0, goalBatteryKwh: 0, chargingSince: 0, boostSince: 0, boostUntil: 0, boostRemainingMin: 0, boostActive: false, legacyMode: 0 };
    const journal = { sourceRevision: revision, targetRevision: revision.replace(/1$/, '2'), target: [entry], writes: [{ slot: 1, values }] };
    f.states.set(id, { val: JSON.stringify({ ...registry, journal }) });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_BUSY/);
});

test('cumulative encoded JSON bytes are bounded before serialization or configuration JSON parsing', async () => {
    const big = 'x'.repeat(4 * 1024 * 1024); let visitedTail = false;
    const input = { a: big, b: big };
    Object.defineProperty(input, 'z', { enumerable: true, get() { visitedTail = true; throw new Error('oversized tree was traversed'); } });
    assert.throws(() => normalizeUpdateConfiguration(input), /EOS_UPDATE_CONFIGURATION_INVALID/);
    assert.equal(visitedTail, false);
    const controls = '\u0001'.repeat(2 * 1024 * 1024);
    assert.throws(() => normalizeUpdateConfiguration(controls), /EOS_UPDATE_CONFIGURATION_INVALID/);
    const boundary = 'x'.repeat(8 * 1024 * 1024 - 2);
    assert.equal(normalizeUpdateConfiguration(boundary), boundary);
    assert.throws(() => normalizeUpdateConfiguration(boundary + 'x'), /EOS_UPDATE_CONFIGURATION_INVALID/);
    const f = fixture(); f.states.set(`${namespace}.installer.configJson`, { val: `{"large":"${'x'.repeat(8 * 1024 * 1024)}"}` });
    await assert.rejects(readEosUpdateConfiguration(f.reader), /EOS_UPDATE_CONFIGURATION_INVALID/);
});
