# src-ts/runtime-executables/lib/eos-presentation.ts

Liefert Dashboard, öffentliche Darstellungsdateien und Datenpunktauswahl im getrennten UI-Prozess aus.

**Daten und Wirkung:** Prüft Herkunft und für geschützte Routen den zentralen Sitzungsstatus, Fähigkeiten und vorgesehene Lizenzfreigaben. Liefert HTML unter dem aktiven oder übernommenen Namespace aus.

**Bei Änderungen:** Zugriffe mit und ohne Sitzung, Proxy-Pfade nach einer Bestandsübernahme und die Freigabe der Datenpunktsuche beim Prozessende prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `node:path` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `express` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./datapoint-picker` | [src-ts/runtime-executables/lib/datapoint-picker.ts](../../../../../src-ts/runtime-executables/lib/datapoint-picker.ts) |
| `./eos-presentation-routes` | [src-ts/runtime-executables/lib/eos-presentation-routes.ts](../../../../../src-ts/runtime-executables/lib/eos-presentation-routes.ts) |
| `./hosted-http-boundary` | [src-ts/runtime-executables/lib/hosted-http-boundary.ts](../../../../../src-ts/runtime-executables/lib/hosted-http-boundary.ts) |
| `./runtime-proxy-html` | [src-ts/runtime-executables/lib/runtime-proxy-html.ts](../../../../../src-ts/runtime-executables/lib/runtime-proxy-html.ts) |
| `express4` | Node-Bordmittel oder externe Paketabhängigkeit. |
| `./hosted-adapter` | [src-ts/runtime-executables/lib/hosted-adapter.ts](../../../../../src-ts/runtime-executables/lib/hosted-adapter.ts) |

**Direkt importiert von:**

Kein direkter Import innerhalb des erfassten Quellbereichs. Mögliche HTML-, Adapter-, Build- oder dynamische Einstiege sind separat zu prüfen.

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`canUse`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L34) | access, capability | Array.isArray, access.capabilities.includes |
| [`noStore`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L39) | res | res.set |
| [`createHostedRuntime`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L48) | owner, bridge | app.disable, app.get, app.use, createHostedHttpHandler, createRuntimeFileSender, express, express.static, path.join, path.resolve, registerDatapointPicker |
| [`requireMapping`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L101) | req, res, next | canUse, centralAccess, next, res.status |
| [`start`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L131) | – | – |
| [`stop`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L132) | – | picker.close |
| [`handle`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L133) | req, res, next | handle, next, presentationRoute |
| [`status`](../../../../../src-ts/runtime-executables/lib/eos-presentation.ts#L137) | – | – |
