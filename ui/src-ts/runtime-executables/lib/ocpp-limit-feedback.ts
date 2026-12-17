/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @runtime-transpile
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Prüft die Profilantwort einer OCPP-Station und die Freigabefrist des zuständigen Prozesses.
 * Daten und Wirkung: Prüft Leistungsgrenzen in Watt, Sitzung, Einheiten und Quellzeitstempel. Ungültige Rückmeldungen liefern keine bestätigte Ladegrenze.
 * Bei Änderungen: Atomaren Stationsstatus und ältere Rückmeldeformate einschließlich Nullprofil und unbestätigter Einzelzustände im Lademanagement testen.
 */
type RecordValue = Record<string, unknown>;
export interface OcppFeedbackInput {
    atomic?: unknown; session?: unknown; requested?: unknown; appliedW?: unknown; valid?: unknown;
    legacyApplied?: unknown; legacyUnit?: unknown; configuredUnit?: unknown; command?: unknown; commandAt?: unknown;
    success?: unknown; error?: unknown; reason?: unknown; connected?: unknown; alive?: unknown;
    now: number; maxAgeMs?: number;
}
export interface OcppLimitFeedback {
    valid: boolean; contract: 'atomic' | 'watts' | 'legacy'; requestedW: number | null;
    appliedW: number | null; commandAtMs: number; reason: string; error: string;
}
function record(value: unknown): value is RecordValue {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function power(value: unknown): value is number { return finite(value) && value >= 0 && value <= 1e9; }
/** Allow one watt of rounding on a positive ceiling. An accepted stop must report exactly zero. */
function appliedLimitFitsRequest(requestedW: number, appliedW: number): boolean {
    return requestedW === 0 ? appliedW === 0 : appliedW <= requestedW + 1;
}
function code(value: unknown): string { return typeof value === 'string' && /^[A-Za-z0-9_.:-]{0,160}$/.test(value) ? value : ''; }
function timestamp(state: RecordValue): number {
    const value = Object.hasOwn(state, 'sourceTs') ? state.sourceTs : state.ts;
    return finite(value) && value > 0 ? value : 0;
}
function state(value: unknown, now: number, maxAgeMs: number): RecordValue | null {
    if (!record(value) || value.ack !== true || (value.q !== undefined && value.q !== 0)) return null;
    const ts = timestamp(value);
    return ts > 0 && ts <= now && now - ts <= maxAgeMs ? value : null;
}
/** Event-based connection flags may be unchanged, but must retain valid source metadata. */
export function ocppConnectionConfirmed(value: unknown, now: number): boolean {
    return state(value, now, Infinity)?.val === true;
}

/** Diagnostic only. Only the startup reset may mark a station as reconnecting.
 * A later disconnect or a missing/invalid signal ends that indication. */
export function ocppAwaitingReconnect(connection: unknown, reason: unknown, now: number): boolean {
    const socket = state(connection, now, 60000);
    const reset = state(reason, now, 60000);
    return socket?.val === false && reset?.val === 'adapter-restarted-awaiting-station'
        && timestamp(reset) >= timestamp(socket);
}

/** 0.4.0 interprets the input as chargeLimitType. 0.4.2 and 0.4.3 always take watts. */
export function legacyOcppUnitIsWatt(value: unknown, now: number): boolean {
    return state(value, now, Infinity)?.val === 'W';
}

export function ocppAliveSince(value: unknown, now: number): number {
    const alive = state(value, now, Infinity);
    return alive?.val === true && finite(alive.lc) && alive.lc > 0 && alive.lc <= timestamp(alive) ? alive.lc : 0;
}
/** Hosted workers heartbeat independently; a live Admin parent cannot authorize charging. */
export function resolveOcppRuntimeAlive(input: { hostedNamespace: boolean; marker: unknown; runtimeAlive: unknown; now: number }): {
    hosted: boolean; alive: boolean; state: RecordValue | null;
} {
    // Only a valid explicit false (confirmed migration rollback) permits external fallback.
    // Missing/invalid metadata on a present marker must never imply that rollback succeeded.
    const marker = state(input.marker, input.now, Infinity);
    const hosted = input.hostedNamespace || (input.marker !== null && input.marker !== undefined && marker?.val !== false);
    const markerValid = input.hostedNamespace || marker?.val === true;
    const heartbeat = markerValid ? state(input.runtimeAlive, input.now, 15000) : null;
    return { hosted, alive: hosted && heartbeat?.val === true, state: heartbeat };
}

function time(value: unknown): number {
    if (finite(value)) return value > 0 ? (value < 1e11 ? value * 1000 : value) : 0;
    if (typeof value !== 'string' || value.length > 40 || !/^\d{4}-\d\d-\d\dT/.test(value)) return 0;
    const result = Date.parse(value);
    return Number.isFinite(result) ? result : 0;
}
export function resolveOcppLimitFeedback(input: OcppFeedbackInput): OcppLimitFeedback {
    const { now } = input;
    const maxAge = input.maxAgeMs ?? 120000;
    const contract = input.atomic !== undefined && input.atomic !== null || input.session !== undefined && input.session !== null
        ? 'atomic' : input.appliedW !== undefined && input.appliedW !== null || input.valid !== undefined && input.valid !== null ? 'watts' : 'legacy';
    const invalid = (error: string): OcppLimitFeedback => ({ valid: false, contract, requestedW: null, appliedW: null, commandAtMs: 0, reason: '', error });
    if (!finite(now) || !finite(maxAge) || maxAge < 1 || maxAge > 300000) return invalid('OCPP_FEEDBACK_CLOCK');
    // Connection flags are event based. Their original timestamp must exist,
    // but their unchanged age does not invalidate an otherwise current response.
    if (state(input.connected, now, Infinity)?.val !== true || state(input.alive, now, Infinity)?.val !== true) return invalid('OCPP_FEEDBACK_OFFLINE');
    if (contract === 'atomic') {
        const snapshot = state(input.atomic, now, maxAge);
        const session = state(input.session, now, Infinity);
        if (!snapshot || !session || typeof snapshot.val !== 'string' || snapshot.val.length > 4096) return invalid('OCPP_FEEDBACK_UNAVAILABLE');
        let parsed: unknown;
        try { parsed = JSON.parse(snapshot.val); } catch { return invalid('OCPP_FEEDBACK_INVALID'); }
        if (!record(parsed) || parsed.schema !== 1 || typeof parsed.valid !== 'boolean' ||
            typeof parsed.sessionId !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(parsed.sessionId) || parsed.sessionId !== session.val ||
            !finite(parsed.updatedAtMs) || parsed.updatedAtMs > now || parsed.updatedAtMs < timestamp(session) ||
            now - parsed.updatedAtMs > maxAge || parsed.updatedAtMs > timestamp(snapshot)) return invalid('OCPP_FEEDBACK_SESSION');
        if (parsed.valid !== true) return invalid(code(parsed.error) || 'OCPP_PROFILE_UNCONFIRMED');
        if (!power(parsed.requestedW) || !power(parsed.appliedW) || !finite(parsed.appliedAtMs) ||
            parsed.appliedAtMs < timestamp(session) || parsed.appliedAtMs > parsed.updatedAtMs ||
            !appliedLimitFitsRequest(parsed.requestedW, parsed.appliedW)) return invalid('OCPP_FEEDBACK_INVALID');
        return { valid: true, contract, requestedW: parsed.requestedW, appliedW: parsed.appliedW,
            commandAtMs: parsed.appliedAtMs, reason: code(parsed.reason), error: '' };
    }
    const requested = state(input.requested, now, maxAge);
    const applied = state(contract === 'watts' ? input.appliedW : input.legacyApplied, now, maxAge);
    if (!requested || !applied || !power(requested.val) || !power(applied.val)) return invalid('OCPP_FEEDBACK_UNAVAILABLE');
    if (contract === 'watts') {
        const valid = state(input.valid, now, maxAge);
        // 0.4.2 publishes valid last. A partially updated tuple is not confirmed.
        if (!valid || valid.val !== true || timestamp(valid) < timestamp(requested) || timestamp(valid) < timestamp(applied)) return invalid('OCPP_PROFILE_UNCONFIRMED');
        if (!appliedLimitFitsRequest(requested.val, applied.val)) return invalid('OCPP_FEEDBACK_INVALID');
        return { valid: true, contract, requestedW: requested.val, appliedW: applied.val,
            commandAtMs: timestamp(applied), reason: code(state(input.reason, now, maxAge)?.val), error: '' };
    }
    const success = state(input.success, now, maxAge);
    const command = state(input.command, now, maxAge);
    const commandAt = time(state(input.commandAt, now, maxAge)?.val);
    // 0.4.0 omits the applied unit and reports the raw value in its configured wire unit.
    const unit = input.legacyUnit ?? input.configuredUnit;
    if ((unit != null || Object.hasOwn(input, 'configuredUnit')) && !legacyOcppUnitIsWatt(unit, now)) return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    if (input.legacyUnit == null && record(input.configuredUnit)) {
        const changed = input.configuredUnit.lc ?? timestamp(input.configuredUnit);
        if (!finite(changed) || changed <= 0 || changed > commandAt) return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    }
    if (command?.val !== 'SetChargingProfile' || success?.val !== true ||
        commandAt <= 0 || commandAt > now || now - commandAt > maxAge || state(input.error, now, maxAge)?.val) return invalid('OCPP_LEGACY_FEEDBACK_UNCONFIRMED');
    if (!appliedLimitFitsRequest(requested.val, applied.val)) return invalid('OCPP_FEEDBACK_INVALID');
    return { valid: true, contract, requestedW: requested.val, appliedW: applied.val, commandAtMs: commandAt,
        reason: code(state(input.reason, now, maxAge)?.val), error: '' };
}

/** The native 0.4.3 contract needs a fresh process lease, independent of a profile acknowledgement. */
export function ocppLeaseCapability(support: unknown, atomic: unknown, session: unknown, now: number): { required: boolean; supported: boolean; sessionId: string } {
    const required = support !== undefined && support !== null || atomic !== undefined && atomic !== null;
    const sessionId = state(session, now, Infinity)?.val;
    return { required, supported: state(support, now, Infinity)?.val === true && typeof sessionId === 'string'
        && /^[A-Za-z0-9_-]{16,128}$/.test(sessionId), sessionId: typeof sessionId === 'string' ? sessionId : '' };
}

/** A bounded renewal cache; successful local write is not a claim of physical or protocol acceptance. */
export class OcppControlLeases {
    private readonly renewed = new Map<string, { at: number; sessionId: string }>();
    async renew(input: { root: string; sessionId: string; required: boolean; supported: boolean; enabled: boolean;
        now: number; write: (untilMs: number) => Promise<boolean> }): Promise<boolean> {
        if (!input.required) return true;
        if (!input.supported || !input.enabled || !finite(input.now) || input.now <= 0) {
            this.renewed.delete(input.root); return false;
        }
        const last = this.renewed.get(input.root);
        if (last && last.sessionId === input.sessionId && input.now >= last.at && input.now - last.at < 5000) return true;
        this.renewed.delete(input.root);
        if (this.renewed.size >= 128) return false;
        try {
            if (await input.write(input.now + 15000) !== true) return false;
        } catch { return false; }
        this.renewed.set(input.root, { at: input.now, sessionId: input.sessionId });
        return true;
    }
}
