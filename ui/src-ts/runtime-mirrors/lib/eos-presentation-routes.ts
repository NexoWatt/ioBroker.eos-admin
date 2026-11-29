/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: lib/eos-presentation-routes.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * lib/eos-presentation-routes.js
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
 * Original-Hash: acd674ad22283a7d015814d2639ab1c6f011979e069b6ad50549c9560c7946a9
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
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/lib/eos-presentation-routes.ts
 * Quell-Hash: sha256:de21aa85345f2b1a3a8f7d2427329236c3349bfa33fcf3f9faf8ecce9b088426
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für lib/eos-presentation-routes.js.
 * Die fachliche Bearbeitung erfolgt ab 0.7.131 in der TypeScript-Quelle.
 * Ab 0.7.132 sind doppelte Legacy-JS-Bäume wie .nwcore entfernt.
 *
 * Pflege-Regel:
 * 1. Änderung zuerst in src-ts/runtime-executables/ vornehmen.
 * 2. npm run sync:ts-runtime-executables ausführen.
 * 3. npm run test:runtime-executables prüfen.
 */
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRESENTATION_FILES = void 0;
exports.presentationRoute = presentationRoute;
exports.isPresentationRequest = isPresentationRequest;
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Bestimmt anhand von HTTP-Methode und Anfragepfad, welche Anfragen der Darstellungsprozess übernimmt.
 * Daten und Wirkung: Unterscheidet Dashboard, statische Dateien, freigegebene Assets und Datenpunktsuche. Die Zuordnung wird vom HTTP-Einstieg vor der Weitergabe geprüft.
 * Bei Änderungen: Erlaubte GET- und HEAD-Pfade, alternative Schreibweisen sowie kodierte oder mehrdeutige Pfade gegen die Zugriffsregeln testen.
 * Verknüpfungen: docs/quellcode/src-ts/runtime-executables/lib/eos-presentation-routes.md
 */
/** Copyright (c) 2026 NexoWatt. Confidential and proprietary. */
const ui_access_policy_1 = require("./ui-access-policy");
const DATAPOINT_PICKER_ROUTES = new Set([
    '/api/smarthome/dpsearch', '/api/smarthome/object/tree', '/api/object/tree',
]);
exports.PRESENTATION_FILES = new Map([
    ['/manifest.webmanifest', ['www/manifest.webmanifest', 'application/manifest+json']],
    ['/sw.js', ['www/sw.js', 'application/javascript']],
    ...ui_access_policy_1.APPLE_TOUCH_ICON_PATHS.map(path => [path, ['www/assets/icons/nexowatt-180.png', 'image/png']]),
    ['/favicon.ico', ['www/assets/icons/nexowatt-32.png', 'image/x-icon']],
]);
/** A raw HTTP path must match this allowlist before crossing into the read-only process. */
function presentationRoute(method, url) {
    if ((method !== 'GET' && method !== 'HEAD') || typeof url !== 'string')
        return null;
    const pathname = url.split(/[?#]/, 1)[0];
    if (!pathname)
        return null;
    const canonical = (0, ui_access_policy_1.uiRequestPath)({ path: pathname });
    // The three existing Express 4 picker routes also accept case variants and
    // one trailing slash. Never pass percent/decode or traversal aliases here.
    if ((canonical === pathname || canonical + '/' === pathname) && DATAPOINT_PICKER_ROUTES.has(canonical.toLowerCase()))
        return 'picker';
    if (canonical !== pathname)
        return null;
    if (pathname === '/')
        return 'dashboard';
    if (exports.PRESENTATION_FILES.has(pathname))
        return 'file';
    if (/^\/(?:assets|static)\//.test(pathname) && (0, ui_access_policy_1.isPublicUiRequest)({ method, path: pathname }))
        return 'asset';
    return null;
}
/**
 * Code-Teil: isPresentationRequest
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function isPresentationRequest(method, url) {
    return presentationRoute(method, url) !== null;
}
