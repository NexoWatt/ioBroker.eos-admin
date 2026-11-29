# EOS Admin 9.0.44 · Prüfbericht für den Testkanal

Die Änderung betrifft das Speichern von EMS-Apps, die Verarbeitung von Gerätemessungen, die Herkunft von Ladeenergie, das Energie-Wertkonto und den Kioskzugang. Ausgangsstand war 9.0.43. Die Fehlerbilder und fachlichen Einzelprüfungen stehen im [EMS-Prüfbericht](../EMS_APPCENTER_2026-11-29.md).

Der Testkanal für 9.0.44 ist `next`. Im Kundenupdater wird ausschließlich `latest` abgefragt. Der Browser-Neustartversuch prüft die mit 9.0.44 geladene Oberfläche. Bei der Aktualisierung eines noch offenen 9.0.43-Tabs läuft dessen vorherige Oberfläche weiter. Für die Hausanlage das geprüfte TGZ oder einen ausdrücklich auf 9.0.44 gerichteten Test-Repositoryeintrag verwenden. [Prüfablauf auf der Hausanlage](../../start/START_HIER_9.0.44.md)

## Vollständige Linux-Prüfung

| Laufzeit | Build und Typprüfung | Lint | Tests bestanden | Übersprungen | Fehlgeschlagen |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 0 Fehler, 7 Warnungen | 3.164 | 2 | 0 |
| Node 24.22.1 | bestanden | 0 Fehler, 7 Warnungen | 3.164 | 2 | 0 |

Vor dem abschließenden Prüflauf endete ein Test zur 30-Sekunden-Frist auf dem Prüfstand vorzeitig. Ein Sprung der Systemuhr verkürzte dort die Beobachtungszeit. Der Test misst die 35 Sekunden jetzt mit einer monotonen Uhr. Zwischen den beiden Testabbildern änderte sich genau diese eine Testdatei. Der Vergleich erfasst auch die Produktdateien. [Vergleich der Testabbilder](raw/observation-clock-fix.json)

Die zwei Builds lieferten jeweils 999 verglichene Dateien. 998 davon waren bytegleich. Der Installer-Komponentenbericht enthält den jeweiligen Erstellungszeitpunkt. Die Lieferung verwendet den Build mit Node 24.22.1. Beide Testläufe verwendeten dessen geprüfte Dateien. [Buildvergleich](raw/build-comparison.json) · [Testumfang und Protokolle](raw/INDEX.json)

Die Prüfungen der fertig gepackten Datei werden mit ihrer SHA-256-Prüfsumme in der separat mitgelieferten Datei `PRUEFUNGEN-PAKET.json` dokumentiert. Die Ergebnisse der Veröffentlichungsproben aus dem entpackten ZIP stehen daneben in `PRUEFUNGEN-NPM.json`.

## Grenzen der Prüfung

Am Standort stehen die Prüfung des Nachtladeziels, des dynamischen 1p/3p-Wechsels bei 0 W Einspeisung, der Heizstufen, der Speichergrenzen und der realen Schalt- und Messzeiten aus. Für die Freigabe beim Kunden gelten die anlagenspezifischen Gerätegrenzen und die Beobachtung auf der Hausanlage. [Schritte für die Feldprüfung](../../start/START_HIER_9.0.44.md)
