'use strict';
// Real settings page, access gate and update UI. All requests are intercepted in memory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const puppeteer = require('puppeteer');

async function run() {
    const root = path.resolve(__dirname, '..', 'ui');
    const assets = new Map(['auth.js', 'runtime-base.js', 'styles.css', 'eos-updates.css', 'app.js', 'power-measurements.js',
        'tariff-display.js', 'live-display.js'].map(name => ['/static/' + name, fs.readFileSync(path.join(root, 'www', name))]));
    assets.set('/static/eos-updates.js', fs.readFileSync(path.join(root, 'www/eos-updates.js')));
    assets.set('/settings.html', fs.readFileSync(path.join(root, 'www/settings.html')));
    const browser = await puppeteer.launch({ executablePath: process.env.EOS_CHROMIUM_PATH || await puppeteer.executablePath(),
        headless: true, args: ['--disable-background-networking'] });
    try {
        const page = await browser.newPage();
        await page.setViewport({ width: 390, height: 844 });
        await page.setRequestInterception(true);
        const mutations = [];
        const packages = [
            { name: 'libssl3:arm64', arch: 'arm64', installed: '3.0.17-1~deb12u1', version: '3.0.17-1~deb12u2', security: true },
            { name: 'libabc', arch: 'arm64', installed: 'neu', version: '1:2.1-3+deb12', security: false },
        ];
        let nonce;
        let role = 'customer';
        page.on('request', request => {
            const url = new URL(request.url());
            const route = url.pathname;
            if (url.origin !== 'https://127.0.0.1:8188') return request.abort();
            if (assets.has(route)) return request.respond({ contentType: route.endsWith('.html') ? 'text/html; charset=utf-8'
                : route.endsWith('.css') ? 'text/css' : 'application/javascript', body: assets.get(route) });
            const reply = data => request.respond({ contentType: 'application/json', body: JSON.stringify(data) });
            if (route === '/api/auth/status') return reply({ mode: 'iobroker', enabled: true, configured: true, protectWrites: true, authed: true,
                authenticated: true, user: 'system.user.fixture', role, mustChangePassword: false, capabilities: ['frontend.open'], csrfToken: 'a'.repeat(64) });
            if (route === '/api/eos-update/status') return reply({ source: 'npm-latest', state: 'current', installedVersion: '9.0.56', canStart: false,
                systemSummary: { state: 'available', checkedAt: Date.now(), count: 2, securityCount: 1, nodeAvailable: true,
                    npmAvailable: false, rebootRequired: true } });
            if (route.startsWith('/api/eos-update/system/')) {
                mutations.push({ route, method: request.method(), body: JSON.parse(request.postData() || '{}') });
                if (route.endsWith('/challenge')) {
                    nonce = webcrypto.getRandomValues(new Uint8Array(32));
                    return reply({ mode: 'signed', nonce: Buffer.from(nonce).toString('hex') });
                }
                if (route.endsWith('/refresh')) return reply({ state: 'blocked', reason: 'AUTHORIZATION_FAILED' });
                return reply({ state: 'ready', reason: null, selection: 'security', checkedAt: Date.now(), indexAt: Date.now() - 600000,
                    nodeVersion: '24.22.1', npmVersion: '11.19.1', npmSource: 'bundled', rebootRequired: true,
                    packages, planId: 'd'.repeat(48), expiresAt: Date.now() + 120000,
                    ...(route.endsWith('/start') ? { state: 'submitted', planId: null, expiresAt: null } : {}) });
            }
            if (route.startsWith('/api/') || route === '/config') return reply({});
            return request.respond({ status: 404 });
        });
        await page.goto('https://127.0.0.1:8188/settings.html#updates');
        await page.waitForSelector('#eosUpdateCheck', { visible: true, timeout: 5000 });
        const visible = () => page.$eval('#eosUpdateSystem', el => el.checkVisibility());
        assert.equal(await visible(), false);
        await page.waitForSelector('#eosUpdateSystemNotice', { visible: true, timeout: 5000 });
        assert.match(await page.$eval('#eosUpdateSystemNotice', el => el.textContent), /2 Pakete.*Node\.js.*Systemverwaltung/);
        const changeRole = async next => {
            role = next;
            await page.evaluate(() => window.NW_AUTH.refreshStatus());
        };
        await changeRole('installer'); assert.equal(await visible(), false);
        await changeRole('admin'); assert.equal(await visible(), true); assert.deepEqual(mutations, []);
        await page.select('#eosUpdateSystemSelection', 'security');
        assert.equal(await page.$eval('#eosUpdateSystemRefresh', el => !el.disabled && el.checkVisibility()), true);
        await page.click('#eosUpdateSystemCheck');
        await page.waitForSelector('#eosUpdateSystemReview', { visible: true, timeout: 5000 });
        await page.click('#eosUpdateSystemReview');
        await page.waitForSelector('#eosUpdateSystemStart', { visible: true, timeout: 5000 });
        assert.equal(await page.$eval('#eosUpdateSystemPackages', el => el.scrollWidth <= el.clientWidth), true);
        assert.equal(await page.$eval('#eosUpdateSystem', el => el.getBoundingClientRect().right <= window.innerWidth + 1), true);
        await changeRole('customer'); assert.equal(await visible(), false);
        await changeRole('admin'); assert.equal(await visible(), true);
        assert.equal(await page.$eval('#eosUpdateSystemStart', el => el.disabled && !el.checkVisibility()), true);
        assert.equal(await page.$eval('#eosUpdateSystemPackages', el => el.textContent), '');
        assert.deepEqual(mutations, [{ route: '/api/eos-update/system/check', method: 'POST', body: { selection: 'security' } }]);
        const click = async id => {
            const selector = '#eosUpdateSystem' + id;
            await page.waitForFunction(s => {
                const button = document.querySelector(s);
                return button && button.checkVisibility() && !button.disabled;
            }, { timeout: 5000 }, selector);
            await page.click(selector);
        };
        const displayKey = async () => {
            await page.waitForSelector('#eosUpdateSystemKeyValue', { visible: true, timeout: 5000 });
            return page.$eval('#eosUpdateSystemKeyValue', el => el.textContent);
        };
        // A signed request cannot silently enroll this browser or fall back to a plain request.
        await click('Refresh');
        await page.waitForFunction(() => document.getElementById('eosUpdateSystemStatus').textContent.includes('fehlt der Schlüssel'), { timeout: 5000 });
        assert.deepEqual(mutations.slice(1), [{ route: '/api/eos-update/system/challenge', method: 'POST', body: { action: 'refresh' } }]);
        assert.equal(await page.$eval('#eosUpdateSystemKeys', el => el.open), false);
        await page.click('#eosUpdateSystemKeys summary');
        await click('KeyShow'); await click('KeyCreate');
        const publicHex = await displayKey();
        assert.match(publicHex, /^04[0-9a-f]{128}$/);
        assert.equal(await page.$eval('#eosUpdateSystemKeyValue', el => el.scrollWidth <= el.clientWidth), true);
        assert.equal(mutations.length, 2, 'enrollment is local');
        const privateKeyInfo = await page.evaluate(async () => {
            const req = indexedDB.open('nexowatt-eos-maintenance-v1');
            const db = await new Promise((resolve, reject) => {
                req.onerror = () => reject(req.error);
                req.onsuccess = () => resolve(req.result);
            });
            const read = db.transaction('keys').objectStore('keys').get('approval');
            const keys = await new Promise((resolve, reject) => {
                read.onerror = () => reject(read.error);
                read.onsuccess = () => resolve(read.result);
            });
            db.close();
            return [keys.privateKey.extractable, keys.privateKey.type, keys.privateKey.usages];
        });
        assert.deepEqual(privateKeyInfo, [false, 'private', ['sign']]);
        await changeRole('customer');
        assert.equal(await page.$eval('#eosUpdateSystemKeyValue', el => el.textContent), '');
        role = 'admin';
        await page.reload();
        await page.waitForSelector('#eosUpdateSystemKeys summary', { visible: true, timeout: 5000 });
        await page.click('#eosUpdateSystemKeys summary'); await click('KeyShow');
        assert.equal(await displayKey(), publicHex);
        const verifyingKey = await webcrypto.subtle.importKey('raw', Buffer.from(publicHex, 'hex'),
            { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
        const verify = async (action, rows) => {
            const challenge = mutations.at(-2), submitted = mutations.at(-1);
            const plan = action === 'install' ? { planId: 'd'.repeat(48) } : {};
            assert.deepEqual(challenge, { route: '/api/eos-update/system/challenge', method: 'POST', body: { action, ...plan } });
            const nonceHex = Buffer.from(nonce).toString('hex');
            const signature = submitted.body.proof.signature;
            assert.match(signature, /^[a-f0-9]{128}$/);
            assert.deepEqual(submitted, { route: '/api/eos-update/system/' + (action === 'install' ? 'start' : 'refresh'),
                method: 'POST', body: { ...plan, confirm: true, proof: { nonce: nonceHex, signature } } });
            const signed = list => webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifyingKey, Buffer.from(signature, 'hex'),
                Buffer.from(JSON.stringify(['nexowatt-eos-system-v1', nonceHex, action, list])));
            assert.equal(await signed(rows), true);
            if (rows.length) assert.equal(await signed([...rows].reverse()), false);
        };
        await click('Refresh');
        await page.waitForFunction(() => document.getElementById('eosUpdateSystemStatus').textContent.includes('Freigabe nicht bestätigen'), { timeout: 5000 });
        await verify('refresh', []);
        await page.select('#eosUpdateSystemSelection', 'security');
        await click('Check'); await click('Review');
        assert.equal(mutations.at(-1).route, '/api/eos-update/system/check');
        await click('Start');
        await page.waitForFunction(() => document.getElementById('eosUpdateSystemStatus').textContent.includes('Auftrag an den Host'), { timeout: 5000 });
        await verify('install', packages.map(p => [p.name, p.arch, p.installed, p.version]));
        assert.equal(mutations.length, 7);
        console.log(JSON.stringify({ browser: await browser.version(), adminVisible: true, customerHidden: true, installerHidden: true,
            mobile: true, signedRefresh: true, signedInstall: true, nonExtractableKey: true, interceptedRequests: mutations.length, realHostRequests: 0 }));
    } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
