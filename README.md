# NexoWatt EOS

**Version 9.0.59 · ioBroker-Paket `iobroker.eos-admin` · Testkanal `next`**

NexoWatt EOS bündelt lokales Energiemanagement, Dashboard und Systemverwaltung in einem ioBroker-Adapter. Oberfläche, EMS, Geräteanbindung, EEBUS, OCPP und Sicherung werden in eigenen Prozessen ausgeführt.

## Installieren oder aktualisieren

1. Bei einer bestehenden Anlage zuerst die Konfiguration sichern.
2. Den Adapter `iobroker.eos-admin` in ioBroker installieren oder die vorhandene Instanz aktualisieren. Der direkte EOS-Zugang ist standardmäßig `https://<Geräte-IP>:8188/`. Bei bestehenden Instanzen gelten die gespeicherten Adresseinstellungen.
3. Nach dem Start prüfen, ob `eos-admin.0`, Oberfläche, EMS und die eingerichteten Module betriebsbereit sind.

Voraussetzungen sind ioBroker JS-Controller ab 7.2.5 und Node.js `>=22.23.4 <23` oder `>=24.22.1 <25`. Die Schritte für das Update von einer Altinstallation stehen in der [Anleitung zu 9.0.38](docs/start/START_HIER_9.0.38.md).

## Änderungen in 9.0.59

Unter EOS-Updates können Administratoren die Paketlisten aktualisieren und Linux-Sicherheitsupdates, Node.js oder npm gezielt prüfen und bestätigen. Der optionale Wartungsdienst bindet die Freigabe an einen eingerichteten Browser. [Feldtest](docs/start/START_HIER_9.0.59.md) · [Prüfbericht](docs/reports/unified-9.0.59/PRUEFBERICHT.md)

## Änderungen in 9.0.58

OCPP 1.6 übernimmt die gemessene Eingangsleistung bei einem einzelnen Anschluss automatisch in `measurements.powerW` und fordert beim Laden fehlende Messwerte nach.

EOS ruft keine ioBroker-Anbieternachrichten mehr ab und blendet bereits gespeicherte Beiträge aus. Betriebswarnungen bleiben sichtbar. Die Hilfe zum Home-Bildschirm entfällt im Live-Menü und in den allgemeinen Einstellungen. [Feldtest](docs/start/START_HIER_9.0.58.md) · [Prüfbericht](docs/reports/unified-9.0.58/PRUEFBERICHT.md)

## Änderungen in 9.0.57

EOS berücksichtigt neuere OCPP-Leistungsmessungen und prüft beim Wiederverbinden den Verbindungsstatus. Für Debian und Raspberry Pi OS lassen sich Systemupdates prüfen und nach Bestätigung starten. [Feldtest](docs/start/START_HIER_9.0.57.md) · [Prüfbericht](docs/reports/unified-9.0.57/PRUEFBERICHT.md)

## Änderungen in 9.0.56

Beim Ladestart schützt EOS aktuelle Leistungswerte vor verspäteten Meldungen. Bei aktiver OCPP-Abfrage fordert EOS fehlende Messwerte früher an. Systemstatus und Ladepunkt zeigen Warnungen gemeinsam an. [Feldtest](docs/start/START_HIER_9.0.56.md) · [Prüfbericht](docs/reports/unified-9.0.56/PRUEFBERICHT.md)

## Änderungen in 9.0.55

Bei bestätigtem Wallbox-Leerlauf zeigt der Energiefluss 0,0 kW und berechnet den Hausverbrauch weiter. Einzelne verspätete Leseantworten berücksichtigt der Gerätestatus innerhalb der gültigen Messfrist. [Feldtest](docs/start/START_HIER_9.0.55.md) · [Prüfbericht](docs/reports/unified-9.0.55/PRUEFBERICHT.md)

## Änderungen in 9.0.54

Beim Teilen des Dashboards auf den iPhone-Home-Bildschirm stellt EOS das grüne Logo direkt für Safari bereit. Der Live-Energiefluss zeigt eine Flussrichtung ab 0,1 kW an. [Feldtest](docs/start/START_HIER_9.0.54.md) · [Prüfbericht](docs/reports/unified-9.0.54/PRUEFBERICHT.md)

## Änderungen in 9.0.53

EOS hält gültige Messungen von Hauszähler und Wallbox im Energiefluss sichtbar und zählt eine doppelt zugeordnete Wallboxleistung einmal. Bei OCPP 1.6 fordert EOS den Fünf-Sekunden-Messtakt an und prüft die Antwort der Station. Der iPhone-Installationslink speichert das Dashboard der eigenen Anlage mit dem EOS-Logo. [Feldtest](docs/start/START_HIER_9.0.53.md) · [Prüfbericht](docs/reports/unified-9.0.53/PRUEFBERICHT.md)

## Änderungen in 9.0.52

Eine geänderte Wallbox-Zuordnung lässt sich bei laufender Speicherfarm speichern, ohne die Zuordnung der Speicher zum Gerät zu verlieren. OCPP 1.6 hält nachgelieferte Meldungen älterer Ladevorgänge vom aktuellen Messwert getrennt. Das EMS verwendet den ausdrücklich gewählten Leistungszähler. [Installation und Prüfung an der Wallbox](docs/start/START_HIER_9.0.52.md) · [Prüfbericht](docs/reports/unified-9.0.52/PRUEFBERICHT.md)

## Änderungen in 9.0.51

Das Lademanagement verwendet den gewählten Anschlusszähler. Das Dashboard zeigt an, wenn bei bestehender OCPP-Verbindung die Leistungsrückmeldung fehlt. In den integrierten Gerätetreibern wurden unter anderem die KEBA-Messeinheiten, die Verarbeitung von Modbus-Antworten und das Verhalten von SunSpec und EEBUS nach einer Wiederverbindung korrigiert. [Installation und Prüfung an der Anlage](docs/start/START_HIER_9.0.51.md) · [Prüfbericht](docs/reports/unified-9.0.51/PRUEFBERICHT.md)

## Änderungen in 9.0.50

Die Admin-Übersicht zeigt die gemessene Ladeleistung neben dem Sollwert. Fehlt die Messung, erscheint „Ist unbekannt“. Bei OCPP 1.6 zeigt die Stationsdiagnose, welche Messgrößen, Einheiten, Phasen und Messorte die Wallbox meldet. Eine gemeldete Eingangsleistung lässt sich je Anschluss separat prüfen. [Installation und Prüfung an der Wallbox](docs/start/START_HIER_9.0.50.md) · [Prüfbericht](docs/reports/unified-9.0.50/PRUEFBERICHT.md)

## Änderungen in 9.0.49

Wenn eine OCPP-Station nach dem Stillstand einen Ladevorgang meldet, verwirft EOS die vorherigen 0 W. Die Ladeleistung wird mit der nächsten gültigen Wirkleistungsmessung angezeigt. Dazu zählen eindeutig zuordenbare Messwerte des Zählers im Wallboxgehäuse. Das gilt auch beim Wiederverbinden nach einem Adapterneustart. [Installation und Prüfung an der Wallbox](docs/start/START_HIER_9.0.49.md) · [Prüfbericht](docs/reports/unified-9.0.49/PRUEFBERICHT.md)

## Änderungen in 9.0.48

Für OVUM MIRA wählen die Geräteprofile von Wärmepumpenmodul und Hydraulikmodul die Modbus-Anmeldung aus. Bei einer erneuten Verbindung verwendet EOS den für das Gerät gespeicherten Code. [Einrichtung und Aktualisierung](docs/start/START_HIER_9.0.48.md) · [Prüfbericht](docs/reports/unified-9.0.48/PRUEFBERICHT.md)

## Änderungen in 9.0.47

Bei OVUM MIRA zeigt der Geräteeditor, ob für die ausgewählte Unit ein Modbus-Login-Code gespeichert ist. Wird eine bestehende WPM-Leistungsmessung übernommen, erkennt EOS auch die ältere Zuordnung zum selben Verbraucherplatz. Manuelle Änderungen und fremde Zähler bleiben geschützt. [Installation und Feldprüfung](docs/start/START_HIER_9.0.47.md) · [Prüfbericht](docs/reports/unified-9.0.47/PRUEFBERICHT.md)

## Änderungen in 9.0.46

Bei der Einrichtung bleibt EOS während der Bedienung angemeldet. Nach 60 Minuten ohne Eingabe ist eine neue Anmeldung erforderlich. Für OVUM-MIRA-Wärmepumpen lassen sich die zugeordneten Datenpunkte und die elektrische Leistung im Energiefluss prüfen. [Anleitung für die Hausanlage](docs/start/START_HIER_9.0.46.md) · [Prüfbericht](docs/reports/unified-9.0.46/PRUEFBERICHT.md)

Der Laderegler berücksichtigt OCPP-Verbindungsmeldungen, die während eines Regelzyklus eintreffen. Die Energieflussdiagnose zeigt bei einer unvollständigen Bilanz eine Messlücke. Ein bestätigter Gebäudeverbrauch von 0 W bleibt sichtbar.

## Änderungen in 9.0.45

Der Installer führt bei Betriebsstrategien von der Geräteauswahl über die Simulation zur Freigabe. Die Regelung prüft die Gerätezuordnung und die Einheit jedes OCPP-Leistungsbefehls. Ein Ladevorgang kann ohne RFID erfasst werden und bleibt bei einer Messlücke offen. Die Speicherfarm prüft das Alter der tatsächlichen Netzmessung. Bei einem mehrstufigen Heizstab werden alle beteiligten Relais für die Rückmeldung ausgewertet. [Anleitung für die Hausanlage](docs/start/START_HIER_9.0.45.md) · [Prüfbericht](docs/reports/unified-9.0.45/PRUEFBERICHT.md)

## Änderungen in 9.0.44

Beim Speichern im EMS-App-Center bleiben andere Einstellungen erhalten. Die Regler prüfen Messqualität und Rückmeldungen. Die Ladebilanz weist Energie mit unklarer Herkunft separat aus. Das Energie-Wertkonto wartet bei einem Lesefehler auf die gespeicherten Summen. Die Kundenoberfläche zeigt beim Adapterneustart den zuletzt bekannten Updatestatus und prüft die Verbindung erneut. Der Admin-Verbindungsdialog zeigt einen Hinweis beim Eigenupdate auf dem eigenen Host. [Anleitung für den Anlagenversuch](docs/start/START_HIER_9.0.44.md) · [Prüfbericht](docs/reports/unified-9.0.44/PRUEFBERICHT.md)

## Änderungen in 9.0.43

Der Installer kann für jeden Ladepunkt festlegen, dass bei Nulleinspeisung ausschließlich PV-Leistung zum erlaubten Netzanteil hinzukommen darf. Der Betriebsversuch umfasst Heizstufen und automatische Phasenwechsel bei abgeregelter PV. [Anleitung](docs/start/START_HIER_9.0.43.md) · [Prüfbericht](docs/reports/unified-9.0.43/PRUEFBERICHT.md)

## Änderungen in 9.0.42

Bei aktivem MultiUse kann der Eigenverbrauch den Bereich von 0 bis 100 % nutzen, wenn Notstromreserve und Lastspitzenkappung ausgeschaltet sind. Für den Betrieb ohne MultiUse lässt sich der Mindest-SoC der Speicherfarm im Installer einstellen. [Bedienung und Prüfung](docs/start/START_HIER_9.0.42.md) · [Prüfbericht](docs/reports/unified-9.0.42/PRUEFBERICHT.md)

## Änderungen in 9.0.41

Der Installer erhält beim Speichern anderer Einstellungen den vorhandenen Mindest-SoC für Eigenverbrauch. Die Speicherfarm berücksichtigt die Messzeit jedes Speichers, die Freigaben des Geräts, Gruppenfenster und Prioritäten. Die Diagnose zeigt die wirksame Untergrenze und die Wiederfreigabe an. EOS prüft OCPP-Messungen auf ihre Transaktionszuordnung und beim Ableiten der Ladeleistung auf vollständige Phasen. M-Bus, SMA Speedwire und die Regler für Generatoren und Schwellwertrelais behandeln fehlerhafte Rückmeldungen genauer. [Anleitung für die Hausanlage](docs/start/START_HIER_9.0.41.md) · [Prüfbericht](docs/reports/unified-9.0.41/PRUEFBERICHT.md)

## Änderungen in 9.0.40

Der Wiederanlauf der Alfen-ACE-Anbindung berücksichtigt den bestätigten Anlagenzustand. EOS übernimmt gespeicherte Installerwerte und ältere Speicherfarmgruppen. Der Updatevergleich erfasst zusätzlich Ladeziele und Prozessfreigaben. Im Kiosk führt das Zahnrad zur Kontoanmeldung und anschließend zurück zu den Einstellungen. [Anleitung für die Hausanlage](docs/start/START_HIER_9.0.40.md)

## Änderungen in 9.0.39

Nach einem Neustart bleiben der gewählte Lademodus und das tägliche Ladeziel erhalten, wenn EOS denselben Anschluss über einen anderen bekannten Gerätenamen wiedererkennt. Das EMS berücksichtigt die feste Leistungsgrenze des Standorts und der Ladestation beim spätesten Start. Jeder Ladepunkt behält seine eigene Freigabe für Netzbezug. Die Ladeansicht liest geänderte Zielwerte aus dem Adapter zurück. Nach einer Altadapter-Übernahme zeigt auch die EMS-Kachel im Admin die Diagnose der integrierten Laufzeit an.

[Zielladen nach dem Update prüfen](docs/start/START_HIER_9.0.39.md) · [Prüfbericht](docs/reports/unified-9.0.39/PRUEFBERICHT.md)

Der Energiefluss verwendet den konfigurierten EV-Zähler oder die vollständige Summe frischer Ladepunktmessungen. Ein von mehreren Anschlüssen gemeinsam genutzter Stationszähler zählt einmal. Fehlt die Messung, bleibt die EV-Leistung offen. Im Ladeprotokoll lassen sich der angeforderte Sollwert, der gemeldete OCPP-Status und die gemessene Leistung getrennt prüfen.

## Änderungen in 9.0.38

Bei der Bestandsübernahme prüft EOS, ob es die vorhandene UI- und Gerätekonfiguration lesen und mit den mitgelieferten Geräteprofilen betreiben kann. Die alte Beschränkung des Geräteadapters auf 0.5.176 entfällt. Auch gestoppte Quellinstanzen können ihre Konfiguration liefern. Die bisherigen Datenpunktnamen und die Zuordnung zur InfluxDB-Instanz werden weiterverwendet. In der EOS-Administration lässt sich eine zurückgestellte Übergabe erneut prüfen und starten.

[Übernahme, Geräteaktivierung und InfluxDB-Historie](docs/start/START_HIER_9.0.38.md) · [Prüfbericht](docs/reports/unified-9.0.38/PRUEFBERICHT.md)

## Änderungen in 9.0.37

Die Live-Ansicht erhält die Bestätigung des EMS für die Messung am Netzverknüpfungspunkt. Sie zeigt „Alle Systeme normal“, wenn auch die übrigen überwachten Bereiche gesund sind. Fehlt die Bestätigung, nennt das Dashboard das betroffene Signal. Für jeden geregelten Speicher vergleicht EOS die übergebene Leistung mit der zugehörigen Gerätemessung. Eine Leistungsabweichung löst erst oberhalb von 200 W eine Warnung aus.

[Statusanzeige, Speicherfarm und Pilotprüfung](docs/start/START_HIER_9.0.37.md) · [Prüfbericht](docs/reports/unified-9.0.37/PRUEFBERICHT.md)

## Änderungen in 9.0.36

Eine bereits abgeschaltete, vom Controller als beendet bestätigte Alt-Oberfläche kann mit ihren Einstellungen in die aktivierte EOS-Instanz übernommen werden. Während der Übergabe zeigt der Prozessmonitor den Zustand jedes Prozesses und seine Freigabe für die Anlage getrennt an. Bestätigte Altadapter können ihre Arbeiten bis zur Übergabe abschließen. Nach vorübergehenden Lesefehlern lädt EOS die betroffene Modulkonfiguration erneut.

[Upgrade von Altadaptern und Pilotabnahme](docs/start/START_HIER_9.0.36.md) · [Prüfbericht](docs/reports/unified-9.0.36/PRUEFBERICHT.md)

## Änderungen in 9.0.35

Das Live-Dashboard zeigt einen gemeinsamen Systemstatus für EMS, Netzpunkt, Ladepunkte, lokale EOS-Prozesse und überwachte Geräte. Eine erneute Synchronisierung derselben Verbindung lässt die bestätigte Meldung stehen. Prozessstörungen und bestätigte Verbindungsverluste werden mit Namen angezeigt. Die Kundeneinstellungen für Benachrichtigungen enthalten die zugehörigen Kategorien und den Empfänger.

[Systemstatus, Benachrichtigungen und Pilotprüfung](docs/start/START_HIER_9.0.35.md) · [Prüfbericht](docs/reports/unified-9.0.35/PRUEFBERICHT.md)

## Änderungen in 9.0.34

Der integrierte Geräteadapter unterstützt die OVUM MIRA über Modbus TCP und RTU. Bei der Einrichtung lassen sich das Hydraulikmodul und das zugehörige Wärmepumpenmodul gemeinsam anlegen. Die elektrische Aufnahmeleistung erscheint als eigener Verbraucher im Energiefluss. Für eine einzelne zugeordnete Pumpe kann der Installateur die PV-Regelung freigeben.

Die [Einrichtungsanleitung](docs/start/START_HIER_9.0.34.md) beschreibt Quellenwahl, elektrische Leistungsgrenze und den Abgleich am Gerät. Der [Prüfbericht](docs/reports/unified-9.0.34/PRUEFBERICHT.md) dokumentiert Softwareprüfung und offene Hardwareabnahme.

## Git und npm

Der Ordner `iobroker.eos-admin` ist der Inhalt des Git-Repositorys. Die verschobenen Dokumente sind in der [Pfadliste](docs/UMSORTIERTE_DATEIEN.tsv) aufgeführt. Wenn du die ZIP über einen alten Checkout kopierst, übernimm auch die dokumentierten Verschiebungen in Git, damit keine Duplikate zurückbleiben.

Mit `npm pack --dry-run` prüfst du den Paketinhalt lokal. Die [Anleitung](docs/start/START_HIER_9.0.35.md) beschreibt die Übernahme nach Git und den Repository-Eintrag für ioBroker.

[Dokumentation](docs/README.md) · [Architektur](docs/unified/ARCHITECTURE.md) · [Lizenz](LICENSE) · [Drittanbieterhinweise](THIRD-PARTY-NOTICES.md)

**English** · NexoWatt EOS is a local energy management, dashboard and system administration adapter for ioBroker. Version 9.0.41 corrects storage dispatch, preservation of installer settings and charging telemetry. [Release guide](docs/start/START_HIER_9.0.41.md)
