# src-ts/runtime-executables/lib/flow-measurement.ts

Liest Leistungswerte mit gültiger Messzeit aus dem Zustands-Cache für den Energiefluss.

**Daten und Wirkung:** Prüft Wert, Quittierung, Qualität und Alter. Eine Summe erfordert alle zugeordneten Messwerte und trägt den ältesten Zeitstempel ihrer Beiträge.

**Bei Änderungen:** Grenzfälle für echte Null, fehlende Quellen, fremde Eigenschaften und zukünftige Zeitstempel beim Einzelwert und bei Summen prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)
- [src-ts/runtime-executables/ems/modules/core-limits.ts](../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts)
- [src-ts/runtime-executables/ems/modules/grid-constraints.ts](../../../../../src-ts/runtime-executables/ems/modules/grid-constraints.ts)
- [src-ts/runtime-executables/ems/modules/storage-control.ts](../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`ownData`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L16) | record, key | Object.getOwnPropertyDescriptor |
| [`finite`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L21) | value | Number, Number.isFinite, text.replace, value.trim |
| [`readFlowMeasurement`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L31) | cache, key, now, maxAgeMs | Number.isFinite, Object.getOwnPropertyDescriptor, finite, ownData |
| [`sumFlowMeasurements`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L46) | cache, keys, now, maxAgeMs | Math.min, Number.isFinite, readFlowMeasurement |
