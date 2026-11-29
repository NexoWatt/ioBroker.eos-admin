# EOS 9.0.45 auf der Hausanlage testen

## Paket für den Testkanal

Im Ordner mit der geprüften Paketdatei veröffentlicht dieser Befehl genau diesen Stand auf dem npm-Kanal `next`.

```sh
npm publish ./iobroker.eos-admin-9.0.45.tgz --tag next
```

Wer das mitgelieferte Repository-ZIP verwendet, entpackt es in einen leeren Ordner und führt im Unterordner `NexoWatt_EOS_9.0.45/iobroker.eos-admin` den Befehl `npm publish` aus. Der Testkanal ist in den Paketmetadaten hinterlegt. Der reguläre Kundenupdater verwendet `latest`. Für die Hausanlage die Paketdatei oder den versionsgebundenen Test-Repositoryeintrag für 9.0.45 verwenden.

## Update und bestehende Einstellungen

1. Eine aktuelle EOS-Sicherung erstellen. Vor dem Update am betreffenden Ladepunkt Modus, Auto-Quelle, Zielzeit, Phasenrückmeldung und erlaubten Netzanteil festhalten. Bei der Speicherfarm den Mindest-SoC und die aktiven MultiUse-Zonen sowie an der Heizungsregelung die Stufenzuordnung festhalten.
2. Beim Update den geöffneten Browser-Tab beibehalten. Nach dem Wiederanlauf im Admin die Bereitschaft von Oberfläche, EMS und den verwendeten Gerätemodulen prüfen. Die gespeicherten Einstellungen und den ersten bestätigten Betriebszustand mit den Werten vor dem Update vergleichen.
3. Für eine neue Betriebsstrategie im Installer unter **AppCenter → Betriebsstrategien** zuerst **Nur beobachten und testen** wählen. Gerät auswählen, eine Regel anlegen und **Simulation berechnen**. Für eine bewusst freigegebene Wallboxstrategie am betreffenden Ladepunkt **Auto → Betriebsstrategie** wählen. [Einrichtung mit Beispielen](../../ui/docs/RC56_OPERATING_STRATEGIES_FIELDTEST_DE.md)

## Feldprüfung mit Messwerten

| An der Hausanlage prüfen | Was im Protokoll zusammenpassen muss |
| --- | --- |
| Tägliches Ladeziel um 07:00 Uhr | Gewählten Modus, Auto-Quelle, lokale Zielzeit, verfügbaren Fahrzeug-SoC und zulässige Ladeleistung vor Beginn dokumentieren. Zum erwarteten Beginn Ladeanforderung, Stationsantwort und gemessene Leistung vergleichen. |
| Nulleinspeisung mit 3,7 kW zugelassenem Netzanteil | Beim PV-Anstieg, beim Übergang zwischen einer und drei Phasen und bei sinkender PV-Leistung den Netzanschlusspunkt, die PV-Erzeugung, die Phasenrückmeldung und die tatsächliche Wallboxleistung zeitgleich aufzeichnen. Dabei den übrigen Hausverbrauch berücksichtigen. [Einstellungen für diesen Anlagentyp](START_HIER_9.0.43.md) |
| Ladehistorie | Bei zulässigem Laden ohne RFID oder mit vorhandener Kartenfreigabe einen tatsächlichen Ladevorgang beobachten. Nach dem Stopp die kWh in der Historie mit der Differenz aus Start- und Endzählerstand vergleichen. Eine Unterbrechung der Telemetrie und eine bestätigte Leistung von 0 W haben unterschiedliche Bedeutung. |
| Speicher und Heizstab | Am Netzanschlusspunkt das Alter der verwendeten Messung prüfen. Der Speicher muss die gewählte SoC-Grenze einhalten. Für jede konfigurierte Heizstufe den Schaltwunsch mit den Rückmeldungen ihrer Relais vergleichen. [Prüfung der Heizstufen](../../ui/docs/operations/HEIZSTAB_NACHT_PV_TEST_DE.md) |

Bei einem externen OCPP21-Adapter 0.4.0 braucht die Leistungssteuerung über `chargeLimit` die bestätigte Eingangseinheit W. Bei 0.4.2 und 0.4.3 kann der Adapter die Wattvorgabe selbst ins gewünschte OCPP-Profil umrechnen. Ein abgelehntes Profil im Protokoll sowie der gemessene Leistungswert an der Station sind für die Abnahme getrennt zu erfassen. [OCPP-Einheiten und Rückmeldung](../../modules/ocpp/README.md)

Die Ergebnisse der lokalen Softwareprüfungen und die Grenzen der Freigabe stehen im [Prüfbericht zu 9.0.45](../reports/unified-9.0.45/PRUEFBERICHT.md). Ältere Ladevorgänge, zu denen ein Protokolleintrag fehlt, lassen sich nur anhand gesonderter Stations- oder Zähleraufzeichnungen rekonstruieren. [Untersuchte EMS-Regelpfade](../reports/EMS_REGELPFADE_2026-11-29.md)
