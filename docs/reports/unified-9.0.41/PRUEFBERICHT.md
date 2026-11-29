# EOS 9.0.41 · Speicherregelung und Ladepunktmessungen

Ausgangsstand ist `iobroker.eos-admin@9.0.40` auf `master`, Commit `a5306485877f`. Der Lieferkanal für den Test auf der Hausanlage ist `next`. [Prüfanleitung](../../start/START_HIER_9.0.41.md)

Der Installer konnte beim Speichern eines anderen Feldes eine wirksame Untergrenze von 5 % auf 10 % ändern. Der korrigierte Speicherpfad erhält die vorhandene Konfiguration einschließlich bewusst gesetzter Nullwerte. Eine bereits vor diesem Update verlorene Vorgabe lässt sich aus einem früheren Anlagenexport klären. Hinzu kommen Korrekturen bei der Verteilung innerhalb einer Speicherfarm, bei nativen FEMS-Sollwerten, der Zählerverarbeitung, den Rückmeldungen von Generatoren und Relais, bei Updateplänen, Backup-Downloads und beim Widerruf von Bedienrechten. Die Prüfungen zur Ausgangslage und ihre Grenzen sind im [datierten Adapterprüfbericht](../adapterpruefung-2026-11-28/PRUEFBERICHT.md) dokumentiert.

## Wechsel der Speicherzuordnung

In 9.0.40 konnte ein entladender Speicher mit weiterhin 300 W im Soll-Datenpunkt ausgetragen werden. Der verbleibende Speicher erhielt gleichzeitig den vollen Auftrag über 600 W. Mit 9.0.41 wartet der Installer ausstehende Schreibvorgänge ab und neutralisiert die betroffenen direkten Ausgänge vor dem Speichern. Eine ausstehende Treiberquittierung, ein konkurrierender Fremdbefehl oder entzogene Berechtigung verhindern die Übergabe. Unveränderte Speicher behalten ihre Aufträge. Absichtlich deaktivierte oder entfernte Mitglieder werden beim nächsten Durchlauf aus einem alten Statusbestand nicht erneut aktiviert. Ein Teilimport behält die bestehenden App-Freigaben und berücksichtigt ausdrücklich importierte ältere Modulschalter.

Für einen exklusiven nativen FEMS-Ausgang lässt EOS den vorgesehenen Geräte-Watchdog ohne Verlängerung des alten Auftrags auslaufen. Ein erneuter autorisierter Speichervorgang übernimmt die Änderung innerhalb eines 30-Sekunden-Fensters. Bei ungenutztem Fenster läuft die alte Zuordnung wieder an. Die Prüfung umfasste acht neue Szenarien am produktiven Installer-HTTP-Pfad mit simulierten Geräten. Im Feld sind die Treiberquittierung und tatsächliche Leistungsreaktion getrennt zu beobachten. [Integrationsfälle](../../../test/eos-device-ems-farm-handover.test.cjs)

Das überarbeitete Farm-Prüfskript verwendet die gehostete EOS-Laufzeit sowie den produktiven Mechanismus zur Durchsetzung der Schreibzuständigkeit. Es prüft u. a. Richtungswechsel, vertauschte Statuszeilen, Teilannahme und vollständige Sperre. [Farm-Prüfung](../../../ui/scripts/verify-storage-farm-dispatch-recovery.js)

Im Übergabetest bestätigte der simulierte Treiber den neutralen Auftrag, bevor der Installer das Speichern bestätigte. Der andere Speicher behielt während der Übergabe 400 W und erhielt danach 600 W. Chrome 158 zeigte beim ersten Speicherklick die vom Server gemeldeten 5 Sekunden Wartezeit und das 30-Sekunden-Fenster an. Beim zweiten Klick nach Ablauf der Wartezeit übernahm der Installer die Änderung. Der FEMS-Netzsollwert blieb im simulierten Gerät bei 500 W. [Übergabetests](raw/farm-handoff-summary.json) · [Browserprüfung](raw/farm-handoff-browser.json)

Der erste Gesamtlauf deckte einen Fehler der neuen Übergabeprüfung auf. Eine neu eingerichtete Farm ließ sich nach den ersten vorsorglichen 0-W-Aufträgen für ihre beiden offline gemeldeten Speicher nicht wieder deaktivieren. Die Korrektur erkennt diesen Fall anhand der durch denselben laufenden Prozess beobachteten Ersteinrichtung, des eigenen Schreibers und des Befehlszeitstempels. Hatte EOS bereits einen 300-W-Auftrag an einen Speicher gesendet und verschwand der Datenpunkt vor der Rückmeldung, blieb seine Zuordnung im Test gesperrt. Das gilt auch nach einem Neustart oder einer inzwischen leeren Diagnose. Für drei simulierte ruhende Bestandsprofile liefert die HTTP-Testumgebung die Treiberquittierung ihrer jeweiligen alten Sollwert-Datenpunkte. Die fehlende Quittierung wird in separaten Negativfällen geprüft. [Durchgängige Geräte- und Installer-Prüfung](../../../test/eos-device-ems-web-pipeline.test.cjs) · [Übergabe nach Neustart und verlorenem Datenpunkt](../../../test/eos-device-ems-farm-handover.test.cjs)

## Fahrzeugwechsel am selben Ladepunkt

In lokalen WebSocket-Versuchen wurden 3.600 W der aktuellen Ladesitzung durch einen verspäteten Wert des vorherigen Fahrzeugs überschrieben. In OCPP 2.0.1 und 2.1 erschienen dadurch 11.000 W. In OCPP 1.6 konnte die alte Stoppmeldung 0 W eintragen. EOS prüft die Transaktionskennung, den Anschluss und bei OCPP 2.x die Ereignisreihenfolge vor der Übernahme in die aktuelle Leistung und den Fahrzeug-SoC. Ein eindeutig zugeordneter Endzähler bleibt für die frühere Sitzung nutzbar. Die Versuche verwenden die integrierte Ladestationsschnittstelle mit simulierten Fahrzeugen. [OCPP-Modul](../../../modules/ocpp/README.md)

Bei einem getrennten Zusatzversuch mit dem benachbarten Standalone-Adapter `iobroker.ocpp21@0.4.0` konnten zwei für dessen späteren Quellstand 0.4.3 entwickelte Integrationstests nicht ausgeführt werden. 0.4.0 fehlen die darin angesprochenen Methoden zur Steuerfreigabe und Stationstelemetrie. Die beiden optionalen Fälle sind in der regulären EOS-Matrix gesondert gezählt. Die WebSocket-Prüfungen des im EOS-Paket enthaltenen OCPP-Moduls verwenden dessen eigenen Code.

## Prüfung im Browser

Chrome 158 speicherte ein geändertes Schedulerintervall über den Installer und las die Konfiguration erneut ein. Die wirksame Grenze blieb bei 5 %, der zuvor fehlende MultiUse-Eintrag blieb aus. Der Energiefluss bestand 26 Anzeigeprüfungen auf Desktop und Mobilgerät, darunter 6,8 kW Wallbox bei 2,3 kW Gebäudelast, bestätigte 0 W und veraltete Ladeleistung. Beim Kiosk bestanden neun Zugangsprüfungen einschließlich Zahnrad, Kontoanmeldung und Öffnen der Einstellungen. Konten, Anlagenwerte und ioBroker-Datenbank waren lokale Prüfdaten. [Installer](raw/installer-browser.json) · [Energiefluss](raw/energyflow-browser.json) · [Kiosk](raw/kiosk-browser.json)

## Vollständige Linux-Prüfung

| Laufzeit | Build und Typprüfung | Lint | Tests bestanden | Übersprungen | Fehlgeschlagen |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 0 Fehler, 7 Warnungen | 3.111 | 2 | 0 |
| Node 24.22.1 | bestanden | 0 Fehler, 7 Warnungen | 3.111 | 2 | 0 |

Die zwei Builds lieferten jeweils 999 verglichene Dateien. 998 davon waren bytegleich. Der Installer-Komponentenbericht enthält den jeweiligen Erstellungszeitpunkt. Die Lieferung verwendet den Build mit Node 24.22.1. Beide Testläufe verwendeten dessen geprüfte Dateien. [Buildvergleich](raw/build-comparison.json) · [Testumfang und Protokolle](raw/INDEX.json)

Die Prüfungen der fertig gepackten Datei werden mit ihrer SHA-256-Prüfsumme in der separat mitgelieferten Datei `PRUEFUNGEN-PAKET.json` dokumentiert. Die Ergebnisse der Veröffentlichungsproben aus dem entpackten ZIP stehen daneben in `PRUEFUNGEN-NPM.json`.

## Abhängigkeiten und Anlagenprüfung

Die vier CycloneDX-Inventare enthalten 866 Komponenten der Buildumgebung, 434 Laufzeitkomponenten, 574 Komponenten des Admin-Frontends und 127 des Installers. Für die im Geräteeditor eingebundene jQuery-Datei enthält das Laufzeitinventar jetzt die Prüfsumme und die MIT-Lizenz. [Laufzeitinventar](../../../release-manifests/unified/runtime.cdx.json)

Der Abgleich der Produktionsabhängigkeiten mit der öffentlichen npm-Registry am 28. November 2026 ergab zwei moderate Einträge mit derselben Ursache in Ajv. Hoch oder kritisch eingestufte Einträge waren im geprüften Lockfile nicht verzeichnet. Das aktuelle `ocpp-rpc@2.2.1` bindet Ajv 8.14.0. Die vom Advisory vorausgesetzte Option `$data` ist beim verwendeten Validator ausgeschaltet. Die Abhängigkeitsmeldung bleibt sichtbar. [npm-Prüfung](raw/npm-runtime-audit.json) · [Ajv-Advisory](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6)

Auf der Hausanlage stehen die tatsächliche Gerätequittierung und Watchdog-Wirkung bei einer Änderung der Speicherzuordnung, der Energiefluss beim Fahrzeugwechsel und das Zielladen mit dem Fahrzeug bis 07:00 Uhr aus. [Feldprüfung](../../start/START_HIER_9.0.41.md)
