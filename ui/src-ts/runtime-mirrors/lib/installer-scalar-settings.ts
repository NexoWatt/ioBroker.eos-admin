/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: lib/installer-scalar-settings.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * lib/installer-scalar-settings.js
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
 * Original-Hash: 1f4f3973c468185186dd8306a302e50581610e99e2deec85e807afd7869fa8e3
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
 * Quelle: src-ts/runtime-executables/lib/installer-scalar-settings.ts
 * Quell-Hash: sha256:7ddfb9f2acee17a3d532ddca0d9788f2adda77413551c5280a7a2930683d18a1
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für lib/installer-scalar-settings.js.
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
exports.installerSettingDefinitions = void 0;
exports.validInstallerSetting = validInstallerSetting;
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Definiert die dauerhaft zu speichernden Einzelwerte des Installers und ihre zulässigen Wertebereiche.
 * Daten und Wirkung: Validiert unter anderem Anschlussleistung, Geräteanzahl, SoC-Grenzen und die Admin-Adresse für Konfiguration und Wiederanlaufprüfung.
 * Bei Änderungen: Bei neuen Feldern auch die Übernahme in installer.configJson überprüfen und gespeicherte Werte wie 0 oder false durch einen Neustart testen.
 * Verknüpfungen: docs/quellcode/src-ts/runtime-executables/lib/installer-scalar-settings.md
 */
/** Durable local installer preferences shared by the runtime and the update verifier. */
exports.installerSettingDefinitions = Object.freeze({
    adminUrl: { type: 'string', role: 'state', def: '' },
    gridConnectionPower: { type: 'number', role: 'value.power', def: 0 },
    para14a: { type: 'boolean', role: 'state', def: false },
    chargepoints: { type: 'number', role: 'state', def: 0 },
    storageCount: { type: 'number', role: 'state', def: 0 },
    storagePower: { type: 'number', role: 'value.power', def: 0 },
    emsMode: { type: 'number', role: 'state', def: 1 },
    socMin: { type: 'number', role: 'value', def: 10 },
    socPeakRange: { type: 'number', role: 'value', def: 20 },
    chargePowerMax: { type: 'number', role: 'value.power', def: 0 },
    dischargePowerMax: { type: 'number', role: 'value.power', def: 0 },
    chargeLimitMax: { type: 'number', role: 'value.power', def: 0 },
    dischargeLimitMax: { type: 'number', role: 'value.power', def: 0 },
});
// Only durable, local installer settings belong in installer.configJson.
function validInstallerSetting(key, value) {
    if (!Object.hasOwn(exports.installerSettingDefinitions, key))
        return false;
    if (key === 'para14a')
        return typeof value === 'boolean';
    if (key === 'adminUrl') {
        if (typeof value !== 'string' || value.length > 2048)
            return false;
        if (value === '')
            return true;
        try {
            return ['https:', 'http:'].includes(new URL(value, 'http://localhost/').protocol);
        }
        catch {
            return false;
        }
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
        return false;
    if (key === 'socMin' || key === 'socPeakRange')
        return value <= 100;
    if (key === 'chargepoints' || key === 'storageCount' || key === 'emsMode')
        return Number.isSafeInteger(value);
    return true;
}
