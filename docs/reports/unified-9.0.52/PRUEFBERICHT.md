# EOS Admin 9.0.52 – Ladeleistung und Speichern im App-Center

Ausgangspunkt ist `master` bei `1b2f045fc`, Version 9.0.51. Der Zielkanal für das npm-Paket `iobroker.eos-admin` ist `next`.

## Bestätigte Softwarefehler

Im App-Center verloren die Speicherzeilen beim Aufbereiten des Formulars ihre Gerätezuordnung. Eine Ladepunktänderung löste dadurch unbeabsichtigt die Übergabe der Speichersteuerung aus. Ein Regressionstest lädt die Konfiguration über die Installer-API und sendet nach der Browser-Verarbeitung die Änderung mit der geladenen Revision und EMS-Neustart. Mit dem Browserstand aus 9.0.51 antwortet die API mit HTTP 409. Mit dem korrigierten Stand speichert sie den Ladepunkt mit HTTP 200. Die beiden ausstehenden Speicher-Sollwerte bleiben im Test auf je 300 W. Der simulierte Gerätetreiber erhält beim Speichern keinen Schreibzugriff. Für einen anschließend versuchten tatsächlichen Besitzerwechsel bleibt die ausstehende Bestätigung erforderlich. [HTTP-Regressionstest](../../../test/eos-device-ems-farm-handover.test.cjs)

Im OCPP-1.6-Pfad konnte eine verspätete Meldung einer früheren Transaktion aktuelle Leistungsmessungen verdrängen. Weitere Korrekturen betreffen den Abruf von Messwerten bei einer Station, die die Anschlussangabe bei dieser Anfrage ablehnt, sowie die Zählerauswahl im Installer und im EMS. Im lokalen WebSocket-Test bleiben 10.547,58 W beim aktuellen Anschluss. Die nächste Messung aktualisiert den Wert auf 10.325,5 W. [Messpfad und Testfälle](../ems-speichern-ocpp-nach-9.0.51.md)

Der Vergleich umfasst die Korrektur des Energiefluss-Datenpunkts `transactionActive` sowohl bei aktivem als auch bei deaktiviertem MultiUse. Nach erneutem Laden der Einstellungen bleibt der gespeicherte Eigenverbrauchsbereich von 0 bis 100 % in beiden Fällen erhalten. Die periodischen Regelzyklen der simulierten Anlage werden im Test gezielt ausgelöst. Die HTTP-Anfragen, der EMS-Neustart und das Warten auf die Gerätequittierung verwenden den Produktcode. [Nachweis mit Versions- und Dateihashes](raw/installer-farm-evcs-roundtrip.json)

## Abhängigkeiten

Sechs npm-Audits ergaben null hohe und null kritische Meldungen. Im Produktionsgraphen betreffen zwei moderate Einträge denselben Ajv-Hinweis. Auf den beiden geprüften Linux-Laufzeiten war die für diesen Hinweis relevante Option `$data` bei den OCPP-Validatoren ausgeschaltet. Sieben Advisory-Einträge wurden mit den Veröffentlichungen abgeglichen. Die Laufzeit-Stückliste enthält 434 Komponenten. [Audit-Auswertung](raw/npm-audit-assessment.json) · [Advisory-Abgleich](raw/official-advisories.json) · [Softwarestücklisten](raw/sbom-check.json)

## Ergebnisse für den ausgelieferten Softwarestand

| Linux-Laufzeit | Regulärer npm-Test | Ergänzende Regressionstests | Lint |
| --- | ---: | ---: | --- |
| Node.js 22.24.0 | 3392 bestanden | 443 bestanden | 0 Fehler, 6 Warnungen |
| Node.js 24.24.0 | 3392 bestanden | 443 bestanden | 0 Fehler, 6 Warnungen |

Beide Profile bestanden Build, Typprüfung und Dokumentationsprüfung. Je 999 Builddateien wurden verglichen. 998 waren bytegleich. Die unterschiedliche Datei enthält den Erstellungszeitpunkt des Installer-Manifests. Die kanonischen Dateien stammen aus dem Node-24-Build. Die ergänzenden Testzahlen enthalten Überschneidungen mit dem regulären Testlauf. [Matrix und Prüfprotokolle](raw/linux-matrix-summary.json) · [Vergleich der Builddateien](raw/build-comparison.json)

## Prüfung am Kundengerät

Die Screenshots dokumentieren eine fehlende Leistung im integrierten Messweg und einen Leistungswert im Einzeladapter zu einem anderen Zeitpunkt. Die konkrete Ursache an dieser Wallbox und die Stellwirkung an angeschlossener Hardware sind vor Ort zu bestätigen. [Installation und Vergleich im selben Messintervall](../../start/START_HIER_9.0.52.md)
