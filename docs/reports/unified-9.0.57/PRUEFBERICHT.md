# EOS Admin 9.0.57 – OCPP und Systemupdates

Prüfstand vom 18.12.2026 für den npm-Kanal `next`. Die Versionsanhebung basiert auf dem Quellstand `09ba40d10` und dem Vorgängerpaket 9.0.56. Die Gerätezuordnung und das installierte Ladeprofil werden durch die Versionsanhebung nicht geändert.

## Umfang

- [OCPP und Wiederanlauf](../../unified/OCPP_MESSUNG_WIEDERANLAUF_DE.md) behandelt die Auswahl neuerer Leistungsmessungen am einzigen Anschluss, verspätete Meldungen alter Sitzungen und das Nachlesen der Verbindungsdaten. Bei fehlender Verbindung bleiben Schreibvorgänge gesperrt. Die Anzeige trennt unbekannte Leistung, gemessene 0 W und die bestätigte Ladegrenze.
- [Manuell bestätigte Systemupdates](../../unified/SYSTEMUPDATES_APT_DE.md) nutzen APT und die Berechtigungen des Hosts auf Debian oder Raspberry Pi OS. Das Öffnen des Updatebereichs installiert keine Pakete. Die Ausführung auf echten Zielgeräten ist noch zu prüfen.

## Nachweise

| Node.js unter Linux | npm | Bestandene Tests | Bestehende Lintwarnungen |
| --- | --- | ---: | ---: |
| v22.24.0 | 10.9.9 | 3487 | 6 |
| v24.24.0 | 11.21.3 | 3487 | 6 |

Beide Profile liefen in getrennten Linux-Arbeitskopien unter einem unprivilegierten Benutzer. Build, Typprüfung, Lint, Dokumentationsprüfung und `npm test` bestanden. Die Durchläufe umfassen dieselben Tests. Es gab keine ausgelassenen oder abgebrochenen Tests. Beim Vergleich von 1.005 Builddateien unterschied sich nur ein Erzeugungszeitstempel. Die Quellverweise wurden nach der ersten Dokumentationsprüfung neu erzeugt und für beide Profile geprüft. Programmcode und Abhängigkeiten blieben dabei unverändert.

In den ersten parallelen Testläufen scheiterten vier Tests unter Node 22 und sieben unter Node 24. Das Dateiverzeichnis verwies auf 22 ersetzte Webdateien von 9.0.56. Für die Wiederholung wurde es in den isolierten Testkopien neu erzeugt und mit den Prüfsummen der Eingaben abgeglichen. Die übrigen Fehler betrafen unter anderem Zeitlimits, Prozesswechsel und die Bestandsübernahme. Während der parallelen Läufe gab es hohe Last und einen Zeitsprung unter WSL. Die genaue Ursache dieser Fehler ist offen. Die vollständigen Testläufe liefen anschließend nacheinander mit unveränderten Zeitlimits.

Der erste Lint-Aufruf unter Node 24 endete mit Prozessfehler 139. Beim zweiten Lauf brach das Hilfsskript nach der Lint-Ausgabe ab. Die vollständige Wiederholung auf denselben Quellen bestand. Die Ursache des ersten Prozessabbruchs bleibt offen. Alle gemeldeten Lintwarnungen entsprechen dem Vorgängerstand. Der separate Abgleich der nicht produktiven TS-Parallelspiegel weist weiterhin bekannte Abweichungen auf.

Ein zusätzlicher Windows-Lauf für Metadaten und Updates ergab 81 bestandene, 14 fehlgeschlagene und 11 übersprungene Tests. Der Updateprozess setzt Linux und Unix-Dateirechte voraus. Unter Linux mit Node 24 bestanden alle 106 Tests dieser Gruppe. Weitere 13 Python-Tests prüften den PackageKit-Client mit simulierten Systemdiensten.

[Tests und Prüfsummen](raw/INDEX.json) · [Laufzeitprofile](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Komponentenlisten](raw/sbom-check.json)

## Grenzen der Prüfung

Die Tests simulieren Ladegeräte und Paketdienste. Es erfolgte weder ein Eingriff an der Kundenanlage noch eine Installation von Betriebssystemupdates. Eine Produktionsfreigabe erfordert noch den [Feldtest samt Rückwechsel](../../start/START_HIER_9.0.57.md), die Plattformprüfungen und einen aktuellen Sicherheitsabgleich. Die Testergebnisse belegen keine konkrete Ladeleistung an der Kundenwallbox.
