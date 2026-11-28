# EOS 9.0.40 auf der Hausanlage prüfen

## Paket hochladen

Das vollständige ZIP in einen leeren Ordner entpacken. Im Unterordner `NexoWatt_EOS_9.0.40/iobroker.eos-admin` liegt die `package.json` für den Upload. Mit dem für das Paket berechtigten npm-Konto in diesem Ordner `npm publish` ausführen. Der mitgelieferte Paketstand verwendet den öffentlichen Testkanal `next`. Ein erneuter Build oder eine Installation der Entwicklungsabhängigkeiten ist für den Upload entbehrlich.

## Anlage vor und nach dem Update vergleichen

1. Vor dem Update den Anlagenstand sichern. Am betroffenen Ladepunkt den Modus, die Zielfreigabe, die Abfahrtszeit, den Ziel-SoC, die Gerätefreigabe und die zuletzt bestätigte Stromgrenze festhalten. Bei einer übernommenen Anlage die ursprünglichen Instanzen deaktiviert installiert lassen.
2. Einen Wiederanlauf bei laufender, zulässiger Ladung prüfen. Gerätestatus, gemessenen Strom und die wirksamen Grenzen vor und nach dem Update vergleichen. Bei einem zweiten Durchgang eine bestätigte Pause verwenden. Netzschutz, Gerätesperren, Messwertaktualität und die vorhandenen Geräte-Watchdogs gelten auch während des Updates.
3. Speicherfarm-Betriebsart und Gruppen, Mindest-SoC, Netzanschlussleistung, Betriebsschalter sowie Wallbox-Nennleistung zurücklesen. Bei bereits vor dem Update verlorenen Werten den früheren Stand anhand der Sicherung prüfen.
4. Im Kiosk auf das Zahnrad **Einstellungen** tippen. Das Administratorkonto anmelden, die Einstellungsseite öffnen und die Abmeldung prüfen. Im Dashboard Veränderungen der gemessenen Ladeleistung und eine bestätigte Pause kontrollieren.
5. Beim Zielladen mit echtem Fahrzeug den angeforderten Strom, die gemessene Ladeleistung und den Fahrzeug-SoC zur Abfahrt nachsehen. Mit der Kundenverteilung auf die dokumentierte Abnahme auf der Hausanlage warten.

[Prüfbericht](../reports/unified-9.0.40/PRUEFBERICHT.md)
