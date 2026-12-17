'use strict';
// Real settings page, access gate and update UI. All requests are intercepted in memory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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
        let role = 'customer';
        page.on('request', request => {
            const url = new URL(request.url());
            const route = url.pathname;
            if (url.origin !== 'http://127.0.0.1:8188') return request.abort();
            if (assets.has(route)) return request.respond({ contentType: route.endsWith('.html') ? 'text/html; charset=utf-8'
                : route.endsWith('.css') ? 'text/css' : 'application/javascript', body: assets.get(route) });
            const reply = data => request.respond({ contentType: 'application/json', body: JSON.stringify(data) });
            if (route === '/api/auth/status') return reply({ mode: 'iobroker', enabled: true, configured: true, protectWrites: true, authed: true,
                authenticated: true, user: 'system.user.fixture', role, mustChangePassword: false, capabilities: ['frontend.open'], csrfToken: 'a'.repeat(64) });
            if (route === '/api/eos-update/status') return reply({ source: 'npm-latest', state: 'current', installedVersion: '9.0.56', canStart: false });
            if (route.startsWith('/api/eos-update/system/')) {
                mutations.push(route);
                return reply({ state: 'ready', reason: null, checkedAt: Date.now(), indexAt: Date.now() - 600000,
                    nodeVersion: '24.22.1', npmVersion: '11.19.1', npmSource: 'bundled', rebootRequired: true,
                    packages: [{ name: 'libssl3:arm64', installed: '3.0.17-1~deb12u1', version: '3.0.17-1~deb12u2', security: true }],
                    planId: 'd'.repeat(48), expiresAt: Date.now() + 120000 });
            }
            if (route.startsWith('/api/') || route === '/config') return reply({});
            return request.respond({ status: 404 });
        });
        await page.goto('http://127.0.0.1:8188/settings.html#updates');
        await page.waitForSelector('#eosUpdateCheck', { visible: true, timeout: 5000 });
        const visible = () => page.$eval('#eosUpdateSystem', el => el.checkVisibility());
        assert.equal(await visible(), false);
        const changeRole = async next => {
            role = next;
            await page.evaluate(() => window.NW_AUTH.refreshStatus());
        };
        await changeRole('installer'); assert.equal(await visible(), false);
        await changeRole('admin'); assert.equal(await visible(), true); assert.deepEqual(mutations, []);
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
        assert.deepEqual(mutations, ['/api/eos-update/system/check']);
        console.log(JSON.stringify({ browser: await browser.version(), adminVisible: true, customerHidden: true, installerHidden: true,
            mobile: true, requestCount: mutations.length, installationRequests: 0 }));
    } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
