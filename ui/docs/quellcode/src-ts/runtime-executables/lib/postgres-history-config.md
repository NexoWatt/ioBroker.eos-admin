# src-ts/runtime-executables/lib/postgres-history-config.ts

Prüft die Auswahl der lokalen PostgreSQL-Historie beim Speichern der Historieneinstellungen.

**Daten und Wirkung:** Übernimmt zulässige Provider-Einstellungen. Verbindungsdaten stammen aus dem lokalen Systemprofil. Bestehende Historien werden beim Anpassen der Konfiguration berücksichtigt.

**Bei Änderungen:** Providerwechsel bei einer neuen und einer bereits eingerichteten Anlage prüfen und die Zugangsdaten außerhalb der Browserkonfiguration halten.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/postgres-history-config.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:util` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./influx-config` | [src-ts/runtime-executables/lib/influx-config.ts](../../../../../src-ts/runtime-executables/lib/influx-config.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/postgres-history-config.ts#L17) | value | Array.isArray |
| [`fail`](../../../../../src-ts/runtime-executables/lib/postgres-history-config.ts#L18) | code | Object.assign |
| [`isUntouchedHistoryDefault`](../../../../../src-ts/runtime-executables/lib/postgres-history-config.ts#L20) | value, packagedDefault | isDeepStrictEqual |
| [`prepareHistoryChange`](../../../../../src-ts/runtime-executables/lib/postgres-history-config.ts#L23) | previous, incoming, newInstallationAllowed | Object.keys, fail, prepareInfluxHistoryChange, record |
