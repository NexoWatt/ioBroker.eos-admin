# Energiefluss-Regressionen für die TypeScript-Migration

Dieses Dokument erklärt die Testfälle aus `src-ts/quality/energy-flow-regression-cases.ts` in einfachen Worten.

## Ziel

Die Energiefluss-Logik darf beim TypeScript-Umbau keine alten Fehler wiederholen. Besonders Speicherwerte beeinflussen viele Bereiche:

- LIVE-Energiefluss
- History
- Heizstab-Budget
- Core-Limits
- KI-Berater

## Regeln

### 1. 0 W ist gültig

Wenn ein Speicher-DP mit 0 W gemappt ist, bedeutet das: Der Speicher lädt oder entlädt gerade nicht. Das ist ein gültiger Zustand und darf nicht als fehlender Wert behandelt werden.

### 2. Split-DPs bleiben gültig

Wenn ein System getrennte DPs liefert:

```text
Speicher Laden
Speicher Entladen
```

müssen diese Werte direkt übernommen werden.

### 3. Signed DP bleibt gültig

Wenn ein System nur einen Batterie-Leistungs-DP liefert, muss das Vorzeichen korrekt interpretiert werden.

### 4. Rechenfallback nur ohne echten Speicher-DP

Eine Bilanzrechnung ist nur erlaubt, wenn kein echter Speicherleistungs-DP vorhanden ist.

### 5. History schützen

Falsche Ersatzwerte dürfen nicht in historische Daten geschrieben werden, weil sie später schwer zu reparieren sind.

### 6. Hausverbrauch bei laufender Messung

Ein Hauszähler meldet 2.600 W. Bestätigt die EOS-Bilanz diesen Wert mit derselben Messzeit, zeigen Energiefluss und Seitenleiste weiterhin 2,6 kW. Das gilt auch für eine bestätigte Null. Beim Start hat ein neu eingetroffener Messwert Vorrang vor einer später eintreffenden Antwort auf eine frühere Leseabfrage. Wenn der verwendete Zähler ausfällt, darf seine letzte Leistung erst mit einer neuen gültigen Messung wieder als aktuell erscheinen. Die Quellenwahl kann bei einem ausgefallenen Hauszähler auch eine vollständige, unabhängige Bilanz verwenden. [Tests der Bilanzquellen](../../test/eos-derived-flow-integrity.test.cjs) und [Tests der Anzeige](../../test/eos-live-display-regression.test.cjs).

Bei 13,2 kW Gesamtverbrauch und 10,6 kW Wallboxleistung bleiben 2,6 kW für das Gebäude. Ist derselbe Wallbox-Datenpunkt zusätzlich einem Verbraucherslot zugeordnet, zählt seine Leistung einmal. Ein weiterer, separat gemessener Verbraucher mit 0,5 kW ergibt 2,1 kW Restverbrauch. Für den Abgleich zählt die exakte Datenpunkt-ID der verwendeten Quelle. Fällt eine für die Aufteilung notwendige Messung wirklich aus, kann die Übersicht den bekannten Gesamtverbrauch weiter anzeigen, während der Restverbrauch als `--` erscheint.

Die lokale Prüfung vom 11.12.2026 umfasst die automatisierten Messwert- und OCPP-Regressionen unter Node.js 22.24.0 und 24.22.1 sowie die Auslieferungsansicht in Chromium mit simulierten Zählerdaten. Für den Feldabgleich während einer Ladung Gesamtverbrauch, Wallboxleistung und Gebäuderest über mehrere Aktualisierungen mit den Zeitstempeln der zugeordneten Zähler vergleichen. Dieser Feldabgleich steht noch aus.

## Nächster Migrationsschritt

Nach diesen Regressionen kann in einer späteren Version der produktive Speicher-/Netzresolver schrittweise nach TypeScript überführt werden. Vorher müssen diese Testfälle grün bleiben.
