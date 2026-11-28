/** Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeHarness } = require('../ui/scripts/verify-rc60-universal-auto-wallbox');
const { makeBudgetRuntime } = require('../ui/ems/modules/core-limits');
const { buildForecastAwareTargetPlans } = require('../ui/ems/services/forecast-aware-target-planner');
const { buildChargingAuditSnapshot, buildChargingAuditEvents } = require('../ui/ems/services/charging-management-audit');

const deadline = new Date(2026, 10, 28, 7, 0).getTime();
const siteLimitW = 4600;

test('Ladepunktkarte unterscheidet OCPP-Ladestatus ohne Messwert von einem bestätigten Leistungswert', () => {
    const vm = require('node:vm');
    const fs = require('node:fs');
    const browser = { window: {}, document: { documentElement: { lang: 'de' } } };
    vm.runInNewContext(fs.readFileSync(require.resolve('../ui/www/dashboard-lp-status.js'), 'utf8'), browser);
    const show = (meter, statusFresh = true) => browser.window.NexoWattLpStatusPresenter.build({
        'chargingManagement.audit.snapshotJson': { wallboxes: [{ safe: 'lp1', online: true, connected: true, vehicleDemandConfirmed: true,
            statusFresh, statusEffective: 'Charging', targetPowerW: 11000, actualPowerW: 0,
            measurementQuality: meter === null ? 'missing' : 'measured', measuredPowerW: meter }] },
    }).items[0];
    assert.match(show(null).headline, /Wallbox meldet Laden/);
    assert.equal(show(null).hasMeterSample, false);
    assert.equal(show(null, false).charging, false);
    assert.equal(show(10960).actualPowerW, 10960);
    assert.equal(show(0).actualPowerW, 0);
});

test('das Ladeprotokoll trennt gemessene Leistung, fehlende Rückmeldung und Stellbefehl', () => {
    let previous;
    for (const [measuredPowerW, meterSampleAgeMs, quality] of [[null, null, 'missing'], [null, 90000, 'stale'], [0, 1200, 'measured'], [10960, 1200, 'measured']]) {
        const snapshot = buildChargingAuditSnapshot({ ts: deadline, actualPowerW: 11000,
            wallboxes: [{ safe: 'lp1', measuredPowerW, meterSampleAgeMs, goalEnabled: true, goalFinishTs: deadline, goalVehicleSocPct: 50, goalTargetSocPct: 70 }],
            allocations: [{ safe: 'lp1', targetW: 11000, actualPowerW: 0, statusEffective: 'Charging' }] });
        const point = buildChargingAuditEvents(previous, snapshot).find(event => event.type === 'wallbox');
        assert.ok(point);
        assert.equal(point.targetPowerW, 11000);
        assert.equal(point.measuredPowerW, measuredPowerW);
        assert.equal(point.measurementQuality, quality);
        assert.equal(point.goalFinishTs, deadline);
        assert.equal(point.goalVehicleSocPct, 50);
        assert.equal(snapshot.measuredPowerW, measuredPowerW);
        previous = snapshot;
    }
});

async function overnightTick(t, { hour, minute, limit, mode = 'auto', override = 'forecast' }) {
    const now = new Date(2026, 10, 28, hour, minute).getTime();
    t.mock.method(Date, 'now', () => now);
    const stationLimited = limit === 'station';
    const h = makeHarness({
        userMode: mode, goalEnabled: true, goalTargetSocPct: 70, goalBatteryKwh: 60, vehicleSoc: 50,
        goalFinishTs: deadline, goalTariffOverrideMode: override, gridAllowed: false, pvW: 0,
        totalBudgetW: stationLimited ? 11000 : siteLimitW, status: 'B2',
        wallbox: stationLimited ? { stationKey: 'depot', stationMaxPowerW: siteLimitW } : {},
    });
    t.after(() => h.stop());
    // Produktionsallokation, Phasenwahl und finalen Writer des Regelticks verwenden.
    delete h.module._publishChargingAllocationTsShadow;
    delete h.module._publishChargingPhaseSelectionRuntimeStates;
    delete h.module._publishChargingStationDiagnosticsFromAllocationPlan;
    // 11 kW Ladeinfrastruktur, tatsächlich nutzbare dauerhafte Grenze 4,6 kW.
    h.adapter.config.chargingManagement.infrastructureCapacityW = 11000;
    h.adapter._emsBudget = makeBudgetRuntime(h.adapter, { ts: now, raw: {}, gates: {
        total: { effectiveW: stationLimited ? 11000 : siteLimitW }, pv: { effectiveW: 0, rawW: 0 },
    } });
    const result = await h.tick();
    const state = key => h.localStates.get(`chargingManagement.wallboxes.lp1.${key}`);
    assert.equal(state('userMode'), mode);
    assert.equal(state('goalEnabled'), true);
    assert.equal(state('goalFinishTs'), deadline);
    return { result, state };
}

test('Boost an LP2 gibt LP1 bei ausdrücklich gesperrter Tarifübersteuerung kein Netzbudget', async t => {
    const now = deadline - 15 * 60_000;
    t.mock.method(Date, 'now', () => now);
    const h = makeHarness({
        userMode: 'auto', status: 'B2', goalEnabled: true, goalTargetSocPct: 70,
        vehicleSoc: 50, goalBatteryKwh: 60, goalFinishTs: deadline, goalTariffOverrideMode: 'never',
        totalBudgetW: 22000, gridAllowed: false, pvW: 0, wallbox: { priority: 1 },
    });
    t.after(() => h.stop());
    delete h.module._publishChargingAllocationTsShadow;
    delete h.module._publishChargingPhaseSelectionRuntimeStates;
    delete h.module._publishChargingStationDiagnosticsFromAllocationPlan;
    const second = { ...h.wallbox, key: 'lp2', evcsIndex: 2, priority: 2 };
    for (const [key, value] of Object.entries(h.wallbox)) {
        if (!key.endsWith('Id') || typeof value !== 'string' || !value) continue;
        second[key] = value.replace('test.wallbox.', 'test.second.');
        if (h.objectValues.has(value)) h.setObject(second[key], h.objectValues.get(value));
    }
    h.adapter.config.chargingManagement.wallboxes.push(second);
    h.adapter.config.settingsConfig.evcsCount = 2;
    h.setLocal('chargingManagement.wallboxes.lp2.userMode', 'boost');
    h.adapter._emsBudget = makeBudgetRuntime(h.adapter, { ts: now, raw: {}, gates: {
        total: { effectiveW: 22000 }, pv: { effectiveW: 0, rawW: 0 },
    } });
    const result = await h.tick();
    assert.equal(result.effectiveMode, 'pv');
    assert.equal(result.goalTariffOverrideReason, 'never');
    assert.equal(result.targetPowerW, 0);
    assert.equal(result.writes.some(command => command.key === 'cm.wb.lp1.setA' && command.value > 0), false);
    assert.ok(result.writes.some(command => command.key === 'cm.wb.lp2.setA' && command.value >= 6));
});

for (const [limit, label] of [['site', 'Anlagengrenze'], ['station', 'Stationsgrenze']]) {
    test(`07:00-Ziel im Auto-Modus beginnt bei bindender ${label} rechtzeitig ohne PV`, async t => {
        const { result, state } = await overnightTick(t, { hour: 4, minute: 15, limit });
        // 12 kWh + 5 % Reserve lassen sich bei 4,6 kW gerade noch bis 07:00 liefern.
        assert.equal(result.goalTariffOverride, true);
        assert.equal(state('goalPlanDeadlineOverride'), true);
        assert.equal(result.effectiveMode, 'normal');
        assert.ok(result.targetPowerW >= 4140 && result.targetPowerW <= siteLimitW);
        assert.ok(result.writes.some(command => command.key === 'cm.wb.lp1.setA' && command.value >= 6));
    });
}

test('Neue Ladepunktobjekte definieren ein ausgeschaltetes Zeit-Ziel ohne Abfahrtszeit', async t => {
    const h = makeHarness();
    t.after(() => h.stop());
    const prefix = 'chargingManagement.wallboxes.lp1.';
    const states = new Map();
    h.adapter.setObjectNotExistsAsync = async (id, object) => {
        if (object.type === 'state' && !states.has(id)) states.set(id, object.common);
    };
    await h.module._ensureWallboxChannel('lp1', h.wallbox);
    assert.equal(states.get(prefix + 'goalEnabled').def, false);
    assert.equal(states.get(prefix + 'goalFinishTs').def, 0);
    assert.equal(states.get(prefix + 'goalTargetSocPct').def, 100);
    assert.equal(states.get(prefix + 'goalBatteryKwh').def, 0);
    for (const field of ['goalEnabled', 'goalFinishTs', 'goalTargetSocPct', 'goalBatteryKwh']) {
        h.setLocal(prefix + field, states.get(prefix + field).def);
    }
    assert.equal((await h.tick()).goalActive, false);
});

test('Neustart nach Mitternacht und Winterzeitwechsel erhalten 07:00 als lokale tägliche Zielzeit', async t => {
    const previousZone = process.env.TZ;
    process.env.TZ = 'Europe/Berlin';
    t.after(() => { if (previousZone === undefined) delete process.env.TZ; else process.env.TZ = previousZone; });
    const yesterday = new Date(2026, 9, 24, 7).getTime();
    const today = new Date(2026, 9, 25, 7).getTime();
    const tomorrow = new Date(2026, 9, 26, 7).getTime();
    assert.equal(today - yesterday, 25 * 3600_000);
    let clock = new Date(2026, 9, 25, 0, 15).getTime();
    t.mock.method(Date, 'now', () => clock);
    const h = makeHarness({ userMode: 'auto', goalEnabled: true, goalFinishTs: yesterday, goalTargetSocPct: 70,
        goalBatteryKwh: 60, vehicleSoc: 50, gridAllowed: false, pvW: 0 });
    t.after(() => h.stop());
    const state = key => h.localStates.get('chargingManagement.wallboxes.lp1.' + key);
    await h.module._ensureWallboxChannel('lp1', h.wallbox);
    for (const [time, expectedDeadline] of [[clock, today], [clock + 1000, today], [today, tomorrow], [today + 1000, tomorrow]]) {
        clock = time;
        await h.tick();
        assert.equal(state('goalFinishTs'), expectedDeadline);
        assert.equal(state('goalEnabled'), true);
        assert.equal(state('goalTargetSocPct'), 70);
        assert.equal(state('goalBatteryKwh'), 60);
        assert.equal(state('userMode'), 'auto');
    }
});

test('Zeitplan ohne Stationsgrenze nutzt Standortleistung, bei fehlender Standortleistung bleibt das Ziel blockiert', () => {
    const goal = { id: 'lp1', deadlineMs: deadline, requiredWh: 5000, minPowerW: 4200, maxPowerW: 11000, stationKey: 'depot' };
    for (const [siteCapW, expectedAction] of [[undefined, 'blocked'], [null, 'blocked'], [0, 'blocked'], [6000, 'charge']]) {
        const [plan] = buildForecastAwareTargetPlans({ nowMs: deadline - 30 * 60_000, siteCapW, goals: [goal] });
        assert.equal(plan.action, expectedAction);
        assert.equal(plan.plannedNowW, siteCapW || 0);
        assert.ok(Number.isFinite(plan.latestStartMs));
    }
});

test('Auto wartet vor dem notwendigen Start bei teurem Tarif ohne PV', async t => {
    const { result, state } = await overnightTick(t, { hour: 1, minute: 0, limit: 'site' });
    assert.equal(state('goalPlanAction'), 'wait');
    assert.equal(result.goalTariffOverride, false);
    assert.equal(result.targetPowerW, 0);
});

for (const [mode, override] of [['pv', 'forecast'], ['auto', 'never']]) {
    test(`07:00-Ziel bei ${mode}/${override} gibt gesperrtes Netzladen nicht frei`, async t => {
        const { result } = await overnightTick(t, { hour: 6, minute: 45, limit: 'site', mode, override });
        assert.equal(result.effectiveMode, 'pv');
        assert.equal(result.targetPowerW, 0);
        assert.equal(result.writes.some(command => command.key === 'cm.wb.lp1.setA' && command.value > 0), false);
    });
}
