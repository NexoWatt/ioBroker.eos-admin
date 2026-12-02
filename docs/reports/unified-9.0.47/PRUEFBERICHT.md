# EOS Admin 9.0.47 für den npm-Testkanal

Diese Version baut auf 9.0.46 auf. Der MIRA-Geräteeditor unterscheidet einen gespeicherten Modbus-Login-Code von einer Geräteverbindung ohne hinterlegten Code. Bei einer Bestandsübernahme kann EOS eine bestehende WPM-Messung am bisherigen Verbraucherplatz wiedererkennen, wenn Gerät und physischer Messpunkt eindeutig übereinstimmen. Änderungen an der Zuordnung bleiben geschützt. [Fehlerbild und Fachprüfung](../MIRA_GERAETEUEBERNAHME_2026-12-02.md)

Unter Windows bestanden 84 gezielte Geräte- und MIRA-Tests und der Chrome-Test für den integrierten Editor. In einem ergänzenden Prozesslauf brach beim Neustarttest für einen entfernten Ladepunkt die Verbindung zum UI-Prozess ab. Beim isolierten Wiederholen bestanden Haupt- und Untertest. Die Protokolle enthalten beide Ergebnisse. [Prüfumfang und Ergebnisse](raw/mira-fokus-47.json)

## Abhängigkeiten

Der erste Installer-Audit meldete für React Router 7.18.4 zwei Sicherheitsprobleme. Der Installer verwendet jetzt `react-router-dom` und `react-router` 7.18.5. Die SHA-512-Prüfsummen beider Archive stimmten mit der öffentlichen npm-Registry überein. [Audit vor dem Patch](raw/npm-installer-audit-before.json) · [Paketnachweis](raw/installer-router-provenance.json) · [Meldung zum serverseitigen Rendering](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) · [Meldung zur Deserialisierung](https://github.com/advisories/GHSA-qhgm-jj2j-75wj)

Nach dem Patch meldete der Installer-Audit null Einträge. Im Produktions-Lockfile des Adapters blieben zwei moderate Einträge zu Ajv über OCPP. Hohe und kritische Einträge lagen dort bei null. Installationsprüfungen können bei abweichender Auflösung von Unterabhängigkeiten andere Zählwerte ergeben. [Installer-Audit](raw/npm-installer-audit.json) · [Produktions-Audit](raw/npm-runtime-audit.json) · [Prüfumfang und Lockfile-Prüfsummen](raw/npm-audit-scopes.json)

In Chrome 158 bestanden sechs Navigationsprüfungen mit dem gebauten Installer. Der Wechsel zur Historieneinrichtung, die Rückkehr zum Installer und der Seitenaufruf nach dem Neuladen zeigten die erwartete Ansicht. Die Testumgebung simulierte die Sitzungs- und Historien-API. [Browserprüfung](raw/browser-installer-hashrouter.json)

## Ergebnisse der Releaseprüfung

| Laufzeit | Build und Typprüfung | Lint | Bestandene npm-Tests | Übersprungen | Fehler |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 7 Warnungen | 3269 | 0 | 0 |
| Node 24.22.1 | bestanden | 7 Warnungen | 3269 | 0 | 0 |

Die Builds unter Linux liefen mit einem normalen Benutzerkonto. Der Vergleich erfasste 999 erzeugte Dateien je Profil. 998 waren bytegleich. Die Auslieferung verwendet die Builddateien von Node 24. [Buildvergleich](raw/build-comparison.json) · [Prüfprotokolle](raw/INDEX.json)

## Feldabnahme

An der Hausanlage sind Modbus-Anmeldung, Empfang der WPM-Messwerte und die Zuordnung zum vorhandenen Verbraucherplatz mit dem tatsächlichen Gerät zu prüfen. Den Login-Code am MIRA-Display ablesen und nur lokal in der Geräteverbindung eingeben. [Installation und Feldprüfung](../../start/START_HIER_9.0.47.md)
