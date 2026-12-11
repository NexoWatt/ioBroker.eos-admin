# EOS 9.0.49 installieren und die OCPP-Ladeleistung prüfen

Die aktuelle Konfiguration sichern und das npm-Paket auf den ioBroker-Host kopieren. Der folgende Aufruf aktualisiert den EOS-Adapter einschließlich des integrierten OCPP-Moduls und der Webdateien.

```sh
iobroker url /pfad/zur/iobroker.eos-admin-9.0.49.tgz eos-admin
```

In einem npm-Projekt installiert `npm install ./iobroker.eos-admin-9.0.49.tgz` die lokale Paketdatei. Für den npm-Testkanal kann diese Datei mit `npm publish ./iobroker.eos-admin-9.0.49.tgz --tag next` veröffentlicht werden. Für den Betrieb sind die Sicherheitsupdates Node.js 22.24.0 und 24.24.0 vom 9. Dezember auf den unterstützten LTS-Linien verfügbar. [Sicherheitsmeldung des Node.js-Projekts](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)

## Während eines Ladevorgangs

1. In den ioBroker-Objekten den bereits eingerichteten Stationskanal öffnen. Nach einer Bestandsübernahme kann dieser noch unter `ocpp21.<Instanz>` liegen. Beim Beginn des Ladevorgangs `transactions.chargingState`, `measurements.powerW` und `health.powerFresh` ansehen. Solange die Station nach dem Ruhezustand ausschließlich Spannung oder Temperatur liefert, ist die aktuelle Ladeleistung unbekannt. Die vorherigen 0 W dürfen dort nicht als Ladeleistung des neuen Vorgangs stehen.
2. Sobald die Wallbox eine gültige Wirkleistung liefert, muss `health.powerFresh` auf `true` wechseln. Bei tatsächlich gemessenen 11 kW stehen dann ungefähr 11.000 W unter `measurements.powerW`. Ein vom Ladepunkt gemeldeter Messwert von 0 W ist ebenfalls gültig. Zum Vergleichen die Wallboxanzeige oder den zugehörigen Leistungsmesser zum gleichen Zeitpunkt ablesen.
3. Bleibt die Leistung leer, die Zeitstempel in `health.lastMeterValue` und `health.lastPowerValue` vergleichen. Läuft nur der erste weiter, empfängt EOS Messdaten, aber es fehlt eine verwendbare aktuelle Leistung für die Station. Drei Phasenspannungen und der Betriebszustand `Charging` genügen nicht zur Bestimmung der Wirkleistung.

## Messumfang der Station nachsehen

Bei **OCPP 1.6** unter den von der Station gemeldeten Konfigurationswerten `MeterValuesSampledData` und `MeterValueSampleInterval` nachsehen. Die Messwertliste zeigt, ob `Power.Active.Import` während des Ladens angefordert ist. Das Intervall gibt den zeitlichen Abstand vor.

Bei **OCPP 2.0.1 und 2.1** im Gerätemodell des Ladepunkts unter `SampledDataCtrlr` die verfügbaren Werte von `TxUpdatedMeasurands` und `TxUpdatedInterval` ansehen. Die Messwerte können mit `TransactionEvent` oder als separate `MeterValues` eintreffen. Welche Messgrößen die Wallbox tatsächlich bereitstellt, hängt von Modell und Firmware ab. [OCPP-Spezifikationen der Open Charge Alliance](https://openchargealliance.org/protocols/open-charge-point-protocol/)

Zur weiteren Diagnose genügen OCPP-Version, Zeitpunkt, EVSE/Connector sowie aus einer anonymisierten Messmeldung die Felder `measurand`, `value`, Einheit, Phase und Messort. Bei einer Messung im Wallboxgehäuse (`Body`) ist die Zuordnung zum Anschluss oder zur Gesamtstation wichtig. Bei mehreren Ladebereichen kann derselbe Gerätezähler sonst mehrfach in die Summe eingehen. Eine angebotene oder eingestellte Leistung beschreibt die Ladefreigabe. Für die Berechnung des Standortverbrauchs ist die tatsächlich gemessene Leistung relevant.
