# src-ts/runtime-executables/www/customer-tariff.ts

Richtet den gemeinsamen Anlagentarif in den Kundeneinstellungen ein.

**Daten und Wirkung:** Schreibt ausschließlich geänderte Tarifparameter über die

**Bei Änderungen:** Quellwechsel, Pflichtfelder, Secret-Erhalt, Konflikte und

[Originalquelle](../../../../../src-ts/runtime-executables/www/customer-tariff.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`isRecord`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L30) | value | Array.isArray |
| [`ownValue`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L31) | value, key | Object.hasOwn, Reflect.get |
| [`text`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L32) | value, fallback | – |
| [`choices`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L33) | value | Array.isArray, value.slice |
| [`decode`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L42) | value | choices, isRecord |
| [`ConfigurationLoading.constructor`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L50) | – | super |
| [`retryDelay`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L52) | signal | – |
| [`abort`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L54) | – | reject, signal.removeEventListener, window.clearTimeout |
| [`request`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L60) | body, signal | AbortSignal.any, AbortSignal.timeout, JSON.stringify, decode, fetch, isRecord, response.json |
| [`initialize`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L75) | – | document.getElementById, element, form.addEventListener, input, panel.addEventListener, reload.addEventListener, select, synchronize, window.addEventListener |
| [`input`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L80) | id | document.getElementById |
| [`select`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L81) | id | document.getElementById |
| [`element`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L82) | id | document.getElementById |
| [`show`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L95) | message, error | String |
| [`setOptions`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L96) | target, items, selected, allowCurrent | document.createElement, items.some, supported.has, target.appendChild, target.replaceChildren |
| [`providerChoices`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L105) | – | setOptions, text, view.profiles.filter, view.providers.filter |
| [`secretKey`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L111) | – | – |
| [`mayKeepSecret`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L115) | key | – |
| [`visibility`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L122) | – | element, input, mayKeepSecret, secretKey, supported.has |
| [`values`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L144) | – | Number, Reflect.set, home.value.trim, input |
| [`patch`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L150) | – | Object.entries, Object.keys, Reflect.set, credential.value.trim, isRecord, ownValue, secretKey, values |
| [`controls`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L167) | – | – |
| [`render`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L168) | next | Number.isFinite, String, element, input, isRecord, ownValue, providerChoices, text, values, visibility |
| [`synchronize`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L186) | saving | Object.keys, controls, credential.value.trim, form.reportValidity, mayKeepSecret, patch, render, request, retryDelay, secretKey, show, supported.has, view.providers.some |
| [`cancelRead`](../../../../../src-ts/runtime-executables/www/customer-tariff.ts#L231) | – | controller.abort, controls |
