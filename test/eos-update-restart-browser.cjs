'use strict';

// Real dashboard document, update client and access gate. Only the status service is simulated.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const puppeteer = require('puppeteer');

async function run() {
    const root = process.env.EOS_MIGRATION_PACKAGE_ROOT || path.resolve(__dirname, '..');
    const www = path.join(root, 'ui', 'www');
    const version = require(path.join(root, 'package.json')).version;
    const previous = '9.0.43';
    const staticFiles = new Map([
        ['/', ['index.html', 'text/html']], ['/static/auth.js', ['auth.js', 'application/javascript']],
        ['/static/runtime-base.js', ['runtime-base.js', 'application/javascript']],
        ['/static/eos-updates.js', ['eos-updates.js', 'application/javascript']],
        ['/static/eos-updates.css', ['eos-updates.css', 'text/css']], ['/static/styles.css', ['styles.css', 'text/css']],
    ]);
    const session = { mode: 'iobroker', enabled: true, configured: true, protectWrites: true, authed: true,
        authenticated: true, user: 'system.user.fixture', role: 'customer', capabilities: ['frontend.open'],
        csrfToken: crypto.randomBytes(32).toString('hex') };
    let state = 'installing';
    let mutations = 0;
    let statusReads = 0;
    const server = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://localhost').pathname;
        res.setHeader('Cache-Control', 'no-store');
        if (req.method !== 'GET') { mutations++; res.writeHead(405); return res.end(); }
        if (url === '/api/auth/status' || url === '/api/eos-update/status') {
            res.setHeader('Content-Type', 'application/json');
            if (url === '/api/auth/status') return res.end(JSON.stringify(session));
            statusReads++;
            return res.end(JSON.stringify({ state, installedVersion: state === 'installed' ? version : previous,
                availableVersion: version, source: 'npm-latest', canStart: false, checkedAt: Date.now() }));
        }
        const asset = staticFiles.get(url);
        if (!asset) { res.writeHead(404); return res.end(); }
        res.setHeader('Content-Type', asset[1] + '; charset=utf-8');
        res.end(fs.readFileSync(path.join(www, asset[0])));
    });
    const listen = port => new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
    const close = async () => {
        if (!server.listening) return;
        const closed = new Promise(resolve => server.close(resolve));
        server.closeAllConnections(); await closed;
    };
    let browser;
    try {
        await listen(0);
        const port = server.address().port;
        browser = await puppeteer.launch({ executablePath: process.env.EOS_CHROMIUM_PATH || puppeteer.executablePath(),
            headless: true, args: ['--disable-background-networking'] });
        const page = await browser.newPage();
        await page.goto('http://127.0.0.1:' + port);
        await page.waitForFunction(() => document.querySelector('#eosUpdateNotice')?.textContent.includes('Update läuft'));
        await close();
        await page.waitForFunction(() => document.querySelector('#eosUpdateNotice')?.textContent.includes('automatisch geprüft'));
        const offline = await page.$eval('#eosUpdateNotice', el => ({ text: el.textContent, visible: el.checkVisibility() }));
        assert.equal(offline.visible, true); assert.ok(offline.text.includes(version));
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForFunction(() => document.querySelector('#nwAuthGate .nw-update-reconnect')?.checkVisibility());
        assert.equal(await page.$eval('main', el => el.inert), true);
        state = 'installed';
        await listen(port);
        await page.waitForFunction(() => document.querySelector('#eosUpdateNotice')?.textContent.includes('Installation der neuen EOS-Version wurde bestätigt'));
        assert.equal(await page.$eval('main', el => el.inert), false);
        assert.equal(mutations, 0);
        console.log(JSON.stringify({ version, browser: await browser.version(), disconnected: true, remainedVisible: true,
            lockedUntilAuthenticated: true, reconnectedWithoutReload: true, confirmedVersion: version, statusReads, mutations }));
    } finally {
        if (browser) await browser.close();
        await close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
