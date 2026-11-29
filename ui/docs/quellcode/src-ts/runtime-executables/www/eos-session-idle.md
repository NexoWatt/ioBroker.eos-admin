# src-ts/runtime-executables/www/eos-session-idle.ts

Meldet echte Bedienung an die gemeinsame EOS-Sitzungsgrenze und

**Daten und Wirkung:** Gleichursprüngliches Status-GET und CSRF-geschütztes POST;

**Bei Änderungen:** letzte Eingabe, ruhende Tabs, Schlaffunktion, Offline-Rückkehr, BFCache,

[Originalquelle](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`now`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L50) | – | performance.now |
| [`clear`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L51) | timer | clearTimeout |
| [`readJson`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L54) | response | JSON.parse, decoder.decode, reader.cancel, reader.read, response.body?.getReader, response.headers.get |
| [`validate`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L73) | value | Number, Number.isFinite |
| [`privacyLock`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L92) | – | document.body.appendChild, document.createElement, document.documentElement.classList.add, document.getElementById, document.head.appendChild, gate.setAttribute |
| [`unlock`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L105) | – | document.documentElement.classList.remove, document.getElementById |
| [`login`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L109) | – | channel?.close, clear, encodeURIComponent, observer?.disconnect, privacyLock, window.location.replace, window.top.location.replace |
| [`scheduleExpiry`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L126) | – | Math.max, clear, now, setTimeout |
| [`accept`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L134) | status, started | clear, login, now, scheduleExpiry, setTimeout, unlock |
| [`synchronize`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L156) | kind | Promise.resolve, now, privacyLock, setTimeout |
| [`scheduleActivity`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L203) | – | Math.max, clear, now, setTimeout |
| [`interaction`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L211) | event | now, privacyLock, scheduleActivity, synchronize |
| [`observeDocument`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L222) | target | observedDocuments.add, observedDocuments.has, target.addEventListener |
| [`scanFrames`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L233) | – | Array.from, bind, document.querySelectorAll, frame.addEventListener, observedFrames.add, observedFrames.has |
| [`bind`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L237) | – | observeDocument |
| [`recheck`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L248) | – | now, privacyLock, synchronize |
