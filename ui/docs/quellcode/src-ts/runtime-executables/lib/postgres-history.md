# src-ts/runtime-executables/lib/postgres-history.ts

Schreibt historische Messpunkte in das lokale PostgreSQL-System und liest Zeitreihen für Diagramme und Exporte.

**Daten und Wirkung:** Lädt das geschützte Verbindungsprofil, prüft TLS und führt parametrisierte Lese- und Schreibabfragen mit begrenzter Laufzeit und Datenmenge aus.

**Bei Änderungen:** Zeitfenster, Mengenbegrenzungen, Parallelität und den Abbau von Verbindungen bei Abbruch oder Zeitüberschreitung prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/postgres-history.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:fs` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:fs/promises` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:path` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:crypto` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:tls` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:perf_hooks` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `pg` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./influx-direct` | [src-ts/runtime-executables/lib/influx-direct.ts](../../../../../src-ts/runtime-executables/lib/influx-direct.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/influx-history-runtime.ts](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`fail`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L35) | code | Object.assign |
| [`record`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L36) | v | Array.isArray |
| [`identifier`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L37) | value | fail, value.trim |
| [`instance`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L41) | namespace | fail |
| [`readProtectedPostgresFile`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L48) | path, maximum, secret | Buffer.byteLength, dirname, fail, file.close, file.readFile, file.stat, lstat, open, path.startsWith, stat.isDirectory, stat.isFile, stat.isSymbolicLink |
| [`validatePostgresProfile`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L63) | value, namespace | fail, instance, record |
| [`loadPostgresProfile`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L75) | namespace | Date.now, Date.parse, JSON.parse, code.startsWith, fail, instance, readProtectedPostgresFile, record, validatePostgresProfile |
| [`postgresPoolConfig`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L92) | connection | – |
| [`checkServerIdentity`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L99) | _hostname, cert | checkServerIdentity |
| [`postgresError`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L103) | error | String, fail, record |
| [`buildPostgresHistoryQuery`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L116) | id, options | Math.ceil, Math.floor, Math.max, Math.min, Number.isSafeInteger, fail, functions.get, identifier, values.push |
| [`buildPostgresWrite`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L146) | points | Array.isArray, Buffer.byteLength, Date.now, JSON.stringify, Number.isFinite, Number.isSafeInteger, fail, identifier, rows.join, unique.set, unique.values |
| [`parseRows`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L167) | rows, options | Math.ceil, Math.max, fail, rows.map |
| [`PostgresHistoryClient.constructor`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L197) | namespace, loader, poolFactory | instance |
| [`PostgresHistoryClient.initialize`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L199) | – | fail, this.loader |
| [`PostgresHistoryClient.run`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L212) | query, timeoutMs | Math.min, Number.isFinite, Promise.reject, fail, performance.now |
| [`finish`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L220) | error, rows | clearTimeout, client.release, postgresError, reject, resolve, this.active.delete, this.cancellers.delete |
| [`cancel`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L225) | – | fail, finish |
| [`PostgresHistoryClient.query`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L235) | id, options, timeoutMs | Math.min, buildPostgresHistoryQuery, fail, parseRows, performance.now, this.run |
| [`PostgresHistoryClient.write`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L241) | points, timeoutMs | buildPostgresWrite, this.run |
| [`PostgresHistoryClient.check`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L242) | – | this.run |
| [`PostgresHistoryClient.close`](../../../../../src-ts/runtime-executables/lib/postgres-history.ts#L246) | – | cancel, pool.end |
