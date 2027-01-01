'use strict';
/* ================================================================
   WATCHING A GHOST  ride along with any lap you have: your best, or one a
   friend gave you. The chase camera, the dial, the clock and the splits
   all behave as if it were you at the controls. The lap goes round until
   you leave. W.k stands in for your own state, which waits untouched, so
   watching from the pause menu puts you back exactly where you stopped.
   ================================================================ */
TRIAL.watch = null;
const watchable = () => rival() || TRIAL.rec, lapNow = () => TRIAL.watch ? TRIAL.watch.T : TRIAL.me;
function startWatch(rec = watchable()) {
  if (TRIAL.watch) return; if (!okRec(rec)) { ghostSay('There is no lap to watch yet.'); return; } const title = mode === 'title'; if (title && net.room) { ghostSay('In a room, start first. Then watch it from the pause menu.'); return; }
  wakeAudio(); sfx('pick'); if (title) { frSky(true); startTrial(); } const back = title ? 'options' : TRIAL.ending ? 'ended' : 'pause', was = { cam: { ...camS }, idle: camIdle, resume: resumeTo, chain: k.chain }; TRIAL.ending = false;
  const W = { rec, back, was, k: {}, t: 0, T: null, prev: null, cur: null, g: figure(rec.v, rec.look, rec.paint, SPRAY.yellow, ''), name: rec === TRIAL.rec ? 'your best lap' : `${rec.n || 'Friend'}'s lap` }; W.g.drop(); W.g = new Ghost('watched', true); W.g.color = SPRAY.yellow; W.g.paint = rec.paint; W.g.build(rec.v, cleanLook(rec.look)); if (!coarse) W.g.m.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  TRIAL.watch = W; k = W.k; resetKart(N - 14, 0); setMode('race'); $('big').textContent = ''; rewindWatch(); $('watching').hidden = false; document.body.classList.add('looking'); $('watchname').textContent = `Watching ${W.name}, ${VEHICLES[rec.v].name}`; $('watchhow').textContent = coarse ? 'Tap here to stop' : `${padObj ? 'B' : 'Esc'} to stop`;
}
function rewindWatch() { const W = TRIAL.watch; W.t = 0; W.T = { ...freshTrial(0), n: 0, from: 0 }; W.prev = W.cur = null; seatRider(W.g.m); watchPose(0); W.prev = W.cur; Object.assign(camS, { oy: 0, op: 0, back: 0, fov: P.fov }); camIdle = 999; snapCam(); snap(); }
/* puts the stand-in where the recording says, so the camera, dial and dust follow */
function watchPose(t) {
  const W = TRIAL.watch, l = W.rec.tape; let a = 0, b = l.length - 1; while (b - a > 1) { const q = a + b >> 1; if (l[q][0] <= t) a = q; else b = q; } const A1 = rowState(l[a]), B1 = rowState(l[b]), jump = Math.hypot(A1.x - B1.x, A1.z - B1.z) > 14, u = jump ? 0 : clamp((t - l[a][0]) / Math.max(.1, l[b][0] - l[a][0]), 0, 1), v = between(A1, B1, u), near = u < .5 ? A1 : B1, dx = B1.x - A1.x, dz = B1.z - A1.z;
  W.prev = W.cur || v; W.cur = v; W.near = near; const q = W.k, s = locate(v.x, v.z); Object.assign(q, { x: v.x, y: v.y, z: v.z, yaw: v.yaw, dir: !jump && Math.hypot(dx, dz) > .25 && v.speed > 2 ? Math.atan2(dx, dz) : v.yaw, pitch: v.pitch, roll: v.roll, turn: v.turn, vis: v.turn, lean: v.lean, wrot: v.wrot, open: v.open, speed: v.speed, susp: v.susp, drift: near.d, grounded: !!(near.k & 1), air: near.k & 1 ? 0 : q.air + 1, glide: v.open > .5 ? q.glide + 1 : 0, wheelie: v.wrot > .45 && near.k & 1 ? 1 : 0, s: s.s, l: s.l, sink: 0, nos: 0 });
  Object.assign(q.boost, { nitro: near.k & 8 ? 3 : 0, pad: near.k & 2 && !(near.k & 24) ? 3 : 0, mini: near.k & 16 ? 3 : 0, trick: 0 }); const g = ground(v.x, v.z); q.surf = q.grounded ? g.surf || 'asphalt' : q.surf; q.braking = !!(near.k & 64);
}
function watchStep(inp) {
  const W = TRIAL.watch; if (inp.menu || inp.kickHit) { stopWatch(); return; } if (inp.again || inp.redo) { rewindWatch(); return; }
  W.t++; const T = W.T, r = W.rec, i = T.cps.length; motor.gas = k.speed > 5 && !k.braking ? 1 : 0; motor.brake = k.braking ? 1 : 0; if (T.say && --T.say.n <= 0) T.say = null; if (W.t > r.t + 150) { rewindWatch(); return; }
  if (i < 3 && W.t >= r.cps[i]) { T.cps.push(r.cps[i]); T.say = { name: 'Split ' + (i + 1), t: r.cps[i], by: null, n: 170 }; sfx('beep', 660); } if (i < 4 && W.t >= r.t && !T.last) { T.last = r.t; T.say = { name: 'Lap time', t: r.t, by: null, n: 150 }; sfx('tier', 3); }
  watchPose(Math.min(W.t, r.t)); stepFx(); stepCam(inp);
}
function drawWatch(al, now, dt) { const W = TRIAL.watch; if (!W?.cur) return; W.g.seen = now; W.g.show(between(W.prev, W.cur, Math.hypot(W.prev.x - W.cur.x, W.prev.z - W.cur.z) > 14 ? 1 : al), W.near, now, dt); rig.visible = blob.visible = false; if (TRIAL.g) TRIAL.g.root.visible = false; for (const r of mates()) { r.g.root.visible = r.shade.visible = false; if (r.twin) r.twin.root.visible = false; if (r.ghost?.g) r.ghost.g.root.visible = false; } if (TRIAL.twin) TRIAL.twin.root.visible = false; }
function dropWatch() { const W = TRIAL.watch; if (!W) return; seatRider(W.g.m); W.g.drop(); TRIAL.watch = null; k = me; $('watching').hidden = true; document.body.classList.remove('looking'); Object.assign(camS, W.was.cam); camIdle = W.was.idle; rig.visible = true; snap(); }
function stopWatch() { const W = TRIAL.watch; if (!W) return; dropWatch(); sfx('nav'); if (W.back === 'options') { frLeave('options'); return; } setMode('pause'); resumeTo = W.was.resume; if (W.back === 'ended') endSession(); }
document.querySelectorAll('[data-ghostwatch]').forEach(b => { b.onclick = () => startWatch(b.dataset.ghostwatch === 'best' ? TRIAL.rec : watchable()); }); $('watching').onclick = stopWatch;
