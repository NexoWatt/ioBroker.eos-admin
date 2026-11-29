# src-ts/runtime-executables/lib/installer-scalar-settings.ts

Definiert die dauerhaft zu speichernden Einzelwerte des Installers und ihre zulässigen Wertebereiche.

**Daten und Wirkung:** Validiert unter anderem Anschlussleistung, Geräteanzahl, SoC-Grenzen und die Admin-Adresse für Konfiguration und Wiederanlaufprüfung.

**Bei Änderungen:** Bei neuen Feldern auch die Übernahme in installer.configJson überprüfen und gespeicherte Werte wie 0 oder false durch einen Neustart testen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/installer-scalar-settings.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`validInstallerSetting`](../../../../../src-ts/runtime-executables/lib/installer-scalar-settings.ts#L27) | key, value | Number.isFinite, Number.isSafeInteger, Object.hasOwn |
