/* Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
'use strict';
// @ts-check
const { randomUUID } = require('node:crypto');
const { EosModuleConfigStore } = require('./eosModuleConfigStore');
/** @typedef {'ui'|'ems'|'devices'|'eebus'|'backup'|'ocpp'} ProcessId */
/** @typedef {'enable'|'disable'|'restart'} Action */
/** @typedef {Record<ProcessId, boolean>} Activation */
/** @typedef {{enabled:boolean,canEnable:boolean,canDisable:boolean,canRestart:boolean,busy:boolean,reason:string,operationReason:string,revision:string}} ControlView */
/** @typedef {{namespace:string,config:Record<string,unknown>,encrypt:(text:string)=>string,decrypt:(text:string)=>string,getForeignObjectAsync:(id:string)=>Promise<unknown>,setForeignObjectAsync:(id:string,value:unknown)=>Promise<unknown>,eosMigration?:{manualPending?:unknown,allowsStartup:(scope?:ProcessId)=>boolean,status?:()=>unknown},eosOwnership?:{canWrite:(scope?:ProcessId)=>boolean},eosLicenseService?:{statusView:()=>unknown,allowsEmbeddedModule?:(id:string)=>boolean},log:{warn:(code:string)=>void}}} Owner */
/** @typedef {{mutation?:boolean,configurationSavePromise?:Promise<unknown>|null,view:(id:string)=>Promise<unknown>,enableProcessModule:(id:string)=>Promise<void>,controlProcess:(id:string,action:'stop'|'start')=>Promise<void>}} Host */
/** @typedef {{pause:()=>Promise<void>,resume:()=>Promise<void>,pauseEms:()=>Promise<void>,resumeEms:()=>Promise<void>,status:()=>Record<string,unknown>}} Runtime */
const LEGACY_IDS = /** @type {const} */ (['ui', 'devices', 'eebus', 'backup', 'ocpp']);
const IDS = /** @type {const} */ ([...LEGACY_IDS, 'ems']);
/** @param {unknown} value @returns {Record<string,unknown>} */
function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) ? /** @type {Record<string,unknown>} */ (value) : {}; }
/** @param {string} code */
const fail = code => Object.assign(new Error(code), { code });
/** @param {unknown} error */
function code(error) { const value = record(error).code; return typeof value === 'string' && /^(?:EOS|EEBUS)_[A-Z0-9_]{1,72}$/.test(value) ? value : 'EOS_RUNTIME_CONTROL_FAILED'; }
/** @returns {Activation} */
const defaults = () => ({ ui: true, ems: true, devices: true, eebus: true, backup: true, ocpp: true });
/** Decode the durable process intent identically during startup and update verification.
 * @param {unknown} value @param {unknown} standbyValue
 * @returns {{enabled:Activation,standbyModules:ProcessId[]}}
 */
function readRuntimeIntent(value, standbyValue) {
    const data = record(value);
    const enabled = record(data.enabled);
    const ids = data.v === 1 ? LEGACY_IDS : IDS;
    if ((data.v !== 1 && data.v !== 2) || Object.keys(data).some(key => !['v', 'enabled'].includes(key)) ||
        Object.keys(enabled).length !== ids.length ||
        ids.some(id => !Object.hasOwn(enabled, id) || typeof enabled[id] !== 'boolean')) {
        throw fail('EOS_RUNTIME_CONFIG_INVALID');
    }
    const result = defaults();
    for (const id of ids)
        result[id] = enabled[id] === true;
    // Prior to separate switches the UI pause also governed EMS regulation.
    if (data.v === 1)
        result.ems = result.ui;
    const standby = standbyValue ?? [];
    if (!Array.isArray(standby) || standby.length > 4 || new Set(standby).size !== standby.length ||
        standby.some(id => !['devices', 'eebus', 'backup', 'ocpp'].includes(id) || enabled[id] !== true)) {
        throw fail('EOS_RUNTIME_CONFIG_INVALID');
    }
    return { enabled: result, standbyModules: [...standby].sort() };
}
/** @template T @param {Promise<T>} operation @param {number} timeout @returns {Promise<T>} */
async function readWithin(operation, timeout) {
    /** @type {ReturnType<typeof setTimeout>|undefined} */ let timer;
    try {
        return await Promise.race([operation, new Promise((_, reject) => {
                timer = setTimeout(() => reject(fail('EOS_RUNTIME_CONFIG_TIMEOUT')), timeout);
            })]);
    }
    finally {
        clearTimeout(timer);
    }
}
/** A persisted process pause is independent of device settings and migration targets.
 * Only one accepted transaction can exist; an HTTP disconnect never releases its lock.
 */
class EosRuntimeControl {
    /** @param {{owner:Owner,host:Host,runtime:Runtime,readTimeoutMs?:number}} options */
    constructor({ owner, host, runtime, readTimeoutMs = 5000 }) {
        this.owner = owner;
        this.host = host;
        this.runtime = runtime;
        this.store = new EosModuleConfigStore(owner, { moduleIds: ['runtime'] });
        this.enabled = defaults();
        /** @type {Set<ProcessId>} */ this.standbyModules = new Set();
        /** @type {string} */ this.revision = randomUUID();
        this.ready = false;
        this.closed = false;
        this.error = '';
        this.readTimeoutMs = Math.max(1, Math.min(5000, readTimeoutMs));
        /** @type {Promise<void>|null} */ this.loading = null;
        /** @type {Promise<void>|null} */ this.pending = null;
        /** @type {ProcessId|null} */ this.target = null;
        /** @type {Set<ProcessId>} */ this.inhibited = new Set();
        /** @type {Set<ProcessId>} */ this.stopFailures = new Set();
        /** @type {Partial<Record<ProcessId,string>>} */ this.errors = {};
    }
    /** Read once before either hosted runtime is allowed to start.
     * @param {{enabled:Activation,standbyModules:readonly string[]}|null} [beforeUpdate]
     * @returns {Promise<void>} */
    initialize(beforeUpdate = null) {
        if (this.loading)
            return this.loading;
        this.loading = (async () => {
            try {
                const envelope = await readWithin(this.store.load('runtime'), this.readTimeoutMs);
                if (this.closed)
                    return;
                if (envelope) {
                    const intent = readRuntimeIntent(JSON.parse(this.owner.decrypt(envelope.encrypted)), envelope.standbyModules);
                    this.enabled = intent.enabled;
                    this.standbyModules = new Set(intent.standbyModules);
                }
                if (beforeUpdate) {
                    // A known pause must not turn into a start on this boot just
                    // because the database lost an object during installation.
                    // Always honor stronger current restrictions, too.
                    for (const id of IDS) {
                        if (!beforeUpdate.enabled[id])
                            this.enabled[id] = false;
                        if (!this.enabled[id])
                            this.standbyModules.delete(id);
                        else if (beforeUpdate.standbyModules.includes(id))
                            this.standbyModules.add(id);
                    }
                }
                this.revision = this.store.revisions.get('runtime') || this.revision;
                this.ready = true;
            }
            catch (error) {
                this.error = code(error);
                this.owner.log.warn(`EOS_RUNTIME_CONFIGURATION_UNAVAILABLE: ${this.error}`);
            }
        })();
        return this.loading;
    }
    /** @param {string} id */
    isEnabled(id) {
        return this.ready && !this.closed && IDS.some(value => value === id) &&
            this.enabled[ /** @type {ProcessId} */(id)] && !this.inhibited.has(/** @type {ProcessId} */ (id));
    }
    /** Saved process switch, distinct from temporary write fences during a restart. @param {string} id */
    dashboardIntent(id) {
        const key = /** @type {ProcessId} */ (id);
        const enabled = this.ready && !this.closed && this.target !== key && IDS.includes(key) ? this.enabled[key] : null;
        return { enabled, error: this.stopFailures.has(key) ? 'EOS_RUNTIME_STOP_UNCONFIRMED' : this.errors[key] || '' };
    }
    /** @param {ProcessId} id @param {boolean} configured */
    startReason(id, configured) {
        if (!this.ready || this.closed)
            return this.error || 'EOS_RUNTIME_NOT_READY';
        if (this.stopFailures.has(id))
            return this.errors[id] || 'EOS_RUNTIME_STOP_UNCONFIRMED';
        const license = record(this.owner.eosLicenseService?.statusView());
        if (license.valid !== true || license.coreEnabled !== true ||
            (id !== 'ui' && id !== 'ems' && this.owner.eosLicenseService?.allowsEmbeddedModule?.(id) !== true))
            return 'EOS_RUNTIME_LICENSE_REQUIRED';
        if (!configured)
            return 'EOS_RUNTIME_MODULE_DISABLED';
        return '';
    }
    /** @param {string} id */
    standbyRequested(id) { return this.ready && this.standbyModules.has(/** @type {ProcessId} */ (id)); }
    /** @param {ProcessId} id */
    operationReason(id) {
        if (this.owner.eosMigration?.allowsStartup(id) === false)
            return 'EOS_RUNTIME_MIGRATION_BLOCKED';
        if (this.owner.eosOwnership?.canWrite(id) !== true)
            return 'EOS_RUNTIME_OWNERSHIP_REQUIRED';
        return '';
    }
    /** This projection is the complete public control contract. @param {string} id @param {boolean} configured @returns {ControlView|undefined} */
    view(id, configured = true) {
        if (!IDS.some(value => value === id))
            return undefined;
        const key = /** @type {ProcessId} */ (id);
        const ready = this.ready && !this.closed;
        const busy = this.pending !== null;
        const enabled = this.enabled[key];
        // Enabling a module is one operation, even when its process permission
        // was already on. A saved module-off flag is not an admission failure.
        const blocker = this.startReason(key, true);
        const operationReason = this.operationReason(key);
        const standby = this.standbyRequested(key);
        return { enabled, revision: this.revision, busy,
            canEnable: ready && !busy && (!enabled || (!configured && (!standby || !operationReason))) && !blocker,
            canDisable: ready && !busy && enabled,
            canRestart: ready && !busy && enabled && (configured || standby) && !blocker,
            operationReason, reason: blocker || this.errors[key] || (!enabled ? 'EOS_RUNTIME_DISABLED' : !configured && !standby ? 'EOS_RUNTIME_MODULE_DISABLED' : '') };
    }
    /** Exact actions only; no arbitrary process IDs, commands or configuration are accepted.
     * @param {unknown} id @param {unknown} action @param {unknown} revision
     */
    request(id, action, revision) {
        if (this.owner.eosMigration?.manualPending)
            throw fail('EOS_RUNTIME_BUSY');
        if (typeof id !== 'string' || !IDS.some(value => value === id))
            throw fail('EOS_RUNTIME_PROCESS_INVALID');
        if (!['enable', 'disable', 'restart'].includes(String(action)) || typeof action !== 'string')
            throw fail('EOS_RUNTIME_ACTION_INVALID');
        if (!this.ready || this.closed)
            throw fail(this.error || 'EOS_RUNTIME_NOT_READY');
        if (this.pending || this.host.mutation || this.host.configurationSavePromise)
            throw fail('EOS_RUNTIME_BUSY');
        if (typeof revision !== 'string' || revision !== this.revision)
            throw fail('EOS_RUNTIME_CONFIG_CONFLICT');
        const key = /** @type {ProcessId} */ (id);
        const operation = /** @type {Action} */ (action);
        if (operation !== 'disable') {
            const reason = this.startReason(key, true);
            if (reason)
                throw fail(reason);
        }
        if (operation === 'restart' && !this.enabled[key])
            throw fail('EOS_RUNTIME_DISABLED');
        this.target = key;
        delete this.errors[key];
        const pending = this.apply(key, operation).catch(error => {
            this.errors[key] = code(error);
            this.owner.log.warn(`EOS_RUNTIME_CONTROL_FAILED: ${key}; ${this.errors[key]}`);
        }).finally(() => { if (this.pending === pending) {
            this.pending = null;
            this.target = null;
        } });
        this.pending = pending;
        return { ok: true, accepted: true };
    }
    assertOpen() { if (this.closed)
        throw fail('EOS_RUNTIME_STOPPED'); }
    /** The durable pause is committed before shutdown. Only a confirmed stop may persist a new enable.
     * @param {ProcessId} id @param {boolean} enabled
     */
    async persist(id, enabled, standby = false) {
        this.assertOpen();
        const next = { ...this.enabled, [id]: enabled };
        const plaintext = JSON.stringify({ v: 2, enabled: next });
        const standbyModules = new Set(this.standbyModules);
        if (standby && enabled)
            standbyModules.add(id);
        else
            standbyModules.delete(id);
        const encrypted = this.owner.encrypt(plaintext);
        if (!encrypted || encrypted === plaintext)
            throw fail('EOS_RUNTIME_ENCRYPTION');
        await this.store.save('runtime', { v: 1, encrypted, ...(standbyModules.size ? { standbyModules: [...standbyModules] } : {}) }, () => !this.closed);
        this.assertOpen();
        this.enabled = next;
        this.standbyModules = standbyModules;
        this.revision = this.store.revisions.get('runtime') || this.revision;
    }
    /** @param {ProcessId} id @param {Action} action */
    async apply(id, action) {
        // Yield once so the transaction owns its lock before any synchronous completion.
        await Promise.resolve();
        this.assertOpen();
        let configure = false;
        let standby = false;
        if (action !== 'disable' && id !== 'ui' && id !== 'ems') {
            const view = record(await this.host.view(id));
            this.assertOpen();
            configure = record(view.config).enabled !== true;
            const reason = this.startReason(id, action === 'enable' || !configure || this.standbyRequested(id));
            if (reason)
                throw fail(reason);
        }
        await this.persist(id, false);
        this.inhibited.add(id);
        try {
            if (id === 'ui')
                await this.runtime.pause();
            else if (id === 'ems')
                await this.runtime.pauseEms();
            else
                await this.host.controlProcess(id, 'stop');
        }
        catch (error) {
            // Stop implementations retain their failed drain fence for this owner
            // lifecycle. Do not offer an activation that they cannot safely admit.
            this.stopFailures.add(id);
            throw error;
        }
        this.assertOpen();
        if (action === 'disable') {
            this.inhibited.delete(id);
            return;
        }
        if (configure) {
            // The host commits only enabled:true against its complete current
            // configuration. Keep the durable process pause until that actual
            // commit (including a slow database write) has settled.
            standby = this.operationReason(id) !== '' || action === 'restart';
            if (!standby) {
                try {
                    await this.host.enableProcessModule(id);
                }
                catch (error) {
                    if (!['EOS_MODULE_LEGACY_RUNNING', 'EOS_MODULE_MIGRATION_BLOCKED', 'EOS_RUNTIME_OWNERSHIP_REQUIRED',
                        'EOS_MODULE_OWNERSHIP_UNAVAILABLE'].includes(code(error)))
                        throw error;
                    // The host rejected physical enablement before committing the module settings.
                    standby = true;
                }
            }
            this.assertOpen();
        }
        const reason = this.startReason(id, true);
        if (reason)
            throw fail(reason);
        await this.persist(id, true, standby);
        this.inhibited.delete(id);
        if (id === 'ui')
            await this.runtime.resume();
        else if (id === 'ems')
            await this.runtime.resumeEms();
        else
            await this.host.controlProcess(id, 'start');
        this.assertOpen();
    }
    /** Await the accepted transaction, including an already-issued storage write. @returns {Promise<void>} */
    async whenIdle() { await this.pending; }
    /** Revoke immediately, then drain an accepted mutation before owner shutdown. @returns {Promise<void>} */
    close() { this.closed = true; return this.whenIdle(); }
}
module.exports = { EosRuntimeControl, readRuntimeIntent };
//# sourceMappingURL=eosRuntimeControl.js.map