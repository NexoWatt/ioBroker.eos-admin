# src-ts/runtime-executables/ems/modules/operating-strategies.ts

Verbindet gespeicherte Betriebsstrategien mit den zur Laufzeit wirksamen Anforderungen.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../../lib/tariff-price` | [src-ts/runtime-executables/lib/tariff-price.ts](../../../../../../src-ts/runtime-executables/lib/tariff-price.ts) |
| `../services/operating-strategy-runtime` | [src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`readStrategyNumber`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L52) | registry, key, unit, raw | Number.isFinite, normalizeTariffPrice, nullableNumber, registry.getEntry, registry.getNumber, tariffPriceUnit, text |
| [`record`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L66) | value | Array.isArray |
| [`list`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L70) | value | Array.isArray |
| [`text`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L74) | value, fallback | String |
| [`num`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L79) | value, fallback | Number, Number.isFinite |
| [`nullableNumber`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L84) | value | Number, Number.isFinite, value.trim |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L90) | value, minValue, maxValue | Math.max, Math.min, Number, Number.isFinite |
| [`safeId`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L96) | value | text |
| [`safeWallboxKey`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L100) | value | text |
| [`toBool`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L104) | value, fallback | text |
| [`timeMinutes`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L114) | value, fallback | Number, text |
| [`isInTimeWindow`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L120) | current, start, end | – |
| [`weekdayKey`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L125) | dayIndex | – |
| [`compare`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L129) | actual, operator, expected | Number, Number.isFinite, String |
| [`minutesUntilDeadline`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L142) | now, dueTime, dueDay | Math.max, Math.round, Number, due.getDate, due.getTime, due.setDate, due.setHours, due.setSeconds, now.getTime, text |
| [`minutesUntilTime`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L153) | now, targetTime | now.getHours, now.getMinutes, timeMinutes |
| [`appActive`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L161) | config, appId, enableFlag | record |
| [`countMappedValues`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L168) | values | list |
| [`mappedValuesFromKeys`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L172) | source, keys | list, record |
| [`OperatingStrategiesModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L196) | adapter, dpRegistry | super |
| [`OperatingStrategiesModule._cfg`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L205) | – | record |
| [`OperatingStrategiesModule._setStateIfChanged`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L209) | id, value | Date.now, Number.isFinite, this._stateCache.delete, this._stateCache.get, this._stateCache.keys, this._stateCache.set, this.adapter.setStateAsync, this.adapter.updateValue |
| [`OperatingStrategiesModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L217) | – | Array.isArray, Date.now, JSON.parse, Math.max, Object.entries, String, mk, num, this._thermalLatches.clear, this._thermalLatches.set, this.adapter.getStateAsync, this.adapter.setObjectNotExistsAsync |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L228) | id, name, type, role, unit | this.adapter.setObjectNotExistsAsync |
| [`OperatingStrategiesModule.deactivate`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L276) | – | Date.now, this._setStateIfChanged |
| [`OperatingStrategiesModule._deriveResources`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L295) | config | Math.max, appActive, clamp, countMappedValues, flowSlots.forEach, list, num, record, resources.filter, resources.push, rows.forEach, text |
| [`OperatingStrategiesModule._linkMap`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L564) | cfg | list |
| [`OperatingStrategiesModule._ensureMappedKey`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L573) | sourceId, field, objectId, dataType, unit | safeId, text, this._registeredMappings.get, this._registeredMappings.set, this.dp.upsert |
| [`OperatingStrategiesModule._readMappings`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L591) | sourceId, mappings, staleTimeoutSec | Date.now, Math.max, Number.isFinite, String, clamp, readStrategyNumber, record, text, this._ensureMappedKey, this.dp.getRaw, this.dp.getVerifiedMeasurementTimestampMs, toBool |
| [`OperatingStrategiesModule._readOwnState`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L618) | id, maxAgeMs | Date.now, Number.isFinite, this.adapter.getStateAsync |
| [`OperatingStrategiesModule._updateActivity`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L632) | sourceId, active, now | Math.max, this._activity.get, this._activity.set |
| [`OperatingStrategiesModule._resourceState`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L645) | resource, link, now | Math.abs, Math.max, Math.min, Number, Number.isFinite, Object.entries, id.trim, nullableNumber, num, readNative, readOwn, record, text, this._readMappings (weitere in der Quelle) |
| [`readOwn`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L678) | id | this._readOwnState |
| [`readNative`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L681) | key | Number.isFinite, nullableNumber, this.dp.getNumber, this.dp?.getVerifiedMeasurementTimestampMs |
| [`OperatingStrategiesModule._systemState`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L774) | cfg | now.getDay, nullableNumber, record, this._readMappings, toBool |
| [`OperatingStrategiesModule._schedule`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L811) | rule, now | Math.max, Math.min, dayEnabled, isInTimeWindow, now.getDay, now.getHours, now.getMinutes, num, record, text, timeMinutes |
| [`dayEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L815) | dayIndex | list, weekdayKey |
| [`OperatingStrategiesModule._profileMatches`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L833) | rule, activeProfileId | Boolean, scope.replace, text |
| [`OperatingStrategiesModule._metricValue`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L839) | condition, system, states | text |
| [`OperatingStrategiesModule._nextLocalTimeMs`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L851) | now, value, fallback | Math.floor, now.getTime, target.getDate, target.getTime, target.setDate, target.setHours, target.setSeconds, timeMinutes |
| [`OperatingStrategiesModule._setThermalLatch`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L860) | key, value | this._thermalLatches.set |
| [`OperatingStrategiesModule._clearThermalLatch`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L866) | key | this._thermalLatches.delete, this._thermalLatches.has |
| [`OperatingStrategiesModule._thermalSafetyRelease`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L872) | base, key, now, minRunDurationMin, headline, reasons | Math.max, now.getTime, num, record, this._setThermalLatch, this._thermalLatches.get |
| [`OperatingStrategiesModule._baseDecision`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L889) | rule, resource | clamp, record, text |
| [`OperatingStrategiesModule._evaluateRule`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L911) | rule, activeProfileId, resourcesById, states, system, now | Math.max, Math.min, Math.round, Number, Number.isFinite, clamp, currentSoc.toFixed, list, maxTemperatureC.toFixed, minutesUntilDeadline, missingEnergy.toFixed, needKWh.toFixed, now.getTime, nullableNumber (weitere in der Quelle) |
| [`thermalRelease`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L924) | headline, reasons | this._thermalSafetyRelease |
| [`OperatingStrategiesModule._evaluateNightReserve`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L1098) | cfg, activeProfileId, resourcesById, states, now | Math.max, Math.min, Math.round, Number, Number.isFinite, Object.values, clamp, isInTimeWindow, list, minutesUntilTime, now.getHours, now.getMinutes, nullableNumber, record (weitere in der Quelle) |
| [`OperatingStrategiesModule._selectDecisions`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L1175) | decisions | candidates.forEach |
| [`OperatingStrategiesModule._globalControlState`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L1199) | cfg, config | isOperatingStrategiesLiveConfig, operatingStrategiesAppActive, record, text |
| [`OperatingStrategiesModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts#L1214) | – | Date.now, JSON.stringify, Math.max, Math.min, Math.round, Object.keys, decisions.filter, decisions.forEach, decisions.push, decisions.slice, list, num, profiles.find, record (weitere in der Quelle) |
