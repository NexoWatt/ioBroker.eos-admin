/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/lib/flow-measurement.ts
 * Quell-Hash: sha256:8f729bd9d7b876ed5145f0516f5544317d5eecac61439f789b16d1bbbda266d3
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
exports.consumerFlowSources = consumerFlowSources;
exports.sumAdditionalConsumerPower = sumAdditionalConsumerPower;
exports.readFlowMeasurement = readFlowMeasurement;
exports.sumFlowMeasurements = sumFlowMeasurements;
exports.displayedEvcsPower = displayedEvcsPower;
/** Devices and OCPP measurements can share the adapter prefix with the UI's own outputs. */
function isSharedDeviceInput(id, namespace) {
    if (!/^eos-admin\.\d+$/.test(namespace) || !id.startsWith(namespace + '.'))
        return false;
    const relative = id.slice(namespace.length + 1);
    // OCPP creates flat, read-only measurement leaves at station and optional connector scope.
    return relative.startsWith('devices.')
        || /^ocpp\.[^.]+\.(?:(?:measurements|connectors\.\d+_\d+)\.[^.]+|health\.availableIdleSinceMs)$/.test(relative);
}
function ownData(record, key) {
    if (!record || typeof record !== 'object')
        return undefined;
    const property = Object.getOwnPropertyDescriptor(record, key);
    return property && 'value' in property ? property.value : undefined;
}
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
/** Uses the same metering source for the live diagram and remaining household load. */
function consumerFlowSources(datapoints, bindings, resolveSlot, connectorMeterIds) {
    const sources = new Map();
    const readTargets = new Map();
    const managedMeters = new Set();
    const configuredOverride = ownData(datapoints, 'consumptionEvcs');
    const evOverride = typeof configuredOverride === 'string' ? configuredOverride.trim() : '';
    for (let index = 1; index <= 10; index++) {
        const key = `consumer${index}Power`;
        const info = resolveSlot(index);
        const configuredId = ownData(info, 'objectId') || ownData(datapoints, key);
        const explicit = typeof configuredId === 'string' && configuredId.trim() !== '';
        const meter = explicit ? configuredId : index === 1 ? ownData(datapoints, 'consumptionHeating') : undefined;
        if (typeof meter !== 'string' || !meter.trim())
            continue;
        const objectId = meter.trim();
        const configuredKey = ownData(info, 'stateKey');
        const stateKey = explicit ? (typeof configuredKey === 'string' && configuredKey.trim() || key) : 'consumptionHeating';
        const owner = ownData(ownData(ownData(info, 'slot'), '_eosDevice'), 'baseId');
        if (explicit && typeof owner === 'string' && owner) {
            managedMeters.add(index);
            const binding = ownData(bindings, owner);
            const physical = ownData(binding, 'miraPowerReadTargetId');
            if (ownData(binding, 'miraWpm') === true && ownData(binding, 'target') === key
                && ownData(binding, 'miraFlowPowerId') === objectId && typeof physical === 'string' && physical.trim()) {
                readTargets.set(objectId, physical.trim());
                readTargets.set(owner + '.aliases.v1.r.power', physical.trim());
            }
        }
        const source = { objectId, stateKey, duplicate: false };
        const override = objectId === evOverride;
        const aggregate = connectorMeterIds?.has(objectId) === true;
        if (override || aggregate)
            source.evMeterOverlap = { override, aggregate };
        sources.set(index, source);
    }
    const preferred = new Map();
    for (const [index, source] of sources) {
        const physical = readTargets.get(source.objectId) || source.objectId;
        const priority = managedMeters.has(index) ? 2 : source.stateKey === 'consumptionHeating' ? 0 : 1;
        const current = preferred.get(physical);
        if (!current || priority > current.priority) {
            if (current)
                current.source.duplicate = true;
            preferred.set(physical, { source, priority });
        }
        else
            source.duplicate = true;
    }
    return sources;
}
/** Submeters already included in the observed EV power must not be subtracted a second time. */
function sumAdditionalConsumerPower(sources, evSource, read) {
    let watts = 0;
    let complete = true;
    for (const source of sources.values()) {
        if (source.duplicate || source.evMeterOverlap?.[evSource])
            continue;
        const value = read(source.stateKey);
        if (value === null)
            complete = false;
        else
            watts += Math.abs(value);
    }
    return { watts, complete };
}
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
/** LIVE only. An Available confirmation can bridge an idle meter that no longer samples.
 * The receipt time confirms availability; its value dates the start of that idle period.
 * On leaving Available, only observations from the new period are eligible. */
function displayedEvcsPower(cache, meters, overrideId, now, maxAgeMs) {
    if (!meters.length || meters.length > 1024)
        return null;
    const observed = (meter, key, allowIdle) => {
        const watts = readFlowMeasurement(cache, key, now, maxAgeMs);
        if (!meter?.idleKey)
            return watts;
        const proof = ownData(cache, meter.idleKey);
        const since = ownData(proof, 'value');
        const receipt = ownData(proof, 'ts');
        const boundary = ownData(proof, 'cutoff');
        const priorIdle = ownData(proof, 'priorIdle');
        const quality = ownData(proof, 'q');
        // A MeterValues report can revoke Available a few milliseconds AFTER its
        // physical sample time. Accept that positive observation on either event order.
        const contradictsPriorIdle = watts && watts.value > 0 && since === 0 && typeof priorIdle === 'number'
            && priorIdle > 0 && watts.ts > priorIdle;
        const eligible = watts && (contradictsPriorIdle || !(typeof boundary === 'number' && watts.ts < boundary)) ? watts : null;
        const valid = ownData(proof, 'ack') === true && (quality === undefined || quality === 0)
            && typeof since === 'number' && Number.isSafeInteger(since) && since >= 0
            && typeof receipt === 'number' && Number.isSafeInteger(receipt) && receipt > 0 && receipt <= now && since <= receipt;
        if (eligible || !valid)
            return eligible;
        return allowIdle && since > 0 && typeof boundary === 'number' && since >= boundary && now - receipt <= maxAgeMs
            ? { value: 0, ts: receipt } : null;
    };
    if (overrideId) {
        const override = observed(meters.find(meter => meter.powerId === overrideId), 'consumptionEvcs', false);
        if (override)
            return { ...override, source: 'override' };
    }
    let total = 0;
    let oldest = now;
    for (const meter of meters) {
        const reading = observed(meter, meter.powerKey, true);
        if (!reading)
            return null;
        total += reading.value;
        oldest = Math.min(oldest, reading.ts);
    }
    return Number.isFinite(total) ? { value: total, ts: oldest, source: 'aggregate' } : null;
}
