/** Decoded OCPP 1.6 or 2.x sample. The wire value is validated before use. */
export interface WireSample {
    value?: unknown;
    measurand?: string;
    phase?: string;
    location?: string;
    context?: string;
    format?: string;
    unit?: string;
    multiplier?: unknown;
    unitOfMeasure?: { unit?: string; multiplier?: number };
}
export interface WireFrame { timestamp: string; sampledValue?: WireSample[] }
export interface MeterReading {
    sample: WireSample;
    measurand: string;
    conv: { unit: string; val: number };
    key: string | undefined;
    group: MeterGroup | undefined;
    derived: boolean;
}
export interface MeterGroup {
    time: number;
    measurand: string;
    rank: number;
    location: string;
    readings: MeterReading[];
    phases: Map<string, number>;
    hasTotal: boolean;
    complete?: boolean;
    selected?: boolean;
}
export interface PhaseReport { at: number; count: number }
export type PhaseCandidates = Map<string, {
    total: string;
    time: number;
    required: number;
    points: { name: string; val: number; location: string }[];
}>;
export interface IncomingSample {
    val: number;
    category: string;
    sourceAt?: number;
    deviceTime?: number;
    location?: string;
    derived?: boolean;
}
export interface StoredSample {
    val: number;
    at: number;
    sourceAt: number;
    deviceTime: number;
    category: string;
    location: string;
    derived: boolean;
}
