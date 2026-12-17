"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EosSystemUpdates = exports.runPackageKit = void 0;
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Einmalige, sitzungsgebundene APT-Vorschau. Der Browser liefert weder Paketnamen noch Befehle.
 * Erst nach zweiter Simulation und aktueller Adminprüfung erhält der lokale Client die Bestätigung.
 * Die Rechteentscheidung bleibt bei PackageKit. Kein sudo, kein Host-Neustart, kein Wiederholen.
 */
const node_child_process_1 = require("node:child_process");
const node_crypto_1 = require("node:crypto");
const node_path_1 = require("node:path");
const node_perf_hooks_1 = require("node:perf_hooks");
const eosAptInventory_1 = require("./eosAptInventory");
const lifetime = 5 * 60 * 1000;
/** One local, noninteractive PackageKit client with a bounded two-line response. */
const runPackageKit = (packages, signal, authorize) => {
    if (signal.aborted || process.platform !== 'linux' || !process.getuid || process.getuid() === 0) {
        return Promise.resolve('NO_INSTALLER');
    }
    return new Promise((resolve, reject) => {
        const client = (0, node_child_process_1.spawn)('/usr/bin/python3', ['-I', '-B', (0, node_path_1.join)(__dirname, '../../deploy/eos-packagekit.py')], {
            stdio: ['pipe', 'pipe', 'ignore'],
            shell: false,
            cwd: '/',
            env: { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8', HOME: '/' },
        });
        let line = '';
        let ready = false;
        let sent = false;
        let closed = false;
        let finish = () => undefined;
        const completion = new Promise(done => {
            finish = done;
        });
        const stop = () => {
            if (!closed) {
                closed = true;
                client.stdin.destroy();
                client.kill('SIGKILL');
            }
        };
        const abort = () => {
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
            }
            else if (ready && !authorize && code === 0 && line === '') {
                resolve('READY');
            }
            else {
                resolve(line === 'MANUAL_REVIEW\n'
                    ? 'MANUAL_REVIEW'
                    : line === 'NO_INSTALLER\n' || code === -2
                        ? 'NO_INSTALLER'
                        : 'CHECK_FAILED');
            }
        });
        client.stdout.setEncoding('utf8');
        client.stdout.on('data', (chunk) => {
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
                .catch((error) => {
                stop();
                reject(error instanceof Error ? error : new Error('UPDATE_AUTH'));
            });
        });
        const payload = packages.map(({ name, arch, version, installed }) => ({ name, arch, version, installed }));
        client.stdin.write(`${JSON.stringify(payload)}\n`);
    });
};
exports.runPackageKit = runPackageKit;
class EosSystemUpdates {
    options;
    plan = null;
    stopped = new AbortController();
    working = false;
    installing = false;
    lastFailure = null;
    nextCheck = 0;
    constructor(options) {
        this.options = options;
    }
    get busy() {
        return this.working || this.installing;
    }
    stop() {
        this.plan = null;
        this.stopped.abort();
    }
    check(authorize, signal, binding) {
        return this.run(null, authorize, signal, binding);
    }
    start(id, authorize, signal, binding) {
        return this.run(id, authorize, signal, binding);
    }
    async run(id, authorize, request, binding) {
        const signal = AbortSignal.any([request, this.stopped.signal]);
        if (this.busy || (!id && this.nextCheck > node_perf_hooks_1.performance.now())) {
            throw new Error('UPDATE_BUSY');
        }
        const prior = this.plan;
        const valid = () => !!prior &&
            !!id &&
            prior.binding === binding &&
            prior.id === id &&
            prior.expiresAt > Date.now() &&
            prior.deadline > node_perf_hooks_1.performance.now();
        if (id !== null && !valid()) {
            throw new Error('UPDATE_PLAN_EXPIRED');
        }
        this.working = true;
        this.plan = null;
        if (!id) {
            this.nextCheck = node_perf_hooks_1.performance.now() + 3000;
        }
        try {
            if (signal.aborted || !(await authorize()) || signal.aborted) {
                throw new Error('UPDATE_AUTH');
            }
            const data = await (this.options.inspect ?? eosAptInventory_1.inspectApt)(signal);
            const snapshot = JSON.stringify(data);
            const reply = (state, reason = null) => ({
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
            const permit = async () => {
                if (!(await this.options.permitted()) || !valid()) {
                    throw new Error('UPDATE_PLAN_EXPIRED');
                }
                return (await authorize()) && !signal.aborted && valid();
            };
            const result = await (this.options.bridge ?? exports.runPackageKit)(data.packages, signal, id ? permit : undefined);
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
                id: (0, node_crypto_1.randomBytes)(24).toString('hex'),
                binding,
                inventory: snapshot,
                expiresAt: Date.now() + lifetime,
                deadline: node_perf_hooks_1.performance.now() + lifetime,
            };
            return reply('ready');
        }
        finally {
            this.working = false;
        }
    }
}
exports.EosSystemUpdates = EosSystemUpdates;
//# sourceMappingURL=eosSystemUpdates.js.map