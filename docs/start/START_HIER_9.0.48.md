# EOS 9.0.48 installieren und die Modbus-Anmeldung prüfen

Die aktuelle Konfiguration sichern und die Paketdatei auf den ioBroker-Host kopieren. Mit dem absoluten Pfad installiert der Controller das Paket und aktualisiert die Webdateien.

```sh
iobroker url /pfad/zur/iobroker.eos-admin-9.0.48.tgz eos-admin
```

In einem npm-Projekt lässt sich das Paket direkt aus der Datei installieren.

```sh
npm install ./iobroker.eos-admin-9.0.48.tgz
```

Die Veröffentlichung auf dem npm-Testkanal erfolgt mit `npm publish ./iobroker.eos-admin-9.0.48.tgz --tag next`. Anschließend ist `npm install iobroker.eos-admin@9.0.48` möglich.

1. Nach dem Update den vorhandenen Eintrag unter **Geräte** öffnen. Bei einem bereits verbundenen WPM die bisherige Unit und den Verbraucherplatz beibehalten.
2. Wenn die MIRA eine Anmeldung verlangt, verwendet EOS den bereits gespeicherten Modbus-Code. Fehlt er, den am MIRA-Display eingestellten Code am vorhandenen Gerät eintragen, im Dialog **Speichern** und danach **Speichern und übernehmen** wählen.
3. Nach dem Verbindungsaufbau den Empfangszeitstempel und die Leistung der Unit prüfen und mit dem MIRA-Display vergleichen. Für die Funktionsprüfung reicht eine gültige Messung, auch bei 0 W. [WPM, HSM und Energiefluss einrichten](MIRA_GERAET_UND_LEISTUNG.md)
