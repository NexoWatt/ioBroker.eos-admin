# EOS Admin 9.0.56 – Ladestart und Energiefluss

Teststand für den npm-Kanal `next` auf Basis von 9.0.55 (a6ce8287d), 17.12.2026. Die bestehende Gerätekonfiguration und die Zuordnung der Leistungsdatenpunkte werden weiterverwendet.

## Fehlerbild und Korrektur

Im Test verdrängte eine verspätete Leerlaufmeldung einen neueren Leistungswert von 4.135 W. Der gemeinsame Messpfad prüft die zeitliche Reihenfolge auch beim Nachlesen. EOS verarbeitet OCPP-Messungen und die Kontrolle ihrer Aktualität pro Station in fester Reihenfolge. Meldet eine Station den Ladebeginn und fehlt die Leistung, zieht EOS bei aktiver Abfrage die nächste Messanforderung vor. Wann die Station tatsächlich einen neuen Messwert sendet, hängt von der Wallbox ab.

Der Systemstatus und die Ladepunktkarte aktualisieren die Warnung gemeinsam. Bei einem echten Messausfall bleibt die Gebäudeaufteilung offen. EOS rechnet eine Ladefreigabe von etwa 4,2 kW nicht als Messwert an. Bei bestätigtem Leerlauf kann EOS weiterhin mit 0 W rechnen.

Die Übermittlung eines Stellbefehls an den OCPP-Prozess konnte nach fünf Sekunden ablaufen, obwohl für die Wallbox eine längere Antwortfrist galt. Der Prozess berücksichtigt jetzt die Gerätefrist mit einer Sekunde Zuschlag. Der bereinigte Fehlercode bei einer erneuten Meldung erleichtert die Zuordnung. Die früheren Einträge `EOS_MODULE_EVENT_FAILED: ocpp` enthalten keine eindeutige Ursache.

## Prüfstand

| Node.js unter Linux | npm test bestanden | Ergänzende Tests bestanden | Lintwarnungen |
| --- | ---: | ---: | ---: |
| v22.24.0 | 3434 | 470 | 6 |
| v24.24.0 | 3434 | 470 | 6 |

Die zusätzlichen Tests überschneiden sich mit den regulären Tests. Beide Profile bestanden Build, Typprüfung, Lint, Dokumentationsprüfung und die HTTPS-Aufrufprüfung. Bei 1.001 verglichenen Builddateien unterschied sich nur ein Erzeugungszeitstempel. In Chrome bestanden die Statusprüfungen in drei Sprachen und 30 Energiefluss-Szenarien mit simulierten Anlagendaten. [Prüfläufe](raw/linux-matrix-summary.json) · [Buildvergleich](raw/build-comparison.json) · [Status](raw/dashboard-status.json) · [Energiefluss](raw/dashboard-browser.json)

Die Prüfung der Versionsbereiche verwendet aktualisierte semver-Pakete. Für die Builds wurden Vite 8.3.7 und 7.3.8 eingesetzt. Sechs npm-Audits ergaben keine hohen oder kritischen Meldungen. Im Laufzeitprofil betreffen zwei moderate Meldungen denselben Ajv-Hinweis. Auf beiden Testsystemen war die dafür erforderliche Option `$data` im OCPP-Validator deaktiviert. [Bewertung](raw/npm-audit-assessment.json) · [Komponentenlisten](raw/sbom-check.json)

## Vor-Ort-Prüfung

Die Prüfung mit der physischen Kundenwallbox steht aus. Dabei den zeitlichen Verlauf von Leerlauf, Ladestart, Messlücken, Wiederverbindung und Ladeende mit der tatsächlichen Zählerleistung vergleichen. Die Betriebsfreigabe für die Anlage steht aus. [Feldtest und Rückwechsel](../../start/START_HIER_9.0.56.md)
