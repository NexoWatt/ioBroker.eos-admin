'use strict';
/** Actual EOS owner mount and TLS creator; only controller identity/database are fixtures.
 * The UI factory explicitly stays in-process for this controller fixture; actual
 * hosted assets and auth routes remain real. Child isolation has separate tests.
 * Verifies anonymous metadata transport, not iOS installation or customer CA trust. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const https = require('node:https');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const express = require('express');
const { UnifiedSessions } = require('../src/lib/eosUnifiedBoundary');
const { installIdleSession } = require('./fixtures/eos-idle-session.cjs');
const root = path.resolve(__dirname, '..');

function loadWeb(dataDir) {
    const emitted = process.env.EOS_TEST_RUNTIME === 'build';
    const file = path.join(root, emitted ? 'build/lib/web.js' : 'src/lib/web.ts');
    const localRequire = createRequire(file); const source = fs.readFileSync(file, 'utf8');
    const code = emitted ? source : require('typescript').transpileModule(source, { compilerOptions: { target: 9, module: 1, esModuleInterop: true } }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, module: { exports }, __dirname: path.dirname(file), __filename: file,
        Buffer, URL, Error, console, process, setTimeout, clearTimeout,
        require(name) {
            if (name === './eosSplitRuntime') return {
                createEosSplitRuntime(adapter, bridge) {
                    const hosted = localRequire(path.join(root, 'ui/main.js')).createHostedRuntime(adapter, bridge);
                    return Object.assign(hosted, { startEms: hosted.start, pause: hosted.stop, pauseEms: hosted.stop,
                        resume: hosted.start, resumeEms: hosted.start });
                },
            };
            if (name === '@iobroker/adapter-core') return { EXIT_CODES: { ADAPTER_REQUESTED_TERMINATION: 11 }, I18n: {}, controllerDir: path.join(root, 'node_modules/iobroker.js-controller'), getAbsoluteInstanceDataDir: () => dataDir };
            if (!emitted && name.startsWith('.') && fs.existsSync(path.resolve(path.dirname(file), `${name}.ts`))) return require('tsx/cjs/api').require(path.resolve(path.dirname(file), `${name}.ts`), file);
            return localRequire(name);
        },
    }, { filename: file, timeout: 5000 });
    return exports;
}
function certificate() {
    const forge = createRequire(require.resolve('@iobroker/js-controller-common-db'))('node-forge');
    const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const key = pair.privateKey.export({ format: 'pem', type: 'pkcs1' });
    const cert = forge.pki.createCertificate(); cert.publicKey = forge.pki.publicKeyFromPem(pair.publicKey.export({ format: 'pem', type: 'spki' }));
    cert.serialNumber = '01' + crypto.randomBytes(15).toString('hex');
    cert.validity.notBefore = new Date(Date.now() - 60000); cert.validity.notAfter = new Date(Date.now() + 3600000);
    const subject = [{ name: 'commonName', value: 'EOS PWA test' }]; cert.setSubject(subject); cert.setIssuer(subject);
    cert.setExtensions([{ name: 'basicConstraints', cA: true }, { name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }, { type: 2, value: 'localhost' }] }, { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, keyCertSign: true }]);
    cert.sign(forge.pki.privateKeyFromPem(key), forge.md.sha256.create()); return { key, cert: forge.pki.certificateToPem(cert) };
}
function attributes(html, tag) {
    return [...html.matchAll(new RegExp('<' + tag + '\\b[^>]*>', 'gi'))].map(match => Object.fromEntries([...match[0].matchAll(/([a-z-]+)\s*=\s*["']([^"']*)["']/gi)].map(value => [value[1].toLowerCase(), value[2]])));
}
function pngSize(bytes) {
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

test('a configured HTTPS proxy keeps per-site WebClip identifiers across app restarts', async t => {
    const handler = process.env.EOS_TEST_RUNTIME === 'build'
        ? require('../build/lib/eosIosWebClip.js')
        : require('tsx/cjs/api').require(path.join(root, 'src/lib/eosIosWebClip.ts'), __filename);
    const http = require('node:http');
    const publicOrigin = 'https://anlage.example:9443';
    const pathname = '/ios/NexoWatt-EOS.mobileconfig';
    const getProfile = async (id, externalOrigin, host, url = pathname) => {
        const app = express();
        const boundary = new UnifiedSessions({}, {secure:false, externalOrigin});
        handler.registerIosWebClip(app, {baseDir:root, externalOrigin, allow: req => boundary.requestAllowed(req), installationId: async () => id});
        const server = http.createServer(app);
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            return await new Promise((resolve,reject) => {
                http.get({hostname:'127.0.0.1',port:server.address().port,path:url,headers:{Host:host}}, res => {
                    const chunks = [];
                    res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({status:res.statusCode,text:Buffer.concat(chunks).toString()}));
                }).on('error',reject);
            });
        } finally { await new Promise(resolve => server.close(resolve)); }
    };
    const first = await getProfile('one',publicOrigin,'anlage.example:9443');
    assert.equal(first.status,200);
    assert.ok(first.text.includes('<string>' + publicOrigin + '/</string>'));
    assert.deepEqual(await getProfile('one',publicOrigin,'anlage.example:9443'), first);
    const identifiers = p => [...p.text.matchAll(/<key>Payload(?:UUID|Identifier)<\/key><string>([^<]+)<\/string>/g)].map(m=>m[1]);
    const siteTwo = await getProfile('two',publicOrigin,'anlage.example:9443');
    assert.equal(siteTwo.status,200);
    assert.equal(identifiers(first).length,4);
    assert.ok(identifiers(siteTwo).every(value=>!identifiers(first).includes(value)));
    assert.equal((await getProfile('one',publicOrigin,'other.example')).status,403);
    assert.equal((await getProfile('one','','127.0.0.1')).status,403);
    assert.equal((await getProfile('',publicOrigin,'anlage.example:9443')).status,503);
});

test('fresh anonymous HTTPS launch exposes actual login branding and PWA icons while configuration remains protected', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pwa-tls-')); t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const { default: Web, createEosServer } = loadWeb(directory); const tls = certificate();
    let licensed = false, passwordRequired = false;
    const token = 'a'.repeat(40);
    const instance = { _id: 'system.adapter.eos-admin.0', type: 'instance', common: { enabled: true }, native: { auth: true, secure: true, port: 8188, eosUi: {}, leCollection: false } };
    const owner = { namespace: 'eos-admin.0', instance: 0, config: instance.native,
        log: { error() {}, warn() {}, info() {}, debug() {} }, setTimeout, clearTimeout,
        getCertificatesAsync: async () => [tls, false],
        getForeignObjectAsync: async id => {
            if (id === 'system.meta.uuid') return { native: { uuid: '52d36acb-76dc-47f3-916c-da3343ce81aa' } };
            return id === instance._id ? structuredClone(instance) : null;
        },
        getForeignStateAsync: async () => null,
        setForeignStateAsync: async () => assert.fail('anonymous assets cannot write device states'),
        eosLicenseService: { statusView: () => ({ valid: licensed, coreEnabled: licensed }) },
        eosOwnership: { canWrite: () => false, status: () => ({ allowed: false }) },
    };
    const session = await installIdleSession(owner, { token }); t.after(() => session.cleanup());
    const unified = new UnifiedSessions(owner, { secure: true, externalOrigin: '', resolveAccess: async req => req.headers.cookie === `access_token=${token}` ? { userId: 'system.user.operator', role: 'admin', groups: [] } : { userId: null, role: 'enduser', groups: [] }, firstLogin: async () => ({ required: passwordRequired }), getLicense: () => owner.eosLicenseService.statusView() });
    const app = express(); const web = Object.assign(Object.create(Web.prototype), { baseDir: root, server: { app }, adapter: owner, settings: { secure: true }, systemRequests: new WeakSet(), unified });
    await web.mountUnifiedRuntime(); app.use((_req, res) => res.status(404).end());
    const server = await createEosServer(app, owner, { secure: true, acmeChallenge: false });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(async () => { await owner.eosHostedRuntime.stop(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
    const origin = `https://127.0.0.1:${server.address().port}`;
    const request = (pathname, method = 'GET', authenticated = false, opts = {}) => new Promise((resolve, reject) => {
        const headers = { ...(authenticated ? { Cookie: `access_token=${token}` } : {}), ...opts.headers };
        const req = https.request((opts.origin ?? origin) + pathname, { method, headers, servername: opts.servername, ca: opts.ca ?? tls.cert, rejectUnauthorized: true, agent: false, timeout: 3000 }, res => {
            const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks) }));
        }); req.on('error', reject); req.on('timeout', () => req.destroy(new Error('PWA request timeout'))); req.end();
    });
    const launch = await request('/'); assert.equal(launch.status, 303); assert.equal(launch.headers.location, '/login.html?returnTo=%2F');
    const profilePath = '/ios/NexoWatt-EOS.mobileconfig';
    const firstProfile = await request(profilePath);
    assert.equal(firstProfile.status, 200);
    assert.match(firstProfile.headers['content-type'], /^application\/x-apple-aspen-config\b/);
    assert.match(firstProfile.headers['content-disposition'], /attachment;.*NexoWatt-EOS\.mobileconfig/);
    assert.equal(firstProfile.headers['cache-control'], 'no-store');
    const profile = firstProfile.bytes.toString('utf8');
    assert.ok(profile.includes('<key>URL</key><string>' + origin + '/</string>'));
    assert.equal(profile.match(/com\.apple\.webClip\.managed/g).length, 1);
    assert.match(profile, /<key>FullScreen<\/key><true\/>/);
    assert.match(profile, /<key>IsRemovable<\/key><true\/>/);
    const expectedIcon = fs.readFileSync(path.join(root, 'ui/www/assets/icons/nexowatt-180.png'));
    assert.deepEqual(Buffer.from(profile.match(/<data>([\w+/=]+)<\/data>/)[1], 'base64'), expectedIcon);
    const profileHead = await request(profilePath, 'HEAD');
    assert.equal(profileHead.status, 200);
    assert.equal(profileHead.headers['content-length'], String(firstProfile.bytes.length));
    assert.equal(profileHead.bytes.length, 0);
    assert.deepEqual((await request(profilePath, 'GET', false, {headers:{'X-Forwarded-Host':'other.example'}})).bytes, firstProfile.bytes);
    assert.equal((await request(profilePath, 'GET', false, { servername: 'localhost', headers:{Host:'other.example:' + server.address().port} })).status, 403);
    assert.equal((await request(profilePath, 'GET', false, { headers:{Host:'127.0.0.1:1'} })).status, 403);
    assert.equal((await request(profilePath + '?target=other')).status, 403);
    const login = await request(launch.headers.location); assert.equal(login.status, 200); assert.match(login.headers['content-type'], /^text\/html/);
    const html = login.bytes.toString('utf8'); assert.match(html, /id="loginForm"/);
    const images = attributes(html, 'img'); assert.ok(images.length >= 1);
    for (const image of images) {
        const url = new URL(image.src, origin); assert.equal(url.origin, origin);
        const loaded = await request(url.pathname + url.search); assert.equal(loaded.status, 200, image.src);
        assert.equal(loaded.headers.location, undefined); assert.match(loaded.headers['content-type'], /^image\/png/); pngSize(loaded.bytes);
    }
    const links = attributes(html, 'link'); const apple = links.find(link => link.rel === 'apple-touch-icon'); assert.ok(apple);
    assert.equal(apple.href, '/assets/icons/nexowatt-192.png');
    const icon = await request(apple.href, 'GET', false, { headers: { 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Dest': 'image' } });
    assert.equal(icon.status, 200); assert.match(icon.headers['content-type'], /^image\/png/);
    assert.equal(icon.headers.location, undefined);
    assert.equal(pngSize(icon.bytes), '192x192');
    assert.deepEqual(icon.bytes, fs.readFileSync(path.join(root, 'ui/www/assets/icons/nexowatt-192.png')));
    for (const alias of ['/apple-touch-icon-eos-v2.png', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png', '/apple-touch-icon-180x180.png', '/apple-touch-icon-180x180-precomposed.png', '/assets/icons/nexowatt-180.png?v=083e11ab28ec']) {
        const fallback = await request(alias); assert.equal(fallback.status, 200, alias); assert.match(fallback.headers['content-type'], /^image\/png/);
        assert.deepEqual(fallback.bytes, expectedIcon);
    }
    assert.ok(icon.headers.etag);
    const conditional = await request(apple.href, 'GET', false, { headers: { 'If-None-Match': icon.headers.etag } });
    assert.equal(conditional.status, 304);
    assert.equal(conditional.bytes.length, 0);
    const foreign = await request(apple.href, 'GET', false, { headers: { Origin: 'https://other.invalid', 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Dest': 'image' } });
    assert.equal(foreign.status, 403);
    const manifestLink = links.find(link => link.rel === 'manifest'); assert.ok(manifestLink);
    const manifestResponse = await request(manifestLink.href); assert.equal(manifestResponse.status, 200); assert.match(manifestResponse.headers['content-type'], /^application\/manifest\+json/);
    const manifest = JSON.parse(manifestResponse.bytes); const manifestUrl = new URL(manifestLink.href, origin);
    const homeIcon = manifest.icons.find(image => image.sizes === '192x192' && image.purpose === 'any');
    assert.equal(new URL(homeIcon.src, manifestUrl).href, new URL(apple.href, origin).href);
    assert.equal(new URL(manifest.start_url, manifestUrl).href, origin + '/'); assert.equal(new URL(manifest.scope, manifestUrl).href, origin + '/');
    for (const image of manifest.icons) {
        const url = new URL(image.src, manifestUrl); assert.equal(url.origin, origin);
        const loaded = await request(url.pathname); assert.equal(loaded.status, 200); assert.match(loaded.headers['content-type'], /^image\/png/); assert.equal(pngSize(loaded.bytes), image.sizes);
    }
    for (const protectedPath of ['/api/ems/status', '/api/installer/config', '/config', '/static/ems-apps.html']) {
        const response = await request(protectedPath); assert.ok([401, 303].includes(response.status), `${protectedPath} must remain protected`);
        assert.ok(!response.bytes.toString().includes('configPatch'));
    }
    assert.ok([401, 403].includes((await request('/apple-touch-icon-180x180.png', 'POST')).status));
    assert.ok([401, 403].includes((await request(apple.href, 'POST')).status));
    const head = await request(apple.href, 'HEAD'); assert.equal(head.status, 200); assert.match(head.headers['content-type'], /^image\/png/); assert.equal(head.bytes.length, 0);
    const publicAssets = [apple.href, manifestLink.href, '/static/nexowatt-eos-logo.png', '/apple-touch-icon-precomposed.png', '/apple-touch-icon-180x180.png', '/apple-touch-icon-180x180-precomposed.png'];
    const activation = await request('/', 'GET', true); assert.equal(activation.status, 302); assert.equal(activation.headers.location, '/nexowatt/license');
    assert.equal((await request('/api/ems/status', 'GET', true)).status, 402);
    for (const pathname of publicAssets) assert.equal((await request(pathname, 'GET', true)).status, 200, `activation: ${pathname}`);
    licensed = true; passwordRequired = true;
    const password = await request('/', 'GET', true); assert.equal(password.status, 302); assert.equal(password.headers.location, '/system/?passwordSetup');
    assert.equal((await request('/api/installer/config', 'GET', true)).status, 403);
    for (const pathname of publicAssets) assert.equal((await request(pathname, 'GET', true)).status, 200, `password setup: ${pathname}`);

    // Same owner routes over a device certificate signed by the EOS local CA.
    // Use the IP default TLS context and fetch metadata before a session and
    // after the operational runtime stops. Install UI behavior is iOS-owned.
    const manager = web.tlsManager;
    const { pending } = await manager.createLocalCertificate({ names: ['127.0.0.1'] });
    const rootPem = manager.publicLocalCertificate('root', pending.requestId);
    await manager.activateLocalCertificate({ requestId: pending.requestId, rootFingerprint: pending.rootFingerprint });
    await owner.eosHostedRuntime.stop();
    const managed = await createEosServer(app, owner, { secure: true, acmeChallenge: false }, manager);
    await new Promise(resolve => managed.listen(0, '127.0.0.1', resolve));
    t.after(() => { managed.closeAllConnections(); return new Promise(resolve => managed.close(resolve)); });
    const managedOptions = { origin: `https://127.0.0.1:${managed.address().port}`, ca: rootPem };
    const managedIcon = await request(apple.href, 'GET', false, managedOptions);
    assert.equal(managedIcon.status, 200);
    assert.deepEqual(managedIcon.bytes, icon.bytes);
    assert.equal((await request('/login.html', 'GET', false, managedOptions)).status, 200);
    const pausedProfile = await request(profilePath, 'GET', false, managedOptions);
    assert.equal(pausedProfile.status, 200);
    assert.ok(pausedProfile.bytes.includes('<key>URL</key><string>' + managedOptions.origin + '/</string>'));
    assert.notEqual(pausedProfile.bytes.toString().match(/<key>PayloadUUID<\/key><string>([^<]+)/)[1],
        profile.match(/<key>PayloadUUID<\/key><string>([^<]+)/)[1]);

});
