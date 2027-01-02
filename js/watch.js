'use strict';
/* ================================================================
   WATCHING A GHOST  ride along with any lap you have: your best, or one a
   friend gave you. The chase camera, the dial, the clock and the splits
   all behave as if it were you at the controls. The lap goes round until
   you leave. W.k stands in for your own state, which waits untouched, so
   watching from the pause menu puts you back exactly where you stopped.
   The tank and the sounds were written down with the lap. A lap from before
   that is worked out from what the recording does show.
   ================================================================ */
TRIAL.watch = null;
const watchable = () => rival() || TRIAL.rec, lapNow = () => TRIAL.watch ? TRIAL.watch.T : TRIAL.me;
function startWatch(rec = watchable()) {
  if (TRIAL.watch) return; if (!okRec(rec)) { ghostSay('There is no lap to watch yet.'); return; } const title = mode === 'title'; if (title && net.room) { ghostSay('In a room, start first. Then watch it from the pause menu.'); return; }
  wakeAudio(); sfx('pick'); if (title) { frSky(true); startTrial(); } const back = title ? 'options' : TRIAL.ending ? 'ended' : 'pause', was = { cam: { ...camS }, idle: camIdle, resume: resumeTo, chain: k.chain }; TRIAL.ending = false;
  const W = { ...soundtrack(rec), e: 0, rec, back, was, k: {}, t: 0, T: null, prev: null, cur: null, g: figure(rec.v, rec.look, rec.paint, SPRAY.yellow, ''), name: rec === TRIAL.rec ? 'your best lap' : `${rec.n || 'Friend'}'s lap` }; W.g.drop(); W.g = new Ghost('watched', true); W.g.color = SPRAY.yellow; W.g.paint = rec.paint; W.g.build(rec.v, cleanLook(rec.look)); if (!coarse) W.g.m.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  TRIAL.watch = W; k = W.k; resetKart(N - 14, 0); setMode('race'); $('big').textContent = ''; rewindWatch(); $('watching').hidden = false; document.body.classList.add('looking'); $('watchname').textContent = `Watching ${W.name}, ${VEHICLES[rec.v].name}`; $('watchhow').textContent = coarse ? 'Tap here to stop' : `${padObj ? 'B' : 'Esc'} to stop`;
}
/* the gas and sounds of a lap, or the best guess at them: nitrous burns at a known rate, and a bottle is taken by driving through it */
function soundtrack(rec) {
  const x = extras(rec); if (x.gas && x.ev) return x; const l = rec.tape.map(rowState), gas = [], ev = [], took = new Set(), add = (i, n, v = 1) => ev.push([rec.tape[i][0], KEPT.indexOf(n), v]); let tank = 50, air = 0, top = 0; add(0, 'boost', 70);
  l.forEach((b, i) => { const a = l[i - 1] || b, dt = i ? rec.tape[i][0] - rec.tape[i - 1][0] : 0, on = q => b.k & q && !(a.k & q);
    if (i && Math.hypot(b.x - a.x, b.z - a.z) < 14) BOTTLES.forEach((o, j) => { if (took.has(j) || !bottleOk[j]) return; for (let u = 0; u <= 1; u += .25) { const r = o.big ? 2.3 : 1.75; if (Math.abs(o.x - lerp(a.x, b.x, u)) <= r && Math.abs(o.z - lerp(a.z, b.z, u)) <= r && Math.abs(o.y - lerp(a.y, b.y, u)) <= 2.2) { took.add(j); tank = Math.min(100, tank + (o.big ? P.nosBig : P.nosSmall)); add(i, 'bottle', o.big ? 2 : 1); return; } } });
    if (b.k & 8) tank = Math.max(0, tank - P.nosBurn * dt); gas.push(tank); if (!i) return; if (on(8)) add(i, 'nitro'); else if (on(2)) add(i, 'boost', 45); if (b.tr !== a.tr && /^g?(F|A|B|AB):/.test(b.tr)) add(i, 'trick', 2); if (b.open > .05 && a.open <= .05) add(i, 'glide'); if (b.open < .8 && a.open >= .8) add(i, 'fold'); if (b.wrot > .2 && a.wrot <= .2 && b.k & 1) add(i, 'wheelie'); if (b.d && !a.d && a.k & 1) add(i, 'hop');
    if (b.k & 1) { if (air > 10) add(i, 'land', clamp((top - b.y) * 14 + 8, 8, 60)); air = 0; top = b.y; } else { air += dt; top = Math.max(top, b.y); } });
  return { gas: x.gas || gas, ev: x.ev || ev };
}
function playKept() {
  const W = TRIAL.watch; while (W.e < W.ev.length && W.ev[W.e][0] <= W.t) { const [, i, v] = W.ev[W.e++], n = KEPT[i]; if (n === 'land') landSound(v); else if (n === 'swing') hitShot('swing', .5); else sfx(n, v); if (n !== 'bottle') continue; let j = -1, d = 36; BOTTLES.forEach((o, m) => { const q = (o.x - k.x) ** 2 + (o.z - k.z) ** 2; if (q < d && !k.bots[m]) { d = q; j = m; } }); if (j >= 0) { k.bots[j] = frame + 1e6; burst(BOTTLES[j].x, BOTTLES[j].y + .7, BOTTLES[j].z, 0x7fc8ff, v > 1 ? 2.2 : 1.4, 16); } }
}
function rewindWatch() { const W = TRIAL.watch; W.t = W.e = 0; k.bots = {}; W.T = { ...freshTrial(0), n: 0, from: 0 }; W.prev = W.cur = null; seatRider(W.g.m); watchPose(0); W.prev = W.cur; Object.assign(camS, { oy: 0, op: 0, back: 0, fov: P.fov }); camIdle = 999; snapCam(); snap(); }
/* puts the stand-in where the recording says, so the camera, dial and dust follow */
function watchPose(t) {
  const W = TRIAL.watch, l = W.rec.tape; let a = 0, b = l.length - 1; while (b - a > 1) { const q = a + b >> 1; if (l[q][0] <= t) a = q; else b = q; } const A1 = rowState(l[a]), B1 = rowState(l[b]), jump = Math.hypot(A1.x - B1.x, A1.z - B1.z) > 14, u = jump ? 0 : clamp((t - l[a][0]) / Math.max(.1, l[b][0] - l[a][0]), 0, 1), v = between(A1, B1, u), near = u < .5 ? A1 : B1, dx = B1.x - A1.x, dz = B1.z - A1.z;
  W.prev = W.cur || v; W.cur = v; W.near = near; const q = W.k, s = locate(v.x, v.z); Object.assign(q, { x: v.x, y: v.y, z: v.z, yaw: v.yaw, dir: !jump && Math.hypot(dx, dz) > .25 && v.speed > 2 ? Math.atan2(dx, dz) : v.yaw, pitch: v.pitch, roll: v.roll, turn: v.turn, vis: v.turn, lean: v.lean, wrot: v.wrot, open: v.open, speed: v.speed, slip: 0, susp: v.susp, drift: near.d, grounded: !!(near.k & 1), air: near.k & 1 ? 0 : q.air + 1, glide: v.open > .5 ? q.glide + 1 : 0, wheelie: v.wrot > .45 && near.k & 1 ? 1 : 0, s: s.s, l: s.l, sink: 0, nos: lerp(W.gas[a], W.gas[b], W.gas[b] - W.gas[a] > 4 ? 0 : clamp((t - l[a][0]) / Math.max(.1, l[b][0] - l[a][0]), 0, 1)) }); q.slip = q.grounded && q.speed > 8 ? Math.min(1.2, Math.abs(wrap(q.dir - q.yaw))) : 0;
  Object.assign(q.boost, { nitro: near.k & 8 ? 3 : 0, pad: near.k & 2 && !(near.k & 24) ? 3 : 0, mini: near.k & 16 ? 3 : 0, trick: 0 }); const g = ground(v.x, v.z); q.surf = q.grounded ? g.surf || 'asphalt' : q.surf; q.braking = !!(near.k & 64);
}
function watchStep(inp) {
  const W = TRIAL.watch; if (inp.menu || inp.kickHit) { stopWatch(); return; } if (inp.again || inp.redo) { rewindWatch(); return; }
  W.t++; const T = W.T, r = W.rec, i = T.cps.length; motor.gas = k.speed > 5 && !k.braking ? 1 : 0; motor.brake = k.braking ? 1 : 0; if (T.say && --T.say.n <= 0) T.say = null; if (W.t > r.t + 150) { rewindWatch(); return; }
  if (i < 3 && W.t >= r.cps[i]) { T.cps.push(r.cps[i]); T.say = { name: 'Split ' + (i + 1), t: r.cps[i], by: null, n: 170 }; sfx('beep', 660); } if (i < 4 && W.t >= r.t && !T.last) { T.last = r.t; T.say = { name: 'Lap time', t: r.t, by: null, n: 150 }; sfx('tier', 3); }
  watchPose(Math.min(W.t, r.t)); playKept(); stepFx(); stepCam(inp);
}
function drawWatch(al, now, dt) { const W = TRIAL.watch; if (!W?.cur) return; W.g.seen = now; W.g.show(between(W.prev, W.cur, Math.hypot(W.prev.x - W.cur.x, W.prev.z - W.cur.z) > 14 ? 1 : al), W.near, now, dt); rig.visible = blob.visible = false; if (TRIAL.g) TRIAL.g.root.visible = false; for (const r of mates()) { r.g.root.visible = r.shade.visible = false; if (r.twin) r.twin.root.visible = false; if (r.ghost?.g) r.ghost.g.root.visible = false; } if (TRIAL.twin) TRIAL.twin.root.visible = false; }
function dropWatch() { const W = TRIAL.watch; if (!W) return; seatRider(W.g.m); W.g.drop(); TRIAL.watch = null; k = me; $('watching').hidden = true; document.body.classList.remove('looking'); Object.assign(camS, W.was.cam); camIdle = W.was.idle; rig.visible = true; snap(); }
function stopWatch() { const W = TRIAL.watch; if (!W) return; dropWatch(); sfx('nav'); if (W.back === 'options') { frLeave('options'); return; } setMode('pause'); resumeTo = W.was.resume; if (W.back === 'ended') endSession(); }
document.querySelectorAll('[data-ghostwatch]').forEach(b => { b.onclick = () => startWatch(b.dataset.ghostwatch === 'best' ? TRIAL.rec : watchable()); }); $('watching').onclick = stopWatch;
