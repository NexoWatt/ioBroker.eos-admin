'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const { ChargingManagementModule } = require('../../ui/ems/modules/charging-management');

// Count actual work, independent of machine speed. The release benchmark runs
// these fixtures against the shipped previous runtime as well.
function chargingPool(subject = ChargingManagementModule, count = 50) {
    let keyReads = 0;
    const now = Date.now();
    const points = Array.from({ length: count }, (_, i) => ({
        safe: 'lp' + i, ch: 'chargingManagement.wallboxes.lp' + i, actualPowerW: 1000, effectiveMode: 'boost', userMode: 'boost',
    }));
    const wallboxes = points.map(p => ({ get key() { keyReads++; return p.safe; }, enabled: true, storageAssistCustomerAllowed: true }));
    const sample = { now, mode: { active: true }, gridFresh: true, storageFresh: true, safetyReady: true, gridW: 0 };
    const budget = { ts: now };
    const stateCache = Object.fromEntries(Object.entries({
        'speicher.regelung.topologie': 'single', 'speicher.regelung.evcsAssistAcceptedW': 4000,
        'speicher.regelung.evcsAssistAcceptedTs': now, 'speicher.regelung.commandEffective': true,
        'speicher.regelung.evcsAssistAcceptedSource': 'evcs', 'speicher.regelung.evcsAssistAcceptedTopology': 'single',
    }).map(([key, value]) => [key, { value }]));
    for (const p of points) stateCache[p.ch + '.userStorageAssistEnabled'] = { value: true };
    const adapter = { stateCache, config: { datapoints: { batteryPower: 'probe.battery' },
        gridConstraints: { zeroExportEnabled: true, exportLimitMaxFeedInW: 0 },
        chargingManagement: { storageAssistEnabled: true, wallboxes } },
        _emsBudget: budget, _zeroExportPvCoordinator: { sample },
        _nwGetStorageControlAuthority: () => ({ selectedTopology: 'single', writerActive: true }),
        _nwResolveBatteryFlowFromCache: () => ({ derived: false, dischargeW: 5000, src: 'batterySigned', staleMs: { batteryPower: 0 } }),
    };
    const dp = { getMeasurementAgeMs: () => 0, getNumberFresh: id => id === 'st.socPct' ? 85 : 1000 };
    const proof = { sample, budget, topology: 'single', requestedW: 4000, points, otherPoints: [] };
    const credit = () => subject.prototype._zeroExportStoragePoolW.call({ adapter, dp }, proof);
    return { credit, wallboxes, reads: () => keyReads };
}

function liveCard(source = fs.readFileSync(require.resolve('../../ui/www/dashboard-lp-status.js'), 'utf8')) {
    const page = { window: {}, document: {documentElement: {lang: 'de'}} };
    let parses = 0, formats = 0;
    page.JSON = { parse(text) { parses++; return JSON.parse(text); } };
    page.Intl = { ...Intl, DateTimeFormat: Intl.DateTimeFormat, NumberFormat: class extends Intl.NumberFormat {
        constructor(...args) { super(...args); formats++; }
    } };
    vm.runInNewContext(source, page);
    const wallboxes = Array.from({length: 24}, (_, i) => ({safe: 'lp' + i, name: 'LP ' + i, online: true, connected: true,
        charging: true, measurementQuality: 'measured', measuredPowerW: 3200, vehicleDemandConfirmed: true}));
    const values = {'chargingManagement.audit.snapshotJson': JSON.stringify({wallboxes})};
    return { values, wallboxes, page, read: () => page.window.NexoWattLpStatusPresenter.build(values),
        counts: () => ({ parses, formats }) };
}

module.exports = { chargingPool, liveCard };
