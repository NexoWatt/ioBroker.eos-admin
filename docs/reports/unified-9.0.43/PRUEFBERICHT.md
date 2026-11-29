# EOS 9.0.43 · Heizstab und Wallbox bei Nulleinspeisung

Ausgangspunkt ist Version 9.0.42 auf dem sauberen Branch `master` bei `84ee8fa5a`. Ziel ist die kontrollierte Nutzung eines lastabhängig nachführenden PV-Wechselrichters. Für den Kundenfall gilt eine Obergrenze von 3.700 W Netzanteil für die Wallbox. Zusätzliche Ladeleistung darf ausschließlich aus PV stammen. [Einrichtung und Vor-Ort-Prüfung](../../start/START_HIER_9.0.43.md)

## Einspeisegrenze und Energiequellen

Netzanschlussleistung, Exportgrenze, maximaler Netzanteil eines Ladepunkts und technische Mindestladeleistung sind unterschiedliche Größen. Der neue Installer-Schalter schützt die tatsächliche Fahrzeuglast gegenüber der EMS-Speicherregelung und schließt zusätzliche Batteriegutschriften am Ladepunkt aus. Die gespeicherte Batteriefreigabe kann bei anderem Anlagenbetrieb wieder wirksam werden. Bei fehlender neuer Einstellung bleibt die vorhandene Speicherpolicy maßgeblich. Gerätefreigaben, Tarifsteuerung, Stufenabstände und zeitliche Ladeziele sind eigenständige Bedingungen.

## Nachweise aus dem Regler- und Installertest

Der Heizstab beanspruchte im Ausgangsstand schon elf Sekunden nach Testbeginn eine zweite Stufe, die wegen ihres eingestellten 60-s-Abstandes noch gesperrt war. Der Versuch lief ab und die erste Stufe schaltete wieder aus. Mit der Korrektur schalteten drei 2-kW-Stufen im geschlossenen Test nach rund 2, 63 und 124 Sekunden ein. Bei einem simulierten PV-Einbruch fielen alle Stufen ab. Bei einem getrennten Versuch ohne PV-Nachlieferung wurde der erste Lastschritt zurückgenommen. Die gemessenen 0,556 Wh Netzenergie in diesem Versuch gelten für 2 kW und den simulierten einsekündigen Messzyklus. [Heizstab-Prüfprotokoll](raw/heating-rod-zero-export-proof.json)

Der Chrome-Test hat die Einstellungen „nur PV“ und 3.700 W über das echte Installer-Formular gespeichert. In einem zweiten Durchgang wurde der Schalter deaktiviert und die Netzgrenze auf 0 W gesetzt. Nach beiden HTTP-Speichervorgängen las ein neu gestarteter simulierter Laufzeitbesitzer die gespeicherten Werte. Nicht bearbeitete Ladepunktdaten blieben erhalten. [Browsertest](raw/installer-pv.json)

Die Phase- und Quellenentscheidung des Ladepunkts verwendet jetzt die im aktuellen Budget zugeteilte PV-Leistung. Ein Phasenwechsel erfordert bei der streng begrenzten Wallbox eine bestätigte Stillstandsmessung. Vor der erneuten Freigabe braucht sie eine gültige Phasenrückmeldung. Geht die belegte PV im Umschaltstopp verloren, darf die 1p-Ladung wieder anlaufen. Der geschlossene Test umfasst eine verzögert nachregelnde PV-Quelle, eine Wolke, 3p→1p bei 3,9 kW verfügbarem Budget und erneute Begrenzung bei zwischenzeitlich geänderter Rückmeldung. [Regelticks und Gerätedoppel](../../../test/eos-charging-zero-export-phases.test.cjs) · [Gemeinsame Regressionen](raw/zero-export-regression.log)

Der gemeinsame Koordinator beachtet ursprüngliche Messzeit, Bestätigung und Qualität. Eine abgesenkte Bezugsreserve wird auch vor dem letzten Schreibschritt wirksam. Der Wechselrichter verwendet direkte bestätigte PV-Messungen für die Vorsteuerung. Ein neu veröffentlichter Budgetwert kann die Messung nicht verjüngen. Die gezielte Gegenprüfung umfasst auch Tarife, steuerbare Wärmelasten, Speicherfarm, Netzanschluss- und Phasengrenzen, Vorrang bei konkurrierenden Anforderungen und den Energiefluss in der Visualisierung. 24 Prüfkommandos liefen unter Node 24.22.1 erfolgreich durch. [Kommandos, Rückgabewerte und Logdateien](raw/ems-app-tests.json)

Der zusätzliche Vergleich der historischen TypeScript-Entwicklungsspiegel meldet für 9.0.42 und 9.0.43 dieselben 119 Abweichungen. Die zugehörigen Entwicklungsdateien werden im Adapterbetrieb nicht ausgeführt. Die separate Prüfung der kanonischen Quellen gegen alle 218 produktiven Laufzeitdateien war erfolgreich. Die historische Spiegelbereinigung ist offen.

## Datenpunktvertrag für den Anlagenversuch

Die Zuordnung erfolgt unabhängig von Fabrikat und Kommunikationsprotokoll. Der Netzanschlusspunkt liefert vorzeichenbehaftete Wirkleistung in W, Bezug ist positiv. PV- und Wallbox-Istleistung sowie eine vorhandene Batterie müssen getrennt auswertbar sein. Die Wallbox nimmt einen Stromsollwert in A oder einen Leistungssollwert in W an. Beim automatischen Phasenwechsel benötigt die streng begrenzte Station einen Umschaltauftrag und eine vom Gerät bestätigte aktive Phasenzahl. Die Schreibwerte für 1p und 3p sind konfigurierbar. Die Rückmeldung muss eine eindeutige Phasenzahl liefern, vorzugsweise numerisch 1 oder 3. Eine abweichende Rohcodierung muss der Geräteadapter oder die zugeordnete Übersetzung normieren. Ein gespiegelter Befehl erfüllt diesen Messvertrag nicht. Beim Heizstab braucht jede schaltbare Stufe eine zu ihrer Leistung passende Zuordnung. Die gemessene Leistungsaufnahme bestätigt die Reaktion des Geräts.

## Vollständige Linux-Prüfung

| Laufzeit | Build und Typprüfung | Lint | Tests bestanden | Übersprungen | Fehlgeschlagen |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 0 Fehler, 7 Warnungen | 3.133 | 2 | 0 |
| Node 24.22.1 | bestanden | 0 Fehler, 7 Warnungen | 3.133 | 2 | 0 |

Die zwei Builds lieferten jeweils 999 verglichene Dateien. 998 davon waren bytegleich. Der Installer-Komponentenbericht enthält den jeweiligen Erstellungszeitpunkt. Die Lieferung verwendet den Build mit Node 24.22.1. Beide Testläufe verwendeten dessen geprüfte Dateien. [Buildvergleich](raw/build-comparison.json) · [Testumfang und Protokolle](raw/INDEX.json)

Die Prüfungen der fertig gepackten Datei werden mit ihrer SHA-256-Prüfsumme in der separat mitgelieferten Datei `PRUEFUNGEN-PAKET.json` dokumentiert. Die Ergebnisse der Veröffentlichungsproben aus dem entpackten ZIP stehen daneben in `PRUEFUNGEN-NPM.json`.

## Grenzen der Prüfung

Ein realer Wechselrichter, ein dreistufiger Heizstab und die 1p/3p-Wallbox am Kundenstandort standen für diese Tests nicht zur Verfügung. Die tatsächliche Geräteantwort, NVP-Vorzeichen, Messzyklen und die kurzzeitige Netzleistung beim Lastwechsel sind vor Ort zu messen. Die geprüfte Software begründet keine Aussage über künftige gesetzliche Anforderungen.

Das Audit der Runtime-Abhängigkeiten vom 29. November 2026 enthält zwei moderate Meldungen in derselben Ajv-Abhängigkeitskette. Es meldet keine hohen oder kritischen Einträge. Der im Advisory beschriebene Pfad setzt die Ajv-Option `$data` voraus. [npm-Protokoll](raw/npm-runtime-audit.json)
