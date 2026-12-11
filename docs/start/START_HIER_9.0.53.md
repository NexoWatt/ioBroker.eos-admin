# EOS Admin 9.0.53 auf der Hausanlage prüfen

1. Vor dem Update eine Sicherung anlegen und den gewählten Wallbox-Leistungsdatenpunkt sowie den aktiven Lademodus festhalten.
2. Die TGZ auf den ioBroker-Host kopieren. Für die bestehende Instanz `iobroker url /pfad/zur/iobroker.eos-admin-9.0.53.tgz eos-admin` ausführen und den Pfad anpassen. Im Admin nach dem Neustart die Version 9.0.53 kontrollieren.
3. Während einer Ladung mehrere Messzeiten des gewählten Leistungszählers mit der Anzeige im EMS und im Energiefluss vergleichen. Bei OCPP 1.6 zusätzlich prüfen, ob die Station das angeforderte Fünf-Sekunden-Intervall übernimmt und neue Messungen liefert. Den tatsächlichen Messzeitpunkt im Objektbaum verwenden. Bei gleicher Leistung kann die Zeit der letzten **Wertänderung** älter sein.
4. Bei einer automatischen Bilanz mit 13,2 kW Gesamtverbrauch, 10,6 kW Wallbox und keinen weiteren separat abgezogenen Verbrauchern sind 2,6 kW am Gebäude zu erwarten. Bei direkt zugeordnetem Hauszähler den Wert desselben Messintervalls vergleichen. Ein gemessener Nullwert erscheint als 0 kW. Das Zeichen `--` kennzeichnet einen fehlenden oder inzwischen ungültigen Wert.
5. Ladepunktzuordnung und zuvor aktiven Lademodus mit dem gesicherten Stand vergleichen. [Prüfbericht](../reports/unified-9.0.53/PRUEFBERICHT.md)

## Dashboard auf dem iPhone

Öffne die HTTPS-Adresse deiner Anlage in Safari und tippe auf **Auf dem iPhone installieren**. Bestätige das Profil auf dem iPhone unter **Einstellungen → Profil geladen**. Die Kundenanleitung ist auf der Anlage unter `/security/trust/#iphone` erreichbar.

Beim Feldtest das Symbol auf dem Home-Bildschirm und das gestartete Dashboard im LAN und über VPN prüfen. Für den separaten Safari-Test das Stationsdisplay über die Adresse der gewünschten Station öffnen, „Zum Home-Bildschirm“ wählen und kontrollieren, welche Station der gespeicherte Eintrag startet.
