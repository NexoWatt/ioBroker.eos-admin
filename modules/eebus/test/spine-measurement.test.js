'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { analyzeSpineMessage } = require('../build/lib/spineParser');

function read(samples, tuples = false) {
    const fields = record => tuples ? Object.entries(record).map(([key, value]) => ({ [key]: value })) : record;
    const descriptions = samples.map(({ id, type, unit, scope }) =>
        fields({ measurementId: id, measurementType: type, unit, scopeType: scope }));
    const measurements = samples.map(({ id, number, scale = 0 }) =>
        fields({ measurementId: id, value: fields({ number, scale }) }));
    const cmd = [
        { measurementDescriptionListData: fields({ measurementDescriptionData: descriptions }) },
        { measurementListData: fields({ measurementData: measurements }) },
    ];
    return Object.fromEntries(analyzeSpineMessage({ datagram: { payload: { cmd } } })
        .measurementUpdates.map(({ stateId, value }) => [stateId, value]));
}

for (const tuples of [false, true]) {
    test(`SPINE publishes ID 0, signed readings and declared ioBroker units (tuple encoding ${tuples})`, () => {
        assert.deepEqual(read([
            { id: 0, type: 'power', unit: 'kW', number: 10547, scale: -3 },
            { id: 1, type: 'power', scope: 'battery', unit: 'W', number: -2500 },
            { id: 2, type: 'energy', unit: 'kWh', number: 125, scale: -2 },
            { id: 3, type: 'voltage', unit: 'V', number: 2324, scale: -1 },
            { id: 4, type: 'current', unit: 'mA', number: 15200 },
            { id: 5, type: 'frequency', unit: 'Hz', number: 50 },
            { id: 6, type: 'percentage', unit: '%', number: 0 },
            { id: 7, type: 'temperature', unit: '°C', number: -4 },
        ], tuples), { power: 10547, batteryPower: -2500, energy: 1250, voltage: 232.4, current: 15.2,
            frequency: 50, soc: 0, temperature: -4 });
    });
}

test('SPINE ignores incompatible units and malformed values including in compact readings', () => {
    assert.deepEqual(read([
        { id: 0, type: 'power', unit: 'VA', number: 100 },
        { id: 1, type: 'energy', unit: 'W', number: 100 },
        { id: 2, type: 'power', scope: 'grid', unit: '__proto__', number: 1 },
        { id: 3, type: 'voltage', unit: 'V', number: true },
        { id: 4, type: 'current', unit: 'A', number: 3, scale: 'bogus' },
        { id: 5, type: 'frequency', unit: 'Hz', number: 3, scale: 500 },
        { id: 6, type: 'percentage', unit: 'W', number: 1 },
    ]), {});
    assert.deepEqual(analyzeSpineMessage({ power: { number: 10, unit: 'VA' }, current: 0, soc: 50,
        pvPower: { number: 2, unit: 'kW' } }).measurementUpdates,
        [{ stateId: 'pvPower', value: 2000 }, { stateId: 'current', value: 0 }, { stateId: 'soc', value: 50 }]);
});

test('separate reports use only matching descriptors from the same SHIP session and source feature', () => {
    const source = { device: 'peer', entity: [1], feature: 2 };
    const session = new Map();
    const readFrame = (command, address = source, context = session, classifier = 'notify') =>
        analyzeSpineMessage({ datagram: { header: { addressSource: address, cmdClassifier: classifier },
            payload: { cmd: [command] } } }, 'unknown', context).measurementUpdates;
    const descriptor = (type, unit) => ({ measurementDescriptionListData: { measurementDescriptionData: [
        { measurementId: 0, measurementType: type, unit },
    ] } });
    const values = { measurementListData: { measurementData: [{ measurementId: 0, value: { number: 2 } }] } };
    const otherFeature = { ...source, feature: 3 };
    readFrame(descriptor('power', 'kW'));
    readFrame(descriptor('current', 'A'), otherFeature);
    assert.deepEqual(readFrame(values), [{ stateId: 'power', value: 2000 }]);
    assert.deepEqual(readFrame(values, otherFeature), [{ stateId: 'current', value: 2 }]);
    assert.deepEqual(readFrame(values, { ...source, entity: [2] }), []);
    assert.deepEqual(readFrame(values, { ...source, device: 'other' }), []);
    assert.deepEqual(readFrame(values, { entity: [1], feature: 2 }), []);
    assert.deepEqual(readFrame(values, source, new Map()), []); // another peer, or a reconnect
    assert.deepEqual(readFrame(values, source, session, 'read'), []);
    assert.deepEqual(readFrame({ measurementListData: { measurementData: [
        { measurementId: 0, measurementType: 'current', value: { number: 2 } },
        { measurementId: 0, unit: 'W', value: { number: 2 } },
    ] } }), []);
    readFrame({ filter: [{ cmdControl: { partial: true } }], ...descriptor('power', 'W') });
    assert.deepEqual(readFrame(values), []);
    readFrame(descriptor('power', 'kW'));
    readFrame(descriptor('power', 'VA'));
    assert.deepEqual(readFrame(values), []);

    for (let feature = 0; feature < 20; feature++) {
        readFrame(descriptor('current', 'A'), { ...source, feature });
    }
    assert.deepEqual(readFrame(values, { ...source, feature: 0 }), [{ stateId: 'current', value: 2 }]);
    assert.deepEqual(readFrame(values, { ...source, feature: 19 }), []);
    const oversizedList = Array.from({ length: 65 }, (_, id) => ({ measurementId: id, measurementType: 'power', unit: 'W' }));
    readFrame({ measurementDescriptionListData: { measurementDescriptionData: oversizedList } }, { ...source, feature: 0 });
    assert.deepEqual(readFrame(values, { ...source, feature: 0 }), []);
});
