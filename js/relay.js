'use strict';
/* ================================================================
   RELAY  the detour for when two networks refuse a direct connection.
   Some mobile carriers, schools and offices block browsers from linking
   up directly, but almost every network allows an ordinary secure web
   connection. So both sides connect outwards to a shared message server
   (MQTT over a secure WebSocket) and it passes their messages across.
   Whoever holds a room listens here; a guest only comes if the direct
   way fails. Messages are locked with a key made from the room code.
   RELAYS are free public test servers: fine for a few friends, with no
   promises. For your own, set window.skidloopRelay to a list of wss://
   addresses before the game loads, the same list for every player.
   ================================================================ */
const RELAYS = window.skidloopRelay || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const RELAY_EVERY = 90;                                    // ms between messages each way

/* just enough MQTT 3.1.1: connect, listen to one topic, send, stay alive */
class Mqtt {
  constructor(url, topic, onUp, onMessage, onDown) {
    this.up = false; this.buf = new Uint8Array(0); const text = q => { const b = new TextEncoder().encode(q); return [b.length >> 8, b.length & 255, ...b]; }; this.text = text;
    const w = this.ws = new WebSocket(url, 'mqtt'); w.binaryType = 'arraybuffer';
    const down = () => { if (this.dead) return; this.dead = true; this.up = false; clearInterval(this.ping); clearTimeout(this.late); try { w.close(); } catch {} onDown?.(this); };
    this.late = setTimeout(() => { if (!this.up) down(); }, 10000); w.onclose = w.onerror = down; this.stop = () => { onDown = null; down(); };
    w.onopen = () => this.packet(0x10, [...text('MQTT'), 4, 2, 0, 60, ...text('at' + Math.random().toString(36).slice(2, 14))]);
    w.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b;
      for (;;) {                                           // one packet at a time: they may arrive joined or cut
        const q = this.buf; let n = 0, i = 1, m = 1, more = true; while (more) { if (i >= q.length) return; if (i > 4) return down(); n += (q[i] & 127) * m; m *= 128; more = q[i++] & 128; } if (n > 60000) return down(); if (q.length < i + n) return;
        const type = q[0] >> 4, p = q.subarray(i, i + n); this.buf = q.slice(i + n);
        if (type === 2) { if (p[1]) return down(); this.packet(0x82, [0, 1, ...text(topic), 0]); this.ping = setInterval(() => this.packet(0xC0, []), 25000); }
        else if (type === 9) { if (p[2] > 2) return down(); this.up = true; clearTimeout(this.late); onUp(this); }
        else if (type === 3) { const t = (p[0] << 8) | p[1]; onMessage(p.slice(2 + t + (q[0] & 6 ? 2 : 0)), this); }
      } };
  }
  packet(head, body) { if (this.ws.readyState !== 1) return; const len = []; let n = body.length; do { len.push((n % 128) | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); const b = new Uint8Array(1 + len.length + body.length); b[0] = head; b.set(len, 1); b.set(body, 1 + len.length); this.ws.send(b); }
  send(topic, bytes) { if (this.ws.bufferedAmount > 65536) return; const t = this.text(topic), b = new Uint8Array(t.length + bytes.length); b.set(t); b.set(bytes, t.length); this.packet(0x30, b); }
}
/* room code -> a topic nobody can read the code from, and a key to lock messages with */
async function relayKeys(code) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('air-time room'), iterations: 150000 }, raw, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { topic: 'airtime/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join(''),
    async lock(m) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(m)))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); return b; },
    async open(b) { try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch { return null; } } };
}
/* Looks like a direct connection to the rest of the code: open, send, close, and on('open' | 'data' | 'close').
   Sends at a steady pace, folding whatever piles up in between into one message. */
class RelayConn {
  constructor(peer, out) { this.peer = peer; this.out = out; this.open = false; this.relay = true; this.subs = {}; this.next = null; }
  on(n, f) { (this.subs[n] ||= []).push(f); }
  emit(n, q) { (this.subs[n] || []).forEach(f => f(q)); }
  send(m) { const n = this.next; this.next = !n ? { ...m } : { ...n, ...m, ...(n.u || m.u ? { u: { ...n.u, ...m.u } } : {}), ...(n.x || m.x ? { x: [...(n.x || []), ...(m.x || [])] } : {}) }; if (m.x && this.next.u) this.next.u = { ...this.next.u }; if (m.x && !m.u) for (const p of m.x) delete this.next.u?.[p];
    if (this.timer) return; const gap = RELAY_EVERY - (performance.now() - (this.sent || -1e9)); this.timer = setTimeout(() => { this.timer = 0; this.sent = performance.now(); const q = this.next; this.next = null; if (q && this.open) this.out(q); }, Math.max(0, gap)); }
  shut() { if (this.over) return; this.over = true; this.open = false; clearTimeout(this.timer); this.emit('close'); }
  close() { if (this.over) return; this.out({ bye: 1 }); this.shut(); }
}
/* the holder's side: listens on every relay and hands over each guest as a connection */
class RelayHost {
  constructor(code, taken, onGuest) {
    this.alive = !!window.crypto?.subtle; this.links = []; this.guests = new Map(); if (!this.alive) return;
    relayKeys(code).then(K => { const start = (url, wait) => { if (!this.alive) return; const link = new Mqtt(url, K.topic + '/h', () => { wait = 4000; drawNet(); }, async (b, via) => {
      if (b.length > 4000) return; const e = await K.open(b); if (!this.alive || !e || typeof e.i !== 'string' || !/^[\w-]{8,64}$/.test(e.i)) return; let c = this.guests.get(e.i);
      if (e.hi) { if (c || taken(e.i) || this.guests.size > 24) return; c = new RelayConn(e.i, async m => via.send(K.topic + '/' + e.i, await K.lock(m))); c.via = via; this.guests.set(e.i, c); c.on('close', () => { if (this.guests.get(e.i) === c) this.guests.delete(e.i); }); onGuest(c); c.open = true; c.emit('open'); return; }
      if (!c || c.via !== via) return; if (e.m?.bye) c.shut(); else if (e.m) c.emit('data', e.m);
    }, l => { drawNet(); for (const c of [...this.guests.values()]) if (c.via === l) c.shut(); if (this.alive) setTimeout(() => start(url, Math.min(60000, wait * 2)), wait); }); this.links = this.links.filter(l => !l.dead); this.links.push(link); }; for (const u of RELAYS) start(u, 4000); }).catch(() => {});
  }
  reached() { return this.links.filter(l => l.up).length; }
  stop() { this.alive = false; const g = [...this.guests.values()]; g.forEach(c => c.close()); setTimeout(() => this.links.forEach(l => l.stop()), g.length ? 400 : 0); }
}
/* the guest's side: knocks on every relay and keeps the one that answers first */
function relayGuest(code, me) {
  const conn = new RelayConn('holder', () => {}); if (!window.crypto?.subtle) return conn; let links = [], knock; const reached = new Set();
  conn.report = () => reached.size ? `This device reached ${reached.size} of ${RELAYS.length} backup relays, but the room did not answer there: its owner may have an older version of the game open, or their network blocks relays.` : 'This device could not reach any backup relay.';
  const end = conn.shut.bind(conn); conn.shut = () => { clearInterval(knock); end(); setTimeout(() => links.forEach(l => l.stop()), 300); };
  relayKeys(code).then(K => { if (conn.over) return; const hi = l => reached.add(l) && K.lock({ i: me, hi: 1 }).then(b => { if (!conn.open && !conn.over && l.up) l.send(K.topic + '/h', b); });
    links = RELAYS.map(url => new Mqtt(url, K.topic + '/' + me, hi, async (b, via) => { const m = await K.open(b); if (!m || conn.over || (conn.via && conn.via !== via)) return;
      if (!conn.open) { if (m.bye) return; conn.via = via; conn.out = async q => via.send(K.topic + '/h', await K.lock({ i: me, m: q })); conn.open = true; clearInterval(knock); links.filter(l => l !== via).forEach(l => l.stop()); conn.emit('open'); }
      if (m.bye) conn.shut(); else conn.emit('data', m); }, l => { if (conn.via === l) conn.shut(); }));
    knock = setInterval(() => links.forEach(l => l.up && hi(l)), 1200); }).catch(() => {});
  return conn;
}
