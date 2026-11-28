# EOS 9.0.39 · Wallbox-Automatik und Zeit-/Zielladen

Der Stand baut auf `master` bei `c394bcc93` auf. Anlass war ein ausgebliebener Ladevorgang mit Zielzeit 07:00 Uhr. Die Ursachen für diese konkrete Nacht lassen sich erst mit dem Anlagenprotokoll zuordnen.

## Verhalten und Vergleich mit 9.0.38

### Kundenprotokoll vom 28. November 2026

Der Export umfasst 240 Ladepunkt-Ereignisse von 06:36 bis 08:01 Uhr **MEZ**. In allen 196 Ereignissen bis 07:49 lautete der Benutzerwunsch `auto`, der wirksame Modus `pv` und der Fahrzeugstatus `SuspendedEV`. Der aufgezeichnete Ladebedarf war unbestätigt und der Sollwert betrug 0 W. Ab 07:50 meldeten 44 Ereignisse den Benutzerwunsch `boost` mit 11.000 W Soll. Ab 07:54:41 traten 20 Ereignisse mit Status `Charging` auf. In allen 240 Zeilen stand 0 W Ist. Der Export enthielt weder Messqualität noch Fahrzeug-SoC oder Zielzeit. Er belegt für seinen Zeitraum einen erhaltenen Auto-Modus. Die Energie, die das Fahrzeug tatsächlich bezog, bleibt offen.

Im Dashboard waren für denselben Zeitraum 11,1 kW Netzbezug und fehlende Werte für Ladestation und Gebäuderest zu sehen. Der Leistungswert auf der Ladepunktkarte konnte den Sollwert ohne Kennzeichnung zeigen. Im neuen Stand ist die Anforderung als **Soll** gekennzeichnet. Die Diagnose unterscheidet frische bestätigte Leistung, echte 0 W und fehlende oder überalterte Messungen. Der CSV-Export enthält zusätzlich Messqualität, Messalter, Zielfreigabe, Zielzeit in UTC, Fahrzeug- und Ziel-SoC sowie den Grund für die Tarifübersteuerung. Bei älteren Ereignissen kennzeichnet `legacy-unverified` die unbekannte Messqualität. Das unveränderte Kundendokument bleibt außerhalb der Lieferung.

### OCPP und Energiefluss

Zwei lokale OCPP-Gegenstellen (1.6 und 2.0.1) lieferten einen 11.000-W-Messwert gemeinsam mit einer jüngeren Zählerablesung. Der bisherige Parser verwarf den Leistungswert. Die Korrektur ordnet jeden Messwert seiner eigenen Messzeit zu. Ein Folgetelegramm mit Energie in kWh lässt die Messzeit der Leistung unverändert. Bei OCPP 2.0.1 und 2.1 führt EOS den gemeldeten Ladezustand nur innerhalb derselben aktiven Transaktions-ID fort. Erneute Meldungen des Fahrzeugs, Gerätefreigaben und Ladegrenzen gelten weiterhin.

Der Energiefluss berücksichtigt eine vorhandene ältere Istleistungszuordnung und den frischen Ladepunktsummenwert bei vorübergehend unbrauchbarem separatem EV-Zähler. Mehrere Anschlüsse mit demselben Stationszähler werden einmal gezählt. Im getrennten Labortest mit **gemessenen** 11,1 kW Gesamtverbrauch und 11,0 kW EV-Leistung blieben 100 W Gebäuderest. Fehlt die Ladeleistungsmessung, bleibt die Aufteilung offen. Die Browserprüfungen für Ladepunkt-, Sicherheits-, PV- und Automatikstatus bestanden in lokalem Chrome. Ein passendes Rohtelegramm aus der Kundenanlage lag für den Vergleich nicht vor.

Die Korrektur erhält Modus und Ladeziel für denselben physischen Anschluss auch nach dem Wechsel des erkannten Gerätealias. Der späteste Start berücksichtigt feste Standort- und Stationsgrenzen. Ein Boost an einem weiteren Anschluss respektiert die individuelle Netzfreigabe des ersten Ladepunkts. Die Kundenoberfläche liest Änderungen am Ladeziel zurück. Nach einer Bestandsübernahme veröffentlicht das EMS die Diagnosezusammenfassung und die Ereignisse zusätzlich für die verbundene Admininstanz.

Der Vergleich mit dem veröffentlichten 9.0.38-Paket reproduzierte die Änderung des gespeicherten `auto` auf `pv` bei einem Aliaswechsel am selben Anschluss. Der Nachtfall mit 0 W PV und 4,6 kW wirksamer Grenze ist im [Entwicklungsprüfbericht](../EMS_ZIELLADEN_2026-11-28.md) dokumentiert.

Ein Vorabversuch auf Node 22.23.4 und 24.22.1 verwendete eine getrennte Installation des veröffentlichten 9.0.38-Pakets mit den korrigierten Laufzeitdateien. Sechs Bedienwerte einschließlich `Auto` und 07:00 blieben erhalten. Der echte EMS-Kindprozess meldete am Admin-Datenpunkt eine aktuelle, verfügbare Diagnose. Die simulierte Anlage lieferte 1.847 W und nach dem Neustart 1.386 W von der lokalen Modbus-TCP-Gegenstelle unter der bisherigen Zuordnung. Der Versuch erteilte keine Geräte-Schreibbefehle.

Ein weiterer Versuch führte 360 Regeltakte von 01:00 bis 07:00 Uhr mit 0 W PV und einer Standortgrenze von 4,6 kW aus. Das simulierte Fahrzeug hatte 60 kWh nutzbare Kapazität und startete bei 50 %. Das Modell führte den an die Wallbox ausgegebenen Strom bei 3 × 230 V verlustfrei in den Fahrzeug-SoC zurück. Mit dem öffentlichen 9.0.38-Paket kam der erste Ladebefehl um 05:38 Uhr, der Endstand betrug 60,21 %. Mit den korrigierten Laufzeitdateien kam der erste Ladebefehl um 03:58 Uhr mit 6 A. Um 06:53 Uhr erreichte das Modell das Ziel von 70 %. [Vier Läufe auf Node 22 und 24](raw/overnight-simulation.json)

Zwei nachgebildete ioBroker-Controller kompilierten ursprünglich für dieselben Abonnements bei fast jedem einzelnen Ereignis neue Suchmuster. Der neue Testaufbau übernimmt das Muster einmal bei der Anmeldung. Beim seriellen Relais-Absturztest sank die Zahl der Kompilierungen von 458.055 auf 97. Die neue EMS-Generation las den Messwert von 40 W nach 4,277 s und setzte den Ausgang nach 5,967 s auf AUS. Die achtsekündige Testfrist blieb erhalten. Die Zeiten gelten für die Prüfumgebung.

Ein Tagesversuch mit gesperrtem Netzbezug und einem gemischten Ladeplan prüfte zwei Anschlüsse. Bei 6.000 W PV darf der Ladepunkt höchstens seinen zugeteilten PV-Anteil innerhalb der aktuell verfügbaren Leistung verwenden. Der zweite Anschluss erhält keine fremde Zuteilung. Bei einer Mindestleistung von 4.200 W bleiben 4.199,9 W gesperrt.

## Paket und Abhängigkeiten

| Endprüfung unter Ubuntu | Testfälle | Bestanden | Fehlgeschlagen / abgebrochen | Übersprungen |
| --- | ---: | ---: | ---: | ---: |
| [Vollständiges `npm test` mit Node 22.23.4](raw/node22-tests-final.log) | 3.006 | 3.004 | 0 / 0 | 2 |
| [Vollständiges `npm test` mit Node 24.22.1](raw/node24-tests-final.log) | 3.006 | 3.004 | 0 / 0 | 2 |

Beide Läufe endeten mit Exitcode 0. Die zwei optionalen Fälle für eine separat bereitgestellte OCPP21-Quellversion setzen deren Lease-Schnittstelle voraus. Die verfügbaren externen Quellen enthielten diese Schnittstelle nicht. Die integrierten OCPP-Prüfungen wurden ausgeführt. Der vollständige Typprüflauf bestand. Der abschließende Lintlauf endete mit null Fehlern und sieben Warnungen außerhalb der Änderung. Der [Belegindex](raw/INDEX.json) bindet beide Laufprotokolle, die Node-Versionen und die Zusatzbelege per SHA-256.

Der vollständige Versionsbuild bestand unter Ubuntu auf Node 22.23.4 und 24.22.1 sowie unter Windows auf Node 24.22.1. Von 992 verglichenen Dateien der beiden Linux-Builds waren 991 bytegleich. Im Installer-Buildbericht unterschieden sich die Erstellungszeitpunkte. Für die Lieferung wurden die kompilierten Frontenddateien aus dem Linux-Build mit Node 24.22.1 verwendet. Nach Eingang des Feldprotokolls wurden die betroffenen UI- und OCPP-Laufzeitdateien gezielt neu gebaut und auf beiden Linux-Profilen geprüft. Vor den abschließenden Gesamtläufen stimmten die 6.463 inventarisierten Dateien beider Prüfbäume mit dem lokalen Feldprüfstand überein. Die Prüfergebnisse werden anschließend in der abschließenden Paketversiegelung erfasst.

Die vier CycloneDX-Inventare wurden aus den festgeschriebenen Abhängigkeiten für 9.0.39 erstellt. Sie enthalten 866 Komponenten der Buildumgebung, 433 Laufzeitkomponenten, 574 Komponenten der Admin-Oberfläche und 127 Komponenten des Installers. Die Laufzeitprüfung bindet die integrierten Module und die überprüfte lokale Webservervariante an ihre Dateihashes. Für die Aufräumroutine bei überkopierten Arbeitsverzeichnissen wurden alle 360 Admin-Dateien und drei kompilierten Installer-Assets des vorhandenen 9.0.38-Archivs gegen dessen identische Versiegelung aus dem Checkout verifiziert.

Der aktuelle npm-Abgleich der Produktionsabhängigkeiten meldete zwei moderate Einträge in der Kette `ocpp-rpc` und `ajv`. Der gemeldete Ajv-Fall setzt die Option `$data` voraus. Die mitgelieferte Validator-Initialisierung in `ocpp-rpc/lib/validator.js` übergibt ausschließlich `strictSchema: false`. Die Abhängigkeitsversionen dieser Kette sind gegenüber 9.0.38 unverändert. [npm-Sicherheitsbericht](raw/npm-runtime-audit.json)

## Abnahme an der Anlage

Vor der Kundenfreigabe stehen die Erprobung auf der Hausanlage und der Vergleich von tatsächlicher Ladeleistung und Fahrzeug-SoC zum Abfahrtstermin aus. Den ursprünglichen Anlagenstand und die wirksamen Begrenzungen vor der Prüfung festhalten. [Prüfanleitung](../../start/START_HIER_9.0.39.md)
