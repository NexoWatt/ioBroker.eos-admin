/**
 * AUTO-GENERATED RUNTIME FILE - NICHT MANUELL BEARBEITEN.
 *
 * Quelle: src-ts/runtime-executables/lib/installer-scalar-settings.ts
 * Quell-Hash: sha256:a1fe83e9cf5fb643d7aa01ad0cd2961cff180cb0b4ff55f1e0447d8c9964373a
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
