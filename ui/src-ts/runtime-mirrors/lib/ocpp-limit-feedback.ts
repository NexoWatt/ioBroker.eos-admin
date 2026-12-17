/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: lib/ocpp-limit-feedback.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * lib/ocpp-limit-feedback.js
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
 * Original-Hash: e3b6f489707a24c2650371154ee55f34ffb03c4756da66364bb51b6fc1d7c897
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
 * Quelle: src-ts/runtime-executables/lib/ocpp-limit-feedback.ts
 * Quell-Hash: sha256:cd9bd89ccc29a63ea1820c0af6e1fcca92f3efd1b080874d29540f734260c7d0
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für lib/ocpp-limit-feedback.js.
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
exports.OcppControlLeases = void 0;
exports.ocppConnectionConfirmed = ocppConnectionConfirmed;
exports.ocppAwaitingReconnect = ocppAwaitingReconnect;
exports.legacyOcppUnitIsWatt = legacyOcppUnitIsWatt;
exports.ocppAliveSince = ocppAliveSince;
exports.resolveOcppRuntimeAlive = resolveOcppRuntimeAlive;
exports.resolveOcppLimitFeedback = resolveOcppLimitFeedback;
exports.ocppLeaseCapability = ocppLeaseCapability;
/**
 * Code-Teil: record
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function record(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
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
function finite(value) { return typeof value === 'number' && Number.isFinite(value); }
/**
 * Code-Teil: power
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function power(value) { return finite(value) && value >= 0 && value <= 1e9; }
/** Allow one watt of rounding on a positive ceiling. An accepted stop must report exactly zero. */
function appliedLimitFitsRequest(requestedW, appliedW) {
    return requestedW === 0 ? appliedW === 0 : appliedW <= requestedW + 1;
}
/**
 * Code-Teil: code
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function code(value) { return typeof value === 'string' && /^[A-Za-z0-9_.:-]{0,160}$/.test(value) ? value : ''; }
/**
 * Code-Teil: timestamp
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function timestamp(state) {
    const value = Object.hasOwn(state, 'sourceTs') ? state.sourceTs : state.ts;
    return finite(value) && value > 0 ? value : 0;
}
/**
 * Code-Teil: state
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function state(value, now, maxAgeMs) {
    if (!record(value) || value.ack !== true || (value.q !== undefined && value.q !== 0))
        return null;
    const ts = timestamp(value);
    return ts > 0 && ts <= now && now - ts <= maxAgeMs ? value : null;
}
/** Event-based connection flags may be unchanged, but must retain valid source metadata. */
function ocppConnectionConfirmed(value, now) {
    return state(value, now, Infinity)?.val === true;
}
/** Diagnostic only. Only the startup reset may mark a station as reconnecting.
 * A later disconnect or a missing/invalid signal ends that indication. */
function ocppAwaitingReconnect(connection, reason, now) {
    const socket = state(connection, now, 60000);
    const reset = state(reason, now, 60000);
    return socket?.val === false && reset?.val === 'adapter-restarted-awaiting-station'
        && timestamp(reset) >= timestamp(socket);
}
/** 0.4.0 interprets the input as chargeLimitType. 0.4.2 and 0.4.3 always take watts. */
function legacyOcppUnitIsWatt(value, now) {
    return state(value, now, Infinity)?.val === 'W';
}
/**
 * Code-Teil: ocppAliveSince
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function ocppAliveSince(value, now) {
    const alive = state(value, now, Infinity);
    return alive?.val === true && finite(alive.lc) && alive.lc > 0 && alive.lc <= timestamp(alive) ? alive.lc : 0;
}
/** Hosted workers heartbeat independently; a live Admin parent cannot authorize charging. */
function resolveOcppRuntimeAlive(input) {
    // Only a valid explicit false (confirmed migration rollback) permits external fallback.
    // Missing/invalid metadata on a present marker must never imply that rollback succeeded.
    const marker = state(input.marker, input.now, Infinity);
    const hosted = input.hostedNamespace || (input.marker !== null && input.marker !== undefined && marker?.val !== false);
    const markerValid = input.hostedNamespace || marker?.val === true;
    const heartbeat = markerValid ? state(input.runtimeAlive, input.now, 15000) : null;
    return { hosted, alive: hosted && heartbeat?.val === true, state: heartbeat };
}
/**
 * Code-Teil: time
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function time(value) {
    if (finite(value))
        return value > 0 ? (value < 1e11 ? value * 1000 : value) : 0;
    if (typeof value !== 'string' || value.length > 40 || !/^\d{4}-\d\d-\d\dT/.test(value))
        return 0;
    const result = Date.parse(value);
    return Number.isFinite(result) ? result : 0;
}
/**
 * Code-Teil: resolveOcppLimitFeedback
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function resolveOcppLimitFeedback(input) {
    const { now } = input;
    const maxAge = input.maxAgeMs ?? 120000;
    const contract = input.atomic !== undefined && input.atomic !== null || input.session !== undefined && input.session !== null
        ? 'atomic' : input.appliedW !== undefined && input.appliedW !== null || input.valid !== undefined && input.valid !== null ? 'watts' : 'legacy';
/**
 * Code-Teil: invalid
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const invalid = (error) => ({ valid: false, contract, requestedW: null, appliedW: null, commandAtMs: 0, reason: '', error });
    if (!finite(now) || !finite(maxAge) || maxAge < 1 || maxAge > 300000)
        return invalid('OCPP_FEEDBACK_CLOCK');
    // Connection flags are event based. Their original timestamp must exist,
    // but their unchanged age does not invalidate an otherwise current response.
    if (state(input.connected, now, Infinity)?.val !== true || state(input.alive, now, Infinity)?.val !== true)
        return invalid('OCPP_FEEDBACK_OFFLINE');
    if (contract === 'atomic') {
        const snapshot = state(input.atomic, now, maxAge);
        const session = state(input.session, now, Infinity);
        if (!snapshot || !session || typeof snapshot.val !== 'string' || snapshot.val.length > 4096)
            return invalid('OCPP_FEEDBACK_UNAVAILABLE');
        let parsed;
        try {
            parsed = JSON.parse(snapshot.val);
        }
        catch {
            return invalid('OCPP_FEEDBACK_INVALID');
        }
        if (!record(parsed) || parsed.schema !== 1 || typeof parsed.valid !== 'boolean' ||
            typeof parsed.sessionId !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(parsed.sessionId) || parsed.sessionId !== session.val ||
            !finite(parsed.updatedAtMs) || parsed.updatedAtMs > now || parsed.updatedAtMs < timestamp(session) ||
            now - parsed.updatedAtMs > maxAge || parsed.updatedAtMs > timestamp(snapshot))
            return invalid('OCPP_FEEDBACK_SESSION');
        if (parsed.valid !== true)
            return invalid(code(parsed.error) || 'OCPP_PROFILE_UNCONFIRMED');
        if (!power(parsed.requestedW) || !power(parsed.appliedW) || !finite(parsed.appliedAtMs) ||
            parsed.appliedAtMs < timestamp(session) || parsed.appliedAtMs > parsed.updatedAtMs ||
            !appliedLimitFitsRequest(parsed.requestedW, parsed.appliedW))
            return invalid('OCPP_FEEDBACK_INVALID');
        return { valid: true, contract, requestedW: parsed.requestedW, appliedW: parsed.appliedW,
            commandAtMs: parsed.appliedAtMs, reason: code(parsed.reason), error: '' };
    }
    const requested = state(input.requested, now, maxAge);
    const applied = state(contract === 'watts' ? input.appliedW : input.legacyApplied, now, maxAge);
    if (!requested || !applied || !power(requested.val) || !power(applied.val))
        return invalid('OCPP_FEEDBACK_UNAVAILABLE');
    if (contract === 'watts') {
        const valid = state(input.valid, now, maxAge);
        // 0.4.2 publishes valid last. A partially updated tuple is not confirmed.
        if (!valid || valid.val !== true || timestamp(valid) < timestamp(requested) || timestamp(valid) < timestamp(applied))
            return invalid('OCPP_PROFILE_UNCONFIRMED');
        if (!appliedLimitFitsRequest(requested.val, applied.val))
            return invalid('OCPP_FEEDBACK_INVALID');
        return { valid: true, contract, requestedW: requested.val, appliedW: applied.val,
            commandAtMs: timestamp(applied), reason: code(state(input.reason, now, maxAge)?.val), error: '' };
    }
    const success = state(input.success, now, maxAge);
    const command = state(input.command, now, maxAge);
    const commandAt = time(state(input.commandAt, now, maxAge)?.val);
    // 0.4.0 omits the applied unit and reports the raw value in its configured wire unit.
    const unit = input.legacyUnit ?? input.configuredUnit;
    if ((unit != null || Object.hasOwn(input, 'configuredUnit')) && !legacyOcppUnitIsWatt(unit, now))
        return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    if (input.legacyUnit == null && record(input.configuredUnit)) {
        const changed = input.configuredUnit.lc ?? timestamp(input.configuredUnit);
        if (!finite(changed) || changed <= 0 || changed > commandAt)
            return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    }
    if (command?.val !== 'SetChargingProfile' || success?.val !== true ||
        commandAt <= 0 || commandAt > now || now - commandAt > maxAge || state(input.error, now, maxAge)?.val)
        return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    if (!appliedLimitFitsRequest(requested.val, applied.val))
        return invalid('OCPP_FEEDBACK_INVALID');
    return { valid: true, contract, requestedW: requested.val, appliedW: applied.val, commandAtMs: commandAt,
        reason: code(state(input.reason, now, maxAge)?.val), error: '' };
}
/** The native 0.4.3 contract needs a fresh process lease, independent of a profile acknowledgement. */
function ocppLeaseCapability(support, atomic, session, now) {
    const required = support !== undefined && support !== null || atomic !== undefined && atomic !== null;
    const sessionId = state(session, now, Infinity)?.val;
    return { required, supported: state(support, now, Infinity)?.val === true && typeof sessionId === 'string'
            && /^[A-Za-z0-9_-]{16,128}$/.test(sessionId), sessionId: typeof sessionId === 'string' ? sessionId : '' };
}
/** A bounded renewal cache; successful local write is not a claim of physical or protocol acceptance. */
class OcppControlLeases {
    constructor() {
        this.renewed = new Map();
    }
    async renew(input) {
        if (!input.required)
            return true;
        if (!input.supported || !input.enabled || !finite(input.now) || input.now <= 0) {
            this.renewed.delete(input.root);
            return false;
        }
        const last = this.renewed.get(input.root);
        if (last && last.sessionId === input.sessionId && input.now >= last.at && input.now - last.at < 5000)
            return true;
        this.renewed.delete(input.root);
        if (this.renewed.size >= 128)
            return false;
        try {
            if (await input.write(input.now + 15000) !== true)
                return false;
        }
        catch {
            return false;
        }
        this.renewed.set(input.root, { at: input.now, sessionId: input.sessionId });
        return true;
    }
}
exports.OcppControlLeases = OcppControlLeases;
