// @ts-check
'use strict';

const { aggregatePhaseValues, measurementDefinition } = require('./compact');

// Choose one physical meter for each quantity and device timestamp. Prefer a
// complete reading, then the meter nearest the outlet. Keep a direct total
// (including a real zero) authoritative at the selected meter.
/** @param {Map<string, Map<number, import('./meter-types').MeterGroup>>} groups
 * @param {import('./meter-types').PhaseReport | undefined} phaseReport
 * @param {number} receiveTime @param {number} maxAge
 * @param {import('./meter-types').PhaseCandidates} phaseCandidates */
function selectElectricalReadings(groups, phaseReport, receiveTime, maxAge, phaseCandidates) {
  for (const byLocation of groups.values()) {
    let best;
    let required = 3;
    for (const group of byLocation.values()) {
      const { time, measurand } = group;
      const currentReport = phaseReport && time >= phaseReport.at && receiveTime - phaseReport.at <= maxAge;
      required = currentReport ? phaseReport.count : 3;
      group.complete = group.hasTotal || (!measurand.startsWith('Energy.') && group.phases.size >= required);
      if (!best || (group.complete !== best.complete ? group.complete : group.rank < best.rank)) best = group;
    }
    if (!best) continue;
    best.selected = true;
    // Keep at most one sampling instant per flow quantity (five quantities).
    // A second packet can complete the three phases of another physical meter.
    const total = measurementDefinition(best.measurand).key;
    if (!best.measurand.startsWith('Energy.') && best.time > (phaseCandidates.get(total)?.time ?? -Infinity)) {
      const points = [];
      for (const group of byLocation.values()) {
        for (const [phase, val] of group.phases) {
          points.push({ name: total + phase, val, location: group.location });
        }
      }
      phaseCandidates.set(total, { total, time: best.time, required, points });
    }
    if (!best.hasTotal && best.complete) {
      const val = aggregatePhaseValues(best.measurand, best.phases.values());
      if (typeof val === 'number' && Number.isFinite(val)) {
        const definition = measurementDefinition(best.measurand);
        best.readings.push({ sample: { location: best.location }, measurand: best.measurand,
          conv: { unit: definition.unit, val }, key: definition.key, group: best, derived: true });
      }
    }
  }
}

module.exports = { selectElectricalReadings };
