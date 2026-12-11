'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOverviewContract } = require('../../ems/services/admin-overview-publisher');
const { buildChargingAuditSnapshot } = require('../../ems/services/charging-management-audit');
const { makeHarness } = require('../../scripts/verify-rc60-universal-auto-wallbox');

const now = 1800000000000;
const point = (safe, measuredPowerW, extra = {}) => ({
    safe, online: true, connected: true, statusFresh: true, statusEffective: 'Charging',
    meterSampleAgeMs: 1000, meterStaleTimeoutMs: 90000, measuredPowerW,
    actualPowerWId: safe + '.watts', ...extra,
});
function overview(wallboxes, { expected = wallboxes.length, ts = now, legacy = false } = {}) {
    const audit = legacy ? { ts, wallboxes } : buildChargingAuditSnapshot({ ts, wallboxes });
    const stateCache = {
        'chargingManagement.audit.snapshotJson': { value: JSON.stringify(audit) },
        'chargingManagement.summary.totalPowerW': { value: 0 },
        'chargingManagement.summary.totalTargetPowerW': { value: 11000 },
        'chargingManagement.summary.totalReservedPowerW': { value: 11000 },
        'chargingManagement.wallboxCount': { value: expected },
    };
    return buildOverviewContract({ stateCache }, now);
}

test('Charging without a meter stays charging and shows an unknown actual beside the 11 kW target', () => {
    const result = overview([point('a', null)]);
    assert.equal(result.charging.activeCount, 1);
    assert.equal(result.charging.waitingCount, 0);
    assert.equal(result.charging.actualW, 0); // existing numeric control contract
    assert.equal(result.charging.displayActualW, null);
    assert.match(result.currentDecisions[0].details, /Ist unbekannt.*Soll 11000 W.*reserviert 11000 W/);
});

test('physical watts, measured zero, missing native power freshness and independently confirmed idle', () => {
    for (const watts of [0, 11000]) {
        const { charging } = overview([point('a', watts, { meterPowerFresh: true })]);
        assert.equal(charging.displayActualW, watts);
        assert.equal(charging.actualPowerQuality, 'measured');
    }
    for (const meterPowerFresh of [false, null]) {
        assert.equal(overview([point('a', 0, { meterPowerFresh })]).charging.displayActualW, null);
    }
    const idle = overview([point('a', 0, { meterPowerFresh: false, connected: false, statusEffective: 'Available' })]);
    assert.equal(idle.charging.actualPowerQuality, 'idle');
    assert.equal(idle.charging.displayActualW, 0);
    assert.match(idle.currentDecisions[0].details, /Stillstand bestätigt/);
    for (const extra of [{ online: false }, { statusFresh: false }, { charging: true }]) {
        assert.equal(overview([point('a', null, { statusEffective: 'Available', ...extra })]).charging.displayActualW, null);
    }
});

test('no full total from a subset, shared or contradictory meters, old audit or stale evidence', () => {
    const first = point('a', 4200);
    const second = point('b', 3100);
    assert.equal(overview([first, second]).charging.displayActualW, 7300);
    for (const result of [overview([first], { expected: 2 }), overview([first, point('b', null)])]) {
        assert.equal(result.charging.displayActualW, null);
        assert.equal(result.charging.knownMeasuredW, 4200);
    }
    assert.equal(overview([first, { ...second, actualPowerWId: first.actualPowerWId, measuredPowerW: 4200 }]).charging.displayActualW, 4200);
    assert.equal(overview([first, { ...second, actualPowerWId: first.actualPowerWId }]).charging.displayActualW, null);
    assert.equal(overview([first], { ts: now - 120000 }).charging.knownMeasuredW, null);
    assert.equal(overview([first], { ts: now + 10000 }).charging.displayActualW, null);
    assert.equal(overview([point('a', 4200, { meterSampleAgeMs: 89999 })], { ts: now - 1000 }).charging.displayActualW, null);
    const older = { safe: 'a', online: true, actualPowerW: 0, measuredPowerW: 0, measurementQuality: 'measured' };
    assert.equal(overview([older], { legacy: true }).charging.displayActualW, null);
    assert.equal(overview([{ ...older, measuredPowerW: '0' }], { legacy: true }).charging.displayActualW, null);
    const oldMeasured = { ...older, measuredPowerW: 4200, meterSampleAgeMs: 1000 };
    assert.equal(overview([oldMeasured], { legacy: true }).charging.displayActualW, 4200);
    assert.equal(overview([oldMeasured, { ...oldMeasured, safe: 'b' }], { legacy: true }).charging.displayActualW, null);
    assert.equal(overview([oldMeasured], { legacy: true, ts: now - 4500 }).charging.displayActualW, null);
});

test('a pending or failed read-only native power flag cannot stall a charging tick or certify zero', { timeout: 5000 }, async t => {
    const root = 'ocpp21.0.TEST';
    const flag = root + '.health.powerFresh';
    const power = root + '.measurements.powerW';
    const wallbox = { telemetryProfile: 'ocpp-1.6-event-driven', actualPowerWId: power,
        statusId: root + '.info.status', chargingStateId: root + '.transactions.chargingState',
        transactionActiveId: root + '.transactions.transactionActive', onlineId: root + '.info.socketConnected',
        dataFreshId: root + '.health.dataFresh', heartbeatId: root + '.health.lastSeenMs',
        controlBasis: 'powerW', setPowerWId: root + '.control.chargeLimit', enableId: root + '.control.availability',
        vehicleConnectedId: '', chargeDemandId: '', setCurrentAId: '' };
    const h = makeHarness({ wallbox, status: 'Charging', chargingState: 'Charging', transactionActive: true, actualPowerW: 0 });
    t.after(() => h.stop());
    const upsert = h.dp.upsert.bind(h.dp);
    let rejectRegistration;
    let requests = 0;
    h.dp.upsert = async entry => {
        if (entry.objectId === flag) {
            assert.equal(entry.direction, 'in');
            requests++;
            if (requests === 1) await new Promise((_, reject) => { rejectRegistration = reject; });
        }
        return upsert(entry);
    };
    let snapshot;
    h.module._recordChargingAudit = async input => { snapshot = buildChargingAuditSnapshot(input); };
    const result = await h.tick();
    assert.equal(requests, 1);
    assert.equal(snapshot.wallboxes[0].measuredPowerConfirmed, false);
    assert.ok(result.targetPowerW > 0);
    rejectRegistration(new Error('diagnostic channel unavailable'));
    await new Promise(resolve => setImmediate(resolve));
    await h.tick();
    assert.equal(requests, 1);
    assert.equal(snapshot.wallboxes[0].measuredPowerConfirmed, false);
    const realNow = Date.now();
    t.mock.method(Date, 'now', () => realNow + 31_000);
    h.setObject(power, 0, realNow + 30_000);
    h.setObject(flag, true, realNow - 100); // Older true must not certify this new zero.
    await h.tick();
    await h.tick();
    assert.equal(requests, 2);
    assert.equal(snapshot.wallboxes[0].measuredPowerConfirmed, false);
    h.setObject(flag, true, realNow + 30_001);
    await h.tick();
    assert.equal(snapshot.wallboxes[0].measuredPowerConfirmed, true);
    assert.equal(snapshot.wallboxes[0].measuredPowerW, 0);
});

test('a separately mapped OCPP charging meter keeps its own freshness throughout the EMS tick', async t => {
    const root = 'eos-admin.0.ocpp.TEST';
    const stationFlag = root + '.health.dataFresh';
    const sensorFlag = 'mqtt.0.evMeter.valid';
    const clock = Date.now();
    t.mock.method(Date, 'now', () => clock);
    for (const [powerId, qualityId, quality, watts, sampleTs, expected] of [
        ['modbus.0.evMeter.power', stationFlag, false, 10547, clock, 10547],
        [root + '.measurements.reportedInletPowerW_c1', stationFlag, false, 10547, clock, 10547],
        [root + '.connectors.1_2.powerW', stationFlag, true, 7200, clock, 7200],
        ['modbus.0.evMeter.power', stationFlag, false, 0, clock, 0],
        ['modbus.0.evMeter.power', stationFlag, true, 10547, clock - 3600000, null],
        ['modbus.0.evMeter.power', stationFlag, true, 10547, clock + 1000, null],
        ['modbus.0.evMeter.power', sensorFlag, false, 10547, clock, null],
        [root + '.measurements.powerW', stationFlag, false, 10547, clock, null],
    ]) {
        const wallbox = { actualPowerWId: powerId, dataFreshId: qualityId,
            statusId: root + '.info.status', chargingStateId: root + '.transactions.chargingState',
            transactionActiveId: root + '.transactions.transactionActive', onlineId: root + '.info.socketConnected',
            setPowerWId: root + '.control.chargeLimit', enableId: root + '.control.availability',
            telemetryProfile: 'ocpp-1.6-event-driven', controlBasis: 'powerW',
            setCurrentAId: '', vehicleConnectedId: '', chargeDemandId: '' };
        const h = makeHarness({ wallbox, status: 'Charging', chargingState: 'Charging', transactionActive: true });
        t.after(() => h.stop());
        h.adapter.hostNamespace = 'eos-admin.0';
        h.setObject(powerId, watts, sampleTs);
        if (powerId.endsWith('.connectors.1_2.powerW')) h.setObject(root + '.measurements.powerW', 10547);
        h.setObject(qualityId, quality);
        h.setObject('eos-admin.0.ocpp.info.runtimeAlive', true);
        let audit;
        h.module._recordChargingAudit = async input => { audit = buildChargingAuditSnapshot(input); };
        const result = await h.tick();
        assert.equal(audit.wallboxes[0].measuredPowerW, expected, powerId);
        assert.equal(result.actualPowerW, expected ?? 0, 'an active transaction cannot validate a rejected measurement');
    }
});

test('native OCPP mappings keep the selected connector and its energy unit', () => {
    const { inferIoBrokerOcppConnectorContext, resolveOcppCanonicalObjectId } = require('../../ems/modules/charging-management');
    for (const root of ['ocpp21.1.TEST', 'eos-admin.0.ocpp.TEST']) {
        const context = inferIoBrokerOcppConnectorContext(root + '.info.status');
        for (const [semantic, field] of [['energy', 'energyWh'], ['energy', 'energyKWh'], ['current', 'currentA'], ['power', 'powerW']]) {
            const id = root + '.connectors.1_2.' + field;
            assert.equal(resolveOcppCanonicalObjectId(id, context, semantic), id);
        }
    }
});
