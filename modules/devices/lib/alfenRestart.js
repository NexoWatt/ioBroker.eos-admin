// @ts-check
'use strict';

/** @typedef {{val?:unknown, ack?:unknown, q?:unknown, ts?:unknown}} SavedState */
/** @typedef {{current:boolean, state:SavedState | null | undefined}} Command */

/**
 * Compare command confirmations across legacy and v1 aliases. The timestamp is
 * the successful state confirmation. A later release can retain an earlier
 * positive limit, just as an explicit run command does in the driver.
 * @param {Command[]} commands
 * @param {number} now
 * @param {{minimum:number, run:number, stop:number}} limits
 */
function confirmedAlfenCurrent(commands, now, limits) {
  /** @type {{at:number, enabled:boolean, amps?:number}[]} */
  const confirmed = [];
  let lastInvalid = 0;
  for (const {current, state} of commands) {
    if (!state || (state.val == null && state.ack !== false)) continue;
    const at = state.ts;
    if (typeof at !== 'number' || !Number.isSafeInteger(at) || at <= 0 || at > now) return;
    const value = state.val;
    if (state.ack !== true || (state.q !== undefined && state.q !== 0)) {
      lastInvalid = Math.max(lastInvalid, at);
    } else if (current && typeof value === 'number' && Number.isInteger(value) &&
      (value === limits.stop || (value >= limits.minimum && value <= 80))) {
      confirmed.push({at, enabled:value !== limits.stop, amps:value});
    } else if (!current && typeof value === 'boolean') {
      confirmed.push({at, enabled:value});
    } else {
      lastInvalid = Math.max(lastInvalid, at);
    }
  }
  confirmed.sort((a,b) => b.at-a.at);
  const latest = confirmed[0];
  if (!latest || lastInvalid >= latest.at) return;
  if (confirmed.some(row => row.at === latest.at && row.enabled !== latest.enabled)) return;
  if (!latest.enabled) return {amps:limits.stop, confirmedAt:latest.at};

  const current = confirmed.find(row => row.amps !== undefined);
  if (current && confirmed.some(row => row.at === current.at && row.amps !== undefined && row.amps !== current.amps)) return;
  // An intervening OFF ends the previous current choice. A subsequent confirmed
  // ON with no new current uses the template's normal enable current.
  if (current?.enabled && current.amps !== undefined &&
    !confirmed.some(row => !row.enabled && row.at >= current.at)) {
    if (lastInvalid >= current.at) return;
    return {amps:current.amps, confirmedAt:current.at};
  }
  return {amps:limits.run, confirmedAt:latest.at};
}

module.exports = {confirmedAlfenCurrent};
