# EOS Admin 9.0.58 auf der Testanlage prüfen

Das Paket ist für den npm-Testkanal `next` vorgesehen. Vor dem Update Konfiguration und Datenbestand sichern. Das bisherige Paket für den Rückwechsel bereithalten. Ein Wartungsfenster wählen und die Anlage unabhängig vom EMS absichern.

## Admin und Dashboard

1. Vor dem Update vorhandene Betriebswarnungen und den Stand der Gerätezuordnungen dokumentieren. Nach dem Neustart Version 9.0.58, Regelbetrieb und bisherige Einstellungen vergleichen.
2. Admin neu laden und die Glocke prüfen. Auch nach erneuter Anmeldung und nach dem Wiederverbinden darf kein gespeicherter ioBroker-Newsbeitrag erscheinen. Eine lokale Testmeldung in einer Testumgebung muss weiterhin ankommen. Bei einem gemischten Bestand dürfen nur die Anbieterbeiträge ausgeblendet sein.
3. Im Netzwerkprotokoll des Testsystems prüfen, dass der Admin den bisherigen ioBroker-Nachrichtenfeed nicht mehr abruft. Die Sperre gilt für diesen Nachrichtenweg. Sie ist keine allgemeine Netzsperre. Updateprüfungen, Systemwarnungen und die tägliche Node.js-Prüfung bleiben vorgesehen.
4. Im Einrichtungsassistenten die lokalen Schritte prüfen. Im Live-Menü und unter Einstellungen → Allgemein muss der markierte Home-Bildschirm-Hinweis fehlen. Anmeldung, Kioskmodus und Betriebssystemfunktion zum Hinzufügen des Dashboards weiterhin testen.
5. Die vorhandenen HTTPS-Einstellungen bleiben erhalten. Den Zugang mit dem bisherigen Hostnamen und Zertifikat prüfen.

Bei Abweichungen das betroffene Fenster, Zeitpunkt und Version ohne Zugangsdaten dokumentieren. Bei einer Betriebsstörung im Wartungsfenster auf das gesicherte Vorgängerpaket 9.0.57 mit passender Sicherung zurückwechseln und den Zustand der Anlage prüfen.

[Prüfergebnisse und offene Nachweise](../reports/unified-9.0.58/PRUEFBERICHT.md)
