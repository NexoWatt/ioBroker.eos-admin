'use strict';

const assert = require('node:assert/strict');
const { randomInt } = require('node:crypto');
const test = require('node:test');
const { migrateLegacyConfig, validateConfig } = require('../index');

test('Devices takeover keeps MIRA codes with their own units in either supported legacy format', async () => {
    const wpmCode = '-' + randomInt(1, 0x7fffffff);
    const devices = [
        { id: 'WPM', templateId: 'heat.ovum.mira.wpm', protocol: 'modbusTcp', connection: { unitId: 111, writePassword: wpmCode } },
        { id: 'HSM', templateId: 'heat.ovum.mira.hsm', protocol: 'modbusRtu', connection: { unitId: 110, writePassword: 0 } },
        { id: 'WPM2', templateId: 'heat.ovum.mira.wpm', protocol: 'modbusTcp', connection: { unitId: 112 } },
    ];
    for (const native of [{ devices }, { devices: [], devicesJson: JSON.stringify(devices) }]) {
        const before = JSON.stringify(native);
        const { config } = await migrateLegacyConfig(native);
        const restored = validateConfig(JSON.parse(JSON.stringify(config)));
        assert.deepEqual(restored.devices.map(device => [device.id, device.connection.unitId]), [['WPM', 111], ['HSM', 110], ['WPM2', 112]]);
        assert.ok(restored.devices[0].connection.writePassword === wpmCode);
        assert.ok(restored.devices[1].connection.writePassword === 0);
        assert.equal(Object.hasOwn(restored.devices[2].connection, 'writePassword'), false);
        assert.ok(JSON.stringify(native) === before);
    }

    const conflicting = structuredClone(devices);
    delete conflicting[0].connection.writePassword;
    await assert.rejects(migrateLegacyConfig({ devices, devicesJson: JSON.stringify(conflicting) }), {
        code: 'EOS_DEVICES_LEGACY_CONFIG_CONFLICT',
    });
});
