# src-ts/runtime-executables/ems/engine.ts

Startet und beendet die EMS-Laufzeit; koordiniert periodische und durch Bedienung oder NVP-Messung ausgelöste Regelzyklen.

**Daten und Wirkung:** Liest Adapter-Konfiguration und Messdaten über DatapointRegistry; übergibt einen gemeinsamen Kontext an ModuleManager. Tick-Sperre und getrennte Heartbeats verhindern parallele Regelzyklen und falsche Offline-Anzeigen.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/ems/engine.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./datapoints` | [src-ts/runtime-executables/ems/datapoints.ts](../../../../../src-ts/runtime-executables/ems/datapoints.ts) |
| `./module-manager` | [src-ts/runtime-executables/ems/module-manager.ts](../../../../../src-ts/runtime-executables/ems/module-manager.ts) |
| `../lib/installer-lifecycle` | [src-ts/runtime-executables/lib/installer-lifecycle.ts](../../../../../src-ts/runtime-executables/lib/installer-lifecycle.ts) |
| `../lib/ocpp-auto-discovery` | [src-ts/runtime-executables/lib/ocpp-auto-discovery.ts](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts) |
| `../lib/charging-point-identity` | [src-ts/runtime-executables/lib/charging-point-identity.ts](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts) |
| `./evcs-control-mapping` | [src-ts/runtime-executables/ems/evcs-control-mapping.ts](../../../../../src-ts/runtime-executables/ems/evcs-control-mapping.ts) |
| `./services/storage-override-bridge` | [src-ts/runtime-executables/ems/services/storage-override-bridge.ts](../../../../../src-ts/runtime-executables/ems/services/storage-override-bridge.ts) |
| `./services/measurement-freshness` | [src-ts/runtime-executables/ems/services/measurement-freshness.ts](../../../../../src-ts/runtime-executables/ems/services/measurement-freshness.ts) |
| `./services/actuator-shadow-arbiter` | [src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts](../../../../../src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts) |
| `./charging-budget-helpers` | [src-ts/runtime-executables/ems/charging-budget-helpers.ts](../../../../../src-ts/runtime-executables/ems/charging-budget-helpers.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`clampNumber`](../../../../../src-ts/runtime-executables/ems/engine.ts#L76) | n, min, max, fallback | Math.max, Math.min, Number, Number.isFinite |
| [`EmsEngine.constructor`](../../../../../src-ts/runtime-executables/ems/engine.ts#L113) | adapter | – |
| [`EmsEngine._setInterval`](../../../../../src-ts/runtime-executables/ems/engine.ts#L183) | fn, ms | a.setInterval, setInterval |
| [`guarded`](../../../../../src-ts/runtime-executables/ems/engine.ts#L186) | args | fn |
| [`EmsEngine._clearInterval`](../../../../../src-ts/runtime-executables/ems/engine.ts#L196) | timer | a.clearInterval, clearInterval |
| [`EmsEngine._setTimeout`](../../../../../src-ts/runtime-executables/ems/engine.ts#L208) | fn, ms | a.setTimeout, setTimeout |
| [`guarded`](../../../../../src-ts/runtime-executables/ems/engine.ts#L211) | args | fn |
| [`EmsEngine._clearTimeout`](../../../../../src-ts/runtime-executables/ems/engine.ts#L223) | timer | a.clearTimeout, clearTimeout |
| [`EmsEngine._scheduleImmediateTick`](../../../../../src-ts/runtime-executables/ems/engine.ts#L237) | delayMs | clampNumber, this._setTimeout |
| [`EmsEngine.requestImmediateTick`](../../../../../src-ts/runtime-executables/ems/engine.ts#L271) | reason, delayMs | String, this._scheduleImmediateTick |
| [`EmsEngine.requestNvpTick`](../../../../../src-ts/runtime-executables/ems/engine.ts#L285) | reason | Date.now, Math.round, String, this.adapter.setStateAsync, this.requestImmediateTick |
| [`EmsEngine.handleExternalStateChange`](../../../../../src-ts/runtime-executables/ems/engine.ts#L307) | id, state | Number, Number.isFinite, String, objectId.slice, this._nvpSourceIds.has, this.requestNvpTick |
| [`EmsEngine._ensureInternalStates`](../../../../../src-ts/runtime-executables/ems/engine.ts#L326) | – | Object.entries, a.setObjectNotExistsAsync |
| [`EmsEngine._buildChargingConfig`](../../../../../src-ts/runtime-executables/ems/engine.ts#L603) | – | Array.isArray, Math.max, Math.min, Math.round, Number, Number.isFinite, String, cfg.peakShaving.gridPointPowerId.trim, chargingFallbackKw, computeChargingInfrastructureCapacity, dps.gridBuyPower.trim, dps.gridPointConnected.trim, dps.gridPointPower.trim, dps.gridPointWatchdog.trim (weitere in der Quelle) |
| [`EmsEngine._publishSchedulerHeartbeat`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1119) | reason | Date.now, Math.max, Math.round, Promise.allSettled, String, clampNumber, this.adapter.setStateAsync |
| [`EmsEngine._startSchedulerHeartbeat`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1159) | – | this._publishSchedulerHeartbeat, this._setInterval |
| [`EmsEngine.init`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1182) | – | String, adapter.config.peakShaving.gridPointPowerId.trim, adapter.log.info, adapter.subscribeStates, applyStorageMeasurementOverrides, clampNumber, configuredChargingPointRows, dps.gridBuyPower.trim, dps.gridPointConnected.trim, dps.gridPointPower.trim, dps.gridPointWatchdog.trim, dps.gridSellPower.trim, dps.storageCapacityKwh.trim, id.includes (weitere in der Quelle) |
| [`EmsEngine.tick`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1366) | – | Array.isArray, Date.now, Math.max, Math.min, Math.round, Number, Number.isFinite, String, buildNvpSnapshotFromRegistry, clampNumber, finishCycle, this._activeCycleCompletions.add, this._activeCycleCompletions.delete, this._publishSchedulerHeartbeat (weitere in der Quelle) |
| [`EmsEngine.prepareReconfigure`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1589) | timeoutMs | Promise.all, awaitEmsTransition, this._clearInterval, this._clearTimeout, this._publishSchedulerHeartbeat |
| [`EmsEngine.stopForReconfigure`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1599) | timeoutMs | Math.max, Math.min, Math.round, Number.isFinite, Promise.resolve, awaitEmsTransition, performance.now, remaining, this.mm.waitForPendingWork, this.mm?.stopAndWait, this.prepareReconfigure, this.stop |
| [`remaining`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1602) | – | performance.now |
| [`EmsEngine.stop`](../../../../../src-ts/runtime-executables/ems/engine.ts#L1616) | – | Date.now, this._actuatorShadowArbiter.uninstall, this._clearInterval, this._clearTimeout, this.mm.stop |
