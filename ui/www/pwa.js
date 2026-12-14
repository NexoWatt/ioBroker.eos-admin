/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/www/pwa.ts
 * Quell-Hash: sha256:dd312e01c6e2d3e6cd9e83e5234aa5cdc626460c55d6479abf6c6fa499d02a1d
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für www/pwa.js.
 * Die fachliche Bearbeitung erfolgt ab 0.7.131 in der TypeScript-Quelle.
 * Ab 0.7.132 sind doppelte Legacy-JS-Bäume wie .nwcore entfernt.
 *
 * Pflege-Regel:
 * 1. Änderung zuerst in src-ts/runtime-executables/ vornehmen.
 * 2. npm run sync:ts-runtime-executables ausführen.
 * 3. npm run test:runtime-executables prüfen.
 */
"use strict";
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Registriert den eigenen App-Worker bereits auf der Anmeldeseite und
 * prüft ihn bei Wiederaufnahme oder erneuter Netzverbindung auf Aktualisierung.
 * Daten und Wirkung: Nutzt nur den geprüften direkten Browserursprung und den
 * bestehenden Root-Scope. Der iPhone-Hinweis berücksichtigt den Zugang zur Anlage.
 * Bei Änderungen: Direkten Einstieg, Proxy-/Frame-Grenze, Wiederaufnahme, Fehler und erhaltene App-Identität prüfen.
 * Sicherheitsgrenze: Kein Worker im gemeinsamen Admin-Proxy, in Frames oder auf
 * unsicheren Fernzugriffen. Ein laufender Browserauftrag und höchstens ein Timer;
 * Fehler dürfen Anmeldung und UI nicht blockieren. Registrierung/Update haben
 * keinen Abort-Vertrag; offene Aufträge werden deshalb nicht parallel ersetzt.
 * Verknüpfung: docs/security/UI_PWA_BOOTSTRAP_DE.md
 */
(function () {
    'use strict';
    const hostWindow = window;
    let directAccess = false;
    try {
        directAccess = window.top === window.self && window.NW_RUNTIME?.isProxy === false;
    }
    catch { /* Ein isolierter Frame erhält den Hinweis zur direkten Anlagenadresse. */ }
    // Ein Eintrag für die Anlage soll von deren eigenem HTTPS-Ursprung aus erstellt werden.
    const homeHelp = document.getElementById('eosIphoneHomeHelp');
    if (homeHelp && (!directAccess || window.location.protocol !== 'https:' || window.isSecureContext !== true)) {
        homeHelp.removeAttribute('href');
        homeHelp.textContent = 'Für ein Symbol auf dem iPhone-Home-Bildschirm öffne die direkte HTTPS-Adresse deiner Anlage in Safari.';
        const hint = document.getElementById('eosIphoneHomeHint');
        if (hint)
            hint.hidden = true;
    }
    try {
        if (hostWindow.NW_PWA_BOOTSTRAPPED || !directAccess || window.isSecureContext !== true
            || !('serviceWorker' in navigator))
            return;
        const page = new URL(window.location.href);
        const localHttp = page.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(page.hostname);
        if ((page.protocol !== 'https:' && !localHttp) || page.origin !== window.location.origin
            || page.username || page.password)
            return;
        // Absolute URLs verhindern eine Scope-Änderung durch /static/login.html,
        // einen query-Parameter oder ein fremdes HTML-base-Element.
        const workerUrl = new URL('/sw.js', page.origin).href;
        const scope = new URL('/', page.origin).href;
        const minimumIntervalMs = 30000;
        let registration = null;
        let running = false;
        let lastAttempt = Number.NEGATIVE_INFINITY;
        let pending = false;
        let timer = null;
        Object.defineProperty(window, 'NW_PWA_BOOTSTRAPPED', { value: true, writable: false, configurable: false });
        const clearScheduled = () => {
            if (timer !== null) {
                window.clearTimeout(timer);
                timer = null;
            }
        };
        /** Wiederholte Ereignisse auf einen Auftrag pro 30 s und einen Folgetimer begrenzen. */
        const refresh = () => {
            if (document.hidden || navigator.onLine === false)
                return;
            if (running) {
                pending = true;
                return;
            }
            const remaining = minimumIntervalMs - (performance.now() - lastAttempt);
            if (remaining > 0) {
                if (timer === null)
                    timer = window.setTimeout(() => { timer = null; refresh(); }, Math.ceil(remaining));
                return;
            }
            clearScheduled();
            running = true;
            pending = false;
            lastAttempt = performance.now();
            const operation = async () => {
                if (registration)
                    await registration.update();
                else
                    registration = await navigator.serviceWorker.register(workerUrl, { scope, updateViaCache: 'none' });
            };
            // Absichtlich kein Reload, kein Auth-Bypass und keine Fehleranzeige über
            // der Anmeldung: SW-Verfügbarkeit darf deren Bedienbarkeit nicht bestimmen.
            void operation().catch(() => { }).finally(() => {
                running = false;
                if (pending) {
                    pending = false;
                    refresh();
                }
            });
        };
        window.addEventListener('pageshow', refresh);
        window.addEventListener('online', refresh);
        window.addEventListener('pagehide', clearScheduled);
        document.addEventListener('visibilitychange', () => { if (document.hidden)
            clearScheduled();
        else
            refresh(); });
        refresh();
    }
    catch { /* Fehlender Browser-Support blockiert weder Login noch App. */ }
})();
