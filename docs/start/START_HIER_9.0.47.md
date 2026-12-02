# EOS 9.0.47 installieren und die Wärmepumpe prüfen

Im Verzeichnis mit der heruntergeladenen Paketdatei installiert npm die geprüfte Version lokal.

```sh
npm install ./iobroker.eos-admin-9.0.47.tgz
```

In einer bestehenden ioBroker-Anlage zuerst die aktuelle Konfiguration sichern. Die Paketdatei auf den ioBroker-Host kopieren. Für die Installation auf der Hausanlage den Controller die Instanz und die Webdateien aktualisieren lassen. Den Beispielpfad durch den tatsächlichen absoluten Dateipfad ersetzen.

```sh
iobroker url /pfad/zur/iobroker.eos-admin-9.0.47.tgz eos-admin
```

Der mitgelieferte EOS-Repositoryeintrag verweist auf die feste Version und setzt deren Veröffentlichung voraus.

Zur Veröffentlichung im npm-Testkanal den folgenden Befehl im Verzeichnis der Paketdatei ausführen.

```sh
npm publish ./iobroker.eos-admin-9.0.47.tgz --tag next
```

Anschließend lässt sich genau diese Version in einem npm-Projekt installieren.

```sh
npm install iobroker.eos-admin@9.0.47
```

1. Im vorhandenen WPM-Eintrag den Status unter **MIRA Modbus-Login-Code** prüfen. Verlangt das Gerät eine Anmeldung und zeigt EOS **Kein Code gespeichert**, den am MIRA-Display eingestellten Code für die Unit lokal eintragen. Im Dialog **Speichern**, anschließend **Speichern und übernehmen** wählen.
2. Unter den bestehenden Geräteobjekten `aliases.v1.r.online`, `lastSeenMs` und `power` beobachten. Nach erfolgreicher Anmeldung muss ein aktueller Messwert eintreffen. Auch 0 W kann ein gültiger Wert sein.
3. Für eine bereits übernommene Anlage den bisherigen Verbraucherplatz mit dem angezeigten Messwert vergleichen. Der separate Geräteadapter bleibt während des Tests gestoppt. Eine Regelanforderung setzt die dafür eingerichtete und freigegebene Steuerung voraus. [MIRA einrichten](MIRA_GERAET_UND_LEISTUNG.md)
