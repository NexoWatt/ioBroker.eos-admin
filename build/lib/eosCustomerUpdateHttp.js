"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerEosCustomerUpdateRoutes = registerEosCustomerUpdateRoutes;
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Stellt den EOS-Updateweg für angemeldete Benutzer und die getrennte Systemwartung nur für Administratoren bereit.
 * Daten und Wirkung: Prüft Ursprung, aktuelle Sitzung, Erstpasswort und CSRF; nimmt ausschließlich Version oder vorbereiteten Plan entgegen, keine Befehle oder URLs.
 * Bei Änderungen: Alle Rollen, Sitzungsentzug während Vorbereitung und Start sowie unbekannte JSON-Felder negativ testen; die allgemeinen ioBroker-Rechte bleiben unverändert.
 */
const node_crypto_1 = require("node:crypto");
const express_1 = require("express");
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function registerEosCustomerUpdateRoutes(app, options) {
    const prefix = '/api/eos-update';
    const requestedTimeout = options.responseTimeoutMs;
    const timeoutMs = typeof requestedTimeout === 'number' && Number.isFinite(requestedTimeout) && requestedTimeout > 0
        ? Math.min(20000, requestedTimeout)
        : 20000;
    const parseJson = (0, express_1.json)({ limit: '1kb', strict: true });
    let pending = 0;
    async function accessBinding(req, scope) {
        if (!options.requestAllowed(req) || (scope !== 'status' && !options.csrfAllowed(req))) {
            return null;
        }
        const access = await options.access(req);
        if (!record(access) || access.authenticated !== true || access.mustChangePassword !== false) {
            return null;
        }
        if (scope !== 'system') {
            return access.role === 'admin' || access.role === 'installer' || access.role === 'customer' ? scope : null;
        }
        // Only the verified session family may confirm its plan, including after an OAuth refresh.
        if (access.role !== 'admin' ||
            access.kiosk === true ||
            typeof access.sessionKey !== 'string' ||
            !/^[a-f0-9]{48}$/.test(access.sessionKey) ||
            typeof access.userId !== 'string' ||
            !access.userId ||
            access.userId.length > 512) {
            return null;
        }
        return (0, node_crypto_1.createHash)('sha256')
            .update('eos-system-update:')
            .update(access.sessionKey)
            .update(access.userId)
            .digest('hex');
    }
    function replyError(res, error) {
        if (res.headersSent || res.destroyed) {
            return;
        }
        const code = error instanceof Error && /^(?:EOS_)?UPDATE_[A-Z0-9_]{1,80}$/.test(error.message)
            ? error.message
            : 'UPDATE_UNAVAILABLE';
        res.status(/AUTH|SESSION/.test(code) ? 403 : /BUSY|CHANGED|PLAN|CONFLICT|EXPIRED/.test(code) ? 409 : 503).json({
            error: code,
        });
    }
    function perform(req, res, scope, operation) {
        res.setHeader('Cache-Control', 'no-store');
        if (pending >= 8) {
            res.status(429).json({ error: 'UPDATE_BUSY' });
            return;
        }
        pending++;
        let alive = true;
        const cancellation = new AbortController();
        const close = () => {
            alive = false;
            cancellation.abort();
        };
        res.once('close', close);
        const timer = setTimeout(() => {
            alive = false;
            if (!res.headersSent && !res.destroyed) {
                res.status(504).json({ error: 'UPDATE_TIMEOUT' });
            }
            cancellation.abort();
        }, timeoutMs);
        timer.unref();
        const readBinding = async () => {
            if (!alive || res.destroyed || res.writableEnded) {
                return null;
            }
            const binding = await accessBinding(req, scope);
            // A session-store read can settle after timeout or disconnect. It
            // must not restore the authority lost by this particular request.
            return alive && !res.destroyed && !res.writableEnded ? binding : null;
        };
        void (async () => {
            const binding = await readBinding();
            if (!binding) {
                if (alive) {
                    replyError(res, new Error('UPDATE_AUTH'));
                }
                return;
            }
            await operation(async () => (await readBinding()) === binding, cancellation.signal, binding);
        })()
            .catch((error) => {
            if (alive) {
                replyError(res, error);
            }
        })
            .finally(() => {
            alive = false;
            cancellation.abort();
            clearTimeout(timer);
            res.off('close', close);
            // Do not release admission on timeout: uncancellable pending DB
            // work keeps its slot until it actually finishes.
            pending--;
        });
    }
    function bodyAllowed(req, res, cancelled) {
        return new Promise(resolve => {
            let settled = false;
            const cancel = () => {
                if (settled) {
                    return;
                }
                settled = true;
                // Unlike a DB commit, an incomplete request body is cancellable.
                // Close its transport after the timeout response was flushed.
                if (!req.complete && !req.destroyed) {
                    if (res.writableFinished || res.destroyed) {
                        req.destroy();
                    }
                    else {
                        res.once('finish', () => req.destroy());
                    }
                }
                resolve(false);
            };
            const finish = (allowed) => {
                if (settled) {
                    return;
                }
                settled = true;
                cancelled.removeEventListener('abort', cancel);
                resolve(allowed);
            };
            if (cancelled.aborted) {
                cancel();
                return;
            }
            cancelled.addEventListener('abort', cancel, { once: true });
            parseJson(req, res, (error) => {
                if (settled) {
                    return;
                }
                if (error) {
                    if (!res.headersSent && !res.destroyed) {
                        res.status(record(error) && error.type === 'entity.too.large' ? 413 : 400).json({
                            error: 'UPDATE_REQUEST',
                        });
                    }
                    finish(false);
                }
                else {
                    finish(true);
                }
            });
        });
    }
    app.get(`${prefix}/status`, (req, res) => {
        perform(req, res, 'status', async (authorize) => {
            const result = await options.service.status();
            if (!(await authorize())) {
                replyError(res, new Error('UPDATE_AUTH'));
                return;
            }
            res.json(result);
        });
    });
    for (const action of ['check', 'prepare', 'start', 'system/check', 'system/start']) {
        const systemAction = action === 'system/check' || action === 'system/start';
        app.post(`${prefix}/${action}`, (req, res) => {
            perform(req, res, systemAction ? 'system' : 'adapter', async (authorize, cancelled, binding) => {
                if (!(await bodyAllowed(req, res, cancelled))) {
                    return;
                }
                if (!(await authorize())) {
                    replyError(res, new Error('UPDATE_AUTH'));
                    return;
                }
                const body = req.body;
                const keys = action === 'check' || action === 'system/check'
                    ? []
                    : action === 'prepare'
                        ? ['version']
                        : ['planId', 'confirm'];
                if (!record(body) ||
                    (systemAction && req.originalUrl.includes('?')) ||
                    Object.keys(body).length !== keys.length ||
                    Object.keys(body).some(key => !keys.includes(key))) {
                    res.status(400).json({ error: 'UPDATE_REQUEST' });
                    return;
                }
                let result;
                if (systemAction) {
                    if (!options.system) {
                        throw new Error('UPDATE_UNAVAILABLE');
                    }
                    if (action === 'system/check') {
                        result = await options.system.check(authorize, cancelled, binding);
                    }
                    else if (body.confirm === true &&
                        typeof body.planId === 'string' &&
                        /^[a-f0-9]{48}$/.test(body.planId)) {
                        result = await options.system.start(body.planId, authorize, cancelled, binding);
                    }
                    else {
                        res.status(400).json({ error: 'UPDATE_REQUEST' });
                        return;
                    }
                }
                else if (action === 'check') {
                    result = await options.service.check();
                }
                else if (action === 'prepare' &&
                    typeof body.version === 'string' &&
                    /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(body.version)) {
                    result = await options.service.prepare(body.version, authorize);
                }
                else if (action === 'start' &&
                    body.confirm === true &&
                    typeof body.planId === 'string' &&
                    /^[a-zA-Z0-9_-]{16,128}$/.test(body.planId)) {
                    result = await options.service.start(body.planId, authorize);
                }
                else {
                    res.status(400).json({ error: 'UPDATE_REQUEST' });
                    return;
                }
                if (!(await authorize())) {
                    replyError(res, new Error('UPDATE_AUTH'));
                    return;
                }
                res.json(result);
            });
        });
    }
}
//# sourceMappingURL=eosCustomerUpdateHttp.js.map