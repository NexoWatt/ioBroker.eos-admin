'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { EventEmitter, once } = require('node:events');
const { mock } = test;
const { DeviceRuntime } = require('../lib/deviceRuntime');
const { templates } = require('../lib/templates.json');

const adapter = { log: { info() {}, warn() {}, error() {}, debug() {} } };
const tcpPowerRequest = '6201030100f000010004a400';
const rsPowerRequest = '0562dfa00102f0020103042900';
const tcpPower = 'e2dfa0010000ce24466600';    // PIKO response, float32 LE 10547.5 W
const tcpZero = 'e2dfa00100000000009e00';
const rsPower = '05e2dfa0010105ce24466600';  // COBS-encoded response
const rsHours = '05e2dfa0010440e201027b00';  // unsigned long 123456 h

function platform(protocol, connection) {
    const template = templates.find(item => item.id === 'pv_inverter.kostal.Piko3p' + (protocol === 'kostalTcp' ? 'Tcp' : 'Rs485'));
    const driver = new DeviceRuntime(adapter, { id: 'piko', protocol, connection, templateId: template.id }, template, {})._createDriver();
    return { driver, power: template.datapoints.find(item => item.id === 'AC_POWER_TOTAL'),
        hours: template.datapoints.find(item => item.id === 'FEEDIN_TIME_H') };
}

test('PIKO TCP uses profile requests, fragmented replies, fresh per-request data and recovery after a corrupt frame', async t => {
    const replies = [tcpPower + tcpPower, tcpZero, 'e2dfa0010000ce24466500', tcpPower, 'e2dfa001009e00'];
    const requests = [];
    const clients = new Set();
    const server = net.createServer(socket => {
        clients.add(socket);
        socket.on('error', () => {});
        socket.on('close', () => clients.delete(socket));
        let received = Buffer.alloc(0);
        socket.on('data', chunk => {
            received = Buffer.concat([received, chunk]);
            while (received.length >= 12) {
                requests.push(received.subarray(0, 12).toString('hex'));
                received = received.subarray(12);
                const bytes = Buffer.from(replies.shift(), 'hex');
                socket.write(bytes.subarray(0, 5));
                setTimeout(() => { if (!socket.destroyed) socket.write(bytes.subarray(5)); }, 3);
            }
        });
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { driver, power } = platform('kostalTcp', { host: '127.0.0.1', port: server.address().port, unitId: 1, timeoutMs: 200 });
    t.after(async () => {
        await driver.disconnect();
        for (const socket of clients) socket.destroy();
        await new Promise(done => server.close(done));
    });
    assert.deepEqual(await driver.readDatapoints([power]), { AC_POWER_TOTAL: 10547.5 });
    assert.deepEqual(await driver.readDatapoints([power]), { AC_POWER_TOTAL: 0 });
    await assert.rejects(driver.readDatapoints([power]), /timeout|invalid response/i);
    assert.deepEqual(await driver.readDatapoints([power]), { AC_POWER_TOTAL: 10547.5 });
    await assert.rejects(driver.readDatapoints([power]), /response|payload/i);
    assert.deepEqual(requests, Array(5).fill(tcpPowerRequest));
    await assert.rejects(driver.writeDatapoint(power, 5), /not supported/);
});

test('PIKO RS485 uses profile types, fragmented COBS frames, checksums and a fresh waiter after timeout', async t => {
    const requests = [];
    const replies = [rsPower, rsHours, '05e2dfa0010105ce24466500', rsPower];
    class Port extends EventEmitter {
        open(callback) { this.isOpen = true; callback(); }
        close(callback) { this.isOpen = false; callback(); }
        drain(callback) { callback(); }
        write(bytes, callback) {
            requests.push(bytes.toString('hex'));
            const response = Buffer.from(replies.shift(), 'hex');
            callback();
            setTimeout(() => {
                this.emit('data', bytes);  // USB serial adapter echoes the request
                this.emit('data', response.subarray(0, 4));
                setImmediate(() => this.emit('data', response.subarray(4)));
            }, 25);
        }
    }
    // Replace only the physical serial transport; the shared bus, COBS and profile decoder run normally.
    const Module = require('node:module');
    const load = Module._load;
    const injection = mock.method(Module, '_load', function(id, parent, ...args) {
        if (id === 'serialport' && parent?.filename.endsWith('kostalRs485Bus.js')) return { SerialPort: Port };
        return load.call(this, id, parent, ...args);
    });
    let selected;
    try { selected = platform('kostalRs485', { path: '/test/piko-rs485', unitId: 1, timeoutMs: 180 }); }
    finally { injection.mock.restore(); }
    const { driver, power, hours } = selected;
    t.after(() => driver.disconnect());
    assert.deepEqual(await driver.readDatapoints([power, hours]), { AC_POWER_TOTAL: 10547.5, FEEDIN_TIME_H: 123456 });
    await assert.rejects(driver.readDatapoints([power]), /timeout/i);
    assert.deepEqual(await driver.readDatapoints([power]), { AC_POWER_TOTAL: 10547.5 });
    assert.deepEqual(requests, [rsPowerRequest, '0562dfa00102f00201030f1e00', rsPowerRequest, rsPowerRequest]);
    await assert.rejects(driver.writeDatapoint(power, 5), /not supported/);
});
