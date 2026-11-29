# src-ts/runtime-executables/lib/charging-station-identity.ts

Hält die manuelle Zuordnung von Stationsanzeigen zu ihren Ladepunkten bei Änderungen der Reihenfolge aktuell.

**Daten und Wirkung:** Vergleicht alte und neue Ladepunkte und Stationskonfigurationen. Liefert die angepasste Zuordnung für gleichbleibende Stationen an den speichernden Aufrufer zurück.

**Bei Änderungen:** Umordnung, gelöschte Ladepunkte und ausdrücklich geänderte manuelle Zuordnungen prüfen, damit eine Stationsanzeige nur ihre freigegebenen Anschlüsse bedient.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./charging-point-identity` | [src-ts/runtime-executables/lib/charging-point-identity.ts](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L13) | value | Array.isArray |
| [`invalid`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L14) | – | Object.assign |
| [`safeId`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L15) | value | String, invalid |
| [`stationId`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L19) | row, index | String, invalid, safeId |
| [`stations`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L25) | value | Array.isArray, invalid, record, value.stations.every, value.stations.map |
| [`manual`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L32) | row | Array.isArray, Math.max, Math.round, Number, String, invalid, result.includes, result.push, safeId |
| [`same`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L47) | values, other | values.every |
| [`samePermissions`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L50) | values, other | values.every |
| [`remapChargingStationAssignments`](../../../../../src-ts/runtime-executables/lib/charging-station-identity.ts#L57) | previousRows, nextRows, previousKiosk, nextKiosk, namespace | chargingPointLayout, next.flatMap, nextStations.map, oldStations.map, previous.every, record, stations |
