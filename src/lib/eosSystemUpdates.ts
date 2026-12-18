/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Einmalige, sitzungsgebundene APT-Vorschau. Der Browser liefert weder Paketnamen noch Befehle.
 * Erst nach zweiter Simulation und aktueller Adminprüfung erhält der lokale Client die Bestätigung.
 * Die Rechteentscheidung bleibt bei PackageKit. Kein sudo, kein Host-Neustart, kein Wiederholen.
 */
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
    inspectApt,
    supportedAptHost,
    type Inventory,
    type SystemPackage,
    type SystemSelection,
} from './eosAptInventory';

type Authorize = () => Promise<boolean>;
const denials = [
    'NO_INSTALLER',
    'NO_PACKAGEKIT',
    'PACKAGEKIT_SECURITY',
    'NO_BACKEND',
    'NOT_AUTHORIZED',
    'MANUAL_REVIEW',
    'AUTHORIZATION_FAILED',
    'SERVICE_UNAVAILABLE',
    'BUSY',
    'CHECK_FAILED',
] as const;
type Denial = (typeof denials)[number];
export interface ApprovalProof {
    nonce: string;
    signature: string;
}
type HostChallenge =
    { mode: 'direct' } | { mode: 'signed'; nonce: string } | { mode: 'blocked'; reason: Denial | 'UNSUPPORTED' };
type Purpose = 'install' | 'refresh';
type Completion = 'SUCCESS' | 'FAILED' | 'UNKNOWN';
type Reply = Denial | 'READY' | { completion: Promise<Completion> };
type Bridge = (
    packages: SystemPackage[],
    signal: AbortSignal,
    authorize?: Authorize,
    proof?: ApprovalProof,
) => Promise<Reply>;
type Refresh = (signal: AbortSignal, authorize: Authorize, proof?: ApprovalProof) => Promise<Reply>;
export interface SystemSummary {
    state:
        | 'checking'
        | 'unknown'
        | 'current'
        | 'available'
        | 'stale'
        | 'refreshing'
        | 'installing'
        | 'failed'
        | 'restart'
        | 'unsupported'
        | 'unconfirmed';
    checkedAt: number | null;
    count: number;
    securityCount: number;
    nodeAvailable: boolean;
    npmAvailable: boolean;
    rebootRequired: boolean;
}
interface Plan {
    id: string;
    binding: string;
    inventory: string;
    expiresAt: number;
    deadline: number;
    selection: SystemSelection;
}
interface Options {
    permitted: Authorize;
    log: (event: string) => void;
    // Test doubles are supplied only in isolated tests, never through an HTTP or adapter option.
    inspect?: typeof inspectApt;
    supported?: typeof supportedAptHost;
    challenge?: (signal: AbortSignal) => Promise<HostChallenge>;
    bridge?: Bridge;
    refresh?: Refresh;
}
const lifetime = 5 * 60 * 1000;
const blank = (state: SystemSummary['state']): SystemSummary => ({
    state,
    checkedAt: null,
    count: 0,
    securityCount: 0,
    nodeAvailable: false,
    npmAvailable: false,
    rebootRequired: false,
});

function overview(data: Inventory): SystemSummary {
    const result = blank('unknown');
    result.checkedAt = Date.now();
    result.rebootRequired = data.rebootRequired;
    if (data.reason === 'UNSUPPORTED') {
        result.state = 'unsupported';
    } else if (data.reason === 'NODE_RESTART') {
        result.state = 'restart';
    } else if (data.reason === 'INDEX_STALE') {
        result.state = 'stale';
    } else if (!data.reason || (data.reason !== 'CHECK_FAILED' && data.packages.length > 0)) {
        result.state = data.packages.length ? 'available' : 'current';
        for (const pkg of data.packages) {
            if (pkg.installed === 'neu') {
                continue;
            }
            const name = pkg.name.split(':')[0];
            result.count++;
            if (name === 'nodejs') {
                result.nodeAvailable = true;
            } else if (name === 'npm') {
                result.npmAvailable = true;
            } else if (pkg.security) {
                result.securityCount++;
            }
        }
    }
    return result;
}

function denial(line: string, code: number | null): Denial {
    if (code === -2) {
        return 'NO_INSTALLER';
    }
    for (const reason of denials) {
        if (line === `${reason}\n`) {
            return reason;
        }
    }
    return 'CHECK_FAILED';
}

/** One local, noninteractive PackageKit client with a bounded two-line response. */
export const runPackageKit: Bridge = (packages, signal, authorize, proof) =>
    packageKitClient(packages, signal, authorize, proof);
export const refreshPackageLists: Refresh = (signal, authorize, proof) =>
    packageKitClient(null, signal, authorize, proof);

const clientArgs = (): string[] => ['-I', '-B', join(__dirname, '../../deploy/eos-packagekit.py')];
const clientEnv = { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8', HOME: '/' };

/** The local installation, never a request parameter, decides which path is permitted. */
function hostChallenge(signal: AbortSignal): Promise<HostChallenge> {
    return new Promise(resolve => {
        execFile(
            '/usr/bin/python3',
            [...clientArgs(), '--challenge'],
            {
                cwd: '/',
                env: clientEnv,
                shell: false,
                signal,
                timeout: 5000,
                killSignal: 'SIGKILL',
                maxBuffer: 128,
                encoding: 'utf8',
            },
            (error, stdout, stderr) => {
                if (error || stderr) {
                    resolve({
                        mode: 'blocked',
                        reason: error?.code === 'ENOENT' ? 'NO_INSTALLER' : 'SERVICE_UNAVAILABLE',
                    });
                } else if (stdout === 'DIRECT\n') {
                    resolve({ mode: 'direct' });
                } else if (/^[0-9a-f]{64}\n$/.test(stdout)) {
                    resolve({ mode: 'signed', nonce: stdout.trim() });
                } else {
                    resolve({ mode: 'blocked', reason: denial(stdout, 0) });
                }
            },
        );
    });
}

function packageKitClient(
    packages: SystemPackage[] | null,
    signal: AbortSignal,
    authorize?: Authorize,
    proof?: ApprovalProof,
): Promise<Reply> {
    if (signal.aborted || process.platform !== 'linux' || !process.getuid || process.getuid() === 0) {
        return Promise.resolve('NO_INSTALLER');
    }
    return new Promise<Reply>((resolve, reject) => {
        const args = clientArgs();
        if (packages === null) {
            args.push(proof ? '--signed-refresh' : '--refresh-index');
        } else if (authorize) {
            args.push(proof ? '--signed-install' : '--install');
        }
        const client = spawn('/usr/bin/python3', args, {
            stdio: ['pipe', 'pipe', 'ignore'],
            shell: false,
            cwd: '/',
            env: clientEnv,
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
                resolve(denial(line, code));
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
                    timer = setTimeout(stop, packages === null ? 120_000 : 30 * 60 * 1000);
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
        if (proof) {
            client.stdin.write(`${JSON.stringify({ nonce: proof.nonce, signature: proof.signature })}\n`);
        }
        if (packages !== null) {
            const payload = packages.map(({ name, arch, version, installed }) => ({ name, arch, version, installed }));
            client.stdin.write(`${JSON.stringify(payload)}\n`);
        }
    });
}

export class EosSystemUpdates {
    private plan: Plan | null = null;
    private readonly stopped = new AbortController();
    private working = false;
    private activity: 'installing' | 'refreshing' | null = null;
    private installFailure: Completion | null = null;
    private refreshFailure: Completion | null = null;
    private readonly nextCheck: Record<SystemSelection, number> = { all: 0, security: 0, node: 0, npm: 0 };
    private nextRefresh = 0;
    private nextChallenge = 0;
    private pending: {
        binding: string;
        purpose: Purpose;
        planId: string | null;
        nonce: string;
        deadline: number;
    } | null = null;
    private cached: SystemSummary | null = null;
    private cachedUntil = 0;
    private survey: AbortController | null = null;
    constructor(private readonly options: Options) {}

    get busy(): boolean {
        return this.working || this.activity !== null;
    }
    stop(): void {
        this.plan = null;
        this.pending = null;
        this.stopped.abort();
        this.invalidateSummary();
    }
    private invalidateSummary(): void {
        this.survey?.abort();
        this.survey = null;
        this.cached = null;
    }
    private remember(data: Inventory): void {
        this.cached = overview(data);
        const remaining = data.indexAt === null ? 0 : data.indexAt + 48 * 60 * 60_000 - Date.now();
        const ttl = data.reason ? 15 * 60_000 : 6 * 60 * 60_000;
        this.cachedUntil = performance.now() + (remaining > 0 ? Math.min(ttl, remaining) : ttl);
    }
    /** Read-only, coalesced inventory for the existing settings indicator. No installer or timer. */
    summary(): SystemSummary {
        if (this.stopped.signal.aborted) {
            return blank('unknown');
        }
        if (this.activity) {
            return blank(this.activity);
        }
        const failure = this.installFailure ?? this.refreshFailure;
        if (failure) {
            return blank(failure === 'FAILED' ? 'failed' : 'unconfirmed');
        }
        if (this.cached && performance.now() < this.cachedUntil) {
            return { ...this.cached };
        }
        if (!this.working && !this.survey) {
            const survey = new AbortController();
            this.survey = survey;
            void (this.options.inspect ?? inspectApt)(survey.signal, 'all')
                .then(data => {
                    if (survey === this.survey) {
                        this.remember(data);
                    }
                })
                .catch(() => {
                    if (survey !== this.survey) {
                        return;
                    }
                    this.cached = blank('unknown');
                    this.cachedUntil = performance.now() + 15 * 60_000;
                    this.options.log('INVENTORY_FAILED');
                })
                .finally(() => {
                    if (survey === this.survey) {
                        this.survey = null;
                    }
                });
        }
        return blank('checking');
    }
    private track(kind: 'installing' | 'refreshing', completion: Promise<Completion>): void {
        this.invalidateSummary();
        this.activity = kind;
        const prefix = kind === 'refreshing' ? 'INDEX_' : '';
        this.options.log(`${prefix}SUBMITTED`);
        const done = (status: Completion): void => {
            this.activity = null;
            const failure = status === 'SUCCESS' ? null : status;
            if (kind === 'refreshing') {
                this.refreshFailure = failure;
                if (!failure) {
                    for (const key of ['all', 'security', 'node', 'npm'] as const) {
                        this.nextCheck[key] = 0;
                    }
                }
            } else {
                this.installFailure = failure;
            }
            this.options.log(prefix + status);
        };
        void completion.then(done, () => done('UNKNOWN'));
    }
    async challenge(
        purpose: Purpose,
        planId: string | null,
        authorize: Authorize,
        request: AbortSignal,
        binding: string,
    ): Promise<HostChallenge> {
        const now = performance.now();
        if (this.busy || this.nextChallenge > now || (purpose === 'refresh' && this.nextRefresh > now)) {
            return { mode: 'blocked', reason: 'BUSY' };
        }
        const signal = AbortSignal.any([request, this.stopped.signal]);
        const valid = (): boolean =>
            purpose === 'refresh'
                ? planId === null
                : purpose === 'install' &&
                  this.plan !== null &&
                  this.plan.id === planId &&
                  this.plan.binding === binding &&
                  this.plan.deadline > performance.now() &&
                  this.plan.expiresAt > Date.now();
        if (!valid()) {
            throw new Error('UPDATE_PLAN_EXPIRED');
        }
        this.working = true;
        this.nextChallenge = now + 1000;
        try {
            if (signal.aborted || !(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            if (!(await this.options.permitted())) {
                return { mode: 'blocked', reason: 'BUSY' };
            }
            const supported = await (this.options.supported ?? supportedAptHost)(signal).catch(() => null);
            if (!supported) {
                return { mode: 'blocked', reason: supported === null ? 'CHECK_FAILED' : 'UNSUPPORTED' };
            }
            const proof = await (this.options.challenge ?? hostChallenge)(signal);
            if (signal.aborted || !(await authorize()) || signal.aborted || !valid()) {
                throw new Error('UPDATE_AUTH');
            }
            this.pending =
                proof.mode === 'signed'
                    ? { binding, purpose, planId, nonce: proof.nonce, deadline: now + 60_000 }
                    : null;
            return proof;
        } finally {
            this.working = false;
        }
    }

    private consumeApproval(purpose: Purpose, planId: string | null, binding: string, proof?: ApprovalProof): void {
        const pending = this.pending;
        if (!proof && !pending) {
            // Legacy requests still have to pass the protected-host check in the local client.
            return;
        }
        if (
            !pending ||
            pending.binding !== binding ||
            pending.purpose !== purpose ||
            pending.planId !== planId ||
            pending.deadline <= performance.now() ||
            pending.nonce !== proof?.nonce
        ) {
            throw new Error('UPDATE_PLAN_EXPIRED');
        }
        this.pending = null;
    }
    /** A cache refresh has no package payload and never reuses or produces an install plan. */
    async refresh(authorize: Authorize, request: AbortSignal, binding = '', proof?: ApprovalProof): Promise<unknown> {
        if (this.busy || this.nextRefresh > performance.now()) {
            throw new Error('UPDATE_BUSY');
        }
        const signal = AbortSignal.any([request, this.stopped.signal]);
        const permit = async (): Promise<boolean> =>
            !signal.aborted && (await this.options.permitted()) && (await authorize()) && !signal.aborted;
        this.working = true;
        try {
            if (signal.aborted || !(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            this.consumeApproval('refresh', null, binding, proof);
            this.plan = null;
            this.invalidateSummary();
            if (!(await this.options.permitted())) {
                return { state: 'blocked', reason: 'BUSY' };
            }
            const supported = await (this.options.supported ?? supportedAptHost)(signal).catch(() => null);
            if (!supported) {
                return { state: 'blocked', reason: supported === null ? 'CHECK_FAILED' : 'UNSUPPORTED' };
            }
            if (signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            const result = await (this.options.refresh ?? refreshPackageLists)(signal, permit, proof);
            if (typeof result === 'object') {
                this.nextRefresh = performance.now() + 60_000;
                this.track('refreshing', result.completion);
                return { state: 'refreshing', reason: null };
            }
            this.nextRefresh = performance.now() + 3000;
            return { state: 'blocked', reason: result === 'READY' ? 'CHECK_FAILED' : result };
        } finally {
            this.working = false;
        }
    }
    check(
        authorize: Authorize,
        signal: AbortSignal,
        binding: string,
        selection: SystemSelection = 'all',
    ): Promise<unknown> {
        return this.run(null, authorize, signal, binding, selection);
    }
    start(
        id: string,
        authorize: Authorize,
        signal: AbortSignal,
        binding: string,
        proof?: ApprovalProof,
    ): Promise<unknown> {
        return this.run(id, authorize, signal, binding, 'all', proof);
    }

    private async run(
        id: string | null,
        authorize: Authorize,
        request: AbortSignal,
        binding: string,
        selected: SystemSelection = 'all',
        proof?: ApprovalProof,
    ): Promise<unknown> {
        const signal = AbortSignal.any([request, this.stopped.signal]);
        if (this.busy || (!id && this.nextCheck[selected] > performance.now())) {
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
        if (id !== null) {
            this.consumeApproval('install', id, binding, proof);
        }
        this.working = true;
        this.plan = null;
        if (!id) {
            this.nextCheck[selected] = performance.now() + 3000;
        }
        try {
            if (signal.aborted || !(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            const selection = id && prior ? prior.selection : selected;
            this.survey?.abort();
            this.survey = null;
            const data: Inventory = await (this.options.inspect ?? inspectApt)(signal, selection);
            const snapshot = JSON.stringify(data);
            const reply = (state: string, reason: string | null = null): unknown => ({
                ...data,
                selection,
                state,
                reason,
                checkedAt: Date.now(),
                planId: this.plan?.id ?? null,
                expiresAt: this.plan?.expiresAt ?? null,
            });
            if (signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            if (selection === 'all') {
                this.invalidateSummary();
                this.remember(data);
            }
            if (id && snapshot !== prior?.inventory) {
                return reply('blocked', 'RECHECK');
            }
            if (data.reason) {
                return reply('blocked', data.reason);
            }
            if (this.installFailure) {
                const reason = this.installFailure === 'FAILED' ? 'INSTALL_FAILED' : 'MANUAL_REVIEW';
                this.installFailure = null;
                return reply('blocked', reason);
            }
            if (this.refreshFailure) {
                this.refreshFailure = null;
                return reply('blocked', 'MANUAL_REVIEW');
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
            const result = await (this.options.bridge ?? runPackageKit)(
                data.packages,
                signal,
                id ? permit : undefined,
                proof,
            );
            if (typeof result === 'object') {
                this.track('installing', result.completion);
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
                selection,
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
