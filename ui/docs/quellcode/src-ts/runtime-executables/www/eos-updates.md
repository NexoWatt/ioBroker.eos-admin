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
| [`validSelection`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L18) | value | Object.hasOwn |
| [`systemActive`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L37) | state | – |
| [`validState`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L38) | state | Object.hasOwn |
| [`decodeSummary`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L39) | data | count, epoch, parts.join, parts.push, record, validState |
| [`count`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L40) | n | Number.isSafeInteger |
| [`record`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L68) | value | Array.isArray |
| [`safeVersion`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L69) | value | versionPattern.test |
| [`epoch`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L70) | value | Number.isSafeInteger |
| [`decode`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L71) | value | decodeSummary, epoch, record, safeVersion, states.has |
| [`authenticatedCsrf`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L86) | action, signal | action.startsWith, fetch, record, response.json |
| [`requestData`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L95) | action, signal, body, dispatched | JSON.stringify, authenticatedCsrf, dispatched, fetch, response.json |
| [`hex`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L142) | buffer | Array.from |
| [`secureCrypto`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L143) | – | – |
| [`validKey`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L149) | key, usage | key.usages.includes |
| [`storedKeys`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L155) | signal, create | db.close, record, signal.throwIfAborted, validKey |
| [`stop`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L160) | – | reject, signal.removeEventListener |
| [`stop`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L184) | – | reject, tx.abort |
| [`signApproval`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L197) | nonce, action, rows, signal | JSON.stringify, crypto.sign, crypto.verify, hex, secureCrypto, signal.throwIfAborted, storedKeys |
| [`decodeSystem`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L208) | data, starting, selection | Array.isArray, Object.hasOwn, data.packages.map, epoch, record, safeVersion |
| [`bindSystemUpdates`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L259) | eosBusy, readingStatus, refresh, follow | cancel.addEventListener, check.addEventListener, element, keyCopy.addEventListener, keyCreate.addEventListener, keyShow.addEventListener, observe, review.addEventListener, selection.addEventListener, start.addEventListener, updateIndex.addEventListener, window.addEventListener |
| [`element`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L260) | id | document.getElementById |
| [`message`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L284) | text, error | String |
| [`render`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L288) | – | Date.now, eosBusy, message, readingStatus, validSelection |
| [`show`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L306) | view | message, view.lines.join |
| [`resetKeyView`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L330) | – | – |
| [`displayKey`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L335) | create | Object.hasOwn, authenticatedCsrf, clearTimeout, crypto.exportKey, crypto.generateKey, eosBusy, hex, publicKeyPattern.test, refresh, render, resetKeyView, secureCrypto, setTimeout, storedKeys |
| [`copyKey`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L377) | – | publicKeyPattern.test, window.navigator.clipboard.writeText |
| [`run`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L387) | action | Object.hasOwn, Object.keys, clearTimeout, decodeSystem, ensureCurrent, eosBusy, follow, message, readingStatus, record, refresh, render, requestData, setTimeout (weitere in der Quelle) |
| [`ensureCurrent`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L402) | – | Date.now, eosBusy |
| [`clear`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L472) | – | clearTimeout, keys.removeAttribute, message, render, resetKeyView, running?.abort |
| [`observe`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L497) | – | observer.observe |
| [`setSummary`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L505) | summary | message, systemActive |
| [`busy`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L525) | – | – |
| [`pending`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L525) | – | – |
| [`start`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L527) | – | bindSystemUpdates, cancel?.addEventListener, check?.addEventListener, confirmStart?.addEventListener, document.addEventListener, document.getElementById, document.querySelector, gear?.getAttribute, load, prepare?.addEventListener, window.addEventListener |
| [`show`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L590) | message, error | String, document.documentElement.classList.toggle |
| [`accept`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L598) | received, fromStatus | Date.now, system?.setSummary, systemActive |
| [`planReady`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L626) | – | Date.now |
| [`render`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L629) | – | alerts.join, badge.setAttribute, badge?.remove, document.createElement, document.getElementById, gear.appendChild, gear.setAttribute, planReady, show, system?.busy, system?.render |
| [`schedule`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L674) | – | Date.now, Math.min, clearTimeout, setTimeout |
| [`errorMessage`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L683) | error | Math.min, confirm.close, render, show |
| [`call`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L702) | action, body, dispatched | clearTimeout, decode, requestData, setTimeout |
| [`load`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L713) | – | accept, call, confirm.close, errorMessage, render, schedule, system.setSummary, system?.busy, system?.pending |
| [`action`](../../../../../src-ts/runtime-executables/www/eos-updates.ts#L735) | kind | accept, call, confirm.close, confirm.showModal, errorMessage, planReady, render, schedule, show, system?.busy |
