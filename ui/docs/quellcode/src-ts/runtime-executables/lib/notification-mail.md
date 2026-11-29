# src-ts/runtime-executables/lib/notification-mail.ts

Sammelt wichtige Anlagenstörungen und versendet freigegebene Meldungsgruppen über verschlüsselt gespeicherte SMTP-Konfiguration.

**Daten und Wirkung:** Liest Kundenfreigabe, Empfänger und Diagnose-States; nutzt NotificationPolicy für die Auswahl und Nodemailer für den TLS-Versand. Die Konfiguration liegt AES-GCM-verschlüsselt im Instanzdatenverzeichnis.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/notification-mail.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:fs/promises` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:path` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:crypto` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./notification-policy` | [src-ts/runtime-executables/lib/notification-policy.ts](../../../../../src-ts/runtime-executables/lib/notification-policy.ts) |
| `@iobroker/adapter-core` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `node:sqlite` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `nodemailer` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `../www/live-display` | [src-ts/runtime-executables/www/live-display.ts](../../../../../src-ts/runtime-executables/www/live-display.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`validAddress`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L23) | v | ADDRESS.test |
| [`safeId`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L24) | v | String |
| [`supervisedId`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L29) | namespaces, refs | crypto.createHash, found.add, ref.slice, ref.startsWith |
| [`wallboxRefs`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L54) | row | – |
| [`ocppRootRef`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L57) | row, namespace, reader | reader, root.slice |
| [`migrateIncident`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L70) | records, oldId, newId | Boolean, Math.max, records.delete, records.get, records.set |
| [`normalizeConfig`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L86) | input, previous | Number, Number.isInteger, String |
| [`smtpError`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L100) | error | String |
| [`NotificationMail.constructor`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L112) | adapter, options | normalizeConfig |
| [`NotificationMail.init`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L128) | – | this._load |
| [`NotificationMail._load`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L135) | – | crypto.createHash, fs.mkdir, require, this.adapter.getForeignObjectAsync, this.reloadLedger, this.reloadSmtp |
| [`NotificationMail.reloadSmtp`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L145) | – | Buffer.concat, Buffer.from, JSON.parse, crypto.createDecipheriv, decipher.final, decipher.setAuthTag, decipher.update, fs.readFile, normalizeConfig, path.join, plain.toString, this.transport?.close |
| [`NotificationMail.reloadLedger`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L162) | – | JSON.parse, fs.readFile, path.join, this.now |
| [`NotificationMail.withDeliveryLock`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L173) | operation | Promise.all, db.close, db.exec, operation, path.join, require, this.options.authorized, this.reloadLedger, this.reloadSmtp |
| [`NotificationMail.report`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L193) | key, value | this.adapter._notifySetDebugState, this.deliveryReports.set, this.options.authorized |
| [`NotificationMail.atomic`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L205) | name, value | JSON.stringify, crypto.randomBytes, directory.close, directory.sync, fs.open, fs.rename, fs.unlink, handle.close, handle.sync, handle.writeFile, path.join, this.options.authorized |
| [`NotificationMail.saveLedger`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L224) | – | JSON.stringify, this.atomic, this.policy.snapshot |
| [`NotificationMail.publicConfig`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L232) | – | – |
| [`NotificationMail.configure`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L239) | input | this.init, this.withDeliveryLock |
| [`NotificationMail.status`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L263) | message | this.report |
| [`NotificationMail.send`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L271) | to, subject, text | Array.isArray, String, create, info.accepted.some, require, smtpError, this.transport.sendMail, validAddress |
| [`NotificationMail.deliver`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L295) | to, subject, text, batch, test | this.now, this.options.authorized, this.policy.complete, this.policy.reserve, this.report, this.saveLedger, this.send, this.status |
| [`NotificationMail.test`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L316) | to | this.init, this.withDeliveryLock, validAddress |
| [`NotificationMail.tick`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L333) | – | Array.isArray, Object.entries, Object.keys, Object.values, String, a._notifyGetSettingBool, a._notifyGetSettingString, a.getForeignStateAsync?.bind, a.getForeignStatesAsync, current, keys.map, legacyRefs.set, ocppRootRef, permission (weitere in der Quelle) |
| [`owns`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L341) | id | id.startsWith |
| [`permission`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L371) | – | a._notifyGetSettingBool, a._notifyGetSettingString, this.options.authorized |
| [`current`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L380) | key, fallback | – |
| [`NotificationMail.collect`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L457) | categories, observeFarm, storageAliases | Array.isArray, JSON.parse, MODULES.has, Number, Number.isFinite, Object.fromEntries, Promise.all, String, a._meshCoordinator?.energy?.notificationEvent, a._meshCoordinator?.notificationEvent, a._notifyRefreshNwDevicesCache, a._notifyRefreshWatchedInstances, a.getForeignObjectAsync, a.getForeignStateAsync (weitere in der Quelle) |
| [`read`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L460) | id | a.getStateAsync |
| [`add`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L461) | id, category, title, message, persistMs, severity | events.push |
| [`retain`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L462) | prefix | events.push, id.startsWith |
| [`sourceDown`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L498) | id | Array.from, String |
| [`NotificationMail.farmPowerEvents`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L601) | observation, now | Array.isArray, Number.isSafeInteger, String, ambiguous.add, ambiguous.has, configured.add, configured.has, events.push, farm.rows.entries, farmPowerComparison, id.startsWith, idOf, identifiable, memberIds.has (weitere in der Quelle) |
| [`identifiable`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L609) | key | key.trim |
| [`idOf`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L610) | key | crypto.createHash |
| [`watts`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L649) | value | String |
| [`NotificationMail.close`](../../../../../src-ts/runtime-executables/lib/notification-mail.ts#L660) | – | this.transport?.close |
