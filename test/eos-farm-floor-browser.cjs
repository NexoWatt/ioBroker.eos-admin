'use strict';
// Standalone browser regression. Authentication and device I/O are simulated.
// The Installer, configuration HTTP handlers and state serialization are real.
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const puppeteer = require('puppeteer');
const { createHarness } = require('../ui/test/unified/http-harness.cjs');
const { resolveStorageOperatingPolicy } = require('../ui/ems/services/storage-self-consumption-policy');

async function run() {
    const h = await createHarness();
    const adapter = h.adapter;
    let browser;
    try {
        delete adapter.persistInstallerConfigToState;
        adapter.nwWriteUserdataBackup = async () => {};
        adapter._nwApplyInstallerRuntime = async () => {};
        adapter.emsEngine = { stopForReconfigure: async () => {} };
        const initial = {
            storage: { selfMinSocPct: 7 }, storageFarm: { enabled: true, mode: 'pool', storages: [] },
            enableStorageFarm: true, emsApps: { apps: { storagefarm: { installed: true, enabled: true } } },
            installerConfig: { gridConnectionPower: 30000 }, schedulerIntervalMs: 1000,
            settingsConfig: { evcsCount: 0, evcsList: [] },
        };
        adapter._nwInstallerConfigPatch = structuredClone(initial);
        adapter._nwInstallerConfigRawPatch = structuredClone(initial);
        adapter.config = adapter.nwApplyInstallerPatchToRuntimeConfig(adapter.config, structuredClone(initial));
        assert.equal(await adapter.persistInstallerConfigToState(initial), true);
        const token = await h.login('installer');
        const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
        browser = await puppeteer.launch({ headless: true,
            executablePath: process.env.EOS_CHROMIUM_PATH || (existsSync(chrome) ? chrome : puppeteer.executablePath()) });
        const page = await browser.newPage();
        const pageErrors = [];
        page.on('pageerror', error => pageErrors.push(error.message));
        await page.setCookie({ name: 'fixture', value: token, url: h.base });
        await page.setRequestInterception(true);
        page.on('request', request => {
            if (['/api/auth/status', '/api/session/me'].includes(new URL(request.url()).pathname)) {
                return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({
                    enabled: true, configured: true, mode: 'iobroker', protectWrites: true, authenticated: true, authed: true,
                    user: 'system.user.installer', role: 'installer', capabilities: ['appcenter.open', 'mapping.edit'], csrfToken: token,
                }) });
            }
            return request.continue();
        });
        const field = '#storageFarmSelfMinSocPct';
        async function status(text) {
            await page.waitForFunction(part => document.getElementById('nw-emsapps-status')?.textContent.includes(part), {}, text);
        }
        const next = method => page.waitForResponse(r => new URL(r.url()).pathname === '/api/installer/config' && r.request().method() === method);
        function check(config, expected) {
            const farm = config.storageFarm || {};
            assert.equal(Object.hasOwn(farm, 'selfMinSocPct'), expected !== undefined);
            assert.equal(farm.selfMinSocPct, expected);
            assert.equal(config.storage.selfMinSocPct, 7);
            const effective = resolveStorageOperatingPolicy({ selectedTopology: 'farm', storageFarmConfig: farm,
                storageConfig: config.storage, multiUseConfig: config.installerConfig.storageMultiUse });
            assert.equal(effective.self.minSocPct, expected ?? 7);
        }
        async function saveReload(expected) {
            const post = next('POST');
            await page.click('#nw-emsapps-save');
            const response = await post;
            const body = await response.json();
            assert.equal(response.status(), 200, body.error || body.message);
            check(JSON.parse(response.request().postData()).patch, expected);
            check(body.config, expected);
            check(JSON.parse(h.states.get(adapter.namespace + '.installer.configJson').val), expected);
            await status('Gespeichert.');
            const get = next('GET');
            await page.click('#nw-emsapps-reload');
            check((await (await get).json()).config, expected);
            await status('Konfiguration geladen');
            assert.equal(await page.$eval(field, el => el.value), expected == null ? '' : String(expected));
        }
        await page.goto(h.base + '/ems-apps.html?nwAdmin=1');
        await status('Konfiguration geladen');
        await saveReload(undefined);
        for (const value of [0, 5, null]) {
            await page.click('button[data-tab="storagefarm"]');
            await page.waitForSelector(field, { visible: true });
            await page.$eval(field, (el, value) => {
                el.value = value === null ? '' : String(value);
                el.dispatchEvent(new Event('input', { bubbles: true }));
            }, value);
            await saveReload(value);
            if (value === 5) {
                await page.click('button[data-tab="apps"]');
                await page.$eval('#schedulerIntervalMs', el => {
                    el.value = '750';
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                });
                await saveReload(value);
                assert.equal(JSON.parse(h.states.get(adapter.namespace + '.installer.configJson').val).schedulerIntervalMs, 750);
            }
        }
        assert.deepEqual(pageErrors, []);
        console.log(JSON.stringify({ browser: await browser.version(), node: process.version,
            inheritedBefore: 7, valuesSavedAndReloaded: [0, 5], retainedOnUnrelatedSave: 5, inheritedAfterClear: 7, pageErrors }));
    } finally {
        if (browser) await browser.close();
        await h.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
