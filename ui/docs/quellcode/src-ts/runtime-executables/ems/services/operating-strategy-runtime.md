# src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts

Löst konfigurierte Betriebsstrategien und deren Überlagerung in wirksame Laufzeit-Vorgaben auf.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)
- [src-ts/runtime-executables/ems/modules/heating-rod-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/heating-rod-control.ts)
- [src-ts/runtime-executables/ems/modules/operating-strategies.ts](../../../../../../src-ts/runtime-executables/ems/modules/operating-strategies.ts)
- [src-ts/runtime-executables/ems/modules/storage-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts)
- [src-ts/runtime-executables/ems/modules/thermal-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`text`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L25) | value, fallback | String |
| [`num`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L30) | value, fallback | Number, Number.isFinite |
| [`clamp`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L35) | value, minValue, maxValue, fallback | Math.max, Math.min, Number, Number.isFinite |
| [`optionalTarget`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L41) | value, maximum | Math.max, Math.min, Number.isFinite |
| [`normalizeStrategyAutoSource`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L45) | raw | text |
| [`normalizeStrategyFallback`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L52) | raw | text |
| [`getOperatingStrategyConfig`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L57) | adapter | Array.isArray |
| [`operatingStrategiesAppActive`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L62) | adapterOrConfig | – |
| [`isOperatingStrategiesLiveConfig`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L75) | config, appEnabled | text |
| [`getOperatingStrategyRuntime`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L88) | adapter | Array.isArray |
| [`normalizeSourceAliases`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L93) | sourceIds | Array.isArray, out.push, seen.add, seen.has, text |
| [`findResourceLink`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L106) | adapter, sourceIds | Array.isArray, deviceSourceIds, getOperatingStrategyConfig, getOperatingStrategyRuntime, links.find |
| [`isLinkLiveEligible`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L117) | link | text |
| [`isRuntimeRequestFresh`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L126) | request, now | Date.now, Number.isFinite, Number.isSafeInteger |
| [`deviceSourceIds`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L137) | runtime, sourceIds | Object.hasOwn, names.slice, normalizeSourceAliases |
| [`currentControlPermitted`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L145) | adapter | getOperatingStrategyConfig, isOperatingStrategiesLiveConfig, operatingStrategiesAppActive |
| [`resolveCanonicalIds`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L150) | runtime, sourceIds | normalizeSourceAliases, out.push, seen.add, seen.has, text |
| [`getOperatingStrategyRequest`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L167) | adapter, sourceIds, now, options | Date.now, currentControlPermitted, deviceSourceIds, getOperatingStrategyRuntime, isRuntimeRequestFresh |
| [`runtimeUnavailableReason`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L187) | adapter, sourceIds, now | Date.now, deviceSourceIds, getOperatingStrategyRequest, getOperatingStrategyRuntime, isRuntimeRequestFresh, text |
| [`resolveChargingStrategyOverlay`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L205) | adapter, sourceIds, options | Date.now, Math.max, clamp, currentControlPermitted, findResourceLink, getOperatingStrategyRequest, isLinkLiveEligible, normalizeSourceAliases, normalizeStrategyAutoSource, normalizeStrategyFallback, num, optionalTarget, runtimeUnavailableReason, text |
| [`resolveStorageStrategyOverlay`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L276) | adapter, sourceIds, options | Date.now, Number.isFinite, clamp, currentControlPermitted, findResourceLink, getOperatingStrategyRuntime, isLinkLiveEligible, isRuntimeRequestFresh, normalizeSourceAliases, num, resolveCanonicalIds, runtimeUnavailableReason, text |
| [`resolveThermalStrategyOverlay`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L328) | adapter, sourceIds, options | Date.now, currentControlPermitted, findResourceLink, getOperatingStrategyRequest, getOperatingStrategyRuntime, isLinkLiveEligible, normalizeSourceAliases, normalizeStrategyFallback, num, optionalTarget, runtimeUnavailableReason, text |
| [`resolveHeatingRodStrategyOverlay`](../../../../../../src-ts/runtime-executables/ems/services/operating-strategy-runtime.ts#L377) | adapter, sourceIds, options | Date.now, currentControlPermitted, findResourceLink, getOperatingStrategyRequest, isLinkLiveEligible, normalizeSourceAliases, normalizeStrategyFallback, num, optionalTarget, runtimeUnavailableReason, text |
