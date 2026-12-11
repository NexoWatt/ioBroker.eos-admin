'use strict';

const dgram = require('node:dgram');
const { isIP } = require('node:net');
const { lookup } = require('node:dns/promises');
const { sleep, getByJsonPath, applyNumericTransforms } = require('../utils');
const { acquireKebaSocket } = require('./kebaUdpSocket');
const { assertOperationAllowed } = require('../operationContext');

/**
 * UDP driver for simple text-command -> JSON-response protocols.
 *
 * This is intentionally generic: each datapoint defines a read command and/or a write command template.
 *
 * Datapoint source schema:
 * {
 *   kind: 'udp',
 *   read:  { cmd: 'report 2', jsonPath: '$.State' },
 *   write: { cmdTemplate: 'ena ${value}' }
 * }
 */
class UdpDriver {
  constructor(adapter, deviceCfg, template, globalCfg) {
    this.adapter = adapter;
    this.cfg = deviceCfg;
    this.template = template;
    this.keba = template?.driverHints?.udp?.replyProtocol === 'kebaKeContact';
    this.global = globalCfg || {};

    this.socket = null;
    this.connected = false;
    this.busy = false;
    this._requestTail = Promise.resolve();
    this._requestGeneration = 0;
    this._pendingRequestCancel = null;
    this._nextKebaCommand = 0;
    this._nextKebaRepeat = new Map();

    this.host = (this.cfg.connection && this.cfg.connection.host) ? this.cfg.connection.host : '';
    this.port = (this.cfg.connection && this.cfg.connection.port) ? Number(this.cfg.connection.port) : 7090;
    this.timeoutMs = (this.cfg.connection && this.cfg.connection.timeoutMs) ? Number(this.cfg.connection.timeoutMs) : 1500;
    this.commandPauseMs = (this.cfg.connection && this.cfg.connection.commandPauseMs !== undefined) ? Number(this.cfg.connection.commandPauseMs) : 0;
  }

  async _ensureSocket() {
    if (this.socket) return;
    if (this.keba) {
      const generation = this._requestGeneration;
      const address = isIP(this.host) === 4 ? this.host : (await lookup(this.host, { family: 4 })).address;
      if (generation !== this._requestGeneration) throw new Error('UDP disconnected during address lookup');
      const socket = acquireKebaSocket(this.template.driverHints.udp.localPort, address, this.port);
      this.socket = socket;
      socket.once('close', () => {
        if (this.socket === socket) { this.socket = null; this.connected = false; }
      });
      await socket.ready;
      if (this.socket !== socket) throw new Error('UDP disconnected while binding');
      this.connected = true;
      return;
    }

    // A single socket per device; bind to an ephemeral port.
    const socket = dgram.createSocket('udp4');
    this.socket = socket;

    socket.on('error', (err) => {
      this.adapter && this.adapter.log && this.adapter.log.warn(`[${this.cfg.id}] UDP socket error: ${err.message || err}`);
      // Recreate on next use
      try { socket.close(); } catch { /* a failed bind may already have closed the socket */ }
      if (this.socket === socket) {
        this.socket = null;
        this.connected = false;
      }
    });

    socket.once('close', () => {
      if (this.socket === socket) { this.socket = null; this.connected = false; }
    });
    await new Promise((resolve, reject) => {
      const cleanup = () => {
        socket.off('error', onError);
        socket.off('close', onClose);
      };
      const onError = (error) => { cleanup(); reject(error); };
      const onClose = () => onError(new Error('UDP socket closed while binding'));
      socket.once('error', onError);
      socket.once('close', onClose);
      // Bind to any port; needed to receive responses.
      try {
        socket.bind(0, () => { cleanup(); resolve(); });
      } catch (error) {
        onError(error);
      }
    });

    if (this.socket !== socket) throw new Error('UDP socket disconnected while binding');
    this.connected = true;
  }

  async disconnect() {
    this._requestGeneration += 1;
    if (this._pendingRequestCancel) this._pendingRequestCancel(new Error('UDP disconnected'));
    const socket = this.socket;
    this.socket = null;
    this.connected = false;
    if (socket) {
      try {
        await new Promise(resolve => socket.close(() => resolve()));
      } catch (error) {
        if (error.code !== 'ERR_SOCKET_DGRAM_NOT_RUNNING') throw error;
      }
    }
  }

  _queueRequest(operation, generation = this._requestGeneration) {
    // Polls and control writes share one reply socket. Every operation must use
    // the same queue: the read-only busy flag cannot serialize incoming writes.
    const pending = this._requestTail.then(async () => {
      if (generation !== this._requestGeneration) throw new Error('UDP request cancelled by disconnect');
      return operation(generation);
    });
    this._requestTail = pending.catch(() => {});
    return pending;
  }

  async _paceKeba(cmd) {
    const key = cmd.startsWith('curr ') ? 'curr' : cmd;
    const wait = Math.ceil(Math.max(this._nextKebaCommand, this._nextKebaRepeat.get(key) || 0) - performance.now());
    if (wait > 0) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { this._pendingRequestCancel = null; resolve(); }, wait);
        this._pendingRequestCancel = error => {
          clearTimeout(timer);
          this._pendingRequestCancel = null;
          reject(error);
        };
      });
    }
    const now = performance.now();
    this._nextKebaCommand = now + Math.max(cmd === 'ena 0' ? 2000 : 100, this.commandPauseMs);
    this._nextKebaRepeat.set(key, now + 5000);
  }

  async _sendAndReceiveNow(cmd, generation) {
    if (generation !== this._requestGeneration) throw new Error('UDP request cancelled by disconnect');
    await this._ensureSocket();
    if (this.keba && generation === this._requestGeneration) await this._paceKeba(cmd);
    if (generation !== this._requestGeneration || !this.socket) throw new Error('UDP request cancelled by disconnect');
    assertOperationAllowed();
    const socket = this.socket;

    const payload = Buffer.from(String(cmd), 'utf8');

    return await new Promise((resolve, reject) => {
      let timer = null;
      const onMessage = (msg, rinfo) => {
        // An unsolicited datagram from another endpoint cannot confirm a command.
        if (rinfo && (rinfo.port !== this.port || (isIP(this.host) === 4 && rinfo.address !== this.host))) return;
        const text = msg.toString('utf8').trim();
        if (this.keba) {
          if (/^TCH-ERR\b/i.test(text)) { onError(new Error('KEBA rejected UDP command')); return; }
          const report = /^report (\d+)$/.exec(cmd);
          if (report) {
            const parsed = this._parseJsonReply(text);
            if (String(parsed?.ID) !== report[1]) return;
          } else if (!/^TCH-OK\s*:\s*done\s*$/i.test(text)) return;
        }
        cleanup();
        resolve(text);
      };
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        timer = null;
        socket.off('message', onMessage);
        socket.off('error', onError);
        socket.off('close', onClose);
        if (this._pendingRequestCancel === onError) this._pendingRequestCancel = null;
      };
      const onError = (error) => {
        cleanup();
        reject(error);
      };
      const onClose = () => onError(new Error('UDP socket closed before response'));
      this._pendingRequestCancel = onError;

      timer = setTimeout(() => {
        cleanup();
        if (!this.keba && this.socket === socket) {
          // A delayed reply has no transaction ID. Give the next request a new source port.
          this.socket = null;
          this.connected = false;
          socket.close();
        }
        reject(new Error(`UDP timeout (${this.timeoutMs} ms) for cmd: ${cmd}`));
      }, Math.max(100, this.timeoutMs));

      socket.on('message', onMessage);
      socket.once('error', onError);
      socket.once('close', onClose);

      try {
        const sent = err => { if (err) onError(err); };
        socket.send(payload, 0, payload.length, this.port, this.host, sent);
      } catch (error) {
        onError(error);
      }
    });
  }

  _parseJsonReply(text) {
    if (!text) return null;

    // Some devices send pretty-printed JSON with line breaks; still valid JSON.
    const trimmed = text.trim();

    // Some replies are like: "TCH-OK :done"
    if (trimmed.startsWith('TCH-OK')) {
      return { ok: true, raw: trimmed };
    }

    // Some replies contain leading/trailing garbage; extract first {...} block
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const maybeJson = trimmed.substring(firstBrace, lastBrace + 1);
      try { return JSON.parse(maybeJson); } catch (_) { /* fallthrough */ }
    }

    try { return JSON.parse(trimmed); } catch (_) { /* ignore */ }
    return { raw: trimmed };
  }

  /**
   * Reads all datapoints of this device.
   * Returns a map { dpId: value }.
   */
  async readDatapoints(datapoints) {
    if (this.busy) return {};
    this.busy = true;

    try {
      const dps = (datapoints || []).filter(dp => (dp.source && dp.source.kind === 'udp' && dp.rw !== 'wo'));
      if (!dps.length) return {};

      // Group by read command
      const groups = new Map(); // cmd -> dps
      for (const dp of dps) {
        const src = dp.source || {};
        const r = src.read || {};
        const cmd = (r.cmd || '').trim();
        if (!cmd) continue;
        if (!groups.has(cmd)) groups.set(cmd, []);
        groups.get(cmd).push(dp);
      }

      const result = {};
      const generation = this._requestGeneration;

      for (const [cmd, list] of groups.entries()) {
        const replyText = await this._queueRequest(current => this._sendAndReceiveNow(cmd, current), generation);
        const obj = this._parseJsonReply(replyText);

        for (const dp of list) {
          const src = dp.source || {};
          const r = src.read || {};
          const path = r.jsonPath || src.jsonPath;
          let val = path ? getByJsonPath(obj, path) : obj;

          // Apply common numeric transforms (scaleFactor, invert, etc.)
          if (this.keba && dp.type === 'string') {
            val = typeof val === 'string' ? val : null;
          } else if (this.keba && !Number.isFinite(val)) {
            val = null;
          } else {
            val = applyNumericTransforms(val, src);
          }

          result[dp.id] = val;
        }

        if (!this.keba && this.commandPauseMs > 0) {
          await sleep(this.commandPauseMs);
        }
      }

      return result;
    } finally {
      this.busy = false;
    }
  }

  /**
   * Writes a single datapoint.
   */
  async writeDatapoint(dp, value) {
    const src = dp.source || {};
    if (src.kind !== 'udp') throw new Error('Invalid source kind');

    const w = src.write || {};
    let cmd = '';

    if (w.cmdTemplate) {
      cmd = String(w.cmdTemplate)
        .replace(/\$\{value\}/g, String(value))
        .replace(/\$\{unix\}/g, String(Math.floor(Date.now() / 1000)));
    } else if (w.cmd) {
      cmd = String(w.cmd);
    } else {
      throw new Error('No UDP write command defined');
    }

    if (this.keba) {
      const current = dp.id === 'currentUser_mA';
      if ((!current && dp.id !== 'enableUser') || !Number.isInteger(value) ||
        (current ? (value < 6000 || value > 63000) : (value !== 0 && value !== 1))) {
        throw new Error('Invalid KEBA command value');
      }
      return this._queueRequest(async generation => {
        await this._sendAndReceiveNow(cmd, generation);
        const report = this._parseJsonReply(await this._sendAndReceiveNow('report 2', generation));
        if (report?.[current ? 'Curr user' : 'Enable user'] !== value) {
          throw new Error('KEBA command not confirmed by report 2');
        }
        return true;
      });
    }
    const replyText = await this._queueRequest(generation => this._sendAndReceiveNow(cmd, generation));
    const parsed = this._parseJsonReply(replyText);
    if (parsed && parsed.ok === false) {
      throw new Error(`UDP write failed: ${replyText}`);
    }

    return true;
  }
}

module.exports = {
  UdpDriver,
};
