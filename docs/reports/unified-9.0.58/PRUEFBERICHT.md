# EOS Admin 9.0.58 – OCPP-Leistungsmessung, Anbieternachrichten und Dashboard

Prüfstand vom 18.12.2026 für den npm-Testkanal `next`. Ausgangspunkt ist der erste unveröffentlichte Stand von 9.0.58 auf `master` mit dem Git-Stand `ce1dc20a5`. Die Nacharbeit betrifft die Messung der Ladeleistung und die Messwertabfrage. Bestehende manuelle Zuordnungen, Ladegrenzen, HTTPS und Zugriffsrechte bleiben erhalten.

## Korrektur der OCPP-1.6-Messung

- Ein Anschluss konnte Wirkleistung am Eingang melden, während der gemeinsame Leistungsdatenpunkt leer oder veraltet blieb. Der lokale Vergleich mit dem separaten ioBroker.ocpp 1.1.0 zeigte, dass dieser die Messgröße unabhängig vom Messort darstellt. EOS behält die Prüfung des Messorts bei und akzeptiert den Eingangswert einer eindeutigen Einzelstation jetzt auch für `measurements.powerW`. Bei einem zweiten Anschluss fällt diese Zuordnung weg. Ladeprofil, Stromangebot und Spannungen ersetzen keine gemessene Leistung.
- Der Test mit 10.547,58 W lieferte vor der Änderung keinen Istwert. Er prüft die automatische Zuordnung, einen EMS-Zyklus und die einmalige Bilanzierung im Energiefluss. WebSocket-Tests prüfen gleiche Messwerte mit fortschreitender Gerätezeit, 0 W, doppelte und verspätete Meldungen sowie den Wechsel der Verbindung.
- Der normale Abfrageabstand von 60 Sekunden war für den Ladebetrieb zu lang. Im reproduzierten Fall verschoben abgeschlossene Stellbefehle die Messanfrage erneut. Der bestehende Timer prüft bei aktivierter OCPP-1.6-Abfrage einmal pro Sekunde die Zeitstempel im Speicher. Bei gemeldetem Laden fordert EOS nach vier bis fünf Sekunden ohne frische Leistung Messwerte an. Die Messanfrage hat ihre eigene Zeitgrenze. Laufende Stellbefehle haben Vorrang. Die reguläre Zustandsveröffentlichung bleibt getrennt.
- Die Tests mit simulierter Zeit prüfen laufende und wiederkehrende Profilbefehle, einen langsamen Verbindungscheck, deaktivierte Abfragen, Ausbleiben der Leistung trotz zweier akzeptierter Anfragen, Sperrzeiten, Warteschlangen und das Beenden. Nach zwei erfolglosen angenommenen Anfragen bleibt die reguläre Abfrage aktiv. Ausgebliebene oder abgelehnte Messungen bleiben erkennbar. Es gibt keinen neuen dauerhaften Timer oder Schreibauftrag an die Gerätekonfiguration. Die tatsächliche CPU- und RAM-Last einer Kundenanlage wurde nicht gemessen.

### Messung über einen lokalen WebSocket

Eine simulierte OCPP-1.6-Station antwortete bei normal laufender Uhr auf fünf gezielte Abfragen. Währenddessen wurden fünf Ladeprofile gesendet. Die Abstände zwischen den sechs empfangenen Leistungswerten betrugen 4,863 / 4,021 / 4,031 / 4,037 / 4,024 Sekunden. Die Werte 2.804 / 4.137 / 4.137 / 2.804 / 4.137 / 4.137 Watt lagen jeweils mit demselben Quellzeitstempel in beiden Datenpunkten vor. Der Test prüfte auch die Bestätigung gegenüber dem EMS. Der Nachweis bezieht sich auf den lokalen WebSocket unter Windows. Er misst keine reale Wallbox und keine Anlagenlatenz. Prüfskript und Ausgabe befinden sich im ZIP der Installationsprotokolle.

## Bereits enthaltene Änderungen

- Der Admin holte ioBroker-Nachrichten ab und konnte Aktionen über die Glocke und ein eigenes Fenster anzeigen. Der aktive Abruf, die News-Abonnements und das Nachrichtenfenster entfallen. Der Assistent verzichtet auf Cloud-Empfehlungen und zugehörige Werbelinks.
- Bereits gespeicherte Kategorien im Bereich `admin` mit Endung `News` filtert EOS vor Anzeige und Zählung aus der Antwort des Hosts. Andere Kategorien bleiben erhalten. EOS löscht oder quittiert keine fremden Meldungen. Bei parallelen Admin-Instanzen ist diese Filterung auf die EOS-Oberfläche begrenzt.
- Die tägliche Node.js-Prüfung läuft separat. Ein Timer wird erst nach Abschluss angelegt. Beim Beenden wird er abgeräumt. Die Tests prüfen auch den verspäteten Abschluss beim Stoppen. Der entfallene Feed reduziert Abrufe. Eine RAM- oder CPU-Ersparnis wurde nicht gemessen.
- Die Hilfe zum Home-Bildschirm entfällt im Live-Menü und unter Einstellungen → Allgemein. Anmeldeseite, Symbol und Kioskbedienung bleiben erhalten.

## Prüfergebnisse

| Node.js unter Linux | npm | Bestandene Tests mit npm test | Gezielte Prüfungen | Bestehende Lintwarnungen |
| --- | --- | ---: | ---: | ---: |
| v22.24.0 | 10.9.9 | 3498 | 191 | 6 |
| v24.24.0 | 11.21.3 | 3498 | 191 | 6 |

Build, Typprüfung, Lint, Dokumentationsprüfung und die Tests liefen in getrennten Linux-Arbeitskopien unter WSL2 mit einem unprivilegierten Benutzer. Von 1005 verglichenen Builddateien waren 1004 bytegleich. Unterschiede betrafen ausschließlich Erzeugungszeitstempel. Die Lintwarnungen stimmen inhaltlich mit dem Vorgänger überein. In den aufgeführten Läufen wurde kein Test übersprungen oder abgebrochen. Die gezielten Prüfungen betreffen OCPP, EMS, Energiefluss, Anbieterinformationen, Hostmeldungen, Aktualisierung, Anmeldung, PWA und Kiosk. Sie überschneiden sich mit der Gesamtsuite und werden separat ausgewiesen.

[Prüfsummen und Ergebnisse](raw/INDEX.json) · [Laufzeitprofile](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Komponentenlisten](raw/sbom-check.json)

## Grenzen der Prüfung

Beim Windows-Vorlauf fehlte die Vergleichsinstallation des OCPP-2.1-Adapters für einen Test. Die Linux-Profile nutzen dafür die lokale Version 0.4.2. Das zusätzliche strengere Lintprofil zu `modules/ocpp/runtime.js` meldet vor und nach der Korrektur dieselben 42 Bestandsbefunde außerhalb des regulären Projektlaufs. In der separaten Prüfung der Messwertverarbeitung, der Frischeprüfung und der betroffenen OCPP-Modultests gab es nach Entfernung vier ungenutzter Variablen keine Befunde. Diese sind bei der weiteren Typisierung des Laufzeitmoduls zu bereinigen. Das HTTPS-Verhalten wurde nicht verändert. Eine allgemeine Sperre externer Verbindungen ist nicht Bestandteil dieser Änderung.

Für eine Produktionsfreigabe sind der [Feldtest samt Rückwechsel](../../start/START_HIER_9.0.58.md), die Prüfung am realen Controller und auf Endgeräten sowie der aktuelle Sicherheitsabgleich offen. Die Mess- und Stellpfade wurden im Rahmen der automatisierten Regression geprüft. Das tatsächliche Sendeintervall und die Unterstützung von TriggerMessage müssen an der Wallbox geprüft werden. Es gab keinen Eingriff in eine Kundenanlage. Installation und Veröffentlichungssimulation des fertigen Archivs werden separat im Auslieferungsverzeichnis protokolliert.
