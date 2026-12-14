# src-ts/runtime-executables/lib/flow-measurement.ts

Ordnet Messquellen ihren Verbraucherplätzen zu und liest zeitlich gültige Leistungswerte für den Energiefluss.

**Daten und Wirkung:** Zählt identische Messpunkte und bestätigte MIRA-Leseziele einmal. Eine Summe erfordert alle zugeordneten Messwerte mit gültiger Qualität und trägt den ältesten Zeitstempel.

**Bei Änderungen:** Legacy-Heizungsmessung, mehrere unabhängige Wärmepumpen, fehlende Quellen, echte Null und veraltete Messwerte prüfen.

[Originalquelle](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/charging-management.ts](../../../../../src-ts/runtime-executables/ems/modules/charging-management.ts)
- [src-ts/runtime-executables/ems/modules/core-limits.ts](../../../../../src-ts/runtime-executables/ems/modules/core-limits.ts)
- [src-ts/runtime-executables/ems/modules/grid-constraints.ts](../../../../../src-ts/runtime-executables/ems/modules/grid-constraints.ts)
- [src-ts/runtime-executables/ems/modules/storage-control.ts](../../../../../src-ts/runtime-executables/ems/modules/storage-control.ts)
- [src-ts/runtime-executables/main.ts](../../../../../src-ts/runtime-executables/main.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`isSharedDeviceInput`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L24) | id, namespace | id.slice, id.startsWith, relative.startsWith |
| [`ownData`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L31) | record, key | Object.getOwnPropertyDescriptor |
| [`finite`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L36) | value | Number, Number.isFinite, text.replace, value.trim |
| [`consumerFlowSources`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L47) | datapoints, bindings, resolveSlot, connectorMeterIds | configuredId.trim, configuredKey.trim, configuredOverride.trim, connectorMeterIds?.has, managedMeters.add, managedMeters.has, meter.trim, ownData, physical.trim, preferred.get, preferred.set, readTargets.get, readTargets.set, resolveSlot (weitere in der Quelle) |
| [`sumAdditionalConsumerPower`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L94) | sources, evSource, read | Math.abs, read, sources.values |
| [`readFlowMeasurement`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L105) | cache, key, now, maxAgeMs | Number.isFinite, Object.getOwnPropertyDescriptor, finite, ownData |
| [`sumFlowMeasurements`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L120) | cache, keys, now, maxAgeMs | Math.min, Number.isFinite, readFlowMeasurement |
| [`displayedEvcsPower`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L138) | cache, meters, overrideId, now, maxAgeMs | Math.min, Number.isFinite, meters.find, observed |
| [`observed`](../../../../../src-ts/runtime-executables/lib/flow-measurement.ts#L141) | meter, key, allowIdle | Number.isSafeInteger, ownData, readFlowMeasurement |
