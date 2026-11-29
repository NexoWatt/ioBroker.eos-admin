# src-ts/runtime-executables/ems/modules/core-limits.ts

Stellt das zentrale Leistungsbudget und gemeinsame Netzgrenzen bereit, damit Verbraucher dieselbe Messbasis und Reservierungen verwenden.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `../../lib/tariff-price` | [src-ts/runtime-executables/lib/tariff-price.ts](../../../../../../src-ts/runtime-executables/lib/tariff-price.ts) |
| `../../lib/flow-measurement` | [src-ts/runtime-executables/lib/flow-measurement.ts](../../../../../../src-ts/runtime-executables/lib/flow-measurement.ts) |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../services/zero-export-pv-coordinator` | [src-ts/runtime-executables/ems/services/zero-export-pv-coordinator.ts](../../../../../../src-ts/runtime-executables/ems/services/zero-export-pv-coordinator.ts) |
| `../services/pv-surplus-allocation` | [src-ts/runtime-executables/ems/services/pv-surplus-allocation.ts](../../../../../../src-ts/runtime-executables/ems/services/pv-surplus-allocation.ts) |
| `../services/measurement-freshness` | [src-ts/runtime-executables/ems/services/measurement-freshness.ts](../../../../../../src-ts/runtime-executables/ems/services/measurement-freshness.ts) |
| `../services/storage-self-consumption-policy` | [src-ts/runtime-executables/ems/services/storage-self-consumption-policy.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-self-consumption-policy.ts) |
| `../services/safety-envelope` | [src-ts/runtime-executables/ems/services/safety-envelope.ts](../../../../../../src-ts/runtime-executables/ems/services/safety-envelope.ts) |
| `../../lib/ts-mirrors/ems/para14a/para14a-constraint` | [src-ts/ems/para14a/para14a-constraint.ts](../../../../../../src-ts/ems/para14a/para14a-constraint.ts) |
| `../../lib/ts-mirrors/ems/core-limits/core-budget` | [src-ts/ems/core-limits/core-budget.ts](../../../../../../src-ts/ems/core-limits/core-budget.ts) |
| `../../lib/ts-mirrors/ems/core-limits/core-runtime` | [src-ts/ems/core-limits/core-runtime.ts](../../../../../../src-ts/ems/core-limits/core-runtime.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`resolvePara14aAppCap`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L83) | – | – |
| [`requireCoreBudgetTsMirror`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L106) | – | require |
| [`requireCoreRuntimeTsMirror`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L120) | – | require |
| [`compareShadowWatt`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L139) | field, jsValue, tsValue, toleranceW | Math.abs, Math.round, Number, Number.isFinite |
| [`num`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L152) | v, fallback | Number, Number.isFinite |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L162) | v, minV, maxV, fallback | Math.max, Math.min, Number, Number.isFinite |
| [`roundW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L176) | v, fallback | Math.round, Number, Number.isFinite |
| [`isFiniteNumber`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L186) | v | Number.isFinite |
| [`legacyComputePvBudgetFlowRawW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L203) | { gridW = 0, flexUsedW = 0, storageChargeW = 0, storageDischargeW = 0 } | Math.max, Number, Number.isFinite |
| [`legacyComputeCentralBudgetGrant`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L223) | runtime, request | Math.max, Math.min, Number, Number.isFinite, String, resolvePara14aAppCap, roundW |
| [`legacyResolvePvBudgetPhysicalCapW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L317) | { storageFlowUsable = true, measuredPvW = 0, measuredPvFresh = false, flowRawW = 0, gridExportW = 0, gridImportW = 0, activePvSinkW = 0, lastTrustedW = 0, lastTrustedAgeMs = null, holdMs = 30000, exportEvidenceThresholdW = 250, importToleranceW = 250, } | Math.max, Math.min, Number, Number.isFinite |
| [`computePvBudgetFlowRawW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L408) | input | Math.abs, Number, Number.isFinite, compute, legacyComputePvBudgetFlowRawW, requireCoreRuntimeTsMirror |
| [`computeCentralBudgetGrant`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L430) | runtime, request | Math.abs, Number, Number.isFinite, String, compute, legacyComputeCentralBudgetGrant, requireCoreRuntimeTsMirror |
| [`resolvePvBudgetPhysicalCapW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L464) | input | Math.abs, Number, Number.isFinite, String, compute, legacyResolvePvBudgetPhysicalCapW, requireCoreRuntimeTsMirror |
| [`isPeakShavingRuntimeEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L490) | config | – |
| [`readStateNumber`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L503) | adapter, id, fallback | Number, Number.isFinite, adapter.getStateAsync |
| [`readStateBool`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L518) | adapter, id, fallback | adapter.getStateAsync, st.val.trim |
| [`readStateString`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L541) | adapter, id, fallback | String, adapter.getStateAsync |
| [`makeBudgetRuntime`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L557) | adapter, snapshot | Date.now, Math.abs, Math.max, Number, Number.isFinite, String, createPhase3, createState, requireCoreRuntimeTsMirror |
| [`grant`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L654) | req | computeCentralBudgetGrant |
| [`getPvGrant`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L665) | req | computeCentralBudgetGrant |
| [`getTotalGrant`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L674) | req | computeCentralBudgetGrant |
| [`reserve`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L690) | req | Array.from, Array.isArray, Date.now, JSON.stringify, Math.max, Math.round, Number, Number.isFinite, String, adapter.setStateAsync, adapter.updateValue, compareShadowWatt, computeV2, computeV3 (weitere in der Quelle) |
| [`reserveSequence`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L938) | requests | Array.from, Array.isArray, Date.now, Math.max, Math.round, Number, Number.isFinite, list.map, requireCoreRuntimeTsMirror, runV2, runV3 |
| [`peek`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1008) | – | Math.max, Math.round, Number, Number.isFinite, roundW, this.order.slice |
| [`CoreLimitsModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1059) | adapter, dpRegistry | super |
| [`CoreLimitsModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1079) | – | mk, this.adapter.setObjectNotExistsAsync |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1128) | id, name, type, role, unit, write | this.adapter.setObjectNotExistsAsync |
| [`CoreLimitsModule._readDpNumberFresh`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1344) | keys, maxAgeMs, fallback | Array.isArray, Number.isFinite, String, this.dp.getNumberFresh |
| [`CoreLimitsModule._readCacheNumber`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1368) | keys, fallback | Array.isArray, Number, Number.isFinite, Object.prototype.hasOwnProperty.call, String |
| [`CoreLimitsModule._readCacheNumberFresh`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1391) | keys, maxAgeMs, fallback | Array.isArray, Date.now, Number, readFlowMeasurement |
| [`CoreLimitsModule._currentEvMeterPowers`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1406) | now, maxAgeMs | Math.max, Number.isFinite, meters.pvBaseByKey.get, seen.get, seen.has, seen.set, this.dp.getEntry, this.dp.getNumber, this.dp.getVerifiedMeasurementTimestampMs |
| [`CoreLimitsModule._resolveDirectPvPower`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1445) | maxAgeMs | Date.now, Math.max, Number, candidates.find, candidates.sort, push, readVerifiedPower, this._readCacheNumberFresh |
| [`push`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1447) | key, value, sourceType | Math.max, Number, Number.isFinite, String, candidates.push |
| [`score`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1486) | row | – |
| [`CoreLimitsModule._readCacheNumberMax`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1512) | keys, fallback | Array.isArray, Math.max, Number, Number.isFinite, Object.prototype.hasOwnProperty.call, String |
| [`CoreLimitsModule._readRuntimeOrStateNumber`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1540) | keys, fallback | Number, Number.isFinite, String |
| [`CoreLimitsModule._forecastPowerAt`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1565) | curve, ts | Array.isArray, Math.max, Number, Number.isFinite |
| [`CoreLimitsModule._forecastIntegrateKwh`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1599) | curve, fromMs, toMs | Array.isArray, Math.max, Math.min, Number, Number.isFinite |
| [`CoreLimitsModule._forecastPeakW`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1634) | curve, fromMs, toMs | Array.isArray, Math.max, Number, Number.isFinite |
| [`CoreLimitsModule._forecastConfidencePct`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1665) | valid, ageMs, points | Number, Number.isFinite |
| [`CoreLimitsModule._makeForecastGate`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1690) | now | Array.isArray, Math.max, Number, Number.isFinite, kwh1.toFixed, kwh12.toFixed, kwh24.toFixed, kwh3.toFixed, kwh6.toFixed, roundW, this._forecastConfidencePct, this._forecastIntegrateKwh, this._forecastPeakW, this._forecastPowerAt |
| [`CoreLimitsModule._publishCoreRuntimeBudgetPlan`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1750) | now, budgetSnapshot, budgetRuntime, coreTsShadow, coreRestGatesTsShadow | Math.abs, Math.max, Number, Number.isFinite, Object.entries, String, buildV2, buildV3, markFallback, requireCoreRuntimeTsMirror, roundW, this.adapter.setStateAsync, this.adapter.updateValue |
| [`markFallback`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1751) | reason | String |
| [`CoreLimitsModule._makeBudgetSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L1863) | now, coreSnapshot | Math.abs, Math.max, Math.min, Math.round, Number, Number.isFinite, String, bindings.join, bindings.push, buildPvSurplusAllocation, clamp, computePvBudgetFlowRawW, highLevelBindingParts.join, highLevelBindingParts.push (weitere in der Quelle) |
| [`readCacheValue`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2049) | key, fallback | Object.prototype.hasOwnProperty.call, String |
| [`CoreLimitsModule._applyCoreRuntimeTsSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2377) | legacySnapshot, typedInput | Array.isArray, Date.now, String, build, compare, fallback, mismatches.slice, prepare, requireCoreRuntimeTsMirror |
| [`fallback`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2378) | reason, extra | Array.isArray, Date.now |
| [`CoreLimitsModule._runCoreBudgetTsShadowComparison`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2472) | budgetSnapshot | Date.now, Math.max, Number, Number.isFinite, String, build, compareShadowWatt, mismatches.filter, requireCoreBudgetTsMirror, roundW, this._coreTsShadowWarnedSignatures.add, this._coreTsShadowWarnedSignatures.has, this.adapter.log.warn, warningMismatches.map |
| [`CoreLimitsModule._runCoreRestGatesTsShadowComparison`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2601) | budgetSnapshot, coreSnapshot | Date.now, String, build, mismatches.slice, requireCoreBudgetTsMirror |
| [`compareValue`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2608) | mismatches, field, jsValue, tsValue, tolerance | Math.abs, Math.round, Number, String, mismatches.push, numLike |
| [`numLike`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2609) | v | Number, Number.isFinite |
| [`CoreLimitsModule._applyCoreRestGatesTsProductiveSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2679) | jsBudgetSnapshot, coreSnapshot, restShadow | Date.now, fallback |
| [`fallback`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2683) | reason, extra | – |
| [`CoreLimitsModule._applyCoreBudgetTsProductiveSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2768) | jsSnapshot, coreTsShadow | Date.now, String, fallbackStatus, roundW |
| [`fallbackStatus`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2770) | reason, extra | Date.now |
| [`CoreLimitsModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2853) | – | Date.now, JSON.stringify, Math.max, Math.min, Math.round, Number, Number.isFinite, Object.entries, Object.keys, String, cands.push, clamp, collectZeroExportSample, controlledComponents.push (weitere in der Quelle) |
| [`minComponent`](../../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts#L2986) | components | Math.max, Math.min, components.filter, finite.filter, finite.map |
