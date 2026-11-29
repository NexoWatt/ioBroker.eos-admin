# src-ts/runtime-executables/ems/services/energy-origin-accounting.ts

Ordnet Energieflüsse ihrer Herkunft zu und berechnet die daraus abgeleiteten Bilanzanteile.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:crypto` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `../../lib/installer-lifecycle` | [src-ts/runtime-executables/lib/installer-lifecycle.ts](../../../../../../src-ts/runtime-executables/lib/installer-lifecycle.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/energy-ledger.ts](../../../../../../src-ts/runtime-executables/ems/modules/energy-ledger.ts)
- [src-ts/runtime-executables/ems/services/energy-origin-ledger-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-ledger-runtime.ts)
- [src-ts/runtime-executables/main.ts](../../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`finiteNumber`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L51) | value, fallback | Number, Number.isFinite |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L56) | value, min, max | Math.max, Math.min, finiteNumber |
| [`round`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L61) | value, digits | Math.max, Math.min, Math.round, finiteNumber |
| [`safeId`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L67) | input, fallback | String |
| [`normalizeEdition`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L75) | raw | String |
| [`stableClone`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L82) | value | Array.isArray, Object.keys, stableClone, value.map |
| [`canonicalJson`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L90) | value | JSON.stringify, stableClone |
| [`sha256Hex`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L94) | value | String, crypto.createHash |
| [`hashObject`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L98) | value | canonicalJson, sha256Hex |
| [`intervalBounds`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L102) | ts, intervalMinutes | Date.now, Math.floor, Math.max, Math.min, Math.round, finiteNumber |
| [`normalizeUnit`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L109) | raw | String |
| [`toKwh`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L116) | value, unit, factor | Number.isFinite, finiteNumber, normalizeUnit |
| [`sessionEnergySources`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L125) | totalKwh, row | Math.max, Math.round, numericMeasurement, round |
| [`normalizeMeter`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L150) | row, fallbackRole, index | String, finiteNumber, normalizeUnit, safeId |
| [`defaultRoleMeters`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L175) | origin | roleMap.map |
| [`normalizeChargePoint`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L196) | row, index | Math.max, Math.round, String, finiteNumber, normalizeUnit, safeId |
| [`normalizeOriginConfig`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L221) | rawConfig, editionRaw | Array.from, Array.isArray, Math.max, Math.min, Math.round, String, clamp, defaultRoleMeters, finiteNumber, hashObject, meterByKey.set, meterByKey.values, normalizeEdition, normalizeMeter (weitere in der Quelle) |
| [`emptyStorageInventory`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L311) | config | Math.max, clamp, finiteNumber, round |
| [`normalizeInventory`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L326) | raw, config | Math.max, emptyStorageInventory, finiteNumber, round |
| [`meterSampleFromState`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L342) | meter, state, now | Date.now, Number.isFinite, numericMeasurement, toKwh |
| [`interpolateCumulativeSample`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L358) | previous, current, boundaryTs, maxAgeMs | usable |
| [`usable`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L360) | s | Math.abs, Number.isFinite |
| [`deltaFromSamples`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L373) | start, end | Math.max, Number.isFinite, round |
| [`splitProportional`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L383) | total, weights | Array.isArray, Math.max, finiteNumber, rows.forEach, rows.reduce |
| [`withdrawStorage`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L401) | inventoryRaw, dischargeKwh, efficiencyPct | Math.max, Math.min, Object.values, clamp, finiteNumber, normalizeInventory, round, splitProportional |
| [`addStorageCharge`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L435) | inventoryRaw, chargeSources, chargeKwh, efficiencyPct | Date.now, Math.max, Object.values, clamp, finiteNumber, normalizeInventory, round |
| [`roleDeltaMap`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L461) | meters, startSamples, endSamples | deltaFromSamples, meterResults.push, round |
| [`sumValid`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L491) | rows | Array.isArray, round |
| [`sourcePoolForDirectLoads`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L495) | { pvKwh, otherRenewableKwh, gridKwh, storageSources, directDemandKwh, storageChargeKwh, gridExportKwh, allocationMethod } | Math.max, Math.min, Object.entries, Object.fromEntries, Object.values, finiteNumber, round |
| [`allocateSourcesToLoads`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L578) | sourcePool, loads, allocationMethod | Array.isArray, Math.max, Object.entries, assignByWeights, finiteNumber, loads.filter, renewableKeys.has, round, rows.filter |
| [`assignByWeights`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L586) | source, amount, selectedRows | Math.max, Math.min, active.map, eligible.filter, eligible.some, finiteNumber, round, selectedRows.filter, splitProportional |
| [`evaluateEvidence`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L640) | config, meterResults, evcsBreakdown, quality | chargePoints.filter, clamp, finiteNumber, publicCps.every, round |
| [`buildQuality`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L723) | config, meterResults, balance | Math.abs, Math.max, finiteNumber, requiredRoles.filter, round |
| [`calculateOriginInterval`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L744) | { config: rawConfig, startSamples, endSamples, storageInventory, previousHash = '', startTs, endTs, edition } | Date.now, Math.max, Math.round, Object.entries, String, addStorageCharge, allocateSourcesToLoads, buildQuality, canonicalJson, chargePointBreakdown.push, evaluateEvidence, evcsRows.map, evcsRows.reduce, finiteNumber (weitere in der Quelle) |
| [`aggregateIntervals`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L880) | intervals | Array.isArray, Math.max, String, round, rows.filter, sum |
| [`sum`](../../../../../../src-ts/runtime-executables/ems/services/energy-origin-accounting.ts#L882) | selector | round, rows.reduce |
