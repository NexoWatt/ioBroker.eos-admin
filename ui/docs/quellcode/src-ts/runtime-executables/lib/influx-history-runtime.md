# src-ts/runtime-executables/lib/influx-history-runtime.ts

Historisiert ausschließlich ausdrücklich registrierte EOS-Zeitreihen über direkte InfluxDB-2- oder geschützte PostgreSQL-Verbindungen.

**Daten und Wirkung:** Übernimmt bestätigte State-Schreibvorgänge mit Originalzeit; begrenzt Warteschlangen, Leseparallelität und Laufzeiten ohne die EMS-Regelung auf Netzwerkantworten warten zu lassen.

**Bei Änderungen:** Betriebsartwechsel, Schlüsselverlust, verzögerte Antworten, Überlauf, Abbruch und getrennte Lese-/Schreibfehler prüfen; keine Lücken mit Nullwerten füllen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./influx-direct` | [src-ts/runtime-executables/lib/influx-direct.ts](../../../../../src-ts/runtime-executables/lib/influx-direct.ts) |
| `./postgres-history` | [src-ts/runtime-executables/lib/postgres-history.ts](../../../../../src-ts/runtime-executables/lib/postgres-history.ts) |
| `node:perf_hooks` | Node-Bordmittel oder externe Paketabhängigkeit. |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`safeCode`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L33) | error, fallback | – |
| [`InfluxHistoryRuntime.constructor`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L66) | namespace, factory, postgresFactory, ownerNamespace | – |
| [`InfluxHistoryRuntime.code`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L67) | suffix | – |
| [`InfluxHistoryRuntime.isProvisioned`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L68) | – | – |
| [`InfluxHistoryRuntime.configure`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L70) | history | JSON.stringify, Object.assign, client.check, safeCode, this.code, this.factory, this.postgresFactory, this.registrations.values, this.stopGeneration |
| [`InfluxHistoryRuntime.register`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L96) | localId, changesOnly | id.trim, localId.startsWith, this.registrations.get, this.registrations.set |
| [`InfluxHistoryRuntime.legacyRecording`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L105) | localId, active | localId.startsWith, this.legacyRecordings.add, this.legacyRecordings.delete, this.registrations.has |
| [`InfluxHistoryRuntime.capture`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L111) | localId, state, ack | Date.now, Number.isFinite, Number.isSafeInteger, localId.startsWith, this.registrations.has |
| [`InfluxHistoryRuntime.commit`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L126) | captured | Buffer.byteLength, JSON.stringify, this.code, this.queue.push, this.registrations.get, this.schedule |
| [`InfluxHistoryRuntime.query`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L138) | id, options | Object.assign, Promise.reject, this.code |
| [`InfluxHistoryRuntime.status`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L150) | – | – |
| [`InfluxHistoryRuntime.close`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L155) | – | this.stopGeneration |
| [`InfluxHistoryRuntime.drainAndClose`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L157) | timeoutMs | Math.max, Math.min, Promise.resolve, performance.now, setTimeout, this.cancelQueuedReads, this.close, this.schedule |
| [`InfluxHistoryRuntime.cancelQueuedReads`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L169) | – | Object.assign, clearTimeout, job.reject, this.code |
| [`InfluxHistoryRuntime.stopGeneration`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L173) | – | clearTimeout, this.cancelQueuedReads, this.client?.close, this.finishDrain |
| [`InfluxHistoryRuntime.drainReads`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L182) | – | Object.assign, clearTimeout, client.query, job.reject, performance.now, this.code, this.reads.shift |
| [`InfluxHistoryRuntime.schedule`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L202) | – | setTimeout, this.timer.unref |
| [`InfluxHistoryRuntime.flush`](../../../../../src-ts/runtime-executables/lib/influx-history-runtime.ts#L207) | – | Date.now, Math.max, batch.push, client.write, items.every, items.push, performance.now, safeCode, this.close, this.code, this.queue.at, this.queue.shift, this.queue.unshift, this.registrations.get (weitere in der Quelle) |
