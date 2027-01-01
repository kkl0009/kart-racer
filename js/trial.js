'use strict';
/* ================================================================
   TIME TRIAL  as many laps as you like, and your best one counts.
   Each page runs its own clock, so friends can come and go. Nobody can
   touch anybody: friends, and the others on a split screen, are only
   see-through figures, and everyone has their own set of bottles.
   Three gates round the lap say how you compare with your best, which is
   kept in this browser with a recording of it, for the ghost.
   THE BOARD holds the best time of each rider on each vehicle. There is
   no server behind the game: it lives in each player's browser, and
   people in the same room swap theirs.
   ================================================================ */
const TRIAL = { on: false, me: null, rec: null, ghost: load('skidloop.ghost', true), g: null, key: '', twin: null, prev: null, cur: null, gates: null }, trackId = () => evTrack().id || 'test';
const SPLITS = [.25, .5, .75].map(q => { const bad = s => FEATURES.some(f => s > f.s - 12 && s < f.s + f.len + (f.glide ? 40 : 12)) || HALFPIPES.some(p => s > p.s - 6 && s < p.s + p.len + 6); let s = Math.round(q * N); for (let d = 0; d < 200; d++) { if (!bad(s + d)) return s + d; if (!bad(s - d)) return s - d; } return s; });
const freshTrial = prog => ({ was: prog, n: 0, from: 0, cps: [], tape: [], laps: [], best: null, last: null, void: false, say: null });
const recKey = () => 'skidloop.trial.' + trackId();
function loadRec() { const r = load(recKey(), null); TRIAL.rec = r && Number.isFinite(r.t) && VEHICLES[r.v] && Array.isArray(r.cps) && r.cps.length === 3 && Array.isArray(r.tape) && r.tape.length > 4 ? r : null; }
function startTrial() {
  endShow(); Object.assign(RACE, { on: false, phase: 'trial', online: false, order: [], t: 0, wait: 0 }); RACE.ents.clear(); rivals.clear(); TRIAL.on = true; stock(true); common(); loadRec(); resetKart(N - 14, 0); k.nos = 50; k.bots = {}; me.stat = newStats(); myWas = k.s; myProg = ahead(k.s); TRIAL.me = freshTrial(myProg); TRIAL.prev = TRIAL.cur = null; fieldRacers();
  for (const r of racers) if (r.mate) { r.place(N - 14, 0); r.run = null; r.k.nos = 50; r.k.bots = {}; r.k.stat = newStats(); r.k.gone = false; r.trial = freshTrial(r.prog); } gates(true); $('big').textContent = ''; snapCam(); snap(); count = 200; setMode('count');
}
function endTrial() { if (!TRIAL.on) return; TRIAL.on = false; stock(false); gates(false); TRIAL.me = null; TRIAL.g?.drop(); TRIAL.g = null; TRIAL.key = ''; TRIAL.twin?.drop(); TRIAL.twin = null; $('delta').hidden = true; castKey = ''; for (const r of racers) { r.twin?.drop(); r.twin = null; r.trial = null; } }
/* ---- keeping time, once a step, for whoever is k ---- */
function trialStep() { RACE.t++; stepLap(TRIAL.me, myProg, null); TRIAL.prev = TRIAL.cur; TRIAL.cur = poseState(); for (const r of racers) if (r.mate && r.trial) r.drive(() => stepLap(r.trial, r.prog, r)); }
const tapeRow = t => { const q = myState(0); return [Math.round(t * 10) / 10, q.k & ~4, q.d, q.r, ...q.n.map(v => Math.round(v * 100) / 100)]; };
function stepLap(T, prog, r) {
  const d = Math.max(.001, prog - T.was); if (Math.abs(prog - T.was) > 40) T.void = true; T.was = prog; if (T.say && --T.say.n <= 0) T.say = null; if (RACE.t % 4 === 0) T.tape.push(tapeRow(RACE.t - T.from));
  for (;;) {
    const i = T.cps.length, goal = T.n * N + (i < 3 ? SPLITS[i] : N); if (prog < goal) return; const when = RACE.t - clamp((prog - goal) / d, 0, 1), t = when - T.from, ref = r ? T.best : TRIAL.rec;
    if (i < 3) { T.cps.push(t); T.say = { name: 'Split ' + (i + 1), t, by: ref ? t - ref.cps[i] : null, n: 170 }; sfx('beep', ref && t > ref.cps[i] ? 392 : 660); continue; }
    T.tape.push(tapeRow(RACE.t - T.from)); T.laps.push(t); T.last = t; T.say = { name: T.void ? 'Lap not counted' : 'Lap ' + T.laps.length, t, by: ref ? t - ref.t : null, n: 210 };
    if (!T.void) {
      const v = vid, rank = boardAdd({ id: deviceId + (r ? ':' + r.c.seat : ''), n: r ? r.c.name : net.name, v, t }); if (!T.best || t < T.best.t) T.best = { t, cps: T.cps };
      if (!ref || t < ref.t) { if (!r) { const rec = { t, v, look: { ...outfit }, paint: { ...paints[vid] }, cps: T.cps, tape: T.tape, when: Date.now() }; TRIAL.rec = rec; save(recKey(), rec); } note(rank && rank < 11 ? `Best lap! No. ${rank}` : 'Best lap!', '#ffd23f'); sfx('tier', 3); } else sfx('tier', 1);
    }
    T.from = when; T.n++; T.cps = []; T.void = false; T.tape = [tapeRow(RACE.t - when)];
  }
}
const signed = d => (d < 0 ? '−' : '+') + (Math.abs(d) / 60).toFixed(2), deltaCol = d => d === null ? BONE : d <= 0 ? SPRAY.acid : '#ff5a4a';
let deltaKey = '';
function drawDelta() {                                      // the big figure after each gate. On a split screen it is painted by viewDials
  const s = TRIAL.on && !splitOn() && mode === 'race' ? TRIAL.me.say : null, key = s ? s.name + s.t : ''; if (key === deltaKey) return; deltaKey = key; const e = $('delta'); e.hidden = !s; if (!s) return;
  e.querySelector('small').textContent = s.name; const b = e.querySelector('b'); b.textContent = s.by === null ? fmt(s.t) : signed(s.by); b.style.color = deltaCol(s.by); e.querySelector('i').textContent = s.by === null ? '' : fmt(s.t); if (!calm) e.animate?.([{ transform: 'translateX(-50%) scale(1.35) rotate(-4deg)' }, { transform: 'translateX(-50%) scale(.95)', offset: .6 }, { transform: 'translateX(-50%)' }], { duration: 220 });
}
/* ---- the gates ---- */
function gates(on) {
  if (on && !TRIAL.gates) { const g = TRIAL.gates = new THREE.Group(), pole = mat(0x2a2730), stripe = canvasTex(512, 64, (c, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#19d3e6' : '#f4eee0'; c.fillRect(x * 32, y * 32, 32, 32); } }), m = new THREE.MeshLambertMaterial({ map: stripe, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); m.userData.clear = pole.userData.clear = true;
    SPLITS.forEach((s, i) => { const t = at(s), yaw = Math.atan2(t.tx, t.tz), a = place(s, 0), q = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 1.3).rotateX(-Math.PI / 2), m); q.position.set(a.x, a.y + .06, a.z); q.rotation.y = yaw; g.add(q);
      const flag = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(128, 384, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#19d3e6'); l.addColorStop(1, '#6a3df0'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.font = `150px ${FAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 22; c.strokeText(i + 1, w / 2, 120); c.fillStyle = BONE; c.fillText(i + 1, w / 2, 120); c.save(); c.translate(w / 2, 285); c.rotate(-Math.PI / 2); c.font = `52px ${MARK}`; c.fillText('SPLIT', 0, 0); c.restore(); }) }); flag.userData.clear = true;
      for (const sd of [-1, 1]) { const p = place(s, sd * (HALF + 2)), y = ground(p.x, p.z).h; add(g, new THREE.CylinderGeometry(.08, .1, 5.6, 10), pole, p.x, y + 2.8, p.z); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 4).translate(.72, 0, 0), flag); f.position.set(p.x, y + 3.5, p.z); f.rotation.y = yaw + (sd > 0 ? Math.PI : 0) + Math.PI; f.castShadow = true; g.add(f); } }); scene.add(g); }
  if (TRIAL.gates) TRIAL.gates.visible = on;
}
/* ---- see-through figures: your best lap, and the others on a split screen as each other see them ---- */
const between = (a, b, u) => { const v = {}; for (const n of NUMS) v[n] = n === 'yaw' ? a.yaw + wrap(b.yaw - a.yaw) * u : lerp(a[n], b[n], u); if (b.p < a.p || a.tr !== b.tr) v.p = u < .5 ? a.p : b.p; return v; }, rowState = r => { const o = { k: r[1], d: r[2], tr: r[3] }; NUMS.forEach((n, i) => { o[n] = r[4 + i]; }); return o; };
const figure = (v, look, paint, col, name) => { const g = new Ghost('ghost', false); g.color = col; g.paint = paint; g.build(v, cleanLook(look)); if (name) g.label(name); return g; };
function drawTrial(al, now, dt) {
  if (!TRIAL.on || mode === 'show' || mode === 'title') return; const rec = TRIAL.ghost ? TRIAL.rec : null, key = rec ? rec.v + rec.t : '';
  if (key !== TRIAL.key) { TRIAL.key = key; TRIAL.g?.drop(); TRIAL.g = rec ? figure(rec.v, rec.look, rec.paint, SPRAY.yellow, 'Best lap') : null; }
  if (TRIAL.g) { const t = RACE.t - TRIAL.me.from + (mode === 'race' ? al : 0), l = rec.tape, g = TRIAL.g; if (mode === 'count' || t > rec.t || t < 0) { g.root.visible = false; seatRider(g.m); g.alpha = 0; } else { let a = 0, b = l.length - 1; while (b - a > 1) { const q = a + b >> 1; if (l[q][0] <= t) a = q; else b = q; } const A1 = rowState(l[a]), B1 = rowState(l[b]), jump = Math.hypot(A1.x - B1.x, A1.z - B1.z) > 14, u = jump ? 0 : clamp((t - l[a][0]) / Math.max(.1, l[b][0] - l[a][0]), 0, 1); g.seen = now; g.show(between(A1, B1, u), u < .5 ? A1 : B1, now, dt); } }
  if (!splitOn()) return; const c = TRIAL.cur || poseState(), p = TRIAL.prev || c; TRIAL.twin ||= figure(vid, outfit, paints[vid], SEAT_COL[0], 'P1'); TRIAL.twin.seen = now; TRIAL.twin.show(between(p, c, al), c, now, dt);
  for (const r of mates()) { if (!r.view || !r.cur) continue; r.twin ||= figure(r.v, { body: r.c.body, main: r.c.suit[0], accent: r.c.suit[1] }, { main: r.c.paint[0], accent: r.c.paint[1] }, SEAT_COL[r.c.seat], r.c.name); r.twin.seen = now; r.twin.show(r.view, r.cur, now, dt); }
}
/* whose eyes are these? They see themselves solid and everyone else see-through */
function trialEyes(vw, t) {
  if (!TRIAL.on) return; rig.visible = !vw.r; if (TRIAL.twin) TRIAL.twin.root.visible = !!vw.r; if (TRIAL.g && vw.r) TRIAL.g.root.visible = false; for (const r of mates()) { r.g.root.visible = r === vw.r; if (r.shade.visible && r !== vw.r) r.shade.visible = false; if (r.twin) r.twin.root.visible = r !== vw.r; } const f = () => drawBottles(t); vw.r ? vw.r.drive(f) : f();
}
/* ================================================================
   THE BOARD
   ================================================================ */
let deviceId = load('skidloop.id', ''); if (!/^[a-z0-9]{6}$/.test(deviceId)) { deviceId = (Math.random().toString(36) + 'abcdef').slice(2, 8); save('skidloop.id', deviceId); } if (!load('skidloop.name', '')) save('skidloop.name', net.name);      // so your times stay yours
const BOARD_SIZE = 40, CREW_LAPS = { test: [['Fuse', 'bike', 1666.9], ['Moxie', 'pit', 1717.5], ['Pixel', 'kart', 1718], ['Juno', 'bike', 1719.5], ['Duchess', 'quad', 1755.8], ['Dizzy', 'trike', 1789.1], ['Tank', 'buggy', 1811.5]] };      // laps the CPU riders really drove on this track, in frames, as something to aim at
const boardKey = id => 'skidloop.board.' + id, boards = {}, okTime = e => e && /^[a-z0-9]{6}(:[1-3])?$/.test(e.id) && Object.hasOwn(VEHICLES, e.v) && Number.isFinite(e.t) && e.t > 900 && e.t < 36000;
const board = (id = trackId()) => boards[id] ??= [].concat(load(boardKey(id), [])).filter(okTime).map(e => ({ ...e, n: cleanName(e.n) || 'Driver' }));
function boardAdd(e, id = trackId()) {                      // returns where it stands, CPU riders included, if it was an improvement
  if (!okTime(e)) return 0; const l = board(id), had = l.find(q => q.id === e.id && q.v === e.v); if (had && had.t <= e.t + .005) { if (e.n && had.n !== e.n) { had.n = e.n; save(boardKey(id), l); } return 0; } if (had) Object.assign(had, e); else l.push(e); l.sort((a, b) => a.t - b.t); l.length = Math.min(l.length, BOARD_SIZE); save(boardKey(id), l); boardStamp++; return boardList(id, 99).findIndex(q => q.id === e.id && q.v === e.v) + 1;
}
let boardStamp = 0, boardTurn = 0, boardAt = 0, boardOut = null;
const isMine = e => !e.cpu && e.id.slice(0, 6) === deviceId, boardList = (id = trackId(), n = 10) => [...board(id), ...(CREW_LAPS[id] || []).map(([n1, v, t]) => ({ n: n1, v, t, cpu: true, id: 'cpu' }))].sort((a, b) => a.t - b.t).slice(0, n);
/* one line at a time goes out with your presence, and comes round again */
function boardNews(now) { if (inHeat()) return {}; if (now - boardAt > 900 || !boardOut) { boardAt = now; const l = board('test').slice(0, 20); const e = l[boardTurn++ % Math.max(1, l.length)]; boardOut = e ? ['test', e.id, e.id === deviceId ? net.name : e.n, e.v, Math.round(e.t * 100) / 100] : null; } return boardOut ? { y: boardOut } : {}; }
function hearTime(y) { if (!Array.isArray(y) || y.length !== 5 || y[0] !== 'test' || typeof y[1] !== 'string' || y[1].slice(0, 6) === deviceId) return; boardAdd({ id: y[1], n: cleanName(y[2]) || 'Driver', v: y[3], t: y[4] }, y[0]); }
function drawBoard(box, n = 10) {
  const l = boardList(trackId(), n), T = document.createElement('table'); T.className = 'board'; l.forEach((e, i) => { const r = T.insertRow(); if (isMine(e)) r.className = 'me'; const w = e.id === deviceId ? net.name : e.n; for (const q of [i + 1, w, VEHICLES[e.v].name, fmt(e.t)]) r.insertCell().textContent = q; if (e.cpu) r.cells[1].append(Object.assign(document.createElement('small'), { textContent: ' CPU' })); }); box.replaceChildren(T);
}
/* ================================================================
   SESSION STATS  View (or Tab) lays these over the game, in any mode.
   ================================================================ */
const STAT_ROWS = [['Riding time', q => clockOf(q.time)], ['Distance', q => (q.dist * MILE).toFixed(2) + ' mi'], ['Top speed', q => Math.round(q.top * MPH) + ' mph'], ['Drifted', q => Math.round(q.drift) + ' m'], ['Boosted', q => Math.round(q.boost) + ' m'], ['Longest air', q => (q.air / 60).toFixed(1) + ' s'], ['Tricks landed', q => q.tricks], ['Trick score', q => q.score.toLocaleString('en-US')], ['Bottles', q => q.bottles], ['Wipeouts', q => q.wipe], ['Kicks landed', q => q.kicks]], MILE = .75 / 216000, clockOf = f => { const s = f / 60 | 0; return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
let statsOn = false, statsAt = 0;
function toggleStats(on = !statsOn) { on = on && (mode === 'race' || mode === 'count'); if (on === statsOn) return; statsOn = on; statsAt = 0; $('stats').hidden = !on; if (on) { sfx('pick'); drawStats(true); } }
function drawStats(now1) {
  if (!statsOn) return; if (mode !== 'race' && mode !== 'count') { toggleStats(false); return; } if (!now1 && ++statsAt % 30) return; const who1 = [[seats > 1 && boss() ? 'P1' : net.code ? net.name : 'You', me.stat, TRIAL.me || (RACE.on ? { laps: mine.splits } : null), outfit.main], ...mates().map(r => [r.c.name, r.k.stat, r.trial || (r.run && RACE.on ? { laps: r.run.splits } : null), r.c.suit[0]])];
  $('statshead').textContent = evMode().name; $('statssub').textContent = TRIAL.on ? 'This time trial' : RACE.on ? 'This race' : 'This session'; const T = $('statstable'); T.replaceChildren(); const row = (name, f, cls) => { const r = T.insertRow(); if (cls) r.className = cls; r.insertCell().textContent = name; for (const q of who1) { const v = f(q); r.insertCell().textContent = v ?? '–'; } };
  if (who1.length > 1) row('', q => q[0], 'names'); if (who1.some(q => q[2])) { const best1 = q => q[2]?.laps.length ? fmt(Math.min(...q[2].laps)) : null; row('Laps done', q => q[2]?.laps.length); row('Best lap', best1); if (TRIAL.on) { row('Last lap', q => q[2]?.last ? fmt(q[2].last) : null); row('Average lap', q => q[2]?.laps.length ? fmt(q[2].laps.reduce((a, b) => a + b, 0) / q[2].laps.length) : null); } } else if (me.stat?.laps) { row('Laps done', q => q[1]?.laps || null); row('Best lap', q => q[1]?.bestLap ? fmt(q[1].bestLap) : null); }
  for (const [n, f] of STAT_ROWS) row(n, q => q[1] && f(q[1])); $('statsboard').hidden = !TRIAL.on; if (TRIAL.on) { drawBoard($('statsboard'), 10); $('statsboard').prepend(Object.assign(document.createElement('h3'), { className: 'rowname', textContent: 'Best times' })); }
}
