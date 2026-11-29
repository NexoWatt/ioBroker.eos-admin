# src-ts/runtime-executables/www/smarthome-setup.ts

Lokale Auswahl, kompakte Listen, Aktionsmenüs und transaktionale Formularfenster.

**Daten und Wirkung:** Textbasierte Darstellung sowie begrenztes Lesen der Erkennung.

**Bei Änderungen:** Menüebenen, Fokus, Abbruch, Entwurfsgrenzen, Antwortlimits und Pagination prüfen. */

[Originalquelle](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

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
| [`bindActionMenus`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L51) | – | Array.from, document.addEventListener, document.querySelectorAll, menu.addEventListener |
| [`closeOthers`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L54) | keep | – |
| [`record`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L77) | value | Array.isArray |
| [`text`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L78) | value, fallback | value.slice |
| [`rows`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L79) | value | Array.isArray, value.filter |
| [`id`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L80) | value | – |
| [`cloneConfig`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L81) | value | JSON.parse, JSON.stringify, Object.entries, record, seen.add, seen.has, stack.pop, stack.push |
| [`el`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L99) | tag, className, content | document.createElement |
| [`button`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L100) | label, callback, primary | el, node.addEventListener |
| [`selectField`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L101) | label, options, value, change | el, field.appendChild, select.addEventListener, select.appendChild |
| [`name`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L106) | row | text |
| [`typeLabel`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L108) | value | Object.hasOwn, text |
| [`filterText`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L141) | value | value.toLocaleLowerCase |
| [`discoveryMembership`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L142) | row | Array.isArray, categories.add, rows, supplied.includes, text |
| [`sourceInstance`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L163) | value | text |
| [`discoveryItems`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L167) | input | Array.isArray, discoveryMembership, id, input.slice, record, result.has, result.set, result.values, rows, sourceInstance |
| [`discoverySearchText`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L184) | item | discoveryFolders.filter, filterText, id, item.roomOptions.map, name, rows, text, typeLabel |
| [`mountSetup`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L199) | container, options | button, container.appendChild, container.replaceChildren, el, filters.appendChild, floorRow.appendChild, floors.map, floors.some, heading.appendChild, project.querySelector, record, render, roomRow.appendChild, roomSet (weitere in der Quelle) |
| [`roomSet`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L203) | – | rooms.filter |
| [`render`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L223) | – | button, devices.filter, el, id, info.appendChild, list.appendChild, list.replaceChildren, name, rooms.find, row.appendChild, search.value.trim, typeLabel |
| [`mountDetection`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L240) | container, options | actions.append, alias.addEventListener, aliases.append, button, configured.append, container.appendChild, container.querySelectorAll, container.replaceChildren, detectedRooms.set, discoveryFolders.find, discoveryFolders.map, discoveryItems, el, fields.appendChild (weitere in der Quelle) |
| [`eligible`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L245) | row | – |
| [`matching`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L352) | – | filterText, search.value.slice, suggestions.filter |
| [`resetPage`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L366) | – | render |
| [`refreshActions`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L367) | – | visiblePage.some |
| [`render`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L373) | – | Math.ceil, Math.max, Math.min, String, activeItems.slice, button, check.addEventListener, check.setAttribute, el, eligibleIds.has, entry.control.setAttribute, info.append, info.appendChild, item.folders.has (weitere in der Quelle) |
| [`openDialog`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L427) | options | button, cleanup, dialog.appendChild, dialog.focus, dialog.setAttribute, document.addEventListener, document.body.appendChild, el, footer.appendChild, header.appendChild, options.render, overlay.appendChild, status.setAttribute |
| [`nested`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L436) | – | Array.from, document.querySelectorAll |
| [`visibleInputs`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L437) | root | Array.from, root.querySelectorAll |
| [`cleanup`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L448) | cancelled | document.getElementById, document.removeEventListener, options.beforeClose, options.onCancel, overlay.remove, trigger.focus |
| [`keydown`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L466) | event | cleanup, event.preventDefault, event.stopPropagation, first.focus, last.focus, nested, nodes.at, scope.contains, scope.focus, visibleInputs |
| [`focusin`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L474) | event | child?.contains, dialog.contains, dialog.focus, nested |
| [`close`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L475) | – | cleanup |
| [`isOpen`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L475) | – | – |
| [`setError`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L475) | message | – |
| [`refresh`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L475) | – | Array.from, body.querySelectorAll, cleanup, fields.findIndex, options.render |
| [`readDetection`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L480) | force | Array.isArray, JSON.parse, Number, Number.isFinite, clearTimeout, controller.abort, decoder.decode, fetch, reader.cancel, reader.read, reader.releaseLock, record, response.body.getReader, response.headers.get (weitere in der Quelle) |
| [`hasDialog`](../../../../../src-ts/runtime-executables/www/smarthome-setup.ts#L498) | – | – |
