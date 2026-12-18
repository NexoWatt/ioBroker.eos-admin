'use strict';

// Native EOS 0.4 contract. No alias dependency or additional command writer.
const { statusImpliesZero, chargingStateImpliesZero, chargingMeterPeriodMs } = require('./freshness');
const { ELECTRICAL_LOCATIONS, aggregatePhaseValues } = require('./compact');
/** @typedef {import('./meter-types').StoredSample} StoredSample */
/** @typedef {Map<string, StoredSample>} MeterSamples */
/** @typedef {{ time: number, meters: Map<string, MeterSamples> }} PhaseGroup */
const FLOW = /^(?:powerW|powerExportW|currentA|currentExportA|netPowerW)(?:L[123])?$/;
/**
 * @param {MeterSamples} map
 * @param {string} key
 * @param {StoredSample} sample
 * @returns {boolean} Whether this sample supersedes the reading for this key.
 */
function storeMeterValue(map, key, sample) {
  const previous = map.get(key);
  if (previous) {
    if (sample.deviceTime < previous.deviceTime) return false;
    if (sample.deviceTime === previous.deviceTime) {
      const priority = ELECTRICAL_LOCATIONS.indexOf(sample.location) - ELECTRICAL_LOCATIONS.indexOf(previous.location);
      if (priority > 0) return false;
      if (!priority && previous.derived === false && sample.derived) return false;
      if (!priority && sample.derived === previous.derived && sample.val === previous.val) return false;
    }
  }
  map.set(key, sample);
  return true;
}
/** @param {string | undefined} location */
function sharedMeter(location) { return location === 'Body' || location === 'Inlet'; }
const ENERGY = /^(?:energy(?:Export)?(?:Wh|KWh))$/;
const SOC = /^socPercent$/;
const isManaged = key => FLOW.test(key) || ENERGY.test(key) || SOC.test(key);
const PORT = /^([1-9]\d*):([1-9]\d*)$/;
const validId = n => Number.isSafeInteger(n) && n >= 0;
const scopeKey = (protocol, evse, connector) => protocol === 'ocpp1.6'
  ? (connector === 0 ? 'station' : validId(connector) ? `c${connector}` : '')
  : (evse === 0 ? 'station' : validId(evse) ? `e${evse}` : '');
const statePriority = ['Charging', 'Occupied', 'Preparing', 'EVConnected', 'SuspendedEV', 'SuspendedEVSE', 'Finishing', 'Faulted', 'Unavailable', 'Reserved', 'Available', 'Idle'];
function preferredStatus(values) {
  const list = [...values].filter(Boolean);
  return statePriority.find(s => list.some(v => String(v).toLowerCase() === s.toLowerCase())) || list[0] || '';
}
class StationTelemetry {
  constructor(protocol, declared = [], observed = []) {
    this.protocol = protocol;
    this.declared = new Set([...declared].filter(k => PORT.test(k)));
    this.ports = new Set([...this.declared, ...observed].filter(k => PORT.test(k)));
    this.scopes = new Set([...this.ports].map(k => scopeKey(protocol, ...k.split(':').map(Number))));
    this.inventoryMismatch = false;
    this.statuses = new Map(); this.transactions = new Map();
    /** @type {Map<string, MeterSamples>} */
    this.samples = new Map();
    /** @type {(StoredSample & { scope: string }) | undefined} One physical input, never a summand. */
    this.inlet = undefined;
    this.idle = new Set();
    /** @type {Map<string, number>} Last confirmed idle device time for this connection, per existing meter scope. */
    this.lastIdleTime = new Map();
    /** @type {Map<string, number>} Newest contrary physical report per meter scope; never a measurement. */
    this.availableConflictAt = new Map();
    /** @type {Map<string, Map<string, PhaseGroup>>} */
    this.phaseGroups = new Map();
  }
  add(evse, connector) {
    const key = scopeKey(this.protocol, evse, connector);
    if (this.declared.size && key !== 'station' && (!this.scopes.has(key) || (evse > 0 && connector > 0 && !this.declared.has(`${evse}:${connector}`)))) this.inventoryMismatch = true;
    if (evse > 0 && connector > 0) this.ports.add(`${evse}:${connector}`);
    if (key && key !== 'station' && !this.scopes.has(key)) {
      this.scopes.add(key);
      if (this.scopes.size > 1) this.inlet = undefined;
      // Earlier all-idle confirmations only covered the previously known outlets.
      this.lastIdleTime.delete('station');
    }
    return key;
  }
  /** @param {number} evse @param {number} connector */
  allowsSharedMeter(evse, connector) {
    const key = scopeKey(this.protocol, evse, connector);
    return key === 'station' || (!!key && (this.scopes.size === 0 || (this.scopes.size === 1 && this.scopes.has(key))));
  }
  /** @param {string} scope @param {number} at */
  contradictAvailable(scope, at) {
    if (Number.isFinite(at) && at > (this.availableConflictAt.get(scope) || 0)) this.availableConflictAt.set(scope, at);
  }
  /** Source time of complete, explicit connector availability, or zero when unknown.
   * @param {number} sessionStart Earliest trustworthy instant in the current continuously observed session. */
  availableIdleSinceMs(sessionStart) {
    if (this.inventoryMismatch || !this.ports.size || !sessionStart ||
        (this.declared.size && this.ports.size !== this.declared.size)) return 0;
    for (const tx of this.transactions.values()) if (tx.active) return 0;
    const station = this.statuses.get(this.protocol === 'ocpp1.6' ? '1:0' : '0:0');
    if (station && station.state !== 'Available') return 0;
    let since = 0;
    const confirmedScopes = new Set();
    for (const port of this.ports) {
      const status = this.statuses.get(port);
      if (status?.state !== 'Available' || !status.availableAt || status.availableAt < sessionStart) return 0;
      const [evse, connector] = port.split(':').map(Number);
      const scope = scopeKey(this.protocol, evse, connector);
      const evseStatus = this.protocol !== 'ocpp1.6' && this.statuses.get(`${evse}:0`);
      if (evseStatus && evseStatus.state !== 'Available') return 0;
      if (!this.idle.has(scope) || status.availableAt <= (this.availableConflictAt.get(port) || 0) ||
          status.availableAt <= (this.availableConflictAt.get(scope) || 0) ||
          status.availableAt <= (this.availableConflictAt.get('station') || 0)) return 0;
      since = Math.max(since, status.availableAt);
      confirmedScopes.add(scope);
    }
    // OCPP 2.x can report an EVSE before revealing any physical connector on it.
    return confirmedScopes.size === this.scopes.size ? since : 0;
  }
  clearFlow(key) {
    if (this.inlet?.scope === key || key === 'station') this.inlet = undefined;
    for (const k of [key, 'station']) {
      this.phaseGroups.delete(k);
      const m = this.samples.get(k);
      if (m) for (const name of m.keys()) if (FLOW.test(name)) m.delete(name);
    }
  }
  /** @param {string} key @param {number} reportedAt */
  confirmIdle(key, reportedAt) {
    if (!this.idle.has(key)) this.clearFlow(key);
    this.idle.add(key);
    if (!Number.isFinite(reportedAt) || reportedAt <= 0 || reportedAt > Date.now()) return;
    this.lastIdleTime.set(key, Math.max(reportedAt, this.lastIdleTime.get(key) ?? 0));
    let stationAt = 0;
    for (const scope of this.scopes) {
      const idleAt = this.lastIdleTime.get(scope);
      if (idleAt === undefined || !this.idle.has(scope)) return;
      stationAt = Math.max(stationAt, idleAt);
    }
    this.lastIdleTime.set('station', stationAt);
  }
  isOlderStatus(evse, connector, observedAt) {
    return Number.isFinite(observedAt) && this.statuses.get(`${evse}:${connector}`)?.at > observedAt;
  }
  /**
   * @param {number} evse
   * @param {number} connector
   * @param {string} value
   * @param {string} [timestamp] Station-reported time of this connector status.
   * @param {number} [receivedAt] Receipt of an OCPP 1.6 frame on the current WebSocket, before deferred persistence.
   */
  status(evse, connector, value, timestamp, receivedAt) {
    const key = this.add(evse, connector);
    if (!key) return;
    const port = `${evse}:${connector}`;
    const state = String(value || '');
    const reportedAt = Date.parse(timestamp ?? '');
    const received = Date.now();
    // OCPP 1.6 permits an omitted timestamp. Only the original receipt on
    // this socket dates that status and its cutoff for delayed meter samples.
    let observedAt = reportedAt;
    if (this.protocol === 'ocpp1.6' && timestamp === undefined && typeof receivedAt === 'number' &&
        Number.isSafeInteger(receivedAt) && receivedAt > 0 && receivedAt <= received) observedAt = receivedAt;
    if (this.isOlderStatus(evse, connector, observedAt)) return;
    const at = Number.isFinite(observedAt) ? Math.min(observedAt, received) : undefined;
    const availableAt = observedAt > 0 && observedAt <= received ? observedAt : 0;
    if (state !== 'Available') this.contradictAvailable(connector === 0 ? key : port, availableAt || received);
    // Station and EVSE-wide reports cannot individually confirm the physical connectors.
    if (key === 'station' || connector === 0) { this.statuses.set(port, { state, at }); return; }
    const ports = [...this.ports].filter(p => scopeKey(this.protocol, ...p.split(':').map(Number)) === key);
    const zero = ports.length && ports.every(p => statusImpliesZero(this.protocol, p === port ? state : this.statuses.get(p)?.state));
    // A buffered idle notification still describes its connector at its own
    // timestamp. It cannot reset a later meter reading or charging report.
    // Keep an actual fault visible even when its timestamp cannot justify a
    // zero. For Available wait until newer flow evidence has been ruled out.
    if (state !== 'Available') this.statuses.set(port, { state, at });
    if (zero && Number.isFinite(observedAt)) {
      if (this.inlet?.scope === key && this.inlet.val > 0 && this.inlet.sourceAt > observedAt) return;
      const tx = this.transactions.get(key);
      if (tx?.active && tx.state === 'Charging' && tx.sourceAt > observedAt) return;
      const scopes = this.scopes.size === 1 ? [key, 'station'] : [key];
      for (const scope of scopes) {
        for (const [name, sample] of this.samples.get(scope) || []) {
          if (FLOW.test(name) && sample.val !== 0 && sample.sourceAt > observedAt) return;
        }
      }
    }
    if (state === 'Available') this.statuses.set(port, { state, at, availableAt });
    if (zero) this.confirmIdle(key, observedAt);
    else { if (this.idle.delete(key)) this.clearFlow(key); }
    // Clear vehicle-specific history on confirmed disconnection, not a pause.
    if (String(value).toLowerCase() === 'available') {
      this.samples.get(key)?.delete('socPercent');
      if (this.scopes.size === 1) this.samples.get('station')?.delete('socPercent');
    }
  }
  acceptsTransactionEvent(evt) {
    const key = scopeKey(this.protocol, Number(evt.evseId), Number(evt.connectorId));
    if (!key || key === 'station') return false;
    const previous = this.transactions.get(key);
    if (!previous) return true;
    const txId = evt.txId == null ? '' : String(evt.txId);
    if (evt.type === 'Meter') return previous.active && previous.id === txId;
    if (txId && previous.id && txId !== previous.id) {
      if (previous.active && evt.type !== 'Start') return false;
      // A delayed Started from an earlier vehicle cannot take over the outlet.
      const sourceAt = Date.parse(evt.ts);
      if (Number.isFinite(sourceAt) && sourceAt < previous.sourceAt) return false;
    }
    const seq = evt.seqNo == null ? undefined : Number(evt.seqNo);
    if (previous.id === txId && Number.isFinite(seq) && Number.isFinite(previous.seq) && seq <= previous.seq) return false;
    if (!previous.active && txId && previous.id === txId && evt.type === 'Update') return false;
    return true;
  }
  transaction(evt) {
    if (!this.acceptsTransactionEvent(evt)) return;
    const key = this.add(Number(evt.evseId), Number(evt.connectorId));
    const previous = this.transactions.get(key);
    const txId = evt.txId == null ? '' : String(evt.txId);
    const seq = evt.seqNo == null ? undefined : Number(evt.seqNo);
    const sourceAt = Date.parse(evt.ts);
    const received = Date.now();
    this.contradictAvailable(key, sourceAt > 0 && sourceAt <= received ? sourceAt : received);
    const active = evt.type !== 'Stop';
    // OCPP 2.x may omit chargingState. Only the same live transaction can
    // retain its earlier report of charging or a pause by the vehicle.
    const previousState = previous?.active && txId && previous.id === txId ? previous.state : '';
    const chargingState = evt.chargingState === undefined ? previousState : String(evt.chargingState);
    let phaseReport = previous?.active && txId && previous.id === txId ? previous.phaseReport : undefined;
    const reportedAt = evt.phaseReportedAt;
    if (active && txId && this.protocol !== 'ocpp1.6' && Number.isInteger(evt.numberOfPhasesUsed) &&
        evt.numberOfPhasesUsed >= 1 && evt.numberOfPhasesUsed <= 3 && Number.isFinite(reportedAt) &&
        reportedAt > 0 && reportedAt <= Date.now() && (!phaseReport || reportedAt >= phaseReport.at)) {
      phaseReport = { count: evt.numberOfPhasesUsed, at: reportedAt, connectorId: evt.connectorId || 0 };
    }
    const lastSourceAt = previous?.id === txId ? previous.sourceAt : undefined;
    this.transactions.set(key, { id: txId, active, state: chargingState, seq, phaseReport: active ? phaseReport : undefined,
      sourceAt: Number.isFinite(sourceAt) && sourceAt <= Date.now() ? Math.max(lastSourceAt || 0, sourceAt) : lastSourceAt });
    if (evt.type === 'Start' && previous?.id !== txId) { this.clearFlow(key); this.samples.get(key)?.delete('socPercent'); this.samples.get('station')?.delete('socPercent'); }
    if (evt.type === 'Stop' || chargingStateImpliesZero(chargingState)) {
      // Omitted chargingState can preserve a known pause, but does not date a
      // new idle confirmation for rejecting a subsequent delayed meter sample.
      this.confirmIdle(key, evt.type === 'Stop' || chargingStateImpliesZero(evt.chargingState) ? sourceAt : NaN);
    } else { if (this.idle.delete(key)) this.clearFlow(key); }
  }
  phaseReport(evse, connector, txId) {
    const tx = this.transactions.get(scopeKey(this.protocol, evse, connector));
    if (!tx?.active || !tx.phaseReport || (txId && tx.id !== txId)) return undefined;
    if (connector > 0 && tx.phaseReport.connectorId > 0 && connector !== tx.phaseReport.connectorId) return undefined;
    return tx.phaseReport;
  }
  /**
   * Only the latest device timestamp per flow quantity is buffered. At most
   * five meter locations and three phases per location can occupy each group.
   * @param {string} scope
   * @param {string} total
   * @param {string} name
   * @param {StoredSample} sample
   * @param {number} required
   * @returns {StoredSample | undefined}
   */
  completePhaseSet(scope, total, name, sample, required) {
    let quantities = this.phaseGroups.get(scope);
    if (!quantities) {
      quantities = new Map();
      this.phaseGroups.set(scope, quantities);
    }
    let group = quantities.get(total);
    if (!group || sample.deviceTime > group.time) {
      group = { time: sample.deviceTime, meters: new Map() };
      quantities.set(total, group);
    }
    if (sample.deviceTime !== group.time) return;
    let phases = group.meters.get(sample.location);
    if (!phases) {
      phases = new Map();
      group.meters.set(sample.location, phases);
    }
    if (!storeMeterValue(phases, name, sample) || phases.size < required) return;
    const meters = [...phases.values()];
    const quantity = total.startsWith('current') ? 'Current.Import' : 'Power.Active.Import';
    const val = aggregatePhaseValues(quantity, meters.map(p => p.val));
    if (typeof val === 'number' && Number.isFinite(val)) return { ...sample, val, derived: true,
      sourceAt: Math.min(...meters.map(p => p.sourceAt)), at: Math.min(...meters.map(p => p.at)) };
  }
  /**
   * @param {number} evse
   * @param {number} connector
   * @param {Record<string, import('./meter-types').IncomingSample>} values
   * @param {number} at Local receipt time in milliseconds.
   * @param {number} sourceAt Source sample time in milliseconds.
   * @param {import('./meter-types').PhaseCandidates} [phaseCandidates]
   */
  meter(evse, connector, values, at, sourceAt, phaseCandidates) {
    const key = this.add(evse, connector);
    if (!key) return;
    let map = this.samples.get(key);
    if (!map) {
      map = new Map();
      this.samples.set(key, map);
    }
    const multipleMeters = key !== 'station' && this.scopes.size > 1;
    const idleAt = this.lastIdleTime.get(key) ?? 0;
    const inlet = values?.inletPowerW;
    if (this.protocol === 'ocpp1.6' && connector > 0 && !this.inventoryMismatch &&
        this.ports.size === 1 && this.scopes.size === 1 && inlet?.location === 'Inlet' &&
        Number.isFinite(inlet.val) && inlet.val >= 0 && typeof inlet.deviceTime === 'number' &&
        Number.isSafeInteger(inlet.deviceTime) && inlet.deviceTime > idleAt &&
        inlet.deviceTime > (this.inlet?.deviceTime ?? 0)) {
      this.inlet = { scope: key, val: inlet.val, at, sourceAt: Math.min(at, inlet.deviceTime),
        deviceTime: inlet.deviceTime, location: 'Inlet', category: 'realtime', derived: false };
      if (inlet.val > 0) {
        this.contradictAvailable(key, this.inlet.sourceAt);
        this.idle.delete(key);
      }
    }
    for (const { total, time, required, points } of phaseCandidates?.values() || []) {
      if (time < idleAt) continue;
      for (const { name, val, location } of points) {
        if (multipleMeters && sharedMeter(location)) continue;
        const sum = this.completePhaseSet(key, total, name, {
          val, location, category: 'realtime', deviceTime: time, sourceAt: Math.min(at, time), at, derived: false,
        }, required);
        if (sum) storeMeterValue(map, total, sum);
      }
    }
    for (const [name, item] of Object.entries(values || {})) {
      if (!isManaged(name) || !Number.isFinite(item.val)) continue;
      const source = item.sourceAt || sourceAt || at;
      const deviceTime = item.deviceTime ?? source;
      if (FLOW.test(name) && deviceTime < idleAt) continue;
      const location = item.location ?? 'Outlet';
      if ((FLOW.test(name) || ENERGY.test(name)) && multipleMeters && sharedMeter(location)) continue;
      const sample = { val: item.val, at, sourceAt: source, deviceTime,
        category: item.category, location, derived: item.derived === true };
      if (!storeMeterValue(map, name, sample)) continue;
      if (FLOW.test(name) && Math.abs(item.val) > 1e-9) {
        this.contradictAvailable(key, source);
        // A shared station meter can carry the load of the other occupied
        // outlet. Only a contradiction with every outlet idle revokes them.
        if (key !== 'station') this.idle.delete(key);
        else if (this.idle.size === this.scopes.size) this.idle.clear();
      }
    }
  }
  /**
   * @param {number} now
   * @param {number} ttl
   * @param {number} socTtl
   * @param {boolean} [allowIdleZero]
   */
  snapshot(now, ttl, socTtl, allowIdleZero = true) {
    const scopes = [...this.scopes];
    const soleOutlet = scopes.length === 1 && this.ports.size === 1 ? scopes[0] : undefined;
    /** @param {string} scope @param {string} name */
    const onlineSample = (scope, name) => {
      const v = this.samples.get(scope)?.get(name);
      // An observed single outlet may subsequently reveal a second EVSE. A
      // body/inlet reading could belong to one physical meter shared by both.
      if (scope !== 'station' && scopes.length > 1 && (FLOW.test(name) || ENERGY.test(name)) && sharedMeter(v?.location)) return undefined;
      const age = name === 'socPercent' ? socTtl : ttl;
      return v && (ENERGY.test(name) || (now - v.at <= age && now - v.sourceAt <= age)) ? v : undefined;
    };
    const names = new Set(['powerW', 'powerExportW', 'currentA', 'currentExportA', 'energyWh', 'energyKWh', 'socPercent']);
    for (const m of this.samples.values()) for (const name of m.keys()) names.add(name);
    /** @type {Record<string, Pick<StoredSample, 'val'|'at'|'sourceAt'|'category'> & {source: string}>} */
    const result = {};
    for (const name of names) {
      if (this.inventoryMismatch) continue;
      const direct = onlineSample('station', name);
      if (name === 'socPercent' && scopes.length > 1) continue;
      if (direct) {
        // A station can alternate between scope zero and its only outlet.
        // Compare complete measurements, never the synthetic idle zero below.
        const outlet = name === 'powerW' && soleOutlet && !this.idle.has(soleOutlet)
          ? onlineSample(soleOutlet, name) : undefined;
        result[name] = outlet?.category === 'realtime' && outlet.sourceAt > direct.sourceAt && outlet.deviceTime > direct.deviceTime
          ? { ...outlet, source: 'single-outlet' } : { ...direct, source: 'station-meter' };
        continue;
      }
      if (!scopes.length) continue;
      // Without phase topology a multi-port maximum phase current cannot be derived from per-port maxima.
      if (scopes.length > 1 && /^(?:currentA|currentExportA)$/.test(name)) continue;
      const values = scopes.map(key => {
        const v = onlineSample(key, name);
        if (allowIdleZero && FLOW.test(name) && this.idle.has(key)) return { val: 0, at: now, sourceAt: now, category: 'safeZero' };
        return v;
      });
      const first = values[0];
      if (!first || !values.every(v => v !== undefined)) continue;
      result[name] = { val: values.reduce((sum, v) => sum + v.val, 0), at: Math.min(...values.map(v => v.at)),
        sourceAt: Math.min(...values.map(v => v.sourceAt)), category: values.every(v => v.category === 'safeZero') ? 'safeZero' : first.category === 'safeZero' ? 'realtime' : first.category,
        source: scopes.length === 1 ? 'single-outlet' : 'sum-of-outlets' };
    }
    // OCPP 1.6 stations can label their only meter Inlet on connector 1.
    // Use that physical reading once. A direct meter wins within the same
    // sample cycle, but must not pin the display to an earlier charging level.
    const input = this.inlet;
    const measured = result.powerW;
    if (input && soleOutlet === input.scope && !this.inventoryMismatch && !this.idle.has(soleOutlet) &&
        now - input.at <= ttl && now - input.sourceAt <= ttl &&
        (!measured || input.sourceAt - measured.sourceAt >= chargingMeterPeriodMs)) {
      result.powerW = { val: input.val, at: input.at, sourceAt: input.sourceAt,
        category: input.category, source: 'single-inlet' };
    }
    const activeTransactions = [...this.transactions.values()].filter(transaction => transaction.active);
    return { result, connectorCount: this.ports.size, evseCount: scopes.length, topologySource: this.inventoryMismatch ? 'inventory-mismatch' : this.declared.size ? 'commissioned' : 'observed',
      status: preferredStatus([...this.statuses.values()].map(item => item.state)), active: activeTransactions.length > 0,
      chargingState: activeTransactions.length ? preferredStatus(activeTransactions.map(transaction => transaction.state)) : (this.transactions.size ? 'Idle' : ''),
      allIdle: scopes.length > 0 && scopes.every(k => this.idle.has(k)) };
  }
}
function normalizeEosLimit(value, unit, phases, config = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Invalid charging limit');
  if (!['A','W'].includes(unit) || !Number.isInteger(phases) || phases < 1 || phases > 3) throw new Error('Invalid unit or phase count');
  const automaticMinimum = config.minimumChargingCurrentA === 0;
  const minA = automaticMinimum ? 6 : (config.minimumChargingCurrentA ?? 6);
  // W is a hard ceiling, including for DC. No AC-voltage approximation.
  const voltage = Math.max(253, Number(config.maximumPhaseVoltageV) || 253);
  // The native chargeLimit DP is ALWAYS watts. An AC station needing amperes
  // uses a conservative voltage ceiling and the configured maximum phase count.
  // Floor, never round upwards. This assumes the commissioned AC topology.
  const amp = Math.floor(value / (voltage * phases) * 10) / 10;
  const effectiveLimit = unit === 'A' ? (amp < minA ? 0 : amp) : value;
  const effectiveLimitW = unit === 'A' ? effectiveLimit * voltage * phases : effectiveLimit;
  let reason = unit === 'A' ? 'watt-to-ampere-conservative' : 'accepted';
  if (value === 0) reason = 'explicit-zero-ceiling';
  else if (unit === 'A' && effectiveLimit === 0) {
    reason = automaticMinimum ? 'below-automatic-ac-minimum-paused' : 'below-minimum-current-paused';
  }
  return { requestedLimit: value, effectiveLimit, effectiveLimitW, rateUnit: unit, phases, action: 'set', reason };
}
function shouldSendLimit(previous, next, config = {}) {
  if (!previous || previous.action !== 'set' || previous.rateUnit !== next.rateUnit || previous.phases !== next.phases) return true;
  if (next.effectiveLimit < previous.effectiveLimit) return true;
  if (next.effectiveLimit === previous.effectiveLimit) return false;
  const db = next.rateUnit === 'A' ? Number(config.smartChargingDeadbandA ?? 0.2) : Number(config.smartChargingDeadbandW ?? 100);
  return next.effectiveLimit - previous.effectiveLimit >= Math.max(0, Number.isFinite(db) ? db : 0) || previous.effectiveLimit === 0;
}
module.exports = { StationTelemetry, isManaged, normalizeEosLimit, shouldSendLimit, scopeKey };
