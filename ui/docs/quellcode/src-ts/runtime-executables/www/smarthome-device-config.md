# src-ts/runtime-executables/www/smarthome-device-config.ts

Bearbeitet die vollständigen Bedienprofile samt manueller Datenpunktzuordnung.

**Daten und Wirkung:** Liest den geschützten lokalen Profilkatalog, filtert die

**Bei Änderungen:** Profilwechsel, manuelle Zuordnungen, unbekannte Felder, getrennte

[Originalquelle](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`record`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L119) | value | Array.isArray |
| [`scalarType`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L122) | value | – |
| [`normalizeWords`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L125) | value | value.normalize |
| [`signalFor`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L130) | profile, field | blindProfiles.has, field.slice, field.startsWith, field.toLowerCase, lightProfiles.has, statusSignals.get, temperatureProfiles.has |
| [`pickerHint`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L157) | profile, field, direction | signalFor |
| [`profileCandidate`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L165) | value, hint | dpId, genericRoles.has, hint.keywords.some, hint.roles.includes, hint.types.includes, hint.unit.normalize, normalizeWords, record, scalarType, temperatureUnits.has, unit.normalize, value.name.slice, value.role.trim, value.unit.trim |
| [`profileSearchQuery`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L186) | query, hint | hint.keywords.includes, normalizeWords |
| [`key`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L190) | value | forbidden.has |
| [`fieldKey`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L193) | value | forbidden.has |
| [`dpId`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L196) | value | value.trim |
| [`copyMapping`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L202) | value | Array.isArray, dpId, fieldKey, key, record, result.fields.push, seen.add, seen.has |
| [`validationError`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L222) | value, required | copyMapping, invalidEditors.delete, mapping.fields.some |
| [`profiles`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L231) | value | Array.isArray, record, value.profiles.map |
| [`fieldFor`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L250) | profile, name | fieldKey, name.slice, profile.fields.find |
| [`readCatalog`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L259) | – | Array.isArray, JSON.parse, clearTimeout, controller.abort, decoder.decode, fetch, profiles, reader.read, reader.releaseLock, record, response.body.getReader, setTimeout |
| [`load`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L289) | – | readCatalog |
| [`element`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L293) | tag, className, text | document.createElement |
| [`button`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L299) | label, callback | element, node.addEventListener |
| [`mount`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L305) | container, initial, options | container.appendChild, copyMapping, element, ensureLoaded, root.addEventListener, root.appendChild, status.setAttribute |
| [`commit`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L323) | next | copyMapping, options.onChange |
| [`render`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L329) | all | add.appendChild, all.find, button, content.appendChild, content.replaceChildren, controls.appendChild, day.setAttribute, element, extra.map, field.key.endsWith, fieldFor, fields.appendChild, filterRows.push, invalidEditors.delete (weitere in der Quelle) |
| [`addField`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L387) | name | commit, fieldFor, fieldKey, mapping.fields.some, render |
| [`matches`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L436) | – | – |
| [`matches`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L477) | – | mapping?.fields.find |
| [`start`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L487) | – | load |
| [`ensureLoaded`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L503) | – | start |
| [`loadCustomViews`](../../../../../src-ts/runtime-executables/www/smarthome-device-config.ts#L507) | – | load |
