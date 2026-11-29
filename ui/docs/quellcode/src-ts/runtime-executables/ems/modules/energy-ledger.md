# src-ts/runtime-executables/ems/modules/energy-ledger.ts

Verknüpft die Energiebilanz-/Ledger-Funktion mit dem Laufzeitkontext und den dafür veröffentlichten Werten.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../services/energy-origin-accounting` | [src-ts/runtime-executables/ems/services/energy-origin-accounting.ts](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts) |
| `../../lib/installer-lifecycle` | [src-ts/runtime-executables/lib/installer-lifecycle.ts](../../../../../../src-ts/runtime-executables/lib/installer-lifecycle.ts) |
| `../services/energy-origin-ledger-runtime` | [src-ts/runtime-executables/ems/services/energy-origin-ledger-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-ledger-runtime.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`safeId`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L59) | input, fallback | String |
| [`normalizeLp`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L67) | input | Math.max, Math.round, Number, String, s.match, safeId |
| [`num`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L73) | value, fallback | Number, Number.isFinite |
| [`round`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L78) | value, digits | Math.max, Math.min, Math.pow, Math.round, Number, Number.isFinite |
| [`localDayKey`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L85) | ms | Date.now, Number, String, d.getDate, d.getFullYear, d.getMonth |
| [`localMonthKey`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L90) | ms | Date.now, Number, String, d.getFullYear, d.getMonth |
| [`localYearKey`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L95) | ms | Date.now, Number, String, d.getFullYear |
| [`emptyPeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L100) | – | – |
| [`uniquePush`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L114) | list, value | String, list.includes, list.push |
| [`addToPeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L121) | acc, entry | num, round, uniquePush |
| [`buildKwhSourceMix`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L134) | totalKwh, solarKwh, gridKwh, valueEur | Math.max, Math.min, part, round, rows.filter, rows.push |
| [`part`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L140) | source, label, kwh, local | Math.max, Math.min, Math.round, Number, round |
| [`addEntrySourceFields`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L165) | entry | buildKwhSourceMix |
| [`filterEntriesByPeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L176) | entries, period, keys | Array.isArray, String, list.filter, list.slice |
| [`sourceSummaryFromEntries`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L186) | entries | Array.isArray, Number, Object.create, Object.values, String, addEntrySourceFields, safeId |
| [`roundRow`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L205) | row | Object.prototype.hasOwnProperty.call, round |
| [`csvFoundationForPeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L218) | period, entries, summary | Date.now, String, encodeURIComponent, filterEntriesByPeriod, filtered.map |
| [`buildWalletBridge`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L233) | summary, sourceSummary | Date.now |
| [`buildOperatorView`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L248) | summary, entries, sourceSummary | Array.isArray, Date.now |
| [`normalizeSessionEntry`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L268) | station, lpRaw, row | Date.now, Math.max, Math.round, String, buildKwhSourceMix, localDayKey, localMonthKey, localYearKey, normalizeLp, num, numericMeasurement, round, safeId, sessionEnergySources |
| [`sanitizeStations`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L316) | cfg | Array.isArray, rows.map |
| [`EnergyLedgerModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L331) | adapter, dpRegistry | emptyPeriod, localDayKey, localMonthKey, localYearKey, super |
| [`EnergyLedgerModule._cfg`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L346) | – | – |
| [`EnergyLedgerModule._recentLimit`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L352) | – | Math.max, Math.min, Math.round, Number, Number.isFinite, this._cfg |
| [`EnergyLedgerModule._processedLimit`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L357) | – | Math.max, Math.min, Math.round, Number, Number.isFinite, this._cfg |
| [`EnergyLedgerModule._isEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L362) | – | this._cfg |
| [`EnergyLedgerModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L372) | – | this._ensureStates, this._originLedger.init, this._primeFromStates, this._publish |
| [`EnergyLedgerModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L379) | – | this._ensurePeriodRollovers, this._isEnabled, this._originLedger.tick, this._publish, this._scanChargeKioskSessions |
| [`EnergyLedgerModule._ensureStates`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L390) | – | channel, mk, this._ensurePeriodStates |
| [`channel`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L393) | id, name | a.setObjectNotExistsAsync |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L394) | id, name, type, role, unit, def | a.setObjectNotExistsAsync |
| [`EnergyLedgerModule._ensurePeriodStates`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L450) | prefix, label, mk | mk |
| [`EnergyLedgerModule._primeFromStates`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L466) | – | Array.isArray, this._readJsonState, this._readPeriod |
| [`EnergyLedgerModule._readJsonState`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L477) | id, fallback | JSON.parse, this.adapter.getStateAsync |
| [`EnergyLedgerModule._readNumberState`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L488) | id, fallback | Number, Number.isFinite, this.adapter.getStateAsync |
| [`EnergyLedgerModule._readStringState`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L498) | id, fallback | String, this.adapter.getStateAsync |
| [`EnergyLedgerModule._readPeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L507) | prefix, expectedKey | Array.isArray, Math.max, Math.round, emptyPeriod, this._readJsonState, this._readNumberState, this._readStringState |
| [`EnergyLedgerModule._ensurePeriodRollovers`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L525) | – | Date.now, emptyPeriod, localDayKey, localMonthKey, localYearKey |
| [`EnergyLedgerModule._scanChargeKioskSessions`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L535) | – | Object.entries, added.push, normalizeSessionEntry, safeId, sanitizeStations, this._acceptEntry, this._processed.has, this._readJsonState |
| [`EnergyLedgerModule._acceptEntry`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L563) | entry | Array.from, Math.max, addEntrySourceFields, addToPeriod, processed.slice, this._processed.add, this._processedLimit, this._recentEntries.slice, this._recentEntries.unshift, this._recentLimit |
| [`EnergyLedgerModule._periodSummary`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L578) | acc, key | Array.isArray, Math.max, Math.round, num, round |
| [`EnergyLedgerModule._publish`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L598) | status, scan | Array.from, Array.isArray, Date.now, JSON.stringify, Number, String, a.setStateAsync, buildOperatorView, buildWalletBridge, csvFoundationForPeriod, entries.slice, sourceSummaryFromEntries, this._isEnabled, this._periodSummary (weitere in der Quelle) |
| [`EnergyLedgerModule._writePeriod`](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts#L676) | prefix, data | JSON.stringify, a.setStateAsync |
