# src-ts/runtime-executables/lib/notification-policy.ts

Verwaltet Störungszustände, Versandintervalle, Entwarnungen und Wiederholschutz unabhängig vom SMTP-Transport.

**Daten und Wirkung:** Erhält Ereignisse und Zeitstempel; liefert versandfähige Gruppen sowie einen speicherbaren Status. Kritische Fehler werden bei Erkennung fällig, normale im 30-Minuten-Fenster, Hinweise/Erinnerungen täglich.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/notification-policy.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/notification-mail.ts](../../../../../src-ts/runtime-executables/lib/notification-mail.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`clean`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L21) | value | String |
| [`NotificationPolicy.constructor`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L28) | saved | Array.isArray, Number, String, saved.records.slice, saved.sent.filter |
| [`NotificationPolicy.setRecipient`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L42) | hash | this.records.clear |
| [`NotificationPolicy.observe`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L48) | events, now, categories, owns | categories.has, clean, event.id.startsWith, id.startsWith, owns, seen.add, seen.has, this.records.delete, this.records.get, this.records.keys, this.records.set |
| [`NotificationPolicy.quota`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L100) | now, test | this.sent.filter |
| [`NotificationPolicy.batch`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L109) | now, recovery, allowed | allowed, daily.push, daily.some, immediate.concat, immediate.push, immediate.some, immediate.sort, selected.map, this.quota |
| [`NotificationPolicy.reserve`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L148) | now, test | – |
| [`NotificationPolicy.complete`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L155) | batch, now, accepted | Math.min, batch.some, this.records.get, this.sent.push, this.sent.slice |
| [`NotificationPolicy.snapshot`](../../../../../src-ts/runtime-executables/lib/notification-policy.ts#L177) | – | Array.from, this.records.entries |
