'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { HttpDriver } = require('../lib/drivers/http');
const { templates } = require('../lib/templates.json');

test('Shelly Plug profile writes on/off and reads independently reported relay and power over HTTP', async () => {
  const profile = templates.find(item => item.id === 'io.shelly.plug_gen1');
  const relay = profile.datapoints.find(item => item.id === 'rELAY');
  const power = profile.datapoints.find(item => item.id === 'aCTIVE_POWER');
  let actual = false;
  const requests = [];
  const peer = http.createServer((request, response) => {
    requests.push(request.url);
    response.setHeader('content-type', 'application/json');
    if (request.url === '/status') {
      response.end(JSON.stringify({ relays:[{ ison:actual }], meters:[{ power:actual ? 250 : 0 }] }));
    } else if (['/relay/0?turn=on', '/relay/0?turn=off'].includes(request.url)) {
      response.end('{}');
    } else {
      response.writeHead(404);
      response.end('{}');
    }
  });
  peer.listen(0, '127.0.0.1');
  await once(peer, 'listening');
  const baseUrl = 'http://127.0.0.1:' + peer.address().port;
  const driver = new HttpDriver({ log:{ warn() {} } }, { connection:{ baseUrl } }, profile);
  try {
    await driver.writeDatapoint(relay, true);
    assert.deepEqual(await driver.readDatapoints([relay, power]), { rELAY:false, aCTIVE_POWER:0 });
    actual = true;
    assert.deepEqual(await driver.readDatapoints([relay, power]), { rELAY:true, aCTIVE_POWER:250 });
    await driver.disconnect();
    await driver.connect();
    await driver.writeDatapoint(relay, false);
    actual = false;
    assert.deepEqual(await driver.readDatapoints([relay, power]), { rELAY:false, aCTIVE_POWER:0 });
    assert.deepEqual(requests, ['/relay/0?turn=on', '/status', '/status', '/relay/0?turn=off', '/status']);
  } finally {
    await driver.disconnect();
    await new Promise(resolve => peer.close(resolve));
  }
});
