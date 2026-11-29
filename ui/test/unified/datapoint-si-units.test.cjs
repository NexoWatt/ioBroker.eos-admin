'use strict';
/** Copyright (c) 2026 NexoWatt. All rights reserved. Confidential and Proprietary. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatapointRegistry } = require('../../ems/datapoints');

async function mapping({ rawUnit, unit, scale = 1, aliasUnit }) {
    const source = 'meter.0.value';
    const address = aliasUnit ? 'alias.0.value' : source;
    const writes = [];
    const registry = new DatapointRegistry({
        log: { warn() {} },
        async getForeignObjectAsync(id) {
            if (id === source) return { common: { unit: rawUnit } };
            return { common: { unit: aliasUnit, alias: { id: source } } };
        },
        async setForeignStateAsync(id, val, ack) { writes.push({ id, val, ack }); },
    }, []);
    await registry.upsert({ key: 'mapped', objectId: address, unit, scale });
    return {
        read(raw) {
            registry.handleStateChange(source, { val: raw, ts: Date.now(), ack: true });
            return registry.getNumber('mapped');
        },
        async write(physical) {
            assert.equal(await registry.writeNumber('mapped', physical), true);
            const sent = writes.at(-1);
            assert.equal(sent.id, address);
            assert.equal(sent.ack, false);
            return sent.val;
        },
    };
}

function close(actual, expected) {
    assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-12 * Math.abs(expected),
        `expected ${expected}, received ${actual}`);
}

for (const [rawUnit, unit, raw, physical] of [
    ['mW', 'W', 1250, 1.25], ['MW', 'W', 1.25, 1250000],
    [' mWh ', 'kWh', 2500000, 2.5], ['MWh', 'kWh', 2.5, 2500],
    ['W', 'mW', 1.25, 1250], ['kWh', 'mWh', 2.5, 2500000],
    ['mW', 'MW', 2500000000, 2.5], ['MWh', 'mWh', 2.5, 2500000000],
    ['mw', 'W', 2, 2000000], ['mwh', 'Wh', 2, 2000000],
]) {
    test(`registry converts ${rawUnit} to ${unit} on read and back on write`, async () => {
        const dp = await mapping({ rawUnit, unit });
        close(dp.read(raw), physical);
        close(await dp.write(physical), raw);
    });
}

test('alias target can report milliwatts while the writable alias accepts megawatts', async () => {
    const dp = await mapping({ rawUnit: 'mW', aliasUnit: 'MW', unit: 'W' });
    close(dp.read(2500000), 2500);
    close(await dp.write(2500), 0.0025);
});

test('positive and zero W setpoints reach a milliwatt actuator in its own unit', async () => {
    const dp = await mapping({ rawUnit: 'mW', unit: 'W' });
    close(await dp.write(2500), 2500000);
    close(await dp.write(0), 0);
});

test('legacy explicit reciprocal scale remains an override for both directions', async () => {
    const dp = await mapping({ rawUnit: 'MW', unit: 'W', scale: 1e-6 });
    close(dp.read(2500000), 2.5);
    close(await dp.write(2.5), 2500000);
});

test('a manual milliwatt conversion is applied only once', async () => {
    const dp = await mapping({ rawUnit: 'mW', unit: 'W', scale: 0.001 });
    close(dp.read(1250), 1.25);
    close(await dp.write(1.25), 1250);
});

test('independent small calibration factors remain distinct from the milli-to-mega unit factor', async () => {
    const dp = await mapping({ rawUnit: 'mW', unit: 'MW', scale: 5e-10 });
    // 2 billion mW are 2 MW before the explicitly configured calibration.
    close(dp.read(2e9), 1e-9);
    close(await dp.write(1e-9), 2e9);
});
