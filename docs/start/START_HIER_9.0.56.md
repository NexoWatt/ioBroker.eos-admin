# EOS Admin 9.0.56 auf der Hausanlage prüfen

Für den Testkanal `next` sind Ladestart, Leistungsanzeige und Wiederverbindung zu prüfen. Vor dem Update die Konfiguration sichern und das bisherige Paket für einen Rückwechsel bereithalten.

1. Nach dem Update Version, aktiven Lademodus, Zielzeit und den zugeordneten Leistungsdatenpunkt mit dem bisherigen Stand vergleichen.
2. Bei verbundener, frei gemeldeter Wallbox ohne Fahrzeug 0,0 kW und den Hausverbrauch prüfen.
3. Beim Laden die Messzeit und Leistung des zugeordneten Zählers mit Ladepunktkarte und Energiefluss vergleichen. Bei 6,0 kW Gesamtverbrauch, 4,1 kW gemessener Ladeleistung und keinen weiteren separat erfassten Verbrauchern bleiben rund 1,9 kW im Gebäude.
4. Bei einer Messlücke auf die Warnung im Systemstatus achten. Sobald ein gültiger Wert vorliegt, müssen Ladeleistung und Gebäudeaufteilung wieder erscheinen. Die angeforderte Leistung kann vom Messwert abweichen.
5. Nach Ladeende und bei der nächsten Wiederverbindung prüfen, ob EOS neue Messwerte anzeigt. Bei einer erneuten Meldung `EOS_MODULE_EVENT_FAILED: ocpp` Uhrzeit und Fehlercode festhalten.

Für einen Rückwechsel die bisherige Version und die passende Sicherung verwenden. [Inbetriebnahme](../unified/COMMISSIONING.md) · [Prüfbericht](../reports/unified-9.0.56/PRUEFBERICHT.md)
