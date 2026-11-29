# src-ts/runtime-executables/ems/modules/tarif-vis.ts

Bereitet Tarifinformationen für Anzeige und die zugehörigen Laufzeit-States auf.

**Daten und Wirkung:** Verarbeitet die über Signaturen, Konfiguration und direkte Imports zugeführten Werte. Funktionsverzeichnis und Aufrufstellen zeigen, wo Ergebnisse zurückgegeben, Zustände veröffentlicht oder Befehle weitergereicht werden.

**Bei Änderungen:** Einheiten, Vorzeichen, Gültigkeit und Aufrufer mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts) · [Gesamtübersicht](../../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./base` | [src-ts/runtime-executables/ems/modules/base.ts](../../../../../../src-ts/runtime-executables/ems/modules/base.ts) |
| `../../lib/tariff-price` | [src-ts/runtime-executables/lib/tariff-price.ts](../../../../../../src-ts/runtime-executables/lib/tariff-price.ts) |

**Direkt importiert von:**

- [src-ts/runtime-executables/ems/module-manager.ts](../../../../../../src-ts/runtime-executables/ems/module-manager.ts)
- [src-ts/runtime-executables/ems/services/nvp-group-planner.ts](../../../../../../src-ts/runtime-executables/ems/services/nvp-group-planner.ts)

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`resolveStorageGridChargePermission`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L71) | { appCenterAllowed = false, tariffActive = false, currentPriceFresh = false, tariffState = 'unknown', manualNetFeeEnabled = false, manualNtWindowActive = false, priorityAllowsStorage = false, storageWriterAvailable = false, storagePowerW = 0, } | Number, String |
| [`formatStorageNtWindowLabel`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L101) | { model = 1, quarter = 1, startRaw = '', endRaw = '' } | Math.max, Math.min, Number, String |
| [`TarifVisModule.constructor`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L134) | adapter, dpRegistry | super |
| [`TarifVisModule.init`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L170) | – | mk, this._getVisInstance, this._getVisPriceAverageId, this._getVisPriceCurrentId, this._getVisPriceTodayJsonId, this._getVisPriceTomorrowJsonId, this.adapter.setObjectNotExistsAsync, this.dp.getEntry, this.dp.upsert |
| [`mk`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L190) | id, name, type, role | this.adapter.setObjectNotExistsAsync |
| [`TarifVisModule._getVisInstance`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L337) | – | cfg.instance.trim, this.adapter.namespace.trim |
| [`TarifVisModule._getTariffHomePath`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L353) | – | dp.tariffHomePath.trim |
| [`TarifVisModule._getVisPriceCurrentId`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L372) | – | dp.priceCurrent.trim, this._getTariffHomePath, vis.priceCurrentId.trim |
| [`TarifVisModule._getVisPriceAverageId`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L407) | – | dp.priceAverage.trim, vis.priceAverageId.trim |
| [`TarifVisModule._getVisPriceTodayJsonId`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L431) | – | dp.priceTodayJson.trim, this._getTariffHomePath |
| [`TarifVisModule._getVisPriceTomorrowJsonId`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L456) | – | dp.priceTomorrowJson.trim, this._getTariffHomePath |
| [`TarifVisModule._num`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L481) | v, fallback | Number, Number.isFinite, s.includes, s.lastIndexOf, s.replace, v.trim |
| [`TarifVisModule._normalizePriceEurPerKwh`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L521) | v, fallback, unit | normalizeTariffPrice, tariffPriceUnit, this._num |
| [`TarifVisModule._priceInputUnit`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L531) | key, field, providerSuffix | tariffPriceUnit, this.dp.getEntry |
| [`TarifVisModule._parsePriceCurve`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L556) | raw, unit | Array.isArray, Date.parse, JSON.parse, Number, Number.isFinite, String, base.getTime, base.setMinutes, data.some, isNumLike, out.push, out.sort, raw.trim, tariffPriceUnit (weitere in der Quelle) |
| [`isNumLike`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L600) | v | Number, Number.isFinite, v.trim |
| [`TarifVisModule._clamp`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L726) | n, min, max | Math.max, Math.min, Number.isFinite |
| [`TarifVisModule._parseTimeToMinutes`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L751) | raw | Number, Number.isFinite, String, s.match |
| [`TarifVisModule._isInTimeWindow`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L783) | nowMin, startMin, endMin | Number, Number.isFinite |
| [`TarifVisModule._nowMinutesLocal`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L813) | nowMs | d.getHours, d.getMinutes |
| [`TarifVisModule._currentQuarter`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L836) | nowMs | d.getMonth |
| [`TarifVisModule._normPrioritaet`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L871) | p | Math.round, Number.isFinite, this._num |
| [`TarifVisModule._debugThrottle`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L906) | msg, intervalMs | Date.now, Number, Number.isFinite, String, this.adapter.log.debug |
| [`TarifVisModule._getStorageControlAuthority`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L934) | – | this.adapter._nwGetStorageControlAuthority, this.adapter._nwGetStorageFarmRuntimeInfo |
| [`TarifVisModule.tick`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L967) | – | Array.isArray, Date.now, Math.abs, Math.max, Math.min, Math.round, Number, Number.isFinite, String, all.find, all.map, all.reduce, formatStorageNtWindowLabel, horizonCurve.filter (weitere in der Quelle) |
| [`priceAge`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L1083) | key | verifiedTariffAgeMs |
| [`TarifVisModule._setIfChanged`](../../../../../../src-ts/runtime-executables/ems/modules/tarif-vis.ts#L1812) | id, val | this.adapter.getStateAsync, this.adapter.setStateAsync |
