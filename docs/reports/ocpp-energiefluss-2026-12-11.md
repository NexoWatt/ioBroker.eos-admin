# OCPP-Ladeleistung und Gebäudeaufteilung am 11. Dezember 2026

Geprüft wurde der Entwicklungsstand auf Basis von EOS Admin 9.0.50, Commit `9a0b1c995`. Im Feldbild ergeben 1,7 kW PV und 8,9 kW Speicherentladung bei rund 0 kW Netzleistung einen Gesamtverbrauch von 10,6 kW. Das Bild enthält keinen Messwert für den Anteil der Wallbox. Die 10.547,58 W im früheren Bild des Einzeladapters stammen von einem anderen Zeitpunkt.

## Reproduzierte Fehler

- Die Energiefluss-Aktualisierung übersprang konfigurierte OCPP-Messpunkte im Namensraum des eigenen EOS-Adapters. Bei einem gemeinsamen Zähler für Ladepunkt und Ladestationssumme konnte die Summe auf ihrem Anfangswert stehen bleiben. Eine verspätete Datenbankantwort konnte außerdem einen inzwischen entfernten Leistungswert zurückbringen. Die Regression prüft beide Zuordnungen, eine verpasste Änderung, die Löschung bei laufender Abfrage und eine anschließend gemessene Null. [Energiefluss-Tests](../../test/eos-derived-flow-integrity.test.cjs)
- Das Lademanagement konnte einen ausdrücklich gewählten Anschlusszähler auf die Stationssumme umleiten. Die Qualitätsmeldung der Station konnte auch einen separat angeschlossenen Zähler sperren. Umgekehrt konnte eine aktive Transaktion einen ausdrücklich verworfenen Leistungswert als wirksam erscheinen lassen. Die Tests vergleichen verschiedene Anschluss- und Stationsleistungen sowie aktuelle, abgelaufene und ungültige Messzeiten. [EMS-Messwerttests](../../ui/test/unified/charging-overview-measurement.test.cjs)
- EOS konnte bei einer OCPP-1.6-Station immer wieder am selben Anschluss Messwerte anfordern, obwohl diese Abfrage keine neue Leistung lieferte. Die Korrektur nutzt die stationsweite Abfrage unter Beibehaltung der Wartezeiten. Die Stationskarte nennt für eine separat gemeldete Eingangsleistung Anschluss und Messzeit. [OCPP-Abfragetests](../../modules/ocpp/test/telemetry-refresh-reconnect.test.js) · [Messort und Zuordnung](../../modules/ocpp/README.md)
- Das Dashboard konnte „Start wird erwartet“ und einen grünen Systemstatus anzeigen, obwohl nur die Ladefreigabe bekannt war. Es unterscheidet jetzt bestätigtes Warten, gemeldetes Laden und fehlende Leistungsrückmeldung. [Dashboard-Tests](../../test/eos-charging-status-performance.test.cjs)

## Vergleich vom Ladepunkt bis zum Dashboard

Eine simulierte OCPP-1.6-Station sendete über eine lokale WebSocket-Verbindung. Der integrierte Prozess, die Energieflussberechnung, die HTTP-Schnittstelle und die Dashboardfunktionen verwendeten den Produktcode. ioBroker-Objekte, Zustandsereignisse, Anlagenmessungen und die Browserdarstellung waren im Test nachgebildet. Der Vergleich wurde mit der Admin- und der Kundenrolle ausgeführt.

| Simulierte Messung | Gesamtverbrauch | Wallbox im Dashboard | Gebäuderest im Dashboard |
|---|---:|---:|---:|
| Aktuelle Ausgangswirkleistung | 10.600 W | 10.547,58 W | 52,42 W |
| Messdatenpunkt entfernt | 10.600 W | unbekannt | unbekannt |
| Neue Leistungsmessung im Stillstand | 10.600 W | 0 W | 10.600 W |

Der bereichsübergreifende Prüflauf unter Node.js 24.22.1 bestand mit 510 Tests ohne Auslassungen. Er umfasst OCPP, Lademanagement, Energiefluss und Dashboard. Unter Node.js 22.24.0 bestanden zusätzlich 66 gezielte Tests. Beim Nachlesen eines gemeinsam zugeordneten Zählers genügte im Test ein Datenbankabruf für beide Anzeigen. Die Korrektur nutzt den vorhandenen Aktualisierungszyklus. Die Laufzeit und Speichernutzung auf dem Kundenrechner wurden nicht gemessen.

Die produktiven UI- und EMS-Dateien wurden aus den zuständigen Quellen gebaut. Die Projekt-Typprüfung und die Prüfung der generierten Quelldokumentation bestanden. Das Projekt-Lint meldete sechs Warnungen in unberührten Dateien und null Fehler. Beim ergänzenden Vergleich der historischen TypeScript-Parallelkopien hatten schon vor dieser Untersuchung 65 Dateien abweichende Quellprüfsummen. Der historische Dashboard-Spiegel enthält eine ältere Statuslogik. Für den geprüften Dashboardstand ist die Quelle unter `ui/src-ts/runtime-executables/www/` maßgeblich.

Für den Feldabgleich bei laufender Ladung in der EOS-Stationskarte den Messort, den Anschluss, die Wattzahl und die Gerätezeit mit dem zugeordneten Ladepunkt und dem Stationszähler vergleichen. Ein Eingangszähler kann mehrere Anschlüsse und den Eigenverbrauch der Station erfassen. Ein aus der Anlagenbilanz geschätzter Wert genügt für diesen Vergleich nicht. Die Kundenwallbox und ihre tatsächliche Messwertkonfiguration sind vor Ort zu bestätigen.
