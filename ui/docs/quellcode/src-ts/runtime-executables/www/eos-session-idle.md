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
| [`validate`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L73) | value | Number, Number.isFinite, Number.isSafeInteger |
| [`privacyLock`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L94) | – | document.body.appendChild, document.createElement, document.documentElement.classList.add, document.getElementById, document.head.appendChild, gate.setAttribute |
| [`unlock`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L107) | – | document.documentElement.classList.remove, document.getElementById |
| [`login`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L111) | – | channel?.close, clear, encodeURIComponent, observer?.disconnect, privacyLock, window.location.replace, window.top.location.replace |
| [`scheduleExpiry`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L128) | – | Math.max, clear, now, setTimeout |
| [`accept`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L136) | status, started | clear, login, now, scheduleExpiry, setTimeout, unlock |
| [`synchronize`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L158) | kind | Promise.resolve, now, privacyLock, setTimeout |
| [`scheduleActivity`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L205) | – | Math.max, clear, now, setTimeout, synchronize |
| [`interaction`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L214) | event | now, privacyLock, scheduleActivity, synchronize |
| [`observeDocument`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L225) | target | observedDocuments.add, observedDocuments.has, target.addEventListener |
| [`scanFrames`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L235) | – | current.querySelectorAll, documents.push, frame.addEventListener, frames.item, observeDocument, observedFrames.add, observedFrames.has, observer?.disconnect, observer?.observe |
| [`isElement`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L257) | node | – |
| [`containsFrame`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L258) | nodes | isElement, node.querySelector |
| [`recheck`](../../../../../src-ts/runtime-executables/www/eos-session-idle.ts#L269) | – | now, privacyLock, synchronize |
