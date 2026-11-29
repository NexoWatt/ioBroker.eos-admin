# EOS Admin 9.0.45 für den Testkanal

9.0.45 baut auf dem bei npm unter `next` veröffentlichten Paket 9.0.44 auf. Die SHA-512-Prüfsumme der aufbewahrten Vorgängerdatei stimmt mit dem npm-Eintrag überein. Der neue Stand enthält die vereinfachte Einrichtung der Betriebsstrategien sowie die Korrekturen für Wallbox, Ladehistorie, Speicherfarm, Heizstufen und Datenpunkteinheiten bis Commit `a3bf45aa0`. [Vergleich mit der Registry](raw/registry-check.json) · [Reproduzierte Fehler und Korrekturen](../EMS_REGELPFADE_2026-11-29.md)

## Paket und Update

Das TGZ ist für den npm-Testkanal `next` vorgesehen. Die Installation auf der Hausanlage erfolgt mit dem exakten Paket oder dem mitgelieferten versionsgebundenen Test-Repositoryeintrag. In der Lieferung enthalten sind die Prüfsummen, die Ergebnisse der sauberen Paketinstallation und die Veröffentlichungsprobe. [Einrichtung und Abnahme](../../start/START_HIER_9.0.45.md)

## Abhängigkeiten

Der aktuelle npm-Abgleich des Produktions-Lockfiles meldete zwei moderate Einträge in derselben OCPP-Abhängigkeitskette und keine hohen oder kritischen Einträge. Die Meldung für Ajv setzt die aktivierte Option `$data` voraus. Der mitgelieferte OCPP-Validator setzt ausschließlich `strictSchema: false`. Für diesen Aufruf gilt die deaktivierte Voreinstellung von `$data`. [Auditprotokoll](raw/npm-runtime-audit.json) · [Sicherheitsmeldung](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) · [Ajv-Voreinstellungen](https://ajv.js.org/options.html#option-defaults)

## Abgleich mit der Vorversion

Beim Vergleich mit dem ausgelieferten 9.0.44-TGZ waren von 218 JavaScript-Laufzeitdateien 191 bytegleich. In 14 änderte sich die Funktion, in weiteren 13 ausschließlich die Dokumentation. Bei den separat gepflegten TypeScript-Entwicklungsspiegeln wurden 17 historische Abweichungen behoben. Alle 96 verbleibenden Abweichungen bestanden bereits bei 9.0.44. Die Dokumentationsprüfung erfasst 332 Quellen. [Vergleich mit den ausgelieferten Dateien](raw/runtime-source-review.json)

Die zusätzliche fachliche Prüfung bestand alle 112 Fälle, darunter das nächtliche Ladeziel, begrenzter Netzbezug, mehrstufige Heizung, tatsächliche Geräterückmeldung und Wiederherstellung der Ladehistorie. [Fachliche Testfälle](raw/ems-field-scenarios.log)

## Ergebnisse der Releaseprüfung

| Laufzeit | Build und Typprüfung | Lint | Bestandene npm-Tests | Übersprungen | Fehler |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 7 Warnungen | 3236 | 0 | 0 |
| Node 24.22.1 | bestanden | 7 Warnungen | 3236 | 0 | 0 |

Beide Builds wurden unter Linux mit einem normalen Benutzerkonto ausgeführt. Der Vergleich erfasste 999 erzeugte Dateien je Profil. 998 davon waren bytegleich. Die Auslieferung verwendet die geprüften Builddateien von Node 24. [Buildvergleich](raw/build-comparison.json) · [Vollständige Prüfläufe](raw/INDEX.json)

Die gesonderten EMS-Prüfungen behandeln zusätzlich das Speichern der Strategie, Wh und kWh in der Ladehistorie, die Übergabe von Stellwerten zwischen Reglern, SI-Einheiten und die physische Rückmeldung von Heizstufen. Die Dokumentationsprüfung bestätigt 332 Quellen und 333 Verzeichnisseiten. [Node 22](raw/node22-emsrelease.log) · [Node 24](raw/node24-emsrelease.log)

Die Betriebsstrategie und der Energiefluss wurden in Chrome mit simulierten Anlagendaten geprüft. [Einrichtung im Browser](raw/browser-operating-strategies.json) · [Energiefluss](raw/browser-energyflow.json)

## Feldabnahme

An der Hausanlage stehen die physikalischen Messungen der Netzaufnahme beim Wechsel zwischen einer und drei Phasen, der Rückmeldung jeder Heizstufe und der Speicherleistung nach dem tatsächlichen Neustart aus. Beim ersten Nachtversuch den gespeicherten Lademodus und das Ziel um 07:00 Uhr dokumentieren und die gemessene Ladeleistung mit der Stationsantwort vergleichen. Für bereits früher ausgebliebene Historieneinträge sind separate Stations- oder Zähleraufzeichnungen erforderlich. [Feldprüfungen](../../start/START_HIER_9.0.45.md)
