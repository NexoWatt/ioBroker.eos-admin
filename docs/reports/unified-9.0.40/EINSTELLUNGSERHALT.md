# EMS-Einstellungen beim Wechsel von 9.0.39 auf 9.0.40

## Vorher reproduzierte Abweichungen und Korrekturen

| Bereich | Befund in 9.0.39 | Verhalten in 9.0.40 |
| --- | --- | --- |
| Wallbox-Nennleistung | Ein eingestellter Auffangwert von 0 kW erschien nach der Initialisierung wieder als 11 kW. | Installer, Leistungsspiegel und Regler behalten 0 kW. Ein Ladepunkt ohne eigene Nennleistung bekommt damit kein Budget aus der Auffangleistung. Eine explizit konfigurierte Ladepunktleistung gilt weiterhin. |
| Speicherfarm | Früher nur als Datenpunkte gespeicherte Gruppen oder Betriebsarten konnten durch eine leere Liste und den Modus `pool` ersetzt werden. | Fehlende Konfigurationsfelder werden aus den vorhandenen gültigen Datenpunkten gelesen. Eine ausdrücklich gespeicherte leere Gruppenliste oder der Modus `pool` bleibt verbindlich. Bei Lesefehlern bleibt der Altbestand erhalten. |
| Installer-Einzelwerte | Eine lokale API-Änderung konnte erfolgreich quittiert werden, obwohl nur der Datenpunkt geändert war. Beim Neustart setzte sich dann der ältere Konfigurationswert durch. | Die 13 lokalen Einzelwerte werden unter derselben Schreibsperre wie die Gesamtkonfiguration gespeichert und im Datenpunkt bestätigt. Für den Übergang werden jüngere, gültige und dem Adapter zuordenbare lokale Änderungen aus 9.0.39 übernommen. Fremde Gerätebefehle werden dabei nicht wiederholt. |
| PV-Saisonprofil | Beim Anzeigen eines aktiven Saisonprofils setzte die Oberfläche die zuvor deaktivierte PV-Prognoseanpassung automatisch auf Ein. | Der gespeicherte Schalter bleibt beim Öffnen der Seite erhalten. Die Regelung beachtet die bewusste Auswahl. Für neue Anlagen bleibt die Prognoseanpassung innerhalb eines aktivierten Profils voreingestellt. |

## Prüfungen

Die [neun Regressionstests](../../../test/eos-charging-settings-upgrade.test.cjs) prüfen die tatsächlichen Liefermodule mit simulierten Adapter- und Geräteschnittstellen. Enthalten sind 0-Werte, explizite Einzelgrenzen, leere Gruppenlisten, ein nicht lesbarer Altzustand, alle 13 lokalen Installer-Einzelwerte, konkurrierende und fehlgeschlagene Schreibvorgänge, Wiederanlauf und PV-Saisonregelung. Im separaten Chrome-Test blieb ein gespeichertes Aus beim Öffnen der Seite erhalten, sowohl bei aktivem als auch bei deaktiviertem Saisonprofil. [Browsermessung](raw/ems-pv-season-chrome.json)

Der Versionswechsel wurde mit den produktiven Lademanagement-Modulen aus dem Paket 9.0.39 und dem Arbeitsstand 9.0.40 durchgespielt. In der Simulation waren die Stationsfreigabe, die Fahrzeugrückmeldung und der tatsächlich gemessene Ladeverbrauch getrennte Signale. Die laufende AC-Ladung hatte 6.900 W Istleistung und einen frischen Messwert am Netzverknüpfungspunkt.

| Schritt | Stromauftrag | Stationsfreigabe |
| --- | --- | --- |
| 9.0.39 beenden, 9.0.40 initialisieren | Kein Geräteauftrag beim Stoppen und Initialisieren | Gespeicherte Wahl blieb erhalten |
| Erste zwei Regeldurchläufe einer laufenden Ladung | Je 10 A, dreiphasig | Ein |
| Erste zwei Regeldurchläufe einer bewusst deaktivierten Station | Je 0 A | Aus |
| Verfügbares Budget fällt auf 2.100 W, unter dem dreiphasigen Mindestbedarf | 0 A | Ein |
| Budget wieder 6.900 W und Messung frisch | 10 A | Ein |
| Messung am Netzverknüpfungspunkt veraltet | 0 A | Ein |

Die [Aufzeichnung der Geräteaufträge](raw/ems-warmstart.json) enthält auch die Modulprüfsummen, Istleistung, Zielwert und Zählerqualität je Prüfschritt. Der Abgleich der älteren Einzelwerte liest beim Start höchstens 13 lokale Datenpunkte. Für fehlende Speicherfarmfelder sind höchstens zwei weitere Einzelabfragen je Abgleich erforderlich. Es wurden dafür keine zusätzlichen periodischen Aufgaben oder Geräteabonnements eingerichtet.

Ein ergänzender Test führte die integrierte EMS-Engine mit Modulverwaltung, Datenpunktregister, tatsächlichen Schreibfiltern und simuliertem ioBroker-Besitzer durch Laden, Initialisierung, zwei Regeltakte und das reguläre Beenden des Adapters. Beim Neustart der laufenden Ladung war der erste gespeicherte Geräteauftrag 10 A bei Stationsfreigabe Ein. Für die pausierte Station waren es 0 A und Aus. Der zweite Takt vermied jeweils die doppelte Ausgabe. Auch im vollständigen Regelpfad reduzierten Budgetabfall und veraltete Netzmessung den Strom auf 0 A. [23 Prüfschritte mit Geräteaufträgen](raw/ems-engine-warmstart.json)

Die Tests verwenden simulierte Messungen und Geräteantworten. Ein Update auf der konkreten Kundenanlage mit Fahrzeug und Wallbox sowie ein vollständiger nächtlicher Ladelauf stehen als Feldprüfung aus. Bereits in einem früheren Lauf überschriebene Einstellungen lassen sich nur aus einer vorhandenen Sicherung oder einem eindeutig erhaltenen Wert wiederherstellen.
