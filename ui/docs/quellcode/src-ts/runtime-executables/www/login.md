# src-ts/runtime-executables/www/login.ts

Eigenständige Anmeldeseite für zwei ausdrücklich gewählte Profile.

**Daten und Wirkung:** Das ioBroker-Profil sendet das eingegebene Passwort genau

**Bei Änderungen:** Passwortübermittlung, Mehrfach-Submit, Profilwechsel und

[Originalquelle](../../../../../src-ts/runtime-executables/www/login.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`rootPath`](../../../../../src-ts/runtime-executables/www/login.ts#L51) | – | window.NW_RUNTIME?.url |
| [`framed`](../../../../../src-ts/runtime-executables/www/login.ts#L52) | – | – |
| [`secureBrowser`](../../../../../src-ts/runtime-executables/www/login.ts#L53) | – | – |
| [`message`](../../../../../src-ts/runtime-executables/www/login.ts#L56) | text, error | elements.statusNode.classList.toggle |
| [`closeForms`](../../../../../src-ts/runtime-executables/www/login.ts#L61) | – | elements.toggle.setAttribute |
| [`requestStatus`](../../../../../src-ts/runtime-executables/www/login.ts#L69) | – | Array.isArray, JSON.parse, String, bytes.set, controller.abort, data.capabilities.every, fetch, parts.push, reader.read, reader.releaseLock, response.body?.getReader, response.headers.get, window.clearTimeout, window.setTimeout |
| [`returnTarget`](../../../../../src-ts/runtime-executables/www/login.ts#L105) | status | allowed, canonical.endsWith, canonical.slice, path.endsWith, path.slice, requested.startsWith, rootPath, setup.get, target.pathname.slice, target.pathname.startsWith, userPages.has |
| [`allowed`](../../../../../src-ts/runtime-executables/www/login.ts#L110) | cap | capabilities.includes |
| [`centralTarget`](../../../../../src-ts/runtime-executables/www/login.ts#L141) | value | value.startsWith |
| [`render`](../../../../../src-ts/runtime-executables/www/login.ts#L151) | status | centralTarget, closeForms, elements.userInput.focus, framed, message, returnTarget, secureBrowser, window.location.replace |
| [`refresh`](../../../../../src-ts/runtime-executables/www/login.ts#L174) | – | closeForms, message, render, requestStatus |
| [`setBusy`](../../../../../src-ts/runtime-executables/www/login.ts#L188) | active | Date.now, String, elements.form.setAttribute |
| [`submitLogin`](../../../../../src-ts/runtime-executables/www/login.ts#L196) | event | Date.now, JSON.stringify, Math.max, Math.min, Number, closeForms, elements.userInput.value.trim, event.preventDefault, fetch, framed, message, render, requestStatus, response.headers.get (weitere in der Quelle) |
