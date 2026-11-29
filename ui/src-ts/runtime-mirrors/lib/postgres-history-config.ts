/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: lib/postgres-history-config.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * lib/postgres-history-config.js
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
 * Original-Hash: 93deda1c8bd6a596b60d566bc9d658b3dbf83ba6e3213533d52933e81804eda9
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
 * Quelle: src-ts/runtime-executables/lib/postgres-history-config.ts
 * Quell-Hash: sha256:0e70f352b9d29bf7e1c2c6a0446dfb67a386cdd10425d14977171aee5f263fa3
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für lib/postgres-history-config.js.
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
exports.isUntouchedHistoryDefault = isUntouchedHistoryDefault;
exports.prepareHistoryChange = prepareHistoryChange;
/**
 * NexoWatt Quellcode-Erklärung (DE)
 * Aufgabe: Prüft die Auswahl der lokalen PostgreSQL-Historie beim Speichern der Historieneinstellungen.
 * Daten und Wirkung: Übernimmt zulässige Provider-Einstellungen. Verbindungsdaten stammen aus dem lokalen Systemprofil. Bestehende Historien werden beim Anpassen der Konfiguration berücksichtigt.
 * Bei Änderungen: Providerwechsel bei einer neuen und einer bereits eingerichteten Anlage prüfen und die Zugangsdaten außerhalb der Browserkonfiguration halten.
 * Verknüpfungen: docs/quellcode/src-ts/runtime-executables/lib/postgres-history-config.md
 */
const node_util_1 = require("node:util");
const influx_config_1 = require("./influx-config");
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
 * Code-Teil: fail
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
const fail = (code) => Object.assign(new Error(code), { code });
/** Bundled native defaults are not evidence of a customer selecting a historian. */
function isUntouchedHistoryDefault(value, packagedDefault) {
    return value === undefined || (0, node_util_1.isDeepStrictEqual)(value, packagedDefault);
}
/**
 * Code-Teil: prepareHistoryChange
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
function prepareHistoryChange(previous, incoming, newInstallationAllowed) {
    if (!record(incoming) || incoming.provider !== 'postgresql')
        return (0, influx_config_1.prepareInfluxHistoryChange)(previous, incoming);
    if (Object.keys(incoming).some(key => !['provider', 'postgresql', 'newInstallation'].includes(key)) ||
        !record(incoming.postgresql) || incoming.postgresql.profile !== 'local' ||
        Object.keys(incoming.postgresql).some(key => key !== 'profile') ||
        incoming.newInstallation !== undefined && typeof incoming.newInstallation !== 'boolean')
        throw fail('EOS_POSTGRES_PROFILE_INVALID');
    const old = record(previous) ? previous : {};
    if (old.provider !== 'postgresql') {
        if (!newInstallationAllowed)
            throw fail('EOS_POSTGRES_EXISTING_HISTORY');
        if (incoming.newInstallation !== true)
            throw fail('EOS_POSTGRES_NEW_INSTALLATION_REQUIRED');
    }
    return { ...old, provider: 'postgresql', postgresql: { profile: 'local' } };
}
