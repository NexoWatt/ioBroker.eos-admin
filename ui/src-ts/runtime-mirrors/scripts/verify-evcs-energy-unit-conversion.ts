/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: scripts/verify-evcs-energy-unit-conversion.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * scripts/verify-evcs-energy-unit-conversion.js
 *
 * Zusammenhang:
 * Der Spiegel hilft uns, die JS-Datei später schrittweise zu typisieren, zu testen und
 * kontrolliert auf TypeScript umzustellen. Produktive Originalquellen liegen unter
 * src-ts/runtime-executables/ bzw. den im generierten JS genannten TS-Pfaden.
 * Dort ändern, Laufzeit erzeugen und danach die Spiegel synchronisieren.
 * Build-/Prüfskripte ohne TS-Original werden weiterhin unter scripts/ gepflegt.
 *
 * Wichtig für die Migration:
 * - Diese Datei enthält vorübergehend @ts-nocheck.
 * - Der nächste Schritt ist pro Modul echte Typisierung statt pauschalem No-Check.
 * - Fachliche Kommentare markieren die Abschnitte, die später einzeln migriert werden.
 *
 * Original-Hash: 9743ce82a129b4c361f5ce0aec91ecff958f19c5bdb48db62c4ba06f76615f98
 */

/**
 * Code-Teil: Runtime-Spiegel der kompletten Datei
 *
 * Zweck:
 * Dieser Abschnitt enthält den ursprünglichen JavaScript-Code als TypeScript-Parallelkopie.
 * Einzelne Funktionen werden später pro Modul weiter typisiert; Dateien ohne eigene
 * Funktionsdeklarationen bleiben trotzdem über diesen Dateikommentar dokumentiert.
 */

/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
'use strict';

/**
 * Regression 0.8.153: EVCS-Energieeinheiten pro Ladepunkt.
 *
 * Verbindliche Regeln:
 * - Interner EVCS-Energiezaehler bleibt kWh.
 * - Wh-Eingaenge werden nur bei aktivem Ladepunkt-Haken durch 1000 geteilt.
 * - kWh-Eingaenge bleiben unveraendert.
 * - Initialwert, Live-Update, eigener EVCS-State, Sessionlogger und History
 *   muessen denselben normalisierten kWh-Wert verwenden.
 * - NexoWatt-Devices aliases.v1.r.energyTotal wird anhand common.unit=Wh
 *   automatisch mit aktivierter Umrechnung vorbelegt.
 */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeEvcsEnergyTotalKwh } = require('../ems/services/evcs-unit-conversion');
const { createHarness } = require('../test/unified/http-harness.cjs');
const { fixture: installer } = require('../../test/fixtures/eos-ocpp-installer-actions.cjs');

test('Wh, kWh, numeric strings and invalid input retain their conversion contract', () => {
  assert.equal(normalizeEvcsEnergyTotalKwh(12345, { inputIsWh: true }), 12.345);
  assert.equal(normalizeEvcsEnergyTotalKwh(12.345, { inputIsWh: false }), 12.345);
  assert.equal(normalizeEvcsEnergyTotalKwh('2500', { inputIsWh: true }), 2.5);
  assert.equal(normalizeEvcsEnergyTotalKwh('invalid', { inputIsWh: true }), 'invalid');
  for (const inputIsWh of [true, false]) {
    for (const value of [null, undefined, false, true, '', '   ', [], [0], {}, NaN, Infinity]) {
      assert.equal(normalizeEvcsEnergyTotalKwh(value, { inputIsWh }), null, `unavailable meter: ${String(value)}`);
    }
    assert.equal(normalizeEvcsEnergyTotalKwh(0, { inputIsWh }), 0);
    assert.equal(normalizeEvcsEnergyTotalKwh(' 0 ', { inputIsWh }), 0);
  }
});

test('installer can select Wh explicitly and device alias discovery respects existing meter choices', () => {
  const ui = installer([{}]);
  const source = fs.readFileSync(path.join(__dirname, '../www/ems-apps.js'), 'utf8');
  assert.ok(source.includes('Energie-DP liefert Wh → in kWh umrechnen'));
  assert.match(source, /_updateEvcsField\(i,\s*'energyTotalInputIsWh',\s*!!energyInputWh\.checked\)/);
  for (const selected of [true, false]) {
    ui.api._updateEvcsField(1, 'energyTotalInputIsWh', selected);
    assert.equal(ui.rows()[0].energyTotalInputIsWh, selected);
  }
  const key = 'r.energyTotal';
  const id = 'eos-admin.0.devices.ev.aliases.v1.r.energyTotal';
  for (const unit of ['Wh', 'kWh']) {
    const device = { aliases: { [key]: id }, aliasMeta: { [key]: { id, unit } } };
/**
 * Code-Teil: apply
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const apply = row => ui.api._applyNwDeviceToEvcsRow(row, device, { onlyEmpty: true });
    const added = apply({});
    assert.equal(added.energyTotalId, id);
    assert.equal(added.energyTotalInputIsWh, unit === 'Wh');
    const retained = apply({ energyTotalId: 'meter.0.custom', energyTotalInputIsWh: unit !== 'Wh' });
    assert.equal(retained.energyTotalId, 'meter.0.custom');
    assert.equal(retained.energyTotalInputIsWh, unit !== 'Wh');
  }
});

test('legacy OCPP discovery passes each register unit to the installer without overwriting assigned meters', async t => {
  const h = await createHarness();
  t.after(() => h.close());
  const objects = {};
  const meters = ['Wh', 'kWh'].map((unit, index) => {
    const id = `ocpp.0.TEST.${index + 1}.meterValues.Energy_Active_Import_Register`;
    objects[id] = { type: 'state', common: { type: 'number', read: true, role: 'value.energy', unit } };
    return { id, unit };
  });
  h.owner.getForeignObjectsAsync = async pattern => pattern === 'ocpp.*' ? objects : {};
  const token = await h.login('installer');
  const response = await h.request('/api/ocpp/discover?legacy=1', { token });
  assert.equal(response.status, 200);
  const ui = installer();
  for (const { id, unit } of meters) {
    const found = response.data.connectors.find(row => row.ids.energyTotalId === id);
    assert.ok(found, `discover ${id}`);
    assert.equal(found.energyTotalInputIsWh, unit === 'Wh');
/**
 * Code-Teil: apply
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const apply = row => ui.api._applyOcppConnectorToRow(row, found, { onlyEmpty: true });
    assert.equal(apply({}).energyTotalInputIsWh, unit === 'Wh');
    const retained = apply({ energyTotalId: 'meter.0.existing', energyTotalInputIsWh: unit !== 'Wh' });
    assert.equal(retained.energyTotalId, 'meter.0.existing');
    assert.equal(retained.energyTotalInputIsWh, unit !== 'Wh');
  }
});

test('initial reads and live events feed normalized mirrors, daily counters and session history', async t => {
  const h = await createHarness();
  const a = h.adapter;
  t.after(async () => { await new Promise(resolve => a.onUnload(resolve)); await h.close(); });
  const mirrors = new Map();
  const write = h.owner.setForeignStateAsync;
  // Record the actual write payload before the harness database assigns its own timestamp.
  h.owner.setForeignStateAsync = async (id, state, ack) => {
    if (/\.evcs\.\d+\.energyTotalKwh$/.test(id)) mirrors.set(id, state);
    return write(id, state, ack);
  };
  const start = new Date(2026, 5, 1, 12).getTime();
/**
 * Code-Teil: row
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
  const row = (index, inputIsWh) => ({ index, energyTotalInputIsWh: inputIsWh,
    energyTotalId: `meter.0.ev${index}.energy`, powerId: `meter.0.ev${index}.power` });
  a.evcsList = [row(1, true), row(2, false)];
  a.evcsCount = a.evcsList.length;
  for (const wb of a.evcsList) {
    h.states.set(wb.energyTotalId, { val: wb.energyTotalInputIsWh ? '12500' : 12.5, ack: true, q: 0, ts: start });
    h.states.set(wb.powerId, { val: 0, ack: true, q: 0, ts: start });
  }
  await a.ensureEvcsStates();
  await a.subscribeEvcsMappedStates();
  for (const wb of a.evcsList) {
    const key = `evcs.${wb.index}.energyTotalKwh`;
    const full = `${a.namespace}.${key}`;
    assert.equal(h.objects.get(full).common.unit, 'kWh');
/**
 * Code-Teil: check
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const check = (value, ts, q) => {
      assert.deepEqual(a.stateCache[key], { value, ts, q });
      assert.deepEqual(mirrors.get(full), { val: value, ts, q, ack: true });
    };
    check(12.5, start, 0);
    await a.onStateChange(wb.powerId, { val: 11000, ack: true, q: 0, ts: start + 1000 });
    assert.equal(a.stateCache[`evcs.${wb.index}.powerW`]?.value, 11000, 'power event must start a metered session');
    assert.equal(a._evcsActiveSessions[wb.index]?.energyStartKwh, 12.5);
    if (wb.index === 2) a.updateValue('evcs.2.rfidLast', 'a1b2c3d4', start + 2000);
    await a.onStateChange(wb.energyTotalId, { val: false, ack: true, q: 16, ts: start + 3000 });
    check(null, start + 3000, 16);
    assert.equal(a.stateCache[`evcs.${wb.index}._dayBaseKwh`].value, 12.5);
    await a.onStateChange(wb.energyTotalId, { val: 0, ack: true, q: 64, ts: start + 4000 });
    check(0, start + 4000, 64);
    assert.equal(a._evcsActiveSessions[wb.index].energyEndKwh, 12.5);
    assert.equal(a.stateCache[`evcs.${wb.index}._dayBaseKwh`].value, 12.5);
    await a.onStateChange(wb.energyTotalId, { val: 0, ack: false, q: 0, ts: start + 5000 });
    check(null, start + 5000, 0);
    assert.equal(a._evcsActiveSessions[wb.index].energyEndKwh, 12.5);
    assert.equal(a.stateCache[`evcs.${wb.index}._dayBaseKwh`].value, 12.5);
    await a.onStateChange(wb.energyTotalId, {
      val: wb.energyTotalInputIsWh ? 13750 : 13.75, ack: true, q: 0, ts: start + 60000,
    });
    check(13.75, start + 60000, 0);
    assert.equal(a.stateCache[`evcs.${wb.index}.energyDayKwh`].value, 1.25);
    await a.onStateChange(wb.powerId, { val: 0, ack: true, q: 0, ts: start + 61000 });
    assert.equal(a._evcsSessionsBuf.length, wb.index, 'completed session accepted for history');
  }
  const history = JSON.parse(h.states.get(`${a.namespace}.evcs.sessionsJson`).val);
  assert.deepEqual(history.map(s => [s.wallboxIndex, s.energyKwh, s.method, s.rfid, s.authorized]),
    [[1, 1.25, 'meter', '', false], [2, 1.25, 'meter', 'A1B2C3D4', false]]);
  const first = a.evcsList[0];
  await a.onStateChange(first.energyTotalId, { val: 0, ack: false, q: 0, ts: start + 62000 });
  await a.onStateChange(first.powerId, { val: 3600, ack: true, q: 0, ts: start + 63000 });
  assert.equal(a._evcsActiveSessions[1].energyStartKwh, null);
  await a.onStateChange(first.energyTotalId, { val: 900000, ack: true, q: 0, ts: start + 123000 });
  await a.onStateChange(first.powerId, { val: 0, ack: true, q: 0, ts: start + 183000 });
  const integrated = a._evcsSessionsBuf.at(-1);
  assert.equal(integrated.method, 'integrated');
  assert.equal(integrated.energyKwh, 0.09);
  await a.onStateChange(first.energyTotalId, { val: 0, ack: true, q: 0, ts: start + 184000 });
  assert.equal(a.stateCache['evcs.1._dayBaseKwh'].value, 0, 'confirmed numeric zero starts a new counter baseline');
  await a.onStateChange(first.energyTotalId, { val: null, ack: true, q: 64, ts: start + 185000 });
  await a.onStateChange(first.powerId, { val: 3600, ack: true, q: 0, ts: start + 186000 });
  await a.onStateChange(first.powerId, { val: 3600, ack: true, q: 0, ts: start + 246000 });
  const active = a._evcsActiveSessions[1];
  assert.equal(active.accWh, 60);
  for (const [offset, value, ack, q] of [[247000, null, true, 64], [248000, 0, false, 0], [249000, 0, true, 16]]) {
    await a.onStateChange(first.powerId, { val: value, ack, q, ts: start + offset });
    assert.equal(a._evcsActiveSessions[1], active, 'unconfirmed power must not terminate the session');
  }
  await a.onStateChange(first.powerId, { val: 3600, ack: true, q: 0, ts: start + 3900000 });
  assert.equal(active.accWh, 60, 'no simulated consumption between missing and recovered telemetry');
  await a.onStateChange(first.powerId, { val: 0, ack: true, q: 0, ts: start + 3960000 });
  const recovered = a._evcsSessionsBuf.at(-1);
  assert.deepEqual([recovered.method, recovered.energyKwh, recovered.startTs, recovered.endTs],
    ['integrated', 0.09, start + 186000, start + 3960000]);
  const persisted = structuredClone(a._evcsSessionsBuf);
  a._evcsSessionsBuf = [];
  await a.loadEvcsSessionsCache();
  assert.deepEqual(a._evcsSessionsBuf, persisted, 'startup rehydrates completed metered and integrated sessions');
});
