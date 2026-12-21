// Minimal, zero-dependency MQTT 3.1.1 over WebSocket client (QoS 0)
const enc = new TextEncoder();
const dec = new TextDecoder();

function encodeRemainingLength(len) {
  const bytes = [];
  do {
    let digit = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) digit |= 0x80;
    bytes.push(digit);
  } while (len > 0);
  return bytes;
}

function encodeString(str) {
  const utf8 = enc.encode(str);
  const out = new Uint8Array(2 + utf8.length);
  out[0] = (utf8.length >> 8) & 0xff;
  out[1] = utf8.length & 0xff;
  out.set(utf8, 2);
  return out;
}

function concatBytes(...arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

function buildPacket(headerByte, payload) {
  const rem = encodeRemainingLength(payload.length);
  const out = new Uint8Array(1 + rem.length + payload.length);
  out[0] = headerByte;
  out.set(rem, 1);
  out.set(payload, 1 + rem.length);
  return out;
}

export class MiniMQTT {
  constructor(brokers, clientId) {
    this.brokers = brokers;
    this.brokerIdx = 0;
    this.clientId = clientId;
    this.ws = null;
    this.connected = false;
    this.packetId = 1;
    this.subscriptions = new Set();
    this.onMessage = null;
    this.onStatus = null;
    this._pingTimer = null;
    this._reconnectTimer = null;
    this._buf = new Uint8Array(0);
    this._closed = false;
  }

  connect() {
    if (this._closed) return;
    const url = this.brokers[this.brokerIdx % this.brokers.length];
    try {
      this.ws = new WebSocket(url, ['mqtt']);
      this.ws.binaryType = 'arraybuffer';
    } catch {
      this._scheduleReconnect();
      return;
    }

    const connTimeout = setTimeout(() => {
      if (!this.connected && this.ws) {
        try { this.ws.close(); } catch {}
      }
    }, 6000);

    this.ws.onopen = () => {
      const proto = encodeString('MQTT');
      const flags = new Uint8Array([0x04, 0x02, 0x00, 60]); // v3.1.1, CleanSession, KeepAlive 60s
      const cid = encodeString(this.clientId);
      const pkt = buildPacket(0x10, concatBytes(proto, flags, cid));
      this.ws.send(pkt);
    };

    this.ws.onmessage = (ev) => {
      const chunk = new Uint8Array(ev.data);
      this._buf = concatBytes(this._buf, chunk);
      this._parsePackets(connTimeout);
    };

    this.ws.onclose = () => {
      clearTimeout(connTimeout);
      this._cleanup();
      this._scheduleReconnect();
    };

    this.ws.onerror = () => {
      clearTimeout(connTimeout);
      try { this.ws?.close(); } catch {}
    };
  }

  _parsePackets(connTimeout) {
    while (this._buf.length >= 2) {
      const header = this._buf[0];
      const type = header >> 4;
      let mult = 1;
      let remLen = 0;
      let idx = 1;
      let byte = 0;
      let incomplete = false;
      do {
        if (idx >= this._buf.length) {
          incomplete = true;
          break;
        }
        byte = this._buf[idx++];
        remLen += (byte & 0x7f) * mult;
        mult *= 128;
      } while ((byte & 0x80) !== 0);

      if (incomplete || this._buf.length < idx + remLen) return;

      const body = this._buf.subarray(idx, idx + remLen);
      this._buf = this._buf.subarray(idx + remLen);

      if (type === 2) {
        // CONNACK
        clearTimeout(connTimeout);
        if (body[1] === 0) {
          this.connected = true;
          this.onStatus?.(true);
          for (const topic of this.subscriptions) {
            this._sendSubscribe(topic);
          }
          this._pingTimer = setInterval(() => {
            if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
              this.ws.send(new Uint8Array([0xc0, 0x00]));
            }
          }, 25000);
        }
      } else if (type === 3) {
        // PUBLISH
        const qos = (header >> 1) & 0x03;
        const topicLen = (body[0] << 8) | body[1];
        const topic = dec.decode(body.subarray(2, 2 + topicLen));
        let offset = 2 + topicLen;
        if (qos > 0) offset += 2;
        const payload = dec.decode(body.subarray(offset));
        this.onMessage?.(topic, payload);
      }
    }
  }

  _sendSubscribe(topic) {
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return;
    const pid = this.packetId++ & 0xffff || 1;
    const pidBytes = new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]);
    const tBytes = encodeString(topic);
    const qos = new Uint8Array([0x00]);
    this.ws.send(buildPacket(0x82, concatBytes(pidBytes, tBytes, qos)));
  }

  subscribe(topic) {
    this.subscriptions.add(topic);
    if (this.connected) this._sendSubscribe(topic);
  }

  unsubscribe(topic) {
    this.subscriptions.delete(topic);
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return;
    const pid = this.packetId++ & 0xffff || 1;
    const pidBytes = new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]);
    const tBytes = encodeString(topic);
    this.ws.send(buildPacket(0xa2, concatBytes(pidBytes, tBytes)));
  }

  publish(topic, data) {
    if (!this.connected || this.ws?.readyState !== WebSocket.OPEN) return false;
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    const tBytes = encodeString(topic);
    const pBytes = enc.encode(str);
    this.ws.send(buildPacket(0x30, concatBytes(tBytes, pBytes)));
    return true;
  }

  _cleanup() {
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    this._buf = new Uint8Array(0);
    if (this.connected) {
      this.connected = false;
      this.onStatus?.(false);
    }
  }

  _scheduleReconnect() {
    if (this._closed) return;
    this.brokerIdx += 1;
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(() => this.connect(), 1800);
  }

  close() {
    this._closed = true;
    clearTimeout(this._reconnectTimer);
    this._cleanup();
    try { this.ws?.close(); } catch {}
  }
}
