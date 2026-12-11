# src-ts/runtime-executables/lib/ocpp-auto-discovery.ts

Registrierte native OCPP21-Stationen automatisch und idempotent dem EMS zuordnen.

**Daten und Wirkung:** Prüft ausschließlich den veröffentlichten OCPP-Vertrag und erstellt

**Bei Änderungen:** Teilregistrierung, Parallel-Save, Neustart, Offline, manuelle Mappings,

[Originalquelle](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/engine.ts](../../../../../src-ts/runtime-executables/ems/engine.ts)
- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L24) | value | Array.isArray |
| [`text`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L25) | value, max | – |
| [`empty`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L26) | value | – |
| [`fail`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L27) | code | Object.assign |
| [`valueOf`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L28) | states, id | record |
| [`ocppStationRoot`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L34) | value | text |
| [`ocppRootInScope`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L47) | root, hostNamespace | ocppStationRoot, root.startsWith |
| [`ocppNamespace`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L52) | root | ocppStationRoot, root.lastIndexOf, root.slice |
| [`ocppDiscoveryPatterns`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L55) | hostNamespace | – |
| [`collectOcppStations`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L94) | objectInput, stateInput, hostNamespace | Array.isArray, JSON.parse, Number, Object.keys, connectors.set, connectors.values, count, fail, id.slice, id.startsWith, keys.filter, missing.push, ocppNamespace, record (weitere in der Quelle) |
| [`count`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L100) | value | Number.isInteger |
| [`filterOcppDiscoverySources`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L152) | stations, sourceInput, hostNamespace | Array.isArray, fail, id.slice, namespaces.add, record, stations.filter, text |
| [`selectedPowerId`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L174) | row | text |
| [`rootsOf`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L177) | row | ID_FIELDS.map, ocppStationRoot, record |
| [`excludedRoots`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L184) | configInput | Array.isArray, fail, input.some, record |
| [`prepareOcppDiscoveryExclusions`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L197) | previousInput, nextInput | excludedRoots, exclusions.add, exclusions.delete, fail, next.has, rowsOf |
| [`rowsOf`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L198) | value | Array.isArray, fail, record, rows.map, rows.some |
| [`normalizeOcppDiscovery`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L214) | value | Array.isArray, String, count, input.connectors.slice, ocppStationRoot, record, text |
| [`count`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L219) | item | Number.isInteger |
| [`isStationMeterAlias`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L229) | id, kind | – |
| [`knownAliasEquivalent`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L236) | field, current, canonical, root | canonical.slice, id.startsWith, id.toLowerCase, isStationMeterAlias, ocppStationRoot, text |
| [`planOcppDiscovery`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L252) | configInput, stations, options | Array.isArray, JSON.stringify, Math.max, Math.min, Number.isInteger, Object.entries, empty, excludedRoots, exclusions.has, fail, knownAliasEquivalent, original.map, original.some, record (weitere in der Quelle) |
| [`OcppAutoDiscovery.constructor`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L335) | options | – |
| [`OcppAutoDiscovery.status`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L336) | – | this.view.stations.map |
| [`OcppAutoDiscovery.start`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L337) | – | setInterval, this.options.subscribe, this.options.warn, this.poll.unref, this.readBounded, this.refresh |
| [`OcppAutoDiscovery.onStateChange`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L346) | id, state | JSON.stringify, META.has, Number.isFinite, id.slice, id.startsWith, ocppRootInScope, ocppStationRoot, record, this.metadata.get, this.metadata.set, this.request |
| [`OcppAutoDiscovery.request`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L357) | – | setTimeout, this.timer.unref |
| [`OcppAutoDiscovery.refresh`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L364) | – | this.drain, this.request |
| [`OcppAutoDiscovery.readBounded`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L372) | operation | Promise.race, clearTimeout |
| [`OcppAutoDiscovery.drain`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L378) | – | Date.now, Promise.all, Promise.resolve, collectOcppStations, filterOcppDiscoverySources, setTimeout, this.options.canRun, this.options.readMetadata, this.options.readObjects, this.options.readSources, this.options.reconcile, this.options.warn, this.readBounded, this.timer.unref |
| [`OcppAutoDiscovery.stop`](../../../../../src-ts/runtime-executables/lib/ocpp-auto-discovery.ts#L406) | – | clearInterval, clearTimeout, this.metadata.clear |
