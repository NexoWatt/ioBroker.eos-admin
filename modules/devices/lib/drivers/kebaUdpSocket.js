'use strict';
const dgram = require('node:dgram');
const { EventEmitter } = require('node:events');

// KeContact replies on the fixed receiver port. One UDP socket serves all
// stations on that port; each station gets only its own replies.
const receivers = new Map();

function openReceiver(localPort) {
  const socket = dgram.createSocket('udp4');
  const endpoints = new Map();
  const ready = new Promise((resolve, reject) => {
    const cleanup = () => {
      socket.off('close', closed);
      socket.off('error', failed);
      socket.off('listening', listening);
    };
    const failed = error => { cleanup(); reject(error); };
    const closed = () => failed(new Error('KEBA receiver closed while binding'));
    const listening = () => { cleanup(); resolve(); };
    socket.once('close', closed);
    socket.once('error', failed);
    socket.once('listening', listening);
  });
  const hub = { socket, endpoints, ready };
  receivers.set(localPort, hub);
  function forget() {
    if (receivers.get(localPort) === hub) receivers.delete(localPort);
    for (const endpoint of endpoints.values()) endpoint.emit('close');
    endpoints.clear();
  }
  socket.on('message', (message, from) => {
    endpoints.get(from.address + ':' + from.port)?.emit('message', message, from);
  });
  socket.on('close', forget);
  socket.on('error', () => {
    forget();
    try { socket.close(); } catch { /* bind failed before the socket became active */ }
  });
  socket.bind(localPort);
  return hub;
}

class KebaEndpoint extends EventEmitter {
  constructor(hub, key, localPort, address, remotePort) {
    super();
    this.hub = hub;
    this.key = key;
    this.localPort = localPort;
    this.address = address;
    this.remotePort = remotePort;
    this.ready = hub.ready;
  }

  send(payload, _offset, _length, _port, _host, callback) {
    this.hub.socket.send(payload, this.remotePort, this.address, callback);
  }

  close(callback = () => {}) {
    const { hub, key, localPort } = this;
    if (hub.endpoints.get(key) !== this) { callback(); return; }
    hub.endpoints.delete(key);
    this.emit('close');
    if (hub.endpoints.size) { callback(); return; }
    if (receivers.get(localPort) === hub) receivers.delete(localPort);
    hub.socket.close(callback);
  }
}

function acquireKebaSocket(localPort, address, remotePort) {
  const hub = receivers.get(localPort) || openReceiver(localPort);
  const key = address + ':' + remotePort;
  if (hub.endpoints.has(key)) throw new Error('Duplicate KEBA UDP station endpoint');
  const endpoint = new KebaEndpoint(hub, key, localPort, address, remotePort);
  hub.endpoints.set(key, endpoint);
  return endpoint;
}

module.exports = { acquireKebaSocket };
