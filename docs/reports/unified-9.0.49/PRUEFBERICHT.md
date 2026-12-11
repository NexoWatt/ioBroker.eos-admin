# EOS Admin 9.0.49 für den npm-Testkanal

Auf der Kundenanlage meldete die Transaktion `Charging`. Die Phasenspannungen und die Temperatur waren vorhanden, während die native Stationsleistung 0 W zeigte. Es liegt kein OCPP-Messtelegramm dieser Anlage vor. Daher bleibt offen, welche Leistung und welchen Messort die Station für diesen Zeitpunkt übermittelt hat.

## Reproduziertes Verhalten

Der integrierte Adapter konnte die zuvor aus dem bestätigten Stillstand abgeleiteten 0 W nach dem Übergang zum Laden im Stationsobjekt stehen lassen. Meldungen mit Spannung oder Temperatur aktualisierten die allgemeine Messzeit. Die Anzeige vermittelte dadurch den Eindruck einer aktuellen Leistungsmessung. Das gleiche Fehlerbild ließ sich mit einem gespeicherten Nullwert nach Wiederaufnahme der Verbindung reproduzieren.

Der Adapter verwirft jetzt den ungültig gewordenen Wert im Stationsobjekt. Eine neue gemessene Leistung kann sowohl 11.000 W als auch 0 W betragen. Ein später empfangener, zeitlich älterer Status `Available` darf die neuere Messung eines laufenden Ladevorgangs ebenfalls nicht auf 0 W zurücksetzen. Sollwerte, Spannung und der Transaktionsstatus sind eigenständige Datenpunkte. Zur Unterscheidung dienen die Zeitstempel der letzten Messmeldung und der letzten Leistungsmessung sowie die Leistungsgültigkeit. [Feldprüfung](../../start/START_HIER_9.0.49.md)

Ein weiterer reproduzierter Fehler betraf Stationen, die `Power.Active.Import` am Messort `Body` melden. 9.0.48 ließ diese Messung aus, obwohl Spannung und Temperatur desselben Ladepunkts ankamen. In den lokalen Tests lieferte 9.0.49 hierfür bei OCPP 1.6, 2.0.1 und 2.1 jeweils 11.000 W. Drei separat eingetroffene Ausgangsmessungen von 3.600, 3.700 und 3.750 W zum selben Zeitpunkt ergaben 11.050 W. Unterschiedliche Zeitpunkte oder Messorte werden getrennt gehalten. Nach einem zeitlich bestätigten Stillstand blieben ältere nachgelieferte Leistungsmessungen und Teilphasen für diesen Anschluss unberücksichtigt. Eine echte Messung mit demselben Zeitstempel wie die Stillstandsmeldung blieb verwendbar. Alle 17 Regressionstests zu Messort, Reihenfolge und Zählerwerten zeigten auf 9.0.48 die Abweichung und bestanden mit der Korrektur. Der erweiterte OCPP-Prüflauf bestand mit 128 von 128 Tests und lokalen WebSocket-Verbindungen für die drei Protokollversionen. [Messwerte und Prüfergebnisse](raw/ocpp-meter-regression.json)

Die Kontrolle der geänderten Zeilen des Stationsvertrags mit TypeScript im Strict-Modus meldete null Diagnosen. Auf unveränderten Zeilen derselben Datei meldete der ergänzende Lauf 28 Diagnosen. Weitere 81 Tests prüften die Erkennung der nativen OCPP-Datenpunkte, das EMS und die Darstellung im Dashboard. Alle 81 bestanden. [Prüfumfang und Compileroptionen](raw/ocpp-contract-checkjs.json) · [EMS- und Dashboard-Tests](raw/ocpp-consumer-tests.json)

## Laufzeit und Abhängigkeiten

Am 9. Dezember veröffentlichte Node.js Sicherheitsupdates für die beiden unterstützten LTS-Linien. Für die Linux-Prüfung wurden Node 22.24.0 und 24.24.0 aus den offiziellen Linux-x64-Archiven bereitgestellt. Die Archivprüfsummen wurden anhand der signierten Prüfsummenliste kontrolliert. [Node.js-Sicherheitsmeldung](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases) · [Laufzeitnachweis](raw/linux-node-provenance.json)

Die erste Abhängigkeitsprüfung meldete einen hohen Windows-Befund bei `cross-spawn` 7.1.0 sowie zwei Hinweise auf `protobufjs` 7.6.5. Die betroffenen Lockdateien verwenden jetzt `cross-spawn` 7.1.1 und `protobufjs` 7.6.6. Beide npm-Archive wurden mit dem öffentlichen npm-Integritätswert verglichen. [Ursprünglicher Produktionsaudit](raw/before-npm-runtime-audit.json) · [Geprüfte npm-Archive](raw/npm-patched-dependencies.json) · [Offizielle Advisories](raw/official-advisories.json)

Nach den Updates meldeten alle sechs npm-Audits null hohe und kritische Einträge. Hauptfrontend, Installer und UI-Laufzeit hatten jeweils null Befunde. Im produktiven Root-Lockfile führt npm denselben Ajv-Hinweis über die beiden Pakete `ajv` und `ocpp-rpc` als moderat. Auf beiden geprüften Node-Versionen war die für diesen Hinweis erforderliche Option `$data` beim tatsächlich installierten OCPP-Validator deaktiviert. Die Entwicklungsbäume des Adapters und der UI enthalten weiterhin 15 beziehungsweise 12 moderate Einträge. Die vier Softwarestücklisten und die Prüfung von 39 mitgelieferten Webserver-Dateien gehören zum selben Stand. [Alle sechs Audits](raw/npm-audit-scopes.json) · [Prüfung der OCPP-Validatoroption](raw/npm-audit-assessment.json) · [Stücklisten](raw/sbom-check.json) · [Herkunft des Webservers](raw/vendored-webserver-check.json)

## Ergebnisse der Releaseprüfung

| Laufzeit | Build und Typprüfung | Lint | Bestandene npm-Tests | Übersprungen | Fehler |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.24.0 | bestanden | 7 Warnungen | 3298 | 0 | 0 |
| Node 24.24.0 | bestanden | 7 Warnungen | 3298 | 0 | 0 |

Der ergänzende Regressionslauf mit EMS, Gerätemodul, Sitzungen und Besitzwechsel bestand auf beiden Node-Versionen mit je 413 Tests. Er enthält auch Fälle aus der Hauptsuite. [Ergebnisse je Laufzeit](raw/linux-matrix-summary.json)

Die Builds unter Linux liefen mit einem normalen Benutzerkonto. Der Vergleich erfasste 999 erzeugte Dateien je Profil. 998 waren bytegleich. Die Auslieferung verwendet die Builddateien von Node 24. [Buildvergleich](raw/build-comparison.json) · [Prüfprotokolle](raw/INDEX.json)

## Feldabnahme

Der Vergleich mit der elektrischen Leistung an der Kundenwallbox steht aus. Beim nächsten Ladevorgang die tatsächliche Stationsmessung zum selben Zeitpunkt mit `measurements.powerW` vergleichen und bei fehlender Leistung die gemeldeten Messgrößen prüfen. [Anleitung für die Anlage](../../start/START_HIER_9.0.49.md)
