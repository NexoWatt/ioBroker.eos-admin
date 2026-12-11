# EOS Admin 9.0.51 – Zusammenspiel der integrierten Komponenten

Ausgangspunkt ist `master` bei `473a3a114`, mit dem veröffentlichten 9.0.50-Paket als Update-Basis. Der Testkanal für 9.0.51 heißt `next`. Die Softwareprüfung und der Test mit physischen Geräten haben unterschiedliche Nachweise.

## Änderungen und Fehlerbilder

Der Vergleich mit den Einzeladaptern umfasst Messdaten, Zuordnung zum Gerät, Auswertung im EMS und Anzeige. In der bisherigen Geräteprüfung wurden 197 Profile über alle 340 angebotenen Profil-/Protokollkombinationen erfasst. 117 Profile deklarieren mindestens einen Schreibdatenpunkt, 80 liefern ausschließlich Lesedaten. Welche Stellfunktion ein Modell umsetzt, hängt von Profil und Firmware ab. [Prüfung der Treiber und Prozesse](../komponentenanbindung-2026-12-11.md) · [Liste aller Profile](../komponentenanbindung-2026-12-11-profile.md)

* **Ladeleistung und Energiefluss.** Beim Übernehmen eines OCPP-Anschlusses konnte das EMS eine Stationssumme verwenden oder die Messung eines separaten Zählers zurückweisen. Ein grüner Status konnte gleichzeitig eine fehlende Leistungsrückmeldung verdecken. Die Regressionstests vergleichen Anschlussleistung, Stationsleistung und Messzeit. Bei 10.600 W Gesamtverbrauch und zeitgleich gemessenen 10.547,58 W am einzigen zugeordneten Ladepunkt beträgt der Gebäuderest im Test 52,42 W. [Messweg und Grenze des Feldvergleichs](../ocpp-energiefluss-2026-12-11.md)
* **Messrahmen und Wiederverbindung.** Die Gerätetreiber prüfen Modbus-Antworten, SunSpec-Modellgrenzen, KOSTAL-Rahmen und CAN-Daten. Korrekturen betreffen außerdem Einheiten bei KEBA, ungültige 1-Wire-Temperaturen und EEBUS-Messbeschreibungen beim Wechsel der Verbindung. [Prüffälle pro Protokoll](../komponentenanbindung-2026-12-11.md)
* **OCPP-Temperatur und Stationsdiagnose.** Beim erneuten Prüfen übergaben alle drei integrierten OCPP-Protokollpfade 68 °F als Zahlenwert 68 an den kompakten Celsius-Datenpunkt. Dieser erhält jetzt 20 °C. 273,15 K ergeben 0 °C. Eine mit Watt beschriftete Temperatur wird verworfen. Die OCPP-1.6-Diagnose kennt jetzt auch Temperatur, Frequenz, Fahrzeug-SoC und Drehzahl. Diese Änderungen betreffen Messwerte und Diagnose. [Messwertverarbeitung](../../../modules/ocpp/ocpp/common.js) · [Diagnosetest](../../../modules/ocpp/test/meterProfile.test.js)

* **openWB über MQTT.** Ein Telegramm mit einer neuen Phasenspannung konnte die vorherige Ladeleistung erneut mit frischem Zeitstempel veröffentlichen. Die Korrektur berücksichtigt, welcher Messpunkt tatsächlich neu eingegangen ist. Die Regressionstests decken beide openWB-Ladepunkte ab. [Prüfung der Alias-Zeitstempel](../../../modules/devices/test/deviceAliasFreshness.test.js)

## Abhängigkeiten und lokale Prüfungen

Sechs npm-Audits ergaben null hohe und null kritische Meldungen. Im Produktionsgraphen führen Ajv und das davon abhängige `ocpp-rpc` zu zwei moderaten Einträgen für denselben Sicherheitshinweis. In den tatsächlich erzeugten OCPP-Validatoren war die betroffene Option `$data` auf beiden geprüften Node-Linien deaktiviert. Für die Entwicklungsgraphen von Root und UI verbleiben 16 beziehungsweise 12 moderate Paketmeldungen. [Bewertung mit Paketständen und Prüfbedingungen](raw/npm-audit-assessment.json) · [Softwarestücklisten](raw/sbom-check.json)

In einer zusätzlichen Messwegprüfung unter Windows bestanden 127 Tests für OCPP, Lademanagement, Energiefluss und Statusanzeige. Dazu gehören die Einheitenprüfung für Frequenz und Drehzahl und die Übernahme eines OCPP-Altdatenpunkts mit einer alten Temperaturbeschriftung. Die Korrektur aktualisiert dessen Einheit beim ersten gültigen neuen Messwert. Die Historienkonfiguration und frühere Messwerte bleiben erhalten. [Aufruf, Laufzeit und Ergebnis](raw/charging-measurements.json)

Für openWB/MQTT und die angrenzenden Gerätepfade bestanden auf Node.js 22.24.0 und 24.24.0 jeweils 69 gezielte Tests. [Fehlerreproduktion und Prüfprotokoll](raw/devices-openwb-mqtt.json)

Die erste Paketprüfung erkannte eine veraltete Versionsangabe im Web-App-Manifest. Die beiden PWA-Versionsfelder und die mitgelieferten Paketmetadaten wurden vor dem endgültigen Prüflauf auf 9.0.51 abgeglichen. Die externen Abhängigkeitsgraphen blieben identisch. [Abgleich der vier Paketgraphen](raw/final-dependency-rebind.json)

## Ergebnisse für den ausgelieferten Softwarestand

| Linux-Laufzeit | Regulärer npm-Test | Ergänzende Regressionstests | Lint |
| --- | ---: | ---: | --- |
| Node.js 22.24.0 | 3384 bestanden | 441 bestanden | 0 Fehler, 6 Warnungen |
| Node.js 24.24.0 | 3384 bestanden | 441 bestanden | 0 Fehler, 6 Warnungen |

Beide Profile bestanden Build, Typprüfung und Dokumentationsprüfung. Je 999 Builddateien wurden verglichen. 998 waren bytegleich. Die unterschiedliche Datei enthält den Erstellungszeitpunkt des Installer-Manifests. Die kanonischen Dateien stammen aus dem Node-24-Build. Die ergänzenden Testzahlen enthalten Überschneidungen mit dem regulären Testlauf. [Matrix und Prüfprotokolle](raw/linux-matrix-summary.json) · [Vergleich der Builddateien](raw/build-comparison.json)

Auf beiden Plattformen bestanden zusätzlich alle 22 Komponenten-Prüfprogramme. Der lokale Lastversuch mit 99 simulierten Mesh-Teilnehmern erhielt pro Lauf 792 Antworten. Die maximale Antwortzeit lag bei 140 ms auf Node 22 und 149 ms auf Node 24, bei 200 ms Zeitlimit. Im ergänzenden Lintvergleich zweier älterer Laufzeitdateien bestehen 43 beziehungsweise 37 Befunde bereits im Vorgänger. Bei den geänderten Dateien kam im Vergleich keine Meldung hinzu. [Komponententest unter Node 22](raw/node22-components.log) · [Komponententest unter Node 24](raw/node24-components.log) · [Lintvergleich](raw/node24-lintdelta.log)

## Prüfung an der Anlage

In den Kundenbildern stammen die Werte von EOS und Einzeladapter aus verschiedenen Zeitfenstern. Ein Vergleich bei derselben Ladeleistung und ein Test der Stellwirkung am jeweiligen Gerät stehen aus. Die Angaben aus dem Softwaretest lassen sich mit der folgenden Abnahme an der Hausanlage überprüfen. [Installations- und Feldanleitung](../../start/START_HIER_9.0.51.md)
