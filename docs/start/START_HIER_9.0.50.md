# EOS 9.0.50 auf der Hausanlage testen

Dieser Teststand zeigt bei OCPP 1.6, welche Messgrößen die Wallbox meldet und an welcher Stelle sie die Leistung misst. Die Prüfung funktioniert mit einer frisch eingerichteten EOS-Installation und dem integrierten OCPP-Modul.

## Installation

Die aktuelle ioBroker-Konfiguration sichern, das geprüfte TGZ auf den ioBroker-Host kopieren und den Adapter außerhalb einer laufenden Ladung aktualisieren. Beim Adapterneustart verbindet sich die Station erneut.

```sh
iobroker url /pfad/zur/iobroker.eos-admin-9.0.50.tgz eos-admin
```

In einem npm-Projekt installiert `npm install ./iobroker.eos-admin-9.0.50.tgz` die lokale Paketdatei. Für den Testkanal lautet der Veröffentlichungsbefehl `npm publish ./iobroker.eos-admin-9.0.50.tgz --tag next`. Für den Rückfall das bisher eingesetzte TGZ bereithalten und denselben ioBroker-Installationsweg verwenden.

Läuft für einen Vergleich gerade der separate OCPP-Adapter, den Ladevorgang regulär beenden und dessen Messwerte mit Zeitstempel festhalten. Für den Test mit EOS den separaten Adapter stoppen, seinen gestoppten Zustand prüfen und den integrierten OCPP-Prozess aktivieren. Die Station muss sich mit dem für EOS eingestellten Port verbinden. Der Objektbaum des Altadapters kann für den Vergleich erhalten bleiben.

## Ersten Ladevorgang prüfen

1. Im EOS-Admin unter **OCPP-Ladestationen** die verbundene Station öffnen. **Wichtige Datenpunkte** zeigt ihren tatsächlichen Stationspfad. Unter diesem Pfad in den ioBroker-Objekten `health.meterSampleProfile` öffnen. Das Feld `sampledAt` enthält die Gerätezeit. `measurements` nennt die Messgrößen, Einheiten, Messorte und Phasen des zuletzt erfassten Messzeitpunkts.
2. Während das Fahrzeug lädt, die Feldanzeige der Wallbox und die zugehörigen EOS-Messwerte zum selben Zeitpunkt vergleichen.

| Was die Station meldet | Wo der Wert erscheint |
| --- | --- |
| Zugeordnete aktuelle Gesamtwirkleistung am Ausgang | `measurements.powerW` in W und `health.powerFresh = true`. Bei gemessenen 11 kW werden etwa 11.000 W erwartet. |
| Direkte Gesamtwirkleistung am Eingang, als `Power.Active.Import` mit `location: Inlet` über Anschluss 1 gemeldet | `measurements.reportedInletPowerW_c1` in W. Sein ioBroker-Zeitstempel zeigt das Alter der Messung. Der Eingang kann auch den Eigenverbrauch der Station oder weitere Ladeanschlüsse versorgen. |
| Nur Intervallenergie in Wh und Phasenspannungen in V | Energie und Spannungen haben eigene Messwerte. Für die aktuelle Ladeleistung fehlt eine Wirkleistungsmessung. |

Eine Stationsverbindung kann auch bei fehlender Ladeleistung intakt sein. Für den Feldvergleich reichen die Gerätezeit, die Messgrößen aus `health.meterSampleProfile` und der zeitgleiche Vergleichswert des Wallboxzählers. Für Messungen an mehreren Anschlüssen auf die Anschlussnummer des Datenpunkts achten. [Technische Beschreibung](../../modules/ocpp/README.md)
