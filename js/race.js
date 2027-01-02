'use strict';
/* ================================================================
   RACES  free roam, laps, the finish, the slow-motion recap, the
   winner and the results.
   Phases: roam -> count -> run -> done (you are over the line) ->
   photo (the rest are run in, quickly) or wait (friends still driving)
   -> recap -> winner -> results.
   With friends in your room a race is between all of you and any CPU
   riders. Only the host can start one (host.js). Everyone counts down
   together, each page times its own driver, and the recap waits until
   all are home.
   ================================================================ */
const LAPS = [1, 2, 3, 5, 10]; let laps = load('skidloop.laps', 3); if (!LAPS.includes(laps)) laps = 3;
const freeOf = n => FREE.includes(n - 100) ? n - 100 : 0, okLaps = n => LAPS.includes(n) || freeOf(n) > 0 || !!batOf(n);      // a freestyle run travels as 100 + its minutes
const RACE = { on: false, free: 0, bat: '', limit: 0, phase: 'roam', cpus: 0, grid: [], stamp: 0, laps, t: 0, wait: 0, seq: 0, id: '', online: false, ents: new Map(), order: [] };
const fresh = () => ({ n: 0, lastT: 0, splits: [], fin: null, tape: [], was: 0 }); let mine = fresh();
const newStats = () => ({ wipe: 0, spins: 0, boost: 0, drift: 0, tricks: 0, score: 0, kicks: 0, air: 0, top: 0, time: 0, dist: 0, bottles: 0, laps: 0, bestLap: 0, combo: 0 }), STATS = ['wipe', 'spins', 'boost', 'drift', 'tricks', 'score', 'kicks', 'air', 'top', 'combo'];
const myId = () => net.room?.peer?.id || net.me || 'me', friends = () => net.room ? [...net.ghosts.values()].filter(g => g.buf.length || mode !== 'race' && g.front?.in) : [];
/* ---- starting and stopping ---- */
let session = null;                                         // free roam keeps its stats through a restart
function roam() { endTrial(); clearBattle(); Object.assign(RACE, { on: false, free: 0, bat: '', phase: 'roam', online: false, order: [] }); RACE.ents.clear(); endShow(); stock(false); common(); stepRivals(); const busy = l => people().some(q => Math.hypot(ahead(q.s - (N - 14)) / 2, q.l - l) < 3), l0 = [0, 3.4, -3.4, 6.8, -6.8].find(l => !busy(l)) ?? 0; resetKart(N - 14, l0); snapCam(); if (session !== FRONT.ev || !me.stat) { session = FRONT.ev; me.stat = newStats(); for (const r of mates()) r.k.stat = null; } fieldRacers(); for (const r of racers) if (r.mate) { r.run = null; r.k.stat ||= newStats(); r.k.gone = false; r.arrive(); } $('big').textContent = ''; setMode('race'); note(evMode().kind === 'open' && !evMode().trial ? evMode().name : 'Free roam', '#fff8e8'); }
function common() { mixedLap = false; noChain(k); for (const r of racers) noChain(r.k); k.nos = 0; k.gone = false; for (const b of BOTTLES) b.back = 0; score = 0; rev = 0; lapT = 0; lap = 1; gate = 0; last = null; HIT.t = 9; }
function startRace(o) {
  if (!o && !boss()) { note('Only the host can start a race', '#fff8e8'); return; }
  endTrial(); session = null; endShow(); const crowd = friends(), online = !!o || crowd.length > 0; RACE.seq = o ? o.seq : RACE.seq + 1;
  Object.assign(RACE, { on: true, phase: 'count', t: 0, wait: 0, laps: o ? o.laps : raceLaps(), id: o ? o.id : Math.random().toString(36).slice(2, 8), online, order: [], cpus: o ? o.cpus : raceCpus(), grid: [], late: 0 }); RACE.free = freeOf(RACE.laps); RACE.bat = batOf(RACE.laps); clearBattle(); RACE.limit = RACE.free * 3600; news &&= o ? news : null; boots = []; rivals.clear(); RACE.ents.clear(); stock(online || !!RACE.free || !!RACE.bat); mine = fresh(); common(); me.stat = newStats();
  RACE.grid = o?.grid || [myId(), ...(online ? crowd.map(g => g.peer) : []), ...mateCast().map(c => 'm' + c.seat)].sort(() => Math.random() - .5); if (boss() && racers.some(r => r.k.far)) { racers.forEach(r => r.dispose()); racers = []; castKey = ''; } gridAll(); RACE.wait2 = '';
  for (const r of racers) { r.run = fresh(); r.left = false; noChain(r.k); r.k.stat = newStats(); r.k.gone = false; } if (news) news.at = performance.now(); drawRules(); battleInit(); if (RACE.bat && boss()) placeIt();
  snapCam(); count = online ? 260 : 200; setMode('count'); if (o) note((o.by || 'A friend') + ' started a race', '#d6ff2b');
}
function restart() { if (TRIAL.on) startTrial(); else if (!RACE.on) roam(); else if (RACE.online) recover(); else startRace(); }
function setLaps(n) { if (!mayChange()) return; laps = n; save('skidloop.laps', n); drawRaceMenu(); }
/* ---- keeping count. o = someone's record, prog = metres since the start line ---- */
function lapCount(o, prog) {
  const d = Math.max(.001, prog - o.was); o.was = prog; let hit = false;
  while (o.fin === null && prog >= (o.n + 1) * N) { o.n++; const t = RACE.t - clamp((prog - o.n * N) / d, 0, 1); o.splits.push(t - o.lastT); o.lastT = t; if (o.n >= RACE.laps) o.fin = t; hit = true; } return hit;
}
const onTape = prog => prog > RACE.laps * N - 66 && prog < RACE.laps * N + 52;
function statStep() {                                       // for whoever is k
  const q = k.stat; if (!q || q.done) return; q.time++; q.dist += Math.abs(k.speed); const v = Math.abs(k.speed) * .01;
  if (k.out && k.outT === 1 || k.down?.t === 1 || k.wob === 47) q.wipe++; if (k.oiled && k.spin === P.oilT - 1) q.spins++; if (boostKind() && !k.out && !k.down) q.boost += v; if (k.drift && k.grounded) q.drift += v; q.top = Math.max(q.top, k.speed);
  if (k.grounded || k.out) q.up = 0; else q.air = Math.max(q.air, q.up = (q.up || 0) + 1);
}
const bestOf = o => o.splits.length ? Math.min(...o.splits) : null;
/* everyone in this race, as { name, fin, prog, ... } */
function entrants() {
  const l = [{ me: true, name: RACE.online ? net.name : seats > 1 && boss() ? 'P1' : 'You', color: outfit.main, v: vid, prog: myProg, pts: me.stat?.score || 0, fin: mine.fin, best: bestOf(mine), stat: me.stat, tape: mine.tape }];
  if (RACE.online) for (const e of RACE.ents.values()) { e.pts = e.prog; l.push(e); } for (const r of racers) l.push({ r, pts: r.k.far && !(RACE.free && r.run?.fin != null && r.k.stat) ? r.prog : r.k.stat?.score || 0, name: r.c.name, color: r.c.suit[0], v: r.v, prog: r.prog, left: r.left, fin: r.run?.fin ?? null, best: r.run && bestOf(r.run), stat: r.k.stat, tape: r.run?.tape || [], est: r.run?.est }); return l;
}
const byPlace = (a, b) => RACE.bat ? batScore(entSlot(b)) - batScore(entSlot(a)) : RACE.free ? b.pts - a.pts : a.fin !== null || b.fin !== null ? (a.fin ?? 1e12) - (b.fin ?? 1e12) : b.prog - a.prog;
const placeNow = () => 1 + entrants().sort(byPlace).findIndex(e => e.me);
const showPlace = () => RACE.on && (RACE.phase === 'count' || RACE.phase === 'run') && (!RACE.bat || RACE.bat === 'bomb' && !me.gone) && (RACE.free || RACE.bat || myProg < RACE.laps * N - 70);      // hidden for the run to the line
/* ---- once a step while racing ---- */
let pilot = null;
function pilotInput() { pilot ??= Object.assign(Object.create(Racer.prototype), { c: { nerve: 0, skill: 1 }, k: me, holding: 0, nextLook: 0, ask: null, react: 9, stuck: 0, plan: null, planAt: -1, err: {}, lap: 0, wander: 2, slack: 0, glideFor: 0 }); if (!pilot.live) { pilot.live = true; pilot.lane = pilot.pick = clamp(k.l, -8, 8); pilot.holding = 0; pilot.plan = pilot.ask = null; } pilot.dare = 1e9; return pilot.think(); }      // drives you on once you are over the line
function raceStep() {
  statStep(); if (TRIAL.on) { trialStep(); return; } if (!RACE.on) return; RACE.t++; const run = RACE.phase === 'run';
  if (RACE.bat) { battleStep(run); return; } if (RACE.free) { freeStep(run); return; } if (onTape(myProg)) mine.tape.push({ t: RACE.t, s: poseState() }); const crossed = lapCount(mine, myProg);
  if (crossed && run) { if (mine.fin !== null) { payChain(); me.stat.done = true; RACE.phase = 'done'; RACE.wait = 0; pilot && (pilot.live = false); k.safe2 = 1e9; if (splitOn()) note('Finish', '#d6ff2b'); else $('big').textContent = 'Finish'; sfx('finish'); rumble(300, .5, .5); if (net.room) netSend(performance.now(), true); } else if (mine.n === RACE.laps - 1) { note('Final lap', '#ffd23f'); sfx('tier', 3); } }
  for (const r of racers) racerCount1(r); if (RACE.online) { watchFriends(); checkBots(); }
  if (RACE.phase === 'done') { RACE.wait++; if (RACE.wait === 110) $('big').textContent = ''; if (RACE.wait > 110) { if (RACE.online || matesOut()) RACE.phase = 'wait'; else photo(); } }
  else if (RACE.phase === 'wait') { const human = r => r.mate || r.c.seat, folk = [...[...RACE.ents.values()].filter(e => e.fin === null && !e.left), ...racers.filter(r => human(r) && r.run.fin === null && !r.left).map(r => r.c)], out = [...folk, ...(RACE.online ? racers.filter(r => !human(r) && r.run.fin === null && !r.left).map(r => r.c) : [])]; if (!RACE.online && !out.length) { photo(); return; } if (folk.length) RACE.bots = 0; else if (boss() && out.length && (RACE.bots = (RACE.bots || 0) + 1) > 60 * 20) callTime(); RACE.late = (RACE.late || 0) + 1; $('photo').hidden = splitOn(); RACE.wait2 = $('photo').textContent = out.length ? 'Waiting for ' + (out.length > 4 ? out.length + ' riders' : out.map(e => e.name).join(', ')) : 'Photo finish'; if (!out.length ? RACE.late > 40 : RACE.late > 60 * 120 && !matesOut()) { RACE.late = 0; beginShow(); } }
}
/* freestyle: everyone stops scoring when the clock runs out, or when they come down from the jump they were in */
const freeOver = (q, o) => o.fin === null && RACE.t >= RACE.limit && (q.grounded || q.out || q.down || RACE.t > RACE.limit + 300);
function freeStep(run) {
  const left = RACE.limit - RACE.t; if (run && left === 1800 && RACE.free > 1) note('30 seconds', '#ffd23f'); if (run && left > 0 && left <= 600 && left % 60 === 0) { $('big').textContent = left / 60; sfx('beep', left > 180 ? 440 : 660); } if (left === 0) $('big').textContent = '';
  if (run && freeOver(k, mine)) { payChain(); mine.fin = RACE.limit; me.stat.done = true; RACE.phase = 'done'; RACE.wait = 0; pilot && (pilot.live = false); k.safe2 = 1e9; if (splitOn()) note('Time', '#d6ff2b'); else $('big').textContent = 'Time'; sfx('finish'); rumble(300, .5, .5); if (net.room) netSend(performance.now(), true); }
  for (const r of racers) if (!r.k.far && r.run && freeOver(r.k, r.run)) { r.drive(payChain); r.run.fin = RACE.limit; r.k.stat.done = true; if (r.mate) r.drive(() => { note('Time', '#d6ff2b'); sfx('finish'); k.safe2 = 1e9; }); }
  if (RACE.online) { watchFriends(); checkBots(); }
  if (RACE.phase === 'done') { if (++RACE.wait > 100) { $('big').textContent = ''; RACE.phase = 'wait'; RACE.late = 0; } }
  else if (RACE.phase === 'wait') { const out = [...[...RACE.ents.values()].filter(e => e.fin === null && !e.left), ...racers.filter(r => r.run.fin === null && !r.left).map(r => r.c)]; RACE.late++; $('photo').hidden = splitOn(); RACE.wait2 = $('photo').textContent = out.length ? 'Waiting for ' + (out.length > 4 ? out.length + ' riders' : out.map(e => e.name).join(', ')) : 'Counting it up'; if (!out.length && RACE.late > (RACE.online ? 50 : 1) || RACE.late > 60 * 30) beginShow(); }
}
const photo = () => { RACE.phase = 'photo'; k.gone = true; for (const r of mates()) r.k.gone = true; $('photo').hidden = false; $('photo').textContent = 'Photo finish'; };
function racerCount1(r) { if (!r.run || r.k.far) return; if (onTape(r.prog)) r.run.tape.push({ t: RACE.t, s: r.cur }); const hit = lapCount(r.run, r.prog); if (r.run.fin !== null && !r.k.stat.done) { r.drive(payChain); r.k.stat.done = true; } if (hit && r.mate) r.crossed(); }
/* the rest of the field is brought home in a moment, out of sight, with the same physics, so every time is a real one */
function photoStep() {
  const t0 = performance.now(); while (performance.now() - t0 < 11) {
    if (racers.every(r => r.run.fin !== null && r.prog > RACE.laps * N + 40) || RACE.t > mine.fin + 60 * 100) { for (const r of racers) if (r.run.fin === null) { r.run.est = true; r.run.fin = RACE.t + (RACE.laps * N - r.prog) / Math.max(.3, r.prog / RACE.t); } beginShow(); return; }
    RACE.t++; for (const r of racers) r.step(false); jostle(); for (const r of racers) racerCount1(r);
  }
}
/* ---- friends ---- */
const raceNews = () => RACE.online ? { ...claimNews(), g: [RACE.seq, RACE.id, RACE.laps, RACE.phase === 'count' ? 0 : mine.fin === null ? 1 : 2, RACE.free ? me.stat?.score || 0 : Math.round(myProg), Math.round((mine.fin || 0) * 100) / 100, Math.round((bestOf(mine) || 0) * 100) / 100], e: mine.fin === null ? null : STATS.map(q => Math.round(me.stat?.[q] || 0)) } : { g: null, e: null, c: null };
function heardRace(g, q) {                                  // a friend's news, checked before use
  const a = q.g; if (!Array.isArray(a) || a.length !== 7 || !/^[a-z0-9]{1,8}$/.test(a[1]) || ![0, 2, 3, 4, 5, 6].every(i => Number.isFinite(a[i])) || !okLaps(a[2]) || a[0] > 1e6) { g.race = null; return; }
  g.race = { seq: a[0], id: a[1], laps: a[2], ph: a[3], prog: a[4], fin: a[5], best: a[6], e: Array.isArray(q.e) && q.e.length === STATS.length && q.e.every(Number.isFinite) ? q.e : null };
  const go = a[3] === 0 && a[1] !== RACE.id && g.peer === hostId() && !boss() && (mode !== 'title' || FRONT.in) && !net.busy, b = news?.id === a[1] ? news : null; if (go && (b ? b.o.includes(myId()) : !net.api?.direct)) startRace({ seq: a[0], id: a[1], laps: a[2], by: g.name, cpus: b ? b.c : 0, grid: b ? b.o : null });      // only the host, and only if they have you on the grid
}
function watchFriends() {
  for (const g of net.ghosts.values()) { const r = g.race; if (!r || r.id !== RACE.id) continue; let e = RACE.ents.get(g.peer); if (!e) { e = { g, peer: g.peer, name: g.name || 'Driver', color: g.color, fin: null, best: null, stat: null, tape: [], prog: 0 }; RACE.ents.set(g.peer, e); }
    e.g = g; e.v = g.vehicle; e.look = g.look; e.paint = g.paint; e.prog = r.prog; if (g.look) e.color = g.look.main; if (r.ph === 2 && r.fin > 0) { e.fin = r.fin; e.best = r.best || null; if (r.e) e.stat = Object.fromEntries(STATS.map((q, i) => [q, r.e[i]])); }
    const b = g.buf.at(-1); if (!RACE.free && b && r.prog > RACE.laps * N - 110 && r.prog < RACE.laps * N + 90 && b.t !== e.lastB) { e.lastB = b.t; e.tape.push({ t: b.t * .06, s: b }); } }
  for (const [q, e] of RACE.ents) if (e.left && e.fin === null && [...RACE.ents.values()].some(o => o !== e && o.name === e.name && !o.left)) RACE.ents.delete(q);      // the same friend, back on a new connection
  for (const e of RACE.ents.values()) e.left = !net.ghosts.has(e.peer) || (e.g.race?.id !== RACE.id && e.fin === null);
}
/* ================================================================
   THE SHOW: recap, winner, results
   ================================================================ */
const SHOW = { t: 0, T: 0, items: [], phase: '', extra: [], look: null, flash: 0, clock: 0 };
/* the moment a tape crosses the line, in its own time */
function crossing(tape) { let a = null; for (const f of tape) { const d = ahead(locate(f.s.x, f.s.z).s); if (Math.abs(d) > 120) continue; if (a && a.d < 0 && d >= 0) return lerp(a.t, f.t, -a.d / (d - a.d)); a = { t: f.t, d }; } return null; }
function beginShow() {
  if (RACE.free) { for (const r of racers) if (r.run && r.run.fin === null && !r.k.far) { r.run.fin = RACE.limit; r.k.stat.done = true; } } else if (RACE.online && boss() && !RACE.bat) callTime();
  $('photo').hidden = true; $('big').textContent = ''; RACE.order = entrants().sort(byPlace); if (RACE.free) keepScores(); k.gone = true; SHOW.items = []; SHOW.extra = []; let c = 0, was = null;
  RACE.order.forEach((e, i) => { if (e.fin === null) return; if (was !== null) c += Math.min(e.fin - was, i < 3 ? 34 : 17); was = e.fin; const x = crossing(e.tape), g = bodyFor(e); if (x === null || !g) { SHOW.items.push({ e, g, c, dud: true }); return; } SHOW.items.push({ e, g, c, x }); });
  SHOW.slow = SHOW.items[Math.min(2, SHOW.items.length - 1)]?.c ?? 0; SHOW.end = (SHOW.items.at(-1)?.c ?? 0) + 34; SHOW.T = -64; SHOW.t = 0; SHOW.look = null; SHOW.passed = 0; SHOW.pace = .5; SHOW.phase = 'recap'; RACE.phase = 'show'; setMode('show'); $('show').hidden = false; $('show').className = 'recap'; if (!SHOW.items.some(q => !q.dud)) winnerShow();
}
function bodyFor(e) {                                       // a solid model for the recap. Computer racers already have one
  let g; if (e.r) g = e.r.g; else { g = new Ghost(e.name, true); g.color = e.color; const v = e.me ? vid : e.v; if (!v) return null; g.paint = e.me ? paints[vid] : e.paint; g.build(v, cleanLook(e.me ? outfit : e.look || LOOK0)); g.label(e.name); SHOW.extra.push(g); }
  if (!coarse) g.m.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function endShow() { for (const g of SHOW.extra) { seatRider(g.m); g.drop(); } SHOW.extra = []; SHOW.items = []; drawRules(); for (const r of racers) r.casts = undefined; SHOW.phase = ''; k.gone = false; confetti.visible = false; for (const r of racers) r.k.gone = false; for (const q of ['show', 'results', 'photo']) $(q).hidden = true; }
function winnerShow() {
  SHOW.phase = 'winner'; SHOW.t = 0; $('show').className = 'winner'; const w = RACE.order[0], c = $('winart').getContext('2d'), txt = RACE.bat && batWinText(w) || w.me && !RACE.online && seats < 2 ? 'YOU WIN' : w.name.toUpperCase() + ' WINS'; c.clearRect(0, 0, 1200, 380); const r = dice(5); for (const [x, col] of [[250, SPRAY.pink], [600, SPRAY.yellow], [950, SPRAY.cyan]]) mist(c, x, 190, 185, col, .6); brush(c, 90, 250, 1110, 215, 120, INK, r);  piece(c, txt, 600, 200, 190, ['#fff7b0', '#ffb400'], SPRAY.white, { cloud: null, max: 1080, crown: SPRAY.white, block: '#3a0d5e', rot: -.03 });
  if (!calm) $('winart').animate?.([{ transform: 'scale(2.2) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.94) rotate(1deg)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); sfx('winner'); dropConfetti();
}
function resultsShow() { SHOW.phase = 'results'; $('show').hidden = true; $('results').hidden = false; $('reswait').hidden = boss(); $('reswait').textContent = `${hostName()} picks what happens next. You go along automatically.`; frScore(); drawResults('times'); navTo(null); navBox = null; drawRules(); $('results').scrollTop = 0; }
function skipShow() { if (SHOW.phase === 'recap' && SHOW.clock > .8) winnerShow(); else if (SHOW.phase === 'winner' && SHOW.t > .7) resultsShow(); }
function stepShow(dt) {                                     // real seconds
  SHOW.t += dt; SHOW.clock = SHOW.t; if (SHOW.phase === 'recap') {
    const T = SHOW.T, pace = T < -14 ? .5 : T < SHOW.slow + 6 ? lerp(.5, .19, smooth((T + 14) / 9)) : lerp(.19, .8, smooth((T - SHOW.slow - 6) / 10)); SHOW.pace = pace; SHOW.T += dt * 60 * pace;
    while (SHOW.passed < SHOW.items.length && SHOW.T >= SHOW.items[SHOW.passed].c) { const n = SHOW.passed++; if (SHOW.items[n].dud) continue; sfx('gust'); if (n < 3) { sfx('shutter'); SHOW.flash = flashOn && !calm ? (n ? .35 : .6) : 0; } }
    if (SHOW.T > SHOW.end) winnerShow();
  } else if (SHOW.phase === 'winner' && SHOW.t > 5.2) resultsShow();
  SHOW.flash = Math.max(0, SHOW.flash - dt * 2.6); $('flashbulb').style.opacity = SHOW.flash;
}
const REST_POSE = Object.fromEntries(NUMS.map(n => [n, 0]));
function drawShow(now, dt) {                                // people, then the camera. Returns where the light should follow
  for (const r of racers) { r.g.root.visible = r.shade.visible = false; } const line = place(0, 0);
  if (SHOW.phase === 'recap') {
    let hero = null; for (const q of SHOW.items) { if (q.dud) { if (q.g) q.g.root.visible = false; continue; } const f = q.x + SHOW.T - q.c, l = q.e.tape; let i = l.findIndex(z => z.t > f); q.g.root.visible = i > 0; if (i <= 0) { seatRider(q.g.m); continue; } const a = l[i - 1], b = l[i], u = clamp((f - a.t) / (b.t - a.t), 0, 1), v = {}; for (const n of NUMS) v[n] = n === 'yaw' ? a.s.yaw + wrap(b.s.yaw - a.s.yaw) * u : lerp(a.s[n], b.s[n], u); if (b.s.tr !== a.s.tr || b.s.p < a.s.p) v.p = b.s.p;
      const near = { ...b.s, al: u }; q.g.root.visible = true; q.g.show(v, near, now, dt * SHOW.pace); if (q.g.tag) q.g.tag.visible = true; q.at = v; if (SHOW.T < q.c + 7 && !hero) hero = v; }
    const wide = SHOW.T > SHOW.slow + 9 && SHOW.items.length > 3, from = wide ? place(24, 6.5, 5.6) : place(6.5, -(HALF + 1.4), 1.15), to = wide ? place(-9, 0, .9) : hero ? V(hero.x, hero.y + .85, hero.z) : place(2, 0, 1); if (wide !== SHOW.wide || !SHOW.look) SHOW.look = to.clone(); SHOW.wide = wide; SHOW.look.lerp(to, Math.min(1, dt * (wide ? 3 : 9)));
    cam.position.copy(from); cam.up.set(0, 1, 0); cam.lookAt(SHOW.look); const d = from.distanceTo(SHOW.look); cam.fov = (wide ? 48 : clamp(560 / Math.max(8, d), 15, 46)) * (cam.aspect < 1 ? 1.3 : 1);
  } else {
    const w = RACE.order[0], it = SHOW.items.find(q => q.e === w), g = it?.g; for (const q of SHOW.items) if (q.g && q !== it) { q.g.root.visible = false; seatRider(q.g.m); }
    const p = place(5, 0), t = at(5), yaw = Math.atan2(t.tx, t.tz), c = SHOW.clock; if (g) { const len = 2.4, n = c / len | 0, u = c % len / len, tr = ['C:1', 'T:right', 'C:4', 'T:down'][n % 4]; g.root.visible = true; g.show({ ...REST_POSE, x: p.x, y: p.y, z: p.z, yaw, p: u }, { k: 1, d: 0, tr, al: 1 }, now, dt); if (g.tag) g.tag.visible = false; }
    const a = yaw + .5 + Math.sin(c * .22) * .7, R = SHOW.phase === 'results' ? 6.2 : lerp(8.5, 4.9, smooth(c / 1.6)), side = SHOW.phase === 'results' && innerWidth > 1100 ? 2.6 : 0; cam.position.set(p.x + Math.sin(a) * R, p.y + 1.7, p.z + Math.cos(a) * R); cam.up.set(0, 1, 0); cam.lookAt(p.x - Math.cos(a) * side, p.y + 1.15, p.z + Math.sin(a) * side); cam.fov = 44 * (cam.aspect < 1 ? 1.3 : 1); fallConfetti(dt);
  }
  return line;
}
/* paper, thrown over whoever won */
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.11, .17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), coarse ? 140 : 320), bits = []; confetti.frustumCulled = false; confetti.visible = false; confetti.material.userData.clear = true; scene.add(confetti);
function dropConfetti() { const p = place(5, 0), c = new THREE.Color(), cols = Object.values(SPRAY); bits.length = 0; for (let i = 0; i < confetti.count; i++) { bits.push({ x: p.x + (Math.random() - .5) * 9, y: p.y + 3 + Math.random() * 9, z: p.z + (Math.random() - .5) * 9, v: 1 + Math.random() * 1.1, a: Math.random() * 6, w: 2 + Math.random() * 5, d: Math.random() * 6 }); confetti.setColorAt(i, c.set(cols[i % cols.length])); } confetti.instanceColor.needsUpdate = true; confetti.visible = true; confetti.floor = p.y; }
function fallConfetti(dt) { if (!confetti.visible) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one1 = V(1, 1, 1); bits.forEach((b, i) => { if (b.y > confetti.floor + .06) { b.y -= b.v * dt; b.a += b.w * dt; b.x += Math.sin(b.a + b.d) * dt * .5; b.z += Math.cos(b.a * .8) * dt * .4; } confetti.setMatrixAt(i, m.compose(V(b.x, b.y, b.z), q.setFromEuler(b.y > confetti.floor + .06 ? e.set(b.a, b.d, b.a * .7) : e.set(Math.PI / 2, 0, b.d)), one1)); }); confetti.instanceMatrix.needsUpdate = true; }
/* ---- the tables ---- */
const badges = {}, badge = n => badges[n] ??= sheetOf(200, 131, (c, w, h) => { c.imageSmoothingQuality = 'high'; c.drawImage(placeSheet(n), 0, 0, w, h); }).toDataURL();
const COLS = [['Wipeouts', q => q.wipe], ['Spin-outs', q => q.spins], ['Boosted', q => Math.round(q.boost) + ' m'], ['Drifted', q => Math.round(q.drift) + ' m'], ['Tricks', q => q.tricks], ['Trick score', q => q.score.toLocaleString('en-US')], ['Best combo', q => (q.combo || 0).toLocaleString('en-US')], ['Kicks landed', q => q.kicks], ['Longest air', q => (q.air / 60).toFixed(1) + ' s'], ['Top speed', q => Math.round(q.top * MPH) + ' mph']], TOPS = ['', '', 'boost', 'drift', 'tricks', 'score', 'combo', 'kicks', 'air', 'top'];
/* your own scores, and those beside you on the couch, go on the board for this many minutes */
const runBoard = () => trackId() + '-' + RACE.free;
function keepScores() { RACE.rank = 0; for (const e of RACE.order) if (e.me) RACE.rank = boardAdd({ id: deviceId, n: net.name, v: vid, t: e.pts }, runBoard()); else if (e.r?.mate && boss()) boardAdd({ id: mateId(e.r), n: e.r.c.who, v: e.r.v, t: e.pts }, runBoard()); }
function resButtons(tab) {
  const gp = isGP() && FRONT.cpus !== null && !!FRONT.pts.length, lastOne = FRONT.race > 2, a = $('resagain'); a.dataset.to = gp && tab !== 'cup' ? 'cup' : 'go'; a.textContent = !gp ? (RACE.free || RACE.bat ? 'Go again' : 'Race again') : tab !== 'cup' ? (lastOne ? 'Final standings' : 'Cup standings') : lastOne ? 'Finish' : `Race ${FRONT.race + 2}`; a.hidden = !boss() && a.dataset.to === 'go';
  $('resnew').hidden = !boss() || gp; $('resmenu').textContent = net.room && !boss() ? 'Leave room' : gp && !lastOne ? 'Quit the cup' : 'Main menu'; $('resmore').textContent = tab === 'times' ? 'See the details' : 'Back to results'; $('resmore').dataset.to = tab === 'times' ? 'stats' : 'times';
}
function drawRun(T, cell) {
  const l = RACE.order; $('restitle').textContent = 'Results'; $('ressub').textContent = `Freestyle, ${RACE.free} ${RACE.free === 1 ? 'minute' : 'minutes'}, ${l.length} ${l.length === 1 ? 'rider' : 'riders'}`; T.replaceChildren(); T.className = 'times'; const h = T.insertRow(); for (const q of ['', 'Rider', 'Vehicle', 'Score', 'Best combo', 'Tricks', 'Longest air']) cell(h, q, 'h');
  l.forEach((e, i) => { const r = T.insertRow(); if (e.me || e.r?.mate) r.className = 'me'; const im = new Image(); im.src = badge(i + 1); im.alt = ORDINAL(i + 1).toLowerCase(); cell(r, im, 'spot'); const n = document.createElement('span'), dot = document.createElement('i'); dot.style.background = e.color; n.append(dot, e.name); cell(r, n, 'who'); cell(r, VEHICLES[e.v]?.name || ''); cell(r, Math.round(e.pts).toLocaleString('en-US'), 'big'); cell(r, e.stat ? Math.round(e.stat.combo || 0).toLocaleString('en-US') : ''); cell(r, e.stat?.tricks ?? ''); cell(r, e.stat ? (e.stat.air / 60).toFixed(1) + ' s' : ''); });
  $('resnote').textContent = RACE.rank && RACE.rank < 11 ? `That is your best yet, and no. ${RACE.rank} on the board.` : RACE.rank ? 'That is your best yet.' : ''; const b = $('resboard'); drawBoard(b, 8, runBoard()); b.prepend(Object.assign(document.createElement('h3'), { className: 'rowname', textContent: `All-time high scores, ${RACE.free} min` }));
}
function drawCup(T, cell) {
  const l = cupTable(), lastOne = FRONT.race > 2; $('restitle').textContent = lastOne ? 'Final standings' : 'Standings'; $('ressub').textContent = `${evCup().name}, after race ${FRONT.race + 1} of 4`; T.replaceChildren(); T.className = 'times'; const h = T.insertRow(); for (const q of ['', 'Rider', 'R1', 'R2', 'R3', 'R4', 'Points']) cell(h, q, 'h');
  l.forEach((e, i) => { const r = T.insertRow(); if (e.me) r.className = 'me'; const im = new Image(); im.src = badge(i + 1); im.alt = ORDINAL(i + 1).toLowerCase(); cell(r, im, 'spot'); const n = document.createElement('span'), dot = document.createElement('i'); dot.style.background = e.color; n.append(dot, e.name); cell(r, n, 'who'); e.got.forEach((p, j) => cell(r, j <= FRONT.race ? p : '')); cell(r, e.total, 'big'); });
  $('resnote').textContent = lastOne && l[0] ? `${l[0].name} ${l[0].name === 'You' ? 'take' : 'takes'} ${evCup().name}.` : 'Level on points? The better last race is ahead.';
}
function drawResults(tab) {
  resButtons(tab);
  const l = RACE.order, T = $('restable'), times = tab === 'times', lead = l[0]?.fin, quick = Math.min(...l.map(e => e.best || 1e12)), cell = (row, txt, cls) => { const c = document.createElement(cls === 'h' ? 'th' : 'td'); if (txt instanceof Node) c.append(txt); else c.textContent = txt; if (cls && cls !== 'h') c.className = cls; row.append(c); return c; };
  $('resboard').hidden = !(RACE.free && times); if (tab === 'cup') { drawCup(T, cell); return; }
  if (RACE.free && times) { drawRun(T, cell); return; } if (RACE.bat && times) { drawBatRun(T, cell); return; }
  $('restitle').textContent = times ? 'Results' : 'The details'; $('ressub').textContent = `${RACE.bat ? BATTLES.find(b => b.id === RACE.bat).name : RACE.free ? RACE.free + ' min' : RACE.laps + (RACE.laps === 1 ? ' lap' : ' laps')}, ${l.length} ${l.length === 1 ? 'rider' : 'riders'}`; T.replaceChildren(); T.className = times ? 'times' : 'stats'; const h = T.insertRow(); for (const q of ['', 'Rider', ...(times ? ['Vehicle', 'Total time', 'Gap', 'Best lap'] : COLS.map(q => q[0]))]) cell(h, q, 'h');
  const most = TOPS.map(q => q ? Math.max(...l.map(e => e.stat?.[q] || 0)) : 0);
  l.forEach((e, i) => { const r = T.insertRow(); if (e.me || e.r?.mate) r.className = 'me'; const im = new Image(); im.src = badge(i + 1); im.alt = ORDINAL(i + 1).toLowerCase(); cell(r, im, 'spot'); const n = document.createElement('span'), dot = document.createElement('i'); dot.style.background = e.color; n.append(dot, e.name + (e.me && RACE.online ? ' (you)' : '')); cell(r, n, 'who');
    if (times) { cell(r, VEHICLES[e.v]?.name || ''); cell(r, e.fin === null ? 'Did not finish' : fmt(e.fin), 'big'); cell(r, e.fin === null || !i ? '' : '+' + ((e.fin - lead) / 60).toFixed(2)); cell(r, e.best ? fmt(e.best) : '', e.best === quick ? 'top' : ''); }
    else COLS.forEach(([, f], j) => cell(r, e.stat ? f(e.stat) : '', TOPS[j] && e.stat && most[j] > 0 && e.stat[TOPS[j]] === most[j] ? 'top' : '')); });
  $('resnote').textContent = times ? 'The fastest lap is marked.' : 'The best in each column is marked.';
}
$('resmore').onclick = e => drawResults(e.target.dataset.to); $('resagain').onclick = () => frNext(); $('resnew').onclick = () => frLeave(isGP() ? 'cups' : 'tracks'); $('resmenu').onclick = () => { if (net.room && !boss()) netLeave(); frLeave('main'); };
$('show').addEventListener('pointerdown', skipShow);
/* ---- choosing a race ---- */
function drawRaceMenu() { if (typeof drawSeats === 'function') drawSeats(); document.querySelectorAll('[data-laps]').forEach(e => { e.innerHTML = LAPS.map(n => `<button data-n="${n}" aria-pressed="${n === laps}" ${typeof locked === 'function' && locked() ? 'disabled' : ''}>${n}</button>`).join(''); }); document.querySelectorAll('[data-roam]').forEach(e => { e.hidden = !RACE.on; }); document.querySelectorAll('[data-go]').forEach(e => { e.hidden = !boss() || RACE.on && RACE.online; }); document.querySelectorAll('[data-racenote]').forEach(e => { const n = roomCount(); e.textContent = !boss() ? `Only ${hostName()}, the host, can start a race. You are put in automatically if you are out driving.` : n > 1 ? `You are the host. Everyone who is out driving joins. ${n + mateCast().length} of you leaves space for ${cpuRoom()} CPU riders.` : 'Up to 12 riders in all, counting everyone who plays.'; }); }
document.querySelectorAll('[data-laps]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setLaps(+b.dataset.n); }); document.querySelectorAll('[data-go]').forEach(e => e.onclick = () => { wakeAudio(); startRace(); }); document.querySelectorAll('[data-roam]').forEach(e => e.onclick = () => roam()); drawRaceMenu();
