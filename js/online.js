'use strict';
/* ================================================================
   ONLINE ROOMS
   Every page in a room shares its vehicle's state about 20 times a second.
   Friends you can touch are drawn where they are by now (live). Friends
   in another race are see-through and a moment in the past (sample).
   host.js turns the first kind into something to bump into and kick. What arrives was written by other people's pages, so
   it is checked, and names are only ever drawn as text.
   ================================================================ */
const GHOST_COLORS = ['#e8488a', '#1f86ff', '#2fa84f', '#8a4fd6', '#e5533d', '#12a5a0', '#c98a00', '#b0307a'];
const NUMS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'turn', 'lean', 'wrot', 'open', 'speed', 'susp', 'p'];   // order on the wire
const CODE = /^[A-HJKMNP-Z2-9]{4}$/, LAG = 130, SHOWN = coarse ? 7 : 15;
const cleanName = q => (typeof q === 'string' ? q : '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const hue = peer => { let h = 7; for (const c of String(peer)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return GHOST_COLORS[h % GHOST_COLORS.length]; };
const net = { api: null, state: 'connecting', why: '', room: null, code: '', name: cleanName(load('skidloop.name', '')) || 'Driver ' + (10 + Math.floor(Math.random() * 90)), up: false, ghosts: new Map(), boot: null, bump: null, heard: 0, sent: 0, open: [], offs: [], me: '' };

/* the host is whoever holds the room. Alone, that is you */
const hostId = () => !net.room ? '' : net.api?.direct ? net.room.id : [net.me, ...net.ghosts.keys()].sort()[0], boss = () => !net.room || (net.api?.direct ? !!net.room.host : hostId() === net.me), hostName = () => net.ghosts.get(hostId())?.name || 'The host', roomCount = () => net.room ? 1 + net.ghosts.size : 1;

/* --- a ghost: its own copy of a vehicle, see-through and tinted --- */
class Ghost {
  constructor(peer, solid) { this.peer = peer; this.solid = solid; this.color = hue(peer); this.name = ''; this.buf = []; this.offset = null; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.lean = new THREE.Group(); this.lift = new THREE.Group(); this.seat = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.lean); this.lean.add(this.lift); this.lift.add(this.seat); this.root.visible = false; this.mats = []; this.spin = 0; this.alpha = 0; scene.add(this.root); }
  build(vehicle, look = this.look || LOOK0) {
    this.strip(); this.vehicle = vehicle; this.look = look; this.wear = makeOutfit(look, .5); this.livery = makeLivery(vehicle, cleanPaint(this.paint, vehicle), .5); const m = this.m = MAKE[vehicle](this.livery); m.driver = makeDriver(SEATS[vehicle], this.wear, look.body); m.body.add(m.driver.root); this.wing = makeGlider(cleanPaint(this.paint, vehicle), .5); m.root.add(this.wing.g);
    const seen = new Map(), tint = new THREE.Color(this.color);
    m.root.traverse(o => { if (!o.isMesh) return; if (this.solid) { o.castShadow = false; return; } o.castShadow = o.receiveShadow = false; o.renderOrder = 4;
      if (o.material.userData.fire) return; if (!seen.has(o.material)) { const q = o.material.clone(); if (shiny.has(o.material)) q.envMapIntensity *= .5; q.transparent = true; const suit = Object.values(this.wear).includes(o.material) || Object.values(this.livery).includes(o.material) || o.material.map === this.wing.tex; q.color.lerp(tint, suit ? .12 : .68); if (q.emissive) q.emissive.copy(tint).multiplyScalar(suit ? .1 : .3); this.mats.push(q); seen.set(o.material, q); } o.material = seen.get(o.material); });
    if (this.peer && this.friend && this.solid) { bake(m); if (!coarse) m.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
    this.seat.add(m.root); const [y, z] = m.axle; this.lift.position.set(0, y, z); this.seat.position.set(0, -y, -z);
  }
  setSolid(on) { if (on === !!this.solid) return; this.solid = on; this.alpha = 0; if (this.vehicle) this.build(this.vehicle); }      // friends you can touch look solid. The rest are see-through
  label(name) {
    if (this.tag && name === this.name) return; this.name = name; if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); this.root.remove(this.tag); }
    const map = canvasTex(320, 80, (c, w, h) => { c.font = '800 40px "Barlow Condensed", sans-serif'; const tw = Math.min(w - 20, c.measureText(name).width + 44), x = (w - tw) / 2; c.fillStyle = this.color; c.beginPath(); c.roundRect(x, 8, tw, 60, 14); c.fill(); const h6 = parseInt(this.color.slice(1), 16); c.fillStyle = (h6 >> 16) * .3 + (h6 >> 8 & 255) * .59 + (h6 & 255) * .11 > 150 ? '#1b1920' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, 40, w - 40); });
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); this.tag.scale.set(2.4, .6, 1); this.tag.position.y = 2.75; this.tag.renderOrder = 6; this.root.add(this.tag);
  }
  strip() { if (!this.m) return; seatRider(this.m); const g = new Set(); this.m.root.traverse(o => { if (o.isMesh) g.add(o.geometry); if (o.isInstancedMesh) o.dispose(); }); g.forEach(q => q.dispose()); this.mats.forEach(q => q.dispose()); this.mats = []; this.wear?.dispose(); this.wing?.tex.dispose(); this.livery?.dispose(); this.m.flames.forEach(q => { q.userData.m.dispose(); q.userData.glow.material.dispose(); }); for (const o of [...this.m.lights.head, ...this.m.lights.tail]) o.material.dispose(); this.seat.clear(); this.m = null; }
  drop() { this.strip(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } scene.remove(this.root); }
  take(d) {                                                // one state from the network
    if (!d || typeof d !== 'object' || !Array.isArray(d.n) || d.n.length !== NUMS.length || !d.n.every(Number.isFinite) || !Number.isFinite(d.t) || Math.abs(d.n[0]) > 900 || Math.abs(d.n[2]) > 900 || Math.abs(d.n[1]) > 90) return;
    const last = this.buf.at(-1); if (last && d.t <= last.t) return;
    const q = { t: d.t, k: Number(d.k) || 0, d: clamp(Number(d.d) || 0, -1, 1), tr: typeof d.r === 'string' ? d.r.slice(0, 12) : '' }; NUMS.forEach((n, i) => q[n] = d.n[i]);
    if (Array.isArray(d.w) && d.w.length === 9 && d.w.every(Number.isFinite)) { const [x, y, z, yaw, ang, t, sd, tip, up] = d.w, o = last?.down || { x, y, z, yaw, ang, tip }; q.down = { x, y, z, yaw, ang, t, sd: sd < 0 ? -1 : 1, tip, up: clamp(up, 0, 1), px: o.x, py: o.y, pz: o.z, pyaw: o.yaw, pang: o.ang, ptip: o.tip }; }      // knocked off: where the rider is
    const off = performance.now() - d.t, want = last && this.offset !== null ? clamp(off - this.offset + d.t - last.t + 35, LAG, 480) : LAG; this.lag = this.lag === undefined ? LAG : want > this.lag ? this.lag + (want - this.lag) * .25 : this.lag + (want - this.lag) * .01; this.offset = this.offset === null || Math.abs(off - this.offset) > 1500 ? off : off < this.offset ? off : this.offset + (off - this.offset) * .02;      // follow the fastest deliveries
    this.buf.push(q); if (this.buf.length > 40) this.buf.shift(); this.seen = performance.now();
  }
  /* Where they are now, not where they were when the message left: their last state carried on along its path for as long as
     it took to get here, and eased into place. Both sides do this, so a bump looks like a bump on both screens. */
  live(now) {
    const b = this.buf, s = this.sample(now); if (!s) return null; const c = b.at(-1), a = b.at(-2) || c, D = this.at, ms = clamp(now - (this.atT ?? now), 0, 100); this.atT = Math.max(now, this.atT || 0); let g = { x: s.v.x, y: s.v.y, z: s.v.z, yaw: s.v.yaw }, vx = 0, vy = 0, vz = 0;
    if (!c.down && this.offset !== null) {
      const lag = clamp(now - this.offset - c.t + (this.trip || 0), 0, 300) * .06, dt = Math.max(1, (c.t - a.t) * .06), dx = c.x - a.x, dz = c.z - a.z, L = Math.hypot(dx, dz), jump = L > 14, sp = jump ? 0 : c.speed * .01, ux = L > .25 && !jump ? dx / L * Math.sign(c.speed || 1) : Math.sin(c.yaw), uz = L > .25 && !jump ? dz / L * Math.sign(c.speed || 1) : Math.cos(c.yaw), w = jump ? 0 : clamp(wrap(c.yaw - a.yaw) / dt, -.05, .05), h = w * lag / 2, up = c.k & 1 || jump ? clamp((c.y - a.y) / dt, -.12, .12) : (c.y - a.y) / dt;
      vx = (ux * Math.cos(h) + uz * Math.sin(h)) * sp; vz = (uz * Math.cos(h) - ux * Math.sin(h)) * sp; vy = jump ? 0 : up - (c.k & 1 ? 0 : .0065 * lag); g = { x: c.x + vx * lag, y: c.y + vy * lag, z: c.z + vz * lag, yaw: c.yaw + w * lag };
    }
    if (!D || Math.hypot(g.x - D.x, g.z - D.z) > 7 || ms > 90) this.at = { ...g }; else { const e = 1 - Math.exp(-ms * .012), n = ms * .06; D.x += vx * n; D.y += vy * n; D.z += vz * n; for (const q of ['x', 'y', 'z']) D[q] += (g[q] - D[q]) * e; D.yaw += wrap(g.yaw - D.yaw) * e; }
    return { v: { ...s.v, ...this.at }, near: s.near };
  }
  draw(now, dt, show) { const s = this.m && show ? (this.solid ? this.live(now) : this.sample(now)) : null; if (!s) { this.root.visible = false; if (this.m) seatRider(this.m); return; } this.show(s.v, s.near, now, dt); }
  sample(now) {                                              // where they are at this instant, from the states either side of it
    const b = this.buf; if (!b.length) return null;
    const t = now - this.offset - (this.lag || LAG); while (b.length > 2 && b[1].t <= t) b.shift();
    const a = b[0], c = b[1] || a, jump = Math.hypot(c.x - a.x, c.z - a.z) > 14; let u = c === a ? 0 : (t - a.t) / (c.t - a.t); u = jump ? (u >= 1 ? 1 : 0) : clamp(u, 0, 1 + Math.min(4, 180 / Math.max(1, c.t - a.t)));      // coast briefly if the next one is late
    const v = {}; for (const n of NUMS) v[n] = n === 'yaw' ? a.yaw + wrap(c.yaw - a.yaw) * u : lerp(a[n], c[n], u); const near = u < .5 ? a : c; if (a.tr.split(':', 2).join() !== c.tr.split(':', 2).join() || c.p < a.p) v.p = near.p; return { v, near: c.down ? { ...c, al: clamp(u, 0, 1) } : near.down ? c : near };
  }
  show(v, near, now, dt) {                                   // v = where it is this instant, near = the state it is closest to
    const m = this.m, boost = near.k & 2, slew = (n, on, r) => this[n] = (this[n] || 0) + ((on ? 1 : 0) - (this[n] || 0)) * Math.min(1, dt * r);
    this.root.visible = true; this.root.position.set(v.x, v.y + .03, v.z); this.root.rotation.y = v.yaw; this.tilt.rotation.set(v.pitch, 0, v.roll, 'YXZ'); this.lean.rotation.z = v.lean * m.lean; this.lift.rotation.x = -v.wrot;
    flyWing(this.wing, SEATS[this.vehicle].hips, clamp(v.open, 0, 1), clamp(v.turn, -1, 1), now); this.wing.lines.material.opacity = this.alpha;
    if (m.springs) m.body.position.y = -clamp(v.susp, -.2, .2);
    const [g0, dir] = near.tr.split(':'), id = g0 + ':' + dir, gl = g0[0] === 'g', g = gl ? g0.slice(1) : g0, known = ['up', 'down', 'left', 'right'].includes(dir), T = !known ? null : g === 'F' ? { side: dir === 'left' ? -1 : dir === 'right' ? 1 : 0, dir, gl, t: clamp(v.p, 0, 1), dur: 1 } : ['A', 'B', 'AB'].includes(g) ? { id: 1, gl, g, dir, t: clamp(v.p, 0, 1), dur: 1 } : null;
    poseVehicle(m, this.vehicle, { turn: clamp(v.turn, -1, 1), drift: Math.sign(near.d), susp: v.susp, wrot: v.wrot, boost, wob: 0, tilt: this.tilt, wing: this.wing.g, look: slew('back', v.speed < -1, 6), up: slew('up', !(near.k & 1) && v.open < .1 && !T, 5), open: clamp(v.open, 0, 1), now, al: near.al, down: near.down, still: near.down ? 0 : slew('rest', (near.k & 1) && Math.abs(v.speed) < 1.5, 5), act: ACT_ID.test(id) ? { id, u: clamp(v.p, 0, 1), aim: near.tr.split(':')[2] ? clamp(+near.tr.split(':')[2] || 0, -180, 180) : null } : null, cheer: g === 'C' ? { kind: clamp(+dir | 0, 0, 4), u: clamp(v.p, 0, 1) } : null }, T, 0);
    m.steer(clamp(v.turn, -1, 1), Math.sign(near.d)); this.spin += v.speed * .6 * dt; for (const w of m.wheels) w.spin.rotation.x = this.spin / w.r;
    { const c = FIRE[near.k & 8 ? 'nitro' : near.k & 16 ? 'mini3' : 'mini2']; m.flames.forEach(q => { q.visible = !!boost; const u = q.userData.m.uniforms; u.a.value.set(c[0]); u.b.value.set(c[1]); u.jet.value = near.k & 8 ? 1 : 0; u.k.value = this.alpha; q.userData.glow.material.color.set(c[0]); q.userData.glow.material.opacity = this.alpha * .4; q.scale.setScalar(1.15); }); }
    lightUp(m, near.k & 64, dt, this.solid ? 1 : this.alpha);
    // fade out when close, so nobody blocks your view, and when they have gone quiet
    const d = viewDist(v.x, v.y, v.z), mine = Math.hypot(v.x - k.x, v.z - k.z), away = !this.solid && (near.k & 4 || now - this.seen > 4000);
    if (this.solid) this.alpha = 1; else { const goal = (away ? .2 : .66) * clamp((d - 1.5) / 5, .12, 1) * (mode === 'title' ? 1 : lerp(.45, 1, clamp((mine - 1) / 4, 0, 1))); this.alpha += (goal - this.alpha) * Math.min(1, dt * 8); for (const q of this.mats) q.opacity = this.alpha; }
    if (this.tag) { const z = clamp(d / 14, .8, 4.5); this.tag.scale.set(2.4 * z, .6 * z, 1); this.tag.position.y = m.wing + .55 + z * .2; this.tag.material.opacity = away ? .4 : clamp((d - 2) / 4, 0, 1) * .95; }
  }
}

/* --- sending --- */
const r3 = v => Math.round(v * 1000) / 1000;
function myState(now, wallAtt = att) {
  if (TRIAL.watch && k === TRIAL.watch.k) { const w = TRIAL.watch; TRIAL.watch = null; k = me; try { const s = myState(now, null); s.k |= 4; return s; } finally { k = w.k; TRIAL.watch = w; } }      // friends see you parked while you watch a ghost
  const A0 = actNow(0), T = k.trick, spin = k.spin ? (k.oiled ? k.spin / P.oilT * Math.PI * 4 : k.spin * .22) : 0;
  return { t: Math.round(now), k: (k.grounded ? 1 : 0) | (boostKind() === 'mini3' ? 16 : 0) | (boostKind() ? 2 : 0) | (k.boost.nitro > 0 ? 8 : 0) | (mode === 'pause' ? 4 : 0) | (k.out || k.glide || k.pipe || k.gone || k.safe2 > 0 ? 32 : 0) | (k.braking ? 64 : 0), ...(k.down ? { w: pack(k.down) } : {}), d: k.drift, r: T ? (T.gl ? 'g' : '') + (T.id ? T.g : 'F') + ':' + T.dir : A0 ? A0.id + (A0.aim == null ? '' : ':' + A0.aim) : k.cheer ? 'C:' + k.cheer.kind : '',
    n: [k.x, k.y - (k.grounded ? k.sink : 0), k.z, wallAtt ? wallAtt.yaw : wrap(k.yaw + spin), wallAtt ? wallAtt.pitch : k.pitch, wallAtt ? wallAtt.roll : k.roll, k.vis, k.lean, k.wrot, k.open, k.speed, k.susp, T ? T.t / T.dur : A0 ? A0.u : k.cheer ? k.cheer.t / k.cheer.dur : 0].map(r3) };
}
const dressed = () => outfit.body + outfit.main + outfit.accent + paints[vid].main + paints[vid].accent; let worn = dressed(), wornT = 0; const wearing = () => worn;                      // build, suit, trim, bodywork, bodywork trim: m#d62839#f4f1e8#ff6a1f#f4f1e8
function netSend(now, force) {
  if (!net.room || (!force && now - net.sent < 50)) return; net.sent = now;
  const T = { t: Math.round(Math.abs(now - t0) < 200 ? t0 - acc : now) }, more = { h: net.boot, j: net.bump || null, l: Math.round(net.room.lat || 0) };
  net.room.presence(mode === 'title' ? { s: null, v: vid, n: net.name, o: wearing(), g: null, e: null, h: null, w: boss() ? hostRules().w : null, ...frontNews(), ...boardNews(now), ...ghostNews(now) } : { s: { ...myState(now), ...T }, v: vid, n: net.name, o: wearing(), ...raceNews(), ...more, w: boss() ? hostRules().w : null, ...frontNews(), ...boardNews(now), ...ghostNews(now) }).catch(() => {});
}
/* --- receiving --- */
function netPeers({ joined, left, updated }) {
  for (const p of left) { const g = net.ghosts.get(p.peer); if (g) { if (g.name) note(g.name + ' left', '#fff8e8'); g.drop(); net.ghosts.delete(p.peer); } }
  for (const p of [...joined, ...updated]) {
    if (p.sameTab || p.kind !== 'viewer') { if (p.sameTab) net.me = p.peer; continue; }
    let g = net.ghosts.get(p.peer); const q = p.presence || {}; if (!g) { g = new Ghost(p.peer, true); g.friend = true; net.ghosts.set(p.peer, g); } g.lat = Number.isFinite(q.l) ? clamp(q.l, 0, 250) : 0;
    const name = cleanName(q.n) || 'Driver'; if (q.n && !g.name) note(name + ' joined', g.color); if (q.n) g.label(name);
    const o = typeof q.o === 'string' && /^([mf])(#[0-9a-f]{6})(#[0-9a-f]{6})(?:(#[0-9a-f]{6})(#[0-9a-f]{6}))?$/i.exec(q.o), v = Object.hasOwn(VEHICLES, q.v) ? q.v : g.vehicle;
    if (v && (g.vehicle !== v || (o && o[0] !== g.worn))) { if (o) { g.worn = o[0]; g.paint = o[4] ? { main: o[4], accent: o[5] } : null; } g.build(v, o ? cleanLook({ body: o[1], main: o[2], accent: o[3] }) : undefined); }
    if (q.s) g.take(q.s); else g.buf = []; hearFront(g, q.f); hearTime(q.y); hearGhost(g, q.q); hearRules(g, q.w, q.g); heardRace(g, q); hearBoot(g, q.h); hearBump(g, q.j); hearClaim(g, q.c);
  }
  drawNet();
}
function netDraw(now, dt) {
  if (mode === 'show') { for (const g of net.ghosts.values()) g.root.visible = false; return; }
  if (!net.ghosts.size) return; if (mode !== 'race' && mode !== 'count') stepRivals();
  const list = [...net.ghosts.values()].map(g => { const b = g.buf.at(-1); return [g, b ? Math.hypot(b.x - k.x, b.z - k.z) : 1e9]; }).sort((a, b) => a[1] - b[1]); list.forEach(([g], i) => g.draw(now, dt, i < SHOWN));
}
/* --- rooms --- */
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
async function netJoin(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!net.api || net.busy) return;
  if (!CODE.test(code)) { net.why = 'Room codes are four letters or numbers, such as K7QP.'; drawNet(true); return; }
  if (code === net.code) return; net.busy = true; net.why = ''; netLeave(true); drawNet(true);
  try {
    const room = await net.api.join('skid-' + code.toLowerCase()); net.room = room; net.code = code; net.sent = 0;
    net.offs = [room.onPeers(netPeers, e => netLost(e))]; room.extra = botNews; room.onExtra = hearBots; net.api.presence({ room: code }).catch(() => {}); netSend(performance.now(), true); try { history.replaceState(null, '', '#room-' + code.toLowerCase()); } catch {}
  } catch (e) { net.why = e?.code === 'blocked' ? 'Found the room, but could not get through to it. ' + (e.report || '') + ' If you are on the same Wi-Fi as the room\'s owner, let someone on mobile data create the room instead, or join it first and then try again.' : e?.code === 'limit_reached' ? 'That room cannot take anyone else right now. Try again in a moment.' : e?.code === 'not_permitted' || e?.code === 'not_granted' ? 'Your account cannot use rooms on this page.' : 'Could not join. Check your connection and try again.'; }
  net.busy = false; drawNet(true);
}
function netLost(e) { netLeave(true); net.why = e?.code === 'limit_reached' ? 'That room is full.' : 'The room was disconnected.' + (e?.code === 'upstream_error' ? ' You can join it again.' : ''); drawNet(true); }
function netLeave(silent) {
  if (net.room) { net.offs.forEach(q => q()); net.room.leave().catch(() => {}); net.api?.presence({ room: null }).catch(() => {}); }
  const had = !!net.room; net.room = null; net.code = ''; net.ghosts.forEach(g => g.drop()); net.ghosts.clear(); if (had) { dropRules(); drawField(); } if (!silent) { net.why = ''; try { history.replaceState(null, '', location.pathname + location.search); } catch {} drawNet(true); }
}
function netLobby() {                                       // rooms other people on this page are in
  const n = new Map(); for (const p of net.api.peers()) { const c = p.presence?.room; if (!p.sameTab && typeof c === 'string' && CODE.test(c)) n.set(c, (n.get(c) || 0) + 1); }
  const open = [...n].sort((a, b) => b[1] - a[1]).slice(0, 6); if (JSON.stringify(open) !== JSON.stringify(net.open)) { net.open = open; drawNet(); }
}
/* --- rooms without Claude, for when the game is hosted elsewhere such as GitHub Pages ---
   Browsers connect directly to each other. PeerJS's free public server only introduces them.
   When a network will not allow that, relay.js carries the messages instead.
   Whoever opens a room first holds its name and passes states along to the rest. If they leave,
   the others go back to the same name and one of them takes over.
   To use your own server, set window.skidloopPeer to PeerJS options before this script. */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', ROOM_MAX = 12, HELPERS = 2;
const wait = ms => new Promise(q => setTimeout(q, ms));
let peerLib = null;
const loadPeer = () => peerLib ??= new Promise((ok, no) => { const e = document.createElement('script'); e.src = PEER_LIB; e.onload = ok; e.onerror = () => { peerLib = null; e.remove(); no({ code: 'upstream_error' }); }; document.head.append(e); });
function openPeer(id) {
  return new Promise((ok, no) => { const o = window.skidloopPeer || {}, p = id ? new window.Peer(id, o) : new window.Peer(o); let done = false;
    const stop = e => { if (done) return; done = true; p.destroy(); no(e); }; setTimeout(() => stop({ type: 'timeout' }), 12000);
    p.on('open', () => { if (!done) { done = true; ok(p); } }); p.on('error', stop); });
}
class DirectRoom {
  constructor(id) { this.id = id; this.alive = true; this.states = new Map(); this.conns = new Map(); this.dirty = new Set(); this.mine = {}; this.handler = null; this.peer = null; this.host = false; this.helped = new Map(); this.via = new Map(); }
  who(p) { return { peer: p, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: this.states.get(p) || {}, updatedAt: Date.now() }; }
  tell(kind, list) { if (list.length && this.alive) this.handler?.({ peers: [], joined: [], left: [], updated: [], [kind]: list }); }
  put(p, state) { if (p === this.peer?.id || !state || typeof state !== 'object' || Array.isArray(state) || (!this.states.has(p) && this.states.size >= ROOM_MAX)) return; const had = this.states.has(p); this.states.set(p, state); this.dirty.add(p); this.tell(had ? 'updated' : 'joined', [this.who(p)]); }
  gone(p) { if (!this.states.has(p)) return; const w = this.who(p); this.states.delete(p); this.tell('left', [w]); }
  async start() {
    for (let i = 0; i < 4 && this.alive; i++) {
      try { this.peer = await openPeer(this.id); if (!this.alive) return this.peer.destroy(); return this.beHost(); } catch (e) { if (e?.type !== 'unavailable-id') throw { code: 'upstream_error' }; }
      this.peer = await openPeer().catch(() => { throw { code: 'upstream_error' }; }); if (!this.alive) return this.peer.destroy();
      const res = await this.reach(); if (res === 'ok') return; this.peer.destroy(); if (res !== 'absent') throw { code: res, report: this.report };
      await wait(600 + Math.random() * 900);                                          // the holder has just left: go round again
    }
    throw { code: 'upstream_error' };
  }
  reach() {                                                 // straight to the holder if the networks allow it, otherwise through a friend or by relay
    return new Promise(ok => { let open = false, detour = null, clock = 0, asked = 0; const friends = []; const direct = this.peer.connect(this.id, { serialization: 'json', reliable: false });
      const end = q => { if (open) return; open = true; clearTimeout(clock); clearTimeout(limit); for (const c of [detour, direct, ...friends]) if (c && this.link !== c) c.close(); if (q === 'blocked') this.report = detour?.report?.() || ''; ok(q); };
      const limit = setTimeout(() => end('blocked'), 35000);
      const wire = c => {
        c.on('open', () => { if (open) return c.close(); this.host = false; this.link = c; this.heard = Date.now(); this.run(); end('ok'); if (c === direct) this.help(); });
        c.on('data', m => { if (this.link !== c) return; this.heard = Date.now(); if (Number.isFinite(m?.q)) { const l = clamp((performance.now() - m.q) / 2, 0, 250) + (Number.isFinite(m.l) ? clamp(m.l, 0, 250) : 0); this.lat = this.lat === undefined || l < this.lat ? l : this.lat + (l - this.lat) * .1; } if (m?.b) this.onExtra?.(m.b); if (m?.full) { this.full = true; return this.lost(); } if (m?.u && typeof m.u === 'object') for (const p of Object.keys(m.u).slice(0, ROOM_MAX + 1)) this.put(p, m.u[p]); if (Array.isArray(m?.x)) m.x.forEach(p => this.gone(p)); if (m?.u || m?.x) for (const b of this.helped.values()) if (b.open && !(b.dataChannel?.bufferedAmount > 65536)) b.send(m); });
        c.on('close', () => { if (this.link === c) this.lost(); });
      };
      const ask = () => { if (open || !this.alive || asked++ > 3) return; for (let i = 1; i <= HELPERS; i++) { const c = this.peer.connect(`${this.id}-via${i}`, { serialization: 'json', reliable: false }); if (c) { c.friend = true; friends.push(c); wire(c); } } setTimeout(ask, 8000); };
      const around = () => { if (open || detour || !this.alive) return; detour = relayGuest(this.id, this.peer.id); wire(detour); ask(); };
      wire(direct); clock = setTimeout(around, 3000); this.peer.on('error', e => e.type !== 'peer-unavailable' ? around() : String(e.message).endsWith(this.id) ? end('absent') : 0); });
  }
  /* A guest with a direct line to the holder also answers for the room, for anyone who can reach them but not the holder.
     Two devices on one Wi-Fi often cannot see each other, while both can reach a phone on mobile data. */
  async help() {
    const link = this.link; for (let i = 1; i <= HELPERS; i++) {
      let p; try { p = await openPeer(`${this.id}-via${i}`); } catch (e) { if (e?.type === 'unavailable-id') continue; return; }
      if (!this.alive || this.link !== link) return p.destroy(); this.helper = p; p.on('error', () => {}); p.on('disconnected', () => { if (this.helper === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); });
      const up = m => { if (this.link?.open) this.link.send(m); };
      p.on('connection', c => {
        c.on('open', () => { if (this.helper !== p || this.helped.has(c.peer) || this.helped.size >= ROOM_MAX) return c.close(); c.heard = Date.now(); this.helped.set(c.peer, c); const u = { [this.peer.id]: this.mine }; for (const [q, v] of this.states) u[q] = v; c.send({ u }); });
        c.on('data', m => { if (this.helped.get(c.peer) !== c) return; c.heard = Date.now(); if (Number.isFinite(m?.p)) c.send({ q: m.p, l: Math.round(this.lat || 0) }); if (m?.s && JSON.stringify(m.s).length < 1200) up({ f: { [c.peer]: m.s } }); });
        c.on('close', () => { if (this.helped.get(c.peer) !== c) return; this.helped.delete(c.peer); up({ fx: [c.peer] }); });
      }); return;
    }
  }
  unhelp() { const p = this.helper, all = [...this.helped.values()]; this.helper = null; this.helped.clear(); all.forEach(c => c.close()); if (p) setTimeout(() => p.destroy(), 150); }
  beHost() {
    this.host = true; const p = this.peer; p.on('disconnected', () => { if (this.alive && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); });
    const meet = c => {
      c.on('open', () => { if (this.conns.has(c.peer)) return c.close(); if (this.states.size >= ROOM_MAX - 1 - mateCast().length) { c.send({ full: 1 }); setTimeout(() => c.close(), 400); return; } c.heard = Date.now(); this.conns.set(c.peer, c); const u = { [p.id]: this.mine }; for (const [q, v] of this.states) u[q] = v; c.send({ u }); });
      c.on('data', m => { if (this.conns.get(c.peer) !== c) return; c.heard = Date.now(); if (Number.isFinite(m?.p)) c.send({ q: m.p }); if (m?.s && JSON.stringify(m.s).length < 1200) this.put(c.peer, m.s);      // the name on a state is who sent it, not what they claim
        if (m?.f && typeof m.f === 'object') for (const q of Object.keys(m.f).slice(0, 2)) { if (!/^[\w-]{8,64}$/.test(q) || this.conns.has(q) || (this.via.has(q) ? this.via.get(q) !== c : this.states.has(q)) || JSON.stringify(m.f[q])?.length > 1200) continue; this.put(q, m.f[q]); if (this.states.has(q)) this.via.set(q, c); }
        if (Array.isArray(m?.fx)) this.drop(m.fx.filter(q => this.via.get(q) === c)); });
      c.on('close', () => this.unlink(c));
    };
    p.on('connection', meet); this.relay?.stop(); this.relay = new RelayHost(this.id, q => this.conns.has(q), meet);
    this.run();
  }
  unlink(c) { if (this.conns.get(c.peer) !== c) return; this.conns.delete(c.peer); this.drop([c.peer, ...[...this.via].filter(([, v]) => v === c).map(([q]) => q)]); }
  drop(x) { if (!x.length) return; for (const q of x) { this.via.delete(q); this.gone(q); } for (const o of this.conns.values()) if (o.open) o.send({ x }); }
  run() {
    clearInterval(this.timer); this.beat = 0; this.fresh = true;
    this.timer = setInterval(() => {
      const now = Date.now(), quiet = now - this.beat > 1000; if (now - (this.turned || now) > 1200) { this.heard = now; for (const c of [...this.conns.values(), ...this.helped.values()]) c.heard = now; } this.turned = now;      // this device was busy or asleep: nobody has gone quiet, we were not listening
      if (this.host) {
        for (const c of [...this.conns.values()]) if (now - c.heard > 9000) { c.close(); this.unlink(c); }
        const b = this.extra?.(); if (!this.dirty.size && !this.fresh && !quiet && !b) return; const u = {}; if (this.fresh || quiet) u[this.peer.id] = this.mine; for (const q of this.dirty) if (this.states.has(q)) u[q] = this.states.get(q); this.dirty.clear();
        for (const c of this.conns.values()) if (c.open && !(c.dataChannel?.bufferedAmount > 65536)) c.send(b ? { u, b } : { u });
      } else { for (const c of [...this.helped.values()]) if (now - c.heard > 9000) c.close(); if (now - this.heard > 9000) return this.lost(); if (this.link?.open && now - (this.pinged || 0) > 1000) { this.pinged = now; this.link.send({ p: performance.now() }); } if (!this.fresh && !quiet) return; if (this.link?.open && !(this.link.dataChannel?.bufferedAmount > 65536)) this.link.send({ s: this.mine }); }
      this.fresh = false; this.beat = now;
    }, 50);
  }
  async lost() {                                            // the holder went away: everyone meets again under the same name
    if (!this.alive || this.host || !this.link) return; const c = this.link; this.link = null; clearInterval(this.timer); this.unhelp(); c.close(); this.peer.destroy(); for (const p of [...this.states.keys()]) this.gone(p);
    if (this.full) { this.alive = false; return this.fail?.({ code: 'limit_reached' }); }
    this.up?.(false); await wait(300 + Math.random() * 1500);
    for (let i = 0; i < 5 && this.alive; i++) { try { await this.start(); this.up?.(true); return; } catch { await wait(2000); } }
    if (this.alive) { this.alive = false; this.fail?.({ code: 'upstream_error' }); }
  }
  async presence(patch) { const n = { ...this.mine, ...patch }; for (const q in n) if (n[q] === null) delete n[q]; this.mine = n; this.fresh = true; }
  onPeers(fn, fail) { this.handler = fn; this.fail = fail; for (const p of this.states.keys()) this.tell('joined', [this.who(p)]); return () => { this.handler = this.fail = null; }; }
  async leave() { this.alive = false; this.relay?.stop(); clearInterval(this.timer); this.unhelp(); this.link?.close(); for (const c of this.conns.values()) c.close(); const p = this.peer; setTimeout(() => p?.destroy(), 150); }
}
const directApi = () => { let up = () => {}; return { direct: true, peers: () => [], onPeers: () => () => {}, presence: async () => {}, onConnection: h => { up = h; h(true); return () => {}; },
  async join(name) { await loadPeer(); const room = new DirectRoom('skidloop-' + name.replace('skid-', '')); room.up = q => up(q); await room.start(); return room; } }; };
const roomLink = () => location.href.split('#')[0] + '#room-' + net.code.toLowerCase();

async function netStart() {
  drawNet(true); if (!window.claude?.use) window.claude = { use: async q => q === 'room' ? directApi() : null };
  let api = null; try { api = await window.claude.use('room'); } catch {}
  if (!api) { net.state = 'off'; drawNet(true); return; }
  net.api = api; net.state = 'on';
  const dead = () => { net.state = 'off'; netLeave(true); drawNet(true); };
  api.onPeers(netLobby, dead); api.onConnection(up => { net.up = up; drawNet(); }, dead);
  drawNet(true); const m = /^#room-([a-z0-9]{4})$/i.exec(location.hash); if (m) netJoin(m[1]);
}
addEventListener('pagehide', () => { if (net.room && net.api?.direct) net.room.leave(); });
addEventListener('pageshow', e => { if (e.persisted && net.code && net.api?.direct) { const c = net.code; netLeave(true); netJoin(c); } });
addEventListener('hashchange', () => { const m = /^#room-([a-z0-9]{4})$/i.exec(location.hash); if (m) netJoin(m[1]); });
/* --- panel, in both menus. Built with text nodes, never markup from others. --- */
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const q in props) q === 'style' ? e.style.cssText = props[q] : e[q] = props[q]; e.append(...kids); return e; };
let netKey = '';
function drawNet(force) {
  const people = [...net.ghosts.values()].filter(g => g.name).map(g => [g.name + (g.peer === hostId() ? ' (host)' : ''), g.color, VEHICLES[g.vehicle]?.name || '', g.buf.length > 0]);
  const key = JSON.stringify([net.state, net.up, net.code, net.why, net.busy, net.open, people, boss(), net.me, net.room?.host && net.room.relay?.reached(), !!net.room?.link?.friend]); if (!force && key === netKey) return; if (key !== netKey) { drawField(); drawRaceMenu(); drawRules(); } netKey = key;
  $('netline').textContent = net.code ? `Room ${net.code}, ${people.length + 1} here` : '';
  if (!force && document.activeElement?.closest?.('[data-net]')) return;                 // don't redraw under someone who is typing
  document.querySelectorAll('[data-net]').forEach((box, i) => {
    const kids = [el('h2', { textContent: 'Play online' })];
    if (net.state === 'off') kids.push(el('p', { style: 'margin:0', textContent: 'On this page, rooms are for signed-in people it has been shared with by name. You can still drive solo.' }));
    else if (net.state === 'connecting') kids.push(el('p', { style: 'margin:0', textContent: 'Connecting…' }));
    else {
      const name = el('input', { id: 'net-name-' + i, value: net.name, maxLength: 14, autocomplete: 'off', spellcheck: false }); name.onchange = () => { net.name = cleanName(name.value) || net.name; name.value = net.name; save('skidloop.name', net.name); netSend(performance.now(), true); }; name.onkeydown = e => { if (e.key === 'Enter') name.blur(); };
      const nameRow = el('label', {}, 'Your name', name);
      if (net.code) {
        kids.push(el('div', { className: 'code', textContent: net.code }), el('p', { textContent: net.up ? 'Others can join with this code. You can bump and kick each other, unless one of you is in a race and the other is not. ' + (boss() ? 'You are the host: you pick the track settings and start the races.' : hostName() + ' is the host, and picks the track settings and starts the races.') + (net.room?.link?.relay ? ' You are connected through a relay, so others may look slightly behind.' : net.room?.link?.friend ? ' You are connected through another player in the room.' : '') : 'Reconnecting…' }));
        const list = el('ul', {}, el('li', {}, el('i', { style: 'background:#ff6a2b' }), net.name + ' (you)')); for (const [n, c, v, driving] of people) list.append(el('li', {}, el('i', { style: 'background:' + c }), `${n}, ${driving ? v : 'in the menu'}`)); kids.push(list);
        if (net.api.direct && /^https?:/.test(location.protocol)) { const b = el('button', { textContent: 'Copy invite link', style: 'width:100%;margin-bottom:12px;background:var(--acid)' }); b.onclick = async () => { try { await navigator.clipboard.writeText(roomLink()); b.textContent = 'Copied. Send it to your friends'; } catch { b.textContent = roomLink(); } }; kids.push(b); }
        kids.push(nameRow);
        const out = el('button', { textContent: 'Leave room' }); out.onclick = () => netLeave(); kids.push(out);
      } else {
        kids.push(nameRow); const make = el('button', { textContent: net.busy ? 'Joining…' : 'Create a room', disabled: !!net.busy, style: 'width:100%;margin-bottom:12px;background:var(--acid)' }); make.onclick = () => netJoin(newCode()); kids.push(make);
        const code = el('input', { id: 'net-code-' + i, maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'K7QP' }), go = el('button', { textContent: 'Join' }); go.onclick = () => netJoin(code.value); code.onkeydown = e => { if (e.key === 'Enter') netJoin(code.value); }; kids.push(el('div', { className: 'two' }, el('label', {}, 'Room code', code), go));
        if (net.open.length) { const list = el('ul', { style: 'margin:12px 0 0' }); for (const [c, n] of net.open) { const b = el('button', { textContent: 'Join' }); b.onclick = () => netJoin(c); list.append(el('li', {}, `Room ${c}, ${n} driving`, b)); } kids.push(list); }
      }
      if (net.api.direct) { const R = net.room?.host && net.room.relay; kids.push(el('p', { style: 'margin:10px 0 0;font-size:15px;opacity:.75', textContent: 'Game version ' + (window.gameVersion || '?') + (R ? `. Backup relays reached: ${R.reached()} of ${RELAYS.length}` : '') })); }
      if (net.why) kids.push(el('p', { style: 'margin:10px 0 0;font-weight:600', role: 'status', textContent: net.why }));
    }
    box.replaceChildren(...kids);
  });
}
