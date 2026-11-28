# EOS 9.0.40 · Wiederanlauf, Einstellungen und Kiosk

Vergleichsstand ist das veröffentlichte Paket `iobroker.eos-admin@9.0.39` aus dem Checkout `c999553ce`. Die Prüfungen verwenden synthetische Anlagendaten. Der Kunde erhält das Paket für den Test auf der Hausanlage.

## Wiederanlauf und Einstellungen

Ein lokaler Versuch wechselte im laufenden Boost vom ausgelieferten Lademanagement 9.0.39 zu 9.0.40. Bei gemeldeten 6.900 W gaben das Beenden der alten und das Initialisieren der neuen Regelung keinen Geräteauftrag aus. Die ersten beiden neuen Regeltakte forderten weiterhin dreiphasig 10 A an. Eine bestätigte Stationspause blieb bei 0 A. Ein auf 2.100 W gesunkenes Budget und danach ein veralteter Netzanschluss-Messwert sperrten die Ladung im jeweiligen Versuch. [Regeltakte und Aufträge](raw/ems-warmstart.json)

Bei Alfen ACE konnten 0 A und eine bestätigte Ladepause beim Start durch einen älteren gemerkten 16-A-Auftrag ersetzt werden. Die Korrektur gleicht bestätigte Werte je Anschluss ab und berücksichtigt Geräte-Rückmeldungen. Die Prüfungen erfassen den ersten vom Treiber ausgegebenen Auftrag für einen laufenden Anschluss und einen angehaltenen Anschluss. Bei OCPP bleibt ein nomineller Mindeststrom von 0 A gespeichert. Die Oberfläche erläutert die wirksame Standardschwelle von 6 A für einen AC-Auftrag in Ampere.

Der Installer erhält die als Auffangwert konfigurierte Nennleistung von 0 kW. Ältere Speicherfarm-Gruppen und ihre Betriebsart werden berücksichtigt, wenn sie ausschließlich in den bisherigen Datenpunkten liegen. Der lokale Einzelwertpfad bestätigt eine Änderung nach der dauerhaften Speicherung. Der gespeicherte KI-Schalter des PV-Saisonprofils wird beim bloßen Öffnen der Einstellungen erhalten.

Die verschlüsselte Sicherung des integrierten Updaters erfasst zusätzliche dauerhafte Wünsche, darunter Ladepunktidentität, Modus, Zielfreigabe, Zielzeit, Ziel-SoC sowie Prozessfreigaben und Standby. Kommt der Updateauftrag aus 9.0.39, beschränkt sich der anschließende Vergleich auf die dort erfassten Werte. Auf der Hausanlage die zusätzlichen Werte beim ersten Übergang gesondert ablesen. Ein bereits durch eine frühere Version verlorener Wunsch kann anhand der damaligen Sicherung geprüft werden.

## Kiosk

Der Server leitete die Navigation zu den Einstellungen im Kiosk auf die allgemeine Anmeldung. Diese erkannte die vorhandene Kiosksitzung und konnte den Browser wieder zur gesperrten Seite schicken. Der korrigierte Weg fordert für diese Navigation die Kontoanmeldung an und verwendet ein festes lokales Rücksprungziel. Die Administrations-APIs behalten ihre Berechtigungsprüfung. Ein lokaler Chrome führte den Weg vom Zahnrad über die Passworteingabe bis zur geöffneten Einstellungsseite aus. [Browserprotokoll](raw/kiosk-browser.json)

## Energiefluss und Kundendaten

In Chrome bestanden 26 Energiefluss-Szenarien mit simulierten Messwerten. Dazu gehörten ein frischer EV-Zähler, bestätigte 0 W, eine veraltete Ladepunktmessung, eine negative Gebäudebilanz, Verbindungsverlust des Dashboards und der Vorzeichenwechsel am Speicher. Eine getrennte Prüfung erfasste die Anzeigeintervalle, den Wechsel in den Hintergrund und die Rückkehr zur aktuellen Messung. [Energiefluss](raw/energyflow-browser.json) · [Anzeigeintervalle](raw/energyflow-cadence-browser.json)

Das eingereichte Feldprotokoll der Vorgängerversion enthält 196 Ereignisse mit gewählter Automatik und wirksamem PV-Modus. Der Export beginnt um 06:36 Uhr MEZ und enthält weder Zielzeit noch Fahrzeug-SoC. Beim späteren Boost waren 11.000 W angefordert. Die durchgängig protokollierten 0 W Istleistung haben in diesem Export keine Qualitätsangabe. Wie viel das Fahrzeug tatsächlich geladen hat und welcher einzelne Grund das Ziel um 07:00 Uhr verhindert hat, bleibt damit offen. [Auswertung des Feldprotokolls und OCPP-Prüfung](../unified-9.0.39/PRUEFBERICHT.md)

## Leistung

Ein synthetischer Vergleich mit Node 24.22.1 verwendete dieselben Eingangsdaten in beiden Laufzeitständen. Bei einer Speicherfreigabe für 50 Ladepunkte sank die Zahl gelesener Zuordnungsschlüssel pro Prüfung von 1.275 auf 50. Die Prüfung erfolgt auch direkt vor der Stellwertausgabe mit der aktuellen Konfiguration. Bei 40 Auswertungen derselben Ladepunktübersicht mit 24 Anschlüssen sank die Zahl der JSON-Auswertungen von 40 auf 1 und die der Zahlenformat-Initialisierungen von 960 auf 1. Eine geänderte Messung, eine Störung und der Sprachwechsel waren gesonderte Gegenproben. Die Zahlen gelten für diese Codepfade. Die Regel- und Anzeigetakte wurden beibehalten. [Messprotokoll](raw/performance.json)

## Abhängigkeiten und Feldabnahme

Die vollständigen Builds unter Ubuntu mit der Benutzer-ID 1000 bestanden mit Node.js 22.23.4 und 24.22.1. Von 997 verglichenen Builddateien waren 996 bytegleich. Im Installer-Komponentenbericht unterschied sich der Erstellungszeitpunkt. Die Lieferung verwendet die Buildausgaben aus Node.js 24.22.1.

Die Typprüfungen und das Linting bestanden auf beiden Profilen. Beim Linting blieben sieben bereits vorhandene Warnungen. In den ersten Gesamtläufen mit gleichzeitig laufenden Qualitätsprüfungen überschritten zwei Kindprozesstests ihr Beobachtungsfenster. Auf Node 24 betraf dies die Bereitschaftsanzeige nach dem Speichern eines Geräts, auf Node 22 den Neustart nach einem simulierten Prozessabbruch mit ausstehendem Schreibauftrag. In der anschließenden Diagnose war der erwartete Wiederanlaufzustand auf Node 22 bereits erreicht. Beide Einzelfälle wurden jeweils zweimal auf unveränderten Dateien und mit denselben Zeitgrenzen separat wiederholt. [Buildvergleich](raw/build-comparison.json) · [Lintprotokoll](raw/node24-lint.log)

Beide abschließenden vollständigen `npm test`-Läufe endeten mit Exitcode 0. Je Node-Version bestanden 3.039 von 3.041 Tests. Zwei optionale Tests setzten eine Schnittstelle zur Verwaltung von Sitzungen im separat bereitgestellten OCPP21-Quellstand voraus, die in der verfügbaren Version fehlt. Die integrierten OCPP-Tests liefen durch. Vor den Gesamtläufen wurden 6.483 Produktdateien je Prüfbaum mit dem kanonischen Teststand verglichen. [Zusammenfassung einschließlich der Erstläufe](raw/linux-matrix-summary.json) · [Belegindex](raw/INDEX.json)

Die vier CycloneDX-Inventare beschreiben Buildumgebung, Laufzeit, Admin-Frontend und Installer. Der npm-Abgleich der Produktionsabhängigkeiten meldete zwei moderate Einträge zu `ocpp-rpc` und `ajv`, jeweils im bereits verwendeten Abhängigkeitszweig. Die zugehörige Ajv-Meldung setzt die Option `$data` voraus. Der mitgelieferte OCPP-Validator setzt `strictSchema: false`. [npm-Bericht](raw/npm-runtime-audit.json)

Auf der Hausanlage stehen die Kontrolle des tatsächlichen Ladestroms über den Updatezeitraum, das Verhalten der Geräte-Watchdogs, die Kiosk-Anmeldung auf dem konkreten Tablet und ein Nachtversuch mit dem Fahrzeug aus. [Prüfanleitung](../../start/START_HIER_9.0.40.md)
