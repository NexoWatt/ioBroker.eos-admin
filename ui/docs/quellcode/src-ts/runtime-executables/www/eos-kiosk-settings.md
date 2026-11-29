# src-ts/runtime-executables/www/eos-kiosk-settings.ts

Zeigt den serverseitigen Kioskzustand und ermöglicht Administratoren das Umschalten in den Einstellungen.

**Daten und Wirkung:** Liest Sitzung und Revision, sendet die Änderung mit dem CSRF-Schutz der UI und wechselt nach bestätigter Aktivierung zum Dashboard. Die Aktivierung verwirft bestehende Sitzungen.

**Bei Änderungen:** Rollenprüfung, Ursprung und Revision im Server sowie gleichzeitige Änderungen aus mehreren Browsern gemeinsam testen.

[Originalquelle](../../../../../src-ts/runtime-executables/www/eos-kiosk-settings.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

Kein direkter Import innerhalb des erfassten Quellbereichs. Mögliche HTML-, Adapter-, Build- oder dynamische Einstiege sind separat zu prüfen.

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`request`](../../../../../src-ts/runtime-executables/www/eos-kiosk-settings.ts#L27) | method, payload | Array.isArray, JSON.parse, JSON.stringify, Number, Number.isSafeInteger, decoder.decode, fetch, reader.cancel, reader.read, response.body?.getReader, response.headers.get, window.clearTimeout, window.setTimeout |
| [`administrator`](../../../../../src-ts/runtime-executables/www/eos-kiosk-settings.ts#L55) | – | host.NW_AUTH?.refreshStatus |
| [`render`](../../../../../src-ts/runtime-executables/www/eos-kiosk-settings.ts#L62) | – | – |
| [`load`](../../../../../src-ts/runtime-executables/www/eos-kiosk-settings.ts#L68) | – | administrator, render, request |
