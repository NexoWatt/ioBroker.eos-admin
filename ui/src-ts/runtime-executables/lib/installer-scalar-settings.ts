// @runtime-transpile
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Definiert die dauerhaft zu speichernden Einzelwerte des Installers und ihre zulässigen Wertebereiche.
 * Daten und Wirkung: Validiert unter anderem Anschlussleistung, Geräteanzahl, SoC-Grenzen und die Admin-Adresse für Konfiguration und Wiederanlaufprüfung.
 * Bei Änderungen: Bei neuen Feldern auch die Übernahme in installer.configJson überprüfen und gespeicherte Werte wie 0 oder false durch einen Neustart testen.
 * Verknüpfungen: docs/quellcode/src-ts/runtime-executables/lib/installer-scalar-settings.md
 */
/** Durable local installer preferences shared by the runtime and the update verifier. */
export const installerSettingDefinitions = Object.freeze({
  adminUrl:     { type: 'string', role: 'state', def: '' },
  gridConnectionPower: { type: 'number', role: 'value.power', def: 0 },
  para14a:      { type: 'boolean', role: 'state', def: false },
  chargepoints: { type: 'number', role: 'state', def: 0 },
  storageCount: { type: 'number', role: 'state', def: 0 },
  storagePower: { type: 'number', role: 'value.power', def: 0 },
  emsMode:      { type: 'number', role: 'state', def: 1 },
  socMin:       { type: 'number', role: 'value', def: 10 },
  socPeakRange: { type: 'number', role: 'value', def: 20 },
  chargePowerMax: { type: 'number', role: 'value.power', def: 0 },
  dischargePowerMax: { type: 'number', role: 'value.power', def: 0 },
  chargeLimitMax: { type: 'number', role: 'value.power', def: 0 },
  dischargeLimitMax: { type: 'number', role: 'value.power', def: 0 },
});

// Only durable, local installer settings belong in installer.configJson.
export function validInstallerSetting(key: string, value: unknown): boolean {
  if (!Object.hasOwn(installerSettingDefinitions, key)) return false;
  if (key === 'para14a') return typeof value === 'boolean';
  if (key === 'adminUrl') {
    if (typeof value !== 'string' || value.length > 2048) return false;
    if (value === '') return true;
    try { return ['https:', 'http:'].includes(new URL(value, 'http://localhost/').protocol); }
    catch { return false; }
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return false;
  if (key === 'socMin' || key === 'socPeakRange') return value <= 100;
  if (key === 'chargepoints' || key === 'storageCount' || key === 'emsMode') return Number.isSafeInteger(value);
  return true;
}
