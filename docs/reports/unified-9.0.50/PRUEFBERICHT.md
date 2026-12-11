# EOS Admin 9.0.50 – OCPP-Messwerte bei einer Neuinstallation

Die Feldbilder aus EOS zeigen laufende OCPP-1.6-Messnachrichten, eine offene Verbindung und eine fehlende gültige Ladeleistungsmessung. Die angezeigten 11 kW waren als Sollwert und reservierte Leistung ausgewiesen. Der Betreiber hat ioBroker neu installiert und anschließend für den Vergleich den separaten ioBroker-OCPP-Adapter installiert und den EOS-OCPP-Prozess deaktiviert. Der separate Adapter zeigt an Anschluss 1 um 12:41:07 Uhr 10.547,58 W als `Power_Active_Import`, 15,18 / 15,22 / 15,07 A als Phasenströme und 21,76 kWh als Zählerstand. Die vorliegenden Objektlisten zeigen weder den Messort noch die Gerätezeit des ursprünglichen OCPP-Telegramms. Die Bilder der beiden Adapter stammen von unterschiedlichen Zeitpunkten.

## Vergleich der Messwertverarbeitung

Dieselben synthetischen OCPP-1.6-Nachrichten wurden mit den ursprünglichen NexoWatt-Implementierungen verglichen. Enthält eine Nachricht für Anschluss 1 eine gemessene Eingangsleistung von 11.000 W, eine Intervallenergie von 12.070 Wh und eine Phasenspannung von 235,45 V, erscheinen in NexoWatt OCPP21 0.3.0 und 0.4.0 alle drei Werte. OCPP21 0.4.2 und EOS Admin 9.0.49 verwerfen die Eingangsleistung an diesem Anschluss. Sie verarbeiten die gleichzeitig gesendete Energie und Spannung. Eine ausdrücklich am Ausgang gemeldete Gesamtwirkleistung kommt in allen vier Implementierungen an. Der separate Community-Adapter 1.1.0 verwendet für die Gesamtwirkleistung an Eingang und Ausgang denselben Objektnamen. Der zuletzt gemeldete Messort steht in den Objektdetails. [Vergleich und Zuordnung der Messorte](../../../modules/ocpp/README.md)

9.0.50 hält eine gültige unphasierte Eingangswirkleistung eines OCPP-1.6-Anschlusses als eigenen schreibgeschützten Wattwert mit Messzeit fest. Das Messprofil nennt Messgrößen, Messorte, Phasen und Einheiten. Auch wenn nur Spannungen und Energie eintreffen, kann der Betreiber die Meldung direkt am neuen Stationsobjekt einordnen. Ein gemeinsamer Eingangszähler darf in der Stationssumme nur einmal berücksichtigt werden. Ein weiterer Regressionstest behandelt eine Mehrplatzstation, die Ausgangs- und Gehäusemessungen in derselben Nachricht mit unterschiedlichen Gerätezeiten liefert.

## Messwertabfrage und Anzeige

Ein lokaler WebSocket-Test beginnt mit leerem Objektbaum. Als erste Nachricht sendet die simulierte OCPP-1.6-Station eine Eingangswirkleistung. Die Eingangsdiagnose zeigt 11.000 W. Beim späteren gemeinsamen Eintreffen von 13.000 W am Eingang und 7.200 W am Ausgang behält jeder Datenpunkt seine zugehörige Leistung und Messzeit. Die anschließende Leerlaufmeldung wirkt auf die Ladeleistung. Der Zeitstempel der letzten Eingangsmessung bleibt erhalten. Der Vergleich der vier früheren Paketstände enthält 56 Einzelresultate für 14 synthetische Fälle. [Vergleichsdaten und Quellprüfsummen](raw/ocpp-comparison.json)

In einer weiteren Simulation wurden die am separaten Adapter sichtbaren Werte als OCPP-1.6-Nachricht für Anschluss 1 nachgebildet. Bei gültiger Gerätezeit und Ausgangsmessung übernahm bereits das veröffentlichte EOS-9.0.49-Paket die 10.547,58 W und die drei Phasenströme. Das funktionierte auch mit einer Transaktionskennung, deren Start EOS nach der Neuinstallation nie gesehen hatte. Meldet eine Station dagegen Werte für eine andere als die aktuell bekannte aktive Transaktion, bleibt die Zuordnung zum laufenden Fahrzeug geschützt.

Eine Wiederverbindung nach einem Adapterneustart konnte die automatische OCPP-Messwertabfrage im Zustand `offline` belassen, obwohl die Station wieder Messdaten lieferte. Der Softwaretest bildet den Unterschied zwischen einer neuen und einer bereits registrierten Station ab. Eine bestätigte Anfrage an die Station und eine von ihr gelieferte Leistungsmessung werden getrennt ausgewertet. Die EMS-Übersicht berücksichtigt die Messqualität bei der Anzeige von Istwert und Ladezustand.

Die gezielte EMS-Prüfung bestand mit 60 Tests, darunter Leistungsrückmeldung, PV-Laden und fehlende Messwerte. Die beiden Admin-Ansichten zeigten in 40 Kombinationen aus Messqualität, Sollwert und Datenquelle die erwarteten Texte. Zusätzlich wurde die OCPP-Stationskarte in Chrome mit simuliertem Controller aufgerufen. Für die OCPP-1.6-Station erschien der Pfad zur Messdiagnose. [EMS-Prüflauf](raw/ocpp-ems-flow-tests.log) · [EMS-Übersichten](raw/ocpp-ems-overview-browser.log) · [OCPP-Stationskarte](raw/ocpp-admin-browser.json)

In einer lokalen Prüfung des Diagnosehelfers erzeugten 10.000 gleichartig aufgebaute Meldungen mit jeweils neun Messgrößen im simulierten Sekundentakt 334 Schreibaufrufe für das Messprofil. Die Messung umfasst den Helfer mit einem Schreibziel im Arbeitsspeicher. CPU-Last der Kundenanlage und Datenbanklatenz wurden nicht gemessen. [Umfang und Ergebnis](raw/ocpp-meter-profile-cost.json)

## Abhängigkeiten

Alle sechs npm-Abhängigkeitsprüfungen meldeten null hohe und kritische Einträge. Im produktiven Root-Lockfile führt npm denselben moderaten Ajv-Hinweis unter `ajv` und dem davon abhängigen `ocpp-rpc`. Die für den Hinweis erforderliche Option `$data` war in den für Node 22.24.0 und 24.24.0 installierten OCPP-Validatoren ausgeschaltet. Frontend, Installer und UI-Laufzeit hatten jeweils null Befunde. Die Entwicklungsbäume von Root und UI hatten 15 beziehungsweise 12 moderate Einträge. [Audit-Ergebnisse](raw/npm-audit-scopes.json) · [Prüfung der installierten Validatoren](raw/npm-audit-assessment.json) · [Stücklisten](raw/sbom-check.json)

## Ergebnisse der Releaseprüfung

| Linux-Laufzeit | Build und Typprüfung | Lint | Regulärer npm-Test | Ergänzende EMS- und Gerätetests | Übersprungen |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.24.0 | bestanden | 0 Fehler, 6 Warnungen | 3.316 bestanden | 427 bestanden | 0 |
| Node 24.24.0 | bestanden | 0 Fehler, 6 Warnungen | 3.316 bestanden | 427 bestanden | 0 |

Der Vergleich der beiden Builds umfasste jeweils 999 Dateien. 998 waren bytegleich. Das Frontend-Manifest enthielt je Build einen eigenen Erstellungszeitpunkt. Für die Auslieferung wurden die auf Node 24 erzeugten Dateien verwendet. Die Dokumentationsprüfung erfasste 332 Module. Ein erster Prüflauf fand veraltete Quellverweise und einen fehlenden Eintrag für die 9.0.50-Unterlagen im Manifestwerkzeug. Beide Korrekturen sind im endgültig geprüften Stand enthalten. Die 49 gezielten Tests zur Bindung der Freigabenachweise bestanden ebenfalls auf beiden Laufzeiten. [Ergebnisse je Laufzeit](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Verzeichnis der Prüfprotokolle](raw/INDEX.json)

## Feldabnahme

Für die Kundenstation ist der konkrete Messort noch offen. Bei der Erprobung auf der Hausanlage den Messort und die Leistung zum selben Gerätezeitpunkt vergleichen. Das Diagnoseprofil enthält keine RFID-Kennung und keine Stationsseriennummer. Eine Bestätigung von `TriggerMessage` allein belegt noch keine neue Wirkleistungsmessung. [Installation und Beobachtungspunkte](../../start/START_HIER_9.0.50.md)
