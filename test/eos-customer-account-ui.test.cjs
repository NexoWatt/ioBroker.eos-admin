'use strict';

// Isolated browser/HTTP fixtures. Only the local, shipped frontend scripts run here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.resolve(__dirname, '../src-admin/public', name), 'utf8');
const reply = (data, ok = true) => ({ ok, json: async () => structuredClone(data) });
const flush = () => new Promise(resolve => setImmediate(resolve));
const policy = (role, extra) => ({ authenticated: true, role, user: 'system.user.' + role, mustChangePassword: false, ...extra });
const customer = { id: 'system.user.user', userName: 'user', displayName: 'Testkunde', role: 'enduser',
    enabled: true, firstLoginRequired: false, canReset: true };
const installer = { ...customer, id: 'system.user.installer', userName: 'installer', displayName: 'Fachbetrieb', role: 'installer' };
const temp = 'A1!' + 'x'.repeat(32);
const reset = (row = customer) => reply({ success: true, user: row.id, role: row.role, firstLoginRequired: true, temporaryPassword: temp });
const listing = (role, accounts) => reply({ role, canResetEndUser: true, canResetInstaller: role === 'admin', accounts });

class Element {
    constructor(tag) { this.tag = tag; }
    children = [];
    dataset = {};
    events = new Map();
    classes = new Set();
    classList = { add: key => this.classes.add(key), remove: key => this.classes.delete(key), contains: key => this.classes.has(key) };
    className = '';
    textContent = '';
    elements = Object.create({ namedItem(name) { return this[name] ?? null; } });
    get firstElementChild() { return this.children[0]; }
    get isConnected() { return this.tag === 'body' || !!this.parent?.isConnected; }
    append(...items) { for (const child of items) this.appendChild(child); }
    appendChild(child) { child.parent = this; this.children.push(child); }
    prepend(child) { child.parent = this; this.children.unshift(child); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
    replaceChildren(...items) { for (const child of [...this.children]) child.remove(); this.append(...items); }
    contains(child) { return child === this || this.children.some(c => c.contains(child)); }
    focus() { this.focused = true; }
    reset() { for (const field of Object.values(this.elements)) field.value = ''; }
    addEventListener(type, cb) { this.events.set(type, cb); }
    dispatch(type) { return (this.events.get(type) || this['on' + type])?.({ preventDefault() {}, target: this }); }
    // Only the static dialog shells use innerHTML. Model their fields and selectors,
    // without parsing any account data or allowing it to supply markup.
    set innerHTML(html) {
        this.replaceChildren();
        for (const [, tag, attrs] of html.matchAll(/<([a-z0-9]+)\b([^>]*)>/gi)) {
            const node = new Element(tag);
            node.className = attrs.match(/class="([^"]+)"/)?.[1] || '';
            this.appendChild(node);
            const field = attrs.match(/name="([^"]+)"/)?.[1];
            if (field && tag === 'input') this.querySelector('form').elements[field] = node;
        }
    }
    querySelectorAll(selector) {
        const keys = selector.split(',').map(key => key.trim().split(' ').at(-1));
        return this.children.flatMap(child => [
            ...(keys.some(key => child.tag === key || (key.startsWith('.') && child.className.split(' ').includes(key.slice(1)))) ? [child] : []),
            ...child.querySelectorAll(selector),
        ]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function fixture(initial) {
    const body = new Element('body');
    const paper = new Element('main');
    const hero = new Element('section');
    hero.appendChild(new Element('div'));
    paper.appendChild(hero);
    body.appendChild(paper);
    const timers = new Map();
    const responses = [];
    const requests = [];
    const messages = [];
    const redirects = [];
    let publish;
    let nonce = 0;
    const location = new URL('https://eos.test/system/#' + (initial.role === 'admin' ? 'tab-users' : 'tab-intro'));
    location.replace = url => redirects.push(url);
    const window = Object.assign(new Element('window'), {
        location, confirm: text => { messages.push(text); return true; },
        NEXOWATT_EOS_POLICY_CLIENT: { getPolicy: () => initial, subscribe: cb => { publish = cb; } },
        NEXOWATT_EOS_DOM_COORDINATOR: { subscribe() {} },
        sessionStorage: { removeItem() {}, getItem() {}, setItem() {} },
        setTimeout(fn, ms) { timers.set(++nonce, { fn, ms }); return nonce; },
        clearTimeout(id) { timers.delete(id); },
        setInterval() {}, clearInterval() {},
    });
    const document = { readyState: 'complete', body, head: new Element('head'), documentElement: new Element('html'),
        currentScript: { dataset: { eosEntry: 'never-launch.js' } }, createElement: tag => new Element(tag),
        getElementById: id => ({ 'app-paper': paper, 'eos-native-overview-hero': hero })[id],
        querySelectorAll: selector => body.querySelectorAll(selector) };
    const context = vm.createContext({ window, document, navigator: { language: 'de' }, URL, AbortController,
        HTMLElement: Element, HTMLButtonElement: Element, HTMLInputElement: Element,
        console: { warn() {} }, MutationObserver: class { observe() {} },
        fetch: async (url, options) => { requests.push({ url, options }); return responses.shift(); } });
    const run = name => vm.runInContext(source(name), context, { filename: name });
    return { window, document, body, messages, requests, responses, redirects, run,
        change: (...args) => publish(...args),
        accounts() { run('js/eos-account-management.js'); return window.NEXOWATT_EOS_ACCOUNT_MANAGEMENT; },
        tick(ms) { for (const [id, timer] of timers) if (timer.ms === ms) { timers.delete(id); timer.fn(); } },
    };
}

test('installer can issue a User credential from the overview without opening platform user administration', async () => {
    const f = fixture(policy('installer'));
    const api = f.accounts();
    api.refreshEntry();
    assert.equal(f.body.querySelectorAll('.eos-account-installer-entry').length, 1);
    assert.equal(f.body.querySelector('.eos-account-management-entry'), null);
    const pending = { ...customer, enabled: false, firstLoginRequired: true, migrationDisabled: true };
    f.responses.push(listing('installer', [installer, pending, { ...customer, id: 'system.user.admin', userName: 'admin' },
        { ...installer, userName: 'other', id: 'system.user.other' }, { ...customer, role: 'anything' }]), reset());
    f.body.querySelector('.eos-account-installer-entry').dispatch('click');
    await flush();
    const buttons = f.body.querySelectorAll('.eos-account-reset');
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].disabled, false);
    assert.equal(buttons[0].textContent, 'Startpasswort erstellen');
    await Promise.all([buttons[0].dispatch('click'), buttons[0].dispatch('click')]);
    assert.deepEqual(f.requests.map(r => r.url), ['https://eos.test/nexowatt/account/manage', 'https://eos.test/nexowatt/account/reset']);
    const post = f.requests[1].options;
    assert.equal(post.headers['X-NexoWatt-EOS-Account-Reset'], '1');
    assert.deepEqual(JSON.parse(post.body), { user: customer.id });
    assert.equal(f.body.querySelector('code').textContent, temp);
    assert.ok(!f.body.querySelector('.eos-account-management-status').textContent.includes(temp));
    f.tick(120000);
    assert.equal(f.body.querySelector('code'), null);
});

test('admin can reset installers and customers, but a blocked or ambiguous account stays blocked', async () => {
    const f = fixture(policy('admin'));
    f.responses.push(listing('admin', [installer, customer, { ...customer, enabled: false, canReset: false },
        { ...customer, canReset: undefined }, { ...customer, role: 'admin' }]), reset(installer));
    f.accounts();
    f.body.querySelector('.eos-account-management-entry-button').dispatch('click');
    await flush();
    const buttons = f.body.querySelectorAll('.eos-account-reset');
    assert.deepEqual(buttons.map(b => b.disabled), [false, false, true, true]);
    await buttons[2].dispatch('click');
    assert.equal(f.requests.length, 1);
    await buttons[0].dispatch('click');
    assert.equal(f.body.querySelector('code').textContent, temp);
    f.change(policy('enduser'));
    assert.equal(f.body.querySelector('code'), null);
    assert.equal(f.body.querySelector('.eos-account-management-entry'), null);
});

test('a late reset result cannot cross account changes or reopen a closed dialog', async () => {
    const f = fixture(policy('installer'));
    const api = f.accounts();
    let done;
    f.responses.push(listing('installer', [customer]), new Promise(resolve => { done = resolve; }), listing('installer', []));
    api.open();
    await flush();
    const pending = f.body.querySelector('.eos-account-reset').dispatch('click');
    f.change(policy('installer', { user: 'system.user.other' }));
    api.open();
    done(reset());
    await pending;
    await flush();
    assert.equal(f.body.querySelector('code'), null);
    assert.equal(f.body.querySelectorAll('.eos-account-management-overlay').length, 1);
});

test('a stale authorization stays locked until a verified role arrives again', async () => {
    const p = policy('installer');
    const f = fixture(p);
    const api = f.accounts();
    f.responses.push(listing('installer', [customer]), reset());
    api.open();
    await flush();
    await f.body.querySelector('.eos-account-reset').dispatch('click');
    assert.equal(f.body.querySelector('code').textContent, temp);
    f.change(p, { kind: 'error', status: 'stale' });
    f.change(p, { kind: 'status', status: 'refreshing' });
    api.open();
    assert.equal(f.body.querySelector('code'), null);
    assert.equal(f.body.querySelector('.eos-account-installer-entry'), null);
    assert.equal(f.requests.length, 2);
    f.change(p, { kind: 'policy', status: 'ready' });
    assert.ok(f.body.querySelector('.eos-account-installer-entry'));
    assert.equal(f.body.querySelector('code'), null);
});

test('kiosk, pending passwords, signed-out accounts and unrecognized roles cannot manage users', async () => {
    for (const p of [policy('installer', { kiosk: true }), policy('admin', { mustChangePassword: true }),
        policy('enduser'), policy('admin', { authenticated: false }), policy('not-admin')]) {
        const f = fixture(p);
        f.accounts().open();
        await flush();
        assert.equal(f.requests.length, 0);
        assert.equal(f.body.querySelector('.eos-account-management-overlay'), null);
    }
});

test('mandatory password setup survives legacy shell cleanup, rejects reuse, submits once and clears credentials', async () => {
    const p = policy('enduser', { mustChangePassword: true, passwordSetup: { minLength: 12, userName: 'user' } });
    const f = fixture(p);
    f.responses.push(reply(p), reply({ success: true }));
    f.run('js/eos-role-bootstrap.js');
    await f.window.NEXOWATT_EOS_BOOTSTRAP_READY;
    f.run('static/js/nexowatt-stable-v7109.js');
    f.window.NEXOWATT_EOS_STABLE_V7109.refresh();
    assert.ok(f.document.documentElement.classList.contains('eos-first-login-active'));
    const form = f.body.querySelector('form');
    assert.ok(form);
    assert.equal(f.document.head.children.length, 0);
    const fields = form.elements;
    fields.currentPassword.value = fields.password.value = fields.passwordRepeat.value = temp;
    await form.dispatch('submit');
    assert.equal(f.requests.length, 1);
    fields.password.value = fields.passwordRepeat.value = 'Sample-' + 'Qa5!'.repeat(4);
    await Promise.all([form.dispatch('submit'), form.dispatch('submit')]);
    assert.equal(f.requests.length, 2);
    assert.equal(f.requests[1].url, 'https://eos.test/nexowatt/account/first-password');
    assert.equal(f.requests[1].options.headers['X-NexoWatt-EOS-First-Login'], '1');
    assert.equal(JSON.parse(f.requests[1].options.body).currentPassword, temp);
    for (const key of ['currentPassword', 'password', 'passwordRepeat']) assert.equal(fields[key].value, '');
    f.tick(650);
    assert.deepEqual(f.redirects, ['https://eos.test/logout']);
});

test('a missing first-login decision leaves the access recovery screen visible and the app locked', async () => {
    const f = fixture(policy('enduser'));
    f.responses.push(reply(policy('enduser', { mustChangePassword: undefined })));
    f.run('js/eos-role-bootstrap.js');
    await f.window.NEXOWATT_EOS_BOOTSTRAP_READY;
    f.run('static/js/nexowatt-stable-v7109.js');
    assert.ok(f.body.querySelector('.eos-security-recovery-overlay'));
    assert.equal(f.document.head.children.length, 0);
});
