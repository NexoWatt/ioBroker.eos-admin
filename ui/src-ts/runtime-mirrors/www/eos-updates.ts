/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: www/eos-updates.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * www/eos-updates.js
 *
 * Zusammenhang:
 * Der Spiegel hilft uns, die JS-Datei später schrittweise zu typisieren, zu testen und
 * kontrolliert auf TypeScript umzustellen. Produktive Originalquellen liegen unter
 * src-ts/runtime-executables/ bzw. den im generierten JS genannten TS-Pfaden.
 * Dort ändern, Laufzeit erzeugen und danach die Spiegel synchronisieren.
 * Build-/Prüfskripte ohne TS-Original werden weiterhin unter scripts/ gepflegt.
 *
 * Wichtig für die Migration:
 * - Diese Datei enthält vorübergehend @ts-nocheck.
 * - Der nächste Schritt ist pro Modul echte Typisierung statt pauschalem No-Check.
 * - Fachliche Kommentare markieren die Abschnitte, die später einzeln migriert werden.
 *
 * Original-Hash: fbc66afc21de138503fd9b90638d5e637857a8a6895459748a603c42636fc5ff
 */

/**
 * Code-Teil: Runtime-Spiegel der kompletten Datei
 *
 * Zweck:
 * Dieser Abschnitt enthält den ursprünglichen JavaScript-Code als TypeScript-Parallelkopie.
 * Einzelne Funktionen werden später pro Modul weiter typisiert; Dateien ohne eigene
 * Funktionsdeklarationen bleiben trotzdem über diesen Dateikommentar dokumentiert.
 */

/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/www/eos-updates.ts
 * Quell-Hash: sha256:e1651de30d4ac5a997e9b1c564c605bc594869fc60d1564b5dc30bae45264ca3
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für www/eos-updates.js.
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
 * Aufgabe: Zeigt EOS-Versionen und separat für Administratoren manuell bestätigte APT-Updates.
 * Daten und Wirkung: Liest ausschließlich die begrenzte EOS-Update-API; ein Start benötigt eine aktuelle Sitzung, CSRF und den serverseitig geprüften Plan. Ein unbestätigter Start wird nie automatisch wiederholt.
 * Bei Änderungen: Verbindungsabbruch, abgelaufene Sitzung, verworfene Pläne und bestätigte Zielversion getrennt testen; niemals Browserwerte als Installationsfreigabe behandeln.
 */
(() => {
    'use strict';
    const selectionLabels = { all: 'Alle Systemupdates', node: 'Node.js', security: 'Linux-Sicherheitsupdates', npm: 'npm' };
/**
 * Code-Teil: validSelection
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const validSelection = (value) => typeof value === 'string' && Object.hasOwn(selectionLabels, value);
    const selectionHints = {
        all: 'Die Prüfung nutzt die lokale APT-Paketliste und umfasst auch reguläre Updates.',
        node: 'EOS prüft das Node.js-Paket der installierten Hauptversion. Enthaltenes npm wird dabei mitaktualisiert.',
        security: 'EOS prüft Pakete aus erkannten Linux-Sicherheitsquellen. Prüfe Node.js und npm zusätzlich separat.',
        npm: 'Bei gebündeltem npm prüft EOS das gemeinsame Node.js-Paket.',
    };
    const systemStates = {
        checking: 'EOS prüft die lokale Paketliste …', unknown: 'Der Stand der Systemupdates ist unbekannt.',
        current: 'Die lokale Paketliste enthält keine ausstehenden Updates.',
        available: 'Systemupdates verfügbar', stale: 'Die Paketliste muss aktualisiert werden.',
        refreshing: 'Der Host aktualisiert die Paketlisten …', installing: 'Der Host installiert Systemupdates …',
        failed: 'Die Systemwartung ist fehlgeschlagen. Bitte den Host prüfen lassen.',
        restart: 'Die Laufzeit wurde aktualisiert. Bitte einen Neustart im Wartungsfenster einplanen.',
        unsupported: 'Die Systempflege über EOS ist auf diesem Host nicht verfügbar.',
        unconfirmed: 'Der letzte Auftrag ist unbestätigt. Bitte vor einem neuen Start den Host prüfen lassen.',
    };
/**
 * Code-Teil: systemActive
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const systemActive = (state) => state === 'checking' || state === 'refreshing' || state === 'installing';
/**
 * Code-Teil: validState
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const validState = (state) => typeof state === 'string' && Object.hasOwn(systemStates, state);
/**
 * Code-Teil: decodeSummary
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function decodeSummary(data) {
/**
 * Code-Teil: count
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        const count = (n) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 100000;
        if (!record(data) || !validState(data.state) || (data.checkedAt !== null && !epoch(data.checkedAt))
            || !count(data.count) || !count(data.securityCount) || data.securityCount > data.count
            || typeof data.nodeAvailable !== 'boolean' || typeof data.npmAvailable !== 'boolean'
            || typeof data.rebootRequired !== 'boolean')
            return null;
        const checkedAt = epoch(data.checkedAt);
        if ((data.state === 'available' || data.state === 'current') && !checkedAt)
            return null;
        const available = data.state === 'available' && data.count > 0;
        if ((data.state === 'available' && !available) || (data.state === 'current' && data.count))
            return null;
        const parts = [systemStates[data.state]];
        if (available) {
            parts.push(data.count === 1 ? '1 Paket' : `${data.count} Pakete`);
            if (data.securityCount)
                parts.push(`${data.securityCount} aus Sicherheitsquellen`);
            if (data.nodeAvailable)
                parts.push('Node.js');
            if (data.npmAvailable)
                parts.push('npm');
        }
        if (data.rebootRequired && data.state !== 'restart')
            parts.push('Neustart erforderlich');
        if (checkedAt)
            parts.push(`Stand ${new Date(checkedAt).toLocaleString('de-DE')}`);
        return { state: data.state, text: parts.join(' · '), available, restart: data.rebootRequired || data.state === 'restart' };
    }
    const endpoint = '/api/eos-update/';
    const versionPattern = /^\d{1,6}\.\d{1,6}\.\d{1,6}(?:-[a-zA-Z0-9.-]{1,60})?$/;
    const states = new Set(['current', 'available', 'checking', 'preparing', 'offline', 'incompatible', 'prepared', 'installing', 'installed', 'failed', 'interrupted']);
/**
 * Code-Teil: record
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/**
 * Code-Teil: safeVersion
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const safeVersion = (value) => typeof value === 'string' && versionPattern.test(value);
/**
 * Code-Teil: epoch
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const epoch = (value) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value < 8640000000000000 ? value : null;
/**
 * Code-Teil: decode
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function decode(value) {
        if (!record(value) || !safeVersion(value.installedVersion) || typeof value.state !== 'string' || !states.has(value.state)
            || value.source !== 'npm-latest' || typeof value.canStart !== 'boolean')
            throw new Error('UPDATE_RESPONSE');
        const view = {
            installedVersion: value.installedVersion,
            availableVersion: safeVersion(value.availableVersion) ? value.availableVersion : null,
            registryVersion: safeVersion(value.registryVersion) ? value.registryVersion : null,
            checkedAt: epoch(value.checkedAt), state: value.state, canStart: value.canStart,
            reason: typeof value.reason === 'string' && /^[A-Z0-9_]{1,100}$/.test(value.reason) ? value.reason : null,
            planId: typeof value.planId === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(value.planId) ? value.planId : null,
            expiresAt: epoch(value.expiresAt),
            systemSummary: decodeSummary(value.systemSummary),
        };
        if (view.canStart && (view.state !== 'prepared' || !view.planId || !view.availableVersion || !view.expiresAt))
            throw new Error('UPDATE_RESPONSE');
        return view;
    }
/**
 * Code-Teil: authenticatedCsrf
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    async function authenticatedCsrf(action, signal) {
        const response = await fetch('/api/auth/status', { cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal });
        if (!response.ok)
            throw new Error('UPDATE_AUTH');
        const access = await response.json();
        if (signal.aborted || !record(access) || access.authenticated !== true || access.mustChangePassword === true
            || (action.startsWith('system/') && (access.role !== 'admin' || access.kiosk === true || access.mustChangePassword !== false))
            || typeof access.csrfToken !== 'string' || !/^[a-f0-9]{64}$/.test(access.csrfToken))
            throw new Error('UPDATE_AUTH');
        return access.csrfToken;
    }
/**
 * Code-Teil: requestData
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    async function requestData(action, signal, body, dispatched) {
        const options = { cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal };
        if (body) {
            options.method = 'POST';
            options.headers = { 'Content-Type': 'application/json', 'X-NW-CSRF': await authenticatedCsrf(action, signal) };
            options.body = JSON.stringify(body);
        }
        if (signal.aborted)
            throw new Error('UPDATE_CANCELLED');
        dispatched?.();
        const response = await fetch(endpoint + action, options);
        if (response.status === 401 || response.status === 403)
            throw new Error('UPDATE_AUTH');
        if (response.status === 409)
            throw new Error('UPDATE_CONFLICT');
        if (!response.ok)
            throw new Error('UPDATE_UNAVAILABLE');
        return response.json();
    }
    const aptSetup = 'Die Systemverwaltung kann am Host einmalig die signierte APT-Wartung ohne PackageKit einrichten. Den öffentlichen Schlüssel findest du unter „Wartungsgerät einrichten“. EOS wechselt den Wartungsweg nicht automatisch.';
    const systemReasons = {
        UNSUPPORTED: 'Die Systemprüfung benötigt einen unterstützten Linux-Host mit APT.',
        INDEX_STALE: 'Die Paketliste ist veraltet oder ihr Stand ist unklar. Bitte „Paketlisten aktualisieren“ wählen und danach erneut prüfen.',
        NO_INSTALLER: 'Auf diesem Host ist kein Wartungsweg für EOS freigegeben. ' + aptSetup,
        NO_PACKAGEKIT: 'PackageKit oder benötigte Python-Module fehlen. ' + aptSetup,
        PACKAGEKIT_SECURITY: 'Systemwartung gesperrt. Für diesen Wartungsweg muss eine geprüfte PackageKit-Version ab 1.4.1 installiert sein und laufen. Die lokale APT-Prüfung bleibt möglich. ' + aptSetup,
        NO_BACKEND: 'EOS erreicht den Linux-Systembus oder das APT-Backend von PackageKit nicht. ' + aptSetup,
        NOT_AUTHORIZED: 'Linux erlaubt dem EOS-Dienstkonto diesen Auftrag nicht. Die Systemverwaltung muss die Berechtigung am Host prüfen.',
        AUTHORIZATION_FAILED: 'Der Host konnte die Freigabe nicht bestätigen. Bitte den öffentlichen Schlüssel dieses Browsers am Host prüfen lassen und erneut prüfen.',
        SERVICE_UNAVAILABLE: 'Der Wartungsdienst ist auf dem Linux-Host nicht erreichbar. Die Systemverwaltung muss den Dienst am Host prüfen oder einmalig einrichten. Den öffentlichen Schlüssel für die Freigabe am Host findest du unter „Wartungsgerät einrichten“.',
        NODE_INCOMPATIBLE: 'Die angebotene Node.js-Version passt nicht zur freigegebenen EOS-Laufzeit. Bitte am Host prüfen.',
        NODE_RESTART: 'Node.js wurde auf dem Host ersetzt. EOS verwendet noch die bisherige Programmdatei. Bitte ioBroker im Wartungsfenster neu starten und danach erneut prüfen.',
        EXTERNAL_RUNTIME: 'Die Laufzeit lässt sich nicht sicher über APT aktualisieren. Bitte die Installationsquelle prüfen.',
        MANUAL_REVIEW: 'Die Paketänderungen müssen vor der Installation auf dem Host geprüft werden.',
        BUSY: 'Die Systemwartung ist momentan gesperrt. Bitte laufende Updates, Instanzen und Konfigurationsänderungen prüfen.',
        CHECK_FAILED: 'Die Systemprüfung ist fehlgeschlagen. Bitte die Paketverwaltung am Host prüfen.',
        INSTALL_FAILED: 'Der Host meldet einen Fehler. Bitte den Installationsstand am Host prüfen.',
        RECHECK: 'Der Prüfstand hat sich geändert. Bitte erneut prüfen.',
    };
    const npmSources = {
        bundled: 'npm ist in Node.js enthalten. Beide lassen sich nur gemeinsam über das Paket „nodejs“ aktualisieren.',
        separate: 'APT verwaltet npm als eigenes Paket.',
        external: 'npm wird außerhalb von APT verwaltet. Bitte separat prüfen.',
        unknown: 'Die Installationsquelle von npm konnte nicht ermittelt werden.',
    };
    const keyErrors = {
        KEY_HTTPS: 'Für die Freigabe ist ein Browser mit vertrauenswürdigem HTTPS und lokaler Schlüsselspeicherung erforderlich.',
        KEY_MISSING: 'In diesem Browser fehlt der Schlüssel. Öffne „Wartungsgerät einrichten“ und lasse den öffentlichen Schlüssel am Host freigeben.',
        KEY_STORAGE: 'Der gespeicherte Schlüssel ist nicht verfügbar. Bitte Browserprofil und Websitedaten prüfen.',
        UPDATE_AUTH: 'Bitte erneut als Administrator anmelden.',
    };
    const publicKeyPattern = /^04[a-f0-9]{128}$/;
/**
 * Code-Teil: hex
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const hex = (buffer) => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
/**
 * Code-Teil: secureCrypto
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function secureCrypto() {
        if (!window.isSecureContext || window.location.protocol !== 'https:' || !window.crypto?.subtle || !window.indexedDB) {
            throw new Error('KEY_HTTPS');
        }
        return window.crypto.subtle;
    }
/**
 * Code-Teil: validKey
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function validKey(key, usage) {
        return key instanceof CryptoKey && key.type === (usage === 'sign' ? 'private' : 'public')
            && key.extractable === (usage === 'verify') && key.usages.length === 1 && key.usages.includes(usage)
            && key.algorithm.name === 'ECDSA' && 'namedCurve' in key.algorithm && key.algorithm.namedCurve === 'P-256';
    }
    // Ein Schlüssel pro Browserprofil und Herkunft. add() verhindert auch bei parallelen Tabs das Ersetzen.
    async function storedKeys(signal, create) {
        signal.throwIfAborted();
        const db = await new Promise((resolve, reject) => {
            const request = window.indexedDB.open('nexowatt-eos-maintenance-v1', 1);
            let cancelled = false;
/**
 * Code-Teil: stop
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
            const stop = () => {
                cancelled = true;
                signal.removeEventListener('abort', stop);
                reject(new Error('KEY_STORAGE'));
            };
            signal.addEventListener('abort', stop, { once: true });
            request.onblocked = request.onerror = stop;
            request.onupgradeneeded = () => {
                if (cancelled)
                    request.transaction?.abort();
                else
                    request.result.createObjectStore('keys');
            };
            request.onsuccess = () => {
                signal.removeEventListener('abort', stop);
                if (cancelled)
                    request.result.close();
                else
                    resolve(request.result);
            };
        });
        try {
            const value = await new Promise((resolve, reject) => {
                signal.throwIfAborted();
                const tx = db.transaction('keys', create ? 'readwrite' : 'readonly');
                const store = tx.objectStore('keys');
                if (create)
                    store.add(create, 'approval');
                const request = store.get('approval');
/**
 * Code-Teil: stop
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
                const stop = () => {
                    try {
                        tx.abort();
                    }
                    catch {
                        reject(new Error('KEY_STORAGE'));
                    }
                };
                signal.addEventListener('abort', stop, { once: true });
                tx.onabort = () => { signal.removeEventListener('abort', stop); reject(new Error('KEY_STORAGE')); };
                tx.oncomplete = () => { signal.removeEventListener('abort', stop); resolve(request.result); };
            });
            signal.throwIfAborted();
            if (value === undefined && !create)
                return null;
            if (!record(value) || !validKey(value.privateKey, 'sign') || !validKey(value.publicKey, 'verify'))
                throw new Error('KEY_STORAGE');
            return { privateKey: value.privateKey, publicKey: value.publicKey };
        }
        finally {
            db.close();
        }
    }
/**
 * Code-Teil: signApproval
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    async function signApproval(nonce, action, rows, signal) {
        const crypto = secureCrypto();
        const keys = await storedKeys(signal);
        if (!keys)
            throw new Error('KEY_MISSING');
        const approved = new TextEncoder().encode(JSON.stringify(['nexowatt-eos-system-v1', nonce, action, rows]));
        const algorithm = { name: 'ECDSA', hash: 'SHA-256' };
        const signature = await crypto.sign(algorithm, keys.privateKey, approved);
        if (signature.byteLength !== 64 || !await crypto.verify(algorithm, keys.publicKey, signature, approved))
            throw new Error('KEY_STORAGE');
        signal.throwIfAborted();
        return { nonce, signature: hex(signature) };
    }
/**
 * Code-Teil: decodeSystem
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function decodeSystem(data, starting, selection) {
        if (!record(data) || typeof data.state !== 'string'
            || (data.selection === undefined ? selection !== 'all' : data.selection !== selection)
            || !(starting ? ['submitted', 'unconfirmed', 'blocked'] : ['ready', 'current', 'blocked']).includes(data.state)
            || !epoch(data.checkedAt) || (data.indexAt !== null && !epoch(data.indexAt))
            || !safeVersion(data.nodeVersion) || (data.npmVersion !== null && !safeVersion(data.npmVersion))
            || typeof data.npmSource !== 'string' || !Object.hasOwn(npmSources, data.npmSource)
            || typeof data.rebootRequired !== 'boolean' || !Array.isArray(data.packages) || data.packages.length > 1000
            || (data.reason !== null && (typeof data.reason !== 'string' || !Object.hasOwn(systemReasons, data.reason)))) {
            throw new Error('UPDATE_RESPONSE');
        }
        let nodeTarget = '', npmTarget = '', securityCount = 0;
        const rows = [];
        const lines = data.packages.map((pkg) => {
            const version = /^[a-zA-Z0-9.+:~-]{1,256}$/;
            if (!record(pkg) || typeof pkg.name !== 'string' || !/^[a-z0-9][a-z0-9.+-]{0,127}(?::[a-z0-9-]{1,32})?$/.test(pkg.name)
                || typeof pkg.arch !== 'string' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(pkg.arch)
                || (pkg.name.includes(':') && !pkg.name.endsWith(':' + pkg.arch))
                || typeof pkg.installed !== 'string' || !version.test(pkg.installed)
                || typeof pkg.version !== 'string' || !version.test(pkg.version) || typeof pkg.security !== 'boolean') {
                throw new Error('UPDATE_RESPONSE');
            }
            rows.push([pkg.name, pkg.arch, pkg.installed, pkg.version]);
            const name = pkg.name.split(':')[0];
            if (name === 'nodejs')
                nodeTarget = pkg.version;
            if (name === 'npm')
                npmTarget = pkg.version;
            if (pkg.security)
                securityCount++;
            const label = pkg.name.includes(':') ? pkg.name : `${pkg.name} (${pkg.arch})`;
            return `${label} · ${pkg.installed} → ${pkg.version} · ${pkg.security ? 'Sicherheitsquelle' : 'weiteres APT-Update'}`;
        });
        const checkedAt = epoch(data.checkedAt);
        const indexAt = epoch(data.indexAt);
        const expiresAt = epoch(data.expiresAt);
        const planId = typeof data.planId === 'string' && /^[a-f0-9]{48}$/.test(data.planId) ? data.planId : null;
        const targeted = selection === 'all' || (selection === 'node' && !!nodeTarget && !npmTarget)
            || (selection === 'npm' && (data.npmSource === 'bundled' ? !!nodeTarget && !npmTarget
                : data.npmSource === 'separate' && !!npmTarget && !nodeTarget))
            || (selection === 'security' && securityCount > 0 && !nodeTarget && !npmTarget);
        if ((data.state === 'ready' && (!targeted || !planId || !expiresAt || !indexAt || !lines.length || data.reason !== null))
            || (data.state === 'current' && (lines.length || data.reason !== null)))
            throw new Error('UPDATE_RESPONSE');
        return {
            state: data.state, selection, securityCount,
            node: nodeTarget ? `${data.nodeVersion} → ${nodeTarget}` : data.nodeVersion,
            npm: npmTarget ? `${data.npmVersion || 'Unbekannt'} → ${npmTarget}` : data.npmVersion || 'Unbekannt',
            source: npmSources[data.npmSource], bundled: data.npmSource === 'bundled' && !!nodeTarget,
            reboot: data.rebootRequired, checkedAt, indexAt, lines, reason: data.reason ? systemReasons[data.reason] : null,
            plan: data.state === 'ready' && planId && expiresAt ? { planId, expiresAt, selection, rows } : null,
        };
    }
    /** auth.ts blendet den Bereich rollenabhängig ein. Der Server prüft jede Aktion erneut. */
    function bindSystemUpdates(eosBusy, readingStatus, refresh, follow) {
/**
 * Code-Teil: element
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        const element = (id) => document.getElementById('eosUpdateSystem' + id);
        const panel = element(''), result = element('Result'), status = element('Status'), confirm = element('Confirm');
        const check = element('Check'), review = element('Review'), start = element('Start'), cancel = element('Cancel');
        const node = element('Node'), npm = element('Npm'), index = element('Index'), source = element('Source');
        const reboot = element('Reboot'), packages = element('Packages'), question = element('Question');
        const selection = element('Selection'), overview = element('Overview'), hint = element('Hint'), updateIndex = element('Refresh');
        const keys = element('Keys'), keyStatus = element('KeyStatus'), keyValue = element('KeyValue');
        const keyShow = element('KeyShow'), keyCreate = element('KeyCreate'), keyCopy = element('KeyCopy');
        if (!panel || !result || !status || !confirm || !node || !npm || !index || !source || !reboot || !packages || !question
            || !keys || !keyStatus || !keyValue || !(keyShow instanceof HTMLButtonElement)
            || !(keyCreate instanceof HTMLButtonElement) || !(keyCopy instanceof HTMLButtonElement)
            || !overview || !hint || !(selection instanceof HTMLSelectElement) || !(updateIndex instanceof HTMLButtonElement)
            || !(check instanceof HTMLButtonElement) || !(review instanceof HTMLButtonElement)
            || !(start instanceof HTMLButtonElement) || !(cancel instanceof HTMLButtonElement))
            return;
        const elements = { panel, result, status, confirm, check, review, start, node, npm, index, source, reboot, packages, question,
            selection, overview, hint, updateIndex, keys, keyStatus, keyValue, keyShow, keyCreate, keyCopy };
        let plan = null;
        let running = null;
        let timeout = null;
        let hostBusy = false;
        let following = null;
        let publicKey = '';
        keyCreate.hidden = keyCopy.hidden = keyValue.hidden = true;
        updateIndex.hidden = false;
/**
 * Code-Teil: message
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function message(text, error = false) {
            elements.status.textContent = text;
            elements.status.dataset.error = String(error);
        }
/**
 * Code-Teil: render
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function render() {
            const choice = elements.selection.value;
            elements.hint.textContent = validSelection(choice) ? selectionHints[choice] : 'Bitte eine gültige Auswahl treffen.';
            if (plan && (plan.expiresAt <= Date.now() || plan.selection !== choice)) {
                plan = null;
                message('Die Bestätigung ist abgelaufen oder die Auswahl hat sich geändert. Bitte erneut prüfen.', true);
            }
            const busy = !!running || hostBusy || eosBusy() || !!elements.panel.hidden;
            if (!plan || busy)
                elements.confirm.hidden = true;
            const locked = busy || readingStatus();
            elements.keyShow.disabled = elements.keyCreate.disabled = elements.keyCopy.disabled = locked;
            elements.selection.disabled = !!running || hostBusy;
            elements.check.disabled = locked || !validSelection(choice);
            elements.updateIndex.disabled = locked;
            elements.review.hidden = (elements.result.hidden && elements.status.dataset.error !== 'true') || !elements.confirm.hidden;
            elements.review.disabled = locked || !plan;
            elements.start.disabled = locked || !plan || !!elements.confirm.hidden;
        }
/**
 * Code-Teil: show
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function show(view) {
            plan = view.plan;
            elements.result.hidden = false;
            elements.node.textContent = view.node;
            elements.npm.textContent = view.npm;
            elements.index.textContent = view.indexAt ? new Date(view.indexAt).toLocaleString('de-DE') : 'Unbekannt';
            elements.source.textContent = (view.checkedAt ? `Geprüft am ${new Date(view.checkedAt).toLocaleString('de-DE')}. ` : '') + (view.source || '');
            elements.reboot.hidden = !view.reboot;
            elements.packages.textContent = view.lines.join('\n');
            elements.packages.hidden = !view.lines.length;
            const count = view.lines.length === 1 ? '1 Paket' : `${view.lines.length} Pakete`;
            const label = view.bundled && (view.selection === 'node' || view.selection === 'npm')
                ? 'Node.js mit enthaltenem npm' : selectionLabels[view.selection];
            elements.overview.textContent = `${label} · ${count} · ${view.securityCount} aus Sicherheitsquellen`;
            elements.overview.hidden = !view.lines.length;
            elements.question.textContent = `„${label}“ installieren? Die Liste umfasst ${count} einschließlich der erforderlichen Abhängigkeiten.`;
            if (view.state === 'submitted')
                message('Auftrag an den Host übergeben. Nach Abschluss erneut prüfen, ob alle Pakete installiert sind.');
            else if (view.state === 'unconfirmed')
                message('Der Host hat den Abschluss nicht bestätigt. Bitte vor einem weiteren Auftrag den Installationsstand am Host prüfen.', true);
            else if (view.state === 'blocked')
                message(view.reason || 'Installation gesperrt. Bitte den Host prüfen.', true);
            else if (view.state === 'current')
                message(view.selection === 'security'
                    ? 'Die lokale Paketliste enthält keine Treffer aus erkannten Linux-Sicherheitsquellen. Andere Quellen können ebenfalls Sicherheitskorrekturen enthalten.'
                    : `Die lokale Paketliste enthält keine Updates für „${label}“.`);
            else
                message('Prüfe alle angezeigten Pakete und Abhängigkeiten, bevor du die Installation bestätigst.');
        }
/**
 * Code-Teil: resetKeyView
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function resetKeyView() {
            publicKey = '';
            elements.keyValue.textContent = elements.keyStatus.textContent = '';
            elements.keyValue.hidden = elements.keyCreate.hidden = elements.keyCopy.hidden = true;
        }
/**
 * Code-Teil: displayKey
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function displayKey(create) {
            render();
            if (elements.keyShow.disabled || (create && elements.keyCreate.hidden))
                return;
            resetKeyView();
            const controller = new AbortController();
            running = controller;
            timeout = setTimeout(() => controller.abort(), 20000);
            refresh();
            try {
                await authenticatedCsrf('system/challenge', controller.signal);
                const crypto = secureCrypto();
                let pair = await storedKeys(controller.signal);
                if (!pair && create) {
                    const generated = await crypto.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
                    if (elements.panel.hidden || eosBusy() || running !== controller)
                        return;
                    pair = await storedKeys(controller.signal, generated);
                }
                if (!pair) {
                    elements.keyStatus.textContent = 'Für diese Anlage ist in diesem Browserprofil noch kein Schlüssel gespeichert.';
                    elements.keyCreate.hidden = false;
                    return;
                }
                const value = hex(await crypto.exportKey('raw', pair.publicKey));
                if (!publicKeyPattern.test(value))
                    throw new Error('KEY_STORAGE');
                if (running !== controller || elements.panel.hidden || controller.signal.aborted)
                    return;
                publicKey = value;
                elements.keyValue.textContent = value;
                elements.keyCopy.hidden = elements.keyValue.hidden = false;
                elements.keyStatus.textContent = 'Vergleiche den öffentlichen Schlüssel vor der Freigabe mit dem Eintrag am Host.';
            }
            catch (error) {
                if (running !== controller)
                    return;
                elements.keyStatus.textContent = error instanceof Error && Object.hasOwn(keyErrors, error.message)
                    ? keyErrors[error.message] || '' : 'Der Schlüssel ist nicht verfügbar. Bitte Browserprofil und Websitedaten prüfen.';
            }
            finally {
                if (running === controller) {
                    if (timeout !== null)
                        clearTimeout(timeout);
                    timeout = null;
                    running = null;
                    refresh();
                }
            }
        }
/**
 * Code-Teil: copyKey
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function copyKey() {
            if (elements.panel.hidden || elements.keyCopy.hidden || elements.keyCopy.disabled || !publicKeyPattern.test(publicKey))
                return;
            const value = publicKey;
            try {
                await window.navigator.clipboard.writeText(value);
                if (publicKey === value)
                    elements.keyStatus.textContent = 'Öffentlicher Schlüssel kopiert. Bitte vor der Freigabe am Host vergleichen.';
            }
            catch {
                if (publicKey === value)
                    elements.keyStatus.textContent = 'Bitte den öffentlichen Schlüssel markieren und von Hand kopieren.';
            }
        }
/**
 * Code-Teil: run
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function run(action) {
            render();
            const choice = elements.selection.value;
            const starting = action === 'start';
            const refreshing = action === 'refresh';
            if (running || hostBusy || eosBusy() || readingStatus() || elements.panel.hidden || !validSelection(choice)
                || (starting && (!plan || plan.selection !== choice || elements.confirm.hidden)))
                return;
            const approved = starting ? plan : null;
            const body = approved ? { planId: approved.planId, confirm: true }
                : refreshing ? { confirm: true } : choice === 'all' ? {} : { selection: choice };
            plan = null;
            const controller = new AbortController();
            running = controller;
            timeout = setTimeout(() => controller.abort(), 20000);
            let dispatched = false;
/**
 * Code-Teil: ensureCurrent
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
            const ensureCurrent = () => {
                if (running !== controller || controller.signal.aborted || elements.panel.hidden || hostBusy || eosBusy()
                    || choice !== elements.selection.value || (approved && approved.expiresAt <= Date.now()))
                    throw new Error('UPDATE_CONFLICT');
            };
            elements.result.hidden = true;
            message(starting ? 'Installationsauftrag wird übermittelt …'
                : refreshing ? 'Aktualisierung der Paketlisten wird angefordert …' : 'Die lokale APT-Paketliste wird geprüft …');
            refresh();
            try {
                if (starting || refreshing) {
                    const purpose = approved ? 'install' : 'refresh';
                    const intent = approved ? { action: purpose, planId: approved.planId } : { action: purpose };
                    const challenge = await requestData('system/challenge', controller.signal, intent, ensureCurrent);
                    ensureCurrent();
                    if (!record(challenge))
                        throw new Error('UPDATE_RESPONSE');
                    if (challenge.mode === 'blocked' && typeof challenge.reason === 'string' && Object.hasOwn(systemReasons, challenge.reason)) {
                        message(systemReasons[challenge.reason] || 'Freigabe gesperrt.', true);
                        return;
                    }
                    if (challenge.mode === 'signed' && Object.keys(challenge).length === 2
                        && typeof challenge.nonce === 'string' && /^[a-f0-9]{64}$/.test(challenge.nonce)) {
                        body.proof = await signApproval(challenge.nonce, purpose, approved?.rows || [], controller.signal);
                        ensureCurrent();
                    }
                    else if (challenge.mode !== 'direct' || Object.keys(challenge).length !== 1)
                        throw new Error('UPDATE_RESPONSE');
                }
                const data = await requestData('system/' + action, controller.signal, body, () => {
                    ensureCurrent();
                    dispatched = true;
                });
                if (running !== controller || elements.panel.hidden || choice !== elements.selection.value)
                    return;
                if (refreshing) {
                    if (record(data) && data.state === 'refreshing' && data.reason === null) {
                        message('Die Paketlisten werden aktualisiert. Anschließend die gewünschten Updates erneut prüfen.');
                        following = action;
                    }
                    else if (record(data) && data.state === 'blocked' && typeof data.reason === 'string' && Object.hasOwn(systemReasons, data.reason)) {
                        message(systemReasons[data.reason] || 'Die Paketlisten konnten nicht aktualisiert werden.', true);
                    }
                    else
                        throw new Error('UPDATE_RESPONSE');
                }
                else {
                    const received = decodeSystem(data, starting, choice);
                    show(received);
                    if (received.state === 'submitted')
                        following = 'start';
                }
            }
            catch (error) {
                if (running !== controller)
                    return;
                if (error instanceof Error && error.message === 'UPDATE_CONFLICT')
                    message('Der Auftrag ist momentan gesperrt oder abgelaufen. Bitte kurz warten und erneut prüfen.', true);
                else if ((starting || refreshing) && dispatched)
                    message('Keine sichere Rückmeldung. Bitte den Stand am Host prüfen. EOS wiederholt den Auftrag nicht.', true);
                else if (error instanceof Error && Object.hasOwn(keyErrors, error.message))
                    message(keyErrors[error.message] || 'Freigabe nicht möglich.', true);
                else if (starting || refreshing)
                    message('Die Freigabe ist nicht verfügbar. Es wurde kein Auftrag übermittelt. Bitte erneut prüfen.', true);
                else
                    message('Die Systemprüfung ist nicht verfügbar. Bitte später erneut prüfen.', true);
            }
            finally {
                if (running === controller) {
                    if (timeout !== null)
                        clearTimeout(timeout);
                    timeout = null;
                    running = null;
                    if (following) {
                        hostBusy = true;
                        follow();
                    }
                    refresh();
                }
            }
        }
        check.addEventListener('click', () => { void run('check'); });
        keyShow.addEventListener('click', () => { void displayKey(false); });
        keyCreate.addEventListener('click', () => { void displayKey(true); });
        keyCopy.addEventListener('click', () => { void copyKey(); });
        updateIndex.addEventListener('click', () => { void run('refresh'); });
        review.addEventListener('click', () => {
            render();
            if (plan && !review.disabled) {
                confirm.hidden = false;
                render();
            }
        });
        cancel.addEventListener('click', () => { confirm.hidden = true; render(); });
        start.addEventListener('click', () => { void run('start'); });
/**
 * Code-Teil: clear
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        const clear = () => {
            running?.abort();
            running = null;
            if (timeout !== null)
                clearTimeout(timeout);
            timeout = null;
            plan = null;
            resetKeyView();
            keys.removeAttribute('open');
            following = null;
            result.hidden = true;
            packages.textContent = '';
            question.textContent = '';
            overview.textContent = '';
            message('');
            render();
        };
        selection.addEventListener('change', () => {
            if (!running && !hostBusy) {
                clear();
                message('Bitte die gewählte Kategorie prüfen.');
            }
        });
        // Rollenentzug durch den gemeinsamen Anmeldedienst verwirft auch die offene Bestätigung.
        if (typeof MutationObserver !== 'undefined') {
            const observer = new MutationObserver(() => { if (panel.hidden)
                clear(); refresh(); });
/**
 * Code-Teil: observe
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
            const observe = () => observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
            observe();
            window.addEventListener('pagehide', () => observer.disconnect());
            window.addEventListener('pageshow', observe);
            window.addEventListener('nw-auth-logout', () => observer.disconnect());
        }
        window.addEventListener('pagehide', clear);
        window.addEventListener('nw-auth-logout', clear);
/**
 * Code-Teil: setSummary
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function setSummary(summary) {
            hostBusy = systemActive(summary?.state);
            if (summary?.state === 'installing' || summary?.state === 'refreshing') {
                plan = null;
                elements.result.hidden = true;
                following = summary.state === 'refreshing' ? 'refresh' : 'start';
                message(following === 'refresh' ? 'Die Paketlisten werden aktualisiert. Anschließend die gewünschten Updates erneut prüfen.'
                    : systemStates[summary.state]);
            }
            else if (!hostBusy && following) {
                if (!summary || summary.state === 'unknown')
                    message('Der letzte Auftrag ist noch unbestätigt. Bitte den Stand am Host prüfen lassen.', true);
                else if (['failed', 'unconfirmed', 'restart', 'unsupported'].includes(summary.state))
                    message(systemStates[summary.state], true);
                else if (summary.state === 'stale' && following === 'refresh') {
                    message('Der Host bestätigt noch keine aktuellen Paketlisten. Bitte Paketquellen und Systemzeit auf dem Host prüfen lassen.', true);
                }
                else if (following === 'refresh' && (summary?.state === 'current' || summary?.state === 'available')) {
                    message('Die Paketlisten sind aktualisiert. Wähle die gewünschte Kategorie und dann „Systemupdates prüfen“.');
                }
                else
                    message('Bitte die gewünschten Updates erneut prüfen.');
                following = null;
            }
        }
        return { render, setSummary, busy: () => !!running || hostBusy, pending: () => !!running };
    }
/**
 * Code-Teil: start
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function start() {
        const panel = document.getElementById('eosUpdatesPanel');
        const status = document.getElementById('eosUpdateStatus');
        const notice = document.getElementById('eosUpdateNotice');
        const systemNotice = document.getElementById('eosUpdateSystemNotice');
        const installed = document.getElementById('eosUpdateInstalled');
        const available = document.getElementById('eosUpdateAvailable');
        const checked = document.getElementById('eosUpdateChecked');
        const check = document.getElementById('eosUpdateCheck');
        const prepare = document.getElementById('eosUpdatePrepare');
        const confirm = document.getElementById('eosUpdateConfirm');
        const confirmVersion = document.getElementById('eosUpdateConfirmVersion');
        const confirmStart = document.getElementById('eosUpdateStart');
        const cancel = document.getElementById('eosUpdateCancel');
        const gear = document.querySelector('a.topbar-gear');
        const originalGearHref = gear?.getAttribute('href') || 'settings.html';
        let badge = null;
        let view = null;
        let busy = false;
        let loading = false;
        let pendingStart = false;
        let targetVersion = null;
        let unconfirmedVersion = null;
        let confirmedAt = null;
        let missedReplies = 0;
        let followedResult = false;
        let authRequired = false;
        let stopped = false;
        let hostSummary = null;
        let followUntil = 0;
        const system = bindSystemUpdates(() => stopped || authRequired || pendingStart || busy || !!view && ['preparing', 'installing'].includes(view.state), () => loading, render, () => {
            followUntil = Date.now() + 120000;
            schedule();
        });
        let generation = 0;
        let activeRequest = null;
        let requestTimeout = null;
        let poll = null;
        const pendingMessage = 'Die Rückmeldung zum Updateauftrag steht noch aus. Bitte nicht erneut starten; der Status wird geprüft.';
        const labels = {
            current: 'EOS ist auf dem Stand der veröffentlichten stabilen Version.',
            available: 'Eine neue EOS-Version ist verfügbar.', checking: 'Verfügbare Version wird geprüft …',
            preparing: 'Update wird heruntergeladen und geprüft …',
            offline: 'Die Updatequelle ist momentan nicht erreichbar. EOS läuft weiter.',
            incompatible: 'Diese Version benötigt eine gesonderte Prüfung durch den Installateur.',
            prepared: 'Update geprüft und vorbereitet. Zum Installieren bitte den Start bestätigen.',
            installing: 'Update läuft. Die Verbindung kann während des EOS-Neustarts unterbrochen werden.',
            installed: 'Die Installation der neuen EOS-Version wurde bestätigt.',
            failed: 'Das Update konnte nicht erfolgreich abgeschlossen werden. Bitte die Diagnose prüfen.',
            interrupted: 'Der Updateabschluss ist nicht bestätigt. Es wird kein Auftrag automatisch wiederholt.',
        };
        const reasons = {
            EOS_UPDATE_PLAN_EXPIRED: 'Die Vorbereitung ist abgelaufen. Bitte erneut vorbereiten.',
            EOS_UPDATE_CONFIGURATION_CHANGED: 'Die Einstellungen wurden seit der Vorbereitung geändert. Bitte erneut vorbereiten.',
            EOS_UPDATE_PREVIOUS_SNAPSHOT: 'Die Sicherung der Vorversion erfasst nur einen Teil der Einstellungen. Bitte Prozessfreigaben, Ladeziele und lokale Bedienwerte auf der Anlage kontrollieren.',
            EOS_UPDATE_VERSION_CHANGED: 'Die angebotene Version hat sich geändert. Bitte erneut prüfen.',
            EOS_UPDATE_BUSY: 'Ein Updateauftrag wird bereits bearbeitet.',
            EOS_UPDATE_PLATFORM_UNSUPPORTED: 'Die automatische Installation ist auf diesem System nicht freigegeben.',
            EOS_UPDATE_NODE_UNSUPPORTED: 'Für diese EOS-Version ist eine andere Node.js-Version erforderlich. Bitte als Administrator die Node.js-Updates prüfen.',
            EOS_UPDATE_INCOMPATIBLE: 'Die neue EOS-Hauptversion muss vor der Installation vom Installateur geprüft werden.',
            EOS_UPDATE_CONTROLLER_UNSUPPORTED: 'Die ioBroker-Version muss zuerst vom Installateur geprüft werden.',
            EOS_UPDATE_MULTI_INSTANCE: 'Mehrere EOS-Instanzen benötigen eine koordinierte Aktualisierung durch den Installateur.',
        };
/**
 * Code-Teil: show
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function show(message, error = false) {
            if (status) {
                status.textContent = message;
                status.dataset.error = String(error);
            }
            if (notice) {
                notice.hidden = authRequired || !(targetVersion || followedResult);
                if (!notice.hidden && notice.textContent !== message)
                    notice.textContent = message;
            }
            document.documentElement.classList.toggle('nw-update-waiting', !!targetVersion && !authRequired);
        }
/**
 * Code-Teil: accept
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function accept(received, fromStatus = false) {
            authRequired = false;
            missedReplies = 0;
            if (fromStatus) {
                if (!systemActive(received.systemSummary?.state))
                    followUntil = 0;
                else if (!followUntil)
                    followUntil = Date.now() + 120000;
                hostSummary = received.systemSummary;
                system?.setSummary(hostSummary);
            }
            if (received.state === 'installing') {
                targetVersion = targetVersion || received.availableVersion;
                unconfirmedVersion = null;
                confirmedAt = Date.now();
                followedResult = false;
            }
            else {
                // A successful connection alone cannot confirm the requested version.
                const expected = targetVersion || unconfirmedVersion;
                if (expected && received.state === 'installed' && received.installedVersion !== expected) {
                    unconfirmedVersion = expected;
                    received = { ...received, state: 'interrupted' };
                }
                else
                    unconfirmedVersion = null;
                followedResult = (followedResult || !!targetVersion) && ['installed', 'failed', 'interrupted'].includes(received.state);
                targetVersion = null;
                confirmedAt = null;
                pendingStart = false;
            }
            view = received;
        }
/**
 * Code-Teil: planReady
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function planReady() {
            return !!view && view.state === 'prepared' && view.canStart && !!view.planId && !!view.expiresAt && view.expiresAt > Date.now();
        }
/**
 * Code-Teil: render
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function render() {
            const running = !!view && ['checking', 'preparing', 'installing'].includes(view.state) || pendingStart;
            system?.render();
            const blocked = busy || loading || running || !!system?.busy();
            if (check instanceof HTMLButtonElement)
                check.disabled = blocked;
            if (prepare instanceof HTMLButtonElement) {
                prepare.hidden = !view || !['available', 'prepared'].includes(view.state);
                prepare.disabled = blocked || authRequired || (view?.state === 'prepared' && !planReady());
                prepare.textContent = view?.state === 'prepared' ? 'Update starten …' : 'Update vorbereiten';
            }
            if (confirmStart instanceof HTMLButtonElement)
                confirmStart.disabled = blocked || authRequired || !planReady();
            if (!view)
                return;
            if (installed)
                installed.textContent = view.installedVersion;
            if (available)
                available.textContent = view.availableVersion || '—';
            if (checked)
                checked.textContent = view.checkedAt ? new Date(view.checkedAt).toLocaleString('de-DE') : 'Noch nicht geprüft';
            const explanation = view.reason ? reasons[view.reason] || 'Bitte die Update-Diagnose durch den Installateur prüfen lassen.' : '';
            const channel = view.registryVersion ? ` (${view.registryVersion})` : '';
            const description = view.state === 'current' && view.reason === 'EOS_UPDATE_AHEAD_OF_STABLE'
                ? `Die installierte EOS-Version ist neuer als die stabile Version auf npm${channel}. Es wird kein Downgrade angeboten.`
                : view.state === 'incompatible' && explanation ? (view.registryVersion ? `EOS ${view.registryVersion} · ` : '') + explanation
                    : (labels[view.state] || 'Updatestatus wird geladen.') + (explanation ? ` ${explanation}` : '');
            if (missedReplies && targetVersion && !authRequired) {
                const last = confirmedAt ? `Installation von EOS ${targetVersion} zuletzt um ${new Date(confirmedAt).toLocaleTimeString('de-DE')} bestätigt.`
                    : `Die Rückmeldung zum Updateauftrag für EOS ${targetVersion} steht noch aus.`;
                show(`${last} EOS ist momentan nicht erreichbar. Diesen Tab geöffnet lassen. Die Verbindung wird automatisch geprüft.`);
            }
            else
                show(pendingStart && view.state !== 'installing' ? pendingMessage : description, ['failed', 'interrupted'].includes(view.state));
            const eosAvailable = ['available', 'prepared', 'incompatible'].includes(view.state) && !!view.availableVersion;
            if (systemNotice) {
                const adminHidden = document.getElementById('eosUpdateSystem')?.hidden;
                const advice = hostSummary?.available && adminHidden ? '. Bitte einen Wartungstermin mit der Systemverwaltung vereinbaren.' : '';
                const text = !authRequired && hostSummary ? `Systempflege · ${hostSummary.text}${advice}` : '';
                if (systemNotice.textContent !== text)
                    systemNotice.textContent = text;
                systemNotice.hidden = !text;
            }
            const alerts = [eosAvailable ? `EOS ${view.availableVersion} verfügbar` : '',
                hostSummary?.available ? 'Systemupdates verfügbar' : '',
                hostSummary?.state === 'stale' ? 'Paketlisten aktualisieren' : '',
                hostSummary?.restart ? 'Neustart erforderlich' : ''].filter(Boolean);
            if (gear && alerts.length && !authRequired) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'nw-update-badge';
                    badge.textContent = '•';
                    badge.setAttribute('aria-hidden', 'true');
                    gear.appendChild(badge);
                }
                gear.href = 'settings.html#updates';
                gear.title = 'Einstellungen · ' + alerts.join(' · ');
                gear.setAttribute('aria-label', gear.title);
            }
            else if (gear) {
                badge?.remove();
                badge = null;
                gear.setAttribute('href', originalGearHref);
                gear.title = 'Einstellungen';
                gear.setAttribute('aria-label', 'Einstellungen');
            }
            if (confirmVersion)
                confirmVersion.textContent = view.availableVersion || '—';
        }
/**
 * Code-Teil: schedule
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function schedule() {
            if (poll !== null)
                clearTimeout(poll);
            poll = null;
            if (stopped || document.hidden)
                return;
            const active = !authRequired && (pendingStart || (view && ['preparing', 'installing', 'checking'].includes(view.state)));
            const retryDelay = Math.min(15000, 3000 * 2 ** Math.min(missedReplies, 3));
            const next = panel && !authRequired && Date.now() < followUntil ? 5000 : panel ? 60000 : 15 * 60000;
            poll = setTimeout(() => { poll = null; void load(); }, active ? retryDelay : next);
        }
/**
 * Code-Teil: errorMessage
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        function errorMessage(error) {
            if (error instanceof Error && error.message === 'UPDATE_AUTH') {
                authRequired = true;
                if (view)
                    view = { ...view, canStart: false };
                if (confirm instanceof HTMLDialogElement && confirm.open)
                    confirm.close();
                render();
                show(pendingStart ? 'Bitte erneut bei EOS anmelden. Der Status des bereits gesendeten Updateauftrags ist noch unbestätigt.'
                    : 'Bitte erneut bei EOS anmelden. Es wurde kein neuer Updateauftrag erteilt.', true);
            }
            else if (error instanceof Error && error.message === 'UPDATE_CONFLICT') {
                if (view)
                    view = { ...view, canStart: false, planId: null };
                render();
                show('Der Updateplan ist nicht mehr gültig oder ein Update läuft bereits. Status neu prüfen.', true);
            }
            else {
                if (targetVersion) {
                    missedReplies = Math.min(missedReplies + 1, 3);
                    render();
                }
                else
                    show(pendingStart ? pendingMessage : 'Updatestatus momentan nicht erreichbar. Bitte später erneut prüfen.', true);
            }
        }
/**
 * Code-Teil: call
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function call(action, body, dispatched) {
            const controller = new AbortController();
            activeRequest = controller;
            const timeout = setTimeout(() => { controller.abort(); }, body ? 20000 : 7000);
            requestTimeout = timeout;
            try {
                return decode(await requestData(action, controller.signal, body, dispatched));
            }
            finally {
                clearTimeout(timeout);
                if (requestTimeout === timeout)
                    requestTimeout = null;
                if (activeRequest === controller)
                    activeRequest = null;
            }
        }
/**
 * Code-Teil: load
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function load() {
            if (busy || loading || stopped || document.hidden || system?.pending()) {
                schedule();
                return;
            }
            const current = generation;
            let error;
            loading = true;
            render();
            try {
                const received = await call('status');
                if (stopped || current !== generation)
                    return;
                accept(received, true);
                if (received.state !== 'prepared' && confirm instanceof HTMLDialogElement && confirm.open)
                    confirm.close();
            }
            catch (caught) {
                error = caught;
                if (!stopped && current === generation && system?.busy()) {
                    hostSummary = null;
                    system.setSummary(null);
                }
            }
            finally {
                if (!stopped && current === generation) {
                    loading = false;
                    render();
                    if (error !== undefined)
                        errorMessage(error);
                    schedule();
                }
            }
        }
/**
 * Code-Teil: action
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
        async function action(kind) {
            if (busy || loading || stopped || pendingStart || system?.busy())
                return;
            const target = view?.availableVersion;
            const plan = view?.planId;
            if (kind === 'prepare' && (!target || authRequired) || kind === 'start' && (!planReady() || authRequired))
                return;
            const current = generation;
            let error;
            let openConfirmation = false;
            busy = true;
            render();
            if (kind === 'start') {
                if (confirm instanceof HTMLDialogElement && confirm.open)
                    confirm.close();
                show('Updateauftrag wird übermittelt …');
            }
            try {
                const received = await call(kind, kind === 'prepare' ? { version: target } : kind === 'start' ? { planId: plan, confirm: true } : {}, kind === 'start' ? () => { pendingStart = true; targetVersion = target || null; render(); } : undefined);
                if (stopped || current !== generation)
                    return;
                accept(received);
                openConfirmation = kind === 'prepare' && planReady();
            }
            catch (caught) {
                error = caught;
                // An explicit server refusal is conclusive; a lost response is not.
                if (!stopped && current === generation && kind === 'start' && caught instanceof Error
                    && ['UPDATE_AUTH', 'UPDATE_CONFLICT'].includes(caught.message)) {
                    pendingStart = false;
                    targetVersion = null;
                }
            }
            finally {
                if (!stopped && current === generation) {
                    busy = false;
                    render();
                    if (error !== undefined)
                        errorMessage(error);
                    else if (openConfirmation && confirm instanceof HTMLDialogElement && !confirm.open)
                        confirm.showModal();
                    schedule();
                }
            }
        }
        check?.addEventListener('click', () => { void action('check'); });
        prepare?.addEventListener('click', () => {
            if (busy || loading || pendingStart || authRequired || stopped)
                return;
            if (view?.state === 'prepared') {
                if (planReady() && confirm instanceof HTMLDialogElement && !confirm.open)
                    confirm.showModal();
            }
            else
                void action('prepare');
        });
        confirmStart?.addEventListener('click', () => { void action('start'); });
        cancel?.addEventListener('click', () => { if (confirm instanceof HTMLDialogElement && confirm.open)
            confirm.close(); });
        window.addEventListener('pagehide', () => {
            stopped = true;
            generation++;
            activeRequest?.abort();
            activeRequest = null;
            busy = false;
            loading = false;
            if (requestTimeout !== null)
                clearTimeout(requestTimeout);
            requestTimeout = null;
            if (poll !== null)
                clearTimeout(poll);
            poll = null;
        });
        window.addEventListener('pageshow', () => { if (stopped) {
            stopped = false;
            void load();
        } });
        window.addEventListener('online', () => { if (targetVersion && !stopped)
            void load(); });
        window.addEventListener('nw-auth-logout', () => {
            stopped = true;
            generation++;
            activeRequest?.abort();
            if (poll !== null)
                clearTimeout(poll);
            poll = null;
            targetVersion = null;
            unconfirmedVersion = null;
            followedResult = false;
            confirmedAt = null;
            pendingStart = false;
            authRequired = true;
            hostSummary = null;
            followUntil = 0;
            if (systemNotice) {
                systemNotice.hidden = true;
                systemNotice.textContent = '';
            }
            badge?.remove();
            badge = null;
            if (gear) {
                gear.href = originalGearHref;
                gear.title = 'Einstellungen';
                gear.setAttribute('aria-label', gear.title);
            }
            document.documentElement.classList.remove('nw-update-waiting');
            if (notice)
                notice.hidden = true;
        });
        document.addEventListener('visibilitychange', () => { if (!document.hidden)
            void load();
        else
            schedule(); });
        void load();
    }
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', start, { once: true });
    else
        start();
})();
