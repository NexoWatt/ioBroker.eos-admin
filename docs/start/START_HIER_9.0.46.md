# EOS 9.0.46 auf der Hausanlage testen

Im Ordner mit der geprüften Paketdatei veröffentlicht dieser Befehl Version 9.0.46 auf dem npm-Testkanal `next`.

```sh
npm publish ./iobroker.eos-admin-9.0.46.tgz --tag next
```

Alternativ das Repository-ZIP in einen leeren Ordner entpacken und im Unterordner `NexoWatt_EOS_9.0.46/iobroker.eos-admin` den Befehl `npm publish` ausführen. Für die Hausanlage die Paketdatei oder den mitgelieferten, auf 9.0.46 festgelegten Repositoryeintrag verwenden.

1. Vor dem Update eine EOS-Sicherung erstellen. Bei einer vorhandenen Wärmepumpe die bisherigen Gerätezuordnungen und den für das Gerät schreibenden Prozess festhalten.
2. Nach dem Update einmal regulär anmelden. Im Installer die Konfiguration länger als eine Stunde mit Eingaben bearbeiten. Das Lesen von Livewerten ohne Bedienung verlängert die Anmeldung nicht. Nach einer vollen Stunde ohne Eingabe muss die Seite erneut zur Anmeldung auffordern. Die manuelle Abmeldung lässt sich sofort über das Benutzerkonto auslösen.
3. Für eine OVUM MIRA die zugeordneten Datenpunkte, die elektrische Leistung und das Alter der Messwerte mit den Geräteangaben vergleichen. Bei übernommenen Gerätezuordnungen die bisherigen Geräte-IDs im aktiven Gerätetreiber prüfen. Der separate Altadapter bleibt für diese Abnahme gestoppt. [MIRA einrichten und Leistung prüfen](MIRA_GERAET_UND_LEISTUNG.md)

4. An der Hausanlage eine verbundene OCPP-Station zunächst ohne Fahrzeug beobachten. In der Stationsliste die Verbindung und das Alter der letzten Stationsmeldung prüfen. Ein freier Anschluss kann online sein und 0 W messen. Anschließend eine freigegebene Ladung prüfen. Unter **Ladepunkte** müssen der Modus und die Stationsmeldung zum selben Anschluss gehören. Die bestätigte Profilgrenze in Watt und die tatsächlich gemessene Leistung mit der Wallbox vergleichen.
5. Bei erneutem Offline-Hinweis die Uhrzeit, die beiden Dashboard-Kacheln, den Online-Grund im Ladeprotokoll sowie für dieselbe Station `info.socketConnected`, `health.lastSeenMs` und `measurements.powerW` mit Zeitstempel erfassen. Beim integrierten OCPP-Dienst gehört auch `info.runtimeAlive` auf Instanzebene dazu. Diese Angaben zeigen, ob die Verbindung, der Prozess oder nur die Leistungsmessung ausgefallen ist.

6. Im Energiefluss den Gebäudeverbrauch mit dem direkten Verbrauchszähler vergleichen. Ohne direkten Zähler benötigt EOS für die Bilanz aktuelle Messwerte von Netzpunkt, Erzeugern und eingerichtetem Speicher. Bei einer Messlücke erscheint die Gebäudelast als unbekannt. Ein gemessener Nullwert erscheint als 0 W. Ladestation und Netzbezug haben eigene Messquellen und dürfen dabei weiterhin Werte anzeigen.

Die Fachprüfungen, die getesteten Laufzeiten und die offenen Vor-Ort-Prüfungen sind im [Prüfbericht für 9.0.46](../reports/unified-9.0.46/PRUEFBERICHT.md) dokumentiert.
