# EOS Admin 9.0.57 auf der Testanlage prüfen

Das Paket ist für den npm-Testkanal `next` vorgesehen. Vor dem Update die Konfiguration und den Datenbestand sichern. Das bisherige Paket für den Rückwechsel bereithalten. Für den Test ein Wartungsfenster wählen und die Anlage unabhängig vom EMS absichern.

## Wallbox und EMS

1. Vor dem Neustart den Lademodus, die Zielzeit, die Leistungsgrenze und den zugeordneten Messpunkt festhalten. Nach dem Update müssen Version 9.0.57 und die bisherigen Einstellungen sichtbar sein.
2. Bei Min+PV die angeforderte Leistung mit der gültigen Profilbestätigung und dem zeitgleichen Zählerwert der Wallbox vergleichen. Ein Ladelimit von 4,2 kW allein belegt keine gemessenen 4,2 kW.
3. Beim Wiederverbinden die Sitzung, die Messzeiten und die Freigabe prüfen. Bei unterbrochener Verbindung darf kein alter Stellbefehl wiederholt werden. Die Anzeige muss eine fehlende Messung von gemessenen 0 W unterscheiden.
4. Bei einer Abweichung die Diagnose nach der [Anleitung zu OCPP und Wiederanlauf](../unified/OCPP_MESSUNG_WIEDERANLAUF_DE.md) sichern. Für einen Rückwechsel das geprüfte Vorgängerpaket mit passender Sicherung verwenden.

## Systemupdates

Unter **Einstellungen → EOS-Updates** die angebotenen Pakete und die Aktualität der APT-Listen prüfen. Die Anzeige der Liste startet keine Installation. Für einen Installationstest auf Debian oder Raspberry Pi OS die [Voraussetzungen und Grenzen](../unified/SYSTEMUPDATES_APT_DE.md) beachten. Ein Rückwechsel des Adapters macht ein Betriebssystemupdate nicht rückgängig.

[Prüfbericht zu 9.0.57](../reports/unified-9.0.57/PRUEFBERICHT.md)
