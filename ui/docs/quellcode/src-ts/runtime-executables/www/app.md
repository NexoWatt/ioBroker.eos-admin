# src-ts/runtime-executables/www/app.ts

Verbindet das Kunden-Dashboard mit Livewerten, Energieflussanzeige, Bedienaktionen und Kundeneinstellungen.

**Daten und Wirkung:** Verbindet die in dieser Datei sichtbaren Browser-Eingaben, Anzeigeelemente und API-/Hilfsaufrufe. Der Backend-Pfad entscheidet weiterhin über Berechtigungen und zulässige Schreibwirkungen.

**Bei Änderungen:** DOM-/API-Verträge und Rollenrechte mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/www/app.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| `./static/ts-mirrors/frontend/live-dashboard-format.mjs` | [src-ts/frontend/live-dashboard-format.ts](../../../../../src-ts/frontend/live-dashboard-format.ts) |
| `/static/ts-mirrors/frontend/customer-feature-visibility.mjs` | Node-Bordmittel oder externe Paketabhängigkeit. |

**Direkt importiert von:**

Kein direkter Import innerhalb des erfassten Quellbereichs. Mögliche HTML-, Adapter-, Build- oder dynamische Einstiege sind separat zu prüfen.

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`nwUiLocaleTag`](../../../../../src-ts/runtime-executables/www/app.ts#L98) | – | String, lang.startsWith, window.NexoWattI18n.localeTag |
| [`loadLiveDashboardTsFormat`](../../../../../src-ts/runtime-executables/www/app.ts#L100) | – | import |
| [`nxTryTsDashboardFormat`](../../../../../src-ts/runtime-executables/www/app.ts#L119) | name, args | fn |
| [`nwNormalizeBrandHeader`](../../../../../src-ts/runtime-executables/www/app.ts#L136) | – | Array.prototype.slice.call, document.querySelectorAll, document.title.replace, pwaTitles.forEach, topbarTitles.forEach |
| [`arcLenFromDeg`](../../../../../src-ts/runtime-executables/www/app.ts#L161) | r, deg | – |
| [`setArcAtAngle`](../../../../../src-ts/runtime-executables/www/app.ts#L168) | selector, r, angleDeg, arcDeg | Math.max, Math.min, arcLenFromDeg, dash.toFixed, document.querySelector, el.setAttribute, offset.toFixed |
| [`placeIconAtAngle`](../../../../../src-ts/runtime-executables/www/app.ts#L184) | sel, angleDeg | Math.cos, Math.max, Math.sin, document.querySelector, wrap.getBoundingClientRect |
| [`setArcInSlot`](../../../../../src-ts/runtime-executables/www/app.ts#L208) | selector, r, slotIndex, slotFillPct | L.toFixed, Math.max, Math.min, document.querySelector, el.setAttribute, start.toFixed |
| [`setArc`](../../../../../src-ts/runtime-executables/www/app.ts#L227) | selector, r, valuePct | Math.max, Math.min, dash.toFixed, document.querySelector, el.setAttribute, rest.toFixed |
| [`setDonut`](../../../../../src-ts/runtime-executables/www/app.ts#L241) | cls, pct, inner | Math.max, Math.min, dash.toFixed, document.querySelector, el.setAttribute, rest.toFixed |
| [`formatHours`](../../../../../src-ts/runtime-executables/www/app.ts#L260) | h | Math.floor, Math.round, isFinite |
| [`applyEnergyWebResponsiveLayout`](../../../../../src-ts/runtime-executables/www/app.ts#L282) | nextCfg | Math.floor, Math.max, Math.min, Math.round, Object.assign, _flowUiNum, document.querySelector, wrap.style.removeProperty, wrap.style.setProperty |
| [`scheduleEnergyWebResponsiveLayout`](../../../../../src-ts/runtime-executables/www/app.ts#L335) | nextCfg | Object.assign, cancelAnimationFrame, requestAnimationFrame |
| [`_flowUiNum`](../../../../../src-ts/runtime-executables/www/app.ts#L367) | v, fallback | Number, Number.isFinite |
| [`stabilizeFlowSigned`](../../../../../src-ts/runtime-executables/www/app.ts#L377) | key, rawW, opts | Date.now, Math.abs, Math.sign, _flowUiNum |
| [`stabilizeFlowAbs`](../../../../../src-ts/runtime-executables/www/app.ts#L423) | key, rawW, opts | Math.abs, Math.max, Object.assign, _flowUiNum, stabilizeFlowSigned |
| [`applyFlowCoreLabels`](../../../../../src-ts/runtime-executables/www/app.ts#L434) | – | document.getElementById |
| [`scheduleRender`](../../../../../src-ts/runtime-executables/www/app.ts#L457) | force, telemetryFrame | Math.max, clearTimeout, console.warn, document.getElementById, performance.now, scheduleLiveTelemetryRender, setTimeout, window.__evcsApply |
| [`scheduleLiveTelemetryRender`](../../../../../src-ts/runtime-executables/www/app.ts#L504) | force | Math.max, clearTimeout, document.getElementById, performance.now, scheduleRender, setTimeout |
| [`refreshLiveMeasurementAge`](../../../../../src-ts/runtime-executables/www/app.ts#L534) | – | document.getElementById, scheduleLiveTelemetryRender |
| [`pauseLiveTelemetryRendering`](../../../../../src-ts/runtime-executables/www/app.ts#L538) | – | clearInterval, clearTimeout |
| [`resumeLiveTelemetryRendering`](../../../../../src-ts/runtime-executables/www/app.ts#L548) | – | scheduleLiveTelemetryRender, setInterval |
| [`formatPower`](../../../../../src-ts/runtime-executables/www/app.ts#L568) | v | Number, isNaN, n.toFixed, nxTryTsDashboardFormat |
| [`formatEnergyKwh`](../../../../../src-ts/runtime-executables/www/app.ts#L587) | v | Math.abs, Number, isFinite, isNaN, n.toFixed, nxTryTsDashboardFormat |
| [`formatCurrencyEur`](../../../../../src-ts/runtime-executables/www/app.ts#L599) | v | Number, isFinite, isNaN, n.toFixed |
| [`formatPowerSigned`](../../../../../src-ts/runtime-executables/www/app.ts#L611) | v | Math.abs, Number, abs.toFixed, isNaN, nxTryTsDashboardFormat |
| [`formatFlowPower`](../../../../../src-ts/runtime-executables/www/app.ts#L627) | v, decimals | Number, isNaN, nxTryTsDashboardFormat |
| [`formatNum`](../../../../../src-ts/runtime-executables/www/app.ts#L642) | v, suffix | Number, isNaN, n.toFixed |
| [`formatNum`](../../../../../src-ts/runtime-executables/www/app.ts#L658) | v, suffix | Number, isNaN |
| [`formatPricePerKwh`](../../../../../src-ts/runtime-executables/www/app.ts#L669) | v | window.NexoWattTariffDisplay.format |
| [`nwParsePriceCurve`](../../../../../src-ts/runtime-executables/www/app.ts#L687) | raw | window.NexoWattTariffDisplay.parseCurve |
| [`nwNiceStep`](../../../../../src-ts/runtime-executables/www/app.ts#L697) | range, targetTicks | Math.floor, Math.log10, Math.max, Math.pow, Number |
| [`nwClamp`](../../../../../src-ts/runtime-executables/www/app.ts#L715) | v, lo, hi | Math.max, Math.min, Number, Number.isFinite |
| [`nwQuantile`](../../../../../src-ts/runtime-executables/www/app.ts#L726) | arr, q | Array.isArray, Math.floor, Math.max, Math.min, Number |
| [`nwMedian`](../../../../../src-ts/runtime-executables/www/app.ts#L744) | arr | nwQuantile |
| [`nwResolveTariffThresholds`](../../../../../src-ts/runtime-executables/www/app.ts#L753) | pricesEur, cheapCandidate, expensiveCandidate | Array.isArray, Math.max, Math.min, Number, Number.isFinite, isValid, nwQuantile |
| [`isValid`](../../../../../src-ts/runtime-executables/www/app.ts#L773) | v | Number.isFinite |
| [`nwAggregateCurve`](../../../../../src-ts/runtime-executables/www/app.ts#L804) | curve, dayStartMs, dayEndMs, targetIntervalMs | Array.isArray, Math.max, Math.min, Number, Number.isFinite, out.push |
| [`nwFormatCt`](../../../../../src-ts/runtime-executables/www/app.ts#L854) | vEurKwh | Number, isNaN |
| [`nwTariffColorForPrice`](../../../../../src-ts/runtime-executables/www/app.ts#L864) | priceEurKwh, cheapThr, expensiveThr | Number, Number.isFinite |
| [`nwDrawTariffForecastChart`](../../../../../src-ts/runtime-executables/www/app.ts#L879) | canvas, curve, opts | Array.isArray, Date.now, Math.abs, Math.ceil, Math.floor, Math.max, Math.min, Math.round, Number, Number.isFinite, String, canvas.getContext, ctx.beginPath, ctx.clearRect (weitere in der Quelle) |
| [`xOf`](../../../../../src-ts/runtime-executables/www/app.ts#L959) | tMs | nwClamp |
| [`yOf`](../../../../../src-ts/runtime-executables/www/app.ts#L969) | pCt | nwClamp |
| [`initTariffForecastTooltip`](../../../../../src-ts/runtime-executables/www/app.ts#L1055) | – | btn.addEventListener, card.addEventListener, document.addEventListener, document.body.appendChild, document.createElement, document.getElementById, tip.addEventListener, tip.querySelector, tip.setAttribute, window.addEventListener |
| [`v`](../../../../../src-ts/runtime-executables/www/app.ts#L1104) | k | – |
| [`tsOf`](../../../../../src-ts/runtime-executables/www/app.ts#L1114) | k | Number |
| [`getTodayRange`](../../../../../src-ts/runtime-executables/www/app.ts#L1124) | – | Date.now, window.NexoWattTariffDisplay.dayRange |
| [`update`](../../../../../src-ts/runtime-executables/www/app.ts#L1133) | – | Array.isArray, Date.now, Math.max, Math.min, Number, Number.isFinite, _fmtTimeHHmm, curveToday.map, getTodayRange, nwDrawTariffForecastChart, nwFormatCt, nwParsePriceCurve, nwResolveTariffThresholds, ps.reduce (weitere in der Quelle) |
| [`place`](../../../../../src-ts/runtime-executables/www/app.ts#L1201) | – | Math.round, anchor.getBoundingClientRect, nwClamp, tip.classList.add, tip.classList.contains, tip.classList.remove, tip.getBoundingClientRect |
| [`show`](../../../../../src-ts/runtime-executables/www/app.ts#L1244) | anchor | clearInterval, place, requestAnimationFrame, setInterval, tip.classList.add, update |
| [`hide`](../../../../../src-ts/runtime-executables/www/app.ts#L1263) | – | clearInterval, clearTimeout, tip.classList.remove |
| [`toggle`](../../../../../src-ts/runtime-executables/www/app.ts#L1275) | anchor | hide, show |
| [`_fmtTempC`](../../../../../src-ts/runtime-executables/www/app.ts#L1370) | v | Number, isNaN |
| [`_fmtPct`](../../../../../src-ts/runtime-executables/www/app.ts#L1380) | v | Number, isNaN |
| [`_fmtKmh`](../../../../../src-ts/runtime-executables/www/app.ts#L1390) | v | Number, isNaN |
| [`_fmtNumLocal`](../../../../../src-ts/runtime-executables/www/app.ts#L1400) | v, digits | Number, isNaN, n.toFixed, n.toLocaleString, nwUiLocaleTag |
| [`_fmtTimeHHmm`](../../../../../src-ts/runtime-executables/www/app.ts#L1416) | ts | Number, String, d.getHours, d.getMinutes, isNaN |
| [`_pickWeatherIcon`](../../../../../src-ts/runtime-executables/www/app.ts#L1429) | code, text | Number, String, isNaN, t.includes |
| [`setWidth`](../../../../../src-ts/runtime-executables/www/app.ts#L1460) | id, pct | Math.max, Math.min, document.getElementById |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L1471) | id, text | document.getElementById |
| [`nwSetDisplay`](../../../../../src-ts/runtime-executables/www/app.ts#L1482) | id, visible, displayValue | document.getElementById |
| [`nwSetElementVisible`](../../../../../src-ts/runtime-executables/www/app.ts#L1493) | el, visible, displayValue | el.classList.toggle |
| [`nwAsBool`](../../../../../src-ts/runtime-executables/www/app.ts#L1504) | v, def | String |
| [`nwFeatureMappedRow`](../../../../../src-ts/runtime-executables/www/app.ts#L1519) | row | fields.some |
| [`nwConfiguredEvcsRows`](../../../../../src-ts/runtime-executables/www/app.ts#L1532) | inputCfg | Array.isArray, list.filter |
| [`nwEvcsFeatureFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1550) | inputCfg | Number, Number.isFinite, nwConfiguredEvcsRows |
| [`nwEvcsCountFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1570) | inputCfg | Math.max, Math.round, Number, Number.isFinite |
| [`nwOptionalFeatureFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1586) | inputCfg, key, fallback | – |
| [`nwSmartHomeFeatureFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1594) | inputCfg | nwOptionalFeatureFromConfig |
| [`nwStorageFarmAppCenterActiveFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1598) | inputCfg | – |
| [`nwStorageFarmHasRealRowsFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1612) | inputCfg | Array.isArray, rows.filter |
| [`nwStorageFarmFeatureFromConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L1631) | inputCfg, stateSnapshot | Number, Number.isFinite, nwAsBool, nwStorageFarmAppCenterActiveFromConfig, nwStorageFarmHasRealRowsFromConfig |
| [`nwTsFeatureVisibilityShadowEnabled`](../../../../../src-ts/runtime-executables/www/app.ts#L1677) | – | String, qs.get, window.localStorage.getItem |
| [`nwBuildTsFeatureVisibilityInput`](../../../../../src-ts/runtime-executables/www/app.ts#L1702) | inputCfg, stateSnapshot | Array.isArray, String, nwAsBool, nwConfiguredEvcsRows, nwSmartHomeFeatureFromConfig, nwStorageFarmFeatureFromConfig, rows.map, storageFarmStorages.map |
| [`nwRunTsFeatureVisibilityShadowCheck`](../../../../../src-ts/runtime-executables/www/app.ts#L1756) | inputCfg, stateSnapshot, legacyVisibility | console.debug, console.warn, import, keys.filter, mod.buildCustomerFeatureVisibility, nwBuildTsFeatureVisibilityInput, nwTsFeatureVisibilityShadowEnabled |
| [`nwApplyCustomerFeatureVisibility`](../../../../../src-ts/runtime-executables/www/app.ts#L1782) | inputCfg, stateSnapshot | document.getElementById, evSide.closest, evcsCard.classList.toggle, menuEvcsLink.classList.toggle, menuStorageFarmLink.classList.toggle, nwEvcsCountFromConfig, nwEvcsFeatureFromConfig, nwRunTsFeatureVisibilityShadowCheck, nwSetElementVisible, nwSmartHomeFeatureFromConfig, nwStorageFarmFeatureFromConfig, tabEvcs.classList.toggle, tabStorageFarm.classList.toggle, tile.querySelector |
| [`nwFormatDashboardTimestamp`](../../../../../src-ts/runtime-executables/www/app.ts#L1840) | ts | Number, Number.isFinite, String, d.getDate, d.getFullYear, d.getHours, d.getMinutes, d.getMonth, d.getSeconds |
| [`nwLatestStateTimestamp`](../../../../../src-ts/runtime-executables/www/app.ts#L1858) | keys | Date.now, Math.max, Number, getFlowFreshMaxAgeMs, window.NexoWattLiveDisplay.read |
| [`nwRenderDashboardStatus`](../../../../../src-ts/runtime-executables/www/app.ts#L1870) | connection, health, chargeModel, safetyStop, fallback, read, now | Date.now, String, document.getElementById, format, headline.deviceNames.join, headline.storageWarnings.map, label.closest, lines.join, message.replace, names.slice, panel.classList.contains, panel.classList.toggle, read, translate (weitere in der Quelle) |
| [`translate`](../../../../../src-ts/runtime-executables/www/app.ts#L1876) | text | window.NexoWattI18n?.translateText |
| [`format`](../../../../../src-ts/runtime-executables/www/app.ts#L1896) | item | Number, Number.isInteger, item.differenceW.toFixed, message.replace, rounded.toLocaleString |
| [`format`](../../../../../src-ts/runtime-executables/www/app.ts#L1909) | shown | line.replace |
| [`nwRefreshDashboardStatus`](../../../../../src-ts/runtime-executables/www/app.ts#L1941) | – | Date.now, document.getElementById, getFlowFreshMaxAgeMs, nwEvcsFeatureFromConfig, nwRenderDashboardStatus, read, window.NexoWattLiveDisplay?.status, window.NexoWattLpStatusPresenter?.read |
| [`read`](../../../../../src-ts/runtime-executables/www/app.ts#L1947) | key | – |
| [`nwDashboardAlarmChanged`](../../../../../src-ts/runtime-executables/www/app.ts#L1956) | patch, previous | Date.now, window.NexoWattLiveDisplay?.farmWarningChanged, window.NexoWattLiveDisplay?.reportChanged |
| [`nwSetLiveOnline`](../../../../../src-ts/runtime-executables/www/app.ts#L1983) | isOnline | document.getElementById, dot.classList.toggle, nwRenderDashboardStatus, setText, updateEmsControlUi |
| [`getEvcsPowerW`](../../../../../src-ts/runtime-executables/www/app.ts#L2003) | readValue | d, isMappedDatapoint, window.NexoWattPowerMeasurements?.resolveEvcsPower |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L2005) | key | getFreshFlowNumber |
| [`updateDashboardShellUi`](../../../../../src-ts/runtime-executables/www/app.ts#L2012) | data | Date.now, Math.abs, Math.max, Math.round, Number, Number.isFinite, String, d, formatFlowPower, getEvcsPowerW, getFlowFreshMaxAgeMs, getFreshFlowNumber, getLiveMeasurementView, nwApplyCustomerFeatureVisibility (weitere in der Quelle) |
| [`_svgEl`](../../../../../src-ts/runtime-executables/www/app.ts#L2071) | tag, attrs | Object.entries, String, document.createElementNS, el.setAttribute |
| [`initEnergyWebExtras`](../../../../../src-ts/runtime-executables/www/app.ts#L2087) | flowSlots | Array.isArray, Math.max, Math.min, Number.isFinite, Object.assign, String, bhkwAll.filter, consumersAll.filter, document.getElementById, genAll.filter, nwEvcsFeatureFromConfig, parts.every, placeConsumersRightArc, placeProducersLeftArc (weitere in der Quelle) |
| [`placeItem`](../../../../../src-ts/runtime-executables/www/app.ts#L2188) | item, x, y, kind, idx, rNode | Math.max, Number, Number.isInteger, String, _svgEl, flowExtras.consumers.push, flowExtras.producers.push, g.addEventListener, g.appendChild, g.classList.add, g.setAttribute, gLines.appendChild, gNodes.appendChild, icoText.appendChild (weitere in der Quelle) |
| [`_readTranslate`](../../../../../src-ts/runtime-executables/www/app.ts#L2312) | id, fallback | Number, Number.isFinite, document.getElementById, el.getAttribute, tr.match |
| [`placeSpecialProducer`](../../../../../src-ts/runtime-executables/www/app.ts#L2339) | item, x, y, role, rNode | Array.isArray, Math.max, String, _svgEl, flowExtras.special.push, formatFlowPower, g.appendChild, g.setAttribute, gLines.appendChild, gNodes.appendChild, icoText.appendChild, rawLabel.slice |
| [`placeSpecialLowerLeftArc`](../../../../../src-ts/runtime-executables/www/app.ts#L2414) | items | Array.isArray, Math.cos, Math.max, Math.min, Math.sin, Number.isFinite, items.filter, placeSpecialProducer |
| [`clampFlowPoint`](../../../../../src-ts/runtime-executables/www/app.ts#L2504) | pt | Math.max, Math.min |
| [`sampleAngles`](../../../../../src-ts/runtime-executables/www/app.ts#L2514) | startDeg, endDeg, count | Array.from, Math.round |
| [`buildConsumerAngles`](../../../../../src-ts/runtime-executables/www/app.ts#L2533) | count | Math.ceil, sampleAngles, upper.concat |
| [`nudgeAway`](../../../../../src-ts/runtime-executables/www/app.ts#L2564) | pt, blocker, minDist | Math.hypot, Number.isFinite |
| [`resolveExtraNodePoint`](../../../../../src-ts/runtime-executables/www/app.ts#L2592) | kind, x, y, rNode, placed | Array.isArray, clampFlowPoint, fixedBlockers.concat, fixedBlockers.push, nudgeAway |
| [`placeConsumersRightArc`](../../../../../src-ts/runtime-executables/www/app.ts#L2634) | items | Math.cos, Math.min, Math.sin, buildConsumerAngles, placeItem, placed.push, resolveExtraNodePoint |
| [`placeProducersLeftArc`](../../../../../src-ts/runtime-executables/www/app.ts#L2665) | items | Math.cos, Math.sin, placeItem |
| [`isHeatingRodFlowItem`](../../../../../src-ts/runtime-executables/www/app.ts#L2736) | it | String |
| [`resolveHeatingRodFlowPower`](../../../../../src-ts/runtime-executables/www/app.ts#L2749) | it, d, fallbackRaw | Math.abs, Math.max, Math.round, Number, Number.isFinite, readN |
| [`readN`](../../../../../src-ts/runtime-executables/www/app.ts#L2757) | key | Number, Number.isFinite, d |
| [`updateEnergyWebExtras`](../../../../../src-ts/runtime-executables/www/app.ts#L2786) | d | Array.isArray, Math.abs, Number, Number.isFinite, coerceNumber, d, formatFlowPower, isHeatingRodFlowItem, resolveHeatingRodFlowPower, setNodeActive, setRev, setText, show, sumSpecialPower |
| [`show`](../../../../../src-ts/runtime-executables/www/app.ts#L2797) | id, abs | Math.max, Math.min, Number, String, document.getElementById |
| [`setRev`](../../../../../src-ts/runtime-executables/www/app.ts#L2817) | id, rev | document.getElementById, el.classList.toggle |
| [`setNodeActive`](../../../../../src-ts/runtime-executables/www/app.ts#L2828) | nodeId, active | document.getElementById |
| [`sumSpecialPower`](../../../../../src-ts/runtime-executables/www/app.ts#L2865) | role, devices | Array.isArray, Number, String, coerceNumber, d |
| [`setRingSegment`](../../../../../src-ts/runtime-executables/www/app.ts#L2937) | cls, pct | Math.max, Math.min, document.querySelector, el.setAttribute |
| [`computeDerived`](../../../../../src-ts/runtime-executables/www/app.ts#L2953) | – | Math.max, Math.min, getLiveMeasurementView |
| [`coerceNumber`](../../../../../src-ts/runtime-executables/www/app.ts#L2970) | v | Number.isFinite, String, parseFloat, s.replace |
| [`clamp01`](../../../../../src-ts/runtime-executables/www/app.ts#L2986) | v, lo, hi | Math.max, Math.min, Number.isFinite |
| [`isMappedDatapoint`](../../../../../src-ts/runtime-executables/www/app.ts#L2996) | key | Object.prototype.hasOwnProperty.call, String |
| [`getGridImportExport`](../../../../../src-ts/runtime-executables/www/app.ts#L3016) | read | Math.max, coerceNumber, getter, isMappedDatapoint |
| [`getStateAgeMs`](../../../../../src-ts/runtime-executables/www/app.ts#L3052) | key | Date.now, Math.max, Number, Number.isFinite |
| [`getFlowFreshMaxAgeMs`](../../../../../src-ts/runtime-executables/www/app.ts#L3069) | – | Math.max, Math.round, coerceNumber |
| [`getFreshFlowNumber`](../../../../../src-ts/runtime-executables/www/app.ts#L3085) | key, opts | Date.now, getFlowFreshMaxAgeMs, isMappedDatapoint, window.NexoWattLiveDisplay?.read |
| [`getStableFlowNumber`](../../../../../src-ts/runtime-executables/www/app.ts#L3095) | key, opts | getFreshFlowNumber |
| [`getConfiguredDatapointId`](../../../../../src-ts/runtime-executables/www/app.ts#L3106) | key | String |
| [`getBalanceDerivedBatteryFlow`](../../../../../src-ts/runtime-executables/www/app.ts#L3121) | opts | Math.abs, Math.max, Math.round, Number, Number.isFinite, Object.hasOwn, coerceNumber, getFlowFreshMaxAgeMs, getGridImportExport, getStateAgeMs, isMappedDatapoint, nwStorageFarmFeatureFromConfig, read |
| [`read`](../../../../../src-ts/runtime-executables/www/app.ts#L3131) | k | getFreshFlowNumber |
| [`preferBalanceDerivedBatteryFlow`](../../../../../src-ts/runtime-executables/www/app.ts#L3206) | current, opts | Math.max, Number, Number.isFinite, Object.assign, String, getBalanceDerivedBatteryFlow |
| [`getNormalizedBatteryFlow`](../../../../../src-ts/runtime-executables/www/app.ts#L3230) | – | Math.abs, Math.max, Number, Number.isFinite, fromSigned, getBalanceDerivedBatteryFlow, getConfiguredDatapointId, getStableFlowNumber, nwStorageFarmFeatureFromConfig |
| [`fromSigned`](../../../../../src-ts/runtime-executables/www/app.ts#L3254) | raw, src | Math.abs, Number, Number.isFinite |
| [`getCanonicalPvPowerW`](../../../../../src-ts/runtime-executables/www/app.ts#L3340) | readValue | Math.abs, Math.max, Number, coerceNumber, d, nwStorageFarmFeatureFromConfig |
| [`getLiveMeasurementView`](../../../../../src-ts/runtime-executables/www/app.ts#L3368) | – | Date.now, Math.max, Object.hasOwn, String, fresh, getBalanceDerivedBatteryFlow, getCanonicalPvPowerW, getFlowFreshMaxAgeMs, getGridImportExport, getNormalizedBatteryFlow, getStateAgeMs, isMappedDatapoint, missing.includes, nwStorageFarmFeatureFromConfig (weitere in der Quelle) |
| [`fresh`](../../../../../src-ts/runtime-executables/www/app.ts#L3369) | key | getFreshFlowNumber |
| [`render`](../../../../../src-ts/runtime-executables/www/app.ts#L3449) | – | Math.max, Math.round, Number, String, _fmtKmh, _fmtNumLocal, _fmtPct, _fmtTempC, _fmtTimeHHmm, _pickWeatherIcon, autarkyN.toFixed, clamp01, co2FromPvT.toFixed, coerceNumber (weitere in der Quelle) |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L3457) | k | – |
| [`pct`](../../../../../src-ts/runtime-executables/www/app.ts#L3477) | v | Math.abs |
| [`rememberChargingControlIdentity`](../../../../../src-ts/runtime-executables/www/app.ts#L3695) | config | JSON.parse, JSON.stringify |
| [`chargingControlFetch`](../../../../../src-ts/runtime-executables/www/app.ts#L3700) | url, options | JSON.parse, JSON.stringify, String, document.createElement, document.getElementById, document.querySelector, fetch, key.match, notice.appendChild, notice.setAttribute, reload.addEventListener, response.clone |
| [`bootstrap`](../../../../../src-ts/runtime-executables/www/app.ts#L3733) | – | Array.isArray, Object.keys, String, applyFlowCoreLabels, bindToggleButtonGroups, cfgRes.json, console.warn, document.documentElement.setAttribute, document.getElementById, fetch, initBhkwModal, initEnergyWebExtras, initGeneratorModal, initRelayModal (weitere in der Quelle) |
| [`applyConfigSnapshot`](../../../../../src-ts/runtime-executables/www/app.ts#L3822) | nextCfg | Math.max, Math.round, Number, Number.isFinite, applyFlowCoreLabels, console.warn, document.getElementById, initEnergyWebExtras, menuEvcsLink.classList.toggle, menuSmartHomeLink.classList.toggle, menuStorageFarmLink.classList.toggle, nwApplyCustomerFeatureVisibility, nwEvcsFeatureFromConfig, nwSmartHomeFeatureFromConfig (weitere in der Quelle) |
| [`refreshConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L3900) | – | applyConfigSnapshot, console.warn, fetch, refreshConfig, scheduleRender |
| [`startEvents`](../../../../../src-ts/runtime-executables/www/app.ts#L3965) | – | console.warn, document.getElementById, nwSetLiveOnline, scheduleLiveTelemetryRender, setTimeout, window.NW_RUNTIME?.url |
| [`reconnect`](../../../../../src-ts/runtime-executables/www/app.ts#L3971) | – | dot?.classList.remove, es.close, nwSetLiveOnline, scheduleLiveTelemetryRender, setTimeout |
| [`initMenu`](../../../../../src-ts/runtime-executables/www/app.ts#L4047) | – | btn.addEventListener, document.addEventListener, document.getElementById, menu.addEventListener, settingsBtn.addEventListener |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L4068) | – | menu.classList.toggle |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L4075) | – | menu.classList.add |
| [`initSettingsPanel`](../../../../../src-ts/runtime-executables/www/app.ts#L4114) | – | JSON.parse, String, applySoc, document.getElementById, dynToggle.addEventListener, elRef.addEventListener, elSoc.addEventListener, energyWalletToggle.addEventListener, localStorage.getItem, netFeeModelSel.addEventListener, netFeeTabs.querySelectorAll, netFeeToggle.addEventListener, normalizePriorityValue, notifyTestBtn.addEventListener (weitere in der Quelle) |
| [`updatePriorityLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L4144) | – | Number |
| [`updateTariffModeLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L4155) | – | Number |
| [`updateDynVisibility`](../../../../../src-ts/runtime-executables/www/app.ts#L4172) | – | syncToggleButtonsForInputId |
| [`updateEnergyWalletSettingsVisibility`](../../../../../src-ts/runtime-executables/www/app.ts#L4180) | – | syncToggleButtonsForInputId |
| [`normalizePriorityValue`](../../../../../src-ts/runtime-executables/www/app.ts#L4201) | – | Number, Number.isFinite, String |
| [`snapPriority`](../../../../../src-ts/runtime-executables/www/app.ts#L4228) | – | Number, Number.isFinite, String, updatePriorityLabel |
| [`snapTariffMode`](../../../../../src-ts/runtime-executables/www/app.ts#L4250) | – | Number, Number.isFinite, String, updateTariffModeLabel |
| [`setDynSubTab`](../../../../../src-ts/runtime-executables/www/app.ts#L4285) | tab | netFeeTabs.querySelectorAll |
| [`updateNetFeeUi`](../../../../../src-ts/runtime-executables/www/app.ts#L4304) | opts | String, setDynSubTab, syncToggleButtonsForInputId |
| [`updatePvSeasonUi`](../../../../../src-ts/runtime-executables/www/app.ts#L4359) | – | syncToggleButtonsForInputId |
| [`_nwBool`](../../../../../src-ts/runtime-executables/www/app.ts#L4415) | v | String |
| [`updateWeatherVisibility`](../../../../../src-ts/runtime-executables/www/app.ts#L4426) | – | _nwBool, syncToggleButtonsForInputId |
| [`updateWeatherModeUi`](../../../../../src-ts/runtime-executables/www/app.ts#L4451) | – | String, weatherBtns.querySelectorAll |
| [`applySoc`](../../../../../src-ts/runtime-executables/www/app.ts#L4629) | – | document.getElementById |
| [`applyInitialTabFromUrl`](../../../../../src-ts/runtime-executables/www/app.ts#L4660) | – | String, params.get, tryActivate, window.NW_RUNTIME?.url, window.location.replace |
| [`tryActivate`](../../../../../src-ts/runtime-executables/www/app.ts#L4685) | – | btn.classList.contains, btn.click, document.querySelector, setTimeout |
| [`_nwCssEscapeIdent`](../../../../../src-ts/runtime-executables/www/app.ts#L4705) | s | CSS.escape, String |
| [`syncToggleGroup`](../../../../../src-ts/runtime-executables/www/app.ts#L4718) | groupEl, checked | Array.from, btns.forEach, groupEl.querySelectorAll |
| [`syncToggleButtonsForInputId`](../../../../../src-ts/runtime-executables/www/app.ts#L4733) | inputId | _nwCssEscapeIdent, document.getElementById, document.querySelectorAll |
| [`syncAllToggleButtons`](../../../../../src-ts/runtime-executables/www/app.ts#L4746) | – | document.querySelectorAll |
| [`bindToggleButtonGroups`](../../../../../src-ts/runtime-executables/www/app.ts#L4765) | – | document.addEventListener, syncAllToggleButtons |
| [`hideAllPanels`](../../../../../src-ts/runtime-executables/www/app.ts#L4841) | – | document.body.classList.remove, document.querySelector, document.querySelectorAll |
| [`showDashboardTab`](../../../../../src-ts/runtime-executables/www/app.ts#L4853) | tab | String, document.body.classList.toggle, document.querySelector, document.querySelectorAll, window.NW_RUNTIME?.url |
| [`loadConfig`](../../../../../src-ts/runtime-executables/www/app.ts#L4885) | – | console.warn, fetch, r.json |
| [`bindInputValue`](../../../../../src-ts/runtime-executables/www/app.ts#L4899) | el, stateKey | String, el.addEventListener, sk.slice, sk.startsWith, v.trim |
| [`updatePvSurplusSettingsUi`](../../../../../src-ts/runtime-executables/www/app.ts#L4978) | – | String, block.classList.toggle, document.getElementById, row.classList.toggle |
| [`setupPvSurplusSettingsUi`](../../../../../src-ts/runtime-executables/www/app.ts#L4995) | – | document.getElementById, enabled.addEventListener, select.addEventListener, updatePvSurplusSettingsUi |
| [`initSettingsPageTabs`](../../../../../src-ts/runtime-executables/www/app.ts#L5012) | – | Array.from, activatePage, buttons.forEach, document.querySelector, window.addEventListener, wrap.querySelectorAll |
| [`normalizePage`](../../../../../src-ts/runtime-executables/www/app.ts#L5023) | value | String, allowed.includes, buttons.map |
| [`activatePage`](../../../../../src-ts/runtime-executables/www/app.ts#L5042) | value | buttons.forEach, normalizePage, renderSettingsLogPanel, sessionStorage.setItem, wrap.querySelectorAll |
| [`_nwSettingsStateValue`](../../../../../src-ts/runtime-executables/www/app.ts#L5076) | key | – |
| [`_nwSettingsText`](../../../../../src-ts/runtime-executables/www/app.ts#L5086) | value, fallback | String |
| [`_nwSettingsBool`](../../../../../src-ts/runtime-executables/www/app.ts#L5097) | value | String |
| [`_nwSettingsCount`](../../../../../src-ts/runtime-executables/www/app.ts#L5111) | value | Math.round, Number, Number.isFinite, String |
| [`_nwSettingsTs`](../../../../../src-ts/runtime-executables/www/app.ts#L5121) | value | Number, Number.isFinite, nwUiLocaleTag |
| [`_nwSettingsPower`](../../../../../src-ts/runtime-executables/www/app.ts#L5132) | value | Number, Number.isFinite, formatPower |
| [`_nwSettingsDays`](../../../../../src-ts/runtime-executables/www/app.ts#L5142) | value | Math.round, Number, Number.isFinite |
| [`_nwSettingsJson`](../../../../../src-ts/runtime-executables/www/app.ts#L5152) | value | JSON.parse, JSON.stringify, _nwSettingsText |
| [`renderSettingsLogPanel`](../../../../../src-ts/runtime-executables/www/app.ts#L5163) | – | String, _nwSettingsBool, _nwSettingsCount, _nwSettingsDays, _nwSettingsJson, _nwSettingsPower, _nwSettingsStateValue, _nwSettingsText, _nwSettingsTs, document.getElementById, document.querySelector, set |
| [`set`](../../../../../src-ts/runtime-executables/www/app.ts#L5190) | id, value | document.getElementById |
| [`setupSettingsReportButtons`](../../../../../src-ts/runtime-executables/www/app.ts#L5274) | – | btn.addEventListener, document.getElementById |
| [`setupSettings`](../../../../../src-ts/runtime-executables/www/app.ts#L5293) | – | document.querySelectorAll, initSettingsPageTabs, renderSettingsLogPanel, setupPvSurplusSettingsUi, setupRfidBillingUi, setupRfidLearningUi, setupRfidWhitelistUi, setupSettingsReportButtons |
| [`parseJsonSafe`](../../../../../src-ts/runtime-executables/www/app.ts#L5316) | raw, fallback | JSON.parse, JSON.stringify |
| [`storageFarmGetStatusList`](../../../../../src-ts/runtime-executables/www/app.ts#L5329) | – | Array.isArray, parseJsonSafe |
| [`storageFarmUpdateModeLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L5341) | – | String, document.getElementById |
| [`storageFarmUpdateSummary`](../../../../../src-ts/runtime-executables/www/app.ts#L5354) | – | Number, document.getElementById, formatPower |
| [`storageFarmRenderStatusRows`](../../../../../src-ts/runtime-executables/www/app.ts#L5373) | list | Array.isArray, document.getElementById, list.forEach |
| [`mkCell`](../../../../../src-ts/runtime-executables/www/app.ts#L5398) | txt, label | String, d.setAttribute, document.createElement |
| [`storageFarmApply`](../../../../../src-ts/runtime-executables/www/app.ts#L5461) | – | storageFarmGetStatusList, storageFarmRenderStatusRows, storageFarmUpdateModeLabel, storageFarmUpdateSummary |
| [`initStorageFarmPanel`](../../../../../src-ts/runtime-executables/www/app.ts#L5475) | – | btnReload.addEventListener, document.getElementById, storageFarmApply |
| [`loadRfidCustomerState`](../../../../../src-ts/runtime-executables/www/app.ts#L5491) | – | Array.isArray, Date.now, JSON.stringify, Number, Object.assign, String, fetch, response.json |
| [`setupRfidWhitelistUi`](../../../../../src-ts/runtime-executables/www/app.ts#L5516) | – | btnAdd.addEventListener, btnReload.addEventListener, btnSave.addEventListener, document.getElementById, readWhitelistFromState, render |
| [`normRfid`](../../../../../src-ts/runtime-executables/www/app.ts#L5529) | v | String |
| [`safeText`](../../../../../src-ts/runtime-executables/www/app.ts#L5536) | v | String |
| [`readWhitelistFromState`](../../../../../src-ts/runtime-executables/www/app.ts#L5543) | – | Array.isArray, JSON.parse, String, arr.map |
| [`setMsg`](../../../../../src-ts/runtime-executables/www/app.ts#L5569) | t | – |
| [`render`](../../../../../src-ts/runtime-executables/www/app.ts#L5576) | – | setMsg |
| [`save`](../../../../../src-ts/runtime-executables/www/app.ts#L5626) | – | JSON.stringify, chargingControlFetch, cleaned.push, normRfid, render, safeText, seen.add, seen.has, setMsg |
| [`reload`](../../../../../src-ts/runtime-executables/www/app.ts#L5659) | – | loadRfidCustomerState, readWhitelistFromState, render, setMsg |
| [`setupRfidLearningUi`](../../../../../src-ts/runtime-executables/www/app.ts#L5732) | – | applyUi, btnAdd.addEventListener, btnLearn.addEventListener, document.getElementById, loadRfidCustomerState |
| [`setMsg`](../../../../../src-ts/runtime-executables/www/app.ts#L5746) | t | – |
| [`setLearningActive`](../../../../../src-ts/runtime-executables/www/app.ts#L5753) | active | JSON.stringify, chargingControlFetch |
| [`readStateVal`](../../../../../src-ts/runtime-executables/www/app.ts#L5770) | key | – |
| [`stopLearningPoll`](../../../../../src-ts/runtime-executables/www/app.ts#L5776) | – | clearTimeout |
| [`pollLearningState`](../../../../../src-ts/runtime-executables/www/app.ts#L5780) | – | Date.now, applyUi, loadRfidCustomerState, readStateVal, setTimeout, stopLearningPoll |
| [`startLearningPoll`](../../../../../src-ts/runtime-executables/www/app.ts#L5789) | – | Date.now, pollLearningState |
| [`applyUi`](../../../../../src-ts/runtime-executables/www/app.ts#L5799) | – | Number, String, nwUiLocaleTag, readStateVal, setMsg |
| [`setupRfidBillingUi`](../../../../../src-ts/runtime-executables/www/app.ts#L5872) | – | String, applyMode, btnOpen.addEventListener, document.getElementById, modeWrap.querySelectorAll, now.getFullYear, now.getMonth, pad2, renderOptions |
| [`pad2`](../../../../../src-ts/runtime-executables/www/app.ts#L5889) | n | Number, String |
| [`setMsg`](../../../../../src-ts/runtime-executables/www/app.ts#L5896) | t | – |
| [`getWhitelist`](../../../../../src-ts/runtime-executables/www/app.ts#L5903) | – | Array.isArray, JSON.parse, window.__nwRfidWhitelist.get |
| [`renderOptions`](../../../../../src-ts/runtime-executables/www/app.ts#L5929) | – | Array.isArray, String, document.createElement, getWhitelist, sel.appendChild |
| [`applyMode`](../../../../../src-ts/runtime-executables/www/app.ts#L5979) | m | modeWrap.querySelectorAll, monthRow.classList.toggle, setMsg, yearRow.classList.toggle |
| [`setupInstaller`](../../../../../src-ts/runtime-executables/www/app.ts#L6066) | – | btn.addEventListener, cancel.addEventListener, document.getElementById, form.addEventListener, refreshLock |
| [`refreshLock`](../../../../../src-ts/runtime-executables/www/app.ts#L6079) | – | fetch, formBox.classList.toggle, formBox.querySelectorAll, loginBox.classList.toggle, r.json |
| [`doLogin`](../../../../../src-ts/runtime-executables/www/app.ts#L6099) | – | JSON.stringify, String, alert, fetch, refreshLock |
| [`initInstallerPanel`](../../../../../src-ts/runtime-executables/www/app.ts#L6143) | – | document.getElementById, document.querySelectorAll, window.NW_RUNTIME?.url |
| [`initTabs`](../../../../../src-ts/runtime-executables/www/app.ts#L6159) | – | buttons.forEach, document.querySelectorAll |
| [`renderSmartHome`](../../../../../src-ts/runtime-executables/www/app.ts#L6178) | – | Number, document.getElementById, get, onTxt |
| [`onTxt`](../../../../../src-ts/runtime-executables/www/app.ts#L6185) | v | – |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6192) | k | – |
| [`get`](../../../../../src-ts/runtime-executables/www/app.ts#L6199) | path | d |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6231) | k | – |
| [`pctDeg`](../../../../../src-ts/runtime-executables/www/app.ts#L6256) | val, maxDeg | Math.max, Math.min |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6275) | id, t | document.getElementById |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6315) | k | – |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6338) | id, t | document.getElementById |
| [`pct`](../../../../../src-ts/runtime-executables/www/app.ts#L6376) | v | Math.max, Math.min |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6407) | k | – |
| [`pctDeg`](../../../../../src-ts/runtime-executables/www/app.ts#L6432) | val, maxDeg | Math.max, Math.min |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6451) | id, t | document.getElementById |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6491) | k | – |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6514) | id, t | document.getElementById |
| [`pct`](../../../../../src-ts/runtime-executables/www/app.ts#L6552) | v | Math.max, Math.min |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L6575) | k | – |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6584) | id, txt | document.getElementById |
| [`setSideValue`](../../../../../src-ts/runtime-executables/www/app.ts#L6599) | id, val | document.getElementById |
| [`updateEmsControlUi`](../../../../../src-ts/runtime-executables/www/app.ts#L6609) | – | Date.now, Number, Number.isFinite, String, card.classList.toggle, document.getElementById, flowStatusElement.classList.toggle, flowStatusWrap.classList.toggle, formatPower, formatPricePerKwh, modal.classList.contains, modeWrap.querySelectorAll, prioWrap.querySelectorAll, setText (weitere in der Quelle) |
| [`v`](../../../../../src-ts/runtime-executables/www/app.ts#L6624) | k | – |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L6653) | id, txt | document.getElementById |
| [`initEmsControlModal`](../../../../../src-ts/runtime-executables/www/app.ts#L6827) | – | closeBtn.addEventListener, document.getElementById, energyDetailsBtn.addEventListener, modal.addEventListener, modeWrap.querySelectorAll, openBtn.addEventListener, openSettingsBtn.addEventListener, prioWrap.querySelectorAll, tariffToggle.addEventListener |
| [`setSetting`](../../../../../src-ts/runtime-executables/www/app.ts#L6848) | key, value | JSON.stringify, chargingControlFetch |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L6871) | e | e.preventDefault, modal.classList.remove, updateEmsControlUi |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L6882) | – | modal.classList.add |
| [`initThresholdModal`](../../../../../src-ts/runtime-executables/www/app.ts#L6942) | – | card.addEventListener, closeBtn.addEventListener, document.addEventListener, document.getElementById, modal.addEventListener |
| [`setHint`](../../../../../src-ts/runtime-executables/www/app.ts#L6959) | msg, isError | String |
| [`apiSet`](../../../../../src-ts/runtime-executables/www/app.ts#L6970) | key, value | JSON.stringify, chargingControlFetch, resp.json, setHint |
| [`renderModal`](../../../../../src-ts/runtime-executables/www/app.ts#L7002) | – | Array.isArray, configured.forEach, document.createElement, listEl.appendChild, setHint |
| [`v`](../../../../../src-ts/runtime-executables/www/app.ts#L7013) | k | – |
| [`mkRow`](../../../../../src-ts/runtime-executables/www/app.ts#L7041) | r | Math.max, Math.min, Math.round, Number, Number.isFinite, String, body.appendChild, box.appendChild, btnWrap.appendChild, ctl.appendChild, document.createElement, head.appendChild, inp.addEventListener, mkBtn (weitere in der Quelle) |
| [`prettyStatus`](../../../../../src-ts/runtime-executables/www/app.ts#L7076) | raw | String |
| [`mkKpi`](../../../../../src-ts/runtime-executables/www/app.ts#L7121) | label, valueText | box.appendChild, document.createElement |
| [`setActive`](../../../../../src-ts/runtime-executables/www/app.ts#L7178) | uiVal | Array.from, btnWrap.querySelectorAll |
| [`mkBtn`](../../../../../src-ts/runtime-executables/www/app.ts#L7197) | label, uiVal, sendMode | String, b.addEventListener, b.classList.add, document.createElement |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L7340) | e | e.preventDefault, modal.classList.remove, renderModal |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L7351) | – | modal.classList.add |
| [`initRelayModal`](../../../../../src-ts/runtime-executables/www/app.ts#L7376) | – | card.addEventListener, closeBtn.addEventListener, document.addEventListener, document.getElementById, modal.addEventListener |
| [`setHint`](../../../../../src-ts/runtime-executables/www/app.ts#L7395) | msg, isError | String |
| [`apiSet`](../../../../../src-ts/runtime-executables/www/app.ts#L7406) | idx, prop, value | JSON.stringify, chargingControlFetch, resp.json, setHint |
| [`fetchSnapshot`](../../../../../src-ts/runtime-executables/www/app.ts#L7438) | – | fetch, r.json |
| [`renderModal`](../../../../../src-ts/runtime-executables/www/app.ts#L7461) | – | Array.isArray, document.createElement, fetchSnapshot, listEl.appendChild, relays.filter, setHint, shown.forEach |
| [`mkRow`](../../../../../src-ts/runtime-executables/www/app.ts#L7500) | r | Number, Number.isFinite, String, body.appendChild, box.appendChild, btnWrap.appendChild, ctl.appendChild, document.createElement, head.appendChild, inp.addEventListener, mkBtn, mkKpi, row.appendChild |
| [`mkKpi`](../../../../../src-ts/runtime-executables/www/app.ts#L7544) | label, valueText | box.appendChild, document.createElement |
| [`mkBtn`](../../../../../src-ts/runtime-executables/www/app.ts#L7589) | label, val | b.addEventListener, document.createElement |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L7668) | e | clearInterval, e.preventDefault, modal.classList.remove, renderModal, setInterval |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L7691) | – | clearInterval, modal.classList.add |
| [`initBhkwModal`](../../../../../src-ts/runtime-executables/www/app.ts#L7718) | – | card.addEventListener, closeBtn.addEventListener, document.addEventListener, document.getElementById, modal.addEventListener |
| [`setHint`](../../../../../src-ts/runtime-executables/www/app.ts#L7737) | msg, isError | String |
| [`apiSet`](../../../../../src-ts/runtime-executables/www/app.ts#L7748) | idx, prop, value | JSON.stringify, chargingControlFetch, resp.json, setHint |
| [`fetchSnapshot`](../../../../../src-ts/runtime-executables/www/app.ts#L7780) | – | fetch, r.json |
| [`renderModal`](../../../../../src-ts/runtime-executables/www/app.ts#L7803) | – | Array.isArray, devices.filter, document.createElement, fetchSnapshot, listEl.appendChild, setHint, shown.forEach |
| [`mkKpi`](../../../../../src-ts/runtime-executables/www/app.ts#L7844) | label, valueText | box.appendChild, document.createElement |
| [`mkRow`](../../../../../src-ts/runtime-executables/www/app.ts#L7870) | d | Math.round, Number, Number.isNaN, String, addBtn, body.appendChild, cmdRow.appendChild, ctl.appendChild, document.createElement, head.appendChild, mkKpi, modeBox.appendChild, row.appendChild, startBtn.addEventListener (weitere in der Quelle) |
| [`addBtn`](../../../../../src-ts/runtime-executables/www/app.ts#L7941) | val, label | b.addEventListener, b.classList.toggle, document.createElement, grp.appendChild |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L8017) | e | clearInterval, e.preventDefault, modal.classList.remove, renderModal, setInterval |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L8039) | – | clearInterval, modal.classList.add |
| [`initGeneratorModal`](../../../../../src-ts/runtime-executables/www/app.ts#L8062) | – | card.addEventListener, closeBtn.addEventListener, document.addEventListener, document.getElementById, modal.addEventListener |
| [`setHint`](../../../../../src-ts/runtime-executables/www/app.ts#L8081) | msg, isError | String |
| [`apiSet`](../../../../../src-ts/runtime-executables/www/app.ts#L8092) | idx, prop, value | JSON.stringify, chargingControlFetch, resp.json, setHint |
| [`fetchSnapshot`](../../../../../src-ts/runtime-executables/www/app.ts#L8124) | – | fetch, r.json |
| [`renderModal`](../../../../../src-ts/runtime-executables/www/app.ts#L8147) | – | Array.isArray, devices.filter, document.createElement, fetchSnapshot, listEl.appendChild, setHint, shown.forEach |
| [`mkKpi`](../../../../../src-ts/runtime-executables/www/app.ts#L8188) | label, valueText | box.appendChild, document.createElement |
| [`mkRow`](../../../../../src-ts/runtime-executables/www/app.ts#L8214) | d | Math.round, Number, Number.isNaN, String, addBtn, body.appendChild, cmdRow.appendChild, ctl.appendChild, document.createElement, head.appendChild, mkKpi, modeBox.appendChild, row.appendChild, startBtn.addEventListener (weitere in der Quelle) |
| [`addBtn`](../../../../../src-ts/runtime-executables/www/app.ts#L8285) | val, label | b.addEventListener, b.classList.toggle, document.createElement, grp.appendChild |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L8361) | e | clearInterval, e.preventDefault, modal.classList.remove, renderModal, setInterval |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L8383) | – | clearInterval, modal.classList.add |
| [`updateRelayUi`](../../../../../src-ts/runtime-executables/www/app.ts#L8406) | – | Array.isArray, String, card.classList.add, card.classList.remove, document.getElementById, relays.filter, setText, visible.filter |
| [`updateThresholdUi`](../../../../../src-ts/runtime-executables/www/app.ts#L8445) | – | Array.isArray, String, card.classList.add, card.classList.remove, configured.filter, document.getElementById, rules.filter, setText |
| [`updateBhkwUi`](../../../../../src-ts/runtime-executables/www/app.ts#L8484) | – | Array.isArray, Number, String, card.classList.add, card.classList.remove, devs.filter, document.getElementById, setText, sv |
| [`sv`](../../../../../src-ts/runtime-executables/www/app.ts#L8527) | k | – |
| [`updateGeneratorUi`](../../../../../src-ts/runtime-executables/www/app.ts#L8547) | – | Array.isArray, Number, String, card.classList.add, card.classList.remove, devs.filter, document.getElementById, setText, sv |
| [`sv`](../../../../../src-ts/runtime-executables/www/app.ts#L8589) | k | – |
| [`_ensureThermalConsumerTiles`](../../../../../src-ts/runtime-executables/www/app.ts#L8614) | – | _thermalConsTiles.set, document.createElement, document.getElementById, grid.appendChild, tile.addEventListener, tile.setAttribute |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L8662) | – | console.warn, openFlowQc |
| [`_labelThermalMode`](../../../../../src-ts/runtime-executables/www/app.ts#L8696) | mode | String, m.toLowerCase |
| [`updateThermalConsumerUi`](../../../../../src-ts/runtime-executables/www/app.ts#L8717) | – | Array.isArray, Math.abs, Math.max, Number, Number.isFinite, String, _ensureThermalConsumerTiles, _labelThermalMode, _thermalConsTiles.get, devices.find, document.getElementById, formatPower, getFreshFlowNumber, normalizeConsumerType (weitere in der Quelle) |
| [`normalizeConsumerType`](../../../../../src-ts/runtime-executables/www/app.ts#L8744) | raw | String |
| [`sv`](../../../../../src-ts/runtime-executables/www/app.ts#L8765) | k | – |
| [`updateEnergyWeb`](../../../../../src-ts/runtime-executables/www/app.ts#L8853) | – | Date.now, Math.abs, Number, Number.isFinite, Object.hasOwn, T, document.getElementById, formatFlowPower, formatPower, getEvcsPowerW, getFlowFreshMaxAgeMs, getFreshFlowNumber, getLiveMeasurementView, lg.classList.add (weitere in der Quelle) |
| [`d`](../../../../../src-ts/runtime-executables/www/app.ts#L8860) | k | – |
| [`T`](../../../../../src-ts/runtime-executables/www/app.ts#L8945) | id, t | document.getElementById |
| [`show`](../../../../../src-ts/runtime-executables/www/app.ts#L8992) | id, on | document.getElementById |
| [`toggleRev`](../../../../../src-ts/runtime-executables/www/app.ts#L9015) | id, on | document.getElementById, el.classList.toggle |
| [`_nwAiAdvisorStateValue`](../../../../../src-ts/runtime-executables/www/app.ts#L9048) | key, fallback | – |
| [`_nwAiAdvisorBool`](../../../../../src-ts/runtime-executables/www/app.ts#L9063) | key, fallback | String, _nwAiAdvisorStateValue |
| [`_nwAiAdvisorPriorityLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L9078) | p | Number, Number.isFinite, String |
| [`_nwAiAdvisorCategoryLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L9098) | c | String |
| [`_nwEnergyWalletStateValue`](../../../../../src-ts/runtime-executables/www/app.ts#L9124) | key, fallback | Object.prototype.hasOwnProperty.call |
| [`_nwEnergyWalletNum`](../../../../../src-ts/runtime-executables/www/app.ts#L9133) | key, fallback | Number, Number.isFinite, _nwEnergyWalletStateValue |
| [`_nwEnergyWalletMoney`](../../../../../src-ts/runtime-executables/www/app.ts#L9138) | value | Number, Number.isFinite, n.toFixed, n.toLocaleString, nwUiLocaleTag |
| [`_nwEnergyWalletKwh`](../../../../../src-ts/runtime-executables/www/app.ts#L9145) | value | Number, Number.isFinite, n.toFixed, n.toLocaleString, nwUiLocaleTag |
| [`_nwEnergyWalletPricePerKwh`](../../../../../src-ts/runtime-executables/www/app.ts#L9151) | value | Number, Number.isFinite, n.toFixed, n.toLocaleString, nwUiLocaleTag |
| [`_nwEnergyWalletAgeLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L9157) | seconds | Math.max, Math.round, Number |
| [`_nwEnergyWalletEnsureExtendedUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9166) | card | card.appendChild, document.createElement, document.getElementById |
| [`updateEnergyWalletLiveUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9203) | – | Math.round, String, _nwEnergyWalletAgeLabel, _nwEnergyWalletEnsureExtendedUi, _nwEnergyWalletKwh, _nwEnergyWalletMoney, _nwEnergyWalletNum, _nwEnergyWalletPricePerKwh, _nwEnergyWalletStateValue, card.classList.toggle, document.getElementById, eg.classList.toggle, priceEl.classList.toggle, setText (weitere in der Quelle) |
| [`setText`](../../../../../src-ts/runtime-executables/www/app.ts#L9218) | id, text | document.getElementById |
| [`_nwAiAdvisorParseSuggestions`](../../../../../src-ts/runtime-executables/www/app.ts#L9269) | – | Array.isArray, JSON.parse, String, _nwAiAdvisorStateValue, arr.filter |
| [`updateAiAdvisorLiveUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9284) | – | String, _nwAiAdvisorBool, _nwAiAdvisorCategoryLabel, _nwAiAdvisorParseSuggestions, _nwAiAdvisorPriorityLabel, _nwAiAdvisorStateValue, badgeEl.setAttribute, card.classList.toggle, document.createElement, document.getElementById, item.appendChild, listEl.appendChild, suggestions.slice, toggleBtn.addEventListener (weitere in der Quelle) |
| [`openSettings`](../../../../../src-ts/runtime-executables/www/app.ts#L9406) | – | bindToggleButtonGroups, document.getElementById, document.querySelector, initSettingsPanel, sbtn.click, sec.classList.remove, setupSettings |
| [`qs`](../../../../../src-ts/runtime-executables/www/app.ts#L9445) | id | document.getElementById |
| [`apiSet`](../../../../../src-ts/runtime-executables/www/app.ts#L9480) | scope, key, value | JSON.stringify, chargingControlFetch, r.text |
| [`saveGoal`](../../../../../src-ts/runtime-executables/www/app.ts#L9540) | field, value, input | JSON.stringify, fetchModeJson, goalWriteErrors.add, goalWriteErrors.delete, input.blur, scheduleRender |
| [`renderModeWriteStatus`](../../../../../src-ts/runtime-executables/www/app.ts#L9563) | – | buttons.insertAdjacentElement, buttons.querySelectorAll, buttons.setAttribute, document.createElement, modeStatus.insertAdjacentElement, modeStatus.setAttribute |
| [`observeConfirmedMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9589) | key, entry | Array.isArray, Number.isFinite, Number.isInteger, legacyNumToMode, normalizeEmsMode, raw.trim |
| [`modeEntry`](../../../../../src-ts/runtime-executables/www/app.ts#L9606) | snapshot, key | Array.isArray |
| [`fetchModeJson`](../../../../../src-ts/runtime-executables/www/app.ts#L9615) | url, options | chargingControlFetch, clearTimeout, response.headers.get, response.json, setTimeout |
| [`modeRequestFailed`](../../../../../src-ts/runtime-executables/www/app.ts#L9635) | error, readback | – |
| [`touchGoalEdit`](../../../../../src-ts/runtime-executables/www/app.ts#L9656) | ms | Date.now |
| [`goalEditLocked`](../../../../../src-ts/runtime-executables/www/app.ts#L9666) | – | Date.now |
| [`bindGoalLock`](../../../../../src-ts/runtime-executables/www/app.ts#L9675) | el, ms | el.addEventListener |
| [`bump`](../../../../../src-ts/runtime-executables/www/app.ts#L9683) | – | touchGoalEdit |
| [`clampUiMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9701) | v | Math.max, Math.min, Math.round, Number, isFinite |
| [`normalizeEmsMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9712) | raw | String |
| [`normalizeEvcsPhaseMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9723) | raw | String, s.replace |
| [`phaseModeLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L9732) | mode | normalizeEvcsPhaseMode |
| [`evcsConfigRow`](../../../../../src-ts/runtime-executables/www/app.ts#L9747) | index | Array.isArray, Math.max, Math.round, Number |
| [`evcsPhaseSwitchDpAssigned`](../../../../../src-ts/runtime-executables/www/app.ts#L9758) | index | String, evcsConfigRow |
| [`evcsStorageAssistCustomerAllowed`](../../../../../src-ts/runtime-executables/www/app.ts#L9763) | index | evcsConfigRow |
| [`applyStorageAssistUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9768) | enabled | btns.forEach, storageAssistButtons.querySelectorAll |
| [`evcsConfiguredPhaseMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9779) | index, fallbackPhases | Number, String, evcsConfigRow, normalizeEvcsPhaseMode |
| [`applyPhaseModeUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9786) | mode | btns.forEach, normalizeEvcsPhaseMode, phaseButtons.querySelectorAll |
| [`legacyNumToMode`](../../../../../src-ts/runtime-executables/www/app.ts#L9798) | n | clampUiMode |
| [`nextTsFromTimeInput`](../../../../../src-ts/runtime-executables/www/app.ts#L9810) | hhmm | Number, String, d.getDate, d.getTime, d.setDate, d.setHours, isFinite, now.getTime, s.split, snapHhmmTo15Min |
| [`snapHhmmTo15Min`](../../../../../src-ts/runtime-executables/www/app.ts#L9834) | hhmm | Math.floor, Math.max, Math.min, Math.round, Number, String, isFinite, s.split |
| [`clockValueFromTs`](../../../../../src-ts/runtime-executables/www/app.ts#L9855) | ts | Number, Number.isFinite, String, dt.getHours, dt.getMinutes |
| [`modeToLegacyNum`](../../../../../src-ts/runtime-executables/www/app.ts#L9873) | mode | normalizeEmsMode |
| [`ensureAutoVisibility`](../../../../../src-ts/runtime-executables/www/app.ts#L9885) | – | autoBtn.classList.toggle, buttons.querySelector |
| [`applyModeUi`](../../../../../src-ts/runtime-executables/www/app.ts#L9896) | mode | btns.forEach, buttons.querySelectorAll, normalizeEmsMode |
| [`fmtP`](../../../../../src-ts/runtime-executables/www/app.ts#L10133) | val | Math.abs, Number, n.toFixed |
| [`nwHeatingRodNightStatus`](../../../../../src-ts/runtime-executables/www/app.ts#L10417) | ctl | Number, String, status.replace |
| [`openFlowQc`](../../../../../src-ts/runtime-executables/www/app.ts#L10445) | kind, idx | window.__nwFlowQcOpen |
| [`resetGaugeSmoothing`](../../../../../src-ts/runtime-executables/www/app.ts#L10506) | – | – |
| [`smoothGaugePower`](../../../../../src-ts/runtime-executables/www/app.ts#L10519) | valueW, maxW, opts | Math.abs, Math.max, Math.round, Number |
| [`showMsg`](../../../../../src-ts/runtime-executables/www/app.ts#L10553) | t, kind | – |
| [`modeLabel`](../../../../../src-ts/runtime-executables/www/app.ts#L10564) | m | String, s.toLowerCase |
| [`getSlotMeta`](../../../../../src-ts/runtime-executables/www/app.ts#L10583) | k, i | Number, arr.find |
| [`getEntry`](../../../../../src-ts/runtime-executables/www/app.ts#L10595) | k, i | Number, arr.find |
| [`readStateNumber`](../../../../../src-ts/runtime-executables/www/app.ts#L10607) | key, fallback | Number, Number.isFinite |
| [`getHeatingRodDeviceCfg`](../../../../../src-ts/runtime-executables/www/app.ts#L10624) | idx | Array.isArray, Math.round, Number, devices.find |
| [`setFlowGaugeFill`](../../../../../src-ts/runtime-executables/www/app.ts#L10639) | valueW, maxW | Math.abs, Math.max, Math.min, Number, formatPower |
| [`resolveFlowPower`](../../../../../src-ts/runtime-executables/www/app.ts#L10659) | readbackData | Math.abs, Math.max, Number, Number.isFinite, String, getEntry, getFreshFlowNumber, getHeatingRodDeviceCfg, getSlotMeta, readStateNumber |
| [`updatePower`](../../../../../src-ts/runtime-executables/www/app.ts#L10699) | readbackData | Math.abs, Number, String, formatPower, formatPowerSigned, resolveFlowPower, setFlowGaugeFill, smoothGaugePower |
| [`renderModeButtons`](../../../../../src-ts/runtime-executables/www/app.ts#L10723) | modes, activeMode | Array.isArray, list.forEach |
| [`readback`](../../../../../src-ts/runtime-executables/www/app.ts#L10745) | – | Array.isArray, Date.now, Math.ceil, Math.max, Number, Number.isFinite, String, fetch, formatPower, modeLabel, nwHeatingRodNightStatus, qp.toString, r.json, renderModeButtons (weitere in der Quelle) |
| [`setSwitch`](../../../../../src-ts/runtime-executables/www/app.ts#L10880) | v | JSON.stringify, chargingControlFetch, setTimeout, showMsg |
| [`setSetpoint`](../../../../../src-ts/runtime-executables/www/app.ts#L10904) | v | JSON.stringify, Number, Number.isFinite, chargingControlFetch, setTimeout, showMsg |
| [`setRegEnabled`](../../../../../src-ts/runtime-executables/www/app.ts#L10930) | enable | JSON.stringify, chargingControlFetch, setTimeout, showMsg |
| [`setMode`](../../../../../src-ts/runtime-executables/www/app.ts#L10955) | mode | JSON.stringify, String, chargingControlFetch, setTimeout, showMsg |
| [`setBoost`](../../../../../src-ts/runtime-executables/www/app.ts#L10982) | enable | JSON.stringify, chargingControlFetch, setTimeout, showMsg |
| [`open`](../../../../../src-ts/runtime-executables/www/app.ts#L11007) | kind, idx | Number, String, clearInterval, getSlotMeta, isFinite, modal.classList.remove, readback, renderModeButtons, resetGaugeSmoothing, setInterval, showMsg, updatePower, window.nwSyncToggleButtons |
| [`close`](../../../../../src-ts/runtime-executables/www/app.ts#L11102) | – | clearInterval, modal.classList.add, resetGaugeSmoothing, showMsg |
