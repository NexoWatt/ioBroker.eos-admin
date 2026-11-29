# src-ts/runtime-executables/lib/eos-presentation-routes.ts

Bestimmt anhand von HTTP-Methode und Anfragepfad, welche Anfragen der Darstellungsprozess übernimmt.

**Daten und Wirkung:** Unterscheidet Dashboard, statische Dateien, freigegebene Assets und Datenpunktsuche. Die Zuordnung wird vom HTTP-Einstieg vor der Weitergabe geprüft.

**Bei Änderungen:** Erlaubte GET- und HEAD-Pfade, alternative Schreibweisen sowie kodierte oder mehrdeutige Pfade gegen die Zugriffsregeln testen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/eos-presentation-routes.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./ui-access-policy` | [src-ts/runtime-executables/lib/ui-access-policy.ts](../../../../../src-ts/runtime-executables/lib/ui-access-policy.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/lib/eos-presentation.ts](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`presentationRoute`](../../../../../src-ts/runtime-executables/lib/eos-presentation-routes.ts#L26) | method, url | DATAPOINT_PICKER_ROUTES.has, PRESENTATION_FILES.has, canonical.toLowerCase, isPublicUiRequest, uiRequestPath, url.split |
| [`isPresentationRequest`](../../../../../src-ts/runtime-executables/lib/eos-presentation-routes.ts#L41) | method, url | presentationRoute |
