'use strict';
/* ================================================================
   GAME FLOW, LAPS AND CAMERA
   ================================================================ */
let mixedLap = false, mode = 'title', resumeTo = 'race', count = 0, rev = 0, frame = 0, lapT = 0, lap = 1, gate = 0, best = load(bestKey(), null), last = null;
let camS = { x: 0, y: 0, z: 0, yaw: 0, lx: 0, ly: 0, lz: 0, fov: P.fov, ky: 0, back: 0, oy: 0, op: 0 }; let camIdle = 0;
const GATES = 8;
function snapCam() { camS.oy = camS.op = 0; camS.yaw = k.yaw; camS.ky = k.y; }
function setVehicle(id) {
  if (id === vid || !VEHICLES[id]) return; if (!mayDress()) { note('Not during an event', '#fff8e8'); return; }
  vid = id; VH = VEHICLES[id]; save('skidloop.vehicle', id); loadParams(); showModel(); best = load(bestKey(), null); drawTune(); drawPick(); drawKeys(); drawRider(); worn = dressed();
  if (mode === 'title') { resetKart(); snapCam(); } else swapRide(); snap();
}
const mayDress = () => mode === 'title' || evMode().id === 'roam' && !RACE.on;
/* a new vehicle under you without going anywhere: same spot, same speed */
function swapRide() {
  if (k.down || k.out || !Number.isFinite(k.speed)) { resetKart(k.s, clamp(k.l, -HALF, HALF)); snapCam(); return; } const was = { s: k.s, l: k.l, x: k.x, y: k.y, z: k.z, vy: k.vy, yaw: k.yaw, dir: k.dir, grounded: k.grounded, air: k.air, launch: k.launch, speed: clamp(k.speed, -P.topSpeed, P.topSpeed), surf: k.surf, glide: k.glide, open: k.open, pipe: k.pipe };
  if (was.pipe) { resetKart(was.s, clamp(was.l, -HALF, HALF)); return; } resetKart(was.s, was.l); Object.assign(k, was);
}
function setRoad(id) {
  if (id === road || (id !== 'mixed' && !SURF[id]) || !mayChange()) return;
  road = id; save('skidloop.road', id); buildRoad(); clearTracks(); best = load(bestKey(), null); drawPick();
  if (mode === 'title') resetKart(); else restart();
  snapCam(); snap();
}
function setHaz(id) {                                      // one hazard, or 'all'
  if (!mayChange()) return;
  if (id === 'all') { const l = ['oil', 'pits', 'water', 'lava'], any = l.some(q => haz.has(q)); l.forEach(q => any ? haz.delete(q) : haz.add(q)); }
  else haz.has(id) ? haz.delete(id) : haz.add(id);
  save('skidloop.haz', [...haz]); pickHazards(); checkBottles(); buildHazards(); buildRoad(); clearTracks(); best = load(bestKey(), null); drawPick();
  if (mode === 'title') resetKart(); else restart();
  snapCam(); snap();
}
const next = (list, q) => list[(list.indexOf(q) + 1) % list.length];
function setWx(id = next(Object.keys(WEATHER), wx)) {      // changes while you drive. That lap is not timed as a best
  if (id === wx || !WEATHER[id] || !mayChange()) return; wx = id; save('skidloop.wx', id); setWeather(); best = load(bestKey(), null); mixedLap = true; clearTracks(); drawPick(); if (mode === 'race') note(WEATHER[id].name, '#fff8e8');
}
function setTod(id = next([...Object.keys(TIMES), 'moving'], tod)) {
  if (id === tod || (id !== 'moving' && !TIMES[id]) || !mayChange()) return; if (id === 'moving') clock = Math.max(0, Object.keys(TIMES).indexOf(tod)); tod = id; save('skidloop.tod', id); skyT = 0; drawPick(); if (mode === 'race') note(id === 'moving' ? 'Moving clock' : TIMES[id].name, '#fff8e8');
}
function cycleRoad(d) { const l = ['mixed', ...Object.keys(SURF)]; setRoad(l[(l.indexOf(road) + d + l.length) % l.length]); }
function cycle(d) { const l = Object.keys(VEHICLES); setVehicle(l[(l.indexOf(vid) + d + l.length) % l.length]); }
function recover() {
  dropChain();
  resetKart(k.s, 0);
  snapCam();
}
function setMode(m) {
  if (m !== 'pause') endSample();
  if (m === 'pause') { resumeTo = mode; navAt = navBox = null; if (typeof FRONT !== 'undefined') $('syshome').append($('sysopts')); }
  if (mode === 'title' && m !== 'title') dropFront(); if (m === 'title') clearFx(); mode = m; if (m !== 'race' && m !== 'count') toggleStats(false); pauseParts(); if (typeof FRONT !== 'undefined') frSong(); $('title').hidden = m !== 'title'; $('pause').hidden = m !== 'pause'; $('hud').hidden = m === 'title' || m === 'show'; if (m === 'pause') { drawRaceMenu(); drawRules(); }
  if (m !== 'pause') { TRIAL.ending = false; $('ended').hidden = true; } $('big').style.visibility = m === 'pause' ? 'hidden' : ''; if (m === 'pause') drawRemap();
  if (m !== 'title') document.activeElement?.blur?.();
  TC.clear(); drawTouch(); mixMusic(); if (net.room) netSend(performance.now(), true);
}
const fmt = f => { const t = f / 60, m = Math.floor(t / 60); return m + ':' + (t % 60).toFixed(2).padStart(5, '0'); };
let noteT = 0, shownSurf = 'asphalt';
let noteSay = ['', ''], safeS = N - 14;
function note(t, c) { if (quiet) return; if (who) { who.say(t, c); return; } noteSay = [t, c]; const e = $('note'); e.textContent = t; e.style.color = c; noteT = 45; if (!calm) e.animate?.([{ transform: 'rotate(-9deg) scale(1.7)' }, { transform: 'rotate(-3deg) scale(.94)', offset: .6 }, { transform: 'rotate(-4deg)' }], { duration: 190, fill: 'forwards' }); }
const IDLE = { stick: 0, pitch: 0, accel: false, brake: false, drift: false };
function startResult(h) { return h > 116 ? 'burn' : h >= 100 ? 70 : h >= 88 ? 55 : h >= 74 ? 45 : h >= 58 ? 30 : h >= 42 ? 20 : h >= 26 ? 10 : 0; }

function tick(inp) {
  frame++; if (TRIAL.watch && mode === 'race') { watchStep(inp); if (noteT) noteT--; return; } if (mode !== 'pause') stepActs(inp); if (inp.songHit && mode === 'pause') { nextSong(); return; }
  if (mode === 'show') return;
  if (RACE.phase === 'photo') { photoStep(); if (RACE.phase === 'photo') { stepKart(pilotInput()); unbreak(); stepCam(IDLE); } return; }
  if (mode === 'title') { if (inp.confirm && FRONT.at === 'press') frPress(); return; }
  if (inp.menu && RACE.online && mode === 'count') inp.menu = false;
  if (inp.menu) { setMode(mode === 'pause' ? resumeTo : 'pause'); return; }
  if (inp.again) toggleStats(); drawStats(); if (mode === 'pause') { if (!inHeat() || resumeTo !== 'race') return; inp = { ...IDLE }; }      // friends race on, so the world does not stop: you just coast
  if (inp.redo) { restart(); return; }
  if (mode === 'count') {
    count--; const n = Math.ceil(count / 60), big = $('big');
    rev = inp.accel ? rev + 1 : 0;
    if (count <= 180 && count > 0) { if (count % 60 === 0) countSound(n); big.textContent = n; }
    else big.textContent = '';
    stepKart(IDLE); k.speed = 0; k.revving = rev; stepRacers();
    if (count <= 0) {
      setMode('race'); RACE.phase = TRIAL.on ? 'trial' : 'run'; RACE.t = 0; big.textContent = 'Go'; countSound(0); k.goT = 45; k.revving = 0; goRacers();
      const r = BT.on && isIt(slotOf(me)) ? 0 : startResult(rev); if (r === 'burn') { k.spin = 55; k.burn = 70; note('Too early', '#ffb59a'); } else if (r) { boost('pad', r); note(r === 70 ? 'Perfect start' : 'Start boost', '#ffd23f'); }
    }
  } else {
    if (k.goT && !--k.goT) $('big').textContent = '';
    if (RACE.phase === 'done' || RACE.phase === 'wait') { const q = pilotInput(); for (const n of ['camX', 'camY', 'camReset', 'look']) q[n] = inp[n]; inp = q; }
    if (RACE.bat && BT.on && RACE.phase === 'run') { if (k.gone) { specStep(inp); stepRacers(); raceStep(); stepFx(); if (noteT) noteT--; return; } if (batHold(k)) inp = holdOn(inp); else letGo(); if (inp.trickBHit && !canTrick()) quickTurn(inp.stick); }
    if (inp.recoverHit) recover();
    const on = k.surf; motor.gas = inp.accel ? 1 : 0; motor.brake = inp.brake && !inp.accel ? 1 : 0; if (k.down) motor.gas = motor.brake = 0; if (inp.kickHit) actB(inp); stepKick(); stepKart(inp); stepCheer(); stepNitro(); unbreak(); stepRacers(); raceStep(); lapT++;
    if (road === 'mixed' && k.surf !== on && k.grounded && !k.feat && ALL[k.surf] && k.surf !== shownSurf) { shownSurf = k.surf; if (!noteT) note(ALL[k.surf].name, '#fff8e8'); }
    const sec = Math.floor(k.s / N * GATES);
    if (TRIAL.on || RACE.free || RACE.bat) ; else if (Math.abs(k.l) < HALF + 1) { if (sec === gate + 1 || (gate === 0 && sec === 2)) gate = sec; else if (sec === 0 && gate === GATES - 1) { gate = 0; last = lapT; if (me.stat && !RACE.on) { me.stat.laps++; me.stat.bestLap = Math.min(me.stat.bestLap || 1e9, lapT); } if (!mixedLap && (!best || lapT < best)) { best = lapT; save(bestKey(), best); note('Best lap', '#ffd23f'); } lap++; lapT = 0; mixedLap = false; } }
  }
  stepFx(); stepCam(inp);
  if (noteT) noteT--;
}
/* If a number ever goes bad, everything drawn from it vanishes. Start again from the last good spot instead */
function unbreak() { if (Number.isFinite(k.x + k.y + k.z + k.speed + k.dir + k.turn + k.slide + k.lean)) { safeS = k.s; return; } mend(); }
function mend() { quiet = false; who = null; resetKart(Number.isFinite(safeS) ? safeS : N - 14, 0); pilot = null; lean = bank = spinA = far = lookB = airUp = stillB = heatUp = rush = 0; Object.assign(camS, { x: 0, y: 0, z: 0, yaw: 0, fov: P.fov, ky: 0, back: 0, oy: 0, op: 0 }); snapCam(); kart.acting = null; dialNow = 0; snap(); myWas = k.s; if (!Number.isFinite(myProg)) myProg = 0; }
function stepCam(inp) {
  const drag = who ? NODRAG : window.lookDrag;
  const w = k.pipe || (k.wall > .15 ? k.wv : null), along = w && Math.atan2(w.tx * Math.sign(Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz || 1), w.tz * Math.sign(Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz || 1));
  const mid = w ? along + wrap(k.dir - along) * .3 : k.speed < 0 ? k.yaw : k.dir + wrap(k.yaw - k.dir) * .3;
  if (k.down) { camS.ky += (k.down.y - .2 - camS.ky) * .12; camS.fov += (P.fov - camS.fov) * .09; camS.back = 0; return; }
  if (k.out) { camS.yaw += wrap(k.dir - camS.yaw) * .02; camS.fov += (P.fov - camS.fov) * .09; return; }
  camS.yaw += wrap(mid - camS.yaw) * P.camFollow; camS.ky += (k.y - camS.ky) * (k.grounded ? .28 : k.glide ? .2 : .16);
  camS.oy -= (inp.camX || 0) * 3.3 * DEG + drag.x; camS.op = clamp(camS.op + (inp.camY || 0) * 2.1 * DEG + drag.y, -.42, 1.2); camIdle = inp.camX || inp.camY || drag.x || drag.y || drag.on ? 0 : camIdle + 1; drag.x = drag.y = 0;
  if (inp.camReset) camIdle = 999; if (camIdle > 50 && (Math.abs(k.speed) > 8 || camIdle > 900)) { camS.oy = wrap(camS.oy) * .93; camS.op *= .93; if (Math.abs(camS.oy) + Math.abs(camS.op) < .002) camS.oy = camS.op = 0; }      // drifts back behind you once you drive on
  camS.back = inp.look && !(inp.trickA && canTrick()) ? 1 : 0;
  const on = k.boost.nitro > 0 ? 16 : k.boost.pad || k.boost.trick ? 13 : k.boost.mini ? 8 : 0; camS.fov += (P.fov + on - camS.fov) * .09;
}

for (const o of scene.children) if (o !== rig && o !== hazGroup && o !== roadGroup) o.traverse(q => { if (q.isMesh && !q.material.userData.clear && !q.material.userData.snowy) snowy(q.material, q.material === matGround ? .9 : 1); });      // scenery collects snow, vehicles shed it
