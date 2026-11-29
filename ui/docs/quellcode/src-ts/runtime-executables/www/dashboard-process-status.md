# src-ts/runtime-executables/www/dashboard-process-status.ts

Versorgt das Dashboard mit dem Prozess- und Gerätestatus des Hosts, auch wenn der EMS-Datenstrom ausfällt.

**Daten und Wirkung:** Ruft die öffentliche Statuszusammenfassung ab, überwacht deren Alter und meldet Änderungen über ein Browser-Ereignis an die Anzeige.

**Bei Änderungen:** Unterbrochene Anfragen, veraltete Beobachtungen und das Ausblenden sowie erneute Öffnen des Tabs mit den Abruf- und Ablaufzeiten testen.

[Originalquelle](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`identifiers`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L39) | value | Array.isArray, Object.freeze, names.filter, value.every |
| [`devices`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L44) | body | Array.isArray, Number.isSafeInteger, Object.freeze, names.push, row.name.trim |
| [`decode`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L58) | body | Array.isArray, Number.isSafeInteger, devices, failed.some, identifiers, waiting.some |
| [`visible`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L73) | – | – |
| [`age`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L76) | s | Date.now, Math.max, performance.now |
| [`current`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L79) | – | Date.now, Math.floor, age |
| [`notify`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L84) | – | window.dispatchEvent |
| [`forget`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L85) | – | notify, window.clearTimeout |
| [`setExpiry`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L89) | – | Math.ceil, age, forget, window.clearTimeout, window.setTimeout |
| [`accept`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L96) | value, serverDate, started | Date.now, Date.parse, JSON.stringify, Math.max, Number.isFinite, current, notify, performance.now, previous.failed.join, previous.paused.join, previous.waiting?.join, setExpiry, value.failed.join, value.paused.join (weitere in der Quelle) |
| [`schedule`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L113) | – | Math.max, performance.now, visible, window.clearTimeout, window.setTimeout |
| [`cancelRequest`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L117) | – | controller?.abort, window.clearTimeout |
| [`poll`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L123) | – | accept, decode, forget, performance.now, res.headers.get, res.json, schedule, visible, win.NW_RUNTIME?.url, window.clearTimeout, window.fetch, window.setTimeout |
| [`sync`](../../../../../src-ts/runtime-executables/www/dashboard-process-status.ts#L152) | – | cancelRequest, schedule, setExpiry, visible, window.clearTimeout |
