# src-ts/runtime-executables/www/dashboard-lp-status.ts

Übersetzt Ladepunkt-Diagnosen und Betriebszustände in die Kundenanzeige des Dashboards.

**Daten und Wirkung:** Verbindet die in dieser Datei sichtbaren Browser-Eingaben, Anzeigeelemente und API-/Hilfsaufrufe. Der Backend-Pfad entscheidet weiterhin über Berechtigungen und zulässige Schreibwirkungen.

**Bei Änderungen:** DOM-/API-Verträge und Rollenrechte mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`locale`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L218) | – | String, tag.startsWith |
| [`localeTag`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L224) | – | String, locale |
| [`text`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L229) | key, values | Object.entries, String, locale, output.replaceAll |
| [`pluralSuffix`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L236) | count | locale |
| [`record`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L241) | value | Array.isArray, JSON.parse, value.trim |
| [`bool`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L252) | value, fallback | – |
| [`number`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L256) | value, fallback | Number, Number.isFinite |
| [`string`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L261) | value, fallback | String |
| [`power`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L267) | value | Math.max, Math.round, kilowattFormat.format, localeTag, number |
| [`mode`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L280) | value | locale, string |
| [`time`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L289) | value | localeTag, number |
| [`reasonText`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L299) | rawReason, fallbackKey | raw.replace, raw.toUpperCase, readable.charAt, readable.slice, string, text |
| [`limiterKey`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L320) | limiter, reason | string, token.includes |
| [`rawValue`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L341) | row, key, fallback | Object.prototype.hasOwnProperty.call |
| [`readAudit`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L347) | value | record |
| [`reportTime`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L360) | value, now | Number.isFinite |
| [`usableState`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L364) | state, now | reportTime |
| [`collect`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L369) | getter, displayMaxAgeMs | Array.from, Array.isArray, Date.now, Math.max, Number.isFinite, Number.isSafeInteger, Object.keys, auditBySafe.get, auditBySafe.keys, auditBySafe.set, bool, directSafes.add, getter, key.endsWith (weitere in der Quelle) |
| [`read`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L397) | key, fallback, auditField | Object.hasOwn, getter, reportTime, usableState |
| [`build`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L492) | getter, displayMaxAgeMs | Math.max, collect, getter, items.every, items.filter, number, pluralSuffix, record, rows.map, string, text |
| [`render`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L623) | getter, evcsAvailable, displayMaxAgeMs, statusOnly | block.classList.toggle, build, copy.append, detailsLink.classList.toggle, detailsLink.removeAttribute, detailsLink.setAttribute, document.createElement, document.getElementById, dot.setAttribute, list.appendChild, power, previous.items.every, renderedStatus.get, renderedStatus.set (weitere in der Quelle) |
| [`build`](../../../../../src-ts/runtime-executables/www/dashboard-lp-status.ts#L684) | values | build |
