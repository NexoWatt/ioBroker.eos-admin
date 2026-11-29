# src-ts/runtime-executables/lib/ems-control-values.ts

Validiert die Bedienwerte für Freigabe, Lademodus, Phasenwahl und Zielladen eines Ladepunkts.

**Daten und Wirkung:** Ordnet die relative State-ID einem Bedienfeld zu und kennzeichnet Werte mit ungültigem Typ oder Wertebereich für das Lademanagement.

**Bei Änderungen:** Eine bestätigte Null und ein bewusstes Aus müssen gültig bleiben. Legacy-Modus, Zielzeit und die getrennt geprüften Zugriffsrechte berücksichtigen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)
- [src-ts/runtime-executables/lib/charging-point-identity.ts](../../../../../src-ts/runtime-executables/lib/charging-point-identity.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts#L12) | v | Array.isArray |
| [`emsControlField`](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts#L13) | relativeId | EMS_CONTROL_FIELDS.some |
| [`validEmsControlValue`](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts#L18) | field, value, now | Date.now, Number.isFinite, Number.isInteger, Number.isSafeInteger |
| [`checkedEmsControlState`](../../../../../src-ts/runtime-executables/lib/ems-control-values.ts#L36) | relativeId, state, now | Date.now, emsControlField, record, validEmsControlValue |
