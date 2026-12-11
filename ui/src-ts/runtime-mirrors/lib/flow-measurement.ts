/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: lib/flow-measurement.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * lib/flow-measurement.js
 *
 * Zusammenhang:
 * Der Spiegel hilft uns, die JS-Datei später schrittweise zu typisieren, zu testen und
 * kontrolliert auf TypeScript umzustellen. Produktive Originalquellen liegen unter
 * src-ts/runtime-executables/ bzw. den im generierten JS genannten TS-Pfaden.
 * Dort ändern, Laufzeit erzeugen und danach die Spiegel synchronisieren.
 * Build-/Prüfskripte ohne TS-Original werden weiterhin unter scripts/ gepflegt.
 *
 * Wichtig für die Migration:
 * - Diese Datei enthält vorübergehend @ts-nocheck.
 * - Der nächste Schritt ist pro Modul echte Typisierung statt pauschalem No-Check.
 * - Fachliche Kommentare markieren die Abschnitte, die später einzeln migriert werden.
 *
 * Original-Hash: 7655579566d7b47576748fad7a33f01aa4689c0c328ee3efd8f8a06de9cf03b0
 */

/**
 * Code-Teil: Runtime-Spiegel der kompletten Datei
 *
 * Zweck:
 * Dieser Abschnitt enthält den ursprünglichen JavaScript-Code als TypeScript-Parallelkopie.
 * Einzelne Funktionen werden später pro Modul weiter typisiert; Dateien ohne eigene
 * Funktionsdeklarationen bleiben trotzdem über diesen Dateikommentar dokumentiert.
 */

/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/lib/flow-measurement.ts
 * Quell-Hash: sha256:cb7ffe3ffa3d33f62ca02181902e65e22757c7b8e13acb9cabec9de0b616a15d
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für lib/flow-measurement.js.
 * Die fachliche Bearbeitung erfolgt ab 0.7.131 in der TypeScript-Quelle.
 * Ab 0.7.132 sind doppelte Legacy-JS-Bäume wie .nwcore entfernt.
 *
 * Pflege-Regel:
 * 1. Änderung zuerst in src-ts/runtime-executables/ vornehmen.
 * 2. npm run sync:ts-runtime-executables ausführen.
 * 3. npm run test:runtime-executables prüfen.
 */
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSharedDeviceInput = isSharedDeviceInput;
exports.readFlowMeasurement = readFlowMeasurement;
exports.sumFlowMeasurements = sumFlowMeasurements;
/** Devices and OCPP measurements can share the adapter prefix with the UI's own outputs. */
function isSharedDeviceInput(id, namespace) {
    if (!/^eos-admin\.\d+$/.test(namespace) || !id.startsWith(namespace + '.'))
        return false;
    const relative = id.slice(namespace.length + 1);
    // OCPP creates flat, read-only measurement leaves at station and optional connector scope.
    return relative.startsWith('devices.')
        || /^ocpp\.[^.]+\.(?:measurements|connectors\.\d+_\d+)\.[^.]+$/.test(relative);
}
/**
 * Code-Teil: ownData
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function ownData(record, key) {
    if (!record || typeof record !== 'object')
        return undefined;
    const property = Object.getOwnPropertyDescriptor(record, key);
    return property && 'value' in property ? property.value : undefined;
}
/**
 * Code-Teil: finite
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function finite(value) {
    if (typeof value !== 'number' && typeof value !== 'string')
        return null;
    if (typeof value === 'string') {
        const text = value.trim();
        if (text.length > 64 || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text))
            return null;
        value = text.replace(',', '.');
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}
/**
 * Code-Teil: readFlowMeasurement
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function readFlowMeasurement(cache, key, now, maxAgeMs) {
    const record = ownData(cache, key);
    const value = finite(ownData(record, 'value'));
    const timestamp = finite(ownData(record, 'ts'));
    const quality = ownData(record, 'q');
    const acknowledgement = record && typeof record === 'object' ? Object.getOwnPropertyDescriptor(record, 'ack') : undefined;
    // A quality getter is invalid, even when it would return zero.
    const qualityDescriptor = record && typeof record === 'object' ? Object.getOwnPropertyDescriptor(record, 'q') : undefined;
    if (value === null || timestamp === null || timestamp <= 0 || timestamp > now
        || !Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs <= 0 || now - timestamp > maxAgeMs
        || (acknowledgement && (!('value' in acknowledgement) || acknowledgement.value !== true))
        || (qualityDescriptor && !('value' in qualityDescriptor)) || (quality !== undefined && quality !== 0))
        return null;
    return { value, ts: timestamp };
}
/** All configured members must be observed. A newer member cannot refresh an older one. */
function sumFlowMeasurements(cache, keys, now, maxAgeMs) {
    if (keys.length === 0 || keys.length > 1024)
        return null;
    let total = 0;
    let oldest = now;
    for (const key of keys) {
        const measurement = readFlowMeasurement(cache, key, now, maxAgeMs);
        if (!measurement)
            return null;
        total += measurement.value;
        oldest = Math.min(oldest, measurement.ts);
    }
    return Number.isFinite(total) ? { value: total, ts: oldest } : null;
}
