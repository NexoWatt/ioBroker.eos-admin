'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  ELECTRICAL_LOCATIONS,
  measurementDefinition,
  canonicalMeasurand,
  canonicalPhase,
  canonicalUnitForMeasurand,
  aggregatePhaseValues,
} = require('./compact');
const { selectElectricalReadings } = require('./meter-selection');
const { isManaged } = require('./eos-contract');

// Shared helpers for all OCPP versions.

// SI prefixes are case sensitive (mW and MW differ by nine orders of magnitude).
/** @type {Record<string, readonly [string, number]>} */
const UNIT_CONVERSIONS = {
    '1': ['', 1],
    mW: ['W', 0.001],
    MW: ['W', 1000000],
    mA: ['A', 0.001],
    mV: ['V', 0.001],
    mWh: ['Wh', 0.001],
    MWh: ['Wh', 1000000],
    kWh: ['Wh', 1000],
    kW: ['W', 1000],
    kVA: ['VA', 1000],
    kVAh: ['VAh', 1000],
    kvar: ['var', 1000],
    kvarh: ['varh', 1000],
    Percent: ['%', 1],
    Celcius: ['°C', 1],
    Celsius: ['°C', 1],
};
/** @param {number} value @param {string} unit @param {string} [measurand] */
function baseUnit(value, unit, measurand) {
  if (measurand === 'Power.Factor' && (unit === 'Percent' || unit === '%')) return { val: value / 100, unit: '' };
  if (unit === 'Fahrenheit' || unit === '°F') return { val: (value - 32) * 5 / 9, unit: '°C' };
  if (unit === 'K') return { val: value - 273.15, unit: '°C' };
  const conversion = Object.hasOwn(UNIT_CONVERSIONS, unit) ? UNIT_CONVERSIONS[unit] : undefined;
  if (conversion) return { val: value * conversion[1], unit: conversion[0] };
  return { val: value, unit };
}

function normalizeKey(measurand, phase, location, context) {
  const parts = [canonicalMeasurand(measurand) || 'Reading'];
  const normalizedPhase = canonicalPhase(phase);
  if (normalizedPhase) parts.push(normalizedPhase);
  if (location && location !== 'Body') parts.push(location);
  if (context && context !== 'Sample.Periodic') parts.push(context);
  // Dots in an ioBroker object id create additional folders. Keep every
  // protocol-specific metric flat and use underscores instead.
  return parts.join('_')
    .replace(/[^a-z0-9_-]+/gi, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Reading';
}

const AGGREGATES = {
  'Energy.Active.Export.Register': 'Energy_Active_Export_Register',
  'Energy.Active.Import.Register': 'Energy_Active_Import_Register',
  'Energy.Reactive.Export.Register': 'Energy_Reactive_Export_Register',
  'Energy.Reactive.Import.Register': 'Energy_Reactive_Import_Register',
  'Energy.Active.Export.Interval': 'Energy_Active_Export_Interval',
  'Energy.Active.Import.Interval': 'Energy_Active_Import_Interval',
  'Energy.Reactive.Export.Interval': 'Energy_Reactive_Export_Interval',
  'Energy.Reactive.Import.Interval': 'Energy_Reactive_Import_Interval',
  'Power.Active.Export': 'Power_Active_Export',
  'Power.Active.Import': 'Power_Active_Import',
  'Power.Offered': 'Power_Offered',
  'Current.Import': 'Current_Import',
  'Current.Export': 'Current_Export',
  Voltage: 'Voltage',
  Frequency: 'Frequency',
  Temperature: 'Temperature',
  SoC: 'SoC',
};

function _readSchemaDirectory(directory) {
  if (!directory || !fs.existsSync(directory)) return [];
  const result = [];
  for (const file of fs.readdirSync(directory).filter((name) => name.endsWith('.json')).sort()) {
    try {
      const schema = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
      if (schema && typeof schema === 'object') {
        if (!schema.$id) schema.$id = `urn:${path.basename(file, '.json')}`;
        result.push(schema);
      }
    } catch (e) {
      // Ignore a broken optional dependency schema and continue with explicit handlers.
    }
  }
  return result;
}

function _loadInstalledOcpp16Schemas() {
  const roots = new Set();
  try { roots.add(path.dirname(require.resolve('ocpp-rpc/package.json'))); } catch (e) { /* package exports may hide package.json */ }
  try {
    let current = path.dirname(require.resolve('ocpp-rpc'));
    for (let i = 0; i < 4; i++) {
      roots.add(current);
      current = path.dirname(current);
    }
  } catch (e) {
    // Dependency may not be installed while running dependency-free core tests.
  }

  for (const root of roots) {
    const schemas = _readSchemaDirectory(path.join(root, 'schemas', 'openchargealliance', 'ocpp1.6'));
    if (schemas.length) return schemas;
  }
  return [];
}

function _loadSchemas(protocol) {
  // Prefer official schema bundles generated from the local OCA archives.
  try {
    if (protocol === 'ocpp2.0.1') return require('./schemas/ocpp2_0_1_official.json');
    if (protocol === 'ocpp2.1') return require('./schemas/ocpp2_1_official.json');
  } catch (e) {
    // Fall through to the schemas supplied by ocpp-rpc.
  }

  if (protocol === 'ocpp1.6') {
    const currentLayout = _loadInstalledOcpp16Schemas();
    if (currentLayout.length) return currentLayout;
  }

  // Compatibility with older ocpp-rpc package layouts.
  const legacyModules = {
    'ocpp1.6': ['ocpp-rpc/lib/schemas/ocpp1_6.json', 'ocpp-rpc/lib/schemas/ocpp1.6.json'],
    'ocpp2.0.1': ['ocpp-rpc/lib/schemas/ocpp2_0_1.json'],
    'ocpp2.1': ['ocpp-rpc/lib/schemas/ocpp2_1.json'],
  };
  for (const moduleId of legacyModules[protocol] || []) {
    try {
      const schemas = require(moduleId);
      if (Array.isArray(schemas)) return schemas;
    } catch (e) {
      // Try the next known layout.
    }
  }
  // Missing schemas only limits generic catch-all responses; explicit handlers remain active.
  return [];
}

function _parseSchemaId(id) {
  if (typeof id !== 'string' || !id) return null;
  // ocpp-rpc legacy style: urn:Action.req / urn:Action.conf
  let m = id.match(/^urn:([A-Za-z0-9_]+)\.(req|conf)$/);
  if (m) return { action: m[1], kind: m[2] === 'req' ? 'Request' : 'Response' };

  // ocpp-rpc 2.1 style: urn:ActionRequest / urn:ActionResponse
  m = id.match(/^urn:([A-Za-z0-9_]+)(Request|Response)$/);
  if (m) return { action: m[1], kind: m[2] };

  // official OCA schemas: urn:OCPP:...:ActionRequest / ...:ActionResponse
  m = id.match(/(?:^|:)([A-Za-z0-9_]+)(Request|Response)$/);
  if (m) return { action: m[1], kind: m[2] };
  return null;
}

function _getAllRequestActions(protocol) {
  const schemas = _loadSchemas(protocol);
  const actions = new Set();
  for (const s of schemas) {
    const id = s && s.$id;
    const parsed = _parseSchemaId(id);
    if (parsed && parsed.kind === 'Request') actions.add(parsed.action);
  }
  return [...actions].sort();
}

function _buildResponseSchemaMap(protocol) {
  const schemas = _loadSchemas(protocol);
  const map = new Map();
  for (const s of schemas) {
    const id = s && s.$id;
    const parsed = _parseSchemaId(id);
    if (parsed && parsed.kind === 'Response') map.set(parsed.action, s);
  }
  return map;
}

function _pickEnum(values, preferFailure = false) {
  if (!Array.isArray(values) || values.length === 0) return undefined;
  const prefer = preferFailure
    ? ['NotSupported', 'NotImplemented', 'Rejected', 'Failed', 'Unknown', 'Unavailable']
    : ['Accepted', 'OK', 'AcceptedOffline', 'Available'];
  for (const p of prefer) if (values.includes(p)) return p;
  return values[0];
}

function _patternExample(pattern) {
  if (typeof pattern !== 'string' || !pattern.length) return '0';
  // common: hex with fixed length
  let m = pattern.match(/^\^\[0-9A-Fa-f\]\{(\d+)\}\$?$/);
  if (m) return 'A'.repeat(Number(m[1]));
  m = pattern.match(/^\^\[0-9a-fA-F\]\{(\d+)\}\$?$/);
  if (m) return 'A'.repeat(Number(m[1]));
  // common: digits fixed length
  m = pattern.match(/^\^\[0-9\]\{(\d+)\}\$?$/);
  if (m) return '0'.repeat(Number(m[1]));
  // simple UUID
  if (pattern.includes('[0-9a-fA-F]') && pattern.includes('-') && pattern.includes('{8}') && pattern.includes('{4}') && pattern.includes('{12}')) {
    return '00000000-0000-0000-0000-000000000000';
  }
  // fallback
  return '0';
}

function _numberExample(schema) {
  if (!schema || typeof schema !== 'object') return 0;
  const isInt = schema.type === 'integer';
  let v = 0;
  if (schema.minimum !== undefined) v = schema.minimum;
  if (schema.exclusiveMinimum !== undefined) v = isInt ? (schema.exclusiveMinimum + 1) : (schema.exclusiveMinimum + 0.000001);
  if (schema.maximum !== undefined) v = Math.min(v, schema.maximum);
  if (schema.exclusiveMaximum !== undefined) v = Math.min(v, isInt ? (schema.exclusiveMaximum - 1) : (schema.exclusiveMaximum - 0.000001));
  if (schema.multipleOf) {
    const m = schema.multipleOf;
    if (m !== 0) v = Math.round(v / m) * m;
  }
  if (isInt) v = Math.trunc(v);
  return v;
}

function _generateFromSchema(schema, root, options, depth, refStack) {
  if (!schema || typeof schema !== 'object') return undefined;
  if (depth > 20) return undefined;
  if (schema.$ref) {
    const ref = schema.$ref;
    if (typeof ref === 'string' && ref.startsWith('#/definitions/')) {
      const name = ref.slice('#/definitions/'.length);
      if (refStack.has(ref)) return undefined;
      const def = root && root.definitions ? root.definitions[name] : undefined;
      refStack.add(ref);
      const v = _generateFromSchema(def, root, options, depth + 1, refStack);
      refStack.delete(ref);
      return v;
    }
    return undefined;
  }
  if (schema.const !== undefined) return schema.const;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum) return _pickEnum(schema.enum, !!(options && options.preferFailure));
  if (schema.oneOf && schema.oneOf.length) return _generateFromSchema(schema.oneOf[0], root, options, depth + 1, refStack);
  if (schema.anyOf && schema.anyOf.length) return _generateFromSchema(schema.anyOf[0], root, options, depth + 1, refStack);
  if (schema.allOf && schema.allOf.length) {
    // merge objects if possible
    const parts = schema.allOf.map(s => _generateFromSchema(s, root, options, depth + 1, refStack)).filter(v => v !== undefined);
    if (parts.every(p => p && typeof p === 'object' && !Array.isArray(p))) {
      return Object.assign({}, ...parts);
    }
    return parts[0];
  }

  let t = schema.type;
  if (Array.isArray(t)) t = t[0];

  switch (t) {
    case 'object': {
      const obj = {};
      const props = schema.properties || {};
      const required = Array.isArray(schema.required) ? schema.required : [];
      for (const k of required) {
        if (Object.prototype.hasOwnProperty.call(props, k)) {
          obj[k] = _generateFromSchema(props[k], root, options, depth + 1, refStack);
        } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
          obj[k] = _generateFromSchema(schema.additionalProperties, root, options, depth + 1, refStack);
        } else {
          obj[k] = undefined;
        }
      }
      // Some schemas use minProperties without required.
      const minProps = Number(schema.minProperties || 0);
      if (minProps > 0 && Object.keys(obj).length < minProps) {
        const keys = Object.keys(props);
        for (const k of keys) {
          if (Object.keys(obj).length >= minProps) break;
          if (obj[k] === undefined) obj[k] = _generateFromSchema(props[k], root, options, depth + 1, refStack);
        }
      }
      return obj;
    }
    case 'array': {
      const min = Number(schema.minItems || 0);
      const items = schema.items || {};
      const arr = [];
      for (let i = 0; i < min; i++) arr.push(_generateFromSchema(items, root, options, depth + 1, refStack));
      return arr;
    }
    case 'string': {
      if (schema.format === 'date-time') return new Date().toISOString();
      if (schema.format === 'uri') return 'http://localhost/';
      if (schema.pattern) {
        const s = _patternExample(schema.pattern);
        if (schema.maxLength && s.length > schema.maxLength) return s.slice(0, schema.maxLength);
        if (schema.minLength && s.length < schema.minLength) return s.padEnd(schema.minLength, '0');
        return s;
      }
      const minLen = Number(schema.minLength || 0);
      const maxLen = schema.maxLength !== undefined ? Number(schema.maxLength) : undefined;
      let s = minLen > 0 ? '0'.repeat(minLen) : '0';
      if (maxLen !== undefined && s.length > maxLen) s = s.slice(0, maxLen);
      return s;
    }
    case 'integer':
    case 'number':
      return _numberExample(schema);
    case 'boolean':
      return false;
    default:
      return undefined;
  }
}

function createAutoResponder(protocol, options = {}) {
  const vendorId = options.vendorId || 'NexoWatt';
  const responseSchemas = _buildResponseSchemaMap(protocol);
  return function autoResponse(action, responseOptions = {}) {
    const schema = responseSchemas.get(action);
    if (!schema) return {};
    const generatorOptions = { vendorId, ...responseOptions };
    const res = _generateFromSchema(schema, schema, generatorOptions, 0, new Set());
    // Ensure required customData.vendorId if customData is present and empty.
    if (res && typeof res === 'object' && !Array.isArray(res) && res.customData && typeof res.customData === 'object') {
      if (!('vendorId' in res.customData)) res.customData.vendorId = vendorId;
    }
    return res || {};
  };
}

// ---- Meter / sampling utilities ----

/** @param {import('./meter-types').WireSample} sample @returns {string} */
function _readMeasurand(sample) {
  if (sample && sample.measurand) return canonicalMeasurand(sample.measurand);
  // OCPP 1.6, 2.0.1 and 2.1 all define an omitted SampledValue measurand as
  // Energy.Active.Import.Register.
  return 'Energy.Active.Import.Register';
}

/** @param {import('./meter-types').WireSample} sample @param {string} protocol @param {string} measurand */
function _readUnitAndMultiplier(sample, protocol, measurand) {
  if (!sample || typeof sample !== 'object') return { unit: '', multiplier: 0, explicitUnit: false };
  const uom = protocol === 'ocpp1.6' ? {} : (sample.unitOfMeasure || {});
  const explicitUnit = uom.unit ?? sample.unit;
  const canonicalUnit = canonicalUnitForMeasurand(measurand);
  // A few real stations omit the unit even though they explicitly provide a
  // power/current measurand. Treating such a value as Wh creates a wrong DP and
  // can destabilize load management. Only a fully omitted SampledValue keeps
  // the protocol default Energy.Active.Import.Register in Wh.
  const unit = explicitUnit ?? canonicalUnit ?? 'Wh';
  const rawMultiplier = (protocol === 'ocpp1.6' ? sample.multiplier : uom.multiplier ?? sample.multiplier) ?? 0;
  const multiplier = typeof rawMultiplier === 'number' || (typeof rawMultiplier === 'string' && /^[+-]?\d+$/.test(rawMultiplier.trim()))
    ? Number(rawMultiplier) : NaN;
  return {
    unit,
    explicitUnit: !!explicitUnit,
    multiplier,
  };
}

/** @param {import('./meter-types').WireSample} sample @param {number} multiplier */
function _readNumericValue(sample, multiplier) {
  // In 1.6 a SignedData string is an encoded envelope, even when it contains only digits.
  if (sample?.format && sample.format !== 'Raw') return undefined;
  const raw = sample?.value;
  if (typeof raw !== 'number' && !(typeof raw === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()))) return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isSafeInteger(multiplier)) return undefined;
  const val = num * Math.pow(10, multiplier);
  return Number.isFinite(val) ? val : undefined;
}

/** @param {unknown} meterValueArray @param {string} protocol */
function extractEnergyImportRegisterWh(meterValueArray, protocol) {
  const arr = Array.isArray(meterValueArray) ? meterValueArray : [];
  for (const mv of arr) {
    const samples = Array.isArray(mv?.sampledValue) ? mv.sampledValue : [];
    for (const sv of samples) {
      const meas = _readMeasurand(sv);
      if (meas === 'Energy.Active.Import.Register' && !sv?.phase) {
        const { unit: rawUnit, multiplier } = _readUnitAndMultiplier(sv, protocol, meas);
        const rawVal = _readNumericValue(sv, multiplier);
        if (rawVal === undefined) continue;
        const conv = baseUnit(rawVal, rawUnit);
        // We store energy in Wh.
        if (conv.unit === 'Wh' && Number.isFinite(conv.val) && conv.val >= 0) return conv.val;
      }
    }
  }
  return undefined;
}

async function _writeState(ctx, id, val, category = 'realtime') {
  if (ctx && typeof ctx.setStateFreshAsync === 'function') {
    return ctx.setStateFreshAsync(id, val, true, category);
  }
  if (ctx && typeof ctx.setStateChangedAsync === 'function') {
    return ctx.setStateChangedAsync(id, val, true);
  }
}

function _metricCategory(measurand, unit) {
  const name = String(measurand || '');
  if (name === 'SoC') return 'soc';
  if (String(unit || '') === 'Wh' || name.toLowerCase().includes('energy')) return 'counter';
  return 'realtime';
}

// OCPP's omitted location is Outlet. A meter inside the body of the addressed
// station/EVSE can report actual power too. Its values must not be added to an
// outlet meter for the same scope. Connector-addressed 1.6 input power is
// selected separately so it is never added to an outlet or a phase total.
const ELECTRICAL_MEASURAND = /^(?:Power\.Active\.(?:Import|Export|Net)|Current\.(?:Import|Export)|Energy\.Active\.(?:Import|Export)\.Register)$/;

/** Select the newest usable reading per measurand within this connector/EVSE call.
 * Keep phase sets together at their actual sample time. Non-contract vendor metrics
 * keep their existing newest-frame behavior. One batch produces one station snapshot.
 * @param {import('./meter-types').WireFrame[]} supplied
 * @param {string} protocol @param {boolean} scoped @param {boolean} allowInlet @param {boolean} allowShared
 * @param {number} receiveTime @param {number} maxAge
 * @param {import('./meter-types').PhaseReport | undefined} phaseReport
 * @param {import('./meter-types').PhaseCandidates} phaseCandidates
 * @param {{ time: number, watts: number | undefined } | undefined} reportedInlet */
function meterRecords(supplied, protocol, scoped, allowInlet, allowShared, receiveTime, maxAge, phaseReport, phaseCandidates, reportedInlet) {
  const records = [];
  const latest = new Map();
  const electrical = new Map();
  const outletQuantities = allowShared ? undefined : new Set();
  let newestFrame = -Infinity;
  for (const frame of supplied) {
    const time = Date.parse(frame?.timestamp);
    if (scoped && (!Number.isFinite(time) || time > receiveTime + 30000 || receiveTime - time > maxAge)) continue;
    if (!Array.isArray(frame?.sampledValue)) continue;
    /** @type {import('./meter-types').MeterReading[]} */
    const readings = [];
    for (const sample of frame.sampledValue) {
      const measurand = _readMeasurand(sample);
      const { unit, multiplier } = _readUnitAndMultiplier(sample, protocol, measurand);
      const raw = _readNumericValue(sample, multiplier);
      if (raw === undefined) continue;
      const conv = baseUnit(raw, unit, measurand);
      const definition = measurementDefinition(measurand, sample.phase);
      if (!Number.isFinite(conv.val) || (definition.unit !== undefined && conv.unit !== definition.unit)) continue;
      if (measurand === 'SoC' && (conv.val < 0 || conv.val > 100)) continue;
      const compactKey = scoped && definition.key;
      const key = scoped && isManaged(compactKey) ? compactKey : undefined;
      // The location filter also applies to optional detail fields outside the aggregate.
      let group;
      if (scoped && ELECTRICAL_MEASURAND.test(measurand)) {
        const location = sample.location ?? 'Outlet';
        const rank = ELECTRICAL_LOCATIONS.indexOf(location);
        // A 1.6 station may identify its input meter with a positive connector
        // number. Only an unambiguous whole-meter import can supply powerW.
        if (reportedInlet && location === 'Inlet' && measurand === 'Power.Active.Import' &&
            sample.phase === undefined && conv.val >= 0) {
          if (time > reportedInlet.time) {
            reportedInlet.time = time;
            reportedInlet.watts = conv.val;
          } else if (time === reportedInlet.time && reportedInlet.watts !== conv.val) {
            reportedInlet.watts = undefined;
          }
        }
        if (rank < 0 || (!allowInlet && sample.location === 'Inlet')) continue;
        if (outletQuantities && location !== 'Body' && location !== 'Inlet') outletQuantities.add(measurand);
        const scope = time + ':' + measurand;
        if (!electrical.has(scope)) electrical.set(scope, new Map());
        const locations = electrical.get(scope);
        if (!locations.has(rank)) locations.set(rank, { time, measurand, rank, location, readings, phases: new Map(), hasTotal: false });
        group = locations.get(rank);
        const phase = canonicalPhase(sample.phase);
        if (!phase) group.hasTotal = true;
        else if (/^L[123]$/.test(phase)) group.phases.set(phase, conv.val);
      }
      readings.push({ sample, measurand, conv, key, group, derived: false });
    }
    records.push({ timestamp: frame.timestamp, time, readings });
    if (time > newestFrame) newestFrame = time;
  }
  if (!scoped) return records;
  // On a multi-outlet station, a shared body or inlet meter is ineligible for a
  // single outlet. Exclude it before it can displace an outlet reading,
  // including phased readings in a different frame of this call. With only
  // a body report, retain the usual receipt and connector discovery path;
  // StationTelemetry independently enforces the scope when publishing.
  if (outletQuantities?.size) {
    for (const locations of electrical.values()) {
      for (const [rank, group] of locations) {
        if ((group.location === 'Body' || group.location === 'Inlet') && outletQuantities.has(group.measurand)) locations.delete(rank);
      }
    }
  }
  selectElectricalReadings(electrical, phaseReport, receiveTime, maxAge, phaseCandidates);
  for (const record of records) {
    for (const { key, group } of record.readings) {
      if (key && (!group || group.selected) && record.time > (latest.get(key) ?? -Infinity)) latest.set(key, record.time);
    }
  }
  for (const record of records) {
    record.readings = record.readings.filter(reading =>
      (!reading.group || reading.group.selected) && record.time === (reading.key ? latest.get(reading.key) : newestFrame));
  }
  return records.filter(record => record.readings.length).sort((a, b) => a.time - b.time);
}

/** @param {object} [sourceClient] Original RPC client that sent this meter frame. */
async function applyMeterValues(ctx, identity, evseId, connectorId, meterValueArray, protocol, phaseEvent, sourceClient) {
  if (!ctx || (!ctx.setStateFreshAsync && !ctx.setStateChangedAsync) || !ctx.states) return;
  const id = identity;
  const scoped = typeof ctx.runtime?.publishScopedMeter === 'function';
  // The station identity survives a socket replacement. Keep the sender from
  // the handler across queueing and asynchronous ioBroker object creation.
  const reportingClient = sourceClient ?? ctx.runtime?.getClient?.(id);
  const sessionCurrent = () => typeof ctx.runtime?.getClient !== 'function'
    || (!!reportingClient && ctx.runtime.getClient(id) === reportingClient);
  if (!sessionCurrent()) return;
  const receiveTime = Date.now();
  const maxAge = Math.max(15, Number(ctx.config?.telemetryMaxAgeSec) || 90) * 1000;
  let phaseReport = ctx.runtime?.getMeterPhaseReport?.(id, evseId, connectorId, phaseEvent?.txId);
  if (phaseEvent?.txId && Number.isInteger(phaseEvent.count) && phaseEvent.count >= 1 && phaseEvent.count <= 3 &&
      Number.isFinite(phaseEvent.at) && phaseEvent.at > 0 && phaseEvent.at <= receiveTime &&
      (!phaseReport || phaseEvent.at >= phaseReport.at)) phaseReport = phaseEvent;
  const supplied = Array.isArray(meterValueArray) ? meterValueArray : [];
  const phaseCandidates = new Map();
  const allowShared = ctx.runtime?.allowsSharedMeter?.(id, evseId, connectorId) !== false;
  /** @type {{ time: number, watts: number | undefined } | undefined} */
  const reportedInlet = scoped && protocol === 'ocpp1.6' && Number.isSafeInteger(connectorId) && connectorId > 0
    ? { time: -Infinity, watts: undefined } : undefined;
  const arr = meterRecords(supplied, protocol, scoped, evseId === 0 || connectorId === 0, allowShared, receiveTime, maxAge, phaseReport, phaseCandidates, reportedInlet);
  if (scoped && !arr.length && reportedInlet?.watts === undefined) return;
  const values = {};
  let sourceAt = receiveTime;
  let sampleLocation;
  let derivedValue;
  let deviceTime;
  if (scoped) {
    const original = ctx;
    const prefix = `${id}.measurements.`;
    ctx = { ...original, setStateFreshAsync: async (stateId, val, ack, category) => {
      if (!sessionCurrent()) return;
      if (stateId.startsWith(prefix) && isManaged(stateId.slice(prefix.length))) {
        values[stateId.slice(prefix.length)] = { val, category, sourceAt, deviceTime, location: sampleLocation, derived: derivedValue }; return;
      }
      if (original.setStateFreshAsync) {
        const measuredAt = ['realtime', 'counter', 'soc'].includes(category) ? sourceAt : undefined;
        return original.setStateFreshAsync(stateId, val, ack, category, measuredAt);
      }
      return original.setStateChangedAsync(stateId, val, ack);
    } };
  }
  let connectorBase;
  if (typeof ctx.states.ensureConnectorStructure === 'function') {
    connectorBase = await ctx.states.ensureConnectorStructure(id, evseId, connectorId);
  } else if (typeof ctx.states.connectorBase === 'function') {
    connectorBase = ctx.states.connectorBase(id, evseId, connectorId);
  }

  const phasesSeen = new Set();
  const phaseTotals = new Map(); // measurand -> {unit, values: Map(phase,value)}
  const totalSeen = new Set();
  let latestTs = '';
  let latestTsMs = 0;
  let validSampleCount = 0;
  let flowSampleCount = 0;
  let nonZeroActualFlowSampleCount = 0;
  let activeImportPowerSampleCount = 0;
  let activeExportPowerSampleCount = 0;
  let currentSampleCount = 0;
  let socSampleCount = 0;
  let latestSocTs = '';
  const receivedAt = Date.now();

  const ensureMeasurement = async (measurand, phase, unit) => {
    const definition = measurementDefinition(measurand, phase);
    if (typeof ctx.states.ensureMeasurementState === 'function') {
      return { id: await ctx.states.ensureMeasurementState(id, definition.key, unit || definition.unit, definition), definition };
    }
    const aggName = AGGREGATES[String(measurand)];
    if (!aggName || typeof ctx.states.ensureAggState !== 'function') return { id: undefined, definition };
    const phaseKey = phase ? String(phase).replace(/[^A-Za-z0-9]+/g, '') : '';
    return { id: await ctx.states.ensureAggState(id, phaseKey ? `${aggName}_${phaseKey}` : aggName, unit), definition };
  };

  for (const mv of arr) {
    const ts = mv.timestamp || new Date().toISOString();
    if (scoped) {
      deviceTime = mv.time;
      sourceAt = Math.min(receiveTime, deviceTime);
    }
    const parsedTs = Date.parse(ts);
    if (Number.isFinite(parsedTs) && parsedTs >= latestTsMs) {
      latestTsMs = parsedTs;
      latestTs = ts;
    } else if (!latestTs) {
      latestTs = ts;
    }
    if (connectorBase && (!scoped || mv === arr.at(-1))) {
      const connectorTsId = connectorBase.endsWith('.meter') ? `${connectorBase}.lastTs` : `${connectorBase}.lastUpdate`;
      await _writeState(ctx, connectorTsId, ts, 'status');
    }
    if (typeof ctx.states.ensureMeasurementState === 'function' && (!scoped || mv === arr.at(-1))) {
      const stationTsId = await ctx.states.ensureTextMeasurementState(id, 'lastUpdate', 'Letzte Messwertaktualisierung', 'value.time');
      await _writeState(ctx, stationTsId, ts, 'status');
    }

    for (const { sample: sv, measurand, conv, derived } of mv.readings) {
      sampleLocation = sv.location ?? 'Outlet';
      derivedValue = derived === true;
      validSampleCount++;
      const measurandName = String(measurand);
      if (/^(?:Power\.(?:Active|Reactive)\.(?:Import|Export)|Current\.(?:Import|Export))$/.test(measurandName)) {
        flowSampleCount++;
        if (Math.abs(conv.val) > 1e-9) nonZeroActualFlowSampleCount++;
      }
      if (measurandName === 'Power.Active.Import') activeImportPowerSampleCount++;
      if (measurandName === 'Power.Active.Export') activeExportPowerSampleCount++;
      if (/^Current\.(?:Import|Export)$/.test(measurandName)) currentSampleCount++;
      if (measurandName === 'SoC') {
        socSampleCount++;
        latestSocTs = ts;
      }

      const unit = conv.unit;
      const category = _metricCategory(measurand, unit);
      const phase = sv && sv.phase;
      const { id: measurementId, definition } = await ensureMeasurement(measurandName, phase, unit);
      if (measurementId) await _writeState(ctx, measurementId, conv.val, category);

      if (unit === 'Wh' && String(measurand).toLowerCase().includes('energy')) {
        let kwhId;
        if (typeof ctx.states.ensureMeasurementState === 'function' && definition.kwhKey) {
          kwhId = await ctx.states.ensureMeasurementState(id, definition.kwhKey, 'kWh', {
            ...definition,
            key: definition.kwhKey,
            kwhKey: undefined,
            unit: 'kWh',
          });
        } else if (typeof ctx.states.ensureAggState === 'function') {
          const aggName = AGGREGATES[measurandName];
          const phaseKey = phase ? String(phase).replace(/[^A-Za-z0-9]+/g, '') : '';
          if (aggName) kwhId = await ctx.states.ensureAggState(id, `${phaseKey ? `${aggName}_${phaseKey}` : aggName}_kWh`, 'kWh');
        }
        if (kwhId) await _writeState(ctx, kwhId, conv.val / 1000, 'counter');
      }

      // Connector-specific values are intentionally flat. They are optional,
      // because the EOS control loop normally consumes the station aggregate.
      if (!derived && typeof ctx.states.ensureMetricState === 'function') {
        const key = normalizeKey(measurand, phase, sv && sv.location, sv && sv.context);
        const connectorMetricId = await ctx.states.ensureMetricState(id, evseId, connectorId, key, unit, {
          measurand: measurandName,
          phase,
          definition,
        });
        if (connectorMetricId) await _writeState(ctx, connectorMetricId, conv.val, category);
      }

      const phaseKey = canonicalPhase(phase);
      const phaseAggregateMetric = (/^Power\./.test(measurandName) && measurandName !== 'Power.Factor') || /^Current\./.test(measurandName);
      if (phaseAggregateMetric && (!scoped || (!ELECTRICAL_MEASURAND.test(measurandName) && (!phaseKey || /^L[123]$/.test(phaseKey))))) {
        if (!phaseKey) {
          totalSeen.add(measurandName);
        } else {
          if (!phaseTotals.has(measurandName)) phaseTotals.set(measurandName, { unit, sourceAt, location: sampleLocation, values: new Map() });
          phaseTotals.get(measurandName).values.set(phaseKey, conv.val);
          if (ctx.runtime && typeof ctx.runtime.recordPhaseMetric === 'function') {
            ctx.runtime.recordPhaseMetric(id, evseId, connectorId, measurandName, phaseKey, conv.val, unit, receivedAt);
          }
        }
      }

      if (connectorBase && !phase && measurandName === 'Energy.Active.Import.Register') {
        const lastWhId = connectorBase.endsWith('.meter') ? `${connectorBase}.lastWh` : `${connectorBase}.energyWh`;
        const lastKWhId = connectorBase.endsWith('.meter') ? `${connectorBase}.lastKWh` : `${connectorBase}.energyKWh`;
        await _writeState(ctx, lastWhId, conv.val, 'counter');
        await _writeState(ctx, lastKWhId, conv.val / 1000, 'counter');
      }
      if (phase) phasesSeen.add(String(phase));
    }
  }

  // Derive total active power/current when a station only reports phases.
  for (const [measurand, data] of phaseTotals.entries()) {
    if (totalSeen.has(measurand)) continue;
    // A partial measurement cannot replace an earlier confirmed aggregate. Its
    // per-phase values still carry the individual source times. When reported
    // topology is old or newer than this sample, only all three phases suffice.
    if (phaseReport && scoped) {
      const current = data.sourceAt >= phaseReport.at && receiveTime - phaseReport.at <= maxAge;
      if (data.values.size < (current ? phaseReport.count : 3)) continue;
    }
    let derived;
    if (!scoped && ctx.runtime && typeof ctx.runtime.getPhaseMetricTotal === 'function') {
      derived = ctx.runtime.getPhaseMetricTotal(id, evseId, connectorId, measurand);
    }
    if (!derived || !Number.isFinite(derived.value)) {
      derived = {
        value: aggregatePhaseValues(measurand, data.values.values()),
        unit: data.unit,
      };
    }
    if (Number.isFinite(derived.value)) {
      if (scoped) {
        sourceAt = data.sourceAt;
        sampleLocation = data.location;
      }
      const { id: totalId } = await ensureMeasurement(measurand, '', derived.unit || data.unit || '');
      if (totalId) await _writeState(ctx, totalId, derived.value, 'realtime');
    }
  }

  const ps = [...phasesSeen];
  if (ps.length > 0 && !phaseReport) {
    let n = 1;
    if (ps.some((phase) => /L3/i.test(phase))) n = 3;
    else if (ps.some((phase) => /L2/i.test(phase))) n = 2;
    await _writeState(ctx, `${id}.transactions.numberPhases`, n, 'status');
  }

  if (!sessionCurrent()) return;
  if (scoped && (validSampleCount > 0 || reportedInlet?.watts !== undefined)) {
    // One snapshot for both pure Inlet and mixed MeterValues packets. The
    // diagnostic state has no part in selecting or aging the live measurement.
    if (reportedInlet?.watts !== undefined) {
      values.inletPowerW = { val: reportedInlet.watts, category: 'realtime', location: 'Inlet',
        deviceTime: reportedInlet.time, sourceAt: Math.min(receiveTime, reportedInlet.time) };
    }
    await ctx.runtime.publishScopedMeter(id, evseId, connectorId, values, receiveTime, Math.min(latestTsMs || receiveTime, receiveTime), phaseCandidates);
    if (reportedInlet?.watts !== undefined && sessionCurrent() && ctx.runtime.publishReportedInletPower) {
      await ctx.runtime.publishReportedInletPower(id, connectorId, reportedInlet.watts, reportedInlet.time);
    }
    return;
  }
  if (validSampleCount > 0 && ctx.runtime && typeof ctx.runtime.noteMeterValue === 'function') {
    await ctx.runtime.noteMeterValue(id, evseId, connectorId, latestTs || new Date().toISOString(), {
      hasPower: activeImportPowerSampleCount > 0,
      hasExportPower: activeExportPowerSampleCount > 0,
      hasCurrent: currentSampleCount > 0,
      hasActualFlow: flowSampleCount > 0,
      hasNonZeroActualFlow: nonZeroActualFlowSampleCount > 0,
    });
  }
  if (socSampleCount > 0 && ctx.runtime && typeof ctx.runtime.noteSoc === 'function') {
    await ctx.runtime.noteSoc(id, latestSocTs || latestTs || new Date().toISOString());
  }
}

function _findVinDeep(obj, depth = 0) {
  if (depth > 6) return undefined;
  if (!obj) return undefined;
  if (typeof obj === 'string') {
    // Sometimes VIN is embedded in a text.
    const m = obj.match(/\b([A-HJ-NPR-Z0-9]{17})\b/);
    if (m) return m[1];
    return undefined;
  }
  if (typeof obj !== 'object') return undefined;
  if (Array.isArray(obj)) {
    for (const it of obj) {
      const v = _findVinDeep(it, depth + 1);
      if (v) return v;
    }
    return undefined;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (typeof k === 'string' && k.toLowerCase() === 'vin') {
      const s = typeof v === 'string' ? v.trim() : undefined;
      if (s && /[A-HJ-NPR-Z0-9]{17}/.test(s)) return s.match(/[A-HJ-NPR-Z0-9]{17}/)[0];
    }
    const found = _findVinDeep(v, depth + 1);
    if (found) return found;
  }
  return undefined;
}

module.exports = {
  AGGREGATES,
  baseUnit,
  normalizeKey,
  createAutoResponder,
  getAllRequestActions: _getAllRequestActions,
  applyMeterValues,
  extractEnergyImportRegisterWh,
  findVinInPayload: _findVinDeep,
};
