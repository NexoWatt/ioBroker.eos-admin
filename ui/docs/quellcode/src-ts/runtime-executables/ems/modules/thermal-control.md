# src-ts/runtime-executables/ems/modules/thermal-control.ts

Koordiniert freigegebene thermische Verbraucher anhand von Temperatur, Betriebsbedingungen und verfügbarem Leistungsbudget.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../services/operating-strategy-runtime` | [src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts) |
| `../consumers` | [src-ts/runtime-executables/ems/consumers/index.ts](../../../../../../src-ts/runtime-executables/ems/consumers/index.ts) |
| `../consumers/ovum-mira` | [src-ts/runtime-executables/ems/consumers/ovum-mira.ts](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts) |
| `../services/actuator-shadow-arbiter` | [src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts) |
| `../services/actuator-command-contract` | [src-ts/runtime-executables/ems/services/actuator-command-contract.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-command-contract.ts) |
| `../services/accepted-power-effects` | [src-ts/runtime-executables/ems/services/accepted-power-effects.ts](../../../../../../src-ts/runtime-executables/ems/services/accepted-power-effects.ts) |
| `../services/safety-envelope` | [src-ts/runtime-executables/ems/services/safety-envelope.ts](../../../../../../src-ts/runtime-executables/ems/services/safety-envelope.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`num`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L73) | v, fallback | Number, Number.isFinite |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L77) | v, minV, maxV | Number, Number.isFinite |
| [`safeSlot`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L84) | slot | Math.round, Number |
| [`nowMs`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L90) | – | Date.now |
| [`normalizeType`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L93) | raw | String |
| [`normalizeProfile`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L110) | raw, type | String |
| [`defaultSetpointsForProfile`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L117) | profile | – |
| [`ThermalControlModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L153) | adapter, dpRegistry | super |
| [`ThermalControlModule._isEnabled`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L179) | – | – |
| [`ThermalControlModule._getCfg`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L182) | – | – |
| [`ThermalControlModule._getManualHoldMin`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L195) | – | clamp, num, this._getCfg |
| [`ThermalControlModule._getVisFlowSlots`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L205) | – | Array.isArray |
| [`ThermalControlModule._getDatapoints`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L220) | – | – |
| [`ThermalControlModule._getOverrides`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L225) | – | – |
| [`ThermalControlModule._setStateIfChanged`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L244) | id, val | Number.isFinite, this._stateCache.delete, this._stateCache.get, this._stateCache.keys, this._stateCache.set, this.adapter.setStateAsync |
| [`ThermalControlModule._buildDevicesFromConfig`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L258) | – | Array.isArray, Number, Number.isFinite, Number.isSafeInteger, String, clamp, defaultSetpointsForProfile, miraBinding, miraOwners.get, miraOwners.set, normalizeProfile, normalizeType, num, out.push (weitere in der Quelle) |
| [`ThermalControlModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L430) | – | String, ensureDefault, mk, registerMiraDevice, this._buildDevicesFromConfig, this._hyst.has, this._hyst.set, this.adapter.setObjectNotExistsAsync, this.dp.upsert |
| [`ensureDefault`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L459) | id, val | this.adapter.getStateAsync, this.adapter.setStateAsync |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L519) | id, name, type, role, unit | this.adapter.setObjectNotExistsAsync |
| [`ThermalControlModule.deactivate`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L668) | – | Array.isArray, Date.now, Math.round, Number, Number.isFinite, String, failures.join, failures.push, registerMiraDevice, regulateMira, this._actuatorContract.release, this._applyThermalCommand, this._buildDevicesFromConfig, this._para14aHeldRequests.delete (weitere in der Quelle) |
| [`ThermalControlModule._computePvAvailableW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L772) | – | Date.now, Math.max, Math.round, Number, Number.isFinite, clamp, num, rt.getPvGrant, rt.getTotalGrant, rt.peek, this._getCfg, this._isPara14aActive, this.dp.getNumberFresh |
| [`ThermalControlModule._hysteresisOnOff`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L883) | id, desiredOn, minOnSec, minOffSec | Math.max, Math.round, nowMs, num, this._hyst.get, this._hyst.set |
| [`ThermalControlModule._computeBandDesiredOn`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L929) | id, availableW, startW, stopW | Math.max, Math.min, num, this._hyst.get |
| [`ThermalControlModule._readOverrideForDevice`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L951) | d, now | clamp, num, this._getOverrides |
| [`ThermalControlModule._deviceOwner`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L964) | d, manual | – |
| [`ThermalControlModule._deviceActuatorIds`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L968) | d | String, ids.includes, ids.push, this.dp.getEntry |
| [`ThermalControlModule._deviceHasExclusiveAuthority`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L980) | d, owner | String, ids.every, this._deviceActuatorIds |
| [`ThermalControlModule._contractCfg`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L994) | d, requireReadback | Math.max, Math.round, num |
| [`ThermalControlModule._readEntryState`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1004) | key | String, this.adapter.getForeignStateAsync, this.dp.getEntry |
| [`ThermalControlModule._readThermalReadback`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1015) | d, actType | Number.isFinite, Object.entries, clamp, nowMs, num, this._getCfg, this._readEntryState |
| [`ThermalControlModule._isPara14aActive`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1033) | – | – |
| [`ThermalControlModule._para14aOwner`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1037) | d | – |
| [`ThermalControlModule._estimatedThermalPowerW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1041) | d, measuredW | Math.max, Number.isFinite, num |
| [`ThermalControlModule._decodeSgReadyState`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1049) | d, actual | – |
| [`ThermalControlModule._thermalConsumerForActType`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1061) | d, actType | – |
| [`ThermalControlModule._thermalDisplayTarget`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1080) | actType, target | Math.max, Number, Number.isFinite, String, num |
| [`ThermalControlModule._capturePara14aThermalRequest`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1092) | d, actType, actual, measuredW | Date.now, Math.abs, Math.max, Number, Number.isFinite, String, this._decodeSgReadyState, this._estimatedThermalPowerW, this._para14aHeldRequests.get, this._para14aHeldRequests.set |
| [`ThermalControlModule._restorePara14aHeldThermalRequest`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1148) | d, actType, measuredW, label | Math.max, Number.isFinite, String, this._applyThermalCommand, this._para14aHeldRequests.delete, this._para14aHeldRequests.get, this._para14aOwner, this._recordAcceptedThermalEffect, this._thermalConsumerForActType, this._thermalDisplayTarget |
| [`ThermalControlModule._enforcePara14aThermalGuard`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1187) | d, actType, measuredW, allowedW, label | Math.max, Math.min, Number, Number.isFinite, String, num, this._applyThermalCommand, this._capturePara14aThermalRequest, this._para14aOwner, this._readThermalReadback, this._recordAcceptedThermalEffect, this._thermalConsumerForActType, this._thermalDisplayTarget |
| [`ThermalControlModule._thermalReadbackMatches`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1252) | d, actType, target, actual | Math.max, Number, String, boolMatch, numMatch, results.every, results.includes, results.push |
| [`boolMatch`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1256) | value, expected | value.trim |
| [`numMatch`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1265) | value, expected | Math.abs, Math.max, Number.isFinite |
| [`ThermalControlModule._publishThermalContract`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1290) | d, owner, result | Math.max, Math.round, Number, String, this._setStateIfChanged |
| [`ThermalControlModule._applyThermalCommand`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1301) | d, actType, consumer, target, reason, options | Date.now, Math.floor, Math.max, Math.min, Number, Number.isFinite, Object.prototype.hasOwnProperty.call, String, commitFlexibleLoadDecision, evaluateFlexibleLoadRequest, invalidateSafetyEnvelope, liveSafetyEnvelope, priorityForOwner, targetLoadW (weitere in der Quelle) |
| [`targetLoadW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1320) | candidate | Math.max, Number, String |
| [`ThermalControlModule._recordAcceptedThermalEffect`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1470) | d, result, measuredW, targetLoadW, reason | Math.max, Math.round, Number, Number.isFinite, String, recordAcceptedPowerTarget |
| [`ThermalControlModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1493) | – | Math.max, Math.min, Math.round, Number, Number.isFinite, String, availableForAutomationW, availablePvForAutomationW, clamp, consumeControlledW, miraSample, normMode, nowMs, num (weitere in der Quelle) |
| [`consumeControlledW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1504) | rawW, countAgainstPara14a | Math.max, num |
| [`availableForAutomationW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1510) | – | Math.max, Math.min |
| [`para14aOptions`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1513) | d, extra | this._para14aOwner |
| [`availablePvForAutomationW`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1527) | – | Math.max, Math.min, Number.isFinite, availableForAutomationW, this.adapter._emsBudget?.getPvGrant |
| [`normMode`](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts#L1573) | m | String |
