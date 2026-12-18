'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { setImmediate: nextTurn } = require('node:timers/promises');
const { fixture } = require('./fixtures/eos-kiosk-browser.cjs');

const script = readFileSync(join(__dirname, '../ui/www/login.js'), 'utf8');

test('the Admin login accepts only a local return URL and requires a credential for every account', () => {
    const ts = require('typescript');
    const source = readFileSync(join(__dirname, '../src-admin/src/login/Login.tsx'), 'utf8');
    const start = source.indexOf('private static redirectBack()');
    const end = source.indexOf('render():', start);
    assert.ok(start > 0 && end > start);
    const js = ts.transpileModule('class Login {' + source.slice(start, end) + '} Login;', {
        compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const location = { href: '' };
    const Login = runInNewContext(js, { window: { location }, URL }, { timeout: 1000 });
    for (const [next, expected] of [
        ['https://other.invalid/', './'], ['//other.invalid/path', './'], ['javascript:void(0)', './'],
        ['https://someone@eos.test/system/', './'], ['http://eos.test/system/', './'], ['http://[', './'],
        ['/system/?passwordSetup', 'https://eos.test/system/?passwordSetup'],
        ['#tab-intro', 'https://eos.test/system/#tab-intro'],
    ]) {
        location.href = 'https://eos.test/system/login.html?href=' + encodeURIComponent(next);
        Login.redirectBack();
        assert.equal(location.href, expected);
    }
    const login = new Login();
    let submits = 0;
    login.setState = () => { submits++; };
    for (const username of ['user', 'guest', 'installer', 'admin']) {
        login.state = { username, inProcess: false, password: '' };
        login.onLogin();
    }
    assert.equal(submits, 0);
    login.state.password = 'fixture';
    login.onLogin();
    assert.equal(submits, 1);
});

// Execute the shipped login script. The status stub follows the HTTP kiosk contract
// and simulates a personal account that still has to choose its own password.
async function openLogin(path) {
    const calls = [];
    const redirects = [];
    const controls = new Map();
    function element(id) {
        if (!controls.has(id)) {
            controls.set(id, {
                value: '', hidden: true, classList: { toggle() {} },
                addEventListener(event, callback) { this[event] = callback; },
                setAttribute() {}, focus() {},
            });
        }
        return controls.get(id);
    }
    let signedIn = false;
    const window = {
        location: new URL(path, 'https://eos.test'), setTimeout, clearTimeout, addEventListener() {},
    };
    window.self = window.top = window;
    window.location.replace = target => redirects.push(target);
    const status = {
        mode: 'iobroker', configured: true, enabled: true, protectWrites: true, kioskEnabled: true,
        user: null, userId: null, role: 'none', authed: false, authenticated: false, capabilities: [],
    };
    const identity = { role: 'customer', authed: true, authenticated: true, capabilities: ['frontend.open'] };
    runInNewContext(script, {
        window, document: { getElementById: element, addEventListener() {} }, navigator: { onLine: true },
        URL, URLSearchParams, AbortController, Uint8Array, TextDecoder,
        async fetch(url, options) {
            calls.push([options.method || 'GET', url]);
            if (url === '/api/auth/login' && options.method === 'POST') {
                signedIn = true;
                return Response.json({ ok: true });
            }
            if (signedIn) {
                return Response.json({ ...status, ...identity, user: 'system.user.user', userId: 'system.user.user',
                    mustChangePassword: true, nextUrl: '/system/?passwordSetup' });
            }
            if (url === '/api/auth/status?admin=1') return Response.json(status);
            if (url === '/api/auth/status') return Response.json({ ...status, ...identity, mode: 'kiosk', kiosk: true });
            throw new Error('Unexpected login request');
        },
    });
    await nextTurn();
    return {
        element, redirects, calls,
        async submit() {
            element('loginUser').value = 'user';
            element('loginPassword').value = 'temporary fixture';
            element('loginForm').submit({ preventDefault() {} });
            await nextTurn();
            assert.equal(element('loginPassword').value, '');
        },
    };
}

test('direct account login remains available in kiosk mode and opens customer password setup', async () => {
    const page = await openLogin('/login.html');
    assert.deepEqual(page.redirects, []);
    assert.equal(page.element('loginForm').hidden, false);
    await page.submit();
    assert.deepEqual(page.calls, [
        ['GET', '/api/auth/status?admin=1'], ['POST', '/api/auth/login'], ['GET', '/api/auth/status?admin=1'],
    ]);
    assert.deepEqual(page.redirects, ['/system/?passwordSetup']);
});

test('automatic return after idle still enters the kiosk without a password prompt', async () => {
    const page = await openLogin('/login.html?reason=idle');
    assert.equal(page.element('loginForm').hidden, true);
    assert.deepEqual(page.redirects, ['/']);
    assert.deepEqual(page.calls, [['GET', '/api/auth/status']]);
});

test('explicit administrator login still refuses a customer account in kiosk mode', async () => {
    const page = await openLogin('/login.html?admin=1&returnTo=%2Fsettings.html');
    await page.submit();
    assert.deepEqual(page.redirects, []);
    assert.match(page.element('loginStatus').textContent, /keine Administratorrechte/);
});

test('real kiosk HTTP boundary selects the personal account after password login and enforces setup', async t => {
    const app = await fixture(t);
    const admin = await app.issue();
    const auth = (await app.request('/api/auth/status', admin)).json;
    const enabled = await app.request('/api/eos/kiosk', admin, {
        method: 'PUT', headers: { 'X-NW-CSRF': auth.csrfToken },
        body: JSON.stringify({ enabled: true, revision: 0 }),
    });
    assert.equal(enabled.response.status, 200);
    const customer = structuredClone(app.user);
    customer._id = 'system.user.user';
    customer.native.nexowattEosAccount.forcePasswordChange = true;
    app.objects.set(customer._id, customer);
    const verify = app.owner.checkPassword;
    app.owner.checkPassword = (name, value, done) => name === 'user'
        ? done(value === 'temporary fixture', customer._id)
        : verify(name, value, done);
    const anonymous = await app.request('/api/auth/status');
    assert.equal(anonymous.json.kiosk, true);
    const cookie = anonymous.response.headers.getSetCookie().find(value => value.startsWith('nw_kiosk_')).split(';')[0];
    const personal = await app.request('/api/auth/status?admin=1', null, { headers: { Cookie: cookie } });
    assert.equal(personal.json.authenticated, false);
    assert.equal(personal.json.mode, 'iobroker');
    const login = await app.request('/api/auth/login', null, {
        method: 'POST', headers: { Cookie: cookie },
        body: JSON.stringify({ user: 'user', password: 'temporary fixture' }),
    });
    assert.deepEqual(login.json, { ok: true });
    const access = login.response.headers.getSetCookie().find(value => value.startsWith('access_token=')).split(';')[0];
    const headers = { Cookie: [access, cookie].join('; ') };
    const status = (await app.request('/api/auth/status?admin=1', null, { headers })).json;
    assert.equal(status.kiosk, false);
    assert.equal(status.authenticated, true);
    assert.equal(status.role, 'customer');
    assert.equal(status.mustChangePassword, true);
    assert.equal(status.nextUrl, '/system/?passwordSetup');
    assert.equal((await app.request('/api/state', null, { headers })).response.status, 403);
});
