/** Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Execute the canonical production sources, resolving their unchanged services
// from the runtime tree. This test must also run before the final runtime build.
function loadSource(relative, overrides = {}) {
    const file = path.join(__dirname, '../ui', `${relative}.js`);
    const source = fs.readFileSync(path.join(__dirname, '../ui/src-ts/runtime-executables', `${relative}.ts`), 'utf8');
    const subject = new Module(file, module);
    subject.filename = file;
    subject.paths = Module._nodeModulePaths(path.dirname(file));
    const originalRequire = subject.require.bind(subject);
    subject.require = id => Object.hasOwn(overrides, id) ? overrides[id] : originalRequire(id);
    subject._compile(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, file);
    return subject.exports;
}
const { DatapointRegistry } = loadSource('ems/datapoints');
const { applySetpoint } = loadSource('ems/consumers/index', { './evcs': loadSource('ems/consumers/evcs') });
const setId = 'ocpp21.0.CP_01.control.chargeLimit';
const enableId = 'ocpp21.0.CP_01.control.availability';

async function fixture({ current = false, min, max = 11000, rawUnit = 'W', dispatch } = {}) {
    const writes = [];
    const adapter = {
        log: { debug() {}, warn() {}, info() {}, error() {} },
        async getForeignObjectAsync(id) { return { common: { type: id === enableId ? 'boolean' : 'number', unit: id === enableId ? '' : rawUnit } }; },
        async getForeignStateAsync() { return null; },
        async subscribeForeignStatesAsync() {},
        async setForeignStateAsync(id, val, ack) {
            writes.push({ id, val, ack });
            if (dispatch) return dispatch(id, val, ack);
        },
    };
    const key = current ? 'cm.wb.lp1.setA' : 'cm.wb.lp1.setW';
    const dp = new DatapointRegistry(adapter, [
        { key, objectId: setId, direction: 'out', unit: current ? 'A' : 'W', min, max, deadband: current ? 0.1 : 25, maxWriteIntervalMs: 45000 },
        { key: 'cm.wb.lp1.enable', objectId: enableId, direction: 'out', dataType: 'boolean', maxWriteIntervalMs: 45000 },
    ]);
    await dp.init();
    const consumer = { type: 'evcs', key: 'lp1', controlBasis: current ? 'currentA' : 'powerW',
        setAKey: current ? key : '', setWKey: current ? '' : key, enableKey: 'cm.wb.lp1.enable' };
    return { writes, adapter, dp, key, apply: value => applySetpoint({ adapter, dp }, consumer,
        { targetW: current ? value * 690 : value, targetA: current ? value : value / 690, enable: true }) };
}

test('OCPP power commands go through the real consumer and registry: 5700W, stop, keepalive, resume', async t => {
    let now = 1795608000000;
    t.mock.method(Date, 'now', () => now);
    const h = await fixture();
    assert.equal((await h.apply(5700)).applied, true);
    assert.equal((await h.apply(0)).applied, true);
    assert.deepEqual(h.writes.filter(w => w.id === setId).map(w => w.val), [5700, 0]);
    assert.equal((await h.apply(0)).status, 'unchanged', 'identical stop stays deduplicated until keepalive');
    now += 45001;
    assert.equal((await h.apply(0)).applied, true);
    assert.equal((await h.apply(5700)).applied, true);
    assert.deepEqual(h.writes.filter(w => w.id === setId).map(w => w.val), [5700, 0, 0, 5700]);
    assert.ok(h.writes.every(w => w.ack === false));
    assert.ok(h.writes.filter(w => w.id === enableId).every(w => w.val === true), 'PV pause preserves station availability');
});

test('explicit EVCS stop bypasses a configured minimum in W and A, retaining positive minimum and maximum', async () => {
    for (const current of [false, true]) {
        const min = current ? 6 : 4140;
        const max = current ? 16 : 11000;
        const h = await fixture({ current, min, max, rawUnit: current ? 'A' : 'W' });
        await h.apply(current ? 8 : 5700);
        await h.apply(0);
        assert.equal(h.writes.filter(w => w.id === setId).at(-1).val, 0, 'technical running minimum must never turn stop into charging');
        await h.apply(current ? 2 : 1000);
        assert.equal(h.writes.filter(w => w.id === setId).at(-1).val, min);
        await h.apply(max * 2);
        assert.equal(h.writes.filter(w => w.id === setId).at(-1).val, max);
        await h.dp.writeNumber(h.key, 0, false);
        assert.equal(h.writes.filter(w => w.id === setId).at(-1).val, min, 'generic numeric writes retain their original clamp contract');
    }
});

test('EVCS zero transitions are not swallowed by deadband in either direction', async () => {
    for (const current of [false, true]) {
        const h = await fixture({ current, rawUnit: current ? 'A' : 'W' });
        const small = current ? 0.05 : 20;
        await h.apply(small); await h.apply(0); await h.apply(small);
        assert.deepEqual(h.writes.filter(w => w.id === setId).map(w => w.val), [small, 0, small]);
    }
});

test('a failed stop is retried, and W-to-kW conversion preserves zero', async () => {
    let fail = true;
    const h = await fixture({ rawUnit: 'kW', dispatch: async (id, val) => { if (id === setId && val === 0 && fail) throw new Error('simulated write failure'); } });
    await h.apply(5700);
    assert.equal((await h.apply(0)).applied, false);
    fail = false;
    assert.equal((await h.apply(0)).applied, true);
    assert.deepEqual(h.writes.filter(w => w.id === setId).map(w => w.val), [5.7, 0, 0]);
});

// Optional integration against the separately supplied OCPP21 source.
// Its private contract/normalisation modules are real. Only adapter-core and the
// server constructor are replaced; onReady/listen is never called.
test('provided OCPP21 source receives zero unchanged; RPC acceptance remains separate from local ack',
    { skip: !process.env.EOS_TEST_OCPP21_MAIN }, async t => {
        const file = path.resolve(process.env.EOS_TEST_OCPP21_MAIN);
        const manifest = path.join(path.dirname(file), 'package.json');
        const splitFeedback = fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest, 'utf8')).version === '0.4.2';
        class StubAdapter {
            constructor() {
                this.namespace = 'ocpp21.0'; this.instance = 0;
                this.config = { connectorDetails: false, createTechnicalAliases: false, cleanupLegacyObjects: false,
                    cleanupLegacySubfolders: false, autoConfigurationRefresh: false, captureRawMessages: false,
                    callTimeoutSec: 5, heartbeatIntervalSec: 300, configurationRefreshDelaySec: 15,
                    smartChargingMinIntervalMs: 1000, smartChargingDeadbandW: 100, smartChargingDeadbandA: 0.2,
                    smartChargingConnectorId: 1, minimumChargingCurrentA: 6, nominalVoltageV: 230,
                    zeroLimitBehavior: 'keepLast' };
                this.log = { debug() {}, info() {}, warn() {}, error() {} };
                this.objects = new Map(); this.states = new Map(); this.acknowledgements = [];
            }
            on() {}
            async setObjectNotExistsAsync(id, object) { if (!this.objects.has(id)) this.objects.set(id, structuredClone(object)); }
            async extendObjectAsync(id, patch) {
                const previous = this.objects.get(id) || {};
                this.objects.set(id, { ...previous, ...structuredClone(patch),
                    common: { ...previous.common, ...structuredClone(patch.common || {}) },
                    native: { ...previous.native, ...structuredClone(patch.native || {}) } });
            }
            async getObjectAsync(id) { return this.objects.get(id); }
            async getObjectViewAsync(_design, _search, options = {}) {
                const rows = [];
                for (const [id, value] of this.objects) {
                    const fullId = id.startsWith(`${this.namespace}.`) ? id : `${this.namespace}.${id}`;
                    if (fullId >= String(options.startkey || '') && fullId <= String(options.endkey || '\uffff')) rows.push({ id: fullId, value: structuredClone(value) });
                }
                return { rows };
            }
            async setStateAsync(id, state) {
                const relative = id.startsWith(`${this.namespace}.`) ? id.slice(this.namespace.length + 1) : id;
                const written = { ...state, ts: Date.now() };
                this.states.set(relative, written); this.acknowledgements.push({ id: relative, state: written });
            }
            async getStateAsync(id) { return this.states.get(id.startsWith(`${this.namespace}.`) ? id.slice(this.namespace.length + 1) : id); }
            async delObjectAsync() {}
            async delForeignObjectAsync() {}
            async setForeignObjectNotExistsAsync() {}
            async getForeignObjectAsync() { return undefined; }
        }
        const subject = new Module(file, module);
        subject.filename = file;
        subject.paths = Module._nodeModulePaths(path.dirname(file));
        const requireSource = Module.createRequire(file);
        subject.require = id => {
            if (id === '@iobroker/adapter-core') return { Adapter: StubAdapter };
            if (id === './ocpp/server') return { OcppRpcServer: class { constructor() { throw new Error('NETWORK_SERVER_NOT_ALLOWED_IN_TEST'); } } };
            return requireSource(id);
        };
        subject._compile(fs.readFileSync(file, 'utf8'), file);
        const units = splitFeedback ? ['W', 'A'] : ['W'];
        const stopResponses = units.flatMap(unit => ['Accepted', 'Rejected'].map(responseStatus => ({ unit, responseStatus })));
        const protocols = ['ocpp1.6', 'ocpp2.0.1', 'ocpp2.1'];
        const cases = protocols.flatMap(proto => stopResponses.map(response => ({ proto, ...response })));
        for (const { proto, unit, responseStatus } of cases) {
            await t.test(`${proto} ${unit}: ${responseStatus}`, async () => {
                const device = subject.exports({}); const commands = [];
                assert.equal(typeof device._indexClient, 'function', 'provided source must implement the current OCPP session contract');
                device._identityStructureReady.add('CP_01'); device._connectorCleanupDone.add('CP_01'); device._aliasDone.add('CP_01');
                device._stateToRawIdentity.set('CP_01', 'CP_01');
                const client = { async close() {}, async call(method, payload) {
                    const initialProfile = method === 'SetChargingProfile' && !commands.some(c => c.method === method);
                    commands.push({ method, payload: structuredClone(payload) });
                    return { status: splitFeedback && (initialProfile || method !== 'SetChargingProfile') ? 'Accepted' : responseStatus };
                } };
                device._indexClient('CP_01', proto, client, 'CP_01');
                const entry = device.runtimeIndex.get('CP_01');
                if (!splitFeedback) {
                    await entry.sessionPublication; await device._ensureEosLease('CP_01');
                    await device._chargeLimitPublications.get('CP_01');
                }
                await device.setStateAsync('CP_01.control.chargeLimitType', { val: unit, ack: true });
                await device.setStateAsync('CP_01.control.numberOfPhases', { val: 3, ack: true });
                await device.setStateAsync('CP_01.measurements.powerW', { val: 5700, ack: true });
                const h = await fixture({ dispatch: async (id, val, ack) => {
                    // ioBroker stores the incoming unacknowledged state before
                    // delivering it; the actual adapter checks that exact value
                    // and timestamp before acknowledging a handled command.
                    await device.setStateAsync(id, { val, ack });
                    return device.onStateChange(id, { ...(await device.getStateAsync(id)) });
                } });
                const measured = await device.getStateAsync('CP_01.measurements.powerW');
                await h.apply(5700);
                // The original 0.4.2 converts the watt command exactly once for AC profiles.
                // At the adapter's 253 V ceiling, 5700 W permits 7.5 A on 3 phases.
                const initialLimit = unit === 'A' ? 7.5 : 5700;
                const initialWatts = unit === 'A' ? 5692.5 : 5700;
                if (splitFeedback) {
                    assert.equal((await device.getStateAsync('CP_01.control.appliedChargeLimitW')).val, initialWatts);
                    assert.equal((await device.getStateAsync('CP_01.control.appliedChargeLimitValid')).val, true);
                    assert.ok(device.acknowledgements.some(a => a.id === 'CP_01.control.chargeLimit' && a.state.val === 5700 && a.state.ack));
                }
                await h.apply(0);
                const profiles = commands.filter(c => c.method === 'SetChargingProfile');
                assert.equal(profiles.length, 2);
                const schedules = profiles.map(c => proto === 'ocpp1.6'
                    ? c.payload.csChargingProfiles.chargingSchedule : c.payload.chargingProfile.chargingSchedule[0]);
                assert.deepEqual(schedules.map(schedule => schedule.chargingSchedulePeriod[0].limit), [initialLimit, 0]);
                assert.ok(schedules.every(schedule => schedule.chargingRateUnit === unit));
                assert.equal(commands.some(command => command.method === 'ClearChargingProfile'), false,
                    'explicit stop remains a zero ceiling even with the old keepLast setting');
                assert.ok(device.acknowledgements.some(a => a.id === 'CP_01.control.chargeLimit' && a.state.val === 0 && a.state.ack === true),
                    'local handling acknowledgement does not assert protocol or physical acceptance');
                assert.equal((await device.getStateAsync('CP_01.control.appliedChargeLimitValid')).val, responseStatus === 'Accepted');
                if (splitFeedback) {
                    // 0.4.2 reports separate states; a failed stop invalidates the retained previous value.
                    const accepted = responseStatus === 'Accepted';
                    assert.equal((await device.getStateAsync('CP_01.control.lastCommand')).val, 'SetChargingProfile');
                    assert.equal((await device.getStateAsync('CP_01.control.lastSuccess')).val, accepted);
                    assert.equal((await device.getStateAsync('CP_01.control.appliedChargeLimitW')).val, accepted ? 0 : initialWatts);
                    if (!accepted) assert.match((await device.getStateAsync('CP_01.control.lastError')).val, /Rejected/);
                } else {
                    const atomicStatus = JSON.parse((await device.getStateAsync('CP_01.control.chargeLimitStatus')).val);
                    assert.equal(atomicStatus.valid, responseStatus === 'Accepted');
                    assert.equal(atomicStatus.sessionId, entry.sessionId);
                    if (responseStatus === 'Rejected') {
                        assert.equal(atomicStatus.appliedW, null); assert.equal(atomicStatus.error, 'rejected');
                        assert.ok(device.acknowledgements.some(a => a.id === 'CP_01.control.lastSuccess' && a.state.val === false));
                    } else {
                        assert.equal(atomicStatus.requestedW, 0); assert.equal(atomicStatus.appliedW, 0);
                    }
                }
                assert.deepEqual(await device.getStateAsync('CP_01.measurements.powerW'), measured,
                    'profile acceptance must preserve the measured 5700 W and timestamp');
            });
        }
    });
