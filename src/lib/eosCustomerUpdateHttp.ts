/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Stellt den EOS-Updateweg für angemeldete Benutzer und die getrennte Systemwartung nur für Administratoren bereit.
 * Daten und Wirkung: Prüft Ursprung, aktuelle Sitzung, Erstpasswort und CSRF; nimmt ausschließlich Version oder vorbereiteten Plan entgegen, keine Befehle oder URLs.
 * Bei Änderungen: Alle Rollen, Sitzungsentzug während Vorbereitung und Start sowie unbekannte JSON-Felder negativ testen; die allgemeinen ioBroker-Rechte bleiben unverändert.
 */
import { createHash } from 'node:crypto';
import { json, type Express, type Request, type Response } from 'express';
import type { EosCustomerUpdates } from './eosCustomerUpdates';
import type { SystemSelection } from './eosAptInventory';
import type { ApprovalProof, SystemSummary } from './eosSystemUpdates';
interface UpdateHttpOptions {
    service: Pick<EosCustomerUpdates, 'status' | 'check' | 'prepare' | 'start'>;
    system?: {
        summary?(): SystemSummary;
        challenge?(
            purpose: 'install' | 'refresh',
            planId: string | null,
            authorize: () => Promise<boolean>,
            signal: AbortSignal,
            binding: string,
        ): Promise<unknown>;
        refresh?(
            authorize: () => Promise<boolean>,
            signal: AbortSignal,
            binding: string,
            proof?: ApprovalProof,
        ): Promise<unknown>;
        check(
            authorize: () => Promise<boolean>,
            signal: AbortSignal,
            binding: string,
            selection: SystemSelection,
        ): Promise<unknown>;
        start(
            planId: string,
            authorize: () => Promise<boolean>,
            signal: AbortSignal,
            binding: string,
            proof?: ApprovalProof,
        ): Promise<unknown>;
    };
    requestAllowed(req: Request): boolean;
    csrfAllowed(req: Request): boolean;
    access(req: Request): Promise<unknown>;
    /** Internal test/deployment deadline only; never taken from request data. */
    responseTimeoutMs?: number;
}
type Data = Record<string, unknown>;
type UpdateScope = 'status' | 'adapter' | 'system';
const record = (value: unknown): value is Data => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (data: Data, key: string): boolean => Object.prototype.hasOwnProperty.call(data, key);
const validPlan = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{48}$/.test(id);
function validProof(value: unknown): value is ApprovalProof {
    return (
        record(value) &&
        Object.keys(value).length === 2 &&
        own(value, 'nonce') &&
        own(value, 'signature') &&
        typeof value.nonce === 'string' &&
        /^[0-9a-f]{64}$/.test(value.nonce) &&
        typeof value.signature === 'string' &&
        /^[0-9a-f]{128}$/.test(value.signature)
    );
}
export function registerEosCustomerUpdateRoutes(app: Express, options: UpdateHttpOptions): void {
    const prefix = '/api/eos-update';
    const requestedTimeout = options.responseTimeoutMs;
    const timeoutMs =
        typeof requestedTimeout === 'number' && Number.isFinite(requestedTimeout) && requestedTimeout > 0
            ? Math.min(20000, requestedTimeout)
            : 20000;
    const parseJson = json({ limit: '1kb', strict: true });
    let pending = 0;
    async function accessBinding(req: Request, scope: UpdateScope): Promise<string | null> {
        if (!options.requestAllowed(req) || (scope !== 'status' && !options.csrfAllowed(req))) {
            return null;
        }
        const access = await options.access(req);
        if (!record(access) || access.authenticated !== true || access.mustChangePassword !== false) {
            return null;
        }
        if (scope === 'status' && access.kiosk === true) {
            return access.role === 'admin' || access.role === 'installer' || access.role === 'customer'
                ? 'kiosk'
                : null;
        }
        if (scope !== 'system') {
            return access.role === 'admin' || access.role === 'installer' || access.role === 'customer' ? scope : null;
        }
        // Only the verified session family may confirm its plan, including after an OAuth refresh.
        if (
            access.role !== 'admin' ||
            access.kiosk === true ||
            typeof access.sessionKey !== 'string' ||
            !/^[a-f0-9]{48}$/.test(access.sessionKey) ||
            typeof access.userId !== 'string' ||
            !access.userId ||
            access.userId.length > 512
        ) {
            return null;
        }
        return createHash('sha256')
            .update('eos-system-update:')
            .update(access.sessionKey)
            .update(access.userId)
            .digest('hex');
    }
    function replyError(res: Response, error: unknown): void {
        if (res.headersSent || res.destroyed) {
            return;
        }
        const code =
            error instanceof Error && /^(?:EOS_)?UPDATE_[A-Z0-9_]{1,80}$/.test(error.message)
                ? error.message
                : 'UPDATE_UNAVAILABLE';
        res.status(/AUTH|SESSION/.test(code) ? 403 : /BUSY|CHANGED|PLAN|CONFLICT|EXPIRED/.test(code) ? 409 : 503).json({
            error: code,
        });
    }
    function perform(
        req: Request,
        res: Response,
        scope: UpdateScope,
        operation: (authorize: () => Promise<boolean>, cancelled: AbortSignal, binding: string) => Promise<void>,
    ): void {
        res.setHeader('Cache-Control', 'no-store');
        if (pending >= 8) {
            res.status(429).json({ error: 'UPDATE_BUSY' });
            return;
        }
        pending++;
        let alive = true;
        const cancellation = new AbortController();
        const close = (): void => {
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
        const readBinding = async (): Promise<string | null> => {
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
            .catch((error: unknown) => {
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
    function bodyAllowed(req: Request, res: Response, cancelled: AbortSignal): Promise<boolean> {
        return new Promise(resolve => {
            let settled = false;
            const cancel = (): void => {
                if (settled) {
                    return;
                }
                settled = true;
                // Unlike a DB commit, an incomplete request body is cancellable.
                // Close its transport after the timeout response was flushed.
                if (!req.complete && !req.destroyed) {
                    if (res.writableFinished || res.destroyed) {
                        req.destroy();
                    } else {
                        res.once('finish', () => req.destroy());
                    }
                }
                resolve(false);
            };
            const finish = (allowed: boolean): void => {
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
            parseJson(req, res, (error?: unknown) => {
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
                } else {
                    finish(true);
                }
            });
        });
    }
    app.get(`${prefix}/status`, (req, res): void => {
        perform(req, res, 'status', async (authorize, _signal, binding) => {
            const result = await options.service.status();
            if (!(await authorize())) {
                replyError(res, new Error('UPDATE_AUTH'));
                return;
            }
            // A summary is deliberately independent of the administrator's install plan.
            if (binding === 'status' && options.system?.summary) {
                res.json({ ...result, systemSummary: options.system.summary() });
            } else {
                res.json(result);
            }
        });
    });
    for (const action of [
        'check',
        'prepare',
        'start',
        'system/check',
        'system/start',
        'system/refresh',
        'system/challenge',
    ] as const) {
        const systemAction = action.startsWith('system/');
        app.post(`${prefix}/${action}`, (req: Request, res: Response): void => {
            perform(req, res, systemAction ? 'system' : 'adapter', async (authorize, cancelled, binding) => {
                if (!(await bodyAllowed(req, res, cancelled))) {
                    return;
                }
                if (!(await authorize())) {
                    replyError(res, new Error('UPDATE_AUTH'));
                    return;
                }
                const body: unknown = req.body;
                if (!record(body) || (systemAction && req.originalUrl.includes('?'))) {
                    res.status(400).json({ error: 'UPDATE_REQUEST' });
                    return;
                }
                const hasSelection = action === 'system/check' && own(body, 'selection');
                const keys: string[] = {
                    check: [],
                    prepare: ['version'],
                    start: ['planId', 'confirm'],
                    'system/check': hasSelection ? ['selection'] : [],
                    'system/challenge': body.action === 'install' ? ['action', 'planId'] : ['action'],
                    'system/refresh': ['confirm'],
                    'system/start': ['planId', 'confirm'],
                }[action];
                let proof: ApprovalProof | undefined;
                if ((action === 'system/refresh' || action === 'system/start') && own(body, 'proof')) {
                    if (!validProof(body.proof) || !req.headers.origin?.startsWith('https://')) {
                        res.status(400).json({ error: 'UPDATE_REQUEST' });
                        return;
                    }
                    keys.push('proof');
                    proof = { nonce: body.proof.nonce, signature: body.proof.signature };
                }
                if (Object.keys(body).length !== keys.length || keys.some(key => !own(body, key))) {
                    res.status(400).json({ error: 'UPDATE_REQUEST' });
                    return;
                }
                let result: unknown;
                if (systemAction) {
                    if (!options.system) {
                        throw new Error('UPDATE_UNAVAILABLE');
                    }
                    if (action === 'system/challenge') {
                        if (body.action !== 'refresh' && !(body.action === 'install' && validPlan(body.planId))) {
                            res.status(400).json({ error: 'UPDATE_REQUEST' });
                            return;
                        }
                        if (!options.system.challenge) {
                            throw new Error('UPDATE_UNAVAILABLE');
                        }
                        result = await options.system.challenge(
                            body.action,
                            validPlan(body.planId) ? body.planId : null,
                            authorize,
                            cancelled,
                            binding,
                        );
                    } else if (action === 'system/refresh') {
                        if (body.confirm !== true) {
                            res.status(400).json({ error: 'UPDATE_REQUEST' });
                            return;
                        }
                        if (!options.system.refresh) {
                            throw new Error('UPDATE_UNAVAILABLE');
                        }
                        result = await options.system.refresh(authorize, cancelled, binding, proof);
                    } else if (action === 'system/check') {
                        const selection = hasSelection ? body.selection : 'all';
                        if (
                            selection !== 'all' &&
                            selection !== 'node' &&
                            selection !== 'security' &&
                            selection !== 'npm'
                        ) {
                            res.status(400).json({ error: 'UPDATE_REQUEST' });
                            return;
                        }
                        result = await options.system.check(authorize, cancelled, binding, selection);
                    } else if (action === 'system/start' && body.confirm === true && validPlan(body.planId)) {
                        result = await options.system.start(body.planId, authorize, cancelled, binding, proof);
                    } else {
                        res.status(400).json({ error: 'UPDATE_REQUEST' });
                        return;
                    }
                } else if (action === 'check') {
                    result = await options.service.check();
                } else if (
                    action === 'prepare' &&
                    typeof body.version === 'string' &&
                    /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(body.version)
                ) {
                    result = await options.service.prepare(body.version, authorize);
                } else if (
                    action === 'start' &&
                    body.confirm === true &&
                    typeof body.planId === 'string' &&
                    /^[a-zA-Z0-9_-]{16,128}$/.test(body.planId)
                ) {
                    result = await options.service.start(body.planId, authorize);
                } else {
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
