# OVUM MIRA nach Geräteübernahme am 2. Dezember 2026

Arbeitsstand auf Basis von EOS Admin 9.0.46, Commit `a4d080eec`, Node.js 24.22.1 unter Windows.

## Anmeldung und Gerätezuordnung

Die Feldmeldung für WPM Unit 111 entsteht nach einer gültigen Antwort auf die Modbus-Statusabfrage. Das WPM verlangt eine Anmeldung und der laufende Treiber hat für diese Unit keinen Code. Ob früher ein Code eingetragen war, lässt sich aus dieser Meldung nicht ermitteln. Die Abnahme am Gerät erfordert den anlagenspezifischen Code, einen fortlaufenden Empfangszeitstempel und einen Vergleich der gemessenen elektrischen Leistung mit dem Gerät. [Anleitung zur Feldprüfung](../start/MIRA_GERAET_UND_LEISTUNG.md)

Der Geräteeditor kennzeichnet den gespeicherten Zustand des Codefelds für MIRA über TCP und RTU. Im Browser wurde das Übernehmen, Beibehalten und Entfernen mit Testgeräten geprüft. Die bestehende Speicherung und Modbus-Anmeldung wurden beibehalten. [Browserprüfung](../../modules/devices/checks/hostedEditor.check.js) · [Transporttests](../../modules/devices/test/ovumMiraTransport.test.js)

Bei übernommenen Konfigurationen konnte der Planner eine unveränderte WPM-Messung am bisherigen Verbraucherplatz als manuell geändert einstufen. Im reproduzierten Fall stand die eindeutige Gerätezuordnung ausschließlich in der älteren Liste der Verbraucher. Der Planner erkennt diese Zuordnung bei übereinstimmendem Eigentümer, Platz und Messpunkt. Explizit entfernte Zuordnungen, fremde Eigentümer und Altkonfigurationen mit Stellbefehlen werden bei dieser Wiederherstellung geschützt. Ob die Kundenkonfiguration genau diesen Aufbau hat, ist offen. Der Hinweis im Editor beschreibt deshalb eine unbestätigte Zuordnung. [Regression für Verbraucher 2](../../test/eos-mira-commissioning.test.cjs)

## Lokale Prüfung

Der Backend-Build und die Projekt-Typprüfung waren erfolgreich. 222 Tests zu Gerätezuordnung, EMS-Integration, Konfigurationsspeicherung und MIRA bestanden im abschließenden Lauf. In einem ersten Lauf brach bei einem separaten Ladepunkt-Neustarttest die Verbindung zum UI-Prozess ab. Beim Einzelwiederholungslauf bestanden alle 15 Tests dieser Datei. Die Ursache des einmaligen Abbruchs ist offen. [Integrationstests für die Prozessübergabe](../../test/eos-device-ems-web-pipeline.test.cjs)

Der projektweite Lintlauf endete erfolgreich mit sieben Warnungen in unveränderten Dateien. Die Browserprüfung mit Testgeräten bestätigte außerdem das Speichern, Beibehalten und Entfernen des Codes über den integrierten Editor. Der gemessene Textkontrast des Hinweises lag in den geprüften Ansichten bei mindestens 4,5 zu 1. Die Feldprüfung am WPM steht aus.
