# src-ts/runtime-executables/lib/smarthome-device-detection.ts

Überführt erkannte Geräte in prüfbare, vollständige Bedienzuordnungen.

**Daten und Wirkung:** Liest TypeDetector-Ausgaben und Objektmetadaten synchron;

**Bei Änderungen:** Pflichtslots, fremde Aliasgeschwister, mehrere Controls,

[Originalquelle](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:crypto` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:perf_hooks` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./smarthome-device-controls` | [src-ts/runtime-executables/lib/smarthome-device-controls.ts](../../../../../src-ts/runtime-executables/lib/smarthome-device-controls.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`DetectionError.constructor`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L32) | code | super |
| [`detectionNow`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L34) | – | performance.now |
| [`detectionSnapshot`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L38) | input | Array.isArray, Object.keys, keys.sort |
| [`DetectionScan.constructor`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L52) | options | this.now |
| [`DetectionScan.now`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L55) | – | detectionNow, this.options.now |
| [`DetectionScan.check`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L57) | kind, count | this.options.stopping |
| [`DetectionScan.read`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L63) | pending | pending.catch, this.check |
| [`failed`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L72) | error | cleanup, reject |
| [`aborted`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L75) | – | failed |
| [`cleanup`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L78) | – | clearTimeout, signal?.removeEventListener |
| [`row`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L126) | value | Array.isArray |
| [`text`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L127) | value | value.trim |
| [`list`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L128) | value | Array.isArray |
| [`parent`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L129) | id | Math.max, id.lastIndexOf, id.slice |
| [`mandatory`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L130) | state | – |
| [`digest`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L131) | value | JSON.stringify, createHash |
| [`stateObject`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L132) | objects, id | row |
| [`definitions`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L137) | profile | PROFILE_FIELDS.get |
| [`fieldDefinition`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L140) | fields, key | fields.find |
| [`keywordText`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L147) | value | value.slice |
| [`keywordName`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L151) | value | row, text |
| [`keywordLabel`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L155) | name, id | row, text |
| [`keywordMatch`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L168) | common, id, objects | BLIND_WORDS.test, CLIMATE_WORDS.test, COMMAND_WORDS.test, CONTACT_WORDS.test, DIMMER_WORDS.test, GENERIC_ROLES.has, HUMIDITY_WORDS.test, POSITION_WORDS.test, STATUS_WORDS.test, SWITCH_WORDS.test, TEMPERATURE_UNITS.has, families.filter, families.includes, families.push (weitere in der Quelle) |
| [`collectKeywordDetectionCandidates`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L207) | objects, keys, allowedRoots, coveredStateIds, scan | allowedRoots.has, coveredStateIds.has, keywordLabel, keywordMatch, normalizeDeviceControls, parent, scan.check, stateObject, text |
| [`keywordReviewSuggestion`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L241) | candidate | digest |
| [`suggestionCategories`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L248) | profile, states, objects, importable | DIAGNOSTIC_KEYS.has, Object.hasOwn, categories.add, keywordMatch, match.families.forEach, match.families.includes, stateObject, text |
| [`managedIdentity`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L282) | sourceId, control, objects | control.states.filter, primary.every, row, sourceId.startsWith, text |
| [`cleanControls`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L296) | input, objects | SAFE_KEY.test, candidates.find, definitions, digest, list, mandatory, output.push, owners.get, owners.set, parent, row, seen.add, seen.has, siblings.map (weitere in der Quelle) |
| [`getControlIdentity`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L335) | control | core.map, digest, list, row, states.filter, text |
| [`extendSuggestion`](../../../../../src-ts/runtime-executables/lib/smarthome-device-detection.ts#L344) | input, controlInput, objects | LEGACY_TYPES.has, Number.isFinite, cleanControls, controlId.slice, definitions, fieldDefinition, fields.map, fields.some, getControlIdentity, list, managedIdentity, mappings.get, mappings.set, mappings.values (weitere in der Quelle) |
