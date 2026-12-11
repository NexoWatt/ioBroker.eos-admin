import { DeviceClass, SpineAnalysisResult, SpineMeasurementUpdate } from './eebusTypes';
import { summarizeFeatures } from './useCaseRegistry';

interface CachedMeasurement {
    stateId: string;
    unit: string;
}
export type SpineMeasurementSession = Map<string, ReadonlyMap<number, CachedMeasurement>>;
const MAX_SOURCES_PER_SESSION = 16;
const MAX_DESCRIPTIONS_PER_SOURCE = 64;

const powerUnitScales = new Map([
    ['W', 0],
    ['kW', 3],
    ['mW', -3],
    ['MW', 6],
]);
const unitScalesByState = new Map<string, ReadonlyMap<string, number>>([
    ...['power', 'gridPower', 'pvPower', 'batteryPower', 'importPower', 'exportPower'].map(
        (stateId): [string, ReadonlyMap<string, number>] => [stateId, powerUnitScales],
    ),
    [
        'energy',
        new Map([
            ['Wh', 0],
            ['kWh', 3],
            ['MWh', 6],
            ['mWh', -3],
        ]),
    ],
    [
        'voltage',
        new Map([
            ['V', 0],
            ['mV', -3],
            ['kV', 3],
        ]),
    ],
    [
        'current',
        new Map([
            ['A', 0],
            ['mA', -3],
            ['kA', 3],
        ]),
    ],
    [
        'frequency',
        new Map([
            ['Hz', 0],
            ['kHz', 3],
        ]),
    ],
    [
        'soc',
        new Map([
            ['%', 0],
            ['percent', 0],
        ]),
    ],
    [
        'temperature',
        new Map([
            ['°C', 0],
            ['degC', 0],
            ['Celsius', 0],
        ]),
    ],
]);

export function analyzeSpineMessage(
    input: unknown,
    fallbackClass: DeviceClass = 'unknown',
    session?: SpineMeasurementSession,
): SpineAnalysisResult {
    const payload = extractSpinePayload(input);
    const root = payload ?? input;
    const nodeManagement = firstValueByKey(root, 'nodeManagementDetailedDiscoveryData');
    const featureData = collectFeatureInformation(nodeManagement ?? root);
    const measurementUpdates = collectMeasurementUpdates(root, session);

    const featureSummary = featureData.hasAny
        ? summarizeFeatures({
              deviceTypes: featureData.deviceTypes,
              featureTypes: featureData.featureTypes,
              functions: featureData.functions,
              explicitUseCases: featureData.useCases,
              rawNodeManagement: nodeManagement,
              fallbackClass,
          })
        : undefined;

    return {
        featureSummary,
        measurementUpdates,
        deviceClass: featureSummary?.deviceClass ?? fallbackClass,
        rawPayload: root,
    };
}

export function extractSpinePayload(input: unknown): unknown {
    const obj = asRecord(input);
    if (!obj) return undefined;

    if (obj.data && asRecord(obj.data)?.payload) return asRecord(obj.data)?.payload;
    if (obj.header && asRecord(obj.header)?.protocolId && obj.payload) return obj.payload;
    if (obj.datagram || obj.cmd || obj.payload) return obj;

    return undefined;
}

function collectFeatureInformation(input: unknown): {
    hasAny: boolean;
    deviceTypes: string[];
    featureTypes: string[];
    functions: string[];
    useCases: string[];
} {
    const deviceTypes: string[] = [];
    const featureTypes: string[] = [];
    const functions: string[] = [];
    const useCases: string[] = [];

    for (const value of valuesByKey(input, 'deviceType')) deviceTypes.push(String(value));
    for (const value of valuesByKey(input, 'entityType')) deviceTypes.push(String(value));
    for (const value of valuesByKey(input, 'featureType')) featureTypes.push(String(value));
    for (const value of valuesByKey(input, 'feature')) featureTypes.push(String(value));
    for (const value of valuesByKey(input, 'type')) featureTypes.push(String(value));
    for (const value of valuesByKey(input, 'specificUsage')) pushAnyString(useCases, value);

    for (const value of valuesByKey(input, 'useCaseName')) pushAnyString(useCases, value);
    for (const value of valuesByKey(input, 'useCase')) pushAnyString(useCases, value);
    for (const value of valuesByKey(input, 'useCaseSupport')) pushAnyString(useCases, value);
    for (const value of valuesByKey(input, 'useCaseInformation')) pushAnyString(useCases, value);
    for (const value of valuesByKey(input, 'scenarioSupport')) pushAnyString(useCases, value);

    for (const supportedFunction of valuesByKey(input, 'supportedFunction')) {
        const fn = asRecord(supportedFunction)?.function;
        if (fn) functions.push(String(fn));
        if (!fn) pushAnyString(functions, supportedFunction);
    }
    for (const fn of valuesByKey(input, 'function')) pushAnyString(functions, fn);

    return {
        hasAny: deviceTypes.length > 0 || featureTypes.length > 0 || functions.length > 0 || useCases.length > 0,
        deviceTypes: unique(deviceTypes),
        featureTypes: unique(featureTypes),
        functions: unique(functions),
        useCases: unique(useCases),
    };
}

function measurementId(value: unknown): number | undefined {
    if (typeof value !== 'number' && !(typeof value === 'string' && /^\d{1,10}$/.test(value))) {
        return undefined;
    }
    const id = Number(value);
    return Number.isInteger(id) && id >= 0 && id <= 0xffffffff ? id : undefined;
}

function measurementSource(input: unknown): { key: string; commands: Record<string, unknown>[] } | undefined {
    const datagram = measurementFields(asRecord(input)?.datagram);
    const header = measurementFields(datagram?.header);
    if (header?.cmdClassifier !== 'reply' && header?.cmdClassifier !== 'notify') {
        return undefined;
    }
    const address = measurementFields(header.addressSource);
    if (!address) {
        return undefined;
    }
    const device = address.device;
    if (typeof device === 'string' ? !device.trim() || device.length > 128 : measurementId(device) === undefined) {
        return undefined;
    }
    const entity = address.entity;
    if (
        !Array.isArray(entity) ||
        !entity.length ||
        entity.length > 16 ||
        entity.some(item => measurementId(item) === undefined)
    ) {
        return undefined;
    }
    const feature = measurementId(address.feature);
    if (feature === undefined) {
        return undefined;
    }
    const commands: Record<string, unknown>[] = [];
    for (const command of asArray(measurementFields(datagram?.payload)?.cmd)) {
        const fields = measurementFields(command);
        if (!fields) {
            return undefined;
        }
        commands.push(fields);
    }
    return { key: JSON.stringify([device, entity.map(measurementId), feature]), commands };
}

function collectMeasurementUpdates(input: unknown, session?: SpineMeasurementSession): SpineMeasurementUpdate[] {
    const updates: SpineMeasurementUpdate[] = [];
    const descriptionById = new Map<number, { type?: string; unit?: unknown; scope?: string; commodity?: string }>();
    const source = session && measurementSource(input);
    const lists = (name: string): unknown[] =>
        source
            ? source.commands.filter(command => Object.hasOwn(command, name)).map(command => command[name])
            : valuesByKey(input, name);
    const descriptions = lists('measurementDescriptionListData');
    let reusable =
        descriptions.length === 1 && !!source && source.commands.every(command => !Object.hasOwn(command, 'filter'));

    for (const list of descriptions) {
        for (const item of asArray(measurementFields(list)?.measurementDescriptionData)) {
            const rec = measurementFields(item);
            const id = measurementId(rec?.measurementId);
            if (!rec || id === undefined) {
                continue;
            }
            if (descriptionById.has(id)) {
                reusable = false;
            }
            descriptionById.set(id, {
                type: stringOrUndefined(rec.measurementType),
                unit: rec.unit,
                scope: stringOrUndefined(rec.scopeType),
                commodity: stringOrUndefined(rec.commodityType),
            });
        }
    }

    if (source && session && descriptions.length) {
        // A changed, filtered or oversized catalog invalidates the previous definitions.
        session.delete(source.key);
        if (reusable && session.size < MAX_SOURCES_PER_SESSION && descriptionById.size <= MAX_DESCRIPTIONS_PER_SOURCE) {
            const entries = new Map<number, CachedMeasurement>();
            for (const [id, desc] of descriptionById) {
                if (!desc.type || typeof desc.unit !== 'string') {
                    continue;
                }
                const intrinsicState = measurementTypeToStateId(desc.type);
                const stateId = measurementTypeToStateId(desc.type, desc.scope, desc.commodity);
                if (
                    !intrinsicState ||
                    !stateId ||
                    unitScalesByState.get(intrinsicState) !== unitScalesByState.get(stateId)
                ) {
                    continue;
                }
                const unit = desc.unit.trim();
                if (unitScalesByState.get(stateId)?.has(unit)) {
                    entries.set(id, { stateId, unit });
                }
            }
            if (entries.size) {
                session.set(source.key, entries);
            }
        }
    }
    const previous = !descriptions.length && source && session?.get(source.key);
    for (const list of lists('measurementListData')) {
        for (const item of asArray(measurementFields(list)?.measurementData)) {
            const rec = measurementFields(item);
            if (!rec) continue;
            const id = measurementId(rec.measurementId);
            const cached = previous && id !== undefined ? previous.get(id) : undefined;
            const description = (id !== undefined && descriptionById.get(id)) || {};
            const measurementType = description.type || inferMeasurementType(rec, description);
            const describedState = measurementTypeToStateId(measurementType, description.scope, description.commodity);
            if (cached && rec.measurementType !== undefined) {
                if (typeof rec.measurementType !== 'string') {
                    continue;
                }
                const declaredState = measurementTypeToStateId(
                    rec.measurementType,
                    stringOrUndefined(rec.scopeType),
                    stringOrUndefined(rec.commodityType),
                );
                if (!declaredState || unitScalesByState.get(declaredState) !== unitScalesByState.get(cached.stateId)) {
                    continue;
                }
                if (declaredState !== 'power' && declaredState !== cached.stateId) {
                    continue;
                }
            }
            const stateId = cached?.stateId ?? describedState;
            if (!stateId) {
                continue;
            }
            const value = measurementValue(stateId, rec.value, cached?.unit ?? description.unit, rec.unit);
            if (value !== undefined) {
                updates.push({ stateId, value });
            }
        }
    }

    // Some devices send compact data without a description list. Extract explicit state-like values as fallback.
    for (const key of ['power', 'activePower', 'gridPower', 'pvPower', 'batteryPower', 'voltage', 'current', 'frequency', 'soc', 'stateOfCharge', 'temperature']) {
        for (const value of valuesByKey(input, key)) {
            const stateId = explicitKeyToStateId(key);
            if (!stateId) {
                continue;
            }
            const number = measurementValue(stateId, value);
            if (number !== undefined) {
                updates.push({ stateId, value: number });
            }
        }
    }

    for (const key of ['chargingState', 'operatingState']) {
        for (const value of valuesByKey(input, key)) {
            if (typeof value === 'string') updates.push({ stateId: key, value });
        }
    }

    return dedupeUpdates(updates);
}

function measurementTypeToStateId(type: string, scope?: string, commodity?: string): string | undefined {
    const normalized = `${type} ${scope || ''} ${commodity || ''}`.toLowerCase();
    if (normalized.includes('voltage')) return 'voltage';
    if (normalized.includes('current')) return 'current';
    if (normalized.includes('frequency')) return 'frequency';
    if (normalized.includes('energy')) return 'energy';
    if (normalized.includes('percentage') || normalized.includes('stateofcharge') || normalized.includes('soc')) return 'soc';
    if (normalized.includes('temperature')) return 'temperature';
    if (normalized.includes('power')) {
        if (normalized.includes('photovoltaic') || normalized.includes('pv') || normalized.includes('solar')) return 'pvPower';
        if (normalized.includes('battery') || normalized.includes('storage')) return 'batteryPower';
        if (normalized.includes('grid') || normalized.includes('connection')) return 'gridPower';
        if (normalized.includes('produce') || normalized.includes('production')) return 'exportPower';
        if (normalized.includes('consume') || normalized.includes('consumption')) return 'importPower';
        return 'power';
    }
    return undefined;
}

function inferMeasurementType(rec: Record<string, unknown>, description: Record<string, unknown>): string {
    const haystack = JSON.stringify({ rec, description }).toLowerCase();
    if (haystack.includes('voltage')) return 'voltage';
    if (haystack.includes('current')) return 'current';
    if (haystack.includes('frequency')) return 'frequency';
    if (haystack.includes('energy')) return 'energy';
    if (haystack.includes('soc') || haystack.includes('stateofcharge')) return 'percentage';
    if (haystack.includes('temperature')) return 'temperature';
    if (haystack.includes('power')) return 'power';
    return '';
}

function explicitKeyToStateId(key: string): string | undefined {
    const map: Record<string, string> = {
        power: 'power',
        activePower: 'power',
        gridPower: 'gridPower',
        pvPower: 'pvPower',
        batteryPower: 'batteryPower',
        voltage: 'voltage',
        current: 'current',
        frequency: 'frequency',
        soc: 'soc',
        stateOfCharge: 'soc',
        temperature: 'temperature',
    };
    return map[key];
}

// SPINE structures on the wire may be encoded as lists of single-field objects.
function measurementFields(input: unknown): Record<string, unknown> | undefined {
    if (!Array.isArray(input)) {
        return asRecord(input);
    }
    const fields: Record<string, unknown> = Object.create(null);
    for (const part of input) {
        const rec = asRecord(part);
        if (!rec) {
            return undefined;
        }
        const keys = Object.keys(rec);
        if (keys.length !== 1 || Object.hasOwn(fields, keys[0])) {
            return undefined;
        }
        fields[keys[0]] = rec[keys[0]];
    }
    return fields;
}

function finiteNumber(input: unknown): number | undefined {
    if (typeof input !== 'number' && !(typeof input === 'string' && input.trim())) {
        return undefined;
    }
    const value = Number(input);
    return Number.isFinite(value) ? value : undefined;
}

function measurementValue(
    stateId: string,
    input: unknown,
    descriptionUnit?: unknown,
    sampleUnit?: unknown,
): number | undefined {
    const fields = measurementFields(input);
    const number = finiteNumber(fields ? (fields.number ?? fields.value ?? fields.val) : input);
    const scale = fields?.scale === undefined ? 0 : finiteNumber(fields.scale);
    if (number === undefined || scale === undefined || !Number.isInteger(scale)) {
        return undefined;
    }

    const units = unitScalesByState.get(stateId);
    if (!units) {
        return undefined;
    }
    let unitScale: number | undefined;
    for (const unit of [descriptionUnit, sampleUnit, fields?.unit]) {
        if (unit === undefined) {
            continue;
        }
        const next = typeof unit === 'string' ? units.get(unit.trim()) : undefined;
        if (next === undefined || (unitScale !== undefined && unitScale !== next)) {
            return undefined;
        }
        unitScale = next;
    }
    const exponent = scale + (unitScale ?? 0);
    const magnitude = 10 ** Math.abs(exponent);
    if (!Number.isFinite(magnitude)) {
        return undefined;
    }
    const value = exponent < 0 ? number / magnitude : number * magnitude;
    return Number.isFinite(value) && (value !== 0 || number === 0) ? value : undefined;
}

function firstValueByKey(input: unknown, key: string): unknown {
    return valuesByKey(input, key)[0];
}

function valuesByKey(input: unknown, key: string): unknown[] {
    const result: unknown[] = [];
    visit(input, (currentKey, value) => {
        if (currentKey === key) result.push(value);
    });
    return result;
}

function visit(input: unknown, callback: (key: string, value: unknown) => void): void {
    if (Array.isArray(input)) {
        for (const item of input) visit(item, callback);
        return;
    }
    const rec = asRecord(input);
    if (!rec) return;
    for (const [key, value] of Object.entries(rec)) {
        callback(key, value);
        visit(value, callback);
    }
}

function asRecord(input: unknown): Record<string, unknown> | undefined {
    return input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : undefined;
}

function asArray(input: unknown): unknown[] {
    if (input == null) return [];
    return Array.isArray(input) ? input : [input];
}

function pushAnyString(target: string[], value: unknown): void {
    if (value == null) return;
    if (Array.isArray(value)) {
        for (const item of value) pushAnyString(target, item);
        return;
    }
    if (typeof value === 'object') {
        for (const item of Object.values(value as Record<string, unknown>)) pushAnyString(target, item);
        return;
    }
    target.push(String(value));
}

function stringOrUndefined(value: unknown): string | undefined {
    return value == null ? undefined : String(value);
}

function unique(values: string[]): string[] {
    return Array.from(new Set(values.map(value => String(value || '').trim()).filter(Boolean))).sort();
}

function dedupeUpdates(updates: SpineMeasurementUpdate[]): SpineMeasurementUpdate[] {
    const map = new Map<string, SpineMeasurementUpdate>();
    for (const update of updates) map.set(update.stateId, update);
    return Array.from(map.values());
}
