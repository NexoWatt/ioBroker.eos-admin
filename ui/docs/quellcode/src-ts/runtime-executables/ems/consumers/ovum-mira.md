# src-ts/runtime-executables/ems/consumers/ovum-mira.ts

Bindet die OVUM-MIRA-Wärmepumpe über die Betriebsart und den Leistungssollwert in die thermische PV-Regelung ein.

**Daten und Wirkung:** Der Regler prüft die Registerrückmeldungen und das freigegebene Budget in Watt. Er schreibt je Takt höchstens ein Register und gibt bei entzogener Freigabe die Temperaturregelung an MIRA zurück.

**Bei Änderungen:** Die Reihenfolge von Wattvorgabe und PV-Modus mit verspäteter Rückmeldung, sinkendem Budget und aktiver Netzbegrenzung prüfen.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `../services/actuator-shadow-arbiter` | [src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts](../../../../../../src-ts/runtime-executables/ems/services/actuator-shadow-arbiter.ts) |
| `../services/safety-envelope` | [src-ts/runtime-executables/ems/services/safety-envelope.ts](../../../../../../src-ts/runtime-executables/ems/services/safety-envelope.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/modules/thermal-control.ts](../../../../../../src-ts/runtime-executables/ems/modules/thermal-control.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`miraBinding`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L21) | row, powerId, bindings, slot | Number.isSafeInteger, powerId.endsWith, powerId.slice, row.miraPvStatusId.endsWith, row.miraPvStatusId.slice |
| [`registerMiraDevice`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L40) | dp, d | dp.upsert, role.startsWith |
| [`miraSample`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L54) | dp, key, now | Number.isFinite, dp.getNumber, dp.getVerifiedMeasurementTimestampMs |
| [`currentRegister`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L61) | d, role, sample | – |
| [`requestRegister`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L67) | thermal, d, role, value, sample, now | contract.complete, contract.confirmFromReadback, contract.prepare, contract.result, currentRegister, priorityForOwner, thermal._contractCfg, withActuatorShadowContext |
| [`miraSafetyGrant`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L87) | thermal, d, requestedW, measuredW, now | Math.max, Math.min, Number, evaluateFlexibleLoadRequest, liveSafetyEnvelope |
| [`regulateMira`](../../../../../../src-ts/runtime-executables/ems/consumers/ovum-mira.ts#L100) | thermal, d, options | Date.now, Math.floor, Math.max, Math.min, Number.isInteger, commitFlexibleLoadDecision, currentRegister, miraSafetyGrant, miraSample, requestRegister, thermal._isPara14aActive, thermal._publishThermalContract |
