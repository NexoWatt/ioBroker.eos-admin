// @ts-check
/**
 * @typedef {{authenticated?: boolean, kiosk?: boolean, user?: string, mustChangePassword?: boolean, role?: string}} AccountPolicy
 * @typedef {{kind?: string, status?: string|undefined}} PolicyEvent
 * @typedef {{id:string, userName:string, displayName?:string, enabled:boolean, role:'installer'|'enduser', firstLoginRequired:boolean,
 *   canReset?:boolean, migrationDisabled?:boolean, passwordSetAt?:number|string, passwordResetAt?:number|string, passwordResetBy?:string}} ManagedAccount
 * @typedef {{accounts:ManagedAccount[], canResetInstaller:boolean, canResetEndUser:boolean}} AccountListing
 * @typedef {{getPolicy?:()=>AccountPolicy|null, getStatus?:()=>string,
 *   subscribe?:(fn:(policy:AccountPolicy|null|undefined, event?:PolicyEvent)=>void)=>unknown}} AccountPolicyClient
 * @typedef {Window & typeof globalThis & {
 *   NEXOWATT_EOS_POLICY_CLIENT?: AccountPolicyClient, NEXOWATT_EOS_BOOTSTRAP_POLICY?:AccountPolicy,
 *   NEXOWATT_EOS_DOM_COORDINATOR?: {subscribe?:(fn:()=>void)=>unknown},
 *   NEXOWATT_EOS_ACCOUNT_MANAGEMENT?: Readonly<{version:string, open:()=>void, close:()=>void, refresh:()=>Promise<void>, refreshEntry:()=>void}>
 * }} AccountWindow
 */
((/** @type {AccountWindow} */ window) => {
    'use strict';

    const VERSION = 'v98-account-management-real-password-write';
    const base = new URL('/', window.location.href);
    const abort = new AbortController();
    /** @type {{role:string, policy?:AccountPolicy|null, overlay:HTMLElement|null, entry:HTMLElement|null, busy:boolean,
     *   hideTimer:number, request:AbortController|null, observer?:unknown}} */
    const state = { role: 'unknown', policy: null, overlay: null, entry: null, busy: false, hideTimer: 0, request: null };

    const language = () => {
        const value = String(navigator.language || 'de').toLowerCase();
        return value.startsWith('nl') ? 'nl' : value.startsWith('en') ? 'en' : 'de';
    };
    const i18n = {
        de: {
            launcher: 'Zugänge', titleAdmin: 'Zugänge & Rollen', titleInstaller: 'User-Zugänge',
            introAdmin: 'Erstelle ein Startpasswort für einen Installateur oder einen User.',
            introInstaller: 'Hier kannst du ein Startpasswort für Kunden erstellen oder ihr Passwort zurücksetzen.',
            loading: 'Zugänge werden geladen …', empty: 'Keine passenden Konten gefunden.', close: 'Schließen', refresh: 'Aktualisieren',
            installer: 'Installateur', enduser: 'User', issue: 'Startpasswort erstellen', hide: 'Ausblenden', issueConfirm: (/** @type {string} */ name) => `Startpasswort für „${name}“ erstellen? Das zufällige Startpasswort wird einmal angezeigt.`, active: 'Passwort aktiv', first: 'Erstanmeldung offen', disabled: 'Deaktiviert',
            reset: 'Passwort zurücksetzen', resetting: 'Wird zurückgesetzt …', resetConfirm: (/** @type {string} */ name) => `Soll der Zugang „${name}“ wirklich zurückgesetzt werden? Das bisherige Passwort wird ungültig. Es wird ein neues zufälliges Startpasswort erzeugt und einmalig angezeigt. Beim nächsten Login muss ein persönliches Passwort vergeben werden.`,
            resetDone: (/** @type {string} */ name) => `Gib das Startpasswort für „${name}“ vertraulich weiter. Es wird hier 2 Minuten angezeigt. Bei der nächsten Anmeldung vergibt die Person ihr eigenes Passwort.`,
            resetFailed: 'Der Zugang konnte nicht zurückgesetzt werden.', permissionError: 'Für dieses Konto ist das Zurücksetzen nicht erlaubt.', originError: 'Die Sicherheitsprüfung der Anfrage ist fehlgeschlagen. Seite mit Strg+F5 neu laden.', disabledError: 'Das Konto ist deaktiviert und kann nicht zurückgesetzt werden.', notFoundError: 'Das Konto wurde nicht gefunden.', writeError: 'Das neue Startpasswort konnte nicht in das Benutzerkonto geschrieben werden.', lastSet: 'Letzte Passwortvergabe', lastReset: 'Letzter Reset', by: 'durch',
            security: 'Admin (NexoWatt) und Installateur (Fachbetrieb) können User-Zugänge zurücksetzen. Nur der Admin kann Installateur-Zugänge zurücksetzen.',
        },
        en: {
            launcher: 'Accounts', titleAdmin: 'Accounts & roles', titleInstaller: 'User accounts',
            introAdmin: 'Create a temporary password for an Installer or User.',
            introInstaller: 'Create or reset a temporary password for a customer.',
            loading: 'Loading accounts …', empty: 'No matching accounts found.', close: 'Close', refresh: 'Refresh',
            installer: 'Installer', enduser: 'User', issue: 'Create temporary password', hide: 'Hide', issueConfirm: (/** @type {string} */ name) => `Create a temporary password for “${name}”? It will be shown once.`, active: 'Password active', first: 'First activation open', disabled: 'Disabled',
            reset: 'Reset password', resetting: 'Resetting …', resetConfirm: (/** @type {string} */ name) => `Reset account “${name}”? The current password becomes invalid. A random temporary password will be shown once. A personal password is required at the next login.`,
            resetDone: (/** @type {string} */ name) => `Share the temporary password for “${name}” securely. It is shown for 2 minutes. The account holder must choose a personal password at the next login.`,
            resetFailed: 'The account could not be reset.', permissionError: 'Reset is not permitted for this account.', originError: 'The request security check failed. Reload the page with Ctrl+F5.', disabledError: 'The account is disabled and cannot be reset.', notFoundError: 'The account was not found.', writeError: 'The initial password could not be written to the user account.', lastSet: 'Last password setup', lastReset: 'Last reset', by: 'by',
            security: 'Admin (NexoWatt) and Installer (installation company) can reset User accounts. Only the Admin can reset Installer accounts.',
        },
        nl: {
            launcher: 'Toegangen', titleAdmin: 'Toegangen & rollen', titleInstaller: 'User-accounts',
            introAdmin: 'Maak een tijdelijk wachtwoord aan voor een Installateur of User.',
            introInstaller: 'Maak een tijdelijk wachtwoord voor een klant aan of stel het wachtwoord opnieuw in.',
            loading: 'Toegangen worden geladen …', empty: 'Geen passende accounts gevonden.', close: 'Sluiten', refresh: 'Vernieuwen',
            installer: 'Installateur', enduser: 'User', issue: 'Startwachtwoord maken', hide: 'Verbergen', issueConfirm: (/** @type {string} */ name) => `Startwachtwoord voor „${name}“ maken? Het wordt één keer getoond.`, active: 'Wachtwoord actief', first: 'Eerste activering open', disabled: 'Uitgeschakeld',
            reset: 'Wachtwoord resetten', resetting: 'Wordt gereset …', resetConfirm: (/** @type {string} */ name) => `Account „${name}“ resetten? Het huidige wachtwoord wordt ongeldig. Een willekeurig tijdelijk wachtwoord wordt eenmaal getoond. Stel bij de volgende aanmelding een persoonlijk wachtwoord in.`,
            resetDone: (/** @type {string} */ name) => `Geef het tijdelijke wachtwoord voor „${name}“ veilig door. Het wordt 2 minuten getoond. De gebruiker kiest bij de volgende aanmelding een eigen wachtwoord.`,
            resetFailed: 'Het account kon niet worden gereset.', permissionError: 'Resetten is voor dit account niet toegestaan.', originError: 'De veiligheidscontrole van het verzoek is mislukt. Herlaad de pagina met Ctrl+F5.', disabledError: 'Het account is uitgeschakeld en kan niet worden gereset.', notFoundError: 'Het account werd niet gevonden.', writeError: 'Het startwachtwoord kon niet naar het gebruikersaccount worden geschreven.', lastSet: 'Laatste wachtwoordinstelling', lastReset: 'Laatste reset', by: 'door',
            security: 'Admin (NexoWatt) en Installateur (installatiebedrijf) kunnen User-accounts resetten. Alleen de Admin kan Installateur-accounts resetten.',
        },
    };
    const t = () => i18n[language()];
    /** @param {unknown} code */
    const accountErrorText = code => {
        const text = t();
        /** @type {Record<string, string>} */
        const messages = {
            permissionError: text.permissionError,
            invalidRequestOrigin: text.originError,
            accountDisabled: text.disabledError,
            accountNotFound: text.notFoundError,
            passwordApiUnavailable: text.writeError,
            passwordWriteFailed: text.writeError,
            passwordVerificationFailed: text.writeError,
            userObjectUnavailableAfterPasswordChange: text.writeError,
        };
        return typeof code === 'string' && Object.hasOwn(messages, code) ? messages[code] ?? text.resetFailed : text.resetFailed;
    };
    // The host is the authority for roles. A partial policy, kiosk or an
    // unfinished password change must never expose customer credentials.
    /** @param {AccountPolicy|null|undefined} policy */
    const roleFromPolicy = policy =>
        policy?.authenticated === true && !policy.kiosk && policy.mustChangePassword === false &&
        typeof policy.user === 'string' && /^system\.user\.[A-Za-z0-9_.@-]{1,128}$/.test(policy.user) &&
        (policy.role === 'admin' || policy.role === 'installer') ? policy.role : 'unknown';
    const isLogin = () => /(?:^|[?&])login(?:[=&]|$)/i.test(window.location.search || '');
    /** @param {string|number} value */
    const formatDate = value => {
        if (!value) return '';
        try { return new Intl.DateTimeFormat(language() === 'de' ? 'de-DE' : language() === 'nl' ? 'nl-NL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
        catch { return String(value); }
    };

    const currentRoute = () => {
        const hash = window.location.hash || '';
        if (/^#\/?users(?:[/?&]|$)/i.test(hash)) return 'tab-users';
        return hash.match(/tab-[a-z0-9_-]+/i)?.[0]?.toLowerCase() || 'tab-intro';
    };
    const removeEntry = () => {
        state.entry?.remove();
        state.entry = null;
        document.documentElement.classList.remove('eos-account-page-active', 'eos-account-page-installer');
    };
    const ensureEntrySurface = () => {
        const installer = state.role === 'installer';
        if (isLogin() || (installer ? currentRoute() !== 'tab-intro' : state.role !== 'admin' || currentRoute() !== 'tab-users')) {
            if (state.entry) removeEntry();
            return;
        }
        const paper = document.getElementById('app-paper');
        if (!paper || (state.entry?.isConnected && paper.contains(state.entry))) return;
        if (installer) {
            // Installer access is scoped to the existing overview. Never expose
            // the platform's native user/group editors to the installer.
            const hero = document.getElementById('eos-native-overview-hero');
            if (!hero || !paper.contains(hero)) return;
            const button = document.createElement('button');
            button.className = 'eos-account-installer-entry';
            button.type = 'button';
            button.textContent = t().titleInstaller;
            button.addEventListener('click', open);
            (hero.firstElementChild || hero).appendChild(button);
            state.entry = button;
            return;
        }
        document.documentElement.classList.add('eos-account-page-active');
        const text = t();
        const entry = document.createElement('section');
        entry.className = 'eos-account-management-entry';
        entry.innerHTML = `
            <div class="eos-account-management-entry-copy">
                <div class="eos-account-management-kicker">NexoWatt EOS</div>
                <h1>${state.role === 'admin' ? text.titleAdmin : text.titleInstaller}</h1>
                <p>${state.role === 'admin' ? text.introAdmin : text.introInstaller}</p>
                <div class="eos-account-management-entry-security">${text.security}</div>
            </div>
            <button type="button" class="eos-account-management-entry-button">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0v1H5v-1Zm14.5-8.5h-2v-2h-2v2h-2v2h2v2h2v-2h2v-2Z"/></svg>
                <span>${state.role === 'admin' ? text.titleAdmin : text.titleInstaller}</span>
            </button>`;
        entry.querySelector('button')?.addEventListener('click', open);
        paper.prepend(entry);
        state.entry = entry;
    };

    /** @param {HTMLElement} root @param {string} selector */
    const part = (root, selector) => {
        const element = root.querySelector(selector);
        if (!(element instanceof HTMLElement)) throw new Error('Missing account dialog element');
        return element;
    };
    /** @param {HTMLElement} root */
    const refreshButton = root => {
        const element = part(root, '.eos-account-refresh');
        if (!(element instanceof HTMLButtonElement)) throw new Error('Missing account refresh button');
        return element;
    };
    // Credentials never enter the policy cache, storage or status live region.
    const forgetPassword = () => {
        window.clearTimeout(state.hideTimer);
        state.hideTimer = 0;
        state.overlay?.querySelector('.eos-account-result')?.replaceChildren();
    };
    const close = () => {
        forgetPassword();
        state.request?.abort();
        state.request = null;
        state.busy = false;
        state.overlay?.remove();
        state.overlay = null;
    };
    /** @param {HTMLElement} overlay @param {string} label @param {string} password */
    const showTemporaryPassword = (overlay, label, password) => {
        const result = part(overlay, '.eos-account-result');
        const code = document.createElement('code');
        code.textContent = password;
        const hide = document.createElement('button');
        hide.type = 'button';
        hide.className = 'eos-account-reset';
        hide.textContent = t().hide;
        hide.onclick = close;
        result.replaceChildren(code, hide);
        part(overlay, '.eos-account-list').replaceChildren();
        refreshButton(overlay).hidden = true;
        setStatus(t().resetDone(label), 'success');
        hide.focus();
        state.hideTimer = window.setTimeout(close, 120_000);
    };
    /** @param {HTMLElement} overlay */
    const beginRequest = overlay => {
        state.busy = true;
        refreshButton(overlay).disabled = true;
        const controller = new AbortController();
        state.request = controller;
        const timeout = window.setTimeout(() => controller.abort(), 20_000);
        return {
            signal: controller.signal,
            current: () => state.overlay === overlay && state.request === controller,
            done() {
                window.clearTimeout(timeout);
                if (state.request === controller) {
                    state.request = null;
                    state.busy = false;
                    refreshButton(overlay).disabled = false;
                }
            },
        };
    };
    /** @param {string} message */
    const setStatus = (message, kind = '') => {
        const status = state.overlay?.querySelector('.eos-account-management-status');
        if (!(status instanceof HTMLElement)) return;
        status.textContent = message || '';
        status.dataset.kind = kind;
    };

    /** @param {ManagedAccount} account @param {AccountListing} data */
    const createAccountRow = (account, data) => {
        const tr = document.createElement('article');
        tr.className = 'eos-account-row';
        const head = document.createElement('div');
        head.className = 'eos-account-row-main';
        const avatar = document.createElement('div');
        avatar.className = `eos-account-avatar eos-account-avatar-${account.role}`;
        avatar.textContent = String(account.displayName || account.userName || '?').trim().slice(0, 1).toUpperCase();
        const meta = document.createElement('div');
        meta.className = 'eos-account-meta';
        const name = document.createElement('strong');
        name.textContent = account.displayName || account.userName;
        const sub = document.createElement('span');
        sub.textContent = `${account.userName} · ${account.role === 'installer' ? t().installer : t().enduser}`;
        meta.append(name, sub);
        const badge = document.createElement('span');
        const issue = account.enabled === false && account.migrationDisabled === true && account.canReset === true;
        badge.className = `eos-account-status-badge ${account.enabled === false && !issue ? 'disabled' : account.firstLoginRequired ? 'pending' : 'active'}`;
        badge.textContent = account.enabled === false && !issue ? t().disabled : account.firstLoginRequired ? t().first : t().active;
        head.append(avatar, meta, badge);

        const details = document.createElement('div');
        details.className = 'eos-account-details';
        if (account.passwordSetAt) {
            const item = document.createElement('span'); item.textContent = `${t().lastSet}: ${formatDate(account.passwordSetAt)}`; details.appendChild(item);
        }
        if (account.passwordResetAt) {
            const item = document.createElement('span'); item.textContent = `${t().lastReset}: ${formatDate(account.passwordResetAt)}${account.passwordResetBy ? ` ${t().by} ${String(account.passwordResetBy).replace(/^system\.user\./, '')}` : ''}`; details.appendChild(item);
        }
        const actions = document.createElement('div');
        actions.className = 'eos-account-actions';
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'eos-account-reset';
        reset.textContent = issue ? t().issue : t().reset;
        const mayReset = account.role === 'enduser' ? data.canResetEndUser === true
            : state.role === 'admin' && data.canResetInstaller === true;
        reset.disabled = !mayReset || account.canReset !== true ||
            !(account.enabled === true || issue);
        reset.addEventListener('click', async () => {
            const overlay = state.overlay;
            if (state.busy || reset.disabled || !overlay?.contains(reset)) return;
            const label = account.displayName && account.displayName !== account.userName
                ? `${account.displayName} (${account.userName})` : account.userName;
            if (!window.confirm(issue ? t().issueConfirm(label) : t().resetConfirm(label))) return;
            const request = beginRequest(overlay);
            reset.disabled = true;
            reset.textContent = t().resetting;
            setStatus('', '');
            try {
                const response = await fetch(new URL('nexowatt/account/reset', base).href, {
                    method: 'POST', credentials: 'include', cache: 'no-store', signal: request.signal,
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-NexoWatt-EOS-Account-Reset': '1' },
                    body: JSON.stringify({ user: account.id }),
                });
                const payload = await response.json();
                if (!request.current() || request.signal.aborted) return;
                if (!response.ok || payload?.error || payload?.success !== true || payload.user !== account.id ||
                    payload.role !== account.role || payload.firstLoginRequired !== true ||
                    typeof payload.temporaryPassword !== 'string' || !payload.temporaryPassword || payload.temporaryPassword.length > 128) {
                    setStatus(accountErrorText(payload?.error), 'error');
                    return;
                }
                // A credential change can revoke the current session. A second request here
                // could lose the only copy of the temporary password before handover.
                showTemporaryPassword(overlay, label, payload.temporaryPassword);
            } catch {
                if (request.current()) setStatus(t().resetFailed, 'error');
            } finally {
                request.done();
                reset.textContent = issue ? t().issue : t().reset;
                // Require a fresh list before another attempt. The host may have applied the reset.
            }
        });
        actions.appendChild(reset);
        tr.append(head, details, actions);
        return tr;
    };

    /** @param {AccountListing} data */
    const renderAccounts = data => {
        if (!state.overlay) return;
        const list = part(state.overlay, '.eos-account-list');
        list.replaceChildren();
        const accounts = data.accounts.filter(account =>
            typeof account?.id === 'string' && /^system\.user\.[A-Za-z0-9_.@-]{1,128}$/.test(account.id) &&
            account.id === 'system.user.' + account.userName && account.id !== state.policy?.user &&
            account.id !== 'system.user.admin' && (account.role === 'enduser' ||
            (account.role === 'installer' && state.role === 'admin')));
        if (!accounts.length) {
            const empty = document.createElement('div'); empty.className = 'eos-account-empty'; empty.textContent = t().empty; list.appendChild(empty); return;
        }
        accounts.forEach(account => list.appendChild(createAccountRow(account, data)));
    };

    const loadAccounts = async () => {
        const overlay = state.overlay;
        if (!overlay || state.busy || state.hideTimer) return;
        const request = beginRequest(overlay);
        part(overlay, '.eos-account-list').replaceChildren();
        setStatus(t().loading, '');
        try {
            const response = await fetch(new URL('nexowatt/account/manage', base).href, {
                credentials: 'include', cache: 'no-store', signal: request.signal, headers: { Accept: 'application/json' },
            });
            const data = await response.json();
            if (!request.current()) return;
            if (!response.ok || data?.error || data?.role !== state.role || !Array.isArray(data.accounts)) {
                setStatus(accountErrorText(data?.error), 'error');
                return;
            }
            renderAccounts(data);
            setStatus('', '');
        } catch {
            if (request.current()) setStatus(t().resetFailed, 'error');
        } finally {
            request.done();
        }
    };

    const open = () => {
        if (!['admin', 'installer'].includes(state.role) || state.overlay) return;
        const text = t();
        const overlay = document.createElement('main');
        overlay.className = 'eos-account-management-overlay';
        overlay.innerHTML = `
            <section class="eos-account-management-dialog" role="dialog" aria-modal="true" aria-labelledby="eos-account-management-title">
                <header><div><div class="eos-account-management-kicker">NexoWatt EOS</div><h2 id="eos-account-management-title"></h2><p></p></div><button class="eos-account-management-close" type="button" aria-label="${text.close}">×</button></header>
                <div class="eos-account-management-security"></div>
                <div class="eos-account-management-status" aria-live="polite"></div>
                <div class="eos-account-result"></div>
                <div class="eos-account-list"></div>
                <footer><button class="eos-account-refresh" type="button"></button><button class="eos-account-close-secondary" type="button"></button></footer>
            </section>`;
        document.body.appendChild(overlay); state.overlay = overlay;
        part(overlay, 'h2').textContent = state.role === 'admin' ? text.titleAdmin : text.titleInstaller;
        part(overlay, 'header p').textContent = state.role === 'admin' ? text.introAdmin : text.introInstaller;
        part(overlay, '.eos-account-management-security').textContent = text.security;
        refreshButton(overlay).textContent = text.refresh;
        part(overlay, '.eos-account-close-secondary').textContent = text.close;
        part(overlay, '.eos-account-management-close').onclick = close;
        part(overlay, '.eos-account-close-secondary').onclick = close;
        refreshButton(overlay).onclick = loadAccounts;
        overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
        part(overlay, '.eos-account-management-close').focus();
        void loadAccounts();
    };

    /** @param {AccountPolicy|null|undefined} policy @param {PolicyEvent} [detail] */
    const applyPolicy = (policy, detail) => {
        // A refresh announces the previous policy before the server replies.
        // That event must never reopen access after a failed authorization.
        if (detail?.kind === 'status') return;
        const role = detail?.kind === 'error' || detail?.status === 'stale' ? 'unknown' : roleFromPolicy(policy);
        if (state.role !== role || state.policy?.user !== policy?.user) {
            close();
            removeEntry();
        }
        state.policy = policy ?? null;
        state.role = role;
        ensureEntrySurface();
    };
    const connect = () => {
        const client = window.NEXOWATT_EOS_POLICY_CLIENT;
        applyPolicy(client?.getPolicy?.() || window.NEXOWATT_EOS_BOOTSTRAP_POLICY, { status: client?.getStatus?.() });
        client?.subscribe?.(applyPolicy);
    };
    const observe = () => {
        const coordinator = window.NEXOWATT_EOS_DOM_COORDINATOR;
        if (coordinator?.subscribe) {
            state.observer = coordinator.subscribe(() => ensureEntrySurface());
            return;
        }
        // The native shell owns the only broad DOM observer. Until it is ready, bounded retries keep
        // this optional launcher current without adding a second full-document MutationObserver.
        [400, 1200, 2600, 5000].forEach(delay => window.setTimeout(ensureEntrySurface, delay));
    };
    const start = () => {
        connect();
        observe();
        const options = { signal: abort.signal };
        window.addEventListener('hashchange', () => { close(); ensureEntrySurface(); }, options);
        window.addEventListener('keydown', event => { if (event.key === 'Escape') close(); }, options);
        window.addEventListener('pagehide', close, options);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();

    window.NEXOWATT_EOS_ACCOUNT_MANAGEMENT = Object.freeze({ version: VERSION, open, close, refresh: loadAccounts, refreshEntry: ensureEntrySurface });
})(window);
