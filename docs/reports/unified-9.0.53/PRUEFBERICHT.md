# Prüfbericht zu EOS Admin 9.0.53

Der Stand für den Testkanal `next` baut auf 9.0.52 auf. Die Änderungen an OCPP und Hausverbrauch stammen aus den Commits `40932da86` und `259655c83`. Der iPhone-Download aus dem HTTPS-Dienst der Anlage gehört zum Commit `f8797f069`.

## Messwerte

Ein später eintreffender Lesevorgang konnte eine neuere Messung verdrängen. Beim Bestätigen einer Messung mit identischem Zeitstempel blendete der Browser außerdem den gültigen Hausverbrauch kurz aus. Das Dashboard hält jetzt den gültigen Wert. Bei der automatischen Bilanz zieht EOS einen gleichzeitig als Ladepunkt und Verbraucher zugeordneten Zähler einmal ab. Bei 13,2 kW gesamt und 10,6 kW Wallbox ergeben sich 2,6 kW Hausverbrauch. Datum, Qualität und Herkunft der Messung entscheiden weiterhin über die Verwendbarkeit. Ein fehlender Messwert lässt sich von gemessenen 0 W unterscheiden.

Für OCPP 1.6 vergleicht EOS das gemeldete Abtastintervall mit den angeforderten fünf Sekunden. Zum Einrichten nach Ladeende unter **OCPP-Ladestationen** die Station öffnen, **5-Sekunden-Messung in Datenpunkten einrichten** wählen und den dort angezeigten Auftrag einmal auslösen. Ob die Wallbox diesen Takt tatsächlich einhält, lässt sich bei der nächsten Ladung an den einzelnen Messzeitpunkten prüfen. [Stationskonfiguration und Rückmeldung](../../../modules/ocpp/README.md)

Der Browsertest verwendete die ausgelieferte Dashboard-Datei in Chromium und simulierte Messungen über eine lokale Ereignisverbindung. Der Gebäude- und Seitenleistenwert blieb während gültiger Messungen sichtbar. Nach einem echten Messausfall zeigte das Dashboard die fehlende Rückmeldung an. [Messzeitpunkte und Browserprotokoll](raw/dashboard-browser.json)

Der Ladepunkt-Test prüft auch den Stillstand. Ein bestätigter Messwert von 0 W mit gültiger Messzeit erscheint als 0 W. Fehlt im aktuellen EMS-Bericht das Alter der Messung, reicht das Bestätigungsflag allein für die Anzeige eines Istwerts nicht aus.

## iPhone

Der EOS-Elternprozess liefert das Dashboard-Profil vor der Anmeldung und bei pausierter Oberfläche. Das Profil enthält einen entfernbaren Vollbild-Webclip mit dem grünen NexoWatt-Originalsymbol. Bei direktem HTTPS prüft EOS den Zielnamen anhand des Zertifikats und übernimmt den lokalen Port. Für einen Proxy kann der Installateur die öffentliche HTTPS-Adresse der Anlage festlegen. Die Kennungen hängen von Installation, Instanz und Zieladresse ab und bleiben über Adapterupdates stabil.

## Abhängigkeiten

Sechs Paketprüfungen meldeten keine hohen oder kritischen npm-Befunde. Die zwei moderaten Einträge im Produktionsgraphen betreffen denselben Ajv-Hinweis. Auf den geprüften Linux-Profilen war die dafür relevante Option `$data` im verwendeten OCPP-Validator deaktiviert. [Auswertung](raw/npm-audit-assessment.json) · [Laufzeitprofile](raw/node-security-profiles.json) · [Stücklisten](raw/sbom-check.json)

## Ergebnisse für den ausgelieferten Softwarestand

| Linux-Laufzeit | Regulärer npm-Test | Ergänzende Regressionstests | Lint |
| --- | ---: | ---: | --- |
| Node.js 22.24.0 | 3410 bestanden | 451 bestanden | 0 Fehler, 6 Warnungen |
| Node.js 24.24.0 | 3410 bestanden | 451 bestanden | 0 Fehler, 6 Warnungen |

Beide Profile bestanden Build, Typprüfung und Dokumentationsprüfung. Je 1001 Builddateien wurden verglichen. 1000 waren bytegleich. Die unterschiedliche Datei enthält den Erstellungszeitpunkt des Installer-Manifests. Die kanonischen Dateien stammen aus dem Node-24-Build. Die ergänzenden Testzahlen enthalten Überschneidungen mit dem regulären Testlauf. [Matrix und Prüfprotokolle](raw/linux-matrix-summary.json) · [Vergleich der Builddateien](raw/build-comparison.json)

## Prüfung am Kundengerät

Die Anlagenabnahme mit realer Wallbox und realem Hauszähler steht aus. Für diese Version liegt auch kein Versuch auf einem physischen iPhone vor. Damit sind iOS-Version, Vorschau und gespeichertes Symbol in Safari, Start des Stationslinks und Wiederaufruf nach dem Update über LAN und VPN im Feld offen. [Anleitung für den Anlagentest](../../start/START_HIER_9.0.53.md) · [Apple-Profilinstallation](https://support.apple.com/de-de/102400)
