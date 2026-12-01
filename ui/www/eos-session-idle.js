/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/www/eos-session-idle.ts
 * Quell-Hash: sha256:32eae40fb83659f8f63833aeb56f53213e75900f26526bec2f73322b57a5efbf
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für www/eos-session-idle.js.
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
 * Aufgabe: Meldet echte Bedienung an die gemeinsame EOS-Sitzungsgrenze und
 * verdeckt abgelaufene Seiten vor der Rückkehr zur Anmeldung. Die verbindliche
 * Frist von 60 Minuten seit der letzten Bedienung sowie die Token-/Socket-Sperre setzt der Server durch.
 * Daten und Wirkung: Gleichursprüngliches Status-GET und CSRF-geschütztes POST;
 * keine Gerätebefehle, kein EMS-Stopp, keine Zugangsdaten im Browser-Speicher.
 * Hintergrundabfragen, Sichtbarkeit und Nachrichten anderer Tabs erneuern nichts.
 * Tabs teilen nur eine öffentliche Sitzungskennung und fragen dann den Server.
 * Bei Änderungen: letzte Eingabe, ruhende Tabs, Schlaffunktion, Offline-Rückkehr, BFCache,
 * Tokenrotation, mehrere unabhängige Anmeldungen und Eingaben in eigenen Frames.
 */
(function () {
    'use strict';
    const host = window;
    if (host.__nwSessionIdle || typeof window.fetch !== 'function' || /\/login\.html$/.test(window.location.pathname))
        return;
    host.__nwSessionIdle = true;
    const request = window.fetch.bind(window);
    const MAX_IDLE_MS = 60 * 60 * 1000;
    const SEND_INTERVAL_MS = 1000;
    const NETWORK_MS = 5000;
    const pagePath = window.NW_RUNTIME?.pathname() ?? window.location.pathname;
    const credentialRequired = !/^\/(?:index\.html|evcs\.html|storagefarm\.html|history\.html|smarthome\.html)?$/.test(pagePath);
    let sessionKey = '';
    let csrfToken = '';
    let deadline = 0;
    let kiosk = false;
    let kioskTimer;
    let lastGesture = -Infinity;
    let lastSent = -Infinity;
    let pendingGesture = false;
    let stopped = false;
    let busy = null;
    let expiryTimer;
    let activityTimer;
    let retryTimer;
    let channel = null;
    let observer = null;
    const now = () => performance.now();
    const clear = (timer) => { if (timer !== undefined)
        clearTimeout(timer); };
    /** Feste Größen-/Zeitgrenzen gelten einschließlich Antwortkörper. */
    async function readJson(response) {
        if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || ''))
            throw new Error('idle_response');
        const reader = response.body?.getReader();
        if (!reader)
            throw new Error('idle_body');
        const decoder = new TextDecoder();
        let length = 0, text = '';
        try {
            while (true) {
                const result = await reader.read();
                if (result.done)
                    break;
                length += result.value.byteLength;
                if (length > 16384)
                    throw new Error('idle_body_limit');
                text += decoder.decode(result.value, { stream: true });
            }
            text += decoder.decode();
            return JSON.parse(text);
        }
        finally {
            await reader.cancel().catch(() => undefined);
        }
    }
    function validate(value) {
        if (!value || typeof value !== 'object')
            throw new Error('idle_status');
        const data = value;
        if (data.kiosk === true) {
            if (credentialRequired)
                throw new Error('idle_credentials_required');
            if (data.authenticated !== true || !Number.isFinite(data.serverNow) || data.idleTimeoutMs !== 0
                || data.idleExpiresAt !== null || typeof data.sessionKey !== 'string' || !/^kiosk:[A-Za-z0-9_-]{16,128}$/.test(data.sessionKey)
                || typeof data.csrfToken !== 'string' || !/^[a-f0-9]{64}$/.test(data.csrfToken))
                throw new Error('idle_kiosk_status');
            return data;
        }
        const timeout = data.idleTimeoutMs;
        if (typeof data.authenticated !== 'boolean' || !Number.isFinite(data.serverNow) ||
            typeof timeout !== 'number' || !Number.isSafeInteger(timeout) || timeout <= 0 || timeout > MAX_IDLE_MS)
            throw new Error('idle_status');
        if (data.authenticated && (typeof data.idleExpiresAt !== 'number' || !Number.isFinite(data.idleExpiresAt) ||
            data.idleExpiresAt > Number(data.serverNow) + timeout || typeof data.sessionKey !== 'string' ||
            !/^[a-zA-Z0-9_-]{16,128}$/.test(data.sessionKey) || typeof data.csrfToken !== 'string' ||
            !/^[a-f0-9]{64}$/.test(data.csrfToken)))
            throw new Error('idle_status');
        return data;
    }
    /** Sperrt nur die Darstellung. Die Anlagenregelung bleibt vollständig unberührt. */
    function privacyLock() {
        document.documentElement.classList.add('nw-session-idle-locked');
        if (!document.getElementById('nwSessionIdleStyle')) {
            const style = document.createElement('style');
            style.id = 'nwSessionIdleStyle';
            style.textContent = '.nw-session-idle-locked body>*:not(#nwSessionIdleGate){visibility:hidden!important;pointer-events:none!important}.nw-session-idle-locked body{overflow:hidden!important}#nwSessionIdleGate{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#03131c;color:#e4fff5;font:600 18px/1.6 system-ui;padding:24px}';
            document.head.appendChild(style);
        }
        if (document.body && !document.getElementById('nwSessionIdleGate')) {
            const gate = document.createElement('div');
            gate.id = 'nwSessionIdleGate';
            gate.setAttribute('role', 'status');
            gate.textContent = 'Sitzung wird geprüft …';
            document.body.appendChild(gate);
        }
    }
    function unlock() {
        document.documentElement.classList.remove('nw-session-idle-locked');
        document.getElementById('nwSessionIdleGate')?.remove();
    }
    function login() {
        if (stopped)
            return;
        stopped = true;
        privacyLock();
        clear(expiryTimer);
        clear(activityTimer);
        clear(retryTimer);
        clear(kioskTimer);
        try {
            channel?.close();
        }
        catch { /* Privacy modes may close a transport first. */ }
        channel = null;
        observer?.disconnect();
        observer = null;
        // Only this EOS origin is a navigation target; no server-supplied redirect URL.
        const target = '/login.html?reason=idle' + (credentialRequired ? '&admin=1&returnTo=' + encodeURIComponent(window.location.pathname) : '');
        try {
            if (window.top && window.top !== window && window.top.location.origin === window.location.origin) {
                window.top.location.replace(target);
                return;
            }
        }
        catch { /* A cross-origin parent cannot be navigated by this page. */ }
        window.location.replace(target);
    }
    function scheduleExpiry() {
        clear(expiryTimer);
        expiryTimer = setTimeout(() => {
            privacyLock();
            void synchronize('expire');
        }, Math.max(0, deadline - now()));
    }
    function accept(status, started) {
        clear(kioskTimer);
        kiosk = status.kiosk === true;
        if (kiosk) {
            clear(expiryTimer);
            clear(activityTimer);
            clear(retryTimer);
            pendingGesture = false;
            deadline = 0;
            sessionKey = status.sessionKey || '';
            csrfToken = status.csrfToken;
            unlock();
            // Read-only verification detects disabling kiosk without inventing activity.
            kioskTimer = setTimeout(() => { void synchronize('status'); }, 30000);
            return;
        }
        if (!status.authenticated || status.idleExpiresAt === null || status.idleExpiresAt <= status.serverNow) {
            login();
            return;
        }
        sessionKey = status.sessionKey || '';
        csrfToken = status.csrfToken;
        // Count the whole request duration conservatively; wall-clock adjustments
        // cannot prolong a browser page beyond the server's authoritative deadline.
        deadline = started + status.idleExpiresAt - status.serverNow;
        if (deadline <= now()) {
            login();
            return;
        }
        unlock();
        scheduleExpiry();
    }
    /** GET/expire never renew; only a still-pending trusted gesture may call activity. */
    function synchronize(kind) {
        if (stopped)
            return Promise.resolve();
        if (busy)
            return busy;
        if (kiosk)
            kind = 'status';
        if (kind === 'activity' && (!pendingGesture || now() - lastGesture > NETWORK_MS))
            return Promise.resolve();
        if (kind === 'activity' && deadline && now() >= deadline) {
            privacyLock();
            kind = 'expire';
        }
        if (kind !== 'status' && !csrfToken)
            kind = 'status';
        const operation = kind;
        const started = now();
        if (operation === 'activity') {
            pendingGesture = false;
            lastSent = started;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), NETWORK_MS);
        busy = (async () => {
            try {
                const response = await request('/api/auth/' + (operation === 'status' ? 'idle' : operation) + (credentialRequired ? '?admin=1' : ''), {
                    method: operation === 'status' ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
                    redirect: 'error', signal: controller.signal,
                    headers: operation === 'status' ? { Accept: 'application/json' } : {
                        Accept: 'application/json', 'Content-Type': 'application/json', 'X-NW-CSRF': csrfToken,
                    },
                    ...(operation === 'status' ? {} : { body: '{}', keepalive: operation === 'activity' }),
                });
                if (response.status === 401) {
                    login();
                    return;
                }
                if (response.status === 403 && operation !== 'status') {
                    // A concurrent token refresh changes CSRF. Fetch the new proof but
                    // do not convert that status read into background user activity.
                    csrfToken = '';
                    if (operation === 'activity')
                        pendingGesture = true;
                    clear(retryTimer);
                    retryTimer = setTimeout(() => { void synchronize('status'); }, 0);
                    return;
                }
                if (!response.ok)
                    throw new Error('idle_response');
                const status = validate(await readJson(response));
                if (stopped)
                    return;
                accept(status, started);
                if (operation === 'activity' && !stopped)
                    channel?.postMessage({ type: 'activity', sessionKey });
            }
            catch {
                if (stopped)
                    return;
                if (!deadline || now() >= deadline) {
                    privacyLock();
                    login();
                    return;
                }
                // A short read-only retry cannot keep an unavailable session alive.
                clear(retryTimer);
                retryTimer = setTimeout(() => { void synchronize('status'); }, Math.min(5000, deadline - now()));
            }
            finally {
                clearTimeout(timer);
                busy = null;
                if (!stopped && pendingGesture && csrfToken && now() - lastGesture <= NETWORK_MS)
                    scheduleActivity();
            }
        })();
        return busy;
    }
    function scheduleActivity() {
        if (kiosk)
            return;
        clear(activityTimer);
        const delay = Math.max(0, lastSent + SEND_INTERVAL_MS - now());
        // A token refresh near the old deadline must not push a genuine final
        // input past expiry merely to satisfy the browser's traffic throttle.
        if (delay === 0 || deadline - now() <= delay + 250)
            void synchronize('activity');
        else
            activityTimer = setTimeout(() => { void synchronize('activity'); }, delay);
    }
    function interaction(event) {
        if (stopped || kiosk || !event.isTrusted || document.visibilityState === 'hidden')
            return;
        if (event.type === 'pointermove' && (!('buttons' in event) || typeof event.buttons !== 'number' || event.buttons <= 0))
            return;
        if (deadline && now() >= deadline) {
            privacyLock();
            void synchronize('expire');
            return;
        }
        lastGesture = now();
        pendingGesture = true;
        if (csrfToken)
            scheduleActivity();
        else
            void synchronize('status');
    }
    // No mousemove/scroll/heartbeat: programmatic scroll and status traffic must
    // not count. Dragging a control is recognized while a real pointer is held.
    const observedDocuments = new WeakSet();
    function observeDocument(target) {
        if (observedDocuments.has(target))
            return;
        observedDocuments.add(target);
        for (const type of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'pointermove', 'click', 'input']) {
            target.addEventListener(type, interaction, { capture: true, passive: true });
        }
    }
    // Same-origin configuration frames are part of using the Admin. Cross-origin
    // documents are deliberately inaccessible and cannot claim trusted input.
    const observedFrames = new WeakSet();
    function scanFrames() {
        if (stopped)
            return;
        observer?.disconnect();
        const documents = [document];
        let remainingFrames = 128;
        for (const current of documents) {
            observeDocument(current);
            if (current.documentElement)
                observer?.observe(current.documentElement, { childList: true, subtree: true });
            if (!remainingFrames)
                continue;
            const frames = current.querySelectorAll('iframe');
            for (let index = 0; index < frames.length && remainingFrames > 0; index++) {
                const frame = frames.item(index);
                remainingFrames--;
                if (!observedFrames.has(frame)) {
                    observedFrames.add(frame);
                    frame.addEventListener('load', scanFrames);
                }
                try {
                    if (frame.contentDocument)
                        documents.push(frame.contentDocument);
                }
                catch { /* Cross-origin frame. */ }
            }
        }
    }
    // An element from a nested document belongs to that window's JS realm.
    function isElement(node) { return node.nodeType === Node.ELEMENT_NODE; }
    function containsFrame(nodes) {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (node && isElement(node) && (node.tagName === 'IFRAME' || (node.firstElementChild && node.querySelector('iframe'))))
                return true;
        }
        return false;
    }
    observer = new MutationObserver(records => {
        if (records.some(record => containsFrame(record.addedNodes) || containsFrame(record.removedNodes)))
            scanFrames();
    });
    scanFrames();
    const recheck = () => {
        if (stopped || document.visibilityState === 'hidden')
            return;
        if (!kiosk && (!deadline || now() >= deadline))
            privacyLock();
        void synchronize('status');
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('pageshow', recheck);
    window.addEventListener('focus', recheck);
    window.addEventListener('online', recheck);
    window.addEventListener('pagehide', () => {
        clear(activityTimer);
        clear(kioskTimer);
        if (pendingGesture && csrfToken)
            void synchronize('activity');
    });
    if (typeof BroadcastChannel === 'function') {
        try {
            channel = new BroadcastChannel('nexowatt-eos-idle-v1');
            channel.onmessage = (event) => {
                const data = event.data;
                if (!stopped && data?.type === 'activity' && data.sessionKey === sessionKey && sessionKey)
                    void synchronize('status');
            };
        }
        catch {
            channel = null; /* The server deadline still coordinates sibling tabs. */
        }
    }
    void synchronize('status');
})();
