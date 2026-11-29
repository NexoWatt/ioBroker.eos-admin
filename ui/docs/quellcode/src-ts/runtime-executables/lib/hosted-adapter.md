# src-ts/runtime-executables/lib/hosted-adapter.ts

Bindet die eingebettete UI an EOS und bewahrt bei bestätigter Migration den alten Datenpunkt-Namespace.

**Daten und Wirkung:** Eine Adapterinstanz, unveränderte History-/Alias-IDs, zentraler Lizenz-/Schreibschutz, begrenzt erfasste Host-Schreibaufträge und verschlüsselte Konfiguration.

**Bei Änderungen:** Namespace-, Credential-, Lizenz- und Schreibschutz sowie die Migrations- und HTTP-Regressionsprüfungen erhalten.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:module` | Node-Bordmittel oder externe Paketabhängigkeit. |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/eos-presentation.ts](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L42) | value | Array.isArray |
| [`clone`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L43) | value | JSON.parse, JSON.stringify |
| [`merge`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L44) | base, overlay | FORBIDDEN_KEYS.has, Object.entries, Reflect.get, Reflect.set, clone, merge, record |
| [`retainedNamespace`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L55) | owner | record |
| [`thenable`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L77) | value | Reflect.get |
| [`HostedAdapter.constructor`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L92) | { owner, bridge } | Number, Object.defineProperties, merge, namespace.split, retainedNamespace |
| [`get`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L108) | target, key, receiver | GUARDED_WRITES.has, LOCAL_METHODS.get, Reflect.get, Reflect.has, bound.get, bound.has, bound.set, value.bind |
| [`HostedAdapter.stopStateWrites`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L137) | – | Promise.all |
| [`HostedAdapter.beginHostWrite`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L143) | – | this._bridge.canWrite, this.pendingHostWrites.add |
| [`complete`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L146) | – | – |
| [`HostedAdapter.writeAsync`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L158) | method, id, args | Promise.reject, returned.then, thenable, this.beginHostWrite |
| [`HostedAdapter.writeCallback`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L171) | method, id, args | Promise.resolve, complete, confirm, deniedWrite, forwarded.at, forwarded.pop, forwarded.push, thenable, this.beginHostWrite |
| [`confirm`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L183) | – | complete |
| [`completedCallback`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L186) | this, result | Reflect.apply, confirm |
| [`returnedDone`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L197) | – | confirm |
| [`HostedAdapter.ownsLocalNamespace`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L207) | – | retainedNamespace |
| [`HostedAdapter.publishAdminOverviewJson`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L210) | id, json | complete, key.endsWith, this._owner.setForeignObjectNotExistsAsync, this.adminOverviewObjects.delete, this.adminOverviewObjects.get, this.adminOverviewObjects.set, this.beginHostWrite, this.setForeignStateAsync |
| [`HostedAdapter.getForeignObjectAsync`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L234) | id, args | merge, this._owner.getForeignObjectAsync |
| [`HostedAdapter.setForeignObjectAsync`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L240) | id, object, args | clone, merge, record, this._owner.eosMigration.saveUi, this._owner.getForeignObjectAsync, this._owner.setForeignObjectAsync |
| [`HostedAdapter.setForeignStateAsync`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L252) | id, args | this.writeAsync |
| [`HostedAdapter.setForeignStateChangedAsync`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L255) | id, args | this.writeAsync |
| [`HostedAdapter.setForeignStateChanged`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L258) | id, args | this.writeCallback |
| [`HostedAdapter.setForeignState`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L261) | id, args | this.writeCallback |
| [`deniedWrite`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L265) | args, error | Reflect.apply, args.at |
| [`centralLicenseSnapshot`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L271) | bridge | Array.isArray, Number.isInteger, bridge.getLicense, record, state.features.filter |
| [`centralAccess`](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts#L297) | bridge, req | Array.isArray, ROLE_CAPABILITIES.get, ROLE_CAPABILITIES.has, bridge.resolveAccess, record, requested.filter |
