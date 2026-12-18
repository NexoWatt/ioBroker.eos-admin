# EOS Admin 9.0.58 – Anbieternachrichten und Dashboard

Prüfstand vom 18.12.2026 für den npm-Testkanal `next`. Ausgangspunkt ist 9.0.57 auf `master` mit dem Git-Stand `054f1caf5`. Die lokale Änderung betrifft die Nachrichtenwege und zwei Hilfebereiche. Bestehende Gerätezuordnungen, EMS-Regelung, HTTPS und Zugriffsrechte bleiben unverändert.

## Änderungen und Fehlerverhalten

- Der Admin holte ioBroker-Nachrichten ab und konnte Aktionen über die Glocke und ein eigenes Fenster anzeigen. Der aktive Abruf, die News-Abonnements und das Nachrichtenfenster entfallen. Der Assistent verzichtet auf Cloud-Empfehlungen und zugehörige Werbelinks.
- Bereits gespeicherte Kategorien im Bereich `admin` mit Endung `News` filtert EOS vor Anzeige und Zählung aus der Antwort des Hosts. Andere Kategorien bleiben erhalten. EOS löscht oder quittiert keine fremden Meldungen. Bei parallelen Admin-Instanzen ist diese Filterung auf die EOS-Oberfläche begrenzt.
- Die tägliche Node.js-Prüfung läuft separat. Ein Timer wird erst nach Abschluss angelegt. Beim Beenden wird er abgeräumt. Die Tests prüfen auch den verspäteten Abschluss beim Stoppen. Der entfallene Feed reduziert Abrufe. Eine RAM- oder CPU-Ersparnis wurde nicht gemessen.
- Die Hilfe zum Home-Bildschirm entfällt im Live-Menü und unter Einstellungen → Allgemein. Anmeldeseite, Symbol und Kioskbedienung bleiben erhalten.

## Prüfergebnisse

| Node.js unter Linux | npm | Bestandene Tests mit npm test | Gezielte Prüfungen | Bestehende Lintwarnungen |
| --- | --- | ---: | ---: | ---: |
| v22.24.0 | 10.9.9 | 3488 | 55 | 6 |
| v24.24.0 | 11.21.3 | 3488 | 55 | 6 |

Build, Typprüfung, Lint, Dokumentationsprüfung und die Tests liefen in getrennten Linux-Arbeitskopien unter WSL2 mit einem unprivilegierten Benutzer. Von 1005 verglichenen Builddateien waren 1004 bytegleich. Unterschiede betrafen ausschließlich Erzeugungszeitstempel. Die Lintwarnungen stimmen inhaltlich mit dem Vorgänger überein. In den aufgeführten Läufen wurde kein Test übersprungen oder abgebrochen. Die gezielten Prüfungen betreffen Anbieterinformationen, Hostmeldungen, Aktualisierung, Anmeldung, PWA und Kiosk. Sie überschneiden sich mit der Gesamtsuite und werden separat ausgewiesen.

[Prüfsummen und Ergebnisse](raw/INDEX.json) · [Laufzeitprofile](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Komponentenlisten](raw/sbom-check.json)

## Grenzen der Prüfung

Beim vorbereitenden Windows-Test des HTTPS-Speichers meldete die Plattform `EOS_TLS_STORAGE_UNAVAILABLE`. Die Linux-Prüfungen decken den vorgesehenen Speicherpfad ab. Das HTTPS-Verhalten wurde nicht verändert. Eine allgemeine Sperre externer Verbindungen ist nicht Bestandteil dieser Änderung.

Für eine Produktionsfreigabe sind der [Feldtest samt Rückwechsel](../../start/START_HIER_9.0.58.md), die Prüfung am realen Controller und auf Endgeräten sowie der aktuelle Sicherheitsabgleich offen. Die Mess- und Stellpfade wurden im Rahmen der automatisierten Regression geprüft. Es gab keinen Eingriff in eine Kundenanlage. Installation und Veröffentlichungssimulation des fertigen Archivs werden separat im Auslieferungsverzeichnis protokolliert.
