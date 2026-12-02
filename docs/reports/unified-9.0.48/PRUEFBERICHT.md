# EOS Admin 9.0.48 für den npm-Testkanal

EOS 9.0.47 konnte sich bei einer MIRA anmelden. Der Geräteeditor und Teile der Laufzeit erkannten das Verfahren anhand fester Modellkennungen. In 9.0.48 benennen die mitgelieferten WPM- und HSM-Profile das unterstützte Anmeldeverfahren. Für den eigentlichen Zugang verwendet die Laufzeit den für die jeweilige Geräteverbindung gespeicherten Wert. [Einrichtung](../../start/MIRA_GERAET_UND_LEISTUNG.md) · [OVUM-Schnittstellenhandbuch, Kapitel 6](https://susi.ovum.at/api/1/assets/7085c03c-98da-4ebf-8fb2-862e85620d7f/asset?culture=de)

## Prüfung von Geräteprofil und Bedienung

Im Transporttest hat ein zusätzliches kompatibles WPM-Messprofil mit eigener Modellkennung nach bestätigter Anmeldung 1.500 W über Modbus TCP gelesen. Ein Stellbefehl wurde abgewiesen. Die Tests für die mitgelieferten Profile umfassen auch eine gesperrte Unit ohne Code, eine abgelehnte Anmeldung, erneute Verbindung, getrennte RTU-Units und die Rückmeldung des HSM auf einen Stellbefehl. Die Übernahmetests prüfen die historischen Konfigurationsformate `devices` und `devicesJson`, einen Zahlenwert von 0 als Zugangscode und einen weiteren WPM ohne hinterlegten Code. [29 bestandene Profil-, Übernahme- und Transporttests](raw/mira-profile-tests.log)

Die Auswahl des Anmeldeverfahrens erfolgt beim Prüfen der Gerätekonfiguration und beim Erzeugen des Treibers. Sie benötigt keinen zusätzlichen Timer und keinen weiteren Abruf im Messzyklus. Die Anmeldesequenz und die Antwortprüfung auf dem Bus übernimmt bei MIRA weiterhin der Gerätetreiber.

Ein erster Chrome-Lauf erreichte beim Öffnen des Editors das Zeitlimit. Nach Ergänzung einer Prüfung auf das geladene Anmeldemodul und den ausgewählten Datensatz bestanden zwei aufeinanderfolgende vollständige Browserläufe. Ein zusätzlicher Testlauf umfasst 35 bestandene Fälle zu Gerätezugang, HTTP und Speicherung. Der Editor unterscheidet den gespeicherten Code von der Eingabe im Entwurf. Vorschau und JSON-Export schützen den Code auch bei einem zusätzlichen Modell. [Browser- und HTTP-Nachweis](raw/devices-editor.json)

## Zugangsdaten und Lieferkette

Die sechs npm-Audits für Laufzeit und Build meldeten keine Befunde mit hoher oder kritischer Einstufung. Im produktiven Abhängigkeitsbaum führt npm denselben Ajv-Hinweis über `ajv` und `ocpp-rpc` als zwei moderate Befunde. Beim installierten OCPP-Validator war die für diesen Hinweis erforderliche Option `$data` unter beiden geprüften Node-Versionen deaktiviert. Für das ausgelieferte Webserver-Modul wurden 39 Dateien mit dem npm-Original verglichen. [Bewertung und Laufzeitprüfung](raw/npm-audit-assessment.json) · [Audit je Paketbereich](raw/npm-audit-scopes.json) · [Webserver-Vergleich](raw/vendored-webserver-check.json)

## Ergebnisse der Releaseprüfung

| Laufzeit | Build und Typprüfung | Lint | Bestandene npm-Tests | Übersprungen | Fehler |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 7 Warnungen | 3274 | 0 | 0 |
| Node 24.22.1 | bestanden | 7 Warnungen | 3274 | 0 | 0 |

Der ergänzende Regressionslauf mit EMS, Gerätemodul, Sitzungen und Besitzwechsel bestand auf beiden Node-Versionen mit je 309 Tests. Er enthält auch Fälle aus der Hauptsuite. [Ergebnisse je Laufzeit](raw/linux-matrix-summary.json)

Die Builds unter Linux liefen mit einem normalen Benutzerkonto. Der Vergleich erfasste 999 erzeugte Dateien je Profil. 998 waren bytegleich. Die Auslieferung verwendet die Builddateien von Node 24. [Buildvergleich](raw/build-comparison.json) · [Prüfprotokolle](raw/INDEX.json)

## Feldabnahme

Am Kunden-WPM sind die Anmeldung, der fortlaufende Messwertempfang und der Vergleich der angezeigten Leistung mit dem Gerät offen. Weitere Hersteller brauchen einen Nachweis anhand ihres Protokolls und der eingesetzten Geräte. [Anleitung für die Hausanlage](../../start/START_HIER_9.0.48.md)
