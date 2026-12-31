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
   Kicks cross over as events: a guest's boot is reported to the host,
   and a CPU's boot is reported to the guest it lands on.
   What arrives was written by another page, so it is all checked.
   ================================================================ */
/* ---- the rules of the room ---- */
const inHeat = () => RACE.on && RACE.online && RACE.phase !== 'roam', locked = () => !boss() || inHeat();
function mayChange() { if (boss() && !inHeat()) return true; note(boss() ? 'Locked during a race' : 'The host picks this', '#fff8e8'); return false; }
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
const seatOf = (i, people) => { const front = RACE.cpus >> 1; return i < front ? i : i + people; };
/* ---- the host's news ---- */
const pack = d => [d.x, d.y, d.z, d.yaw, d.ang, d.t, d.sd, d.tip, d.up || 0].map(r3); let boots = [], bootN = 0;
function botNews() {                                        // called each time the host sends
  if (!boss() || !inHeat()) return null; const now = performance.now(); boots = boots.filter(q => now - q.at < 2500);
  return { id: RACE.id, c: RACE.cpus, o: RACE.grid, t: Math.round(RACE.stamp || now), x: boots.map(q => q.n), n: racers.map(r => { const c = r.cur; return [c.k, c.d, c.tr, NUMS.map(n => r3(c[n])), Math.round(r.prog * 10) / 10, r.run.fin === null ? 0 : r3(r.run.fin), r3(bestOf(r.run) || 0), r.run.fin === null ? 0 : STATS.map(q => Math.round(r.k.stat[q] || 0)), c.down ? pack(c.down) : 0]; }) };
}
const fine = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
let news = null;
function hearBots(b) {
  if (boss() || !b || typeof b !== 'object' || typeof b.id !== 'string' || !Number.isInteger(b.c) || b.c < 0 || b.c > CREW.length || !Array.isArray(b.o) || b.o.length > ROOM_MAX || !Array.isArray(b.n) || !Number.isFinite(b.t)) return; news = b; b.at = performance.now(); if (!inHeat() || b.id !== RACE.id) return;
  racers.forEach((r, i) => { const q = b.n[i]; if (!(r instanceof Stand) || !Array.isArray(q) || q.length !== 9 || !fine(q[3], NUMS.length) || !q.slice(4, 7).every(Number.isFinite)) return; const was = r.g.buf.at(-1);
    r.g.take({ t: b.t, k: q[0], d: q[1], r: q[2], n: q[3], w: q[8] }); const s = r.g.buf.at(-1); if (!s || s === was) return; s.prog = q[4]; if (onTape(q[4])) r.run.tape.push({ t: s.t * .06, s });
    if (q[5] > 0) { r.run.fin = q[5]; r.run.splits = [q[6] || q[5]]; if (fine(q[7], STATS.length)) r.k.stat = Object.fromEntries(STATS.map((n, j) => [n, q[7][j]])); } });
  if (Array.isArray(b.x)) for (const e of b.x.slice(0, 20)) { if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] <= RACE.heard) continue; RACE.heard = e[0]; const r = racers[e[2]]; if (e[1] === myId() && r && RACE.phase === 'run' && steady(me)) knockOff(me, r.k); }
}
/* ---- a CPU rider as the guests see them ---- */
class Stand extends Racer {
  constructor(c) { super(c); this.k = { npc: true, far: true, boost: {}, speed: 0, x: 0, y: -50, z: 0, s: 0, l: 0, yaw: 0, dir: 0, kx: 0, kz: 0, suspV: 0, grounded: true, guard: 0, safe2: 0 }; this.prog = -20; this.sample = null; }
  line(i) { const [s, l] = gridSpot(i), p = place(s, l), t = at(s), yaw = Math.atan2(t.tx, t.tz); Object.assign(this, { prog: ahead(s), rev: 0 }); this.g.buf = []; this.g.offset = null; const v = Object.fromEntries(NUMS.map(n => [n, 0])); Object.assign(v, { x: p.x, y: p.y, z: p.z, yaw }); this.sample = { v, near: { ...v, k: 1, d: 0, tr: '' } }; this.settle(); }
  settle() { const { v, near } = this.sample, q = this.k, g = locate(v.x, v.z); Object.assign(q, { x: v.x, y: v.y, z: v.z, yaw: v.yaw, dir: v.yaw, speed: v.speed, s: g.s, l: g.l, grounded: !!(near.k & 1), out: !!(near.k & 32) && !near.down, down: near.down || null, act: null, spin: 0 }); this.cur = near; }
  step() { const q = this.k; if (q.safe2 > 0) q.safe2--; if (q.guard > 0) q.guard--; const s = this.g.sample(performance.now()); if (!s) return; this.sample = s; if (Number.isFinite(s.near.prog)) this.prog = s.near.prog; this.settle(); }
  drive() {} fx() {}
  draw(al, now, dt) { const s = this.g.sample(now) || this.sample; if (s) this.show(s.v, s.near, now, dt); }
}
/* ---- people, as the host's CPU riders see them: somebody to steer round, and to kick ---- */
const rivals = new Map(), people = () => boss() && inHeat() ? [...rivals.values()] : [];
function stepRivals() {
  if (!boss() || !inHeat()) { rivals.clear(); return; } const now = performance.now();
  for (const e of RACE.ents.values()) { const b = e.g.buf.at(-1); if (e.left || !b) { rivals.delete(e.peer); continue; } let q = rivals.get(e.peer); if (!q) rivals.set(e.peer, q = { far: true, peer: e.peer, boost: {}, safe2: 0, guard: 0, kx: 0, kz: 0, suspV: 0 });
    const late = clamp(now - e.g.offset - b.t, 0, 250) * .06, sp = b.speed * .01; Object.assign(q, { v: e.g.vehicle, name: e.name, body: e.look?.body || 'm', yaw: b.yaw, dir: b.yaw, speed: b.speed, x: b.x + Math.sin(b.yaw) * sp * late, y: b.y, z: b.z + Math.cos(b.yaw) * sp * late, down: b.down || null, out: !!(b.k & 32) && !b.down, gone: e.fin !== null, grounded: !!(b.k & 1) }); const g = locate(q.x, q.z); q.s = g.s; q.l = g.l; if (q.safe2 > 0) q.safe2--; }
}
function tellKick(q, by) {                                  // a boot that has to be felt on another page
  const i = racers.findIndex(r => r.k === (q.peer ? by : q)); if (i < 0) return; q.safe2 = KICK.safe + 170;
  if (q.peer) boots.push({ at: performance.now(), n: [++bootN, q.peer, i] }); else { RACE.boot = [(RACE.boot?.[0] || 0) + 1, i]; netSend(performance.now(), true); }
}
function hearBoot(g, h) { if (!boss() || !inHeat() || g.race?.id !== RACE.id || !fine(h, 2) || h[0] === g.boot) return; g.boot = h[0]; const r = racers[h[1]], q = rivals.get(g.peer); if (r && q && steady(r.k)) knockOff(r.k, q); }
/* how far along the people are, for keeping the field together */
const peoplesPace = () => { if (!RACE.online) return myProg; const l = [myProg, ...[...RACE.ents.values()].filter(e => !e.left).map(e => e.prog)]; return l.reduce((a, b) => a + b, 0) / l.length; };
/* riders who will not make it: the host's race is over, or their page has gone quiet */
function checkBots() { if (!(racers[0] instanceof Stand)) return; const g = net.ghosts.get(hostId()), dead = g?.race?.id !== RACE.id || performance.now() - (news?.at || 0) > 6000; for (const r of racers) r.left = dead && r.run.fin === null; }
function callTime() { for (const r of racers) if (r.run.fin === null && !r.k.far) { r.run.est = true; r.run.fin = RACE.t + Math.max(1, RACE.laps * N - r.prog) / Math.max(.3, r.prog / RACE.t); r.k.stat.done = true; } }
/* ---- the menus ---- */
function drawRules() {
  const off = locked(), say = !boss() ? `${hostName()} is the host, and picks the road, hazards, weather and time of day for everyone.` : inHeat() ? 'These are locked until the race is over.' : net.room ? 'You are the host: these apply to everyone in your room.' : '';
  document.querySelectorAll('[data-roads],[data-haz],[data-wx],[data-tod]').forEach(e => e.querySelectorAll('button').forEach(b => { b.disabled = off; })); document.querySelectorAll('[data-pick] button').forEach(b => { b.disabled = inHeat(); });
  document.querySelectorAll('[data-rules]').forEach(e => { e.hidden = !say; e.textContent = say; }); $('opentune').disabled = inHeat();
}
