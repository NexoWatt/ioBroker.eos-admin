# EOS Admin 9.0.59 – bestätigte Systemupdates

NexoWatt · 18.12.2026 · Teststand für `next` auf Basis von `master`, `6823c129b` und dem lokalen Arbeitsstand. Die Produktionsfreigabe steht aus.

## Änderung und Schutzmaßnahmen

Auf dem geprüften Debian-Stand verlangte PackageKit für beide Aktionen eine interaktive Authentifizierung. Der Hintergrundprozess konnte deshalb keine Paketlisten aktualisieren und keine Updates installieren. Eine veraltete APT-Liste sperrt zusätzlich die Installation.

Unter **Einstellungen → EOS-Updates** lassen sich Listenabruf und Installation separat bestätigen. EOS zeigt die geplanten Paketänderungen an und prüft sie vor dem Start erneut. Bei gebündeltem npm erfolgt die Aktualisierung über das zugehörige Node.js-Paket. Die Änderung betrifft die Systemwartung. Bestehende Gerätezuordnungen und EMS-Regelparameter müssen bei der Abnahme erhalten bleiben.

- Die API prüft Admin-Sitzung, Herkunft, CSRF-Schutz, Erstpasswortstatus und die freigegebene Kategorie. Der Browser kann keine eigenen Paketnamen oder Befehle vorgeben.
- Für den optionalen Wartungsdienst gibt die Systemverwaltung ein Browserprofil pro Anlage frei. Die Bestätigung erfolgt über vertrauenswürdiges HTTPS mit einer kurzlebigen, auf Sitzung und Auftrag begrenzten Einmalanforderung. Der private Schlüssel verbleibt im Browser. Ein kompromittiertes Browserprofil oder Skript desselben Ursprungs bleibt ein Risiko.
- Der getrennte Dienst läuft unprivilegiert. Die Polkit-Regel beschränkt ihn auf zwei Aktionen. Die Paketinstallation erfolgt durch den Systemdienst PackageKit. Die Installation des Adapters allein erteilt keine Linux-Rechte. Nur administrativ geprüfte und geschützte Dateien dürfen für die Einrichtung verwendet werden.
- Es läuft höchstens ein Wartungsauftrag gleichzeitig. Der Eingang ist auf 32 Anfragen je Minute und 16 offene Einmalanforderungen begrenzt. Der Dienst beendet sich nach 90 Sekunden Leerlauf. Bei Verbindungsverlust wird ein unklarer Start nicht automatisch wiederholt. Eine übergebene Transaktion kann weiterlaufen. Der Paketstand muss vor jedem neuen Versuch geprüft werden. Der Ressourcenverbrauch auf der Zielhardware wurde nicht gemessen.

## Nachweise

| Node.js | npm | Gesamtsuite bestanden | Übersprungen | Separate Update-Tests bestanden | Lintwarnungen |
| --- | --- | ---: | ---: | ---: | ---: |
| v22.24.0 | 10.9.9 | 3531 | 0 | 137 | 6 |
| v24.24.0 | 11.21.3 | 3531 | 0 | 137 | 6 |

Die Linux-Prüfungen liefen unter WSL2 auf x86_64 mit einem normalen Benutzerkonto. Die zusätzlichen Tests überschneiden sich mit der Gesamtsuite. Die 52 Python-Tests prüften die PackageKit-Anbindung, die Einrichtung und den Wartungsdienst mit lokalen Testdaten und simulierten Systemaktionen. Sie installieren keine Betriebssystempakete. Beide Typprüfungen und Lintläufe endeten ohne Fehler. Die geänderten Update-Pfade bestanden zusätzlich die strengen TypeScript- und ESLint-Profile.

Von 1.005 zunächst verglichenen Builddateien unterschieden sich nur die Erstellungszeiten in einem Manifest. Nach der Versionssperre stimmten in beiden abschließenden Builds alle 997 kontrollierten Ausgabedateien mit dem vorgesehenen Bestand überein. Die erste Dokumentationsprüfung erkannte einen veralteten Quellhash. Nach der Neuerstellung von drei Dokumentationsdateien bestanden beide Prüfungen mit 332 Modulbeschreibungen. Der abschließende Quellabgleich umfasst die Dateien des geprüften Stands außer dem aktuellen Prüfbericht samt Rohdaten und den zwei daraus erzeugten Prüfsummenregistern.

Im ersten parallel ausgeführten Node-22-Lauf überschritten zwei Tests ihre Zeitgrenzen. Acht HTTP-Anfragen bei blockierter Sitzungsprüfung wurden nicht alle innerhalb des 200-ms-Testfensters beantwortet. Beim simulierten EMS-Absturz blieb der manuelle Start wie vorgesehen gesperrt, der automatische Wiederanlauf nach Abschluss des Schreibvorgangs erreichte die Bereitschaft aber nicht innerhalb von acht Sekunden. Die unveränderten Einzeltests bestanden anschließend achtmal bzw. dreimal. Auch die komplette Wiederholung unter Node.js 22 ohne parallel laufende Node-24-Gesamtsuite bestand. Die Ursache der Zeitüberschreitungen ist nicht abschließend geklärt. Vor Kundeneinsatz ist der Wiederanlauf unter Last auf Zielhardware zu prüfen. [Nachweise der Wiederholungen](raw/rechecks.json)

[Ergebnisse und Prüfsummen](raw/INDEX.json) · [Laufzeitprofile](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Python-Tests](raw/maintenance-python.log) · [Komponentenlisten](raw/sbom-check.json) · [Sicherheitsprüfung](raw/security-review.json)

## Sicherheitsbefunde und offene Abnahme

**Der gezeigte Paketstand `1.3.1-1+deb13u1` bleibt für die Wartung über EOS gesperrt.** Der [Herstellerhinweis zu PackageKit](https://github.com/PackageKit/PackageKit/security/advisories/GHSA-rrjq-gjgq-xvgj) betrifft das APT-Backend. EOS verlangt eine geprüfte Distributionsversion ab 1.4.1 sowie eine passende laufende Version. Rückportierungen unterhalb dieser Grenze brauchen eine eigene Prüfung. Die lokale APT-Vorschau bleibt verfügbar. Die Systemverwaltung muss bereits vorhandene Dienste unabhängig von EOS anhand der [Debian-Hinweise](https://security-tracker.debian.org/tracker/source-package/packagekit) absichern.

Die Laufzeitprüfung mit `npm audit --omit=dev` meldete keine hohen oder kritischen und zwei mittlere Einträge. Beide betreffen [Ajv über ocpp-rpc](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6). Im geprüften Aufrufpfad ist die dafür erforderliche Option `$data` nicht aktiviert. Eine kompatible Korrektur und die erneute Prüfung bleiben offen. Der Teststand ändert keine OCPP-Abhängigkeit.

Vor der Freigabe auf abgesicherten Testsystemen mit Debian und Raspberry Pi OS die Paketquellen und Sicherheitsstände, Polkit, die tatsächliche Installation, den Abbruch, einen Stromausfall, die Wiederherstellung und den Wiederanlauf von ioBroker mit realen Geräten prüfen. Das Zurücksetzen des Adapters macht ein Linux-Update nicht rückgängig. Die Prüfungen am fertigen npm-Archiv werden getrennt im Auslieferungsverzeichnis dokumentiert.

[Abnahme und Rückfall](../../start/START_HIER_9.0.59.md) · [Einrichtung und Widerruf](../../../deploy/maintenance/README.md) · [Systemupdates](../../unified/SYSTEMUPDATES_APT_DE.md)
