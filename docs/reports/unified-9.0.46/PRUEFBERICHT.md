# EOS Admin 9.0.46 für den Testkanal

9.0.46 baut auf dem öffentlichen npm-Paket 9.0.45 auf. Die SHA-512-Prüfsumme der für die Updateprobe verwendeten Vorgängerdatei stimmt mit dem Eintrag der npm-Registry überein. Das neue Paket ist für den Kanal `next` und einen Test auf der Hausanlage vorgesehen. [Abgleich des Vorgängers](raw/registry-check.json) · [Anleitung zur Installation und Abnahme](../../start/START_HIER_9.0.46.md)

## Anmeldung und Geräte

Eine reguläre Anmeldung über die EOS-Oberfläche erhält ein gleitendes Zeitfenster von 60 Minuten nach der letzten bestätigten Bedienung. Für einen verbundenen Admin-Socket gilt dieselbe Frist. Die Erweiterung der im Controller gespeicherten Browserberechtigung erfolgt gebündelt bei Bedarf. Eine manuelle Abmeldung widerruft die betroffene Anmeldung. Für die Funktionsprüfung sind deshalb sowohl eine länger als eine Stunde bediente Sitzung als auch eine vollständig inaktive Sitzung relevant. [Sitzungs- und Socketregression](../../../test/eos-session-security.test.cjs) · [HTTP-Integration](../../../test/eos-idle-integration.test.cjs)

Beim Kunden ist die separate Devices-Instanz gestoppt. Im Test verarbeitet ein integrierter Gerätetreiber den neu eingerichteten WPM und den übernommenen Zähler. Die Zuordnung wurde über HTTP gespeichert und nach einem Neustart des Gerätemoduls erneut gelesen. Der WPM belegte wieder denselben Verbraucherplatz. Die bisherige Datenpunkt-ID des Zählers blieb für die Historie erhalten. Für die Abnahme am Gerät sind WPM-Messung und HSM-Steuerung separat zu bestätigen. [Fachprüfprotokoll](raw/geraete-sitzungen-windows.log) · [Gerät und Leistungsanzeige](../../start/MIRA_GERAET_UND_LEISTUNG.md)

In Chrome 158 bestanden alle zehn Prüfungen für Anmeldung und Kiosk. Für die MIRA-Anzeige wurden simulierte Messungen aus identischen und getrennten Quellen, eine Messlücke und ein bestätigter Nullwert im Browser geprüft. [Anmeldung und Kiosk](raw/browser-session-final.json) · [Energiefluss der Wärmepumpe](raw/browser-mira-final.json)

## OCPP und Energiefluss

Mit dem Dashboard aus dem unveränderten 9.0.45-Tarball wurde die Meldung „Ladepunkt offline“ bei neueren Stationsdaten reproduziert. Bei gleichen Eingangsdaten zeigte 9.0.46 „Lädt · 3,7 kW“. Ein entfernter Kanal blieb aus der Zählung, eine anschließend gemeldete Trennung erschien als „Ladepunkt offline“. [Vorher-/Nachher-Protokoll](raw/ocpp-dashboard-9045-to-9046.json)

Die Laderegelung prüft die Stationsverbindung und die aktuelle Sitzung auch dann, wenn während der Ausgangsberechnung eine neue Meldung eintrifft. Die Prüfungen umfassen einen neuen Heartbeat während der Berechnung, einen Sitzungswechsel während der Freigabe und einen Verbindungsverlust vor dem Einschalten. Die Dashboardanzeige wurde in Chrome auf Deutsch, Englisch und Niederländisch geprüft. [Regelung und Admin-Ereignisse](raw/ocpp-regelung-windows.log) · [Browserprotokoll](raw/browser-ocpp-status-final.json)

Die Diagnose hatte einen fehlenden Gebäudewert als 0 W protokolliert und mit einer unvollständigen Bilanz verglichen. Der neue Vergleich übernimmt die geprüfte Messung und deren Verfügbarkeit. Bei 930 oder 940 W Netzbezug und unvollständiger Bilanz bleibt die Gebäudelast offen. Eine vollständige Bilanz, ein bestätigter Direktzähler von 0 W und eine echte Abweichung von 930 W wurden getrennt geprüft. Im selben Lauf erreichten wiederholte Heartbeats des OCPP-Prozesses die EMS-Datenpunkte in beiden Namensräumen über die vollständigen 20 Sekunden der Simulation. Der Lauf umfasst 48 bestandene Prüfungen. [Energiefluss und Datenpunktverteilung](raw/energiefluss-routing-windows.log)

## Abhängigkeiten

Beim ersten Abruf meldete npm für den Produktionsstand einen kritischen Eintrag zu `cross-spawn`, einen hohen zu `ws` und einen niedrigen zu `node-forge`. Das Release-Lockfile führt `cross-spawn` 7.1.0, `ws` 8.23.1 und `node-forge` 1.4.4. Beim erneuten Abruf nach der Änderung meldete npm in diesen drei Schweregraden jeweils null Einträge. [Erster Auditlauf](raw/npm-runtime-audit-before.json) · [Audit nach dem Update](raw/npm-runtime-audit.json) · [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [node-forge](https://github.com/advisories/GHSA-w73w-hhm4-q25p)

Zwei moderate Einträge betreffen dieselbe Ajv-Meldung über `ocpp-rpc`. Die Meldung setzt die aktivierte Option `$data` voraus. Der mitgelieferte OCPP-Validator verwendet die Voreinstellung mit deaktiviertem `$data`. [npm-Audit](raw/npm-runtime-audit.json) · [Sicherheitsmeldung](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) · [Ajv-Voreinstellungen](https://ajv.js.org/options.html#option-defaults)

Der Abgleich der Paketdateien zeigte einen falsch angegebenen Versionswert im Entwicklungs-Lockfile der UI. URL, SHA-512-Prüfsumme und beide installierten Paketkopien von `@grpc/proto-loader` gehörten zu 0.8.1. Das Lockfile führt nun ebenfalls 0.8.1. Die Abhängigkeiten `@grpc/grpc-js` und `google-gax` erlauben diese Version. [Öffentliche Paketmetadaten](https://registry.npmjs.org/@grpc%2fproto-loader/0.8.1)

## Ergebnisse der Releaseprüfung

| Laufzeit | Build und Typprüfung | Lint | Bestandene npm-Tests | Übersprungen | Fehler |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 7 Warnungen | 3268 | 0 | 0 |
| Node 24.22.1 | bestanden | 7 Warnungen | 3268 | 0 | 0 |

Die Builds unter Linux liefen mit einem normalen Benutzerkonto. Der Vergleich erfasste 999 erzeugte Dateien je Profil. 998 waren bytegleich. Die Auslieferung verwendet die Builddateien von Node 24. [Buildvergleich](raw/build-comparison.json) · [Prüfprotokolle](raw/INDEX.json)

## Feldabnahme

An der Hausanlage stehen das Arbeiten mit den tatsächlichen Browsern und die Abnahme der Wärmepumpe einschließlich tatsächlich rückgemeldeter Messwerte und der zutreffenden Gerätezuständigkeit aus. Vor der Inbetriebnahme sind die auf der Anlage konfigurierten Schnittstellen und Geräteadressen zu bestätigen. [Feldanleitung](../../start/START_HIER_9.0.46.md)
