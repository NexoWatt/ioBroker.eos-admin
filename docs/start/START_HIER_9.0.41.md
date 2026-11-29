# EOS 9.0.41 auf der Hausanlage prüfen

## Paket hochladen

Das vollständige ZIP in einen leeren Ordner entpacken. Im Unterordner `NexoWatt_EOS_9.0.41/iobroker.eos-admin` mit dem für das Paket berechtigten Konto `npm publish` ausführen. Das Paket enthält den gebauten Adapter und die Vorgabe für den öffentlichen npm-Testkanal `next`. Alternativ das separat gelieferte TGZ direkt mit `npm publish ./iobroker.eos-admin-9.0.41.tgz --tag next` hochladen. Eine der beiden Varianten genügt.

## Beim Update vergleichen

1. Die Anlagenkonfiguration und die bisherigen wirksamen Werte vor dem Update sichern. Bei übernommenen Anlagen die deaktivierten Altinstanzen installiert und die vorhandene Historien-Datenbank verfügbar lassen.
2. Mindest-SoC, Gruppen, Ladefreigaben, Wallboxmodus, Zielzeit und letzten bestätigten Gerätezustand vor und nach dem Update vergleichen. Eine früher verlorene Untergrenze lässt sich nur aus einer verlässlichen Sicherung oder einer dokumentierten Anlagenvorgabe bestimmen.
3. Beim nächsten normalen Ladezyklus der Speicher die Sperrursache, den Netzbezug sowie Soll- und Istwerte jedes Geräts beobachten. Bei 10 % Untergrenze und 0,5 Prozentpunkten Hysterese erfolgt die erneute Entladefreigabe ab 10,5 %, sofern Geräte und weitere wirksame Grenzen eine Entladung zulassen.
4. Bei einem tatsächlichen Fahrzeugwechsel die neue Sitzung und deren gemessene Gesamtleistung mit dem Wallboxzähler vergleichen. Für den 07:00-Uhr-Test den zuerst angeforderten Strom, die bestätigte Ladeleistung und den Fahrzeug-SoC zur Abfahrt aufzeichnen.
5. Die Zugangskontrolle im Kiosk und die EMS-Diagnose im Admin kontrollieren. Vor weiterer Kundenverteilung die Hausanlagenprüfung einschließlich Geräte-Watchdog dokumentieren.

## Einen geregelten Speicher aus der Farm nehmen

Bei einem direkt geregelten Gerät wartet der Installer auf laufende Schreibvorgänge und die Quittierung des neutralen Sollwerts durch den Treiber. Meldet die Oberfläche eine fehlende Bestätigung, bleibt die ursprüngliche Zuordnung gespeichert. Den Datenpunkt, seine Quittierung und die tatsächliche Leistung prüfen, bevor die Anlage physisch umgebaut wird.

Eine frisch eingerichtete Farm kann auch bei noch fehlenden Gerätemessungen wieder deaktiviert werden, wenn EOS seit der Ersteinrichtung ausschließlich eigene Schutzaufträge über 0 W nachweisen kann. Verschwindet dagegen der Sollwert-Datenpunkt eines bereits geregelten Speichers, erst die Geräteverbindung und die aktuelle Rückmeldung wiederherstellen. Eine erfolgreiche Speicherung allein bestätigt keine physische Leistungsänderung.

Beim exklusiven nativen FENECON-/FEMS-Netzsollwert zeigt der erste Speicherversuch die Wartezeit bis zum Ablauf des Geräte-Watchdogs. Danach innerhalb des angezeigten, 30 Sekunden langen Fensters erneut **Speichern** wählen. Erst dieser zweite autorisierte Vorgang übernimmt die Änderung. Bei abgelaufenem Fenster nimmt EOS die bisherige Regelung wieder auf. Das betrifft Änderungen der Gerätezuordnung. Für normales Speichern anderer Einstellungen ist keine solche Übergabe vorgesehen.

[Prüfbericht zum Paket](../reports/unified-9.0.41/PRUEFBERICHT.md)
