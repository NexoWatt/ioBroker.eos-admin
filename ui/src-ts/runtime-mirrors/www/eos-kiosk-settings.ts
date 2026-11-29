/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: www/eos-kiosk-settings.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * www/eos-kiosk-settings.js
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
 * Original-Hash: b7b1f546d0cd5c30c0773a76f63bae225a329f814af4a4a32786ff0e2f972a68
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
 * Quelle: src-ts/runtime-executables/www/eos-kiosk-settings.ts
 * Quell-Hash: sha256:c5a65ef8c0bfe8dffb2b00300b925ee06cc6f44a5eb3cc7f2a8f6435afb3991c
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für www/eos-kiosk-settings.js.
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
 * Aufgabe: Zeigt den serverseitigen Kioskzustand und ermöglicht Administratoren das Umschalten in den Einstellungen.
 * Daten und Wirkung: Liest Sitzung und Revision, sendet die Änderung mit dem CSRF-Schutz der UI und wechselt nach bestätigter Aktivierung zum Dashboard. Die Aktivierung verwirft bestehende Sitzungen.
 * Bei Änderungen: Rollenprüfung, Ursprung und Revision im Server sowie gleichzeitige Änderungen aus mehreren Browsern gemeinsam testen.
 * Verknüpfungen: docs/quellcode/src-ts/runtime-executables/www/eos-kiosk-settings.md
 */
(function () {
    'use strict';
    const statusNode = document.getElementById('eosKioskStatus');
    const toggle = document.getElementById('eosKioskToggle');
    const admin = document.getElementById('eosKioskAdmin');
    if (!statusNode || !toggle || !admin)
        return;
    const elements = { statusNode, toggle, admin };
    const host = window;
    let view = null;
    let busy = false;
    let generation = 0;
/**
 * Code-Teil: request
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    async function request(method, payload) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 6000);
        try {
            const response = await fetch('/api/eos/kiosk', { method, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
                signal: controller.signal, headers: { Accept: 'application/json', ...(payload ? { 'Content-Type': 'application/json' } : {}) },
                ...(payload ? { body: JSON.stringify(payload) } : {}) });
            if (!response.ok)
                throw new Error(response.status === 409 ? 'conflict' : 'unconfirmed');
            if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || ''))
                throw new Error('invalid');
            const reader = response.body?.getReader();
            if (!reader)
                throw new Error('body');
            let length = 0, text = '';
            const decoder = new TextDecoder('utf-8', { fatal: true });
            try {
                while (true) {
                    const part = await reader.read();
                    if (part.done)
                        break;
                    length += part.value.byteLength;
                    if (length > 16384)
                        throw new Error('limit');
                    text += decoder.decode(part.value, { stream: true });
                }
                text += decoder.decode();
            }
            finally {
                await reader.cancel().catch(() => undefined);
            }
            const value = JSON.parse(text);
            if (!value || typeof value !== 'object' || Array.isArray(value))
                throw new Error('invalid');
            const data = value;
            if (typeof data.enabled !== 'boolean' || !Number.isSafeInteger(data.revision) || Number(data.revision) < 0
                || (method === 'PUT' && data.ok !== true))
                throw new Error('invalid');
            return { enabled: data.enabled, revision: Number(data.revision), reauthenticate: data.reauthenticate === true };
        }
        finally {
            window.clearTimeout(timer);
        }
    }
/**
 * Code-Teil: administrator
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    async function administrator() {
        const access = await host.NW_AUTH?.refreshStatus();
        const allowed = access?.authed === true && access.role === 'admin' && !access.kiosk && !access.statusError;
        elements.admin.hidden = allowed;
        return allowed;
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
        elements.statusNode.textContent = view?.enabled ? 'Kioskmodus ist aktiv.' : 'Kioskmodus ist ausgeschaltet.';
        elements.toggle.textContent = view?.enabled ? 'Kioskmodus deaktivieren' : 'Kioskmodus aktivieren';
        elements.toggle.disabled = busy || !view;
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
        if (busy)
            return;
        busy = true;
        elements.toggle.disabled = true;
        const ticket = ++generation;
        try {
            if (!await administrator()) {
                view = null;
                elements.statusNode.textContent = 'Zum Ändern des Kioskmodus bitte als Administrator anmelden.';
                return;
            }
            const result = await request('GET');
            if (ticket !== generation)
                return;
            view = result;
            render();
        }
        catch {
            if (ticket === generation) {
                view = null;
                elements.statusNode.textContent = 'Kioskstatus nicht erreichbar. Bitte die Seite erneut öffnen.';
            }
        }
        finally {
            if (ticket === generation) {
                busy = false;
                elements.toggle.disabled = !view;
            }
        }
    }
    elements.toggle.addEventListener('click', () => {
        if (busy || !view)
            return;
        const next = { enabled: !view.enabled, revision: view.revision };
        busy = true;
        elements.toggle.disabled = true;
        const ticket = ++generation;
        elements.statusNode.textContent = 'Kioskmodus wird gespeichert …';
        void (async () => {
            try {
                if (!await administrator())
                    throw new Error('denied');
                const result = await request('PUT', next);
                if (ticket !== generation)
                    return;
                if (result.enabled !== next.enabled || result.revision <= next.revision)
                    throw new Error('unconfirmed');
                view = result;
                if (result.enabled || result.reauthenticate) {
                    window.location.replace('/');
                    return;
                }
                render();
            }
            catch (error) {
                if (ticket !== generation)
                    return;
                view = null;
                elements.statusNode.textContent = error instanceof Error && error.message === 'conflict'
                    ? 'Der Kioskmodus wurde zwischenzeitlich geändert. Bitte die Seite neu laden.'
                    : 'Die Änderung ist nicht bestätigt. Bitte die Seite neu laden und den Status prüfen.';
            }
            finally {
                if (ticket === generation) {
                    busy = false;
                    elements.toggle.disabled = !view;
                }
            }
        })();
    });
    window.addEventListener('pagehide', () => { generation += 1; view = null; busy = false; elements.toggle.disabled = true; });
    window.addEventListener('pageshow', event => { if (event.persisted)
        void load(); });
    void load();
})();
