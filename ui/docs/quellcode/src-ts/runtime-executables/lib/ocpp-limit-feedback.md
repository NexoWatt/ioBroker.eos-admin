# src-ts/runtime-executables/lib/ocpp-limit-feedback.ts

Prüft die Profilantwort einer OCPP-Station und die Freigabefrist des zuständigen Prozesses.

**Daten und Wirkung:** Prüft Leistungsgrenzen in Watt, Sitzung, Einheiten und Quellzeitstempel. Ungültige Rückmeldungen liefern keine bestätigte Ladegrenze.

**Bei Änderungen:** Atomaren Stationsstatus und ältere Rückmeldeformate einschließlich Nullprofil und unbestätigter Einzelzustände im Lademanagement testen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L24) | value | Array.isArray |
| [`finite`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L27) | value | Number.isFinite |
| [`power`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L28) | value | finite |
| [`appliedLimitFitsRequest`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L30) | requestedW, appliedW | – |
| [`code`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L33) | value | – |
| [`timestamp`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L34) | state | Object.hasOwn, finite |
| [`state`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L38) | value, now, maxAgeMs | record, timestamp |
| [`ocppConnectionConfirmed`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L44) | value, now | state |
| [`ocppAwaitingReconnect`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L50) | connection, reason, now | state, timestamp |
| [`legacyOcppUnitIsWatt`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L58) | value, now | state |
| [`ocppAliveSince`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L62) | value, now | finite, state, timestamp |
| [`resolveOcppRuntimeAlive`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L67) | input | state |
| [`time`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L79) | value | Date.parse, Number.isFinite, finite |
| [`resolveOcppLimitFeedback`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L85) | input | JSON.parse, Object.hasOwn, appliedLimitFitsRequest, code, finite, invalid, legacyOcppUnitIsWatt, power, record, state, time, timestamp |
| [`invalid`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L90) | error | – |
| [`ocppLeaseCapability`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L141) | support, atomic, session, now | state |
| [`OcppControlLeases.renew`](../../../../../src-ts/runtime-executables/lib/ocpp-limit-feedback.ts#L151) | input | finite, input.write, this.renewed.delete, this.renewed.get, this.renewed.set |
