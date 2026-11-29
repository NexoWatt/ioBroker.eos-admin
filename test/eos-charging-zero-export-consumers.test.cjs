'use strict';

const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');
const test = require('node:test');

const execute = promisify(execFile);
const scripts = path.resolve(__dirname, '../ui/scripts');

for (const [description, script, ...args] of [
    ['zero-export metering and exclusive load grants', 'verify-zero-export-pv-coordinator.cjs'],
    ['zero-export PV allocation across EVs, heating and storage', 'verify-zero-export-core.cjs'],
    ['staged heating follows the curtailed inverter and releases failed probes', 'verify-heating-rod-night-ramp.cjs', '--runtime'],
    ['grid share, battery permission and PV-only supplement at the EV writer', 'verify-stable-1.0.20-storage-grid-share.cjs'],
]) {
    test(description, { timeout: 90000 }, async () => {
        await execute(process.execPath, [path.join(scripts, script), ...args], { timeout: 85000 });
    });
}
