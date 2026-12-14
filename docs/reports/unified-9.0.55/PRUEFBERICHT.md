# EOS Admin 9.0.55 – Wallbox im Leerlauf und Geräteerreichbarkeit

## Feldbefund und Änderung

Im Live-Dashboard konnte ein freier Ladepunkt nach Ablauf des letzten Wattwerts sowohl die Wallboxleistung als auch die Gebäudeaufteilung auf `--` setzen. Das ließ sich mit 9.0.53 und 9.0.54 nachstellen. Die integrierte OCPP-Laufzeit bestätigt jetzt den Leerlauf auf der aktuellen Verbindung für alle bekannten Anschlüsse. Damit kann die Anzeige die Ladeleistung mit 0 W in die Gebäudeaufteilung einsetzen. Neue Transaktionen, widersprechende aktuelle Messungen oder ein Verbindungsabbruch widerrufen die Bestätigung. Echte Messungen behalten ihren Gerätezeitstempel.

Ein einzelner Timeout beim Lesen eines Gerätes konnte den Systemstatus schon während der gültigen Messfrist rot schalten. Der Gerätestatus berücksichtigt nun die Zeit der letzten erfolgreichen Rückmeldung. In der Gerätediagnose bleiben Lese- und Verbindungsfehler nachvollziehbar.

## Zusätzliche Fehlerprüfung

Bei OCPP 1.6 konnten eine nachgelieferte 10,6-kW-Messung oder eine ältere Meldung „Charging“ eine neuere Freimeldung ohne Gerätezeitstempel überschreiben. Die Laufzeit vergleicht hierfür die Empfangszeit der ursprünglichen Freimeldung auf derselben Verbindung. Der nächste tatsächliche Ladebeginn bleibt erkennbar.

Bei OCPP 2.0.1 und 2.1 konnte eine stationsweite Meldung mit EVSE 0 und Anschluss 0 irrtümlich als Freimeldung von Anschluss 1 erscheinen. Die Verarbeitung erhält nun den Geltungsbereich der Meldung. Die WebSocket-Regressionstests mit zwei Anschlüssen und beiden Protokollversionen bestanden nach der Änderung.

## Browser und Abhängigkeiten

Die 30 Energiefluss-Szenarien in Chrome bestanden in Desktop- und Mobilansicht, darunter Leerlauf, Datenablauf und anschließendes Laden. Ein zusätzlicher Windows-Lauf bestand alle 52 gezielten Geräte- und Energieflusstests. [Browser-Ergebnisse](raw/dashboard-browser.json) · [Gezielte Prüfungen](raw/windows-targeted.log)

In den ersten Node-22-Läufen bei paralleler Prüflast erreichte ein EMS-Wiederanlauftest zweimal sein achtsekündiges Wartefenster. Er erwartet nach einem simulierten Prozessabbruch und Abschluss eines offenen Schreibvorgangs den tatsächlichen AUS-Befehl der neuen Prozessgeneration. Beim anschließenden Einzelvergleich bestanden 9.0.54 und 9.0.55 mit unverändertem Zeitlimit und derselben Prüfung der Befehlsfolge. Eine maximale Reaktionszeit auf der Kundenhardware lässt sich daraus nicht ableiten. [Zeitmessungen und Gegenproben](raw/ems-recovery-timing.json)

In sechs npm-Prüfungen gab es keine hohen oder kritischen Meldungen. Im Laufzeitpaket betrafen beide moderaten Meldungen denselben Ajv-Hinweis. Auf beiden Linux-Prüfprofilen war die betroffene Option `$data` im verwendeten OCPP-Validator deaktiviert. Die beiden Entwicklungsumgebungen meldeten 15 beziehungsweise 12 moderate Einträge. [Audit-Auswertung](raw/npm-audit-assessment.json) · [Geprüfte Paketlisten](raw/npm-audit-scopes.json)

## Geprüfter Paketstand

| Laufzeit unter Linux | Reguläre Tests bestanden | Ergänzende Tests bestanden | Lintwarnungen |
| --- | ---: | ---: | ---: |
| Node.js 22.24.0 | 3423 | 465 | 6 |
| Node.js 24.24.0 | 3423 | 465 | 6 |

Die ergänzenden Testläufe überschneiden sich mit den regulären Tests. Beide Laufzeiten bestanden Build, Typprüfung und Dokumentationsprüfung. [Matrix und Prüfprotokolle](raw/linux-matrix-summary.json) · [Vergleich der Builddateien](raw/build-comparison.json) · [Komponentenstücklisten](raw/sbom-check.json)

## Prüfung am Kundengerät

Ausstehend sind der Vergleich mit dem physischen Ladezähler, das Abstecken und erneute Laden sowie die Kontrolle des zeitweise offline gemeldeten Geräts auf der Hausanlage. [Anleitung zum Feldtest](../../start/START_HIER_9.0.55.md)
