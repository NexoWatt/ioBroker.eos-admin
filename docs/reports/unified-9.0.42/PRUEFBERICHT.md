# EOS 9.0.42 · MultiUse und Mindest-SoC der Speicherfarm

Ausgangsstand war der saubere Branch `master` bei `62be99731`, Version 9.0.41. Der gemeldete Bedienfall stammt aus 9.0.40. Gefordert sind der volle Eigenverbrauchsbereich bei deaktivierter Notstromreserve und Lastspitzenkappung sowie eine eigene Mindestgrenze für die Speicherfarm. [Anleitung](../../start/START_HIER_9.0.42.md)

## Speichern und erneutes Öffnen

Im lokalen Browser mit den Installer-Dateien aus dem ursprünglichen TGZ von 9.0.40 blieb das Formular bei der ersten Aktivierung gesperrt. Der erste Speichervorgang erhielt HTTP 200, obwohl MultiUse deaktiviert gespeichert wurde. Nach erneutem Öffnen zeigte das Formular 50 % als untere Zonengrenze. Die Regelung verwendete in diesem Altstand deshalb weiterhin die Standalone-Grenze von 10 %. In einem zweiten Versuch mit einem noch hinterlegten unvollständigen, ausgeschalteten FENECON-Einzelspeicher blockierte dessen Prüfung den Speicherklick, bevor eine HTTP-Anfrage entstand. In einer bereits aktivierten Konfiguration ohne diesen Alteintrag ließen sich 0–100 % speichern. Für die konkrete Kundenanlage ist die damalige Fehlermeldung unbekannt.

Der Installer aktualisiert das Formular nun beim Umschalten der App. Beim Speichern und beim Import eines Backups darf ein unverändertes, ausgeschaltetes Einzelprofil bestehen bleiben. Die Aktivierung eines fehlerhaften Profils und eine ungültige Änderung seiner Reglerzuordnung werden vor dem Schreiben abgewiesen. Der getrennte HTTP-Test prüft diese drei Fälle jeweils beim normalen Speichern, Zusammenführen und Ersetzen. [HTTP-Ergebnisse](raw/fenecon-review.json) · [Browservergleich](raw/multiuse-save-proof.json)

## Wirksame Untergrenze der Farm

Die Farm verwendet den optionalen Wert `storageFarm.selfMinSocPct` für den Eigenverbrauch ohne MultiUse. Fehlt der Wert, bleibt die bisherige Auflösung der Anlagenkonfiguration wirksam. Numerische 0 ist ein ausdrücklich gesetzter Grenzwert. Die Farmgrenze verändert weder die Ladeobergrenze noch die Konfiguration eines Einzelspeichers. [SoC-Auflösung](../../../ui/src-ts/runtime-executables/ems/services/storage-self-consumption-policy.ts)

Im Regler- und Dispatchertest galten 5 % Farmgrenze und aktives MultiUse von 0 bis 100 %. Bei 3 % SoC und 690 W Netzbezug erhielt der freigegebene Speicher 690 W Entladeauftrag und der vom BMS gesperrte Speicher 0 W. Bei 0 % SoC waren beide Aufträge 0 W. Nach Abschalten von MultiUse galt die Farmgrenze von 5 % und die Wiederfreigabe erfolgte bei 5,5 %. Alle Leistungswerte in diesem Versuch sind Stellaufträge an simulierte Geräte. [Reglerprüfung](../../../test/eos-storagefarm-controller-dispatch.test.cjs)

Chrome 158 bestätigte für die Farm nacheinander 0 % und 5 % nach dem Speichern und Neuladen. Beim Speichern einer anderen Einstellung blieben die 5 % erhalten. Das Leeren des Feldes stellte die in diesem Versuch zuvor geerbten 7 % wieder her. [Beleg für Formular und Regelung](raw/farm-floor-proof.json)

## Vollständige Linux-Prüfung

| Laufzeit | Build und Typprüfung | Lint | Tests bestanden | Übersprungen | Fehlgeschlagen |
| --- | --- | --- | ---: | ---: | ---: |
| Node 22.23.4 | bestanden | 0 Fehler, 7 Warnungen | 3.120 | 2 | 0 |
| Node 24.22.1 | bestanden | 0 Fehler, 7 Warnungen | 3.120 | 2 | 0 |

Die zwei Builds lieferten jeweils 999 verglichene Dateien. 998 davon waren bytegleich. Der Installer-Komponentenbericht enthält den jeweiligen Erstellungszeitpunkt. Die Lieferung verwendet den Build mit Node 24.22.1. Beide Testläufe verwendeten dessen geprüfte Dateien. [Buildvergleich](raw/build-comparison.json) · [Testumfang und Protokolle](raw/INDEX.json)

Die Prüfungen der fertig gepackten Datei werden mit ihrer SHA-256-Prüfsumme in der separat mitgelieferten Datei `PRUEFUNGEN-PAKET.json` dokumentiert. Die Ergebnisse der Veröffentlichungsproben aus dem entpackten ZIP stehen daneben in `PRUEFUNGEN-NPM.json`.

## Grenzen der Prüfung

Die Prüfungen verwenden lokale Anlagen- und Gerätesimulationen. Für die Hausanlage bleiben der Abgleich der tatsächlichen Gerätegrenzen und die Beobachtung am realen Speicher offen. Das Laufzeit-Audit der festgeschriebenen Produktionsabhängigkeiten ergab am 29. November 2026 zwei moderate Meldungen zu Ajv und keine hohen oder kritischen Einträge. Die vorausgesetzte Option `$data` ist im verwendeten OCPP-Validator ausgeschaltet. [npm-Prüfung](raw/npm-runtime-audit.json)
