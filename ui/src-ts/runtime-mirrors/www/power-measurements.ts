/**
 * Copyright (c) 2026 NexoWatt. All rights reserved.
 * Confidential and Proprietary.
 * Use, modification or distribution without express written permission is prohibited.
 */
// @ts-nocheck
/**
 * TypeScript-Parallelspiegel: www/power-measurements.js
 *
 * Zweck:
 * Diese Datei ist die TypeScript-Vorbereitung der bestehenden JavaScript-Runtime-Datei.
 * Sie wird noch nicht produktiv ausgeführt. Die zugehörige erzeugte JavaScript-Laufzeitdatei ist:
 * www/power-measurements.js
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
 * Original-Hash: 2dcab4145d03a9d30002503379fcb732b931b3db1f3ed6fb463f05182ee22fb0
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
 * Quelle: src-ts/runtime-executables/www/power-measurements.ts
 * Quell-Hash: sha256:2c80284a0e9ab1bb59646b93a3fbea348bfccbf56aeed6c9dcbab5c4108967a5
 * Erzeugung: npm run sync:ts-runtime-executables
 *
 * Zweck:
 * Diese JavaScript-Datei ist das ausführbare Build-Artefakt für www/power-measurements.js.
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
 * Aufgabe: Vereinheitlicht die Anzeige realer Ladeleistungen und die Prüfung
 * von Leistungs-Datenpunkten im Dashboard und im EMS-AppCenter.
 * Daten und Wirkung: Liest nur Messwerte und Metadaten. Ein gültiger manuell
 * zugeordneter Leistungswert bleibt maßgeblich; boolesche Zustände und fehlende
 * Proben werden nicht als Watt oder künstliche Nullwerte ausgegeben.
 * Zusammenhang: app.ts verwendet dieselbe Quellenauswahl für Karte und
 * Energiefluss; ems-apps.ts meldet unpassende Datentypen und Einheiten.
 * Bei Änderungen: Echte Nullwerte, manuelle Zuordnungen, ungültige Statuswerte,
 * Aggregat-Fallback und die unabhängigen Browser-Vertragstests prüfen.
 */
(() => {
    'use strict';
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
    const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value : {};
/**
 * Code-Teil: number
 *
 * Zweck:
 * Automatisch markierter Arrow-Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    const number = (value) => typeof value === 'number' && Number.isFinite(value) ? value : null;
/**
 * Code-Teil: resolveEvcsPower
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function resolveEvcsPower(input) {
        const override = number(input.override);
        if (input.overrideConfigured && override !== null)
            return override;
        return number(input.aggregate) ?? override ?? number(input.legacy);
    }
/**
 * Code-Teil: validatePowerReference
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function validatePowerReference(value) {
        const info = record(value);
        const common = record(info.common);
        const state = record(info.state);
        if (common.type !== 'number')
            return { kind: 'error', text: 'Kein Leistungswert: Zahl in W/kW wählen' };
        if (info.statePresent === true && number(state.val) === null)
            return { kind: 'error', text: 'Kein gültiger Leistungs-Messwert' };
        const unit = typeof common.unit === 'string' ? common.unit.trim().toLowerCase() : '';
        if (unit && unit !== 'w' && unit !== 'kw')
            return { kind: 'error', text: 'Falsche Einheit: Leistung in W/kW wählen' };
        if (!unit)
            return { kind: 'warn', text: 'Einheit fehlt: W/kW-Zuordnung prüfen' };
        return null;
    }
/**
 * Code-Teil: missingBuildingStatus
 *
 * Zweck:
 * Automatisch markierter Funktion-Abschnitt aus der ursprünglichen JavaScript-Datei.
 * Dieser Kommentar dient als Orientierung für die schrittweise TypeScript-Migration.
 *
 * Zusammenhang:
 * Die produktive Logik liegt aktuell noch in der JS-Datei. Dieser TS-Spiegel zeigt,
 * welcher konkrete Code-Abschnitt später typisiert, getestet und übernommen werden muss.
 */
    function missingBuildingStatus(quality) {
        switch (quality) {
            case 'awaiting-snapshot': return 'Live-Verbindung wird aufgebaut. Der erste Messstand steht noch aus.';
            case 'connection-lost': return 'Live-Verbindung unterbrochen. Der Gebäudeverbrauch ist derzeit unbekannt.';
            case 'expired-load': return 'Gebäudeverbrauch veraltet. Das eingestellte Messalter ist überschritten.';
            case 'future-load': return 'Der Zeitstempel der Verbrauchsmessung liegt in der Zukunft. Uhrzeiten von EOS und Anzeigegerät prüfen.';
            case 'invalid-balance': return 'Gebäudeverbrauch nicht berechenbar. Die Energiebilanz ist negativ. Messpunkte, Vorzeichen und Zeitstempel prüfen.';
            case 'expired-grid': return 'Gebäudeverbrauch nicht berechenbar. Die letzte gültige Netzmessung ist zu alt.';
            case 'missing-grid': return 'Gebäudeverbrauch nicht berechenbar. Es liegt keine gültige Netzmessung vor.';
            case 'expired-pv': return 'Gebäudeverbrauch nicht berechenbar. Die letzte gültige PV-Messung ist zu alt.';
            case 'missing-pv': return 'Gebäudeverbrauch nicht berechenbar. Es liegt keine gültige PV-Messung vor.';
            case 'expired-storage': return 'Gebäudeverbrauch nicht berechenbar. Die letzte gültige Speicherleistungsmessung ist zu alt.';
            case 'missing-storage': return 'Gebäudeverbrauch nicht berechenbar. Es liegt keine gültige Speicherleistungsmessung vor.';
            case 'expired-producer': return 'Gebäudeverbrauch nicht berechenbar. Der letzte gültige Messwert eines zusätzlichen Erzeugers ist zu alt.';
            case 'missing-producer': return 'Gebäudeverbrauch nicht berechenbar. Der gültige Messwert eines zusätzlichen Erzeugers fehlt.';
            default: return 'Für den Gebäudeverbrauch liegt kein gültiger Messwert vor.';
        }
    }
    /** Nur Anzeige/Diagnose: keine Stellwerte, keine erfundene Mindestlast. */
    function resolveFlowBalance(input) {
        const load = number(input.load), consumers = number(input.consumers);
        const ev = input.evAvailable ? number(input.ev) : 0;
        if (load === null || load < 0) {
            let reason = input.buildingQuality;
            if (!reason || reason === 'ok') {
                const pv = number(input.pv), producers = number(input.producers), grid = number(input.grid), battery = number(input.battery);
                if (pv !== null && producers !== null && grid !== null && battery !== null && pv + producers + grid + battery < 0)
                    reason = 'invalid-balance';
            }
            return { buildingW: null, mismatchW: null, status: missingBuildingStatus(reason) };
        }
        const missingEv = input.subtractEv && ev === null;
        if (consumers === null || missingEv) {
            const subject = missingEv
                ? (consumers === null ? 'der Ladestation und weiterer Verbraucher' : 'der Ladestation')
                : 'weiterer Verbraucher';
            return { buildingW: null, mismatchW: null, status: `Für die Gebäudeaufteilung fehlt die aktuelle Leistung ${subject}.` };
        }
        const residual = load - Math.abs(consumers) - (input.subtractEv ? Math.abs(ev ?? 0) : 0);
        if (residual < 0)
            return { buildingW: null, mismatchW: null, status: 'Gebäudeaufteilung unplausibel: Teilverbrauch größer als Gesamtverbrauch – Zuordnung und Zeitstempel prüfen' };
        const pv = number(input.pv), producers = number(input.producers), grid = number(input.grid), battery = number(input.battery);
        if (pv === null || producers === null || grid === null || battery === null)
            return { buildingW: residual, mismatchW: null, status: 'Energiebilanz unvollständig: Messwerte fehlen oder sind veraltet' };
        // Bei deaktiviertem EV-Abzug ist die Zählergrenze kundenspezifisch; keine
        // erfundene Annahme, ob der Gebäudemesswert die Ladestation einschließt.
        if (input.evAvailable && !input.subtractEv)
            return { buildingW: residual, mismatchW: null, status: 'EV-Abzug deaktiviert – Zählergrenze von Gebäude und Ladestation beachten' };
        const mismatch = pv + producers + grid + battery - load;
        const activity = Math.max(Math.abs(load), Math.abs(pv) + Math.abs(producers) + Math.abs(grid) + Math.abs(battery));
        // Diagnoseband für asynchrone Messungen/Verluste; verändert keinen Wert.
        const tolerance = Math.max(150, activity * 0.03);
        return { buildingW: residual, mismatchW: Math.abs(mismatch) > tolerance ? mismatch : null, status: '' };
    }
    Reflect.set(window, 'NexoWattPowerMeasurements', Object.freeze({ resolveEvcsPower, validatePowerReference, resolveFlowBalance }));
})();
