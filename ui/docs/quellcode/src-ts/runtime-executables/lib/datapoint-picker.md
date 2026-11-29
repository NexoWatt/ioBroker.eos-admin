# src-ts/runtime-executables/lib/datapoint-picker.ts

Stellt die Datenpunktsuche und den Objektbaum für die Auswahl im Installer bereit.

**Daten und Wirkung:** Liest ioBroker-Objektmetadaten, teilt einen zeitlich begrenzten Index zwischen den Ansichten und filtert die Antworten nach der Suchanfrage.

**Bei Änderungen:** Berechtigungsprüfung, Filtergrenzen, Wiederverwendung des Index und Freigabe des Caches beim Beenden zusammen prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `express` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./ephemeral-cache` | [src-ts/runtime-executables/lib/ephemeral-cache.ts](../../../../../src-ts/runtime-executables/lib/ephemeral-cache.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/eos-presentation.ts](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`buildPickerTree`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L51) | items | Object.create, item.id.split |
| [`csvFilter`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L71) | value, maxItems, validator | entries.every, value.split |
| [`registerDatapointPicker`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L79) | app, owner, requireDpDiscovery, time | app.get |
| [`matchesQuery`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L134) | item | item.idLower.includes, item.nameLower.includes, item.role.toLowerCase |
| [`pushItem`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L136) | item | results.push, seen.add, seen.has, types.has |
| [`close`](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts#L211) | – | snapshot.close |
