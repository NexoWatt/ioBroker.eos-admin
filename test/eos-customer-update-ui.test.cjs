'use strict';
/** Deterministic DOM/Fetch lifecycle fixture for the actual TS source; not a rendered-browser geometry test. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const sourceFile = process.env.EOS_UPDATE_UI_SOURCE || path.join(root, 'ui/src-ts/runtime-executables/www/eos-updates.ts');
const source = ts.transpileModule(fs.readFileSync(sourceFile, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
const csrf = 'a'.repeat(64);
const planId = '01234567-89ab-4def-89ab-0123456789ab';
const responseView = (state = 'available', extra = {}) => ({ installedVersion: '9.0.21', availableVersion: '9.0.22', checkedAt: Date.now(),
    source: 'npm-latest', state, canStart: state === 'prepared', reason: null,
    ...(state === 'prepared' ? { planId, expiresAt: Date.now() + 300000 } : {}), ...extra });
const response = (body, status = 200) => ({ status, ok: status >= 200 && status < 300, json: async () => structuredClone(body) });
function deferred() { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }
class EventTargetFixture {
    listeners = new Map();
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
    dispatch(type) { for (const fn of this.listeners.get(type) || []) fn({ type }); }
}
class Element extends EventTargetFixture {
    dataset = {}; children = []; parent = null; textContent = ''; className = ''; title = ''; hidden = false; attributes = new Map();
    setAttribute(key, value) { this.attributes.set(key, String(value)); }
    removeAttribute(key) { this.attributes.delete(key); }
    getAttribute(key) { return this.attributes.get(key) ?? null; }
    appendChild(child) { child.parent = this; this.children.push(child); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
    set innerHTML(_value) { throw new Error('untrusted HTML insertion is prohibited'); }
}
class Button extends Element { disabled = false; click(force = false) { if (force || (!this.disabled && !this.hidden)) this.dispatch('click'); } }
class Select extends Element { disabled = false; value = 'all'; }
class Anchor extends Element { get href() { return this.getAttribute('href'); } set href(value) { this.setAttribute('href', value); } }
class Span extends Element {}
class Dialog extends Element { open = false; showModal() { assert.equal(this.open, false, 'must not reopen an open modal'); this.open = true; } close() { this.open = false; } }
async function flush() { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); }
function fixture(t, initialHandler) {
    const html = fs.readFileSync(path.join(root, 'ui/www/settings.html'), 'utf8');
    const elements = new Map();
    for (const match of html.matchAll(/<(\w+)\b[^>]*\bid="(eosUpdate\w+)"[^>]*>/g)) {
        const node = match[1] === 'button' ? new Button() : match[1] === 'dialog' ? new Dialog()
            : match[1] === 'select' ? new Select() : new Element();
        node.id = match[2]; elements.set(node.id, node);
    }
    const gear = new Anchor(); gear.href = 'settings.html';
    const document = new EventTargetFixture(); document.hidden = false; document.readyState = 'complete';
    const classes = new Set();
    document.documentElement = { classList: {
        toggle(key, enabled) { if (enabled) classes.add(key); else classes.delete(key); },
        remove(key) { classes.delete(key); }, contains(key) { return classes.has(key); },
    } };
    document.getElementById = id => elements.get(id) || null;
    document.querySelector = selector => selector === 'a.topbar-gear' ? gear : null;
    document.createElement = tag => tag === 'span' ? new Span() : new Element();
    const window = new EventTargetFixture(); const timers = new Map(); let timerId = 0;
    let status = responseView(); let handler = initialHandler; const calls = []; const clock = { now: Date.now() };
    class ClockDate extends Date { static now() { return clock.now; } }
    const fetch = (url, options = {}) => {
        const call = { path: url, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null, headers: options.headers || {}, signal: options.signal };
        calls.push(call);
        return Promise.resolve().then(() => handler?.(call)).then(result => result || response(call.path === '/api/auth/status' ? { authenticated: true, mustChangePassword: false, csrfToken: csrf } : status));
    };
    vm.runInNewContext(source, { window, document, fetch, AbortSignal, AbortController, Error, Date: ClockDate,
        HTMLButtonElement: Button, HTMLSelectElement: Select, HTMLDialogElement: Dialog, HTMLAnchorElement: Anchor, HTMLSpanElement: Span,
        setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { fn, ms }); return id; }, clearTimeout(id) { timers.delete(id); },
    }, { filename: sourceFile });
    t.after(() => { window.dispatch('pagehide'); });
    return { elements, gear, calls, clock, timers, window, document, get: id => elements.get(id),
        setStatus: value => { status = value; }, handle: fn => { handler = fn; },
        async refresh() { document.dispatch('visibilitychange'); await flush(); },
        async click(id, force = false) { elements.get(id).click(force); await flush(); },
        async fireTimer(ms) { const entry = [...timers].find(([, timer]) => timer.ms === ms); assert.ok(entry); timers.delete(entry[0]); entry[1].fn(); await flush(); },
    };
}
async function ready(x) { await flush(); assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.21'); }
async function prepare(x) {
    x.handle(async call => { if (call.path === '/api/eos-update/prepare') { const view = responseView('prepared'); x.setStatus(view); return response(view); } });
    await x.click('eosUpdatePrepare'); assert.equal(x.get('eosUpdateConfirm').open, true);
}
const startCalls = x => x.calls.filter(call => call.path === '/api/eos-update/start');

test('update notice performs no automatic action and links directly to the update settings', async t => {
    const x = fixture(t); await ready(x);
    assert.equal(x.calls.some(call => call.method !== 'GET'), false);
    assert.equal(x.gear.children.length, 1); assert.equal(x.gear.href, 'settings.html#updates');
    assert.equal(x.get('eosUpdateAvailable').textContent, '9.0.22'); assert.equal(x.get('eosUpdateConfirm').open, false);
});
test('EOS incompatibility gives one concrete reason and never repeats the installer prompt', async t => {
    const x = fixture(t); await ready(x);
    for (const [reason, expected] of [['EOS_UPDATE_NODE_UNSUPPORTED', /Node\.js-Updates/],
        ['EOS_UPDATE_INCOMPATIBLE', /EOS-Hauptversion/], ['UNRECOGNIZED_REASON', /Update-Diagnose/]]) {
        x.setStatus(responseView('incompatible', { reason })); await x.refresh();
        const message = x.get('eosUpdateStatus').textContent;
        assert.match(message, expected);
        assert.doesNotMatch(message, /gesonderte Prüfung|UNRECOGNIZED_REASON/);
        assert.equal(x.get('eosUpdatePrepare').hidden, true);
    }
});
test('9.0.59 ahead of npm latest 8.0.2 shows the channel version without a downgrade, warning or update badge', async t => {
    const x = fixture(t); await ready(x);
    const current = { installedVersion: '9.0.59', registryVersion: '8.0.2', availableVersion: null, reason: 'EOS_UPDATE_AHEAD_OF_STABLE' };
    x.setStatus(responseView('current', current)); await x.refresh();
    assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.59');
    assert.equal(x.get('eosUpdateAvailable').textContent, '—');
    assert.match(x.get('eosUpdateStatus').textContent, /neuer als die stabile Version auf npm \(8\.0\.2\)/);
    assert.doesNotMatch(x.get('eosUpdateStatus').textContent, /Hauptversion|Installateur|auf dem Stand/);
    assert.equal(x.get('eosUpdateStatus').dataset.error, 'false');
    assert.equal(x.get('eosUpdatePrepare').hidden, true);
    assert.equal(x.gear.children.length, 0);
    x.setStatus(responseView('incompatible', { ...current, reason: 'EOS_UPDATE_INCOMPATIBLE', registryVersion: '10.0.0' }));
    await x.refresh();
    assert.match(x.get('eosUpdateStatus').textContent, /10\.0\.0.*Hauptversion/);
    assert.equal(x.get('eosUpdatePrepare').hidden, true);
    assert.ok(x.calls.every(call => call.method === 'GET'));
});
test('failed check keeps its error and restores explicit retry controls', async t => {
    const x = fixture(t); await ready(x);
    x.handle(call => { if (call.path === '/api/eos-update/check') throw new Error('offline'); });
    await x.click('eosUpdateCheck');
    assert.equal(x.get('eosUpdateStatus').dataset.error, 'true'); assert.match(x.get('eosUpdateStatus').textContent, /nicht erreichbar/);
    assert.equal(x.get('eosUpdateCheck').disabled, false); assert.equal(startCalls(x).length, 0);
    x.handle(undefined); await x.click('eosUpdateCheck');
    assert.equal(x.get('eosUpdateStatus').dataset.error, 'false');
    assert.equal(x.calls.filter(call => call.path === '/api/eos-update/check').length, 2);
});
test('prepare and start need separate clicks, fresh CSRF and the exact version/plan; duplicate clicks cannot start twice', async t => {
    const x = fixture(t); await ready(x); await prepare(x);
    assert.equal(startCalls(x).length, 0);
    const prepared = x.calls.find(call => call.path === '/api/eos-update/prepare');
    assert.deepEqual(prepared.body, { version: '9.0.22' }); assert.equal(prepared.headers['X-NW-CSRF'], csrf);
    assert.equal(x.get('eosUpdateConfirmVersion').textContent, '9.0.22');
    const gate = deferred();
    x.handle(call => { if (call.path === '/api/eos-update/start') return gate.promise; });
    x.get('eosUpdateStart').click(true); x.get('eosUpdateStart').click(true); await flush();
    assert.equal(startCalls(x).length, 1); assert.deepEqual(startCalls(x)[0].body, { planId, confirm: true });
    gate.resolve(response(responseView('installing'))); await flush();
    assert.match(x.get('eosUpdateStatus').textContent, /Update läuft/);
    assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.21', 'start acknowledgement is not installation confirmation');
});
test('lost start response stays indeterminate, blocks repeats and recovers only from an authoritative status', async t => {
    const x = fixture(t); await ready(x); await prepare(x);
    x.handle(call => { if (call.path === '/api/eos-update/start') throw new Error('connection lost'); });
    await x.click('eosUpdateStart'); assert.match(x.get('eosUpdateStatus').textContent, /noch aus/);
    await x.click('eosUpdateStart', true); assert.equal(startCalls(x).length, 1); assert.equal(x.get('eosUpdateStart').disabled, true);
    x.handle(undefined); x.setStatus(responseView('prepared')); await x.refresh();
    assert.equal(x.get('eosUpdateCheck').disabled, false); assert.equal(startCalls(x).length, 1);
    x.setStatus(responseView('installed', { installedVersion: '9.0.22' })); await x.refresh();
    assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.22'); assert.equal(x.gear.children.length, 0);
});
test('expired authentication before sending the start issues no order and keeps an explicit sign-in notice', async t => {
    const x = fixture(t); await ready(x); await prepare(x);
    x.handle(call => { if (call.path === '/api/auth/status') return response({ authenticated: false }); });
    await x.click('eosUpdateStart'); assert.match(x.get('eosUpdateStatus').textContent, /anmelden/);
    assert.equal(startCalls(x).length, 0); assert.equal(x.get('eosUpdateStart').disabled, true); assert.equal(x.get('eosUpdateCheck').disabled, false);
});

test('an open tab keeps the last confirmed update on a lost connection, retries reads and confirms the target version', async t => {
    const x = fixture(t); await ready(x);
    x.setStatus(responseView('installing')); await x.refresh();
    x.handle(() => { throw new Error('server unavailable'); });
    await x.fireTimer(3000);
    const offline = x.get('eosUpdateStatus').textContent;
    assert.match(offline, /9\.0\.22.*zuletzt um .*bestätigt/);
    assert.match(offline, /automatisch geprüft/);
    assert.equal(x.get('eosUpdateNotice').textContent, offline);
    assert.equal(x.document.documentElement.classList.contains('nw-update-waiting'), true);
    await x.fireTimer(6000); await x.fireTimer(12000);
    assert.equal(x.get('eosUpdateStatus').textContent, offline);
    x.handle(undefined); x.setStatus(responseView('installed', { installedVersion: '9.0.22' }));
    await x.fireTimer(15000);
    assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.22');
    assert.match(x.get('eosUpdateNotice').textContent, /Installation.*bestätigt/);
    assert.equal(x.document.documentElement.classList.contains('nw-update-waiting'), false);
    assert.ok(x.calls.every(call => call.method === 'GET'));
});

test('responding again on the old version cannot confirm the requested update', async t => {
    const x = fixture(t); await ready(x); x.setStatus(responseView('installing')); await x.refresh();
    x.setStatus(responseView('installed', { installedVersion: '9.0.21' })); await x.refresh();
    assert.match(x.get('eosUpdateStatus').textContent, /nicht bestätigt/);
    await x.refresh(); assert.match(x.get('eosUpdateStatus').textContent, /nicht bestätigt/);
    assert.equal(x.get('eosUpdateInstalled').textContent, '9.0.21');
    assert.ok(x.calls.every(call => call.method === 'GET'));
});
test('expired session after lost start never falsely declares the earlier order unissued', async t => {
    const x = fixture(t); await ready(x); await prepare(x);
    x.handle(call => { if (call.path === '/api/eos-update/start') throw new Error('connection lost'); });
    await x.click('eosUpdateStart');
    x.handle(call => { if (call.path === '/api/eos-update/status') return response({}, 401); });
    await x.refresh(); assert.match(x.get('eosUpdateStatus').textContent, /anmelden/);
    assert.doesNotMatch(x.get('eosUpdateStatus').textContent, /kein.*Auftrag.*erteilt/i);
    assert.match(x.get('eosUpdateStatus').textContent, /unbestätigt/);
    await x.click('eosUpdateStart', true); assert.equal(startCalls(x).length, 1);
});
test('repeated visibility events cannot overlap status reads or actions', async t => {
    const gate = deferred(); const x = fixture(t, call => call.path === '/api/eos-update/status' ? gate.promise : undefined);
    for (let i = 0; i < 8; i++) x.document.dispatch('visibilitychange');
    await flush(); assert.equal(x.calls.length, 1); assert.equal(x.get('eosUpdateCheck').disabled, true);
    await x.click('eosUpdateCheck', true); assert.equal(x.calls.length, 1);
    gate.resolve(response(responseView())); await ready(x);
});
test('pagehide aborts outstanding work and pageshow resumes; stale responses cannot overwrite the new page state', async t => {
    const gate = deferred(); let first = true;
    const x = fixture(t, call => { if (call.path === '/api/eos-update/status' && first) { first = false; return gate.promise; } });
    await flush(); const oldSignal = x.calls[0].signal;
    x.window.dispatch('pagehide'); assert.equal(oldSignal.aborted, true); assert.equal(x.timers.size, 0);
    x.setStatus(responseView('current', { availableVersion: null })); x.window.dispatch('pageshow'); await ready(x);
    assert.equal(x.get('eosUpdateAvailable').textContent, '—');
    gate.resolve(response(responseView('available', { availableVersion: '9.0.99' }))); await flush();
    assert.equal(x.get('eosUpdateAvailable').textContent, '—'); assert.equal(x.gear.children.length, 0);
    assert.equal(x.calls.filter(call => call.path === '/api/eos-update/status').length, 2);
});
test('malformed metadata and executable-looking versions never enter HTML or authorize starts', async t => {
    const x = fixture(t, call => call.path === '/api/eos-update/status' ? response(responseView('available', { installedVersion: '<img src=x onerror=alert(1)>' })) : undefined);
    await flush(); assert.equal(x.get('eosUpdateStatus').dataset.error, 'true'); assert.equal(x.get('eosUpdateCheck').disabled, false);
    assert.equal(x.calls.some(call => call.method !== 'GET'), false);
    x.handle(undefined); x.setStatus(responseView('prepared', { planId: '<script>bad</script>' })); await x.refresh();
    assert.equal(x.get('eosUpdateStatus').dataset.error, 'true'); assert.equal(x.get('eosUpdateStart').disabled, true);
});
test('conflicting plans and expired plan timestamps cannot be submitted again', async t => {
    const x = fixture(t); await ready(x); await prepare(x);
    x.handle(call => call.path === '/api/eos-update/start' ? response({}, 409) : undefined);
    await x.click('eosUpdateStart'); assert.match(x.get('eosUpdateStatus').textContent, /nicht mehr gültig/);
    assert.equal(x.get('eosUpdateCheck').disabled, false); assert.equal(x.get('eosUpdateStart').disabled, true);
    await x.click('eosUpdateStart', true); assert.equal(startCalls(x).length, 1);
    x.handle(undefined); x.setStatus(responseView('prepared', { expiresAt: Date.now() - 1000 })); await x.refresh();
    assert.equal(x.get('eosUpdateStart').disabled, true); await x.click('eosUpdateStart', true); assert.equal(startCalls(x).length, 1);
});
test('offline/current states do not advertise installation and modal cancellation never mutates the system', async t => {
    const x = fixture(t); await ready(x); x.setStatus(responseView('offline')); await x.refresh();
    assert.equal(x.get('eosUpdatePrepare').hidden, true); assert.equal(x.gear.children.length, 0); assert.match(x.get('eosUpdateStatus').textContent, /nicht erreichbar/);
    x.setStatus(responseView('current', { availableVersion: '9.0.21' })); await x.refresh(); assert.equal(x.gear.children.length, 0);
    x.setStatus(responseView()); await x.refresh(); await prepare(x); await x.click('eosUpdateCancel');
    assert.equal(x.get('eosUpdateConfirm').open, false); assert.equal(startCalls(x).length, 0);
});
test('mobile markup and stylesheet retain explicit containment and live status semantics', () => {
    const html = fs.readFileSync(path.join(root, 'ui/www/settings.html'), 'utf8');
    const css = fs.readFileSync(path.join(root, 'ui/www/eos-updates.css'), 'utf8');
    assert.match(html, /id="eosUpdateStatus"[^>]*role="status"[^>]*aria-live="polite"/);
    assert.match(html, /<dialog id="eosUpdateConfirm" aria-labelledby="eosUpdateConfirmTitle"/);
    assert.match(css, /max-width:\s*min\(560px,\s*calc\(100vw - 40px\)\)/);
    assert.match(css, /max-height:\s*calc\(100vh - 48px\)/); assert.match(css, /overflow-y:\s*auto/);
    assert.match(css, /@media\s*\(max-width:\s*640px\)/); assert.match(css, /grid-template-columns:\s*1fr/);
});
test('password-change requirement and missing or malformed CSRF prevent every mutating request', async t => {
    for (const access of [
        { authenticated: true, mustChangePassword: true, csrfToken: csrf },
        { authenticated: true, mustChangePassword: false },
        { authenticated: true, mustChangePassword: false, csrfToken: 'bad\nheader' },
    ]) {
        const x = fixture(t); await ready(x);
        x.handle(call => call.path === '/api/auth/status' ? response(access) : undefined);
        await x.click('eosUpdateCheck');
        assert.equal(x.calls.some(call => call.method === 'POST'), false);
        assert.match(x.get('eosUpdateStatus').textContent, /anmelden/);
        assert.equal(x.get('eosUpdateCheck').disabled, false);
    }
});
test('hidden document stops polling until visibility returns and an in-flight action remains single', async t => {
    const x = fixture(t); await ready(x); const count = x.calls.length;
    x.document.hidden = true; x.document.dispatch('visibilitychange'); await flush();
    assert.equal(x.timers.size, 0); assert.equal(x.calls.length, count);
    x.document.hidden = false; await x.refresh(); assert.equal(x.calls.length, count + 1);
    const gate = deferred(); x.handle(call => call.path === '/api/eos-update/check' ? gate.promise : undefined);
    x.get('eosUpdateCheck').click(true); await flush(); await x.refresh(); await x.click('eosUpdateCheck', true);
    assert.equal(x.calls.filter(call => call.path === '/api/eos-update/check').length, 1);
    gate.resolve(response(responseView('current', { availableVersion: null }))); await flush();
    assert.equal(x.get('eosUpdateCheck').disabled, false); assert.equal(x.gear.children.length, 0);
});

const systemPlan = 'd'.repeat(48);
const systemSession = { authenticated: true, role: 'admin', mustChangePassword: false, kiosk: false, csrfToken: csrf };
function systemView(extra = {}) {
    return { state: 'ready', reason: null, checkedAt: Date.now(), indexAt: Date.now() - 600000,
        nodeVersion: '24.22.1', npmVersion: '11.19.1', npmSource: 'bundled', rebootRequired: true,
        packages: [{ name: 'libssl3:arm64', arch: 'arm64', installed: '3.0.17-1~deb12u1', version: '3.0.17-1~deb12u2', security: true },
            { name: 'nodejs', arch: 'arm64', installed: '24.22.1-1nodesource1', version: '24.24.0-1nodesource1', security: false }],
        planId: systemPlan, expiresAt: Date.now() + 120000, ...extra };
}
const systemCalls = x => x.calls.filter(call => call.path.includes('/system/') && !call.path.endsWith('/challenge'));
const challengeCalls = x => x.calls.filter(call => call.path === '/api/eos-update/system/challenge');
const systemHandler = (view = systemView(), session = systemSession) => call => {
    if (call.path === '/api/auth/status') return response(session);
    if (call.path === '/api/eos-update/system/check') return response(view);
    if (call.path === '/api/eos-update/system/challenge') return response({ mode: 'direct' });
};
function chooseSystem(x, selection) {
    const select = x.get('eosUpdateSystemSelection');
    select.value = selection;
    select.dispatch('change');
}
test('selected Node.js, Linux security and npm plans show package targets and send only the reviewed plan ID', async t => {
    const extra = { name: 'libnode-dev', arch: 'arm64', installed: 'neu', version: '24.24.0', security: false };
    const npm = { name: 'npm:arm64', arch: 'arm64', installed: '11.19.1', version: '11.21.1', security: false };
    const [ssl, node] = systemView().packages;
    for (const [selection, pkg, title] of [['node', node, /Node\.js/], ['security', ssl, /Linux-Sicherheitsupdates/], ['npm', npm, /npm/]]) {
        const view = systemView({ selection, npmSource: 'separate', packages: [pkg, extra] });
        const x = fixture(t, systemHandler(view)); await ready(x);
        chooseSystem(x, selection);
        assert.equal(systemCalls(x).length, 0);
        await x.click('eosUpdateSystemCheck');
        assert.deepEqual(systemCalls(x)[0].body, { selection });
        assert.match(x.get('eosUpdateSystemOverview').textContent, /2 Pakete/);
        assert.match(x.get('eosUpdateSystemPackages').textContent, /libnode-dev/);
        if (selection === 'node') assert.match(x.get('eosUpdateSystemNode').textContent, /24\.22\.1.*24\.24\.0/);
        if (selection === 'npm') assert.match(x.get('eosUpdateSystemNpm').textContent, /11\.19\.1.*11\.21\.1/);
        await x.click('eosUpdateSystemReview');
        assert.match(x.get('eosUpdateSystemQuestion').textContent, title);
        assert.match(x.get('eosUpdateSystemQuestion').textContent, /2.*Abhängigkeiten/);
        x.handle(call => call.path.endsWith('/system/start') ? response({ ...view, state: 'submitted', planId: null, expiresAt: null }) : systemHandler(view)(call));
        await x.click('eosUpdateSystemStart');
        assert.deepEqual(systemCalls(x)[1].body, { confirm: true, planId: systemPlan });
        assert.match(x.get('eosUpdateSystemStatus').textContent, /übergeben/);
    }
});
test('switching scope, a mismatched reply or an invalid selection can never submit a previous system plan', async t => {
    const x = fixture(t, systemHandler(systemView({ selection: 'node' }))); await ready(x);
    chooseSystem(x, 'node');
    await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    assert.equal(x.get('eosUpdateSystemConfirm').hidden, false);
    chooseSystem(x, 'security');
    assert.equal(x.get('eosUpdateSystemConfirm').hidden, true);
    assert.equal(x.get('eosUpdateSystemResult').hidden, true);
    await x.click('eosUpdateSystemStart', true);
    await x.click('eosUpdateSystemCheck');
    assert.equal(x.get('eosUpdateSystemReview').disabled, true);
    x.handle(systemHandler()); await x.click('eosUpdateSystemCheck');
    assert.equal(x.get('eosUpdateSystemReview').disabled, true);
    chooseSystem(x, 'other'); await x.click('eosUpdateSystemCheck', true);
    assert.equal(systemCalls(x).length, 3);
    assert.equal(systemCalls(x).some(call => call.path.endsWith('/start')), false);
});
test('a replaced Node.js executable prompts a maintenance restart and cannot start another update', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    x.handle(systemHandler(systemView({ state: 'blocked', reason: 'NODE_RESTART', packages: [], planId: null })));
    await x.click('eosUpdateSystemCheck');
    assert.match(x.get('eosUpdateSystemStatus').textContent, /ioBroker im Wartungsfenster neu starten/);
    assert.equal(x.get('eosUpdateSystemReview').hidden, false);
    assert.equal(x.get('eosUpdateSystemReview').disabled, true);
});
const summary = (state, extra = {}) => responseView('current', { availableVersion: null, systemSummary: {
    state, checkedAt: Date.now(), count: 0, securityCount: 0, nodeAvailable: false, npmAvailable: false, rebootRequired: false, ...extra,
} });
test('customers get a bounded read-only update notice and gear badge without an administrative check or package list', async t => {
    const x = fixture(t); await ready(x);
    x.get('eosUpdateSystem').hidden = true;
    x.setStatus(summary('checking', { checkedAt: null })); await x.refresh();
    assert.equal(x.gear.children.length, 0);
    x.setStatus(summary('available', { count: 7, securityCount: 2, nodeAvailable: true, npmAvailable: true, rebootRequired: true,
        packages: ['hidden-internal-package'], planId: systemPlan }));
    await x.fireTimer(5000);
    const notice = x.get('eosUpdateSystemNotice');
    assert.equal(notice.hidden, false);
    assert.match(notice.textContent, /7 Pakete.*2 aus Sicherheitsquellen.*Node\.js.*npm.*Neustart/);
    assert.doesNotMatch(notice.textContent, /hidden-internal-package|ddddddd/);
    assert.equal(x.gear.children.length, 1); assert.equal(x.gear.href, 'settings.html#updates');
    assert.match(x.gear.title, /Systemupdates verfügbar/);
    await x.click('eosUpdateSystemRefresh', true); await x.click('eosUpdateSystemCheck', true);
    assert.equal(systemCalls(x).length, 0);
    x.setStatus(summary('stale')); await x.refresh();
    assert.equal(x.gear.children.length, 1); assert.match(notice.textContent, /Paketliste.*aktualisiert/);
    x.setStatus(summary('available', { count: 1, securityCount: 2 })); await x.refresh();
    assert.equal(notice.hidden, true); assert.equal(x.gear.children.length, 0);
    assert.ok(x.calls.every(call => call.method === 'GET'));
});
test('one gear badge shows a stale index or pending restart without claiming package availability', async t => {
    const x = fixture(t); await ready(x);
    for (const [state, extra, expected] of [['stale', { count: 8, nodeAvailable: true }, /Paketlisten aktualisieren/],
        ['stale', { rebootRequired: true }, /Paketlisten aktualisieren.*Neustart/],
        ['restart', {}, /Neustart/], ['current', { rebootRequired: true }, /Neustart/]]) {
        x.setStatus(summary(state, extra)); await x.refresh();
        assert.equal(x.gear.children.length, 1); assert.equal(x.gear.href, 'settings.html#updates');
        assert.match(x.gear.title, expected);
        assert.equal(x.gear.getAttribute('aria-label'), x.gear.title);
        assert.doesNotMatch(x.gear.title + x.get('eosUpdateSystemNotice').textContent, /verfügbar|8 Pakete|Node\.js/);
    }
    x.setStatus(summary('current')); await x.refresh();
    assert.equal(x.gear.children.length, 0); assert.equal(x.gear.href, 'settings.html');
    assert.ok(x.calls.every(call => call.method === 'GET'));
});
test('refresh is manual, clears the reviewed plan, follows status only and allows a new check when finished', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    x.handle(call => call.path.endsWith('/system/refresh') ? response({ state: 'refreshing', reason: null }) : systemHandler()(call));
    await x.click('eosUpdateSystemRefresh');
    assert.equal(x.get('eosUpdateSystemConfirm').hidden, true);
    assert.equal(x.get('eosUpdateSystemCheck').disabled, true);
    assert.deepEqual(systemCalls(x)[1].body, { confirm: true });
    assert.deepEqual(challengeCalls(x).map(c => [c.method, c.headers['X-NW-CSRF'], c.body]), [['POST', csrf, { action: 'refresh' }]]);
    assert.equal(systemCalls(x)[1].headers['X-NW-CSRF'], csrf);
    x.setStatus(summary('refreshing')); await x.fireTimer(5000);
    await x.click('eosUpdateSystemRefresh', true); await x.click('eosUpdateSystemStart', true);
    x.setStatus(summary('available', { count: 1, nodeAvailable: true })); await x.fireTimer(5000);
    assert.equal(x.get('eosUpdateSystemCheck').disabled, false);
    assert.match(x.get('eosUpdateSystemStatus').textContent, /Paketlisten sind aktualisiert.*Systemupdates prüfen/);
    await x.click('eosUpdateSystemReview', true); await x.click('eosUpdateSystemStart', true);
    assert.deepEqual(systemCalls(x).map(c => c.path), ['/api/eos-update/system/check', '/api/eos-update/system/refresh']);
    await x.click('eosUpdateSystemCheck');
    assert.equal(x.get('eosUpdateSystemReview').disabled, false);
});
test('a stale index after refresh calls for host diagnostics, failures end progress and never loop', async t => {
    for (const [state, expected] of [['stale', /Paketquellen und Systemzeit/], ['failed', /fehlgeschlagen/],
        ['unconfirmed', /unbestätigt/], ['unknown', /unbestätigt/]]) {
        const x = fixture(t, call => call.path.endsWith('/system/refresh') ? response({ state: 'refreshing', reason: null })
            : systemHandler()(call)); await ready(x);
        await x.click('eosUpdateSystemRefresh');
        x.setStatus(summary(state)); await x.fireTimer(5000);
        assert.match(x.get('eosUpdateSystemStatus').textContent, expected);
        assert.doesNotMatch(x.get('eosUpdateSystemStatus').textContent, /„Paketlisten aktualisieren“/);
        assert.equal(x.get('eosUpdateSystemCheck').disabled, false);
        assert.equal(x.get('eosUpdateSystemStart').disabled, true);
        await x.fireTimer(60000);
        assert.equal(systemCalls(x).length, 1);
    }
});
test('busy, timeout and missing status stop progress without resending the cache refresh', async t => {
    for (const phase of ['busy', 'timeout', 'lost']) {
        const x = fixture(t, call => {
            if (!call.path.endsWith('/system/refresh')) return systemHandler()(call);
            if (phase === 'busy') return response({}, 409);
            if (phase === 'timeout') return new Promise((_, reject) => call.signal.addEventListener('abort', () => reject(new Error('timeout'))));
            return response({ state: 'refreshing', reason: null });
        });
        await ready(x); await x.click('eosUpdateSystemRefresh');
        if (phase === 'timeout') await x.fireTimer(20000);
        if (phase === 'lost') { x.handle(() => response({}, 503)); await x.fireTimer(5000); }
        assert.match(x.get('eosUpdateSystemStatus').textContent, /gesperrt|Keine sichere Rückmeldung|unbestätigt/);
        assert.equal(x.get('eosUpdateSystemCheck').disabled, false);
        assert.equal(x.get('eosUpdateSystemStart').disabled, true);
        assert.equal(systemCalls(x).length, 1);
    }
});
test('a read-only status check cannot overlap a new system check and fast polls end after two minutes', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    const pending = deferred();
    x.handle(call => call.path.endsWith('/status') ? pending.promise : systemHandler()(call));
    await x.refresh(); await x.refresh();
    await x.click('eosUpdateSystemCheck', true);
    assert.equal(x.calls.length, 2);
    pending.resolve(response(summary('checking', { checkedAt: null }))); await flush();
    x.clock.now += 125000; x.handle(systemHandler()); x.setStatus(summary('checking', { checkedAt: null }));
    await x.fireTimer(5000);
    assert.deepEqual([...x.timers.values()].map(timer => timer.ms), [60000]);
    x.setStatus(summary('current')); await x.fireTimer(60000);
    assert.equal(x.get('eosUpdateSystemCheck').disabled, false);
    assert.equal(systemCalls(x).length, 0);
});
test('server denials show a reason and a disabled installation action, never a fallback or automatic retry', async t => {
    const x = fixture(t); await ready(x);
    for (const [reason, text] of [['INDEX_STALE', /Paketlisten aktualisieren/], ['NO_PACKAGEKIT', /Python-Module/],
        ['PACKAGEKIT_SECURITY', /Systemwartung gesperrt.*1\.4\.1/], ['NO_BACKEND', /APT-Backend/], ['NOT_AUTHORIZED', /EOS-Dienstkonto/]]) {
        const blocked = systemView({ state: 'blocked', reason, planId: null, expiresAt: null });
        x.handle(call => call.path.endsWith('/system/refresh') ? response({ state: 'blocked', reason }) : systemHandler(blocked)(call));
        await x.click('eosUpdateSystemCheck');
        assert.match(x.get('eosUpdateSystemStatus').textContent, text);
        if (['PACKAGEKIT_SECURITY', 'NO_PACKAGEKIT', 'NO_BACKEND'].includes(reason)) {
            assert.match(x.get('eosUpdateSystemStatus').textContent,
                /am Host einmalig die signierte APT-Wartung ohne PackageKit.*Wartungsgerät einrichten.*nicht automatisch/);
        }
        assert.equal(x.get('eosUpdateSystemReview').disabled, true);
        assert.equal(x.get('eosUpdateSystemReview').hidden, false);
        await x.click('eosUpdateSystemReview', true); await x.click('eosUpdateSystemStart', true);
        await x.click('eosUpdateSystemRefresh');
        assert.match(x.get('eosUpdateSystemStatus').textContent, text);
        assert.equal(x.get('eosUpdateSystemReview').hidden, false);
        assert.equal(x.get('eosUpdateSystemReview').disabled, true);
    }
    assert.equal(systemCalls(x).length, 10); // One check and one refresh for each of the five denials.
    assert.equal(systemCalls(x).some(call => call.path.endsWith('/start')), false);
});
test('bundled npm names Node.js in the confirmation and never invents an npm target version', async t => {
    const x = fixture(t, systemHandler(systemView({ selection: 'npm', packages: [systemView().packages[1]] }))); await ready(x);
    chooseSystem(x, 'npm'); await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    assert.match(x.get('eosUpdateSystemQuestion').textContent, /Node\.js.*npm/);
    assert.equal(x.get('eosUpdateSystemNpm').textContent, '11.19.1');
    assert.match(x.get('eosUpdateSystemNode').textContent, /24\.24\.0/);
});
test('maintenance approval fails closed on denials, malformed challenges or an insecure browser', async t => {
    const x = fixture(t); await ready(x);
    for (const [challenge, expected] of [
        [{ mode: 'blocked', reason: 'AUTHORIZATION_FAILED' }, /öffentlichen Schlüssel/],
        [{ mode: 'blocked', reason: 'SERVICE_UNAVAILABLE' }, /Wartungsdienst/],
        [{ mode: 'blocked', reason: 'BUSY' }, /gesperrt/],
        [{ mode: 'direct', nonce: '0'.repeat(64) }, /kein Auftrag/],
        [{ mode: 'signed', nonce: 'F'.repeat(64) }, /kein Auftrag/],
        [{ mode: 'signed', nonce: '0'.repeat(63) }, /kein Auftrag/],
        [{ mode: 'signed', nonce: 'e'.repeat(64) }, /HTTPS/],
        [{ mode: 'other' }, /kein Auftrag/],
        [null, /kein Auftrag/],
    ]) {
        x.handle(call => call.path.endsWith('/system/challenge') ? response(challenge) : systemHandler()(call));
        await x.click('eosUpdateSystemRefresh');
        assert.match(x.get('eosUpdateSystemStatus').textContent, expected);
        assert.equal(systemCalls(x).length, 0);
    }
    x.handle(systemHandler(systemView(), { ...systemSession, role: 'installer' }));
    await x.click('eosUpdateSystemKeyShow', true);
    assert.match(x.get('eosUpdateSystemKeyStatus').textContent, /Administrator/);
    assert.equal(x.get('eosUpdateSystemKeyCreate').hidden, true);
});
test('no change requests after logout, a role change or plan expiry while waiting for the host challenge', async t => {
    for (const interrupt of ['logout', 'role', 'expiry', 'selection']) {
        const x = fixture(t, systemHandler()); await ready(x);
        await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
        const gate = deferred();
        x.handle(call => call.path.endsWith('/system/challenge') ? gate.promise : systemHandler()(call));
        await x.click('eosUpdateSystemStart');
        assert.equal(challengeCalls(x).length, 1);
        if (interrupt === 'logout') x.window.dispatch('nw-auth-logout');
        if (interrupt === 'role') x.handle(systemHandler(systemView(), { ...systemSession, role: 'customer' }));
        if (interrupt === 'expiry') x.clock.now += 130000;
        if (interrupt === 'selection') chooseSystem(x, 'security');
        gate.resolve(response({ mode: 'direct' }));
        await flush();
        assert.deepEqual(systemCalls(x).map(c => c.path), ['/api/eos-update/system/check']);
        assert.equal(x.get('eosUpdateSystemStart').disabled, true);
    }
});
test('missing, contradictory and invalid processor architectures cannot be reviewed or signed', async t => {
    for (const arch of [undefined, 'amd64', 'a-b\n', 'arm64:', 'ärmel']) {
        const x = fixture(t, systemHandler(systemView({ packages: [{ ...systemView().packages[0], arch }] })));
        await ready(x);
        await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview', true); await x.click('eosUpdateSystemStart', true);
        assert.equal(x.get('eosUpdateSystemStart').disabled, true);
        assert.equal(challengeCalls(x).length, 0);
    }
});
test('system updates require an admin, exact APT review and explicit confirmation with a fresh CSRF token', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    assert.equal(systemCalls(x).length, 0);
    await x.click('eosUpdateSystemCheck');
    assert.deepEqual(systemCalls(x)[0].body, {});
    assert.equal(systemCalls(x)[0].headers['X-NW-CSRF'], csrf);
    assert.match(x.get('eosUpdateSystemPackages').textContent, /libssl3:arm64 .*deb12u1 → .*deb12u2 .*Sicherheitsquelle/);
    assert.match(x.get('eosUpdateSystemPackages').textContent, /nodejs .*weiteres APT-Update/);
    assert.equal(x.get('eosUpdateSystemReboot').hidden, false);
    assert.match(x.get('eosUpdateSystemSource').textContent, /gemeinsam/);
    await x.click('eosUpdateSystemStart', true);
    await x.click('eosUpdateSystemReview'); await x.click('eosUpdateSystemCancel'); await x.click('eosUpdateSystemStart', true);
    assert.equal(systemCalls(x).length, 1);
    await x.click('eosUpdateSystemReview');
    const gate = deferred();
    x.handle(call => call.path === '/api/auth/status' ? response({ ...systemSession, csrfToken: 'b'.repeat(64) })
        : call.path.endsWith('/system/challenge') ? response({ mode: 'direct' }) : gate.promise);
    x.get('eosUpdateSystemStart').click(true); x.get('eosUpdateSystemStart').click(true);
    await x.click('eosUpdatePrepare', true);
    assert.equal(x.calls.some(call => call.path === '/api/eos-update/prepare'), false);
    const calls = systemCalls(x); assert.equal(calls.length, 2);
    assert.deepEqual(challengeCalls(x).map(c => [c.method, c.headers['X-NW-CSRF'], c.body]),
        [['POST', 'b'.repeat(64), { action: 'install', planId: systemPlan }]]);
    assert.equal(calls[1].path, '/api/eos-update/system/start'); assert.equal(calls[1].method, 'POST');
    assert.deepEqual(calls[1].body, { planId: systemPlan, confirm: true });
    assert.equal(calls[1].headers['X-NW-CSRF'], 'b'.repeat(64));
    gate.resolve(response(systemView({ state: 'submitted', planId: null, expiresAt: null }))); await flush();
    assert.match(x.get('eosUpdateSystemStatus').textContent, /übergeben.*erneut prüfen/);
    assert.equal(x.get('eosUpdateSystemStart').disabled, true);
});
test('system plan cannot survive malformed metadata, a block, stale packages, role loss or missing authorization', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    for (const session of [{ role: 'customer' }, { role: 'installer' }, { kiosk: true }, { authenticated: false }, { mustChangePassword: true }, { csrfToken: 'bad' }]) {
        x.handle(systemHandler(systemView(), { ...systemSession, ...session })); await x.click('eosUpdateSystemCheck', true);
        assert.equal(systemCalls(x).length, 0);
    }
    for (const change of [{ state: 'blocked', reason: 'INDEX_STALE' }, { state: 'blocked', reason: 'NO_INSTALLER' },
        { packages: [{ ...systemView().packages[0], name: '<img>' }] }, { packages: [] }, { planId: 'abc' },
        { expiresAt: x.clock.now - 1 }, { nodeVersion: '../etc' }, { state: 'current', packages: [] }]) {
        x.handle(systemHandler(systemView(change))); await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview', true);
        assert.equal(x.get('eosUpdateSystemStart').disabled, true);
        await x.click('eosUpdateSystemStart', true);
    }
    x.handle(systemHandler()); await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    x.handle(systemHandler(systemView(), { ...systemSession, role: 'installer' })); await x.click('eosUpdateSystemStart');
    assert.equal(systemCalls(x).some(call => call.path.endsWith('/start')), false);
    assert.match(x.get('eosUpdateSystemStatus').textContent, /Administrator/);
});
test('lost host replies, pagehide and changes during review do not retry an installation or retain the plan', async t => {
    const x = fixture(t, systemHandler()); await ready(x);
    await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    x.handle(call => { if (call.path.endsWith('/system/start')) throw new Error('lost'); return systemHandler()(call); });
    await x.click('eosUpdateSystemStart'); await x.click('eosUpdateSystemStart', true);
    assert.match(x.get('eosUpdateSystemStatus').textContent, /Keine sichere Rückmeldung/);
    await x.refresh(); x.window.dispatch('online'); await flush();
    assert.equal(systemCalls(x).length, 2);
    await x.click('eosUpdateSystemCheck'); await x.click('eosUpdateSystemReview');
    x.clock.now += 130000; await x.click('eosUpdateSystemStart', true);
    assert.match(x.get('eosUpdateSystemStatus').textContent, /abgelaufen/);
    const gate = deferred(); x.handle(call => call.path.endsWith('/system/check') ? gate.promise : systemHandler()(call));
    await x.click('eosUpdateSystemCheck'); x.window.dispatch('pagehide');
    assert.equal(systemCalls(x).at(-1).signal.aborted, true); assert.equal(x.timers.size, 0);
    gate.resolve(response(systemView())); await flush(); assert.equal(x.get('eosUpdateSystemResult').hidden, true);
    assert.equal(systemCalls(x).filter(call => call.path.endsWith('/start')).length, 1);
});
