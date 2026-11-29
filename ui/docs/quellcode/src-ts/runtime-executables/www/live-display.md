# src-ts/runtime-executables/www/live-display.ts

Validiert ausschließlich sichtbare LIVE-Messwerte und Betriebsstatus.

**Daten und Wirkung:** Liest lokale Snapshot-Werte ohne API-/Schreibwirkung. Fehlend,

**Bei Änderungen:** Null, konstant bestätigte Werte, Zukunftszeit und Ausfälle prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/www/live-display.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/notification-mail.ts](../../../../../src-ts/runtime-executables/lib/notification-mail.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`record`](../../../../../src-ts/runtime-executables/www/live-display.ts#L19) | value | Array.isArray |
| [`entry`](../../../../../src-ts/runtime-executables/www/live-display.ts#L20) | snapshot, key | Object.hasOwn, Reflect.get, record |
| [`number`](../../../../../src-ts/runtime-executables/www/live-display.ts#L25) | value | Number, Number.isFinite, text.charAt, value.trim |
| [`current`](../../../../../src-ts/runtime-executables/www/live-display.ts#L42) | row, now, maxAge, online | number |
| [`read`](../../../../../src-ts/runtime-executables/www/live-display.ts#L47) | snapshot, key, now, maxAge, online | current, entry, number |
| [`buildingQuality`](../../../../../src-ts/runtime-executables/www/live-display.ts#L51) | snapshot, now, maxAge, online, mapped | current, entry, freshQuality.replace, freshQuality?.startsWith, number |
| [`farm`](../../../../../src-ts/runtime-executables/www/live-display.ts#L79) | snapshot, now, online | JSON.parse, Number.isInteger, current, entry, number, record |
| [`finite`](../../../../../src-ts/runtime-executables/www/live-display.ts#L102) | value | Number.isFinite |
| [`stamp`](../../../../../src-ts/runtime-executables/www/live-display.ts#L103) | value | Number.isSafeInteger, finite |
| [`compareFarmPower`](../../../../../src-ts/runtime-executables/www/live-display.ts#L105) | targetW, measuredW, commandAt, sampledAt, validUntil, now, domain | Math.abs, Math.min, finite |
| [`farmKey`](../../../../../src-ts/runtime-executables/www/live-display.ts#L114) | row | record, row.dispatchKey.trim |
| [`farmPowerComparison`](../../../../../src-ts/runtime-executables/www/live-display.ts#L119) | row, now | Math.abs, farmKey, finite, record, stamp |
| [`farmWarnings`](../../../../../src-ts/runtime-executables/www/live-display.ts#L135) | state, now | Array.isArray, JSON.parse, candidates.filter, candidates.push, confirmed, duplicates.add, farmCandidates.get, farmCandidates.set, farmKey, farmPowerComparison, record, result.push, row.name.trim, seen.add (weitere in der Quelle) |
| [`farmWarningChanged`](../../../../../src-ts/runtime-executables/www/live-display.ts#L168) | before, after, now | a.some, farmWarnings |
| [`confirmed`](../../../../../src-ts/runtime-executables/www/live-display.ts#L183) | row, now, maxAge | current |
| [`reportIssue`](../../../../../src-ts/runtime-executables/www/live-display.ts#L191) | row, now, isHeartbeat | Math.min, number, record |
| [`reportChanged`](../../../../../src-ts/runtime-executables/www/live-display.ts#L206) | previous, next, now, isHeartbeat | record, reportIssue |
| [`status`](../../../../../src-ts/runtime-executables/www/live-display.ts#L211) | snapshot, online, now, gridMaxAge | Object.hasOwn, confirmed, entry, number, record, reportIssue |
| [`validIds`](../../../../../src-ts/runtime-executables/www/live-display.ts#L234) | value | Array.isArray, value.every |
| [`processHealth`](../../../../../src-ts/runtime-executables/www/live-display.ts#L239) | snapshot, now | Number.isFinite, Number.isSafeInteger, failed.some, processIds.filter, record, validIds, waiting.some |
| [`operatingStatus`](../../../../../src-ts/runtime-executables/www/live-display.ts#L253) | health, connection, chargeModel, safetyStop, p14Fallback, processes | processes?.paused.includes, processes?.waiting.includes |
| [`dashboardStatus`](../../../../../src-ts/runtime-executables/www/live-display.ts#L284) | health, connection, chargeModel, safetyStop, p14Fallback, processSnapshot, now, farmState | Array.isArray, Date.now, Number.isSafeInteger, farmWarnings, item.name.trim, names.push, operatingStatus, processHealth, record |
