'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const test = require('node:test');
const { createRequire } = require('node:module');
const esbuild = createRequire(require.resolve('tsx/package.json'))('esbuild');
const puppeteer = require('puppeteer');

const root = path.join(__dirname, '..');
const frontend = process.env.EOS_OVERVIEW_SOURCE_DIR || path.join(root, 'src-admin');
const chargingCases = [
    { charging: { displayActualW: null, actualPowerQuality: 'incomplete' }, label: 'Ist unbekannt' },
    { charging: { displayActualW: 11000, actualPowerQuality: 'measured' }, label: 'Ist 11,0 kW' },
    { charging: { displayActualW: 0, actualPowerQuality: 'measured' }, label: 'Ist 0 W' },
    { charging: { displayActualW: 0, actualPowerQuality: 'idle' }, label: 'Ist 0 W (Stillstand bestätigt)' },
    { charging: { displayActualW: 3600, actualPowerQuality: 'idle' }, label: 'Ist 3,6 kW' },
    { charging: { actualPowerQuality: 'incomplete', displayActualW: 9800, knownMeasuredW: 3200 },
        label: 'Ist unbekannt', detail: 'gemessener Teilwert 3,2 kW' },
    { charging: { actualW: 0 }, label: 'Ist unbekannt' },
    { charging: { actualW: 7000 }, label: 'Ist unbekannt', detail: 'Regelwert 7,0 kW' },
    { charging: { actualPowerQuality: 'measured', displayActualW: '0' }, label: 'Ist unbekannt' },
    { charging: { actualPowerQuality: 'measured', displayActualW: false, targetW: null }, label: 'Ist unbekannt', target: 'Soll unbekannt' },
];

test('both Admin overviews render charging measurements, idle, partial and legacy evidence separately from setpoints', async t => {
    const react = await esbuild.build({
        stdin: {
            contents: `import React from 'react';
                import { createRoot } from 'react-dom/client';
                import Overview from './src/components/Intro/NexoWattEmsOverview';
                createRoot(document.getElementById('app-paper')).render(
                    React.createElement(Overview, { socket: window.NEXOWATT_EOS_ADMIN_SOCKET })
                );`,
            resolveDir: frontend,
        },
        nodePaths: [path.join(root, 'src-admin/node_modules')],
        define: { 'process.env.NODE_ENV': '"production"' },
        bundle: true, write: false, platform: 'browser', format: 'iife',
    });
    const legacy = await fs.readFile(path.join(frontend, 'public/js/eos-ems-overview.js'), 'utf8');
    const browser = await puppeteer.launch({
        executablePath: process.env.EOS_CHROMIUM_PATH || await puppeteer.executablePath(),
        headless: true,
        args: ['--disable-dev-shm-usage'],
    });
    t.after(() => browser.close());

    for (const [renderer, script] of [['React', react.outputFiles[0].text], ['native', legacy]]) {
        await t.test(renderer, async () => {
            const page = await browser.newPage();
            try {
                await page.setContent('<section id="app-paper"></section>');
                await page.evaluate(() => {
                    window.NEXOWATT_EOS_ACCESS_ROLE = 'admin';
                    window.NEXOWATT_EOS_ADMIN_SOCKET = {
                        getCurrentInstance: () => 'eos-admin.0',
                        getForeignStates: pattern => pattern.endsWith('.alive')
                            ? { 'system.adapter.eos-admin.0.alive': { val: true } }
                            : { 'eos-admin.0.info.adminOverview.summaryJson': { val: window.sample, ts: Date.now() } },
                    };
                });
                await page.addScriptTag({ content: script });
                for (const [index, fixture] of chargingCases.entries()) {
                    for (const fromPublisher of [true, false]) {
                        const headline = `Prüfung ${index} ${fromPublisher}`;
                        const snapshot = {
                            headline, available: true, updatedAt: Date.now(),
                            charging: { available: true, actualW: 0, targetW: 11000, reservedW: 200, ...fixture.charging },
                            ...(fromPublisher ? { currentDecisions: [{ subsystem: 'charging', title: 'Ladepunkt',
                                details: 'Ist 999 W · Soll 999 W' }] } : {}),
                        };
                        await page.evaluate(value => {
                            window.sample = JSON.stringify(value);
                            document.dispatchEvent(new Event('visibilitychange'));
                        }, snapshot);
                        await page.waitForFunction(title => document.querySelector('.eos-ems-overview-header h2')?.textContent === title, {}, headline);
                        const readings = await page.evaluate(() => {
                            const metric = Array.from(document.querySelectorAll('.eos-ems-overview-metric'))
                                .find(el => el.querySelector('span')?.textContent === 'Lademanagement');
                            return [metric?.querySelector('strong')?.textContent, document.querySelector('.eos-ems-overview-decision small')?.textContent];
                        });
                        const metric = `${fixture.label} · ${fixture.target ?? 'Soll 11,0 kW'}`;
                        const detail = [metric, fixture.detail, 'reserviert 200 W'].filter(Boolean).join(' · ');
                        assert.deepEqual(readings, [metric, detail], `${renderer}: ${headline}`);
                    }
                }
            } finally {
                await page.close();
            }
        });
    }
});
