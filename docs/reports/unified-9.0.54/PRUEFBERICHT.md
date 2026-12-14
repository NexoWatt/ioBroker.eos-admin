# EOS Admin 9.0.54 – Änderungen und Prüfumfang

## iPhone und Live-Dashboard

Auf der Kundenanlage zeigte Safari bei 9.0.53 sowohl in der Vorschau als auch auf dem Home-Bildschirm den Buchstaben „N“. Das HTML des Dashboards und der Anmeldung verweist jetzt direkt auf dieselbe quadratische 192-Pixel-PNG-Datei wie das Web-App-Manifest. Das grüne EOS-Logo lässt sich auch vor der Anmeldung abrufen. Für den direkten Weg genügt das Safari-Teilen-Menü. Die separate Profilfunktion bleibt für Anwender verfügbar, die sie bereits verwenden.

Die Energieflussgrafik zeigte zuvor auch bei 30 W Speicherentladung eine aktive Verbindung und eine Richtung neben der auf 0,0 kW gerundeten Leistung. Der Betrag der gemessenen Leistung muss jetzt mindestens 100 W erreichen, bevor die Grafik den Zweig aktiviert. Richtung und Leistungsanzeige verwenden dieselbe Anzeigeschwelle. Die Änderung betrifft die Darstellung im Browser. Messwerte, Bilanz, Gerätesollwerte und EMS-Einstellungen behalten ihre bisherigen Einheiten und Verarbeitung.

## Browser und Abhängigkeiten

Im Chromium-Browser bestanden 28 Szenarien zur Energieflussanzeige. Die gezielten iPhone- und Zugriffsprüfungen bestanden im seriellen Lauf 12 von 12 Tests. Bei der ersten parallelen Ausführung erreichte ein VM-Test sein Zeitlimit. Im zweiten Lauf blieb das Zeitlimit gleich. [Browserprotokoll](raw/dashboard-browser.json) · [iPhone-Prüfprotokoll](raw/iphone-sharing-checks.json)

In sechs npm-Prüfungen gab es keine hohen oder kritischen Befunde. Die zwei moderaten Einträge für das Laufzeitpaket betreffen denselben Ajv-Hinweis. Auf beiden getesteten Node-Versionen war die dafür erforderliche Option `$data` im OCPP-Validator deaktiviert. Die beiden Entwicklungsumgebungen meldeten 16 beziehungsweise 12 moderate Einträge. [Audit und Einordnung](raw/npm-audit-assessment.json) · [Alle sechs Abhängigkeitslisten](raw/npm-audit-scopes.json) · [Komponentenstücklisten](raw/sbom-check.json)

## Ergebnisse für den ausgelieferten Softwarestand

| Linux-Laufzeit | Regulärer npm-Test | Ergänzende Regressionstests | Lint |
| --- | ---: | ---: | --- |
| Node.js 22.24.0 | 3412 bestanden | 451 bestanden | 0 Fehler, 6 Warnungen |
| Node.js 24.24.0 | 3412 bestanden | 451 bestanden | 0 Fehler, 6 Warnungen |

Beide Profile bestanden Build, Typprüfung und Dokumentationsprüfung. Je 1001 Builddateien wurden verglichen. 1000 waren bytegleich. Die unterschiedliche Datei enthält den Erstellungszeitpunkt des Installer-Manifests. Die kanonischen Dateien stammen aus dem Node-24-Build. Die ergänzenden Testzahlen enthalten Überschneidungen mit dem regulären Testlauf. [Matrix und Prüfprotokolle](raw/linux-matrix-summary.json) · [Vergleich der Builddateien](raw/build-comparison.json)

## Prüfung am Kundengerät

Der Test auf einem physischen iPhone und die Beobachtung am Kundenspeicher stehen aus. Am iPhone das aktualisierte Dashboard in Safari öffnen und beim Hinzufügen sowohl Vorschau als auch neues Home-Symbol prüfen. An der Anlage die Anzeige bei weniger als 100 W und beim Überschreiten in beiden Richtungen mit dem Datenpunkt vergleichen. [Anleitung für den Anlagentest](../../start/START_HIER_9.0.54.md)
