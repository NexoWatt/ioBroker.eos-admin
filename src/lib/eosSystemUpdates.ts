/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Einmalige, sitzungsgebundene APT-Vorschau. Der Browser liefert weder Paketnamen noch Befehle.
 * Erst nach zweiter Simulation und aktueller Adminprüfung erhält der lokale Client die Bestätigung.
 * Die Rechteentscheidung bleibt bei PackageKit. Kein sudo, kein Host-Neustart, kein Wiederholen.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { inspectApt, type Inventory, type SystemPackage } from './eosAptInventory';

type Authorize = () => Promise<boolean>;
type Denial = 'MANUAL_REVIEW' | 'NO_INSTALLER' | 'CHECK_FAILED';
type Completion = 'SUCCESS' | 'FAILED' | 'UNKNOWN';
type Reply = Denial | 'READY' | { completion: Promise<Completion> };
type Bridge = (packages: SystemPackage[], signal: AbortSignal, authorize?: Authorize) => Promise<Reply>;
interface Plan {
    id: string;
    binding: string;
    inventory: string;
    expiresAt: number;
    deadline: number;
}
interface Options {
    permitted: Authorize;
    log: (event: string) => void;
    // Test doubles are supplied only in isolated tests, never through an HTTP or adapter option.
    inspect?: typeof inspectApt;
    bridge?: Bridge;
}
const lifetime = 5 * 60 * 1000;

/** One local, noninteractive PackageKit client with a bounded two-line response. */
export const runPackageKit: Bridge = (packages, signal, authorize) => {
    if (signal.aborted || process.platform !== 'linux' || !process.getuid || process.getuid() === 0) {
        return Promise.resolve('NO_INSTALLER');
    }
    return new Promise<Reply>((resolve, reject) => {
        const client = spawn('/usr/bin/python3', ['-I', '-B', join(__dirname, '../../deploy/eos-packagekit.py')], {
            stdio: ['pipe', 'pipe', 'ignore'],
            shell: false,
            cwd: '/',
            env: { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8', HOME: '/' },
        });
        let line = '';
        let ready = false;
        let sent = false;
        let closed = false;
        let finish: (value: Completion) => void = () => undefined;
        const completion = new Promise<Completion>(done => {
            finish = done;
        });
        const stop = (): void => {
            if (!closed) {
                closed = true;
                client.stdin.destroy();
                client.kill('SIGKILL');
            }
        };
        const abort = (): void => {
            if (!sent) {
                stop();
            }
        };
        let timer = setTimeout(stop, 10500);
        timer.unref();
        signal.addEventListener('abort', abort, { once: true });
        client.once('error', stop);
        client.stdin.on('error', stop);
        client.stdout.on('error', stop);
        client.once('close', code => {
            closed = true;
            clearTimeout(timer);
            signal.removeEventListener('abort', abort);
            if (sent) {
                finish(code === 0 && line === 'SUCCESS\n' ? 'SUCCESS' : line === 'FAILED\n' ? 'FAILED' : 'UNKNOWN');
            } else if (ready && !authorize && code === 0 && line === '') {
                resolve('READY');
            } else {
                resolve(
                    line === 'MANUAL_REVIEW\n'
                        ? 'MANUAL_REVIEW'
                        : line === 'NO_INSTALLER\n' || code === -2
                          ? 'NO_INSTALLER'
                          : 'CHECK_FAILED',
                );
            }
        });
        client.stdout.setEncoding('utf8');
        client.stdout.on('data', (chunk: string) => {
            line += chunk;
            if (line.length > 64 || (ready && !sent)) {
                stop();
                return;
            }
            if (line !== 'READY\n' || ready || closed) {
                return;
            }
            ready = true;
            line = '';
            if (!authorize) {
                client.stdin.end();
                return;
            }
            void authorize()
                .then(allowed => {
                    if (!allowed || signal.aborted || closed || client.exitCode !== null) {
                        throw new Error('UPDATE_AUTH');
                    }
                    // From this point the host may be installing. A lost HTTP reply must not cancel or repeat it.
                    clearTimeout(timer);
                    timer = setTimeout(stop, 30 * 60 * 1000);
                    timer.unref();
                    sent = true;
                    client.stdin.end('CONFIRM\n');
                    resolve({ completion });
                })
                .catch((error: unknown) => {
                    stop();
                    reject(error instanceof Error ? error : new Error('UPDATE_AUTH'));
                });
        });
        const payload = packages.map(({ name, arch, version, installed }) => ({ name, arch, version, installed }));
        client.stdin.write(`${JSON.stringify(payload)}\n`);
    });
};

export class EosSystemUpdates {
    private plan: Plan | null = null;
    private readonly stopped = new AbortController();
    private working = false;
    private installing = false;
    private lastFailure: Completion | null = null;
    private nextCheck = 0;
    constructor(private readonly options: Options) {}

    get busy(): boolean {
        return this.working || this.installing;
    }
    stop(): void {
        this.plan = null;
        this.stopped.abort();
    }
    check(authorize: Authorize, signal: AbortSignal, binding: string): Promise<unknown> {
        return this.run(null, authorize, signal, binding);
    }
    start(id: string, authorize: Authorize, signal: AbortSignal, binding: string): Promise<unknown> {
        return this.run(id, authorize, signal, binding);
    }

    private async run(
        id: string | null,
        authorize: Authorize,
        request: AbortSignal,
        binding: string,
    ): Promise<unknown> {
        const signal = AbortSignal.any([request, this.stopped.signal]);
        if (this.busy || (!id && this.nextCheck > performance.now())) {
            throw new Error('UPDATE_BUSY');
        }
        const prior = this.plan;
        const valid = (): boolean =>
            !!prior &&
            !!id &&
            prior.binding === binding &&
            prior.id === id &&
            prior.expiresAt > Date.now() &&
            prior.deadline > performance.now();
        if (id !== null && !valid()) {
            throw new Error('UPDATE_PLAN_EXPIRED');
        }
        this.working = true;
        this.plan = null;
        if (!id) {
            this.nextCheck = performance.now() + 3000;
        }
        try {
            if (signal.aborted || !(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            const data: Inventory = await (this.options.inspect ?? inspectApt)(signal);
            const snapshot = JSON.stringify(data);
            const reply = (state: string, reason: string | null = null): unknown => ({
                ...data,
                state,
                reason,
                checkedAt: Date.now(),
                planId: this.plan?.id ?? null,
                expiresAt: this.plan?.expiresAt ?? null,
            });
            if (signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            if (id && snapshot !== prior?.inventory) {
                return reply('blocked', 'RECHECK');
            }
            if (data.reason) {
                return reply('blocked', data.reason);
            }
            if (this.lastFailure) {
                const reason = this.lastFailure === 'FAILED' ? 'INSTALL_FAILED' : 'MANUAL_REVIEW';
                this.lastFailure = null;
                return reply('blocked', reason);
            }
            if (!data.packages.length) {
                return reply('current');
            }
            if (!(await this.options.permitted())) {
                return reply('blocked', 'BUSY');
            }
            const permit = async (): Promise<boolean> => {
                if (!(await this.options.permitted()) || !valid()) {
                    throw new Error('UPDATE_PLAN_EXPIRED');
                }
                return (await authorize()) && !signal.aborted && valid();
            };
            const result = await (this.options.bridge ?? runPackageKit)(data.packages, signal, id ? permit : undefined);
            if (typeof result === 'object') {
                this.installing = true;
                this.options.log('SUBMITTED');
                void result.completion
                    .then(status => {
                        this.installing = false;
                        this.lastFailure = status === 'SUCCESS' ? null : status;
                        this.options.log(status);
                    })
                    .catch(() => {
                        this.installing = false;
                        this.lastFailure = 'UNKNOWN';
                    });
                return reply('submitted');
            }
            if (result !== 'READY' || id !== null) {
                return reply('blocked', result === 'READY' ? 'CHECK_FAILED' : result);
            }
            if (!(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            this.plan = {
                id: randomBytes(24).toString('hex'),
                binding,
                inventory: snapshot,
                expiresAt: Date.now() + lifetime,
                deadline: performance.now() + lifetime,
            };
            return reply('ready');
        } finally {
            this.working = false;
        }
    }
}
