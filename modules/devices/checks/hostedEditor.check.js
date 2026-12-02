'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const puppeteer = require('puppeteer');
const { redact, restoreSecrets } = require('../../../src/lib/eosModuleHost');
const root = path.resolve(__dirname, '../../..');

test('full hosted device editor loads profiles, edits and saves through the authenticated host contract', async t => {
    const errors = []; const received = [];
    let config = { enabled: false, pollIntervalMs: 5000, modbusTimeoutMs: 2000, registerAddressOffset: 0,
        devices: [{ id: 'battery1', enabled: true, name: 'Initial', category: 'BATTERY', templateId: 'battery.bmw.BatteryBmwImpl', protocol: 'modbusTcp', connection: { host: '192.0.2.1', port: 502, unitId: 1, password: 'fixture-only', customRetainedOption: 7 } },
            { id: 'pump', enabled: true, name: 'WPM', category: 'HEAT', manufacturer: 'OVUM', templateId: 'heat.ovum.mira.wpm', protocol: 'modbusTcp', connection: { host: '192.0.2.2', unitId: 111 } },
            { id: 'rtu', enabled: true, name: 'WPM RTU', category: 'HEAT', manufacturer: 'OVUM', templateId: 'heat.ovum.mira.wpm', protocol: 'modbusRtu', connection: { path: '/dev/ttyUSB0', unitId: 112, writePassword: 0 } },
            { id: 'future', enabled: false, name: 'Second model', category: 'HEAT', manufacturer: 'OVUM', templateId: 'fixture.second.wpm', protocol: 'modbusTcp', connection: { host: '192.0.2.3', unitId: 111 } },
            { id: 'foreign', enabled: false, name: 'Other controller', category: 'HEAT', manufacturer: 'OVUM', templateId: 'fixture.unverified.hsm', protocol: 'modbusTcp', connection: { host: '192.0.2.5', unitId: 111 } },
            { id: 'unsupported', enabled: false, name: 'New method', category: 'HEAT', manufacturer: 'OVUM', templateId: 'fixture.unknown.login', protocol: 'modbusTcp', connection: { host: '192.0.2.4', unitId: 111, writePassword: 0 } }] };
    const assets = {
        '/modules/devices/': 'modules/devices/admin/index.html',
        '/modules/devices/vendor/jquery.js': 'adminWww/lib/js/jquery-3.8.0.min.js',
        '/modules/devices/vendor/materialize.js': 'adminWww/lib/js/materialize.js',
        '/modules/devices/vendor/materialize.css': 'adminWww/lib/css/materialize.css',
        '/modules/devices/vendor/adapter.css': 'adminWww/css/adapter.css',
        '/modules/devices/templates.json': 'modules/devices/lib/templates.json',
        '/modules/shared/eos-module.css': 'modules/shared/eos-module.css',
        '/system/img/eos/nexowatt-eos-brand-wide.png': 'adminWww/img/eos/nexowatt-eos-brand-wide.png',
    };
    for (const file of ['host-bridge.js', 'ems-assignment.js', 'modbus-authentication.js', 'index_m.js', 'style.css', 'words.js']) assets[`/modules/devices/${file}`] = `modules/devices/admin/${file}`;
    const server = http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url, 'http://localhost');
            if (url.pathname === '/eos-session-idle.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(); return; }
            if (url.pathname.startsWith('/api/eos/modules/devices')) {
                res.setHeader('Content-Type', 'application/json');
                if (req.method === 'GET') { res.end(JSON.stringify({ config: redact(config), status: { state: 'disabled' }, csrfToken: 'test-csrf' })); return; }
                assert.equal(req.headers['x-nw-csrf'], 'test-csrf');
                let body = ''; for await (const chunk of req) body += chunk;
                const input = JSON.parse(body); received.push({ method: req.method, path: url.pathname, input });
                if (req.method === 'PUT') config = restoreSecrets(input.config, config);
                res.end(JSON.stringify(url.pathname.endsWith('/command') ? { result: [] } : { ok: true })); return;
            }
            const asset = assets[url.pathname];
            if (!asset) { res.writeHead(404).end(); return; }
            const extension = path.extname(asset);
            res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' })[extension]);
            if (url.pathname === '/modules/devices/templates.json') {
                const catalog = JSON.parse(await fs.readFile(path.join(root, asset), 'utf8'));
                const wpm = catalog.templates.find(template => template.id === 'heat.ovum.mira.wpm');
                const future = { ...wpm, id: 'fixture.second.wpm' };
                const unsupported = structuredClone(future);
                unsupported.id = 'fixture.unknown.login';
                unsupported.driverHints.modbus.authentication = 'futureLogin';
                const foreign = { ...catalog.templates.find(t => t.id === 'heat.ovum.mira.hsm'), id: 'fixture.unverified.hsm' };
                catalog.templates.push(future, unsupported, foreign);
                res.end(JSON.stringify(catalog));
                return;
            }
            res.end(await fs.readFile(path.join(root, asset)));
        } catch (error) { errors.push(String(error)); res.writeHead(500).end(); }
    });
    server.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
    const browser = await puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width: 1280, height: 850 });
    await page.goto(`http://127.0.0.1:${server.address().port}/modules/devices/`);
    await page.waitForFunction(() => Number(document.getElementById('tplCount').textContent) > 100);
    assert.equal(await page.evaluate(() => typeof window.EosModbusAuthentication?.modbusAuthentication), 'function');
    assert.equal(await page.$eval('a[href="/system/"]', element => element.textContent), 'EOS Administration');
    await page.click('a[href="#tabDevices"]');
    await page.waitForSelector('[data-action="edit"]', { visible: true });
    await page.click('[data-action="edit"]');
    await page.waitForSelector('#dev_name', { visible: true });
    assert.equal(await page.$eval('#dev_id', el => el.value), 'battery1');
    assert.equal(await page.$eval('#mb_writePass', el => el.disabled), false);
    await page.$eval('#dev_name', element => { element.value = 'Updated in EOS'; element.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('#btnSaveDevice');
    await page.waitForSelector('#modalDevice', { hidden: true });
    await page.waitForSelector('.modal-overlay', { hidden: true });
    const saved = page.waitForResponse(response => new URL(response.url()).pathname === '/api/eos/modules/devices'
        && response.request().method() === 'PUT' && response.status() === 200);
    await Promise.all([saved, page.click('#eosModuleSave')]);
    await page.waitForFunction(() => document.getElementById('eosModuleStatus').textContent.includes('Gerätekonfiguration geladen'));
    assert.equal(config.devices[0].name, 'Updated in EOS');
    assert.equal(config.devices[0].connection.password, 'fixture-only');
    assert.equal(config.devices[0].connection.customRetainedOption, 7);
    assert.equal(config.enabled, false);
    assert.ok(received.some(request => request.method === 'PUT'));
    async function open(id, field) {
        await page.evaluate(id => Array.from(document.querySelectorAll('#devicesTable tbody tr'))
            .find(row => row.querySelector('code')?.textContent === id).querySelector('[data-action="edit"]').click(), id);
        await page.waitForSelector(field, { visible: true });
        const hint = await page.$eval(field, el => el.getAttribute('aria-describedby'));
        const view = await page.$eval('#' + hint, el => {
            let surface = el;
            while (surface.parentElement && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') surface = surface.parentElement;
            return { text: el.textContent, color: getComputedStyle(el).color, background: getComputedStyle(surface).backgroundColor };
        });
        const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(Number)
            .map(n => n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4)
            .reduce((sum, linear, i) => sum + linear * [0.2126, 0.7152, 0.0722][i], 0);
        const contrast = (luminance(view.color) + 0.05) / (luminance(view.background) + 0.05);
        assert.ok(contrast >= 4.5, `MIRA login hint contrast ${contrast.toFixed(2)}: ${view.color} on ${view.background}`);
        return view.text;
    }
    async function commit() {
        await page.click('#btnSaveDevice');
        await page.waitForSelector('#modalDevice', { hidden: true });
        await page.waitForSelector('.modal-overlay', { hidden: true });
        const applied = page.waitForResponse(r => r.url().endsWith('/api/eos/modules/devices') && r.request().method() === 'PUT');
        await Promise.all([applied, page.click('#eosModuleSave')]);
        await page.waitForFunction(() => !document.getElementById('eosModuleSave').disabled &&
            document.getElementById('eosModuleStatus').textContent.includes('Gerätekonfiguration geladen'));
    }
    assert.match(await open('rtu', '#mb_writePass_rtu'), /Code gespeichert.*Unverändert bleibt er erhalten/);
    await commit();
    assert.equal(config.devices.find(d => d.id === 'rtu').connection.writePassword, 0);
    assert.match(await open('pump', '#mb_writePass'), /Kein Code gespeichert.*darf das Feld leer bleiben/);
    await commit();
    assert.equal(config.devices.find(d => d.id === 'pump').connection.writePassword, undefined);
    await open('pump', '#mb_writePass');
    await page.type('#mb_writePass', '1042');
    assert.match(await page.$eval('#modbusLoginHintTcp', el => el.textContent), /Code im Entwurf/);
    await commit();
    assert.match(await open('pump', '#mb_writePass'), /Code gespeichert/);
    assert.equal(await page.$eval('#mb_writePass', el => el.value), '__EOS_SECRET_UNCHANGED__');
    await page.$eval('#mb_writePass', el => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.match(await page.$eval('#modbusLoginHintTcp', el => el.textContent), /zum Entfernen vorgemerkt/);
    await commit();
    assert.match(await open('pump', '#mb_writePass'), /Kein Code gespeichert/);
    assert.equal(config.devices.find(d => d.id === 'pump').connection.writePassword, undefined);
    await page.click('#btnCancelDevice');
    await page.waitForSelector('.modal-overlay', { hidden: true });
    assert.match(await open('future', '#mb_writePass'), /Kein Code gespeichert/);
    await page.type('#mb_writePass', '901287654');
    await page.click('#btnSaveDevice');
    await page.waitForSelector('.modal-overlay', { hidden: true });
    assert.equal(await page.$eval('#jsonPreview', el => JSON.parse(el.textContent).find(d => d.id === 'future').connection.writePassword), '__EOS_SECRET_UNCHANGED__');
    assert.equal(config.devices.find(d => d.id === 'future').connection.writePassword, undefined);
    assert.match(await open('future', '#mb_writePass'), /Code im Entwurf/);
    await page.click('#btnCancelDevice');
    await page.waitForSelector('.modal-overlay', { hidden: true });
    assert.match(await open('unsupported', '#mb_writePass'), /vom Editor nicht unterstützt/);
    assert.equal(await page.$eval('#mb_writePass', el => el.disabled), true);
    const requestsBefore = received.length;
    await page.click('#btnSaveDevice');
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.toast')).some(el => el.textContent.includes('vom Editor nicht unterstützt')));
    assert.equal(received.length, requestsBefore);
    assert.equal(config.devices.find(d => d.id === 'unsupported').connection.writePassword, 0);
    await page.click('#btnCancelDevice');
    await page.waitForSelector('.modal-overlay', { hidden: true });
    assert.match(await open('foreign', '#mb_writePass'), /vom Editor nicht unterstützt/);
    assert.equal(await page.$eval('#mb_writePass', el => el.disabled), true);
    await page.click('#btnCancelDevice');
    assert.deepEqual(errors, []);
    await page.setViewport({ width: 390, height: 844 });
    assert.equal(await page.$eval('#eosModuleSave', element => element.getBoundingClientRect().right <= innerWidth), true);
});
