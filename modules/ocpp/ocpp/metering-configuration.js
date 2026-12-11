'use strict';
// @ts-check

const intervalKey = 'MeterValueSampleInterval';
const sampledKey = 'MeterValuesSampledData';
const capacityKey = 'MeterValuesSampledDataMaxLength';
const power = 'Power.Active.Import';

/** @typedef {{key: string, value: string, readonly: boolean}} StationKey */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** @param {unknown} response @param {string} key @returns {StationKey | undefined} */
function readKey(response, key) {
  if (!record(response) || (response.configurationKey !== undefined && !Array.isArray(response.configurationKey))
    || (response.unknownKey !== undefined && !Array.isArray(response.unknownKey))) {
    throw new Error(`Ungültige GetConfiguration-Antwort für ${key}`);
  }
  const matches = (response.configurationKey || []).filter(item => record(item) && item.key === key);
  if (!matches.length && key === capacityKey) return undefined;
  if (!matches.length) throw new Error(`Station meldet keinen Konfigurationswert für ${key}`);
  const [item] = matches;
  if (matches.length !== 1 || response.unknownKey?.includes(key) || typeof item.readonly !== 'boolean'
    || typeof item.value !== 'string' || item.value.length > 500) {
    throw new Error(`Ungültiger Konfigurationswert für ${key}`);
  }
  return {key, value: item.value, readonly: item.readonly};
}

/** @param {StationKey} item */
function integerValue(item) {
  const value = item.value.trim();
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`Ungültige Ganzzahl für ${item.key}`);
  }
  return Number(value);
}

/** @param {string} csv */
function measurands(csv) {
  const entries = csv.trim() ? csv.split(',').map(part => part.trim()) : ['Energy.Active.Import.Register'];
  if (entries.some(value => !value)) throw new Error(`Ungültige Messgrößenliste in ${sampledKey}`);
  return entries;
}

/**
 * Commission transaction sampling once. Never infer telemetry from a configuration reply.
 * @param {(method: string, payload: {key: string[] | string, value?: string}) => Promise<unknown>} call
 * @param {(item: StationKey) => Promise<void>} publish Readback only.
 */
async function configureFiveSecondMetering(call, publish) {
  /** @param {string} key */
  const get = async key => {
    const item = readKey(await call('GetConfiguration', {key: [key]}), key);
    if (item) await publish(item);
    return item;
  };
  /** @param {string} key */
  const required = async key => {
    const item = await get(key);
    if (!item) throw new Error(`Station unterstützt ${key} nicht`);
    return item;
  };
  /** @param {string} key @param {string} value */
  const change = async (key, value) => {
    const response = await call('ChangeConfiguration', {key, value});
    if (record(response) && response.status === 'RebootRequired') return false;
    if (!record(response) || response.status !== 'Accepted') {
      const status = record(response) && ['NotSupported', 'Rejected'].includes(String(response.status))
        ? String(response.status) : 'unbestätigt';
      throw new Error(`${key}: ${status}`);
    }
    return true;
  };

  const interval = await required(intervalKey);
  const period = integerValue(interval);
  const changeInterval = period === 0 || period > 5;
  if (changeInterval && interval.readonly) throw new Error(`${intervalKey} ist schreibgeschützt`);
  const sampled = await required(sampledKey);
  const entries = measurands(sampled.value);
  if (!entries.includes(power)) {
    if (sampled.readonly) throw new Error(`${sampledKey} ist schreibgeschützt`);
    entries.push(power);
    const csv = entries.join(',');
    const capacity = await get(capacityKey);
    if (csv.length > 500 || (capacity && entries.length > integerValue(capacity))) {
      throw new Error(`${sampledKey}: Kein Platz für eine weitere Messgröße`);
    }
    if (!await change(sampledKey, csv)) return 'reboot-required';
    const confirmed = measurands((await required(sampledKey)).value);
    if (!entries.every(value => confirmed.includes(value))) throw new Error(`${sampledKey}: Rücklesung bestätigt die Messgrößen nicht`);
  }
  if (changeInterval) {
    if (!await change(intervalKey, '5')) return 'reboot-required';
    const confirmed = integerValue(await required(intervalKey));
    if (confirmed === 0 || confirmed > 5) throw new Error(`${intervalKey}: Rücklesung bestätigt das Intervall nicht`);
  }
  return 'metering-verified';
}

module.exports = {configureFiveSecondMetering};
