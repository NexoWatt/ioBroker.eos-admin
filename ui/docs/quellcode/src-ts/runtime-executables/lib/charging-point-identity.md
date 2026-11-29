# src-ts/runtime-executables/lib/charging-point-identity.ts

Ordnet Ladeart, Zielvorgaben und Boost-Zeiten beim Umordnen oder Ersetzen von Ladepunkten dem physischen Anschluss zu.

**Daten und Wirkung:** Vergleicht die Gerätekonfiguration mit dem gespeicherten Identitätsregister und führt die passenden Bedienwerte an den neuen Slot über. Laufende Bedienzugriffe werden mit der Umstellung abgestimmt.

**Bei Änderungen:** Vertauschte Slots, entfernte Anschlüsse, unklare Geräteidentitäten und einen Neustart während der Zuordnung prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:crypto` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./ems-control-values` | [src-ts/runtime-executables/lib/ems-control-values.ts](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/engine.ts](../../../../../src-ts/runtime-executables/ems/engine.ts)
- [src-ts/runtime-executables/lib/charging-station-identity.ts](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L45) | value | Array.isArray |
| [`fail`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L46) | code | Object.assign |
| [`reservation`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L47) | adapter | reservations.get, reservations.set |
| [`beginChargingControlWrite`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L54) | adapter | fail, reservation, state.pending.add |
| [`rowsOf`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L69) | input | Array.isArray, fail, input.every |
| [`configuredChargingPointRows`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L75) | settings, active | Array.from, Number, Number.isSafeInteger, fail, raw.trim, record, rowsOf |
| [`physicalAddress`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L93) | row, slot, namespace | Number, Number.isSafeInteger, fail, value.trim |
| [`physicalHash`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L107) | target, connector | JSON.stringify, createHash |
| [`identity`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L108) | row, slot, namespace | physicalAddress, physicalHash |
| [`commandIdentity`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L112) | row, slot, namespace, bridges | JSON.stringify, createHash, fail, targets.push, value.trim |
| [`scalarText`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L125) | value | String, fail |
| [`bridgeTargets`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L130) | rows, slot, kiosk | Array.isArray, JSON.stringify, fail, kiosk.stations.entries, kiosk.stations.every, manual.map, raw.trim, record, rows.flatMap, safeId, scalarText, targets.push |
| [`safeId`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L134) | value | scalarText |
| [`chargingPointLayout`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L158) | input, kiosk, namespace | fail, layout.map, rows.map, rowsOf |
| [`remapChargingPointDefaultModes`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L173) | previous, next, namespace | nextRows.map, oldRows.flatMap, rowsOf |
| [`chargingPointLayoutChanged`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L188) | previous, next, previousKiosk, nextKiosk, namespace | JSON.stringify, chargingPointLayout |
| [`sameLayout`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L191) | previous, next | previous.every |
| [`changedSlots`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L194) | previous, next | Array.from, Math.max |
| [`bindLayout`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L198) | next, previous | next.map |
| [`publicChargingControlIdentity`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L203) | adapter, rows | Array.isArray, Object.fromEntries, chargingPointLayout, confirmed.get, sameLayout, value.layout.slice, visible.flatMap |
| [`assertChargingControlIdentity`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L215) | adapter, slot, request | Array.isArray, Number, confirmed.get, fail, record, value.protectedSlots.includes |
| [`validLayout`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L232) | value | Array.isArray, value.every |
| [`validValue`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L245) | field, value | Number.isFinite, Number.isSafeInteger, validEmsControlValue |
| [`validValues`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L253) | value | Object.keys, fields.every, record |
| [`parseRegistry`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L256) | state | Array.isArray, Buffer.byteLength, JSON.parse, Number.isInteger, Object.keys, changedSlots, fail, record, registry.layout.some, required.some, seen.add, seen.has, validLayout, validValues (weitere in der Quelle) |
| [`stateId`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L294) | slot, field | – |
| [`defaults`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L297) | row | String, validEmsControlValue |
| [`drained`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L306) | state | Promise.all, Promise.race, clearTimeout |
| [`writeConfirmed`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L315) | adapter, id, value | Date.now, adapter.getStateAsync, adapter.setStateAsync, adapter.updateValue, fail, record |
| [`saveRegistry`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L327) | adapter, registry | Buffer.byteLength, JSON.stringify, confirmed.set, fail, writeConfirmed |
| [`copyJournal`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L333) | adapter, registry | Promise.allSettled, commitLayout, fail, journal.writes.flatMap, settled.find, writes.slice |
| [`commitLayout`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L350) | adapter, previous, layout, revision | changedSlots, saveRegistry |
| [`synchronize`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L355) | adapter, input, state, baseline, desired, desiredKiosk, aliasTargets | Math.max, adapter.getStateAsync, adapter.setObjectNotExistsAsync, aliasTargets, bindLayout, chargingPointLayout, commitLayout, confirmed.set, copyJournal, defaults, drained, fail, moves.every, moves.push (weitere in der Quelle) |
| [`run`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L442) | adapter, rows, baseline, desired, desiredKiosk, aliasTargets | JSON.stringify, Promise.reject, chargingPointLayout, fail, operation.then, reservation, synchronize |
| [`complete`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L450) | – | – |
| [`synchronizeChargingPointIdentity`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L454) | adapter, rows, aliasTargets | run |
| [`bindChargingPointIdentityBaseline`](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts#L458) | adapter, rows, desired, desiredKiosk | run |
