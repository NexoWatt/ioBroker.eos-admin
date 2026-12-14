# EOS Admin 9.0.55 auf der Hausanlage prüfen

Bei dieser Version stehen der Energiefluss bei freiem Ladeanschluss und die Geräteerreichbarkeit im Mittelpunkt. Der npm-Testkanal heißt `next`.

1. Vor dem Update die Anlagenkonfiguration sichern. Nach dem Start die installierte Version, die eingerichteten Module und den bisher gewählten Betriebsmodus prüfen.
2. Die Wallbox verbunden lassen und das Fahrzeug abstecken. Meldet die Station alle Anschlüsse als frei, sollte die Live-Anzeige **0,0 kW** Ladeleistung zeigen. Den Hausverbrauch mit der Anlagenbilanz vergleichen. Bei 1,4 kW Gesamtverbrauch und ohne weitere separat erfasste Verbraucher sind **1,4 kW** zu erwarten.
3. Ein Fahrzeug anschließen und einen gewöhnlichen Ladevorgang beobachten. Ladeleistung und Zeitstempel im Dashboard mit dem zugeordneten OCPP-Leistungswert vergleichen. Die Anzeige darf nach dem Start keinen alten Wert der vorherigen Ladung übernehmen.
4. Bei einer erneuten Offline-Meldung Gerätename, Zeitpunkt, letzte erfolgreiche Messung und `info.lastError` im Gerätemodul vergleichen. „Gerät 2“ bezeichnet den zweiten gespeicherten Geräteeintrag, wenn EOS für das Dashboard keinen geeigneten Anzeigenamen hat.

Für den Rückweg das zuvor eingesetzte Paket und die dazugehörige Konfigurationssicherung bereithalten. [Inbetriebnahme und Fehlerfälle](../unified/COMMISSIONING.md) · [Prüfbericht](../reports/unified-9.0.55/PRUEFBERICHT.md)
