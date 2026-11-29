# src-ts/runtime-executables/ems/modules/prime-mover-control.ts

Kapselt gemeinsame Betriebs- und Leistungsanforderungen steuerbarer Erzeuger.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../services/actuator-shadow-arbiter` | [src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts) |
| `../services/actuator-command-contract` | [src-ts/runtime-executables/ems/services/actuator-command-contract.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-command-contract.ts) |
| `../services/measurement-freshness` | [src-ts/runtime-executables/ems/services/measurement-freshness.ts](../../../../../../src-ts/runtime-executables/ems/services/measurement-freshness.ts) |
| `../services/accepted-power-effects` | [src-ts/runtime-executables/ems/services/accepted-power-effects.ts](../../../../../../src-ts/runtime-executables/ems/services/accepted-power-effects.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/bhkw-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/bhkw-control.ts)
- [src-ts/runtime-executables/ems/modules/generator-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/generator-control.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`numberOr`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L152) | value, fallback | Number, Number.isFinite |
| [`finiteNumberOrNull`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L157) | value | Number, Number.isFinite, value.trim |
| [`percent`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L163) | value | finiteNumberOrNull |
| [`bounded`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L168) | value, fallback, min, max | Math.max, Math.min, numberOr |
| [`text`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L172) | value | String |
| [`parseBoolean`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L176) | value | Number.isFinite, text |
| [`stateTimestamp`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L186) | state, field | Number.isFinite |
| [`measuredState`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L191) | state, maxAgeMs, parse | Date.now, emptySnapshot, parse, stateTimestamp |
| [`normalizeCommandProfile`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L203) | raw | text |
| [`emptySnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L210) | mapped | – |
| [`PrimeMoverControlModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L227) | adapter, dpRegistry, spec | super |
| [`PrimeMoverControlModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L234) | – | this.ensureObjects, this.loadConfig, this.restorePulse |
| [`PrimeMoverControlModule.root`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L241) | – | – |
| [`PrimeMoverControlModule.deviceId`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L242) | index | – |
| [`PrimeMoverControlModule.deviceBase`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L243) | device | this.root |
| [`PrimeMoverControlModule.userBase`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L244) | device | this.root |
| [`PrimeMoverControlModule.automaticOwner`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L245) | device | this.root |
| [`PrimeMoverControlModule.manualOwner`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L246) | device | this.root |
| [`PrimeMoverControlModule.ensureObjects`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L248) | – | channel, state, this.deviceId, this.root |
| [`channel`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L249) | id, name | this.adapter.setObjectNotExistsAsync |
| [`state`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L250) | id, name, type, role, writable, defaultValue, unit | this.adapter.setObjectNotExistsAsync |
| [`PrimeMoverControlModule.loadConfig`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L314) | – | Array.isArray, Math.max, Math.min, Math.round, bounded, devices.push, devices.sort, normalizeCommandProfile, numberOr, text, this.adapter.getStateAsync, this.adapter.log?.warn, this.adapter.setStateAsync, this.deviceId (weitere in der Quelle) |
| [`PrimeMoverControlModule.getRuntime`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L392) | id | this.runtime.get, this.runtime.set |
| [`PrimeMoverControlModule.setIfChanged`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L400) | id, value | Date.now, Number.isFinite, this.adapter.getStateAsync, this.adapter.setStateAsync, this.adapter.updateValue, this.stateCache.delete, this.stateCache.get, this.stateCache.keys, this.stateCache.set |
| [`PrimeMoverControlModule.readForeign`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L410) | objectId, maxAgeMs, parse | emptySnapshot, measuredState, this.adapter.getForeignStateAsync |
| [`PrimeMoverControlModule.socSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L420) | maxAgeMs | Date.now, measuredState, percent, text, this.adapter._nwGetStorageControlAuthority, this.adapter.getStateAsync, this.adapter?._nwGetStorageFarmRuntimeInfo, this.dp?.getNumber, this.dp?.getVerifiedMeasurementTimestampMs, this.readForeign |
| [`PrimeMoverControlModule.nvpSnapshot`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L466) | device | Date.now, Math.max, resolveCurrentNvpSnapshot |
| [`PrimeMoverControlModule.operationalFeedback`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L470) | device | this.readForeign |
| [`PrimeMoverControlModule.actuatorIds`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L485) | device | Array.from |
| [`PrimeMoverControlModule.exclusiveAuthority`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L489) | device, owner | ids.every, owner.startsWith, this.actuatorIds |
| [`PrimeMoverControlModule.contractConfig`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L500) | device | – |
| [`PrimeMoverControlModule.publishContract`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L510) | device, owner, command, result, readback | Math.max, Math.round, numberOr, text, this.deviceBase, this.setIfChanged |
| [`PrimeMoverControlModule.rawWrite`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L526) | objectId, value | String, isActuatorAuthorityBlockedResult, text, this.adapter.setForeignStateAsync, this.adapter?.log?.warn, this.root |
| [`PrimeMoverControlModule.writeContext`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L541) | device, owner, reason, manual, releaseAuthority | priorityForOwner, this.exclusiveAuthority, this.root |
| [`PrimeMoverControlModule.restorePulse`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L554) | device | JSON.parse, Number.isFinite, Promise.all, this.adapter.getStateAsync, this.deviceBase, this.getRuntime, this.loadedPulseState.add, this.loadedPulseState.has, this.pendingPulses.set, this.resetPulse, this.setIfChanged |
| [`PrimeMoverControlModule.resetPulse`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L593) | device, pulse | Date.now, Math.max, Math.min, Number.isFinite, this.adapter.getStateAsync, this.adapter.setStateAsync, this.automaticOwner, this.deviceBase, this.manualOwner, this.pendingPulses.delete, this.pendingPulses.get, this.root, this.setIfChanged, this.stateCache.get (weitere in der Quelle) |
| [`PrimeMoverControlModule.pulseWrite`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L630) | device, objectId, owner, reason, manual, desiredRunning | Date.now, JSON.stringify, schedule.call, this.adapter.setStateAsync, this.deviceBase, this.loadedPulseState.delete, this.pendingPulses.delete, this.pendingPulses.has, this.pendingPulses.set, this.resetPulse, this.writeContext, withActuatorShadowContext |
| [`PrimeMoverControlModule.writeDesired`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L664) | device, desiredRunning, owner, reason, manual | this.pulseWrite, this.writeContext, withActuatorShadowContext |
| [`PrimeMoverControlModule.requestState`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L684) | device, desiredRunning, reason, manual, readback | Date.now, Math.min, recordAcceptedActuatorTransition, this.actuatorContract.complete, this.actuatorContract.confirmFromReadback, this.actuatorContract.defer, this.actuatorContract.prepare, this.actuatorContract.result, this.automaticOwner, this.contractConfig, this.deviceBase, this.getRuntime, this.manualOwner, this.operationalFeedback (weitere in der Quelle) |
| [`PrimeMoverControlModule.updateRuntimeFromReadback`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L742) | device, snapshot, now | Math.max, Math.min, this.getRuntime |
| [`PrimeMoverControlModule.normalizeMode`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L762) | value | text |
| [`PrimeMoverControlModule.canActuate`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L769) | device | – |
| [`PrimeMoverControlModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/prime-mover-control.ts#L774) | – | Date.now, Math.ceil, Math.max, Math.min, Math.round, Number, text, this.adapter.getStateAsync, this.adapter.setStateAsync, this.canActuate, this.deviceBase, this.getRuntime, this.normalizeMode, this.nvpSnapshot (weitere in der Quelle) |
