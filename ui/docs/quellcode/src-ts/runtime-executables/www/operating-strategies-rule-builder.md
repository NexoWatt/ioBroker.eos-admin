# src-ts/runtime-executables/www/operating-strategies-rule-builder.ts

Übersetzt die Eingaben des Strategie-Regelbauers in die gespeicherte Regelstruktur.

**Daten und Wirkung:** Verbindet die in dieser Datei sichtbaren Browser-Eingaben, Anzeigeelemente und API-/Hilfsaufrufe. Der Backend-Pfad entscheidet weiterhin über Berechtigungen und zulässige Schreibwirkungen.

**Bei Änderungen:** DOM-/API-Verträge und Rollenrechte mitprüfen; Kommentare und docs:build nach fachlichen Änderungen aktualisieren.

[Originalquelle](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts) · [Gesamtübersicht](../../../../QUELLCODE_VERKNUEPFUNGEN_DE.md)

## Direkte Verknüpfungen

Statisch gefundene Imports/require-Aufrufe. Ein Import belegt eine Code-Verknüpfung; er beweist nicht, dass der Pfad in jeder Konfiguration ausgeführt wird.

| Import | Aufgelöste Datei |
| --- | --- |
| Keine direkten Imports | Browser-Globals, HTML-Script-Reihenfolge und API-Aufrufe können trotzdem Verbindungen herstellen. |

**Direkt importiert von:**

Kein direkter Import innerhalb des erfassten Quellbereichs. Mögliche HTML-, Adapter-, Build- oder dynamische Einstiege sind separat zu prüfen.

## Funktionen und Methoden

Parameter sind die Namen aus der Signatur, keine geratenen Datenverträge. Die Aufrufliste zeigt direkt sichtbare Ausdrücke ohne Auflösung dynamischer Objekte; anonyme Callbacks und aufgerufene Unterfunktionen sind nicht vollständig darin enthalten.

| Funktion / Methode | Parameter | Direkt sichtbare Aufrufe (Auszug) |
| --- | --- | --- |
| [`esc`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L65) | value | String |
| [`clone`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L71) | value | JSON.parse, JSON.stringify |
| [`record`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L74) | value | Array.isArray |
| [`list`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L75) | value | Array.isArray, value.filter |
| [`text`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L76) | value, fallback | String |
| [`bool`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L80) | value, fallback | – |
| [`number`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L81) | value, fallback, min, max | Math.max, Math.min, Number, Number.isFinite |
| [`nullableNumber`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L86) | value, min, max | Number, Number.isFinite, value.trim |
| [`integer`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L91) | value, fallback, min, max | Math.round, number |
| [`safeId`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L92) | value, fallback | text |
| [`localDateTimeValue`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L96) | value | pad, value.getDate, value.getFullYear, value.getHours, value.getMinutes, value.getMonth |
| [`pad`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L97) | part | String |
| [`withUniqueIds`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L101) | items, prefix | items.map |
| [`requirementLabel`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L116) | value | – |
| [`requirementTone`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L122) | value | – |
| [`ruleTypeLabel`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L128) | value | – |
| [`metricLabel`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L140) | value | – |
| [`metricUnit`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L164) | value | – |
| [`operatorLabel`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L181) | value | – |
| [`defaultSchedule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L186) | ruleType | WEEKDAYS.slice |
| [`normalizeSchedule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L197) | input, ruleType | Array.from, Array.isArray, SCHEDULE_MODES.includes, WEEKDAYS.slice, defaultSchedule, integer, record, source.weekdays.map, text |
| [`defaultCondition`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L215) | index | Date.now |
| [`normalizeCondition`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L226) | input, index | BOOLEAN_METRICS.has, OPERATORS.includes, STRING_METRICS.has, String, allowedMetrics.includes, number, record, safeId, text |
| [`defaultRule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L249) | type, index | Date.now, RULE_TYPES.includes, defaultCondition, defaultSchedule |
| [`normalizeRule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L310) | input, index | REQUIREMENTS.includes, RULE_TYPES.includes, defaultRule, integer, list, normalizeSchedule, number, record, safeId, sourcePolicies.includes, text, withUniqueIds |
| [`normalizeRules`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L361) | input | list, withUniqueIds |
| [`defaultSimulation`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L365) | activeProfileId | localDateTimeValue |
| [`normalizeResourceState`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L380) | input | nullableNumber, number, record, text |
| [`normalizeSimulation`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L398) | input, activeProfileId | Object.keys, localDateTimeValue, nullableNumber, record, text |
| [`normalizeCatalog`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L420) | input | list |
| [`ensureSimulationStates`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L444) | simulationInput, resourcesInput | normalizeCatalog, normalizeSimulation, resources.forEach |
| [`resourceName`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L457) | resources, id | resources.find |
| [`templateCondition`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L461) | sourceRef, metric, operator, value, index | Date.now, normalizeCondition |
| [`createCustomerExampleRules`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L465) | resourcesInput, existingRulesInput | WEEKDAYS.slice, existing.map, normalizeCatalog, normalizeRules, push, templateCondition, uniqueDevice |
| [`uniqueDevice`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L469) | matches | resources.filter |
| [`thermalConsumer`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L475) | device | – |
| [`push`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L480) | templateKey, rule | existingTemplateKeys.has, generated.push, normalizeRule |
| [`profileMatches`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L559) | rule, profiles, activeProfileId | PROFILE_SCOPES.includes, profiles.some, rule.profileScope.replace |
| [`metricValue`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L565) | condition, simulation | Object.prototype.hasOwnProperty.call, record |
| [`compare`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L575) | actual, operator, expected | Number, Number.isFinite, String |
| [`conditionDescription`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L588) | condition, resources | BOOLEAN_METRICS.has, metricLabel, metricUnit, operatorLabel, resourceName |
| [`minutesUntilDeadline`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L595) | nowLocal, dueTime, dueDay | Math.max, Math.round, Number, Number.isNaN, due.getDate, due.getTime, due.setDate, due.setHours, due.setSeconds, now.getTime |
| [`timeMinutes`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L608) | value, fallback | Math.max, Math.min, Number, text |
| [`isInTimeWindow`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L614) | current, start, end | – |
| [`scheduleEvaluation`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L619) | ruleInput, nowLocal | Number.isNaN, isInTimeWindow, normalizeSchedule, now.getDay, now.getHours, now.getMinutes, now.getTime, record, schedule.weekdays.includes, text, timeMinutes |
| [`minutesUntilLocalTime`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L642) | nowLocal, targetTime | Number.isNaN, now.getHours, now.getMinutes, now.getTime, timeMinutes |
| [`evaluateNightReserve`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L652) | configInput, resourcesInput, simulationInput | Math.max, Math.min, Math.round, Number.isNaN, absoluteMin.toFixed, isInTimeWindow, list, minutesUntilLocalTime, missingPct.toFixed, needKWh.toFixed, normalizeCatalog, normalizeResourceState, normalizeSimulation, now.getHours (weitere in der Quelle) |
| [`validateRule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L749) | ruleInput, resourcesInput | normalizeCatalog, normalizeRule, validatePreparedRule |
| [`validatePreparedRule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L753) | rule, resources | errors.push, resources.find, rule.conditions.forEach, rule.conditions.some, warnings.push |
| [`evaluateRule`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L784) | rule, config, resources, simulation | Math.max, Math.min, Math.round, Number, averageKw.toFixed, detailParts.join, detailParts.push, gap.toFixed, gapPct.toFixed, list, minutesUntilDeadline, needKWh.toFixed, normalizeResourceState, number (weitere in der Quelle) |
| [`simulate`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L907) | configInput, resourcesInput, simulationInput | candidateIndexes.forEach, decisions.push, decisions.slice, ensureSimulationStates, evaluateNightReserve, list, normalizeCatalog, normalizeRules, record, rules.map, sorted.filter, sorted.reduce, text |
| [`catalogOptions`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L967) | resources, selected, includeSystem | esc, knownIds.has, options.join, options.push, resources.forEach, resources.map |
| [`profileOptions`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L981) | profiles, selected | PROFILE_SCOPES.includes, esc, options.join, options.push, profiles.some |
| [`metricOptions`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L994) | sourceRef, selected | metrics.map |
| [`operatorOptions`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L999) | metric, selected | BOOLEAN_METRICS.has, STRING_METRICS.has, allowed.map |
| [`conditionValueField`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1004) | ruleIndex, conditionIndex, condition | BOOLEAN_METRICS.has, STRING_METRICS.has, esc |
| [`conditionsHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1012) | rule, ruleIndex, resources | rule.conditions.map |
| [`scheduleFieldsHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1025) | rule, index | WEEKDAYS.map, esc, normalizeSchedule |
| [`targetFieldsHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1045) | rule, index | esc |
| [`ruleCardHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1070) | rule, index, profiles, resources | PROFILE_SCOPES.includes, catalogOptions, conditionsHtml, esc, profileOptions, profiles.some, requirementLabel, requirementTone, resourceName, ruleTypeLabel, scheduleFieldsHtml, targetFieldsHtml, validatePreparedRule, validation.errors.map (weitere in der Quelle) |
| [`cascadeHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1113) | rules, resources | enabled.map, rules.filter |
| [`simulationResourceHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1123) | resource, index, state | esc |
| [`decisionTone`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1144) | status | – |
| [`decisionStatusLabel`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1149) | status | – |
| [`simulationResultHtml`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1154) | result | decisions.map, esc, list |
| [`styles`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1171) | – | – |
| [`render`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1233) | configInput, resourcesInput | cascadeHtml, ensureSimulationStates, esc, list, normalizeCatalog, normalizeRules, profileIds.includes, profileOptions.join, profileOptions.unshift, profiles.map, record, resources.map, rules.map, simulationResultHtml (weitere in der Quelle) |
| [`syncRulesFromDom`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1283) | configInput | clone, document.querySelectorAll, normalizeRules, record, renderedWeekdays.forEach |
| [`syncSimulationFromDom`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1340) | configInput, resourcesInput | clone, document.querySelectorAll, ensureSimulationStates, normalizeCatalog, normalizeSimulation, record, text |
| [`syncFromDom`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1362) | configInput, resourcesInput | syncRulesFromDom, syncSimulationFromDom |
| [`demoSimulation`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1368) | configInput, resourcesInput | clone, date.setHours, ensureSimulationStates, localDateTimeValue, normalizeCatalog, record, resources.forEach |
| [`bindEvents`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1405) | options | addRule.addEventListener, customerExample.addEventListener, document.getElementById, document.querySelectorAll, loadDemo.addEventListener, runSimulation.addEventListener |
| [`resetSimulationResult`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1527) | – | document.getElementById, simulationResultHtml |
| [`getLastSimulationResult`](../../../../../src-ts/runtime-executables/www/operating-strategies-rule-builder.ts#L1553) | – | clone |
