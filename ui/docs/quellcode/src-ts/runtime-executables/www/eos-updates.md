# src-ts/runtime-executables/www/eos-updates.ts

Zeigt EOS-Versionen und separat für Administratoren manuell bestätigte APT-Updates.

**Daten und Wirkung:** Liest ausschließlich die begrenzte EOS-Update-API; ein Start benötigt eine aktuelle Sitzung, CSRF und den serverseitig geprüften Plan. Ein unbestätigter Start wird nie automatisch wiederholt.

**Bei Änderungen:** Verbindungsabbruch, abgelaufene Sitzung, verworfene Pläne und bestätigte Zielversion getrennt testen; niemals Browserwerte als Installationsfreigabe behandeln.

[Originalquelle](../../../../../src-ts/runtime-executables/www/eos-updates.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`record`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L23) | value | Array.isArray |
| [`safeVersion`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L24) | value | versionPattern.test |
| [`epoch`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L25) | value | Number.isSafeInteger |
| [`decode`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L26) | value | epoch, record, safeVersion, states.has |
| [`requestData`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L40) | action, signal, body, dispatched | JSON.stringify, action.startsWith, dispatched, fetch, record, response.json |
| [`decodeSystem`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L80) | data, starting | Array.isArray, Object.hasOwn, data.packages.map, epoch, record, safeVersion |
| [`bindSystemUpdates`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L113) | eosBusy, refresh | cancel.addEventListener, check.addEventListener, element, observe, review.addEventListener, start.addEventListener, window.addEventListener |
| [`element`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L114) | id | document.getElementById |
| [`message`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L126) | text, error | String |
| [`render`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L130) | – | Date.now, eosBusy, message |
| [`show`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L142) | view | message, view.lines.join |
| [`run`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L159) | starting | clearTimeout, decodeSystem, eosBusy, message, refresh, render, requestData, setTimeout, show |
| [`clear`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L196) | – | clearTimeout, message, render, running?.abort |
| [`observe`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L210) | – | observer.observe |
| [`busy`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L218) | – | – |
| [`start`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L220) | – | bindSystemUpdates, cancel?.addEventListener, check?.addEventListener, confirmStart?.addEventListener, document.addEventListener, document.getElementById, document.querySelector, gear?.getAttribute, load, prepare?.addEventListener, window.addEventListener |
| [`show`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L276) | message, error | String, document.documentElement.classList.toggle |
| [`accept`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L284) | received | Date.now |
| [`planReady`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L306) | – | Date.now |
| [`render`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L309) | – | badge.setAttribute, badge?.remove, document.createElement, gear.appendChild, gear.setAttribute, planReady, show, system?.busy, system?.render |
| [`schedule`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L342) | – | Math.min, clearTimeout, setTimeout |
| [`errorMessage`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L350) | error | Math.min, confirm.close, render, show |
| [`call`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L369) | action, body, dispatched | clearTimeout, decode, requestData, setTimeout |
| [`load`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L380) | – | accept, call, confirm.close, errorMessage, render, schedule |
| [`action`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L396) | kind | accept, call, confirm.close, confirm.showModal, errorMessage, planReady, render, schedule, show, system?.busy |
