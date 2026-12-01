'use strict';
// Execute the production Web startup helpers, using real HTTP/TLS sockets.
// Controller bootstrap/database calls are fixtures. Deep hosted-startup cases
// explicitly retain an in-process factory seam; a separate TLS case below uses
// the real UI/EMS child and only public HTTP/status observations.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { once } = require('node:events');
const express = require('express');
const { registerLicenseRoutes } = require('../src/lib/eosLicenseHttp');

const emitted = process.env.EOS_TEST_RUNTIME === 'build';
const webFile = path.resolve(__dirname, emitted ? '../build/lib/web.js' : '../src/lib/web.ts');
const webRequire = createRequire(webFile);
const { UnifiedSessions } = webRequire('./eosUnifiedBoundary');
const source = fs.readFileSync(webFile, 'utf8');
const compiled = emitted ? source : require('typescript').transpileModule(source, {
    compilerOptions: { target: 9, module: 1, esModuleInterop: true },
}).outputText;
const exportsValue = {};
const processOwners = new WeakSet();
const processRuntimePaths = new WeakMap();
vm.runInNewContext(compiled, {
    exports: exportsValue, module: { exports: exportsValue }, __dirname: path.dirname(webFile), __filename: webFile,
    Buffer, URL, Error, console, process, setTimeout, clearTimeout,
    require: name => {
        if (name === '@iobroker/adapter-core') return {
            EXIT_CODES: { ADAPTER_REQUESTED_TERMINATION: 11 }, I18n: {},
            controllerDir: path.resolve(__dirname, '..', 'node_modules', 'iobroker.js-controller'),
            getAbsoluteInstanceDataDir: () => path.join(require('node:os').tmpdir(), 'eos-listen-module-fixture'),
        };
        if (name === './eosSplitRuntime') return {
            createEosSplitRuntime(owner, bridge, options) {
                if (processOwners.has(owner)) return require('../build/lib/eosSplitRuntime').createEosSplitRuntime(owner, bridge,
                    { ...options, ...(processRuntimePaths.has(owner) ? { runtimePath: processRuntimePaths.get(owner) } : {}) });
                // Test-only preservation of the existing deep startup/failure assertions.
                // The dynamically cached module is the fixture's original hosted runtime.
                const hosted = webRequire(path.resolve(__dirname, '../ui/main.js')).createHostedRuntime(owner, bridge);
                return Object.assign(hosted, { startEms: hosted.start, pause: hosted.stop, pauseEms: hosted.stop,
                    resume: hosted.start, resumeEms: hosted.start });
            },
        };
        if (!emitted && name.startsWith('.') && fs.existsSync(path.resolve(path.dirname(webFile), `${name}.ts`))) {
            return require('tsx/cjs/api').require(path.resolve(path.dirname(webFile), `${name}.ts`), webFile);
        }
        return webRequire(name);
    },
}, { filename: webFile, timeout: 5000 });
const { default: Web, eosListenAddress, listenEosServer, createEosServer } = exportsValue;
const quiet = { debug() {}, info() {}, warn() {}, error() {}, silly() {} };

async function freePort() {
    const server = http.createServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    await new Promise(resolve => server.close(resolve));
    return port;
}
async function close(server) {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(() => resolve()));
}
function certificate(altNames = [
    { type: 7, ip: '127.0.0.1' }, { type: 7, ip: '192.168.10.192' },
    { type: 2, value: 'localhost' }, { type: 2, value: 'nexowatteos' },
    { type: 2, value: 'nexowatt' }, { type: 2, value: 'nexowatt.local' },
], issuer = null, isCa = true, commonName = 'localhost') {
    const controllerRequire = createRequire(require.resolve('@iobroker/js-controller-common-db'));
    const forge = controllerRequire('node-forge');
    const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const key = pair.privateKey.export({ format: 'pem', type: 'pkcs1' });
    const cert = forge.pki.createCertificate();
    cert.publicKey = forge.pki.publicKeyFromPem(pair.publicKey.export({ format: 'pem', type: 'spki' }));
    cert.serialNumber = `01${crypto.randomBytes(15).toString('hex')}`;
    cert.validity.notBefore = new Date(Date.now() - 60000);
    cert.validity.notAfter = new Date(Date.now() + 3600000);
    const subject = [{ name: 'commonName', value: commonName }];
    cert.setSubject(subject);
    cert.setIssuer(issuer ? forge.pki.certificateFromPem(issuer.cert).subject.attributes : subject);
    cert.setExtensions([{ name: 'basicConstraints', cA: isCa }, { name: 'subjectAltName', altNames },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, keyCertSign: isCa }]);
    cert.sign(forge.pki.privateKeyFromPem(issuer?.key || key), forge.md.sha256.create());
    return { key, cert: forge.pki.certificateToPem(cert) };
}
function collectionAdapter(defaultCertificate, collectionCertificate, config = {}) {
    const calls = []; const logs = []; const listeners = new Map();
    const collections = { configured: { ...collectionCertificate, domains: ['nexowatteos'] } };
    const adapter = {
        config: { leCollection: true, ...config },
        log: Object.fromEntries(Object.keys(quiet).map(level => [level, value => logs.push(String(value))])),
        getCertificatesAsync: async (...args) => { calls.push(args); return defaultCertificate ? [defaultCertificate, false] : null; },
        getForeignObjectAsync: async id => id === 'system.certificates' ? { native: { collections } } : null,
        subscribeForeignObjects() {}, on(event, listener) { listeners.set(event, listener); },
        setForeignObjectAsync() { assert.fail('TLS startup must never replace global certificates'); },
        extendForeignObjectAsync() { assert.fail('TLS startup must never replace global certificates'); },
    };
    return { adapter, calls, logs, collections, update() { listeners.get('objectChange')?.('system.certificates', { native: { collections } }); } };
}
function tlsRequest(server, cert, headers, method = 'GET', requestPath = '/', body, servername) {
    return new Promise((resolve, reject) => {
        const req = https.request({ host: '127.0.0.1', port: server.address().port, ca: cert,
            rejectUnauthorized: true, method, path: requestPath, headers, servername, agent: false, timeout: 3000 }, res => {
            res.resume(); res.on('end', () => resolve(res.statusCode));
        });
        req.on('timeout', () => req.destroy(new Error('test request timeout')));
        req.on('error', reject); req.end(body === undefined ? undefined : JSON.stringify(body));
    });
}

test('only a complete configured port is accepted, without a fallback or ephemeral port', () => {
    for (const port of [undefined, null, '', 0, -1, 65536, 8188.5, '8188oops', '0', ' 8188']) {
        assert.throws(() => eosListenAddress({ port, bind: '127.0.0.1' }), /EOS_LISTEN_PORT_INVALID/);
    }
    assert.equal(eosListenAddress({ port: '8188', bind: '127.0.0.1' }).port, 8188);
});

test('configured port is used exactly once and readiness follows successful bind', async t => {
    const server = http.createServer((_req, res) => res.end('EOS'));
    t.after(() => close(server));
    const port = await freePort();
    let calls = 0;
    const listen = server.listen.bind(server);
    server.listen = (...args) => { calls++; return listen(...args); };
    await listenEosServer(server, { port, bind: '127.0.0.1' });
    assert.equal(calls, 1); assert.equal(server.address().port, port);
    assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), 'EOS');
});

test('occupied port fails once with EADDRINUSE and leaves the existing service intact', async t => {
    const existing = http.createServer((_req, res) => res.end('existing admin'));
    existing.listen(0, '127.0.0.1'); await once(existing, 'listening');
    t.after(() => close(existing));
    const port = existing.address().port;
    const candidate = http.createServer(); t.after(() => close(candidate));
    let calls = 0; const listen = candidate.listen.bind(candidate);
    candidate.listen = (...args) => { calls++; return listen(...args); };
    await assert.rejects(listenEosServer(candidate, { port, bind: '127.0.0.1' }), error =>
        error.code === 'EADDRINUSE' && error.message.includes(`127.0.0.1:${port}`));
    assert.equal(calls, 1); assert.equal(candidate.listening, false);
    assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), 'existing admin');
});

test('unavailable local interface fails once with EADDRNOTAVAIL instead of searching ports', async t => {
    const server = http.createServer(); t.after(() => close(server));
    let calls = 0; const listen = server.listen.bind(server);
    server.listen = (...args) => { calls++; return listen(...args); };
    await assert.rejects(listenEosServer(server, { port: await freePort(), bind: '192.0.2.254' }), error =>
        error.code === 'EADDRNOTAVAIL' && error.message.includes('192.0.2.254'));
    assert.equal(calls, 1); assert.equal(server.listening, false);
});

test('TLS configuration cannot silently become a cleartext listener when certificates are absent', async () => {
    const adapter = { config: { leCollection: false }, log: quiet, getCertificatesAsync: async () => null };
    await assert.rejects(createEosServer((_req, res) => res.end(), adapter, { secure: true, acmeChallenge: false }),
        /EOS_TLS_CERTIFICATE_REQUIRED/);
});

test('controller certificate read failures remain diagnosed TLS startup failures', async () => {
    const adapter = { config: { leCollection: false }, log: quiet,
        getCertificatesAsync: async () => { throw new Error('fixture certificate read unavailable'); } };
    await assert.rejects(createEosServer((_req, res) => res.end(), adapter, { secure: true, acmeChallenge: false }),
        /EOS_TLS_INITIALIZATION_FAILED/);
});

test('collection TLS uses configured default for IP without SNI and retains a distinct hostname collection', async t => {
    const fallback = certificate([{ type: 7, ip: '127.0.0.1' }], null, true, 'EOS IP default');
    const named = certificate([{ type: 2, value: 'nexowatteos' }], null, true, 'EOS named collection');
    const fixture = collectionAdapter(fallback, named, { certPublic: 'sitePublic', certPrivate: 'sitePrivate', certChained: '' });
    const server = await createEosServer((_req, res) => res.end('EOS TLS'), fixture.adapter, { secure: true, acmeChallenge: false });
    t.after(() => close(server));
    assert.deepEqual(fixture.calls, [['sitePublic', 'sitePrivate', '']], 'one controller read, exact configured selectors');
    const names = []; server.on('secureConnection', socket => names.push(socket.servername || ''));
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    assert.equal(await tlsRequest(server, fallback.cert, { host: '127.0.0.1' }, 'GET', '/', undefined, ''), 200);
    assert.equal(await tlsRequest(server, named.cert, { host: 'nexowatteos' }, 'GET', '/', undefined, 'nexowatteos'), 200);
    assert.deepEqual(names, ['', 'nexowatteos']);
    await assert.rejects(tlsRequest(server, named.cert, { host: '127.0.0.1' }, 'GET', '/', undefined, ''));
    await assert.rejects(tlsRequest(server, fallback.cert, { host: 'nexowatteos' }, 'GET', '/', undefined, 'nexowatteos'));
    fixture.update();
    assert.equal(await tlsRequest(server, named.cert, { host: 'nexowatteos' }, 'GET', '/', undefined, 'nexowatteos'), 200);
    const logText = fixture.logs.join('\n');
    assert.doesNotMatch(logText, /-----BEGIN (?:RSA |EC )?(?:PRIVATE KEY|CERTIFICATE)-----/);
    assert.ok(!logText.includes(fallback.key.split('\n')[1]));
    assert.ok(!logText.includes(named.key.split('\n')[1]));
    assert.match(logText, /Certificate collections updated: 1/);
});

test('collection IP context sends the configured intermediate chain and accepts only the explicit root CA', async t => {
    const root = certificate([], null, true, 'EOS test root');
    const intermediate = certificate([], root, true, 'EOS test intermediate');
    const leaf = certificate([{ type: 7, ip: '127.0.0.1' }], intermediate, false, 'EOS IP leaf');
    const named = certificate([{ type: 2, value: 'nexowatteos' }], null, true, 'EOS separate SNI');
    const fixture = collectionAdapter({ ...leaf, ca: intermediate.cert }, named, { leCollection: 'configured', certChained: 'siteChain' });
    const server = await createEosServer((_req, res) => res.end('EOS TLS'), fixture.adapter, { secure: true, acmeChallenge: false });
    t.after(() => close(server));
    assert.deepEqual(fixture.calls, [['defaultPublic', 'defaultPrivate', 'siteChain']]);
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    assert.equal(await tlsRequest(server, root.cert, { host: '127.0.0.1' }, 'GET', '/', undefined, ''), 200);
    await assert.rejects(tlsRequest(server, named.cert, { host: '127.0.0.1' }, 'GET', '/', undefined, ''));
});

test('a valid named collection cannot hide the absence of a default certificate for IP access', async () => {
    const named = certificate([{ type: 2, value: 'nexowatteos' }]);
    const fixture = collectionAdapter(null, named);
    await assert.rejects(createEosServer((_req, res) => res.end(), fixture.adapter, { secure: true, acmeChallenge: false }),
        /EOS_TLS_DEFAULT_CERTIFICATE_REQUIRED/);
});

test('native TLS without a fixed origin serves IP/8188 and HTTPS/443 alias Host contracts', async t => {
    const cert = certificate();
    const adapter = { config: { leCollection: false }, log: quiet, getCertificatesAsync: async () => [cert] };
    const authority = new UnifiedSessions(adapter, { secure: true, externalOrigin: '' });
    const server = await createEosServer((req, res) => {
        res.statusCode = authority.requestAllowed(req) ? 200 : 403; res.end();
    }, adapter, { secure: true, acmeChallenge: false });
    assert.ok(server instanceof https.Server);
    t.after(() => close(server));
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    // No SNI is sent to the IP fixture. TLS verification stays enabled with its explicit test CA.
    // Public Host values model the direct address and preserved Host on a verified TLS proxy hop.
    for (const host of ['192.168.10.192:8188', '192.168.10.192', '192.168.10.192:443', 'nexowatteos', 'nexowatteos:443']) {
        assert.equal(await tlsRequest(server, cert.cert, { host }), 200, host);
        assert.equal(await tlsRequest(server, cert.cert, { host, origin: new URL(`https://${host}`).origin, 'sec-fetch-site': 'same-origin' }, 'POST'), 200, host);
        assert.equal(await tlsRequest(server, cert.cert, { host, origin: 'https://foreign.invalid' }, 'POST'), 403, host);
    }
    assert.equal(await tlsRequest(server, cert.cert, { host: 'nexowatteos' }, 'POST'), 403);
    const legacyAdminLink = { host: 'nexowatteos', 'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', referer: 'http://192.168.10.192:8081/' };
    assert.equal(await tlsRequest(server, cert.cert, legacyAdminLink), 200);
    assert.equal(await tlsRequest(server, cert.cert, legacyAdminLink, 'GET', '/system/'), 200);
    assert.equal(await tlsRequest(server, cert.cert, legacyAdminLink, 'GET', '/api/auth/status'), 403);
    assert.equal(await tlsRequest(server, cert.cert, legacyAdminLink, 'POST'), 403);
});

test('invalid external origin is caught by Web startup and terminates once without controller mutations', async () => {
    const errors = []; let terminated = 0; let ready = false;
    let finish; const done = new Promise(resolve => { finish = resolve; });
    const adapter = { config: {}, log: { ...quiet, error(value) { errors.push(value); } },
        terminate() { terminated++; finish(); },
        setForeignObjectAsync() { assert.fail('startup must not change legacy adapter objects'); },
    };
    assert.doesNotThrow(() => new Web({ secure: true, eosExternalOrigin: 'https://device.invalid/path', port: 8188 },
        adapter, () => { ready = true; }, { systemLanguage: 'en' }));
    await done;
    assert.equal(terminated, 1); assert.equal(ready, false);
    assert.match(errors.join('\n'), /EOS_PUBLIC_ORIGIN_INVALID/);
});

test('password/setup write guard uses canonical browser Origin and preserves explicit bearer compatibility', () => {
    const web = Object.assign(Object.create(Web.prototype), { settings: { secure: true },
        unified: new UnifiedSessions({}, { secure: true, externalOrigin: '' }) });
    const request = { method: 'POST', headers: { host: 'NexoWattEOS:443', origin: 'https://nexowatteos',
        'sec-fetch-site': 'same-origin' }, socket: { remoteAddress: '192.168.10.20' } };
    assert.equal(web.isEosSameOriginWrite(request), true);
    request.headers.origin = 'https://foreign.invalid'; assert.equal(web.isEosSameOriginWrite(request), false);
    delete request.headers.origin; assert.equal(web.isEosSameOriginWrite(request), false);
    request.headers.authorization = 'Bearer explicit-client-credential'; assert.equal(web.isEosSameOriginWrite(request), true);
    request.headers.cookie = 'access_token=ambient-cookie'; assert.equal(web.isEosSameOriginWrite(request), false);
});

test('actual TLS activation accepts Host443 normalization and rejects malformed Host before its service', async t => {
    const cert = certificate(); const app = express(); let activations = 0;
    registerLicenseRoutes(app, { secure: true, publicOrigin: '',
        authorize: async req => req.headers.cookie === 'fixture_session=admin',
        jsonParser: express.json({ limit: '20kb' }),
        service: { activate: async () => { activations++; return { valid: true }; } },
        pagePath: '/unused', scriptPath: '/unused',
    });
    const adapter = { config: { leCollection: false }, log: quiet, getCertificatesAsync: async () => [cert] };
    const server = await createEosServer(app, adapter, { secure: true, acmeChallenge: false });
    t.after(() => close(server));
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    const headers = { host: 'NexoWattEOS:443', origin: 'https://nexowatteos',
        cookie: 'fixture_session=admin', 'content-type': 'application/json', 'x-eos-license': '1' };
    const activate = overrides => tlsRequest(server, cert.cert, { ...headers, ...overrides }, 'POST',
        '/nexowatt/license/activate', { token: 'NWL3.test.signature' }, 'localhost');
    assert.equal(await activate({}), 200); assert.equal(activations, 1);
    for (const host of ['user@nexowatteos', 'nexowatteos/path', 'nexowatteos,foreign.invalid', 'nexowatteos:65536']) {
        assert.equal(await activate({ host }), 403, host);
    }
    assert.equal(await activate({ origin: 'https://foreign.invalid' }), 403);
    assert.equal(await activate({ cookie: 'fixture_session=customer' }), 403);
    assert.equal(activations, 1);
});

test('startup abort closes a bound listener and never mutates another adapter', async t => {
    const server = http.createServer(); t.after(() => close(server));
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    let terminated = 0; const errors = [];
    const web = Object.assign(Object.create(Web.prototype), {
        startupFailed: false, server: { server }, adapter: {
            log: { ...quiet, error(value) { errors.push(value); } }, terminate() { terminated++; },
            setForeignObjectAsync() { assert.fail('startup abort must not change legacy adapter objects'); },
        },
    });
    await Promise.all([web.failStartup(new Error('EOS_TEST_STARTUP_FAILURE')),
        web.failStartup(new Error('duplicate failure'))]);
    assert.equal(terminated, 1); assert.equal(server.listening, false);
    assert.match(errors.join('\n'), /EOS_TEST_STARTUP_FAILURE/);
});

test('startup failure closes admission immediately and awaits migration recovery before terminating once', async t => {
    const server = http.createServer(); t.after(() => close(server));
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    const recovery = deferred(); const events = [];
    const web = Object.assign(Object.create(Web.prototype), {
        startupFailed: false, server: { server }, adapter: {
            log: quiet,
            eosMigration: {
                failStartup(code) { events.push(code); return recovery.promise.then(() => events.push('recovery-confirmed')); },
                block() { assert.fail('confirmed recovery must not become blocked'); },
            },
            terminate(code) { events.push(`terminate:${code}`); },
            setForeignObjectAsync() { assert.fail('Web must delegate recovery, not directly revive old owners'); },
        },
    });
    let settled = false;
    const first = web.failStartup(new Error('fixture bind failed')).then(() => { settled = true; });
    await web.failStartup(new Error('simultaneous failure'));
    assert.equal(web.startupFailed, true); assert.equal(server.listening, false);
    assert.equal(settled, false);
    assert.deepEqual(events, ['EOS_MIGRATION_WEB_START_FAILED']);
    recovery.resolve(); await first;
    await web.failStartup(new Error('late duplicate failure'));
    assert.deepEqual(events, ['EOS_MIGRATION_WEB_START_FAILED', 'recovery-confirmed', 'terminate:11']);
});

test('startup recovery rejection fences migration before termination and does not leak its promise', async () => {
    const events = []; const errors = [];
    const web = Object.assign(Object.create(Web.prototype), {
        startupFailed: false, server: {}, adapter: {
            log: { ...quiet, error(value) { errors.push(String(value)); } },
            eosMigration: {
                async failStartup(code) { events.push(code); throw new Error('fixture database unavailable'); },
                block(code) { events.push(code); },
            },
            terminate(code) { events.push(`terminate:${code}`); },
        },
    });
    await assert.doesNotReject(web.failStartup(new Error('fixture TLS failure')));
    await web.failStartup(new Error('duplicate failure'));
    assert.deepEqual(events, ['EOS_MIGRATION_WEB_START_FAILED', 'EOS_MIGRATION_RECOVERY_REQUIRED', 'terminate:11']);
    assert.match(errors.join('\n'), /Startup recovery remains unconfirmed/);
    assert.doesNotMatch(errors.join('\n'), /fixture database unavailable/);
});

test('already closed Web cannot initiate another migration recovery or terminate again', async () => {
    const web = Object.assign(Object.create(Web.prototype), {
        closed: true, startupFailed: false, server: {}, adapter: {
            log: quiet,
            eosMigration: { failStartup() { assert.fail('closed Web cannot request recovery'); } },
            terminate() { assert.fail('closed Web cannot terminate again'); },
        },
    });
    await web.failStartup(new Error('late shutdown error'));
    assert.equal(web.startupFailed, false);
});

// Real HTTPS and Web mount/router. Legacy cases inject the original in-process
// hosted factory to observe/mutate startup dependencies; realProcess opts into
// the actual process supervisor and exposes no mutable runtime instance.
async function hostedTlsFixture(t, migrate, options = {}) {
    const Module = require('node:module');
    const { createHarness } = require('../ui/test/unified/http-harness.cjs');
    const harness = await createHarness();
    await harness.close();
    const owner = harness.owner;
    if (options.realProcess) processOwners.add(owner);
    owner.config.secure = true;
    if (options.migration) owner.eosMigration = { status: () => ({ phase: 'TEST_BLOCKED' }), ...options.migration };
    const logs = [];
    owner.log = Object.fromEntries(Object.keys(quiet).map(level => [level, value => logs.push(String(value))]));
    let licensed = true; let writable = options.writable !== false; let runtimeObject; let migrationCalls = 0;
    const validLicense = harness.bridge.getLicense();
    owner.eosLicenseService = { statusView: () => licensed ? validLicense : { valid: false, coreEnabled: false } };
    owner.eosOwnership = { canWrite: () => writable, status: () => ({ state: writable ? 'owned' : 'blocked' }) };
    const foreignWriteCalls = [];
    owner.setForeignStateAsync = async (...args) => { foreignWriteCalls.push(args); };
    const filename = path.resolve(__dirname, '../ui/main.js');
    const isolated = new Module(filename, module);
    isolated.filename = filename; isolated.paths = Module._nodeModulePaths(path.dirname(filename));
    isolated._compile(fs.readFileSync(filename, 'utf8') + '\nmodule.exports.TestRuntime = NexoWattVis;\n', filename);
    const Runtime = isolated.exports.TestRuntime;
    const startServer = Runtime.prototype.startServer;
    Runtime.prototype.startServer = async function () { runtimeObject = this; return startServer.call(this); };
    Runtime.prototype.migrateNativeConfig = async function () { migrationCalls++; return migrate.call(this); };
    const app = express();
    const systemRequests = new WeakSet();
    app.use((req, _res, next) => { if (req.path.startsWith('/system/')) systemRequests.add(req); next(); });
    const boundary = new UnifiedSessions(owner, { secure: true, externalOrigin: '' });
    let sessionActive = true; let sessionRole = 'admin';
    const status = async req => sessionActive && req.headers.cookie === 'fixture=admin' ? {
        authenticated: true, authed: true, user: 'system.user.admin', role: sessionRole, groups: ['system.group.administrator'],
        capabilities: ['*'], csrfToken: 'c'.repeat(32), credentialKey: 'credential-fixture', mustChangePassword: false,
        activationRequired: false,
    } : { authenticated: false, authed: false, role: 'none', mustChangePassword: false, activationRequired: false };
    const web = Object.assign(Object.create(Web.prototype), {
        baseDir: path.resolve(__dirname, '..'), server: { app }, adapter: owner, settings: { secure: true }, systemRequests,
        unified: { status, requestAllowed: req => boundary.requestAllowed(req), machineRequestAllowed: req => boundary.machineRequestAllowed(req) },
        isUnifiedRequest: req => !req.path.startsWith('/system/'),
    });
    const oldCached = require.cache[filename];
    if (options.configure) await options.configure({ owner, web, app, harness });
    require.cache[filename] = isolated;
    let mountTimer;
    try {
        await Promise.race([web.mountUnifiedRuntime(), new Promise((_, reject) => {
            mountTimer = setTimeout(() => reject(new Error('licensed runtime held HTTPS mount hostage')), options.mountTimeout || 1500);
        })]);
    } finally {
        clearTimeout(mountTimer);
        if (oldCached) require.cache[filename] = oldCached; else delete require.cache[filename];
    }
    app.get('/system/recovery', (_req, res) => res.json({ ok: true }));
    app.use((_req, res) => res.status(404).end());
    const cert = certificate();
    owner.getCertificatesAsync = async () => [cert];
    owner.config.leCollection = false;
    const server = await createEosServer(app, owner, { secure: true, acmeChallenge: false });
    web.server.server = server;
    await listenEosServer(server, { port: await freePort(), bind: '127.0.0.1' });
    const runtime = owner.eosHostedRuntime;
    t.after(async () => { try { await owner.eosRuntimeControl?.close(); await runtime?.stop(); } finally { await close(server); } });
    if (options.realProcess) {
        // Mount launches the children in the background. Join the initial launches
        // in this fixture before asserting the first web responses.
        await Promise.all([
            owner.eosRuntimeControl.isEnabled('ui') && runtime.start(),
            owner.eosRuntimeControl.isEnabled('ems') && runtime.startEms(),
        ]);
    }
    const host = `127.0.0.1:${server.address().port}`;
    const request = (url, { method = 'GET', auth = true, csrf = true, origin = `https://${host}` } = {}) =>
        tlsRequest(server, cert.cert, { host, origin, ...(auth ? { cookie: 'fixture=admin' } : {}),
            ...(csrf ? { 'x-nw-csrf': 'c'.repeat(32) } : {}), 'content-type': 'application/json' }, method, url,
        method === 'POST' ? { id: 'device.0.control', value: true } : undefined);
    return { runtime, request, logs, server, owner, web, cert: cert.cert, instance: () => runtimeObject,
        migrationCalls: () => migrationCalls, foreignWrites: () => foreignWriteCalls.length, foreignWriteCalls: () => foreignWriteCalls,
        setSessionActive(value) { sessionActive = value; }, setSessionRole(value) { sessionRole = value; },
        setLicensed(value) { licensed = value; }, setWritable(value) { writable = value; } };
}
function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }

test('separate UI and EMS children preserve HTTPS session/origin checks and leave recovery outside their processes', { timeout: 15000 }, async t => {
    const h = await hostedTlsFixture(t, async () => {}, { realProcess: true });
    assert.equal(h.runtime.status().process.mode, 'process');
    const { ui, ems } = h.runtime.status();
    assert.ok(ui.process.pid > 0);
    assert.ok(ems.process.pid > 0);
    assert.equal(new Set([process.pid, ui.process.pid, ems.process.pid]).size, 3);
    assert.equal(h.instance(), undefined, 'child runtime internals are not exposed to the parent fixture');
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/'), 200);
    assert.equal(await h.request('/', { auth: false }), 303);
    assert.equal(await h.request('/', { origin: 'https://foreign.invalid' }), 403);
    assert.equal(await h.request('/api/state'), 200);
    assert.equal(await h.request('/api/state', { auth: false }), 401);
    assert.equal(await h.request('/api/state', { origin: 'https://foreign.invalid' }), 403);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST', csrf: false }), 403);
    h.setSessionActive(false);
    assert.equal(await h.request('/api/state'), 401);
    h.setSessionActive(true);
    await h.runtime.stop();
    assert.equal(h.runtime.status().process.pid, null);
    assert.equal(h.runtime.status().ems.process.pid, null);
    assert.equal(await h.request('/system/recovery'), 200);
    assert.equal(h.server.listening, true);
});

test('listener starts supervision and arms the fenced EMS for every migration scope', () => {
    const dispatched = [];
    let supervisor = true;
    let scopedEms = true;
    const migration = {
        allowsStartup: scope => scope === 'ems' && scopedEms,
        allowsSupervisorStartup: () => supervisor,
        async verifyRuntime() { dispatched.push('verify'); },
    };
    const web = Object.assign(Object.create(Web.prototype), { adapter: {
        log: quiet, eosMigration: migration,
        eosModuleHost: { async start() { dispatched.push('module-host'); } },
        eosHostedRuntime: { async startOperational() { dispatched.push('ems'); } },
    } });
    web.startEosOperationalServices();
    assert.deepEqual(dispatched.splice(0), ['module-host', 'ems', 'verify']);
    scopedEms = false;
    web.startEosOperationalServices();
    assert.deepEqual(dispatched.splice(0), ['module-host', 'ems', 'verify']);
    supervisor = false;
    web.startEosOperationalServices();
    assert.deepEqual(dispatched, ['module-host','ems','verify']);
});

test('an isolated Devices handover leaves the authenticated GUI and dedicated EMS process available', {timeout:15000}, async t => {
    const migration = { allowsSupervisorStartup: () => true, allowsStartup: scope => Boolean(scope) && scope !== 'devices',
        status: () => ({phase:'BLOCKED', code:'EOS_MIGRATION_SOURCE_VERSION'}), async verifyRuntime() {} };
    const h = await hostedTlsFixture(t, async () => {}, { realProcess:true, migration,
        configure: ({owner}) => {
            processRuntimePaths.set(owner, path.join(__dirname,'fixtures','eos-ui-process-runtime.cjs'));
            owner.eosOwnership.canWrite = scope => migration.allowsStartup(scope);
            owner.unsubscribeForeignStatesAsync = async () => {};
            owner.unsubscribeForeignObjectsAsync = async () => {};
        },
    });
    t.after(() => h.owner.eosModuleHost.stop());
    h.web.startEosOperationalServices();
    const deadline = Date.now() + 4000;
    while (!h.runtime.status().ems.emsReady && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    const {ui,ems} = h.runtime.status();
    assert.ok(ui.active && ems.emsReady && ems.canWrite);
    assert.notEqual(ui.process.pid,ems.process.pid);
    assert.equal(await h.request('/'),200);
    assert.equal(h.owner.eosRuntimeControl.view('devices').operationReason, 'EOS_RUNTIME_MIGRATION_BLOCKED');
});

test('a live EMS standby acquires a fresh confirmed release without a browser request', {timeout:15000}, async t => {
    let released=false;
    const m={allowsStartup:()=>released,status:()=>({phase:released?'NOT_NEEDED':'BLOCKED'}),async verifyRuntime() {}};
    const h=await hostedTlsFixture(t,async()=>{}, {realProcess:true,migration:m,
        configure:({owner})=>{
            processRuntimePaths.set(owner,path.join(__dirname,'fixtures','eos-ui-process-runtime.cjs'));
            owner.unsubscribeForeignStatesAsync=async()=>{};
            owner.unsubscribeForeignObjectsAsync=async()=>{};
            owner.eosOwnership={canWrite:()=>released,status:()=>({allowed:released,reason:released?'CONTROLLER_HANDOVER_CONFIRMED':'MIGRATION_BLOCKED'})};
        }});
    t.after(()=>h.owner.eosModuleHost.stop());
    h.web.startEosOperationalServices();
    const until=async predicate=>{
        const end=Date.now()+4000;
        while (!predicate() && Date.now()<end) await new Promise(resolve=>setTimeout(resolve,25));
        assert.ok(predicate());
    };
    const view=()=>h.runtime.status().ems;
    await until(()=>view().process.standby===true && view().process.lastHeartbeatAt>0);
    assert.equal(view().emsReady,false);assert.equal(view().canWrite,false);
    const pid=view().process.pid;
    assert.equal(await h.request('/'),200);assert.equal(h.foreignWrites(),0);
    released=true;
    await until(()=>view().emsReady===true && view().canWrite===true);
    assert.equal(view().process.pid,pid);assert.notEqual(view().process.standby,true);
});

test('migration startup fence keeps login and authenticated recovery reachable without operational startup', async t => {
    const h = await hostedTlsFixture(t, async () => assert.fail('blocked migration must not initialize devices'), {
        migration: { allowsStartup: () => false, allowsWrites: () => false }, writable: false,
    });
    assert.equal(h.runtime.status().state, 'blocked');
    assert.equal(h.runtime.status().emsReady, false);
    assert.equal(h.owner.eosModuleHost.running, false);
    assert.equal(h.migrationCalls(), 0); assert.equal(h.foreignWrites(), 0, JSON.stringify(h.foreignWriteCalls()));
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/system/recovery'), 200);
    assert.equal(await h.request('/system/recovery', { auth: false }), 302);
    assert.notEqual(await h.request('/api/smarthome/toggle', { method: 'POST' }), 200);
    // Even a late explicit attempt cannot override the coordinator's revoked ownership.
    await h.runtime.startOperational();
    assert.equal(h.runtime.status().state, 'blocked');
    assert.equal(h.migrationCalls(), 0); assert.equal(h.foreignWrites(), 0, JSON.stringify(h.foreignWriteCalls()));
    assert.equal(h.owner.eosModuleHost.running, false);
});


test('verified nexowatt TLS authority opens login for anonymous/expired sessions and dashboard for an active session', async t => {
    const h = await hostedTlsFixture(t, async () => {});
    const named = (url, cookie) => tlsRequest(h.server, h.cert, { host: 'nexowatt',
        ...(cookie ? { cookie } : {}) }, 'GET', url, undefined, 'nexowatt');
    assert.equal(await named('/', undefined), 303);
    assert.equal(await named('/login.html', undefined), 200);
    assert.equal(await named('/', 'fixture=admin'), 200);
    assert.equal(await named('/api/eos/modules/devices', 'fixture=admin'), 200);
    h.setSessionRole('installer');
    assert.equal(await named('/api/eos/modules/devices', 'fixture=admin'), 403);
    h.setSessionActive(false);
    assert.equal(await named('/', 'fixture=admin'), 303);
    assert.equal(await named('/api/eos/modules/devices', 'fixture=admin'), 401);
    assert.equal(await named('/', 'fixture=expired-invalid'), 303);
});

test('module host crosses the actual private hosted UI bridge and returns implementation feedback', async t => {
    const h = await hostedTlsFixture(t, async () => {});
    const host = h.owner.eosModuleHost;
    const feedback = []; let facade;
    const moduleFactory = { validateConfig: value => ({ ...value, enabled: value.enabled === true }),
        createHostedModule(options) { facade = options.adapter; return {
            start: async () => {}, stop: async () => {}, getStatus: () => ({}),
            onMessage: message => feedback.push(message),
        }; } };
    host.options.factories = { devices: moduleFactory, eebus: moduleFactory };
    h.owner.decrypt = value => JSON.parse(value).content;
    h.owner.config.eosModules = { eebus: { v: 1, encrypted: JSON.stringify({ content: '{"enabled":true}' }) } };
    h.owner.eosLicenseService.allowsEmbeddedModule = () => h.owner.eosLicenseService.statusView().valid;
    h.owner.unsubscribeForeignStatesAsync = async () => {};
    await host.start(); t.after(() => host.stop());
    // Hardware/EMS readiness is a fixture. Host routing, runtime entry method,
    // capability proof, API validation and reverse feedback are production code.
    const instance = h.instance(); instance._hostedOperational = true; instance._nwLicenseOk = true;
    instance.config.installerConfig = { para14a: true }; instance.config.countryProfile = { country: 'DE' };
    instance.emsEngine = { mm: {}, stop() {} }; instance._nwLicenseAllowsAppId = () => true;
    instance._nwRequestImmediateEmsTick = () => true;
    const api = instance._para14aEebusApi; await api.init();
    const source = 'eos-admin.0.eebus';
    const send = (command, message) => new Promise(resolve => facade.sendTo('eos-admin.0', command, message, resolve));
    const hello = await send('nexowatt.para14a.hello.v1', { apiVersion: 1, sourceInstance: source, bridgeHeartbeatSec: 30 });
    assert.equal(hello.accepted, true);
    const accepted = await send('nexowatt.para14a.command.v1', {
        schema: 'nexowatt.para14a.command.v1', apiVersion: 1, sourceInstance: source, commandId: 'full-host-contract',
        operation: 'limitConsumption', active: true, limitW: 4200, receivedAtMs: Date.now(),
        validUntilMs: Date.now() + 60000, heartbeatAtMs: Date.now(), heartbeatTimeoutMs: 60000,
    });
    assert.equal(accepted.accepted, true); assert.equal(api.ingress.limitW, 4200);
    assert.equal(api._sendImplementationFeedback(source, { status: 'applied' }), true);
    assert.equal(feedback.length, 1); assert.equal(feedback[0].command, 'nexowatt.para14a.implementation.v1');
    h.setLicensed(false);
    assert.equal((await send('nexowatt.para14a.hello.v1', { apiVersion: 1, sourceInstance: source })).accepted, false);
    assert.equal(api._sendImplementationFeedback(source, { status: 'applied' }), false);
    assert.equal(feedback.length, 1);
});

test('valid license and stalled operational startup cannot hold the HTTPS login or recovery console hostage', async t => {
    const pending = deferred();
    const h = await hostedTlsFixture(t, function () { return pending.promise; });
    assert.equal(h.runtime.status().state, 'idle');
    assert.equal(h.migrationCalls(), 0, 'shell construction must not initialize devices');
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/api/auth/status'), 200);
    assert.equal(h.migrationCalls(), 0, 'a request before the owner readiness signal must not arm operational startup');
    const starting = h.runtime.startOperational();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.migrationCalls(), 1);
    assert.equal(h.runtime.status().state, 'starting');
    h.instance().emsEngine = { stop() {} }; // mere allocation is deliberately not readiness
    assert.equal(h.runtime.status().emsReady, false);
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/system/recovery'), 200);
    assert.equal(await h.request('/system/recovery', { auth: false }), 302);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST' }), 503);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST', csrf: false }), 403);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST', auth: false }), 401);
    assert.equal(h.foreignWrites(), 0, JSON.stringify(h.foreignWriteCalls()));
    // Stop fences immediately and may confirm only after the startup dependency settles.
    // Its late answer must not resume the next setup operation or report EMS-ready.
    let laterSteps = 0;
    h.instance().ensureInfoConnectionState = async () => { laterSteps++; };
    let stopSettled = false;
    const stopping = h.runtime.stop().then(() => { stopSettled = true; });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(stopSettled, false);
    assert.equal(h.runtime.status().state, 'stopping');
    assert.equal(h.runtime.status().canWrite, false);
    pending.resolve(); await Promise.all([starting, stopping]);
    assert.equal(laterSteps, 0);
    assert.equal(h.runtime.status().state, 'stopped');
    assert.equal(h.runtime.status().emsReady, false);
    await h.runtime.startOperational();
    await assert.rejects(h.runtime.start(), /EOS_UI_STOPPING/);
    assert.equal(h.migrationCalls(), 1);
});

test('operational initialization failure leaves HTTPS recovery up and refuses real UI commands', async t => {
    const h = await hostedTlsFixture(t, async function () { throw new Error('fixture configuration read failed'); });
    await h.runtime.startOperational();
    h.instance().emsEngine = { stop() {} };
    assert.equal(h.runtime.status().state, 'degraded');
    assert.equal(h.runtime.status().emsReady, false);
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/system/recovery'), 200);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST' }), 503);
    // Local status now uses the same namespace-qualified write guard as actuator writes.
    // Permit only the exact pre-abort connection report; no physical/control target escaped.
    assert.deepEqual(h.foreignWriteCalls(), [['eos-admin.0.info.connection', { val: true, ack: true }]]);
    await h.runtime.startOperational();
    assert.equal(h.migrationCalls(), 1, 'failed partial startup must not duplicate configuration/timers on requests');
    assert.equal(h.server.listening, true);
});

test('hosted EMS readiness rejects retained failed, fenced or unscheduled engine references', async t => {
    const h = await hostedTlsFixture(t, async () => {});
    const instance = h.instance();
    instance._hostedStartup = { state: 'ready', error: '' };
    instance.emsEngine = { _timer: {}, _reconfiguring: false, stop() {} };
    instance._nwEmsInitError = '';
    assert.equal(h.runtime.status().emsReady, true);
    instance._nwEmsInitError = 'TEST_PARTIAL_INIT_FAILURE';
    assert.equal(h.runtime.status().emsReady, false);
    instance._nwEmsInitError = '';
    instance.emsEngine._reconfiguring = true;
    assert.equal(h.runtime.status().emsReady, false);
    instance.emsEngine._reconfiguring = false;
    instance.emsEngine._timer = null;
    assert.equal(h.runtime.status().emsReady, false);
});

for (const lost of ['license', 'ownership']) {
    test(`late startup completion after ${lost} loss cannot revive control`, async t => {
        const pending = deferred();
        const h = await hostedTlsFixture(t, function () { return pending.promise; });
        const starting = h.runtime.startOperational();
        await new Promise(resolve => setImmediate(resolve));
        let laterSteps = 0;
        h.instance().ensureInfoConnectionState = async () => { laterSteps++; };
        if (lost === 'license') h.setLicensed(false); else h.setWritable(false);
        pending.resolve(); await starting;
        assert.equal(laterSteps, 0);
        assert.equal(h.runtime.status().state, 'degraded');
        assert.equal(h.runtime.status().emsReady, false);
        assert.equal(await h.request('/login.html', { auth: false }), 200);
        assert.equal(await h.request('/system/recovery'), 200);
        assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST' }), 503);
        assert.equal(h.foreignWrites(), 0, JSON.stringify(h.foreignWriteCalls()));
        h.setLicensed(true); h.setWritable(true);
        await assert.rejects(h.instance().setForeignStateAsync('device.0.control', true), /EOS_UI_OWNERSHIP_LOST/);
        assert.equal(h.foreignWrites(), 0, JSON.stringify(h.foreignWriteCalls()));
        await h.runtime.startOperational();
        assert.equal(h.migrationCalls(), 1, 'lost admission requires operator restart, not an automatic partial retry');
    });
}

test('an unexpected operational promise rejection is contained without closing HTTPS', async t => {
    const h = await hostedTlsFixture(t, async function () {});
    h.instance().onReady = async () => { throw new Error('fixture unexpected operational rejection'); };
    await assert.rejects(h.runtime.startOperational(), /fixture unexpected operational rejection/);
    assert.equal(h.runtime.status().state, 'degraded');
    assert.equal(h.runtime.status().emsReady, false);
    assert.equal(await h.request('/login.html', { auth: false }), 200);
    assert.equal(await h.request('/system/recovery'), 200);
    assert.equal(await h.request('/api/smarthome/toggle', { method: 'POST' }), 503);
    assert.equal(h.server.listening, true);
    assert.ok(h.logs.some(value => value.startsWith('EOS_UI_STARTUP_FAILED:')));
});


for (const [lost, rejectedOperation] of [['license', false], ['ownership', false], ['ownership', true]]) {
    test(`optional startup catch cannot erase observed ${lost} loss after authority returns${rejectedOperation ? ' (rejected operation)' : ''}`, async t => {
        const h = await hostedTlsFixture(t, async function () {});
        const instance = h.instance();
        for (const method of ['ensureInfoConnectionState', 'ensureLicenseStates', '_nwInitLicense', 'ensureInstallerStates']) {
            instance[method] = async () => {};
        }
        let optionalEntered = false; let deniedReads = 0; let laterSteps = 0;
        const grant = h.owner.eosLicenseService.statusView();
        instance.delObjectAsync = async () => {
            optionalEntered = true;
            if (rejectedOperation) {
                deniedReads++;
                h.setWritable(false);
                try { await instance.setForeignStateAsync('device.0.control', true); }
                finally { h.setWritable(true); }
                return;
            }
            // The post-await authority check observes one denial. Every subsequent
            // read succeeds, modelling restoration before the next startup step.
            if (lost === 'license') {
                h.owner.eosLicenseService.statusView = () => ++deniedReads === 1
                    ? { valid: false, coreEnabled: false } : grant;
            } else {
                h.owner.eosOwnership.canWrite = () => ++deniedReads !== 1;
            }
        };
        instance.ensureSettingsStates = async () => {
            laterSteps++;
            throw new Error('fixture: revoked startup reached a later non-optional operation');
        };
        const Module = require('node:module');
        const originalLoad = Module._load;
        Module._load = function (name, ...args) {
            if (name === '@iobroker/adapter-core') return { getAbsoluteInstanceDataDir: () => '/tmp/nexowatt-startup-admission-test' };
            return originalLoad.call(this, name, ...args);
        };
        try { await h.runtime.startOperational(); }
        finally { Module._load = originalLoad; }
        assert.equal(optionalEntered, true, 'fault must occur inside the genuinely caught optional cleanup step');
        assert.ok(deniedReads >= 1);
        assert.equal(laterSteps, 0, 'an optional catch may not grant a new admission to the same startup');
        assert.equal(h.runtime.status().state, 'degraded');
        assert.equal(h.runtime.status().error, lost === 'license' ? 'EOS_UI_LICENSE_LOST' : 'EOS_UI_OWNERSHIP_LOST');
        assert.equal(h.runtime.status().emsReady, false);
        assert.equal(instance._nwShuttingDown, true, 'runtime resources must be cleaned after the latched abort');
        assert.equal(await h.request('/login.html', { auth: false }), 200);
        assert.equal(await h.request('/system/recovery'), 200);
        await assert.rejects(instance.setForeignStateAsync('device.0.control', true), /EOS_UI_OWNERSHIP_LOST/);
        // Initial shell/start heartbeat reports are local, acknowledged telemetry.
        // Compare all dispatched writes exactly so control targets or ack:false cannot hide.
        assert.deepEqual(h.foreignWriteCalls(), [
            ['eos-admin.0.info.connection', { val: true, ack: true }],
            ['eos-admin.0.info.connection', { val: true, ack: true }],
        ]);
    });
}

test('the explicit HTTPS-ready diagnostic requires a live listener and is suppressed after close', async t => {
    const logs = [];
    const server = https.createServer(certificate(), (_req, res) => res.end());
    t.after(() => close(server));
    const web = Object.assign(Object.create(Web.prototype), {
        settings: { secure: true }, server: { server }, adapter: { log: { info: value => logs.push(value) } },
    });
    const address = { host: '127.0.0.1', port: await freePort() };
    assert.equal(web.logListenerReady(address), false);
    assert.equal(logs.length, 0);
    await listenEosServer(server, { bind: address.host, port: address.port });
    assert.equal(web.logListenerReady(address), true);
    assert.deepEqual(logs, [`EOS_HTTPS_READY: https server listening on 127.0.0.1:${address.port}; login and system console available`]);
    web.closed = true;
    assert.equal(web.logListenerReady(address), false);
    assert.equal(logs.length, 1);
});

// Actual parent Web mount, bundled OAuth issuer/session security and a fresh
// cookie jar; only the controller DB/password backend is synthetic.
async function pausedRecoveryFixture(t, readTimeout = false) {
    const { EosModuleConfigStore } = require('../src/lib/eosModuleConfigStore');
    const { EosSessionSecurity } = webRequire('./eosSessionSecurity');
    const { createEosCookieNamespace } = require('../src/lib/eosCookieNamespace');
    const { createOAuth2Server } = webRequire('./vendor/webserver');
    const h = await hostedTlsFixture(t, async () => {}, { realProcess: true, mountTimeout: 7000,
        configure: async ({ owner, web, app, harness }) => {
            // No installed controller exists in this fixture. Keep the actual UI,
            // EMS and IPC, and replace only adapter-core's filesystem locator.
            const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'eos-recovery-login-'));
            const runtimePath = path.join(temp, 'actual-ui.cjs');
            const uiFile = path.resolve(__dirname, '../ui/main.js');
            const core = createRequire(uiFile).resolve('@iobroker/adapter-core');
            fs.writeFileSync(runtimePath, `const id=${JSON.stringify(core)}; require.cache[id]={id,filename:id,loaded:true,exports:{getAbsoluteInstanceDataDir:()=>${JSON.stringify(temp)}}}; module.exports=require(${JSON.stringify(uiFile)});`);
            processRuntimePaths.set(owner, runtimePath);
            t.after(async () => { await owner.eosHostedRuntime?.stop(); fs.rmSync(temp, { recursive: true, force: true }); });
            owner.config.auth = true; web.settings.auth = true;
            owner.unsubscribeForeignStatesAsync = async () => {};
            owner.unsubscribeForeignObjectsAsync = async () => {};
            owner.encrypt = value => 'fixture:' + Buffer.from(value).toString('base64');
            owner.decrypt = value => Buffer.from(value.slice(8), 'base64').toString();
            if (!readTimeout) {
                const store = new EosModuleConfigStore(owner, { moduleIds: ['runtime'] });
                await store.save('runtime', { v: 1, encrypted: owner.encrypt(JSON.stringify({ v: 1,
                    enabled: { ui: false, devices: true, eebus: true, backup: true, ocpp: true } })) });
            } else {
                const read = owner.getForeignObjectAsync;
                owner.getForeignObjectAsync = id => id === 'eos-admin.0.modules.runtime.configuration'
                    ? new Promise(() => {}) : read(id);
            }
            harness.objects.set('system.user.operator', { _id: 'system.user.operator', type: 'user',
                common: { enabled: true, password: 'synthetic-hash' }, native: { nexowattEosAccount: { passwordInitialized: true } } });
            const group = { _id: 'system.group.administrator', type: 'group',
                common: { name: 'Administrators', members: ['system.user.operator'], acl: {} } };
            owner.getObjectViewAsync = async (_design, search) => ({ rows: search === 'group' ? [{ id: group._id, value: group }] : [] });
            const sessions = new Map();
            owner.getSession = (id, done) => {
                const row = sessions.get(id);
                done(row && row.expiresAt > Date.now() ? structuredClone(row.value) : null);
            };
            owner.setSession = (id, ttl, value, done) => {
                sessions.set(id, { expiresAt: Date.now() + ttl * 1000, value: structuredClone(value) });
                done?.(null);
            };
            owner.destroySession = async (id, done) => { sessions.delete(id); done?.(); };
            owner.checkPassword = (name, password, done) => done(name === 'operator' && password === 'fixture-passphrase', 'system.user.' + name);
            owner.eosSessionSecurity = new EosSessionSecurity(owner);
            t.after(() => owner.eosSessionSecurity.stop());
            const boundary = new UnifiedSessions(owner, { secure: true, externalOrigin: '',
                resolveAccess: req => web.getEosRequestAccess(req),
                firstLogin: (user, role) => web.getEosFirstLoginPasswordState(user, role),
                getLicense: () => owner.eosLicenseService.statusView() });
            web.unified = boundary;
            const cookies = createEosCookieNamespace(owner.namespace);
            app.use(cookies.middleware);
            app.use(express.json({ limit: '20kb' }));
            app.post('/api/auth/login', (req, res, next) => boundary.prepareLogin(req, res, next));
            app.post('/api/auth/logout', (req, res) => boundary.logout(req, res));
            const { ttl, refreshTokenTtlDays } = require('../io-package.json').native;
            const model = createOAuth2Server(owner, { app, secure: true, accessLifetime: ttl, refreshLifetime: refreshTokenTtlDays * 86400,
                noBasicAuth: true, authorizationCode: false, dynamicClientRegistration: false, loginPage: '/login.html' });
            owner.eosSessionSecurity.bindOAuthModel(model);
        } });
    const jar = new Map();
    const origin = `https://127.0.0.1:${h.server.address().port}`;
    const browser = (pathname, options = {}) => new Promise((resolve, reject) => {
        const req = https.request(origin + pathname, { ca: h.cert, method: options.method || 'GET', headers: {
            origin, cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
            ...(options.body ? { 'content-type': 'application/json' } : {}), ...options.headers,
        } }, res => {
            const chunks = []; res.on('data', data => chunks.push(data)); res.on('error', reject);
            res.on('end', () => {
                for (const cookie of res.headers['set-cookie'] || []) {
                    const pair = cookie.split(';')[0]; const index = pair.indexOf('=');
                    jar.set(pair.slice(0, index), pair.slice(index + 1));
                }
                const bytes = Buffer.concat(chunks);
                const text = bytes.toString(); let json;
                try { json = JSON.parse(text); } catch {}
                resolve({ status: res.statusCode, headers: res.headers, bytes, text, json });
            });
        });
        req.setTimeout(5000, () => req.destroy(new Error(`recovery request timeout at ${pathname}`)));
        req.on('error', reject); req.end(options.body ? JSON.stringify(options.body) : undefined);
    });
    return { ...h, browser };
}

test('active HTTPS cookie login survives the first OAuth lifetime, then expires exactly one idle hour after the last input', { timeout: 20000 }, async t => {
    const h = await pausedRecoveryFixture(t);
    const start = Date.now();
    const minute = 60_000;
    t.mock.timers.enable({ apis: ['Date'], now: start });
    // Both production clocks advance together. Network, request and cleanup timers stay real.
    h.owner.eosSessionSecurity.now = () => Date.now() - start;
    const at = elapsed => t.mock.timers.setTime(start + elapsed);
    const idle = async () => (await h.browser('/api/auth/idle?admin=1')).json;
    const login = async () => {
        const signedIn = await h.browser('/api/auth/login', { method: 'POST', body: { user: 'operator', password: 'fixture-passphrase' } });
        assert.equal(signedIn.status, 200);
        assert.deepEqual(signedIn.json, { ok: true });
        const cookie = signedIn.headers['set-cookie'].find(value => value.startsWith('nexowatt_eos_admin_0_access_token='));
        assert.match(cookie, /HttpOnly/i);
        assert.match(cookie, /Secure/i);
        return cookie.split(';')[0];
    };
    const sessionPost = (pathname, state) => h.browser(pathname, { method: 'POST', body: {}, headers: { 'x-nw-csrf': state.csrfToken } });

    await login();
    let state = await idle();
    assert.equal(state.idleExpiresAt - state.serverNow, 60 * minute);
    at(60 * minute - 1);
    assert.equal((await h.browser('/api/eos/runtime')).status, 200);
    assert.equal((await idle()).idleExpiresAt - Date.now(), 1);
    at(60 * minute);
    assert.equal((await h.browser('/api/eos/runtime')).status, 401);
    assert.equal((await idle()).authenticated, false);

    await login();
    state = await idle();
    const family = state.sessionKey;
    for (const minutesSinceLogin of [45, 80, 115, 150]) {
        at((60 + minutesSinceLogin) * minute);
        assert.equal((await h.browser('/api/eos/runtime')).status, 200, `protected request at +${minutesSinceLogin} min`);
        const input = await sessionPost('/api/auth/activity?admin=1', state);
        assert.equal(input.status, 200, `operator input at +${minutesSinceLogin} min`);
        state = input.json;
        assert.equal(state.sessionKey, family);
        assert.equal(state.idleExpiresAt - state.serverNow, 60 * minute);
    }
    at(270 * minute - 1);
    assert.equal((await h.browser('/api/eos/runtime')).status, 200);
    assert.equal((await idle()).idleExpiresAt - Date.now(), 1);
    at(270 * minute);
    assert.equal((await idle()).authenticated, false);
    assert.equal((await h.browser('/api/eos/runtime')).status, 401);

    const cookie = await login();
    const afterLogin = await idle();
    assert.equal(afterLogin.authenticated, true);
    assert.equal((await sessionPost('/api/auth/logout', afterLogin)).status, 200);
    assert.equal((await h.browser('/api/eos/runtime', { headers: { cookie } })).status, 401);
});

for (const readTimeout of [false, true]) test(`parent login remains usable with ${readTimeout ? 'timed-out runtime configuration' : 'persisted UI pause'} and a fresh admin session`, { timeout: 20000 }, async t => {
    const h = await pausedRecoveryFixture(t, readTimeout);
    assert.equal(h.runtime.status().process.pid, null);
    const redirect = await h.browser('/runtime/');
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.location, '/login.html?admin=1&returnTo=%2Fruntime%2F');
    const login = await h.browser(redirect.headers.location);
    assert.equal(login.status, 200, login.text);
    assert.match(login.text, /id="loginForm"/);
    assert.match(login.text, /href="\/security\/trust\/"/);
    const trust = await h.browser('/security/trust/');
    assert.equal(trust.status, 200); assert.match(trust.text, /Zertifikat noch nicht bereitgestellt/);
    assert.equal((await h.browser('/security/trust/root.cer')).status, 404, 'never substitute an unvalidated controller certificate');
    for (const asset of ['/static/login.css', '/static/runtime-base.js', '/static/pwa.js', '/static/login.js',
        '/static/nexowatt-eos-logo.png', '/manifest.webmanifest', '/assets/icons/nexowatt-192.png', '/sw.js']) {
        const response = await h.browser(asset);
        assert.equal(response.status, 200, asset);
        assert.equal(response.headers['x-content-type-options'], 'nosniff', asset);
        assert.match(response.headers['cache-control'], asset.endsWith('.png') ? /public, max-age=0, must-revalidate/ : /no-store/, asset);
    }
    // The OS icon downloader does not share a login session and must not need
    // a working UI child. Probe Apple's conventional paths while PID is null.
    for (const asset of ['/apple-touch-icon-eos-v2.png', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png',
        '/apple-touch-icon-180x180.png', '/apple-touch-icon-180x180-precomposed.png',
        '/assets/icons/nexowatt-180.png?v=083e11ab28ec']) {
        const response = await h.browser(asset, { headers: { cookie: '' } });
        assert.equal(response.status, 200, asset);
        assert.match(response.headers['content-type'], /^image\/png/, asset);
        assert.equal(response.headers.location, undefined, asset);
        assert.equal(response.bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', asset);
        assert.deepEqual(response.bytes, fs.readFileSync(path.resolve(__dirname, '../ui/www/assets/icons/nexowatt-180.png')), asset);
        const head = await h.browser(asset, { method: 'HEAD', headers: { cookie: '' } });
        assert.equal(head.status, 200, asset); assert.equal(head.bytes.length, 0, asset);
        assert.match(head.headers['content-type'], /^image\/png/, asset);
        const cached = await h.browser(asset, { headers: { cookie: '', 'if-none-match': response.headers.etag } });
        assert.equal(cached.status, 304, asset); assert.equal(cached.bytes.length, 0, asset);
        assert.equal((await h.browser(asset, { headers: { origin: 'https://foreign.invalid' } })).status, 403, asset);
    }
    assert.equal(h.runtime.status().process.pid, null, 'public image probes must not start the presentation process');
    assert.equal(h.runtime.status().ems.process.pid, null, 'public image probes must not start the EMS process');
    assert.equal((await h.browser('/static/login.js', { headers: { origin: 'https://foreign.invalid' } })).status, 403);
    assert.equal((await h.browser('/api/eos/runtime')).status, 401);
    const signedIn = await h.browser('/api/auth/login', { method: 'POST', body: { user: 'operator', password: 'fixture-passphrase' } });
    assert.equal(signedIn.status, 200, signedIn.text); assert.deepEqual(signedIn.json, { ok: true });
    assert.equal((await h.browser('/runtime/')).status, 200);
    const state = await h.browser('/api/eos/runtime');
    assert.equal(state.status, 200, state.text);
    const ui = state.json.processes.find(row => row.id === 'ui');
    assert.equal(ui.controls.enabled, !readTimeout ? false : true);
    assert.equal(ui.pid, null); assert.equal(ui.active, false);
    if (readTimeout) {
        assert.equal(ui.controls.reason, 'EOS_RUNTIME_CONFIG_TIMEOUT');
        assert.equal(ui.controls.canEnable, false);
    } else {
        const resume = h.runtime.resume;
        h.runtime.resume = async () => { try { await resume(); } catch (error) { h.logs.push(String(error?.stack || error)); throw error; } };
        const action = await h.browser('/api/eos/runtime/ui/control', { method: 'POST', headers: { 'x-nw-csrf': state.json.csrfToken },
            body: { action: 'enable', expectedRevision: ui.controls.revision } });
        assert.equal(action.status, 202, action.text);
        await h.owner.eosRuntimeControl.whenIdle();
        assert.ok(h.runtime.status().process.pid > 0, JSON.stringify({ state: h.runtime.status(), controls: h.owner.eosRuntimeControl.view('ui'), logs: h.logs }));
        assert.equal(h.runtime.status().ems.process.pid, null, 'enabling presentation does not enable a previously paused EMS');
        const path = '/api/eos/dashboard/process-status';
        const before = await h.browser(path);
        assert.equal(before.status, 200, before.text);
        assert.ok(before.json.paused.includes('ems'));
        assert.ok(!before.json.failed.includes('ui') && !before.json.failed.includes('ems'));
        const childPid = h.runtime.status().ui.process.pid;
        assert.ok(Number.isInteger(childPid) && childPid > 1 && childPid !== process.pid);
        process.kill(childPid, 'SIGKILL');
        const deadline = Date.now() + 6000;
        let after;
        do {
            await new Promise(resolve => setTimeout(resolve, 20));
            after = await h.browser(path);
        } while (!after.json?.failed?.includes('ui') && Date.now() < deadline);
        assert.equal(after.status, 200, after.text);
        assert.equal(after.json.state, 'fault');
        assert.ok(after.json.failed.includes('ui'), after.text);
        assert.ok(after.json.paused.includes('ems') && !after.json.failed.includes('ems'), after.text);
        assert.doesNotMatch(after.text, /lastError|generation|pid|csrfToken|stack/i);

    }
});
