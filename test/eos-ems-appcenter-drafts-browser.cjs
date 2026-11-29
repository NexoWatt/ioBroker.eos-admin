'use strict';

// Real Installer form, app buttons, HTTP and saved patch. Sessions and the plant are local fixtures.
const assert = require('node:assert/strict');
const http = require('node:http');
const puppeteer = require('puppeteer');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');
const { editionPolicy } = require('../src/lib/eosLicensePolicy');

async function run() {
    const h = await createHarness();
    let browser, server;
    try {
        const a = h.adapter;
        h.bridge.getLicense = () => ({ valid: true, coreEnabled: true, edition: 'pro', ...editionPolicy('pro') });
        a.config = structuredClone(require('../ui/io-package.json').native);
        a._hostedStartup = { state: 'ready' };
        const apps = { charging: { installed: true, enabled: true }, operatingStrategies: { installed: true, enabled: true }, meshMicrogrid: { installed: true, enabled: false },
            relay: { installed: false, enabled: false }, energyLedger: { installed: false, enabled: false } };
        const seed = { emsApps: { apps }, nlP1: { staleTimeoutSec: 300 },
            chargeKiosk: { stations: [{ id: 'station1', name: 'Vorhanden', token: 'fixture-station-only' }] } };
        a.config.port = 8188;
        h.owner.subscribeForeignStates = () => {};
        h.owner.unsubscribeForeignStates = () => {};
        a.startHistorieExportTimer = () => {};
        delete a.persistInstallerConfigToState;
        h.states.set(a.namespace + '.installer.configJson', { val: JSON.stringify(seed), ack: true, ts: Date.now() });
        await a.migrateNativeConfig();
        await a.loadInstallerConfigFromState();
        a._nwApplyInstallerRuntime = async () => {};
        a.nwWriteUserdataBackup = async () => {};
        server = http.createServer(async (req, res) => {
            if (['/api/auth/status', '/api/session/me'].includes(new URL(req.url, 'http://localhost').pathname)) {
                const session = await h.bridge.resolveAccess(req);
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ enabled: true, configured: true, mode: 'iobroker', protectWrites: true,
                    authed: !!session, authenticated: !!session, user: session?.user, role: session?.role || 'none',
                    capabilities: session?.capabilities || [], csrfToken: session?.csrfToken || '' }));
            }
            a._hostedApp(req, res);
        });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        const base = 'http://127.0.0.1:' + server.address().port;
        const token = await h.login('installer');
        browser = await puppeteer.launch({ executablePath: process.env.EOS_CHROMIUM_PATH || puppeteer.executablePath(),
            headless: true, args: ['--disable-dev-shm-usage'] });
        const page = await browser.newPage();
        await page.setCookie({ name: 'fixture', value: token, url: base });
        await page.goto(base + '/ems-apps.html?nwAdmin=1');
        await page.waitForFunction(() => !!document.querySelector('#app_relay_installed') &&
            !!document.querySelector('[data-ck-field="name"]'), { timeout: 15000 }).catch(async error => {
            throw new Error('Installer startup: ' + await page.$eval('#nw-emsapps-status', el => el.textContent), { cause: error });
        });
        const evidence = await page.evaluate(() => {
            const change = (selector, value) => {
                const el = document.querySelector(selector);
                el.value = value;
                el.dispatchEvent(new Event('change', { bubbles: true }));
            };
            const installed = app => document.querySelector(`[data-toggle-for="app_${app}_installed"] [data-value="true"]`).click();
            const p1 = '[data-nlp1-field="staleTimeoutSec"]';
            const kiosk = '[data-ck-field="name"]';
            const initialFrame = document.querySelector('#meshMicrogridConfigSlot iframe');
            document.querySelector('#osAddRule').click();
            change('[data-os-rule-field="name"]', 'Ladeziel Kundengarage');
            change('[data-os-rule-target-field="dueTime"]', '07:00');
            const toggle = (kind, state) => document.querySelector('[data-toggle-for="app_operatingStrategies_' + kind + '"] [data-value="' + state + '"]').click();
            toggle('installed', false);
            toggle('installed', true);
            toggle('enabled', true);
            document.querySelector('#osRunSimulation').click();
            change(p1, '471');
            change('#chargeKioskEnabled', 'true');
            change('[data-nlp1-dp="importPowerW"]', 'meter.0.grid.import');
            change(kiosk, 'Entwurf');
            installed('relay');
            installed('energyLedger');
            const result = { cardCount: document.querySelectorAll('[data-app-catalog-card]').length,
                p1AfterToggle: document.querySelector(p1).value, kioskAfterToggle: document.querySelector(kiosk).value,
                sameMeshFrame: !!initialFrame && document.querySelector('#meshMicrogridConfigSlot iframe') === initialFrame,
                ledgerMounted: !!document.querySelector('#ledgerPartnerSlot iframe'),
                relayNavigation: !!document.querySelector('[data-app-config-nav="relay"]') };
            document.querySelector('#chargeKioskAddStation').click();
            return { ...result, p1AfterAdd: document.querySelector(p1).value, kioskAfterAdd: document.querySelector(kiosk).value,
                relayStillInstalled: document.querySelector('#app_relay_installed').checked,
                kioskCount: document.querySelectorAll('[data-charge-kiosk-station-row]').length };
        });
        assert.deepEqual(evidence, { cardCount: 22, p1AfterToggle: '471', kioskAfterToggle: 'Entwurf', sameMeshFrame: true,
            ledgerMounted: true, relayNavigation: true, p1AfterAdd: '471', kioskAfterAdd: 'Entwurf', relayStillInstalled: true, kioskCount: 2 });
        await page.$eval('[data-ck-field="fastPriceEurPerKwh"]', el => { el.value = '0'; });
        const posted = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/installer/config');
        await page.click('#nw-emsapps-save');
        const response = await posted;
        assert.equal(response.status(), 200);
        const saved = JSON.parse(h.states.get(a.namespace + '.installer.configJson').val);
        assert.equal(saved.nlP1.staleTimeoutSec, 471);
        assert.equal(saved.chargeKiosk.stations[0].name, 'Entwurf');
        assert.equal(saved.nlP1.datapoints.importPowerW, 'meter.0.grid.import');
        assert.equal(saved.chargeKiosk.stations.length, 2);
        assert.equal(saved.emsApps.apps.chargeKiosk.enabled, true);
        assert.equal(a.config.chargeKiosk.enabled, true);
        assert.equal(saved.chargeKiosk.stations[0].solarPriceEurPerKwh, undefined);
        assert.equal(saved.chargeKiosk.stations[0].fastPriceEurPerKwh, 0);
        assert.equal(saved.emsApps.apps.relay.installed, true);
        assert.equal(saved.emsApps.apps.energyLedger.installed, true);
        assert.equal(saved.operatingStrategies.rules[0].name, 'Ladeziel Kundengarage');
        assert.equal(saved.operatingStrategies.rules[0].target.dueTime, '07:00');
        assert.equal(saved.operatingStrategies.rules[0].executionEnabled, false);
        await page.reload();
        await page.waitForFunction(() => document.querySelector('[data-os-rule-field="name"]')?.value === 'Ladeziel Kundengarage');
        assert.equal(await page.$eval('[data-os-rule-target-field="dueTime"]', el => el.value), '07:00');
        console.log(JSON.stringify({ browser: await browser.version(), ...evidence, saved: true }));
    } finally {
        if (browser) await browser.close();
        if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
        await new Promise(resolve => h.adapter.onUnload(resolve));
        await h.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
