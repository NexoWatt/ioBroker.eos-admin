// @ts-check
/**
 * @typedef {{role:'admin'|'installer'|'enduser', user?:string, mustChangePassword:boolean,
 *   passwordSetup?:{minLength?:number, userName?:string}}} SetupPolicy
 * @typedef {Window & typeof globalThis & {
 *   _sessionStorage?: Storage, _localStorage?:Storage, NEXOWATT_EOS_APP_BOOTSTRAPPED?:boolean,
 *   NEXOWATT_EOS_PASSWORD_SETUP_ACTIVE?:boolean, NEXOWATT_EOS_SECURITY_CHECK_ACTIVE?:boolean,
 *   NEXOWATT_EOS_BOOTSTRAP_READY?:Promise<unknown>, NEXOWATT_EOS_BOOTSTRAP_POLICY?:SetupPolicy,
 *   NEXOWATT_EOS_ACCESS_ROLE?:string, NEXOWATT_EOS_STANDARD_PASSWORD_MODE?:boolean,
 *   NEXOWATT_EOS_ROLE_BOOTSTRAP?: Readonly<{version:string, getRole:()=>string, getPolicy:()=>SetupPolicy|null,
 *     isAllowed:(role:string, route:string)=>boolean, defaultTab:()=>string}>
 * }} SetupWindow
 */
((/** @type {SetupWindow} */ window) => {
    'use strict';

    const VERSION = 'v7109-clean-core-surfaces-rbac';
    const script = document.currentScript || document.querySelector('script[src*="eos-role-bootstrap.js"]');
    const entry = script?.dataset?.eosEntry || '';
    let launched = false;

    /** @param {unknown} value */
    const normalize = value => String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9#/_:.-]+/g, ' ')
        .trim();

    /** @param {{role?: string, eosRole?: string, accessRole?: string, isAdmin?: boolean, isEosAdminGroup?: boolean, isAdministrator?: boolean, isInstaller?: boolean}} policy */
    const roleFromPolicy = policy => {
        const raw = normalize(policy?.role || policy?.eosRole || policy?.accessRole || '');
        if (policy?.isAdmin || policy?.isEosAdminGroup || policy?.isAdministrator || /^(?:admin|administrator)$/.test(raw)) return 'admin';
        if (/nexowatt service|eos service|service admin|service administrator/.test(raw)) return 'admin';
        if (policy?.isInstaller || /installateur|installer|installation|inbetriebnahme|techniker|technician|integrator|partner/.test(raw)) return 'installer';
        return 'enduser';
    };

    const isCustomerBackupTab = (/** @type {string} */ tab) => /^(?:tab-)?(?:nexowatt-backup|eos-backup|nexowatt-sicherung)(?:-|$)/.test(normalize(tab));
    const isReleasedEndUserTab = (/** @type {string} */ tab) => /^(?:tab-)?(?:nexowatt-ui|nexowatt-cockpit|eos-cockpit|eos-dashboard|kunden-cockpit|endkunden-cockpit|lovelace|jarvis|vis|iqontrol|material)(?:-|$)/.test(normalize(tab));
    const isOfficialReserveTab = (/** @type {string} */ tab) => /^(?:tab-)?(?:admin|backitup)(?:-\d+)?$/.test(normalize(tab));
    const isGloballyHiddenTab = (/** @type {string} */ tab) => normalize(tab) === 'tab-enums';
    const isInstallerDenied = (/** @type {string} */ tab) => /(?:tab-users|tab-hosts|tab-files|tab-xterm|tab-xtrem|tab-system|users|hosts|files|console|terminal|security)/.test(normalize(tab)) || isOfficialReserveTab(tab);
    /** @param {string} role @param {string} route */
    const isAllowed = (role, route) => route !== 'easy' && !isGloballyHiddenTab(route) && (role === 'admin'
        || (role === 'installer'
            ? route === 'tab-intro' || isCustomerBackupTab(route) || !isInstallerDenied(route)
            : route === 'tab-intro' || route === 'tab-objects' || isCustomerBackupTab(route) || isReleasedEndUserTab(route)));
    const defaultTab = () => 'tab-intro';
    const currentRoute = () => {
        const hash = decodeURIComponent(window.location.hash || '').toLowerCase();
        if (/^#\/?easy(?:[/?&]|$)/.test(hash)) return 'easy';
        const direct = hash.match(/^#\/?(system|users|hosts|files|objects|instances|adapters|logs|enums)(?:[/?&]|$)/);
        if (direct) return `tab-${direct[1]}`;
        const match = hash.match(/tab-[a-z0-9_-]+(?:-\d+)?/i);
        return match ? match[0].toLowerCase() : 'tab-intro';
    };
    /** @param {string} route */
    const navigate = route => { window.location.hash = `#${route === 'easy' ? 'tab-intro' : route}`; };

    /** @param {string} role */
    const lockExpertMode = role => {
        if (role === 'admin') return;
        for (const storage of [window._sessionStorage || window.sessionStorage, window._localStorage || window.localStorage]) {
            try {
                storage.setItem('App.expertMode', 'false');
                storage.removeItem('App.doNotShowExpertDialog');
            } catch { /* storage can be disabled */ }
        }
    };

    const launch = () => {
        if (launched || !entry) return;
        launched = true;
        window.NEXOWATT_EOS_APP_BOOTSTRAPPED = true;
        const module = document.createElement('script');
        module.type = 'module';
        module.src = entry;
        module.crossOrigin = 'anonymous';
        module.onerror = () => {
            launched = false;
            console.error(`Cannot load NexoWatt EOS frontend entry: ${entry}`);
        };
        document.head.appendChild(module);
    };

    const language = () => {
        const value = String(navigator.language || 'de').toLowerCase();
        return value.startsWith('nl') ? 'nl' : value.startsWith('en') ? 'en' : 'de';
    };
    const translations = {
        de: {
            title: 'Persönliches Passwort festlegen',
            intro: 'Gib dein aktuelles Startpasswort ein und wähle ein eigenes Passwort. Melde dich anschließend damit an.',
            account: 'Konto', password: 'Neues Passwort', repeat: 'Passwort wiederholen', show: 'Passwort anzeigen',
            submit: 'Passwort speichern', saving: 'Passwort wird gespeichert …', logout: 'Abmelden',
            rules: (/** @type {number} */ min) => `Mindestens ${min} Zeichen sowie Großbuchstabe, Kleinbuchstabe, Zahl und Sonderzeichen.`,
            unchanged: 'Wähle ein anderes Passwort als das Startpasswort.', required: 'Bitte alle drei Passwortfelder ausfüllen.', mismatch: 'Die Passwörter stimmen nicht überein.',
            length: (/** @type {number} */ min) => `Das Passwort muss mindestens ${min} Zeichen lang sein.`, complexity: 'Groß-/Kleinbuchstabe, Zahl und Sonderzeichen sind erforderlich.',
            easy: 'Das Passwort ist zu leicht oder enthält den Kontonamen.', generic: 'Das Passwort konnte nicht gespeichert werden.', success: 'Passwort gespeichert. Die Anmeldung wird neu gestartet …',
            securityTitle: 'Zugriff wird geprüft', securityIntro: 'Die sichere Anmeldung wird gerade geprüft. Die Oberfläche bleibt gesperrt, bis die Berechtigungen eindeutig geladen wurden.',
            securityRetry: 'Jetzt erneut prüfen', securityLogout: 'Zur Anmeldung', securityAuto: (/** @type {number} */ seconds) => `Automatischer neuer Versuch in ${seconds} Sekunden …`,
        },
        en: {
            title: 'Create your personal password',
            intro: 'Enter your temporary password and choose a personal password. Then sign in with your new password.',
            account: 'Account', password: 'New password', repeat: 'Repeat password', show: 'Show password',
            submit: 'Save password', saving: 'Saving password …', logout: 'Sign out',
            rules: (/** @type {number} */ min) => `At least ${min} characters including upper/lower case, a number and a special character.`,
            unchanged: 'Choose a password different from your temporary password.', required: 'Please complete all three password fields.', mismatch: 'The passwords do not match.',
            length: (/** @type {number} */ min) => `The password must contain at least ${min} characters.`, complexity: 'Upper/lower case, a number and a special character are required.',
            easy: 'The password is too easy or contains the account name.', generic: 'The password could not be saved.', success: 'Password saved. Restarting sign-in …',
            securityTitle: 'Checking access', securityIntro: 'The secure sign-in is being verified. The interface stays locked until the permissions are loaded unambiguously.',
            securityRetry: 'Check again now', securityLogout: 'Return to sign-in', securityAuto: (/** @type {number} */ seconds) => `Retrying automatically in ${seconds} seconds …`,
        },
        nl: {
            title: 'Persoonlijk wachtwoord instellen',
            intro: 'Voer je tijdelijke wachtwoord in en kies een persoonlijk wachtwoord. Meld je daarna aan met je nieuwe wachtwoord.',
            account: 'Account', password: 'Nieuw wachtwoord', repeat: 'Wachtwoord herhalen', show: 'Wachtwoord tonen',
            submit: 'Wachtwoord opslaan', saving: 'Wachtwoord wordt opgeslagen …', logout: 'Afmelden',
            rules: (/** @type {number} */ min) => `Minimaal ${min} tekens met hoofdletter, kleine letter, cijfer en speciaal teken.`,
            unchanged: 'Kies een ander wachtwoord dan je tijdelijke wachtwoord.', required: 'Vul alle drie de wachtwoordvelden in.', mismatch: 'De wachtwoorden zijn niet gelijk.',
            length: (/** @type {number} */ min) => `Het wachtwoord moet minimaal ${min} tekens bevatten.`, complexity: 'Hoofdletter, kleine letter, cijfer en speciaal teken zijn verplicht.',
            easy: 'Het wachtwoord is te eenvoudig of bevat de accountnaam.', generic: 'Het wachtwoord kon niet worden opgeslagen.', success: 'Wachtwoord opgeslagen. De aanmelding wordt opnieuw gestart …',
            securityTitle: 'Toegang wordt gecontroleerd', securityIntro: 'De veilige aanmelding wordt gecontroleerd. De interface blijft vergrendeld totdat de rechten eenduidig zijn geladen.',
            securityRetry: 'Nu opnieuw controleren', securityLogout: 'Terug naar aanmelden', securityAuto: (/** @type {number} */ seconds) => `Automatisch opnieuw proberen over ${seconds} seconden …`,
        },
    };

    /** @param {HTMLElement} root @param {string} selector */
    const part = (root, selector) => {
        const element = root.querySelector(selector);
        if (!(element instanceof HTMLElement)) throw new Error('Missing sign-in element');
        return element;
    };
    /** @param {HTMLElement} root */
    const actionButton = root => {
        const element = part(root, '.eos-first-login-submit');
        if (!(element instanceof HTMLButtonElement)) throw new Error('Missing sign-in button');
        return element;
    };
    /** @param {HTMLFormElement} form @param {string} name */
    const input = (form, name) => {
        const field = form.elements.namedItem(name);
        if (!(field instanceof HTMLInputElement)) throw new Error('Missing password input');
        return field;
    };

    /** @param {SetupPolicy} policy @param {URL} base */
    const showFirstLoginPassword = (policy, base) => {
        const t = translations[language()];
        const passwordSetup = policy?.passwordSetup || {};
        const minLength = Number(passwordSetup.minLength || 10);
        const userName = String(passwordSetup.userName || policy?.user || '').replace(/^system\.user\./, '') || 'user';
        const endpoint = new URL('nexowatt/account/first-password', base).href;
        const logoutUrl = new URL('logout', base).href;
        window.NEXOWATT_EOS_PASSWORD_SETUP_ACTIVE = true;
        document.documentElement.classList.add('eos-first-login-active');
        document.body.replaceChildren();
        const overlay = document.createElement('main');
        overlay.className = 'eos-first-login-overlay';
        overlay.innerHTML = `
            <section class="eos-first-login-card" role="dialog" aria-modal="true" aria-labelledby="eos-first-login-title">
                <img class="eos-first-login-logo" src="./img/eos/eos-logo.svg" alt="NexoWatt EOS" />
                <div class="eos-first-login-kicker">Energy Operation System</div>
                <h1 id="eos-first-login-title"></h1>
                <p class="eos-first-login-intro"></p>
                <div class="eos-first-login-account"><span></span><strong></strong></div>
                <form novalidate>
                    <input name="username" type="text" autocomplete="username" hidden />
                    <label><span class="current-password-label"></span><input name="currentPassword" type="password" autocomplete="current-password" maxlength="128" required /></label>
                    <label><span class="password-label"></span><input name="password" type="password" autocomplete="new-password" maxlength="128" required /></label>
                    <label><span class="repeat-label"></span><input name="passwordRepeat" type="password" autocomplete="new-password" maxlength="128" required /></label>
                    <label class="eos-first-login-show"><input name="show" type="checkbox" /><span></span></label>
                    <p class="eos-first-login-rules"></p>
                    <div class="eos-first-login-status" aria-live="polite"></div>
                    <button class="eos-first-login-submit" type="submit"></button>
                    <a class="eos-first-login-logout" href="${logoutUrl}"></a>
                </form>
            </section>`;
        document.body.appendChild(overlay);
        part(overlay, 'h1').textContent = t.title;
        part(overlay, '.eos-first-login-intro').textContent = t.intro;
        part(overlay, '.eos-first-login-account span').textContent = `${t.account}:`;
        part(overlay, '.eos-first-login-account strong').textContent = userName;
        part(overlay, '.current-password-label').textContent = ({ de: 'Aktuelles / temporäres Passwort', en: 'Current / temporary password', nl: 'Huidig / tijdelijk wachtwoord' })[language()];
        part(overlay, '.password-label').textContent = t.password;
        part(overlay, '.repeat-label').textContent = t.repeat;
        part(overlay, '.eos-first-login-show span').textContent = t.show;
        part(overlay, '.eos-first-login-rules').textContent = t.rules(minLength);
        actionButton(overlay).textContent = t.submit;
        part(overlay, '.eos-first-login-logout').textContent = t.logout;
        const form = overlay.querySelector('form');
        if (!form) throw new Error('Missing password form');
        input(form, 'username').value = userName;
        const currentPassword = input(form, 'currentPassword');
        const password = input(form, 'password');
        const repeat = input(form, 'passwordRepeat');
        const show = input(form, 'show');
        const status = part(overlay, '.eos-first-login-status');
        const submit = actionButton(overlay);
        /** @param {string} message */
        const setStatus = (message, kind = '') => { status.textContent = message || ''; status.dataset.kind = kind; };
        show.addEventListener('change', () => {
            const type = show.checked ? 'text' : 'password';
            currentPassword.type = type; password.type = type; repeat.type = type;
        });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (submit.disabled) return;
            if (!currentPassword.value || !password.value || !repeat.value) return setStatus(t.required, 'error');
            if (password.value !== repeat.value) return setStatus(t.mismatch, 'error');
            if (password.value === currentPassword.value) return setStatus(t.unchanged, 'error');
            if (password.value.length < minLength) return setStatus(t.length(minLength), 'error');
            if (!/[a-z]/.test(password.value) || !/[A-Z]/.test(password.value) || !/\d/.test(password.value) || !/[^A-Za-z0-9]/.test(password.value)) return setStatus(t.complexity, 'error');
            submit.disabled = true; submit.textContent = t.saving; setStatus('', '');
            try {
                const response = await fetch(endpoint, {
                    method: 'POST', credentials: 'include', cache: 'no-store',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-NexoWatt-EOS-First-Login': '1' },
                    body: JSON.stringify({ currentPassword: currentPassword.value, password: password.value, passwordRepeat: repeat.value }),
                });
                const data = await response.json().catch(() => ({}));
                if (!response.ok || data?.success !== true || data.error) {
                    /** @type {Record<string, string>} */
                    const messages = { passwordUnchanged: t.unchanged, currentPasswordRequired: t.required, currentPasswordInvalid: ({ de: 'Das aktuelle / temporäre Passwort ist falsch.', en: 'The current / temporary password is incorrect.', nl: 'Het huidige / tijdelijke wachtwoord is onjuist.' })[language()], passwordRequired: t.required, passwordMismatch: t.mismatch, passwordLength: t.length(minLength), passwordComplexity: t.complexity, passwordTooEasy: t.easy, passwordSetupNotAllowed: t.generic, invalidRequestOrigin: t.generic, passwordApiUnavailable: t.generic, passwordWriteFailed: t.generic, passwordVerificationFailed: t.generic, userObjectUnavailableAfterPasswordChange: t.generic };
                    setStatus(Object.hasOwn(messages, data?.error) ? messages[data.error] ?? t.generic : t.generic, 'error');
                    submit.disabled = false; submit.textContent = t.submit;
                    return;
                }
                form.reset();
                currentPassword.value = password.value = repeat.value = '';
                setStatus(t.success, 'success');
                window.setTimeout(() => window.location.replace(logoutUrl), 650);
            } catch {
                submit.disabled = false; submit.textContent = t.submit;
                setStatus(t.generic, 'error');
            }
        });
        window.setTimeout(() => currentPassword.focus(), 0);
    };

    /** @param {URL} base @param {unknown} error */
    const showSecurityRecovery = (base, error) => {
        const t = translations[language()];
        const retryKey = 'NEXOWATT_EOS_SECURITY_RETRY_COUNT';
        let count = 0;
        try {
            count = Math.min(8, Number(window.sessionStorage.getItem(retryKey) || 0) + 1);
            window.sessionStorage.setItem(retryKey, String(count));
        } catch { /* storage can be disabled */ }
        const delay = Math.min(15_000, 1_500 * Math.pow(2, Math.min(count - 1, 3)));
        const logoutUrl = new URL('logout', base).href;
        window.NEXOWATT_EOS_SECURITY_CHECK_ACTIVE = true;
        document.documentElement.classList.add('eos-first-login-active');
        document.body.replaceChildren();
        const overlay = document.createElement('main');
        overlay.className = 'eos-first-login-overlay eos-security-recovery-overlay';
        overlay.innerHTML = `
            <section class="eos-first-login-card" role="alert" aria-live="assertive" aria-labelledby="eos-security-recovery-title">
                <img class="eos-first-login-logo" src="./img/eos/eos-logo.svg" alt="NexoWatt EOS" />
                <div class="eos-first-login-kicker">Energy Operation System</div>
                <h1 id="eos-security-recovery-title"></h1>
                <p class="eos-first-login-intro"></p>
                <div class="eos-first-login-status" data-kind="warning"></div>
                <button class="eos-first-login-submit" type="button"></button>
                <a class="eos-first-login-logout" href="${logoutUrl}"></a>
            </section>`;
        document.body.appendChild(overlay);
        part(overlay, 'h1').textContent = t.securityTitle;
        part(overlay, '.eos-first-login-intro').textContent = t.securityIntro;
        actionButton(overlay).textContent = t.securityRetry;
        part(overlay, '.eos-first-login-logout').textContent = t.securityLogout;
        const status = part(overlay, '.eos-first-login-status');
        const button = actionButton(overlay);
        let remaining = Math.max(1, Math.ceil(delay / 1000));
        const update = () => { status.textContent = t.securityAuto(remaining); };
        update();
        const interval = window.setInterval(() => {
            remaining -= 1;
            if (remaining > 0) update();
        }, 1000);
        const retry = () => {
            window.clearInterval(interval);
            button.disabled = true;
            window.location.reload();
        };
        button.addEventListener('click', retry, { once: true });
        window.setTimeout(retry, delay);
        console.warn(`EOS access verification is unavailable; interface remains locked: ${error instanceof Error ? error.message : 'access check failed'}`);
    };

    const base = new URL('/', window.location.href);
    const isLoginRequest = /(?:^|[?&])login(?:[=&]|$)/i.test(window.location.search || '');
    if (isLoginRequest) {
        window.location.replace('/login.html');
        return;
    }

    const contextUrl = new URL('nexowatt/security/context', base).href;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);

    window.NEXOWATT_EOS_BOOTSTRAP_READY = fetch(contextUrl, {
        credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal,
    })
        .then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
        .then(policy => {
            if (policy?.authenticated === false) {
                // The normal NexoWatt EOS login component must be allowed to render. No role or
                // first-login decision is made until an authenticated session exists.
                window.location.replace('/login.html');
                return Object.freeze({ ...policy, role: 'unknown' });
            }
            if (policy?.authenticated !== true || !['admin', 'installer', 'enduser'].includes(policy.role) ||
                typeof policy.mustChangePassword !== 'boolean') throw new Error('Invalid security context');
            const role = roleFromPolicy(policy);
            const resolved = Object.freeze({ ...policy, role });
            window.NEXOWATT_EOS_BOOTSTRAP_POLICY = resolved;
            window.NEXOWATT_EOS_ACCESS_ROLE = role;
            try { window.sessionStorage.removeItem('NEXOWATT_EOS_SECURITY_RETRY_COUNT'); } catch { /* ignore */ }
            if (resolved.mustChangePassword === true) {
                showFirstLoginPassword(resolved, base);
                return resolved;
            }
            lockExpertMode(role);
            const route = currentRoute();
            if (!isAllowed(role, route)) navigate(defaultTab());
            launch();
            return resolved;
        })
        .catch(error => {
            // Fail closed: a missing/ambiguous role must never fall through to the unrestricted
            // application. A branded recovery view retries the security context instead.
            showSecurityRecovery(base, error);
            return null;
        })
        .finally(() => window.clearTimeout(timeout));

    window.NEXOWATT_EOS_STANDARD_PASSWORD_MODE = true;
    document.documentElement.classList.remove('eos-first-login-active');
    window.NEXOWATT_EOS_ROLE_BOOTSTRAP = Object.freeze({
        version: VERSION, getRole: () => window.NEXOWATT_EOS_ACCESS_ROLE || 'unknown',
        getPolicy: () => window.NEXOWATT_EOS_BOOTSTRAP_POLICY || null, isAllowed, defaultTab,
    });
})(window);
