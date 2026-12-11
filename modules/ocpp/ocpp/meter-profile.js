// @ts-check
'use strict';

// Only these protocol dimensions may reach the diagnostic state. Payload text,
// meter readings, station identities and transaction IDs are never copied.
const quantities = new Set([
  'Power.Active.Import', 'Power.Active.Export', 'Power.Reactive.Import', 'Power.Reactive.Export', 'Power.Offered', 'Power.Factor',
  'Current.Import', 'Current.Export', 'Current.Offered', 'Voltage', 'Frequency', 'Temperature', 'SoC', 'RPM',
  'Energy.Active.Import.Register', 'Energy.Active.Export.Register', 'Energy.Reactive.Import.Register', 'Energy.Reactive.Export.Register',
  'Energy.Active.Import.Interval', 'Energy.Active.Export.Interval', 'Energy.Reactive.Import.Interval', 'Energy.Reactive.Export.Interval',
]);
const units = new Set(['W', 'kW', 'VA', 'kVA', 'var', 'kvar', 'A', 'V', 'Wh', 'kWh', 'varh', 'kvarh',
  'Percent', 'K', 'Celcius', 'Celsius', 'Fahrenheit', 'Hz', 'rpm']);
const locations = new Set(['Outlet', 'Inlet', 'Body', 'Cable', 'EV']);
const phases = new Set(['L1', 'L2', 'L3', 'N', 'L1-N', 'L2-N', 'L3-N', 'L1-L2', 'L2-L3', 'L3-L1']);
const maxFrames = 64, maxSamples = 128, maxDescriptors = 48;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Omitted dimensions remain visible as null. @param {unknown} value @param {Set<string>} allowed */
function dimension(value, allowed) {
  if (value === undefined) return null;
  return typeof value === 'string' && value.length <= 40 && allowed.has(value) ? value : 'other';
}

/**
 * Describes the newest sample time in a single MeterValues call, before filtering
 * by electrical location. Descriptor order is stable across device reorderings.
 * @param {unknown} frames @param {number} now @param {number} maxAgeMs
 */
function describeMeterProfile(frames, now, maxAgeMs) {
  if (!Array.isArray(frames) || !frames.length) return null;
  let latest = 0;
  let truncated = frames.length > maxFrames;
  /** @type {unknown[][]} */
  const batches = [];
  for (let i = Math.max(0, frames.length - maxFrames); i < frames.length; ++i) {
    const frame = frames[i];
    if (!record(frame) || typeof frame.timestamp !== 'string' || frame.timestamp.length > 40 || !Array.isArray(frame.sampledValue)) continue;
    const when = Date.parse(frame.timestamp);
    if (!Number.isFinite(when) || when < latest || when > now + 30_000 || now - when > maxAgeMs) continue;
    if (when > latest) batches.length = 0;
    latest = when;
    batches.push(frame.sampledValue);
  }
  if (!latest) return null;
  /** @type {Map<string, {measurand: string, unit: string | null, location: string | null, phase: string | null}>} */
  const descriptors = new Map();
  let otherMeasurands = false, sampleCount = 0;
  for (const batch of batches) {
    for (const sample of batch) {
      if (++sampleCount > maxSamples) { truncated = true; break; }
      if (!record(sample)) continue;
      // 1.6 specifies the import register when measurand is omitted.
      const measurand = sample.measurand === undefined ? 'Energy.Active.Import.Register' : dimension(sample.measurand, quantities);
      if (!measurand || measurand === 'other') { otherMeasurands = true; continue; }
      const unit = dimension(sample.unit, units), location = dimension(sample.location, locations), phase = dimension(sample.phase, phases);
      const key = [measurand, unit, location, phase].join('|');
      if (descriptors.has(key)) continue;
      if (descriptors.size >= maxDescriptors) { truncated = true; continue; }
      descriptors.set(key, { measurand, unit, location, phase });
    }
    if (sampleCount > maxSamples) break;
  }
  const measurements = [...descriptors.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([, item]) => item);
  return { latest, measurements, otherMeasurands, truncated };
}

/** One cache per connection, independent of charging telemetry and its freshness. */
function createMeterProfileReporter() {
  let newestSeen = 0, lastSaved = 0, lastShape = '';
  /**
   * @param {unknown} frames @param {boolean} stationScope @param {boolean} transactionMismatch
   * @param {number} now @param {number} maxAgeMs @param {(value: string) => Promise<unknown>} write
   */
  return async function report(frames, stationScope, transactionMismatch, now, maxAgeMs, write) {
    const reading = describeMeterProfile(frames, now, maxAgeMs);
    if (!reading || reading.latest < newestSeen) return;
    newestSeen = reading.latest;
    const { latest, ...details } = reading;
    const profile = { scope: stationScope ? 'station' : 'connector', transactionMismatch, ...details };
    const shape = JSON.stringify(profile);
    if (shape === lastShape && latest - lastSaved < 30_000) return;
    await write(JSON.stringify({ sampledAt: new Date(latest).toISOString(), ...profile }));
    lastSaved = latest;
    lastShape = shape;
  };
}

module.exports = { createMeterProfileReporter };
