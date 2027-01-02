'use strict';
/* ================================================================
   HOST  who is in charge of a room, and what they share.
   The host is whoever holds the room (boss()). They pick the road,
   hazards, weather, time of day, laps and CPU riders, and only they can
   start a race. The settings travel with their presence as w.
   CPU riders in an online race are driven on the host's page only, with
   the usual physics. About 20 times a second it sends where they are
   (botNews), and everyone else shows them with a Stand: a stand-in that
   can be seen, heard, bumped into and kicked like the real thing.
   Players sharing the host's screen travel the same way, in free roam too.
   Everyone in the same race, or roaming together, can touch: each page
   keeps a stand-in for every friend (rivals), pushes only its own riders
   away from it, and reports a kick to whoever it landed on.
   What arrives was written by another page, so it is all checked.
   ================================================================ */
/* ---- the rules of the room ---- */
const inHeat = () => RACE.on && RACE.online && RACE.phase !== 'roam', locked = () => !boss() || inHeat();
function mayChange() { const open = mode === 'title' || evMode().id === 'roam' && !RACE.on; if (boss() && open) return true; note(boss() ? 'Not during an event' : 'The host picks this', '#fff8e8'); return false; }
const hostRules = () => ({ w: [road, wx, tod, [...haz].join(), laps, cpus, tod === 'moving' ? Math.round(clock * 50) / 50 : 0] });
let ownRules = null;                                       // your own choices, put back when you leave
function hearRules(g, w, race) {
  if (g.peer !== hostId() || boss() || inHeat() && RACE.phase !== 'show' && !(Array.isArray(race) && race[1] !== RACE.id) || !Array.isArray(w) || w.length !== 7) return; const [r, x, t, h, l, c, q] = w;
  if (!(r === 'mixed' || Object.hasOwn(SURF, r)) || !Object.hasOwn(WEATHER, x) || !(t === 'moving' || Object.hasOwn(TIMES, t)) || typeof h !== 'string' || !LAPS.includes(l) || !Number.isInteger(c) || c < 0 || c > CREW.length || !Number.isFinite(q)) return;
  ownRules ??= { road, wx, tod, haz: [...haz], laps, cpus }; useRules({ road: r, wx: x, tod: t, haz: h.split(',').filter(n => Object.hasOwn(HAZ, n)), laps: l, cpus: c, clock: q });
}
function useRules(o) {
  const hz = [...o.haz].sort().join() !== [...haz].sort().join(), rd = o.road !== road, sky = o.wx !== wx, time = o.tod !== tod, race = o.laps !== laps || o.cpus !== cpus;
  if (time) { tod = o.tod; skyT = 0; } if (o.tod === 'moving' && o.clock !== undefined && (time || Math.abs((o.clock - clock + 6) % 4 - 2) > .06)) { clock = ((o.clock % 4) + 4) % 4; skyT = 0; }
  if (sky) { wx = o.wx; setWeather(); mixedLap = true; } if (rd) road = o.road; if (hz) { haz.clear(); o.haz.forEach(n => haz.add(n)); pickHazards(); checkBottles(); buildHazards(); }
  if (hz || rd) { buildRoad(); if (mode === 'title') resetKart(); else if (mode !== 'show') recover(); snap(); } if (hz || rd || sky) { clearTracks(); best = load(bestKey(), null); }
  if (race) { laps = o.laps; cpus = o.cpus; } if (hz || rd || sky || time || race) { drawPick(); drawRaceMenu(); drawField(); if (mode !== 'title' && (hz || rd || sky || time) && !boss()) note('The host changed the track', '#fff8e8'); }
}
function dropRules() { const o = ownRules; ownRules = null; if (o) useRules(o); }
/* everyone races on standard handling when racing each other */
let stocked = false;
function stock(on) { if (on === stocked) return; stocked = on; if (on) { $('tune').hidden = true; Object.assign(P, DEF); for (const id in SURF) for (const [q] of SURF_TUNE) SURF[id][q] = SURF_DEF[id][q]; } else { loadParams(); const s = load('skidloop.surf', {}); for (const id in s) if (SURF[id]) for (const [q] of SURF_TUNE) if (Number.isFinite(s[id]?.[q])) SURF[id][q] = s[id][q]; drawTune(); } }
/* ---- the grid: half the CPU riders ahead of the people, half behind ---- */
const heatId = () => TRIAL.on ? 'tt' : inHeat() ? RACE.id : '';                // who you can touch: people with the same one
const seatOf = (i, people) => { const front = RACE.cpus >> 1; return i < front ? i : i + people; };
/* ---- the host's news ---- */
const pack = d => [d.x, d.y, d.z, d.yaw, d.ang, d.t, d.sd, d.tip, d.up || 0].map(r3); let boots = [], bootN = 0;
function botNews() {                                        // called each time the host sends
  if (!boss() || !inHeat() && !racers.length) return null; const now = performance.now(); boots = boots.filter(q => now - q.at < 2500);
  return { id: heatId(), c: inHeat() ? RACE.cpus : 0, o: RACE.grid, m: mateCast().map(c => [c.seat, c.name, ...Object.values(c.set)]), t: Math.round(RACE.stamp || now), x: boots.map(q => q.n), n: racers.map(r => { const c = r.cur, u = r.run; return c ? [c.k, c.d, c.tr, NUMS.map(n => r3(c[n])), RACE.free ? r.k.stat?.score || 0 : Math.round(r.prog * 10) / 10, u && u.fin !== null ? r3(u.fin) : 0, r3(u && bestOf(u) || 0), u && u.fin !== null ? STATS.map(q => Math.round(r.k.stat?.[q] || 0)) : 0, c.down ? pack(c.down) : 0] : 0; }), z: battleNews() };
}
const fine = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
let news = null;
function hearBots(b) {
  if (boss() || !b || typeof b !== 'object' || typeof b.id !== 'string' || !Number.isInteger(b.c) || b.c < 0 || b.c > CREW.length || !Array.isArray(b.o) || b.o.length > ROOM_MAX + 3 || !Array.isArray(b.m) || b.m.length > 3 || !Array.isArray(b.n) || !Number.isFinite(b.t)) return; news = b; b.at = performance.now(); b.mates = b.m.filter(q => Array.isArray(q) && [1, 2, 3].includes(q[0])).map(([i, name, v, body, main, accent, p1, p2]) => mateOf(cleanMate({ v, body, main, accent, p1, p2 }, i - 1), i, cleanName(name) || 'P' + (i + 1))); if (b.id !== heatId()) return; hearBattle(b.z);
  racers.forEach((r, i) => { const q = b.n[i]; if (!(r instanceof Stand) || !Array.isArray(q) || q.length !== 9 || !fine(q[3], NUMS.length) || !q.slice(4, 7).every(Number.isFinite)) return; const was = r.g.buf.at(-1);
    r.g.take({ t: b.t, k: q[0], d: q[1], r: q[2], n: q[3], w: q[8] }); const s = r.g.buf.at(-1); if (!s || s === was) return; s.prog = q[4]; if (r.run && !RACE.free && onTape(q[4])) r.run.tape.push({ t: s.t * .06, s });
    if (r.run && q[5] > 0) { r.run.fin = q[5]; r.run.splits = [q[6] || q[5]]; if (fine(q[7], STATS.length)) r.k.stat = Object.fromEntries(STATS.map((n, j) => [n, q[7][j]])); } });
  if (Array.isArray(b.x)) for (const e of b.x.slice(0, 20)) { if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] <= net.heard) continue; net.heard = e[0]; const r = racers[e[2]]; if (e[1] === myId() && r) hurt(me, r.k); }
}
/* ---- a CPU rider as the guests see them ---- */
class Stand extends Racer {
  constructor(c) { super(c); this.k = { npc: true, far: true, boost: {}, speed: 0, x: 0, y: -50, z: 0, s: 0, l: 0, yaw: 0, dir: 0, kx: 0, kz: 0, suspV: 0, grounded: true, guard: 0, safe2: 0 }; this.prog = -20; this.sample = null; this.k.v = c.v; }
  line(i) { const [s, l] = gridSpot(i), p = place(s, l), t = at(s), yaw = Math.atan2(t.tx, t.tz); Object.assign(this, { prog: ahead(s), rev: 0 }); this.g.buf = []; this.g.offset = null; const v = Object.fromEntries(NUMS.map(n => [n, 0])); Object.assign(v, { x: p.x, y: p.y, z: p.z, yaw }); this.sample = { v, near: { ...v, k: 1, d: 0, tr: '' } }; this.settle(); }
  arrive() {}
  settle() { const { v, near } = this.sample, q = this.k, g = locate(v.x, v.z); Object.assign(q, { x: v.x, y: v.y, z: v.z, yaw: v.yaw, dir: v.yaw, speed: v.speed, s: g.s, l: g.l, grounded: !!(near.k & 1), out: !!(near.k & 32) && !near.down, down: near.down || null, act: null, spin: 0 }); this.cur = near; }
  step() { const q = this.k; if (q.safe2 > 0) q.safe2--; if (q.guard > 0) q.guard--; this.g.trip = net.room?.lat || 0; const s = this.g.live(simNow()); if (!s) return; this.sample = s; if (Number.isFinite(s.near.prog)) this.prog = s.near.prog; this.settle(); }
  drive() {} fx() {}
  draw(al, now, dt) { const s = this.g.live(now) || this.sample; if (s) this.show(s.v, s.near, now, dt); }
}
/* ---- friends, as something to steer round, bump into and kick ---- */
const rivals = new Map(), people = () => [...rivals.values()], friendCars = () => people().filter(q => !q.gone).map(q => q.car);
const together = g => g.buf.length > 0 && !!g.vehicle && (g.race?.id && g.race.ph !== undefined ? g.race.id : '') === heatId();
const simNow = () => { const n = performance.now(); return Math.abs(n - t0) < 250 ? t0 - acc : n; };      // the moment this step stands for, so fast cars cannot skip past each other on a slow device
function stepRivals() {
  const now = simNow(); for (const p of rivals.keys()) if (!net.ghosts.has(p)) rivals.delete(p);
  for (const g of net.ghosts.values()) {
    const on = together(g); if (on) { g.apart = 0; g.setSolid(true); } else { g.apart ||= now; if (now - g.apart > (TRIAL.on ? 0 : 3000)) g.setSolid(false); rivals.delete(g.peer); continue; }      // a moment's grace, so nobody's model is remade while a race starts
    g.trip = (net.room?.lat || 0) + (g.lat || 0); const s = g.live(now); if (!s) continue; const { v, near } = s, e = RACE.ents.get(g.peer); let q = rivals.get(g.peer);
    if (!q) { rivals.set(g.peer, q = { far: true, peer: g.peer, boost: {}, safe2: 0, guard: 0, kx: 0, kz: 0, suspV: 0 }); q.car = { k: q, v: g.vehicle, top: 80 }; } q.car.v = q.v = g.vehicle;
    const l = locate(v.x, v.z); Object.assign(q, { name: g.name || 'Driver', body: g.look?.body || 'm', x: v.x, y: v.y, z: v.z, yaw: v.yaw, dir: v.yaw, speed: v.speed, s: l.s, l: l.l, down: near.down || null, out: !!(near.k & 32) && !near.down, gone: !!e && e.fin !== null && inHeat() || BT.on && batGone(BT.L.findIndex(o => o.peer === g.peer)), grounded: !!(near.k & 1) }); if (q.safe2 > 0) q.safe2--;
  }
}
/* a boot that has to be felt on another page. h: [count, whose page, which rider there, -1 for the player themselves] */
function tellKick(q, by) {
  if (q.peer && by !== me) { const i = racers.findIndex(r => r.k === by); if (i < 0) return; boots.push({ at: performance.now(), n: [++bootN, q.peer, i] }); } else { const i = q.peer ? -1 : racers.findIndex(r => r.k === q); if (!q.peer && i < 0) return; net.boot = [(net.boot?.[0] || Math.random() * 1e6 | 0) + 1, q.peer || hostId(), i]; netSend(performance.now(), true); } q.safe2 = KICK.safe + 170;
}
/* a hard knock is over in a blink, and the other page may have missed it: say so, and they add it if they felt nothing. j: [count, page, rider or -1, push] */
function tellBump(q, nx, nz, close, w) { const i = q.peer ? -1 : racers.findIndex(r => r.k === q); if (!net.room || !q.peer && (boss() || i < 0)) return; const f = clamp(close, 0, .35) * .36 * w; net.bump = [(net.bump?.[0] || Math.random() * 1e6 | 0) + 1, q.peer || hostId(), i, r3(nx * f), r3(nz * f)]; netSend(performance.now(), true); }
function hearBump(g, j) {
  if (!Array.isArray(j) || j.length !== 5 || ![0, 2, 3, 4].every(i => Number.isFinite(j[i]))) { g.bump ??= 0; return; } const now1 = g.bump !== undefined && j[0] !== g.bump; g.bump = j[0]; const by = rivals.get(g.peer); if (!now1 || j[1] !== myId() || !by || by.hitT > frame - 24) return; const q = j[2] < 0 ? me : boss() ? racers[j[2]]?.k : null; if (!q || q.down || q.out || q.gone || Math.hypot(q.x - by.x, q.z - by.z) > 9) return;
  by.hitT = frame; q.kx += clamp(j[3], -.25, .25); q.kz += clamp(j[4], -.25, .25); q.suspV += .02; mine1(q, () => { sfx('hit', .7); rumble(180, .7, .4); });
}
const hurt = (q, by) => { if (steady(q) && !(inHeat() && RACE.phase !== 'run' && q === me) && mode !== 'title') knockOff(q, by); };
function hearBoot(g, h) {
  if (!Array.isArray(h) || h.length !== 3 || !Number.isInteger(h[0]) || !Number.isInteger(h[2])) { g.boot ??= 0; return; } const fresh1 = g.boot !== undefined && h[0] !== g.boot; g.boot = h[0]; if (!fresh1 || h[1] !== myId()) return; const by = rivals.get(g.peer); if (!by) return;
  if (h[2] < 0) hurt(me, by); else if (boss() && racers[h[2]]) hurt(racers[h[2]].k, by);
}
/* how far along the people are, for keeping the field together */
const peoplesPace = () => { const l = [myProg, ...racers.filter(r => r.mate).map(r => r.prog), ...[...RACE.ents.values()].filter(e => !e.left).map(e => e.prog)]; return l.reduce((a, b) => a + b, 0) / l.length; };
/* riders who will not make it: the host's race is over, or their page has gone quiet */
function checkBots() { if (!(racers[0] instanceof Stand)) return; const g = net.ghosts.get(hostId()), dead = g?.race?.id !== RACE.id || performance.now() - (news?.at || 0) > 6000; for (const r of racers) r.left = dead && r.run.fin === null; }
function callTime() { for (const r of racers) if (r.run && r.run.fin === null && !r.k.far) { r.run.est = true; r.run.fin = RACE.t + Math.max(1, RACE.laps * N - r.prog) / Math.max(.3, r.prog / RACE.t); r.k.stat.done = true; } }
/* ---- the menus ---- */
function drawRules() {
  const off = locked(), say = !boss() ? `${hostName()} is the host, and picks the weather and time of day for everyone.` : net.room ? 'You are the host: these apply to everyone in your room.' : '';
  document.querySelectorAll('[data-roads],[data-haz],[data-wx],[data-tod]').forEach(e => e.querySelectorAll('button').forEach(b => { b.disabled = off; })); document.querySelectorAll('[data-pick] button').forEach(b => { b.disabled = inHeat(); });
  document.querySelectorAll('[data-rules]').forEach(e => { e.hidden = !say; e.textContent = say; }); $('opentune').disabled = inHeat();
}
