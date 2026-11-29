# src-ts/runtime-executables/ems/modules/storage-control.ts

Berechnet Speicher-Laden und -Entladen unter Berücksichtigung von Netzbedarf, SOC, Tarif, Schutzvorgaben und Speicherfarm.

**Daten und Wirkung:** Verarbeitet NVP-, Batterie- und SoC-Messwerte sowie zentrale PV-/Gesamtbudgets. Ein befristeter Nulleinspeise-Test darf ausschließlich über den gemeinsamen Koordinator zusätzliche Ladeleistung anfordern; Tarif-, SoC-, Reglerhoheit- und Hardwaregrenzen bleiben maßgeblich.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../../lib/flow-measurement` | [src-ts/runtime-executables/lib/flow-measurement.ts](../../../../../../src-ts/runtime-executables/lib/flow-measurement.ts) |
| `../services/dynamic-grid-ownership` | [src-ts/runtime-executables/ems/services/dynamic-grid-ownership.ts](../../../../../../src-ts/runtime-executables/ems/services/dynamic-grid-ownership.ts) |
| `../services/arbitrage-control` | [src-ts/runtime-executables/ems/services/arbitrage-control.ts](../../../../../../src-ts/runtime-executables/ems/services/arbitrage-control.ts) |
| `../services/actuator-shadow-arbiter` | [src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts) |
| `../services/measurement-freshness` | [src-ts/runtime-executables/ems/services/measurement-freshness.ts](../../../../../../src-ts/runtime-executables/ems/services/measurement-freshness.ts) |
| `../services/operating-strategy-runtime` | [src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts) |
| `../services/storage-override-bridge` | [src-ts/runtime-executables/ems/services/storage-override-bridge.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-override-bridge.ts) |
| `../services/storage-zero-write-policy` | [src-ts/runtime-executables/ems/services/storage-zero-write-policy.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-zero-write-policy.ts) |
| `../services/storage-async-feedback-anchor` | [src-ts/runtime-executables/ems/services/storage-async-feedback-anchor.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-async-feedback-anchor.ts) |
| `../services/zero-export-pv-coordinator` | [src-ts/runtime-executables/ems/services/zero-export-pv-coordinator.ts](../../../../../../src-ts/runtime-executables/ems/services/zero-export-pv-coordinator.ts) |
| `../services/storage-self-consumption-policy` | [src-ts/runtime-executables/ems/services/storage-self-consumption-policy.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-self-consumption-policy.ts) |
| `../services/feature-flags` | [src-ts/runtime-executables/ems/services/feature-flags.ts](../../../../../../src-ts/runtime-executables/ems/services/feature-flags.ts) |
| `../services/storage-datapoint-config` | [src-ts/runtime-executables/ems/services/storage-datapoint-config.ts](../../../../../../src-ts/runtime-executables/ems/services/storage-datapoint-config.ts) |
| `../services/fenecon-hybrid-control` | [src-ts/runtime-executables/ems/services/fenecon-hybrid-control.ts](../../../../../../src-ts/runtime-executables/ems/services/fenecon-hybrid-control.ts) |
| `../services/fenecon-nvp-shadow-runtime` | [src-ts/runtime-executables/ems/services/fenecon-nvp-shadow-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/fenecon-nvp-shadow-runtime.ts) |
| `../services/safety-envelope` | [src-ts/runtime-executables/ems/services/safety-envelope.ts](../../../../../../src-ts/runtime-executables/ems/services/safety-envelope.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)
- [src-ts/runtime-executables/ems/modules/dynamic-grid-connection.ts](../../../../../../src-ts/runtime-executables/ems/modules/dynamic-grid-connection.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`strictFiniteNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L104) | value, fallback | Number, Number.isFinite, value.trim |
| [`readStorageGridMeasurement`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L113) | dp, key, now, maxAgeMs | Number.isFinite, dp.getAgeMs, dp.getConnectionStatus, dp.getMeasurementAgeMs, dp.getNumberFresh, readVerifiedPower |
| [`resolveStorageZeroExportProbeRequest`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L132) | ctx | Math.floor, Math.max, Math.min, String, allowedSources.includes, strictFiniteNumber |
| [`isCentralStorageGridChargeSource`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L172) | src, signedTargetW | Number, String |
| [`resolveStrictStorageTariffPermission`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L194) | snapshot, { nowMs = Date.now(), snapshotMaxAgeMs = 15000, } | Date.now, Math.max, Math.round, Number, String, strictFiniteNumber |
| [`resolveStorageGridChargeGateSource`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L282) | { targetW = 0, source = '', policySourceBeforeVendor = '', } | String, isCentralStorageGridChargeSource |
| [`resolveStorageGridChargeFinalGate`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L295) | { targetW = 0, source = '', configured = false, allowed = false, blockReason = '', } | Number, String, isCentralStorageGridChargeSource |
| [`resolveStoragePvOnlyChargeSafetyGate`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L326) | { targetW = 0, gridChargeAllowed = false, signedNvpW = null, batteryPowerW = null, batteryPowerTrusted = false, targetImportW = 0, validatedPvFeedForwardChargeW = null, blockReason = '', } | Math.max, Math.min, Math.round, String, strictFiniteNumber |
| [`resolveStorageLicenseEdition`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L437) | adapter | String, adapter._nwCurrentLicenseEdition, raw.toLowerCase, storageFeatureFlags.normalizeEdition |
| [`deriveStorageRatedPowerW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L457) | cfg, farmRows, selectedTopology | Array.isArray, Math.round, Number, Number.isFinite, String, farmRows.reduce |
| [`resolveStorageLicensePowerProfile`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L473) | adapter, cfg, farmRows, selectedTopology | deriveStorageRatedPowerW, resolveStorageLicenseEdition, storageFeatureFlags.storagePerformanceProfile |
| [`applyStorageLicensePowerLimit`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L503) | targetW, profile | Math.abs, Math.max, Math.min, Number, Number.isFinite, String |
| [`resolveEvcsStorageProtectionSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L544) | policy, options | Array.isArray, Date.now, Math.max, Number, Number.isFinite, String, count, validNonNegative, watts |
| [`count`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L545) | value | Math.floor, Math.max, Number, Number.isFinite |
| [`watts`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L546) | value | Math.max, Number, Number.isFinite |
| [`validNonNegative`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L551) | value | Number, Number.isFinite, String |
| [`resolveEvcsProtectedStorageTarget`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L578) | input | Math.abs, Math.max, Math.min, Number, String, finite |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L579) | v | Number, Number.isFinite |
| [`resolveStorageAntiExportTarget`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L807) | input | Date.now, Math.max, Math.min, Math.round, Number, clamp01, finite |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L808) | value | Number, Number.isFinite |
| [`clamp01`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L809) | value | Math.max, Math.min, Number |
| [`RollingWindow.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1102) | maxSeconds | Math.max, Number |
| [`RollingWindow.setMaxSeconds`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1114) | maxSeconds | Date.now, Math.max, Number, this._purge |
| [`RollingWindow._purge`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1128) | nowMs | this.samples.shift |
| [`RollingWindow.push`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1142) | v, nowMs | Date.now, Number, Number.isFinite, this._purge, this.samples.push |
| [`RollingWindow.mean`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1156) | – | – |
| [`RollingWindow.count`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1163) | – | – |
| [`hystAbove`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1181) | prev, x, offBelow, onAbove | Number.isFinite |
| [`hystBelow`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1202) | prev, x, onBelow, offAbove | Number.isFinite |
| [`SpeicherRegelungModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1239) | adapter, dpRegistry | super |
| [`SpeicherRegelungModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1432) | – | this._ensureStates, this._upsertInputsFromConfig |
| [`SpeicherRegelungModule.deactivate`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1444) | – | Math.abs, Number, Number.isFinite, String, dynamicGridHasControl, outputKeys.some, this._applyTargetW, this._getStorageControlAuthority, this.adapter.getStateAsync |
| [`SpeicherRegelungModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1483) | – | Array.isArray, Date.now, JSON.parse, JSON.stringify, Math.abs, Math.max, Math.min, Math.round, Math.sign, Number, Number.isFinite, Object.create, String, applyStorageLicensePowerLimit (weitere in der Quelle) |
| [`measurementTsFor`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L1993) | key | Number, Number.isFinite, this.dp.getEntry, this.dp.getMeasurementTimestampMs |
| [`isCentralPvChargeSource`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2532) | src, signedTargetW | Number, String |
| [`isDeferredSungrowChargeCapReason`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2558) | capReason | String, text.includes |
| [`isDeferredSungrowDischargeCapReason`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2582) | capReason | String, text.includes |
| [`resolveStoragePvBudgetW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2598) | runtime, _allocationGate, fallbackW | Math.max, Number, Number.isFinite, grantFn, runtime.getPvGrant.bind, runtime.grant.bind |
| [`stripProtectedEvcsLoadW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2727) | w | Math.max, Number |
| [`isStorageBalanceSource`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2734) | src | String |
| [`getLastStorageBalanceTargetW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2738) | – | Number, Number.isFinite, isStorageBalanceSource |
| [`readCacheNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2754) | key, fallback | Number.isFinite, String, strictFiniteNumber, this.adapter._nwGetNumberFromCache |
| [`buildStorageFeedForward`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2782) | targetNvpW | Math.max, num, this._buildIndependentPvLoadFeedForward |
| [`getFeneconAcLoadTargetW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L2805) | – | Math.abs, Math.max, Number.isFinite, num, readCacheNumber, stripProtectedEvcsLoadW |
| [`guard`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6757) | – | Date.now, Math.abs, Math.max, Math.min, Math.sign, Number, dynamicGridHasControl, evaluateArbitrageRequest, evaluateFlexibleLoadRequest, evaluateSafetyCommandPermission, liveSafetyEnvelope, selectConfiguredArbitrageRequest, strictFiniteNumber |
| [`SpeicherRegelungModule._buildSelfNvpControlSignal`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6814) | rawOrFilteredW, nowMs, cfg, targetW, deadbandW | Date.now, Math.max, Math.min, Number, Number.isFinite, clamp, num |
| [`SpeicherRegelungModule._resolveFeneconDirectNvpFeedback`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6907) | ctx | Date.now, Math.max, Math.min, Number, Number.isFinite, feedback, finite, read, this.dp.getAgeMs, this.dp.getEntry, this.dp.getNumber |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6908) | value | Number, Number.isFinite |
| [`feedback`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6914) | key, valueW, source, sampleTs, ageMs, objectId | Math.max, Math.round, Number, String, finite |
| [`read`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L6943) | key, source | Number, Number.isFinite, feedback, this.dp.getAgeMs, this.dp.getEntry, this.dp.getMeasurementTimestampMs, this.dp.getNumber |
| [`SpeicherRegelungModule._resolveBatteryBalanceFeedback`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7022) | ctx | Date.now, Math.abs, Math.max, Math.round, Number, String, finite, resetCache |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7023) | v | Number, Number.isFinite |
| [`resetCache`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7041) | – | – |
| [`SpeicherRegelungModule._buildIndependentPvLoadFeedForward`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7227) | ctx | Date.now, Math.max, Math.min, Number, String, finite, getCacheAgeMs, getCacheString, getCacheValue, isMapped, pushPv, pvCandidates.sort, this.dp.getEntry, this.dp.getNumberFresh (weitere in der Quelle) |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7228) | v | strictFiniteNumber |
| [`getCacheRecord`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7238) | key | String |
| [`getCacheSample`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7245) | key | readFlowMeasurement |
| [`getCacheAgeMs`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7246) | key | getCacheSample |
| [`getCacheValue`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7250) | key, fallback | getCacheSample |
| [`getCacheString`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7251) | key | String, getCacheRecord |
| [`isMapped`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7256) | key | String, adapter._nwHasMappedDatapoint |
| [`pushPv`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7324) | value, source, ageMs, priority | Math.max, Number, finite, pvCandidates.push, strictFiniteNumber |
| [`SpeicherRegelungModule._buildActualAwareNvpBalance`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7446) | ctx | Math.abs, Math.max, Math.sign, Number, String, applyFeedForwardTarget, clamp, estimateAsyncStorageFeedback, finite, resolveNvpBandTarget |
| [`finite`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7447) | v | Number, Number.isFinite |
| [`applyFeedForwardTarget`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7666) | desiredW, modePrefix | Math.abs, Math.sign, Number, Number.isFinite, clamp |
| [`SpeicherRegelungModule._getCfg`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L7930) | – | String, buildStorageMeasurementFallbackFromGlobal, mergeStorageMeasurementFallback |
| [`SpeicherRegelungModule._getStorageControlAuthority`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8103) | – | Array.isArray, dynamicGridHasControl, rows.some, this._isStorageFarmEnabled, this.adapter._nwGetStorageControlAuthority, this.adapter._nwGetStorageFarmRuntimeInfo |
| [`SpeicherRegelungModule._isStorageFarmEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8176) | – | Array.isArray, rows.filter, this.adapter._nwGetStorageFarmRuntimeInfo |
| [`SpeicherRegelungModule._isStorageFarmDispatchEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8219) | – | this._getStorageControlAuthority |
| [`SpeicherRegelungModule._getStorageVendorProfile`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8223) | cfg | String |
| [`SpeicherRegelungModule._isFeneconProfileConfigured`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8236) | cfg | this._getStorageVendorProfile |
| [`SpeicherRegelungModule._isFeneconHybridControlConfigured`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8250) | cfg | String, this._isFeneconProfileConfigured |
| [`SpeicherRegelungModule._isSungrowHybridControlConfigured`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8258) | cfg | this._getStorageVendorProfile |
| [`SpeicherRegelungModule._isE3dcRscpControlConfigured`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8262) | cfg | this._getStorageVendorProfile |
| [`SpeicherRegelungModule._isFeneconGridControlConfigured`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8269) | cfg | this._isFeneconHybridControlConfigured |
| [`SpeicherRegelungModule._buildSungrowHybridContext`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8272) | { cfg = {}, staleMs = 15000, gridW = null, gridRawW = null, gridAgeMs = null, targetGridImportW = null, importThresholdW = null, protectedEvcsLoadW = 0, coupling = 'ac', dcPvPowerW = null, dcPvPowerAgeMs = null, } | Date.now, Math.max, Number, Number.isFinite, String, num, this._buildIndependentPvLoadFeedForward |
| [`SpeicherRegelungModule._setStorageNvpBalanceDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8359) | ctx | JSON.stringify, String, n, this._setIfChanged |
| [`n`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8361) | v, fallback | Math.round, Number, Number.isFinite |
| [`SpeicherRegelungModule._setSungrowHybridDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8437) | ctx | String, n, this._setIfChanged |
| [`n`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8439) | v, fallback | Math.round, Number, Number.isFinite |
| [`SpeicherRegelungModule._isE3dcGridChargeSource`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8468) | source | String |
| [`SpeicherRegelungModule._writeE3dcRscpTargetW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8486) | targetW, reason, source, cfg | Math.abs, Math.max, Math.round, Number, Number.isFinite, String, this._isE3dcGridChargeSource, this._setE3dcRscpDiag, this.dp.getEntry, writeBoolean, writeNumber |
| [`writeNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8504) | key, value | this._writeStorageCommandNumber, writes.push |
| [`writeBoolean`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8516) | key, value | this._writeStorageCommandBoolean, writes.push |
| [`SpeicherRegelungModule._setE3dcRscpDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8569) | ctx | String, n, this._setIfChanged |
| [`n`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8570) | v, def | Math.round, Number, Number.isFinite |
| [`SpeicherRegelungModule._buildFeneconHybridContext`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8585) | { cfg = {}, staleMs = 15000, gridW = null, gridRawW = null, dcPvPowerW = null, dcPvPowerAgeMs = null, resolvedMode = 'direct-ess', } | Date.now, Math.abs, Math.max, Number.isFinite, String, getEntry, readFresh, resolveFeneconHybridAuthority, strictFiniteNumber, this._getStorageVendorProfile |
| [`readFresh`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8597) | key | Number.isFinite, strictFiniteNumber, this.dp.getAgeMs, this.dp.getEntry, this.dp.getNumberFresh |
| [`getEntry`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8654) | key | this.dp.getEntry |
| [`SpeicherRegelungModule._updateFeneconNvpShadow`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8765) | ctx | updateFeneconNvpShadowRuntime |
| [`SpeicherRegelungModule._setFeneconHybridDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8771) | ctx | String, n, this._setIfChanged |
| [`n`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8781) | v, fallback | Math.round, strictFiniteNumber |
| [`SpeicherRegelungModule._setHoldNoWriteTargetDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8836) | targetW, reason, source, status | Date.now, Math.round, Number, Number.isFinite, String, this._setIfChanged, this.adapter?._sfInvalidatePowerTracking, this.dp.getEntry |
| [`SpeicherRegelungModule._setNoWriteTargetDiag`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8880) | targetW, reason, source, status | Date.now, Math.round, Number, Number.isFinite, String, this._setIfChanged, this.adapter?._sfInvalidatePowerTracking, this.dp.getEntry |
| [`SpeicherRegelungModule._getFeneconGridLastWriteMs`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8916) | – | Math.max, Number, Number.isFinite, candidates.push |
| [`SpeicherRegelungModule._getFeneconApiTimeoutMs`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8928) | cfg | Math.max, Math.min, Math.round, Number, Number.isFinite |
| [`SpeicherRegelungModule._getFeneconNativeHandoverWait`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8934) | cfg | Date.now, Math.max, this._getFeneconApiTimeoutMs, this._getFeneconGridLastWriteMs |
| [`SpeicherRegelungModule._getFeneconGridSetpointW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8946) | cfg | String, this.dp.getEntry |
| [`SpeicherRegelungModule._releaseDirectStorageTargetForFenecon`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8957) | reason | String, getEntry, this._ensureStorageAlternativeTargetsNeutral, this._setIfChanged |
| [`getEntry`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8958) | key | this.dp.getEntry |
| [`SpeicherRegelungModule._applyFeneconGridSetpointW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L8973) | targetW, reason, source, opts | Date.now, Math.round, Number, Number.isFinite, String, this._setIfChanged, this._verifyStorageCommandDatapoints, this._writeStorageCommandNumber, this.dp.getEntry |
| [`SpeicherRegelungModule._readTarifVis`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9045) | staleMs | Math.round, this.dp.getAgeMs, this.dp.getBoolean, this.dp.getNumberFresh |
| [`SpeicherRegelungModule._storageCommandExpectedRaw`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9065) | entry, physicalValue, type | Math.max, Math.min, Number, Number.isFinite |
| [`SpeicherRegelungModule._storageCommandBoolean`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9087) | raw | String |
| [`SpeicherRegelungModule._readStorageCommandRaw`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9096) | key, entry | Number, Number.isFinite, Object.prototype.hasOwnProperty.call, String, this.adapter.getForeignStateAsync, this.dp.getRaw |
| [`SpeicherRegelungModule._verifyStorageCommandDatapoints`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9140) | expectations, options | Array.from, Array.isArray, Date.now, Math.abs, Math.max, Math.min, Number, Number.isFinite, String, actual.trim, finalRows.filter, finalRows.push, supportedMismatches.every, supportedRows.every (weitere in der Quelle) |
| [`SpeicherRegelungModule._clearStorageCommandWriteCache`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9249) | entry | String, this.dp.lastWriteByObjectId.delete |
| [`SpeicherRegelungModule._writeStorageCommandNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9255) | key, value, options | Date.now, String, this._clearStorageCommandWriteCache, this._storageCommandRequests.set, this._verifyStorageCommandDatapoints, this.dp.getEntry, this.dp.writeNumber |
| [`SpeicherRegelungModule._writeStorageCommandBoolean`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9275) | key, value, options | Date.now, String, this._clearStorageCommandWriteCache, this._storageCommandRequests.set, this._verifyStorageCommandDatapoints, this.dp.getEntry, this.dp.writeBoolean |
| [`SpeicherRegelungModule._ensureStorageAlternativeTargetsNeutral`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9293) | entries, options | Array.from, Array.isArray, String, rows.push, rows.some, this._verifyStorageCommandDatapoints, this._writeStorageCommandNumber, unique.has, unique.set, unique.values |
| [`SpeicherRegelungModule._applyTargetW`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9353) | targetW, reason, source, options | Array.isArray, Date.now, JSON.stringify, Math.abs, Math.floor, Math.max, Math.min, Math.round, Number, Number.isFinite, String, activeOutputEntries.push, addActiveOutput, addCommandExpectation (weitere in der Quelle) |
| [`getEntry`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9497) | key | this.dp.getEntry |
| [`objectIdOf`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9541) | entry | String |
| [`sameObject`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9542) | a, b | objectIdOf |
| [`addActiveOutput`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9674) | key, entry, allowAlternativeAlias | activeOutputEntries.push, objectIdOf, selectedTargetObjectIds.add |
| [`addIgnoredAlternative`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9706) | key, entry, family | ignoredAlternativeTargetEntries.push, objectIdOf, selectedTargetObjectIds.has |
| [`addCommandExpectation`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9839) | key, entry, type, value, role | commandExpectations.push, objectIdOf |
| [`writeCommandNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9843) | key, value, options | String, addCommandExpectation, getEntry, this._writeStorageCommandNumber, writeResults.push |
| [`writeCommandBoolean`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9857) | key, value, options | String, addCommandExpectation, getEntry, this._writeStorageCommandBoolean, writeResults.push |
| [`classifyCommandReadbackFailure`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L9871) | rows | Array.isArray, mismatches.some |
| [`SpeicherRegelungModule._upsertInputsFromConfig`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10484) | – | String, this.dp.upsert |
| [`SpeicherRegelungModule._ensureStates`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10512) | – | ensureFeneconNvpShadowStates, mk, this.adapter.setObjectNotExistsAsync |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10530) | id, name, type, role, def | this.adapter.setObjectNotExistsAsync, this.adapter.setStateAsync |
| [`SpeicherRegelungModule._ensureRuntimeStateObject`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10876) | id, val | String, sid.startsWith, this.adapter.setObjectNotExistsAsync |
| [`SpeicherRegelungModule._setIfChanged`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10905) | id, val | this._ensureRuntimeStateObject, this.adapter.getStateAsync, this.adapter.setStateAsync |
| [`SpeicherRegelungModule._readOwnNumber`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10930) | id | Number, Number.isFinite, this.adapter.getStateAsync |
| [`SpeicherRegelungModule._readOwnNumberFresh`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10947) | id, maxAgeMs | Date.now, Number, Number.isFinite, this.adapter.getStateAsync |
| [`SpeicherRegelungModule._readOwnString`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10972) | id | String, this.adapter.getStateAsync |
| [`num`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L10990) | v, dflt | Number, Number.isFinite |
| [`resolveStoragePvSeason`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L11001) | dp, now, potentialKwh, capacityKwh | Math.floor, Math.max, Number, Number.isFinite, adjustment.toFixed, base.toFixed, capacity.toFixed, clamp, dp.getBoolean, dp.getNumber, pv.toFixed |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts#L11030) | n, min, max | Math.max, Math.min, Number.isFinite |
