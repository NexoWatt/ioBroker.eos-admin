# EOS 9.0.44 auf der Hausanlage testen

## Paket veröffentlichen

Das ZIP in einen leeren Ordner entpacken. Im Unterordner `NexoWatt_EOS_9.0.44/iobroker.eos-admin` veröffentlicht `npm publish` die Version über den im Paket hinterlegten npm-Testkanal `next`. Für den geprüften Tarball lautet der Befehl `npm publish ./iobroker.eos-admin-9.0.44.tgz --tag next`. Die mitgelieferte Datei `SHA256SUMS.txt` enthält die Prüfsummen der Lieferung.

Der Standard-Kundenupdater fragt bei npm den Kanal `latest` ab. Für den Test dieser auf `next` veröffentlichten Version die exakte Datei `iobroker.eos-admin-9.0.44.tgz` verwenden oder 9.0.44 gezielt über einen eigenen Test-Repositoryeintrag beziehen. Der öffentliche stabile Kanal bleibt auf seiner bisherigen Version.

Ein Browser-Tab, der vor dem Wechsel von 9.0.43 auf 9.0.44 geöffnet wurde, führt während dieses Updates noch die alte Anzeige aus. Die neue Neustartanzeige gilt für Updatevorgänge aus einer bereits mit 9.0.44 geladenen Oberfläche.

## Update und Einstellungen prüfen

1. Vor dem Versuch die EOS-Sicherung anlegen. Ladepunkt, gewählten Lademodus, Zielzeit, Gerätemappings, aktives MultiUse-Fenster, Mindest-SoC der Farm sowie die aktuellen Wallet-Summen festhalten.
2. Beim Update aus der Kundenoberfläche den Browser-Tab geöffnet lassen. Während des Neustarts bleibt die Anzeige mit dem zuletzt bekannten Stand sichtbar. Nach der Wiederverbindung liest der Browser den Status des bereits erteilten Auftrags. Wenn eine Anmeldung verlangt wird, mit dem berechtigten Konto wieder anmelden. Beim Eigenupdate im Admin zeigt der Verbindungsdialog des betroffenen Hosts einen Updatehinweis.
3. Nach dem Update die Prozessbereitschaft im Admin, den bestätigten Anlagenzustand sowie Modus, Zielzeit und SoC-Grenzen prüfen. Für ein tägliches Ladeziel die am Standort angezeigte Ortszeit verwenden.
4. Im App-Center einen einzelnen Wert ändern, speichern und die Einstellungen erneut öffnen. Die anderen Apps sowie die unveränderten Gerätezuordnungen mit der Sicherung vergleichen. Im Kiosk über das Zahnrad mit dem berechtigten Konto anmelden und die Rückkehr zur Einstellungen-Seite prüfen.
5. Im Ladeprotokoll gemessene Leistung, Phasenrückmeldung und Netzanteil bei Nacht, bei PV-Anstieg und nach einem PV-Einbruch vergleichen. Die Bedingungen für eine Anlage mit 0 W Export und 3.700 W zulässigem Netzanteil beschreibt die [Anleitung zur Nulleinspeisung](START_HIER_9.0.43.md).
6. Am Energie-Wertkonto gespeicherte Tages-, Monats- und Jahressummen vergleichen. Die Ladebilanz kann bei alten Ladevorgängen eine unbekannte Herkunft aufweisen. Für die Abnahme einer Regelung den Sollwert zusammen mit Zeitstempel, Qualität und tatsächlicher Geräterückmeldung aufzeichnen. Einen Test mit simuliertem Messausfall auf der vorgesehenen Testanlage durchführen.

Die Ergebnisse der Softwareprüfungen und die offenen Geräteversuche stehen im [Prüfbericht für 9.0.44](../reports/unified-9.0.44/PRUEFBERICHT.md).
