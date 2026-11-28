# Wallbox-Automatik und tägliches Ladeziel

Prüfstand vom 28.11.2026 im Entwicklungscheckout auf Basis von `9.0.38`, Commit `c394bcc93`. Anlass war ein Kundenbericht über ein ausgebliebenes Laden bis 07:00 Uhr nach einem Update.

## Reproduzierte Fehler und Korrekturen

| Fall | Beobachtung vor der Korrektur | Verhalten im geänderten Stand |
| --- | --- | --- |
| Begrenzte Leistung in der Nacht | Bei 11 kW Wallboxleistung, 4,6 kW Standort- oder Stationsgrenze und fehlendem PV-Überschuss wartete die Automatik trotz anstehender Abfahrt zu lange. | Tarifentscheidung und Zielplanung berücksichtigen die bindende feste Ladeleistung beim spätesten Start. Der reguläre EMS-Pfad begrenzt den ausgegebenen Sollwert weiterhin. |
| Mehrere Fahrzeuge | Ein Boost an einem zweiten Anschluss ermöglichte am ersten Anschluss einen positiven Ladestrom trotz gesperrter Tarifübersteuerung und fehlendem PV-Überschuss. | Der abschließende Befehl berücksichtigt die Freigabe für den jeweiligen Ladepunkt. |
| Neustart mit vorhandenen Einstellungen | Ein Wechsel des erkannten Gerätealias oder eine vorübergehend kürzere Liste verfügbarer Ladepunkte konnte gespeicherte Wünsche durch Standardwerte ersetzen. | Der Wiederanlauf erhält Modus und Ziel für denselben eindeutig zugeordneten Anschluss. Ein neuer Anschluss erhält seine eigenen Vorgaben. Mehrdeutige Zuordnungen stoppen die Übertragung. |
| Eingabe in der Bedienoberfläche | Ein abgewiesener Schreibauftrag konnte wie eine gespeicherte neue Zielzeit aussehen. Ein gespeichertes Ziel im PV-Modus erschien als konfiguriert, ohne den pausierten Zustand zu erklären. | Die Anzeige prüft den gespeicherten Wert. Ein erneutes Öffnen der Ansicht löst keinen Moduswechsel aus. |
| EMS-Kachel nach Altadapter-Übernahme | Die Diagnose entstand unter der bisherigen UI-Instanz, die Kachel las unter der verbundenen Admininstanz. | Zusammenfassung und Ereignisse stehen auch unter der zugehörigen Admininstanz. Die alten Datenpunkte bleiben verfügbar. |

## Prüfumfang

- Der simulierte Nachtfall verwendet eine Abfahrt um 07:00 Uhr, 60 kWh Fahrzeugkapazität, 50 % Start-SoC, 70 % Ziel-SoC und 0 W PV. Geprüft werden die Tarifentscheidung und der Befehl des finalen Wallbox-Schreibpfads. Zusätzliche Fälle betreffen expliziten PV-Modus, gesperrte Tarifübersteuerung, den Folgetag und die Zeitumstellung.
- Prüfungen mit simuliertem Controller unterscheiden den Wiederanlauf derselben Wallbox von einer neuen physischen Zuordnung. HTTP- und Browsertests prüfen abgelehnte Antworten, Rücklesen und konkurrierende Eingaben.
- Nach der Übernahme nutzt die Admin-Diagnose den bereits erzeugten kompakten Inhalt. Nur die zwei öffentlichen JSON-Datenpunkte werden zusätzlich veröffentlicht. Ein zusätzlicher Timer, ein neues Abonnement oder ein zusätzlicher Gerätezugriff ist dafür nicht erforderlich. Die zusätzliche Veröffentlichung und die neuen Installations-/Zeitplanprüfungen wurden nicht auf dem Kunden-Pi vermessen.
- Die Start-/Speichertests prüfen auch eine verspätete Leseantwort nach einer bestätigten Moduswahl sowie eine Änderung anderer Installereinstellungen bei vorübergehend geringerem Lizenzumfang. Ausgeblendete bestehende Ladepunkte bleiben gespeichert. Neue Ziele oberhalb des Limits werden abgewiesen. Eine ausdrücklich vorgenommene Löschung bleibt wirksam.
- Die Prozessprüfungen verwenden die vom jeweiligen UI-Worker tatsächlich geladene Adapter-Core-Testinstanz. Der Generator setzt den Strict-Modus für transpilierte Browserquellen ausdrücklich. Unter den separat installierten, festgeschriebenen Compilern TypeScript 5.8.3 und 6.0.3 führte die frühere implizite Voreinstellung sonst zu unnötig abweichenden Laufzeitdateien.

## Lokale Prüfergebnisse

| Umgebung und Prüfung | Ergebnis |
| --- | --- |
| Windows, Node 22.23.4 und 24.22.1, je ein gemeinsamer Lauf der Datei-Gruppen `test/eos-charging-*.test.cjs`, `test/eos-evcs-*.test.cjs` sowie der Tests für OCPP-Löschung, EMS-Bediendatenpunkte, migrierte Laufzeit und ausstehende Schreibvorgänge des Hosted Adapters | Je 118 bestanden, 0 fehlgeschlagen, 1 übersprungen. Die optionale externe OCPP21-Quelle in der für den Test vorgesehenen Version 0.4.3 lag hier nicht vor. Der vorhandenen externen Version 0.4.0 fehlt die im Test vorausgesetzte Lease-Schnittstelle. |
| Vorher-/Nachher-Vergleich für die Ladepunktzuordnung und den Erhalt der Einstellungen | Sieben gezielte Prüfungen reproduzierten die Fehler mit den ursprünglichen Produktionsdateien. Die korrigierten Fälle bestanden lokal. |
| `npm run typecheck`, Runtime-Generierung und anschließender Generatorabgleich | Bestanden. Der Generator prüfte 217 produktive Dateien. Für die abschließende Begrenzung des Host-Diagnosezugriffs bestanden zusätzlich die Typprüfung des Hosted Adapters und die direkte Prüfung von Publisher und Zielplaner. |
| `npm run lint` | Erfolgreicher Abschluss mit sieben Warnungen und null Fehlern. Die Warnungen betreffen Dateien außerhalb dieser Änderung. |
| `verify-rc73-ems-admin-overview.js`, `verify-rc65-nt-price-target-override.js`, `verify-rc61-evcs-hardening.js`, `verify-stable-1.0.18-charging.cjs`, `verify-stable-1.0.19-grid-share.cjs` und `test:charging-mode-recovery` | Bestanden mit simulierten Geräte-, Tarif- und Browsergegenstellen. |
| Windows, projektweiter Testlauf | Beim erneuten `npm test` außerhalb der Dateisandbox meldete die Unified-Gruppe 2.015 bestanden, 53 fehlgeschlagen, 36 übersprungen. Betroffen waren unter anderem Installation, Migration, TLS und Updateprüfungen. Die separat wiederholte Gruppe `test:retained` bestand mit 54 erfolgreichen Prüfungen und einem übersprungenen Fall. Der Windows-Modultest innerhalb der Dateisandbox meldete in seiner ersten Teilgruppe 663 bestanden, 17 fehlgeschlagen, 1 übersprungen. |
| Ubuntu, Node 24.22.1, normales Dienstkonto im Test | Im Unified-Lauf bestanden 2.124 von 2.138 Prüfungen, neun schlugen fehl und fünf wurden übersprungen. Vier Fälle bestanden nach Installation der im Frontend-Lockfile festgeschriebenen Pakete im gezielten Nachlauf. Die übrigen fünf Integrationsfälle schlugen mit denselben Testharnessen auch auf dem ursprünglichen Produktcode `c394bcc93` fehl. Sie betreffen zwei HTTP-/IPC-Fälle der Geräteanbindung, zwei Start-/Stoppfristen und den EMS-Wiederanlauf nach einem Absturz. |
| Ubuntu, getrennt ausgeführte Prüfgruppen | `test:retained` bestand im seriellen Nachlauf mit 55/55. Bei den Modultests bestanden 794 mit einem übersprungenen Fall. Nach dem Abgleich der Quelldateien bestanden 83/83 Diagnose-, Migrations- und Ladeprüfungen sowie 23/23 Prüfungen der Ladepunktidentität. |
| Windows, Übernahme aus UI 1.0.35 und Devices 0.5.172 | Im Gesamtlauf hatte der simulierte UI-Kindprozess die falsche lokale Adapter-Core-Kopie geladen. Nach Korrektur des Testaufbaus bestanden im separaten Lauf beide Migrationstests. Die Altinstanzen waren gestoppt, `influxdb.0` blieb zugeordnet und unter der bisherigen Geräte-ID kamen nach Neustart 1.386 W an. In diesem Testfall wurden keine Gerätebefehle versandt. |

### Zeitverhalten beim EMS-Wiederanlauf

Der serielle Windows-Test für den Absturz während eines bereits angenommenen Relaisbefehls verfehlte in einem nachverfolgten Lauf seine achtsekündige Frist. Im simulierten Controller lag nach dem Absturz eine einzelne neue Messung von 40 W. Die neue EMS-Generation las sie nach 7,603 Sekunden mit dem ursprünglichen Zeitstempel. Die Betriebsbereitschaft folgte nach 8,611 Sekunden. Beim ersten Schwellwertdurchlauf nach 10,391 Sekunden war die zehnsekündige Messgültigkeit abgelaufen. Die Störfallreaktion setzte nach 10,400 Sekunden den Ausgang auf AUS. Das zuvor erteilte EIN wurde einmal abgeschlossen. Im wiederholten Windows-Gesamtlauf bestanden alle vier anwendbaren Prozessisolationsfälle mit denselben Fristen. Die Messungen betreffen den Testrechner und den Schwellwertregler. Auf der Zielhardware sind Kaltstartzeit, erster Regeltick und tatsächliche Reaktionszeit zu messen.

## Abnahme an der Anlage

Anleitung in [EVCS-Datenpunkte und Zeit-/Zielladen](../../ui/docs/STATES_AND_DATAPOINTS_DE.md#zeit-zielladen-bis-0700-uhr-prüfen). Für eine Wiederholung im freigegebenen Testfenster den bisherigen Software- und Konfigurationsstand sichern. Einen bekannten Ladepunkt mit seiner tatsächlichen Wallbox-Rückmeldung vergleichen. Lokale Grenzen und unabhängige Schutzfunktionen bleiben aktiv. Bei einer Abweichung den Versuch beenden, Ladeprotokoll und Zeitstempel sichern und den zuvor geprüften Stand gemäß Anlagen-Rückfallplan verwenden.

Die konkrete Ursache der gemeldeten Nacht ist ohne die zeitlich zugehörigen Anlagenwerte offen. Eine Messung am Kundenfahrzeug oder an der Kundenwallbox und eine Produktionsfreigabe stehen aus.
