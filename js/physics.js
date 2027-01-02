'use strict';
/* ================================================================
   KART PHYSICS  runs at a fixed 60 steps a second
   yaw = where the kart points, dir = where it travels.
   slide = the angle between them. In an outside drift the nose turns in
   first while the slide opens up, so the kart runs wide before it bites.
   ================================================================ */
let k = {}; const me = k;                                  // k is whoever is being driven right now: you, or for a moment one of the racers (racers.js)
function resetKart(s = N - 14, l = 0) {
  const p = place(s, l), t = at(s), yaw = Math.atan2(t.tx, t.tz);
  Object.assign(k, {
    x: p.x, y: p.y, z: p.z, vy: 0, yaw, dir: yaw, speed: 0, limit: P.topSpeed, turn: 0,
    grounded: true, air: 0, hopping: false, drift: 0, driftT: 0, want: 0, armed: false, slide: 0, slip: 0, exit: 0, kick: 0, vis: 0,
    charge: 0, charge2: 0, charge3: 0, cheer: null, act: null, down: null, kickWait: 0, safe2: 0, landed: false, mark: null, swing: null, burn: 0, hill: 0, pipe: null, on: null, wv: null, wall: 0,      // half pipe: in the air above one, the wall under the wheels, its directions, its slope
    boost: { mini: 0, pad: 0, trick: 0, nitro: 0 }, boostMax: 1, nos: k.nos || 0,      // nos: nitrous left, in percent. It survives being put back on the track
    launch: null, trickBuf: 0, trickDir: null, aimT: 0, aimDir: null, recent: 0, recentDir: null, trick: null, tricks: 0, began: 0, pts: 0, list: [], cA: 0, cB: 0, cWait: 0, combo: null, cBuf: 0, wob: 0, stand: 0, spin: 0, revWait: 0,
    kx: 0, kz: 0, surf: surfAt(((s % N) + N) % N), feat: null, s, l, sink: 0, wspin: 0, coat: 0, coatC: 0,
    out: '', outT: 0, safe: s, guard: 0, spinKeep: .9, oiled: 0,      // out = what took you off the track
    pitch: 0, roll: 0, squash: 0, lastTier: 0,
    glide: 0, pitchIn: 0, open: 0,                       // frames gliding, smoothed pitch input, how far the wing is open
    wheelie: 0, wheelieWait: 0, wrot: 0, lean: 0, held: false, susp: 0, suspV: 0,       // bike: frames in a wheelie, cooldown, nose lift, lean
  });
}
resetKart();
const ACCEL = [[0, 1.35], [.3, 1.05], [.6, .75], [.85, .42], [.97, .16], [1, .08]];
function accelAt(r) { for (let i = 1; i < ACCEL.length; i++) if (r <= ACCEL[i][0]) { const [a, b] = [ACCEL[i - 1], ACCEL[i]]; return lerp(a[1], b[1], (r - a[0]) / (b[0] - a[0])); } return .05; }
function boost(kind, frames) { k.boost[kind] = Math.max(k.boost[kind], frames); k.boostMax = Math.max(...Object.values(k.boost)); sfx('boost', frames); rumble(Math.min(400, frames * 8), .7, .5); }
let bigMini = 1; const tier = () => VH.tiers > 2 && k.charge3 > P.tier3 ? 3 : VH.tiers > 1 && k.charge2 > P.tier2 ? 2 : k.charge > P.tier1 ? 1 : 0;
function endWheelie(wait = 0) { k.wheelie = 0; k.wheelieWait = Math.max(k.wheelieWait, wait); }
function endDrift(reward) {
  if (!k.drift) return;
  const t = tier();
  if (reward && t) { bigMini = t; boost('mini', [0, P.miniT, P.miniT2, P.miniT3][t]); if (k.chain) { k.chain.pts += [0, 50, 100, 200][t]; k.chain.left = CHAIN.fuse; } note(['', 'Boost', 'Super boost', 'Mega boost'][t], ['', '#58b0ff', '#ff8a1f', '#c77dff'][t]); }
  k.drift = 0; k.charge = k.charge2 = k.charge3 = 0; k.lastTier = 0; k.exit = 1;
}
function beginDrift(d) { k.drift = d; k.driftT = 0; k.kick = P.driftKick * clamp(k.speed / P.topSpeed, 0, 1); k.charge = k.charge2 = k.charge3 = 0; k.lastTier = 0; k.exit = 0; k.armed = false; }

/* Glider. Opens off a glide ramp, folds on touchdown or when you brake.
   Height and speed trade against each other: diving gains speed, and pulling
   back while fast turns that speed into a climb until it runs out. */
/* Trick runs: every trick in one jump adds points, which set the landing boost and the score. */
const boostKind = () => k.boost.nitro > 0 ? 'nitro' : k.boost.pad ? 'pad' : k.boost.trick ? 'trick' : k.boost.mini ? 'mini' + bigMini : null;
let score = 0, quiet = false;                              // quiet: a test is simulating ahead, so keep no records
const canTrick = () => !k.out && (!k.glide || k.open > .7) && (!k.grounded || (k.feat && k.feat.type !== 'pad'));
function clearRun() { k.tricks = k.began = k.pts = k.cA = k.cB = k.cWait = k.cBuf = k.recent = 0; k.list = []; k.each = []; k.names = []; k.combo = null; }
function award(id, pts, name = k.trick?.name) { const w = pts * (k.list.includes(id) ? .5 : 1); k.pts += w; k.each = [...k.list.map((_, i) => k.each?.[i] || 1), w]; k.names = [...k.list.map((_, i) => k.names?.[i] || 'Trick'), name || { up: 'Front flip', down: 'Back flip', left: 'Barrel roll', right: 'Barrel roll' }[id.replace('flip', '')] || 'Trick']; k.list = [...k.list, id]; }      // repeats in the same jump count half
function payOff(big) {
  const extra = Math.max(0, k.pts - 1), n = k.list.length; if (k.stat && !k.stat.done) k.stat.tricks += n; k.list.forEach((id, i) => link(id, (k.each[i] || 1) * 100, k.names[i] || 'Trick'));
  boost('trick', Math.round((big ? P.trickBigT : P.trickSmallT) + Math.min(60, extra * P.trickMoreT)));
  if ((!quiet || k.npc) && k.grounded && k.pts >= 2) cheer(k.pts);
}
/* A quick celebration after landing something good. It is only for show: steering, sliding or taking off again ends it. */
function cheer(pts) { const big = pts >= 4; k.cheer = { t: 0, dur: big ? 92 : 66, kind: big ? [1, 2, 4][Math.random() * 3 | 0] : [0, 3, 0][Math.random() * 3 | 0] }; }
function stepCheer() { stepChain(); const c = k.cheer; if (!c) return; if (k.trick || k.drift || k.wheelie || k.spin || k.wob || k.out || k.speed < -1 || (!k.grounded && k.air > 14)) c.t = Math.max(c.t, c.dur - 9); if (++c.t >= c.dur) k.cheer = null; }
function bail() {
  k.trick = null; clearRun(); k.speed *= .58; k.limit = Math.min(k.limit, P.topSpeed); k.wob = 48; k.armed = false; endDrift(false); k.boost.trick = k.boost.mini = 0;
  note('Bailed', '#ffb59a'); sfx('hit', .8); rumble(320, .8, .8); for (let i = 0; i < 8; i++) spark(k.x, k.y + .2, k.z, 0, 0, 0xfff2cf);
}
function openGlider() {
  if (k.drift) endDrift(false); k.glide = 1; k.pitchIn = 0; k.trickBuf = 0; k.armed = false; endWheelie(); if (!quiet) TC.level(); sfx('glide'); rumble(160, .2, .5);
  if (k.tricks) payOff(true); k.trick = null; clearRun();
}
function closeGlider() { if (k.glide) { k.glide = 0; k.launch = null; k.slide = 0; sfx('fold'); } }
function stepGlide(inp, push, mul) {
  k.glide++; const busy = k.trick || inp.trickA || inp.trickB ? .12 : 1;                   // the stick is picking a trick, not flying
  k.pitchIn += (clamp((inp.pitch || 0) * busy * P.glideBack, -1, 1) - k.pitchIn) * .1;
  const q = k.pitchIn, up = Math.max(0, q), dn = Math.max(0, -q), top = P.topSpeed;
  const aim = top * (q >= 0 ? lerp(P.glideSpeed, P.glideSlow, up) : lerp(P.glideSpeed, P.glideFast, dn));
  if (push) k.speed = Math.min(Math.max(k.speed, top * mul), k.speed + push);
  else k.speed += (aim - k.speed) * (k.speed > aim ? .009 + .012 * up : .02);
  k.limit = Math.max(top, k.speed);
  const spare = Math.max(0, k.speed / top - P.glideSlow - .08);
  const vy = -lerp(P.glideSink, P.glideFloat, up) - (P.glideDive - P.glideSink) * dn + P.glideZoom * spare * up;
  k.vy += ((k.trick ? vy * .75 : vy) - k.vy) * (dn > .2 ? .07 : .045);
  k.yaw -= P.glideTurn * k.turn * busy * DEG;
  k.dir += wrap(k.yaw - k.dir) * P.glideDrift; k.slide = 0; k.slip = Math.abs(wrap(k.dir - k.yaw));
}

/* Off the track: fall, sink or burn for a moment, then get set down on clear road a little way back. */
function goOut(type) {
  if (k.out) return;
  closeGlider(); endDrift(false); endWheelie(); k.out = type; k.outT = 0; k.armed = false; k.hopping = false; k.trick = null; clearRun(); k.launch = null; k.held = false;
  k.boost.mini = k.boost.pad = k.boost.trick = 0; k.grounded = false; k.surf = type; k.sink = 0; rumble(350, .8, .6);
  note({ pit: 'Fell in', water: 'Splash', lava: 'Burned' }[type], { pit: '#fff8e8', water: '#9fe0f5', lava: '#ff9a4d' }[type]);
  sfx({ pit: 'fall', water: 'splash', lava: 'burn' }[type]);
  if (type === 'water') { k.vy = Math.min(-8, k.vy * .3); splash(26, 1.6); for (let i = 0; i < 4; i++) ring(k.x, POND + .03, k.z, 2 + i * 1.6, 40 + i * 12, .8); }
  if (type === 'lava') k.vy = 17;
}
function clearSpot(s) {                                    // a lane with nothing nasty just ahead
  let best = 0, score = 1e9;
  for (const l of [0, -4, 4, -8, 8]) { let bad = Math.abs(l) * .1; for (let d = -3; d < 46; d += 1.5) { for (const w of [-1.6, 1.6]) { const p = place(s + d, l + w), g = ground(p.x, p.z); if (g.pit || (g.zone && g.zone.type !== 'shallow')) bad += d < 8 ? 100 : 6; if (g.feat && d < 20) bad += 4; } } if (bad < score) { score = bad; best = l; } }
  return best;
}
function putBack() {
  let s = ((k.safe - 9) % N + N) % N; for (let i = 0; i < 12; i++) { const p = place(s, clearSpot(s)), g = ground(p.x, p.z); if (!g.pit && !g.zone && !g.feat) break; s = (s - 5 + N) % N; }
  resetKart(s, clearSpot(s)); k.y += 2.6; k.grounded = false; k.air = 1; k.guard = 50; if (!quiet) snapCam();
}
function stepOut() {
  k.outT++; const v = k.speed * .01, nx = k.x + Math.sin(k.dir) * v, nz = k.z + Math.cos(k.dir) * v;
  if (k.out === 'pit') { if (ground(nx, nz).pit) { k.x = nx; k.z = nz; } k.speed *= .95; k.vy = Math.max(-11, k.vy - P.gravity * (k.outT < 16 ? .2 : .5)); k.y += k.vy * .01; if (k.outT > 24) { k.pitch += .012; k.yaw += .018; } }      // a slow, cartoon fall, with a moment to realise
  else if (k.out === 'water') { k.x = nx; k.z = nz; k.speed *= .9; k.y += ((POND - .55 - k.outT * .013) - k.y) * .12; k.roll = Math.sin(k.outT * .16) * .16; k.pitch += (-.25 - k.pitch) * .04; if (k.outT % 4 === 0) ring(k.x + Math.random() - .5, POND + .03, k.z + Math.random() - .5, 1.4, 34, .6); }
  else { k.x = nx; k.z = nz; k.speed *= .94; k.vy -= P.gravity; k.y += k.vy * .01; const q = ground(k.x, k.z), g = q.zone ? level(q.zone) : q.h; if (q.zone ? k.y < g - .15 : k.y < g) { k.vy = 0; k.y = q.zone ? Math.max(g - 1.05, Math.min(k.y, g - .15) - .013) : g; k.roll += .0035; } k.coat = 1; k.coatC = 0x120a08;
    if (k.outT % 2 === 0) { puff(k.x, k.y + .6, k.z, 0x3a3330); spark(k.x, Math.max(k.y, g) + .3, k.z, 0, 0, Math.random() < .5 ? 0xffb030 : 0xff5a12); } }
  if (k.outT >= P.outT) putBack();
}

/* A quick about-turn, for battles: the back swings round in a third of a second and you leave the way you came. */
function quickTurn(way = 0, by = Math.PI) { if (k.about || k.aboutWait > frame || !k.grounded || k.out || k.down || k.spin || k.wob || k.pipe || k.glide || k.trick || Math.abs(k.speed) < 6 && !BT.on) return false; endDrift(false); endWheelie(); k.armed = false; const n = Math.max(8, Math.round(20 * by / Math.PI)); k.about = { n, d: (way > .15 ? -1 : way < -.15 ? 1 : k.turn > .1 ? -1 : 1) * by / n, v: Math.abs(k.speed) }; k.aboutWait = frame + 62; sfx('hit', .3); rumble(160, .3, .6); return true; }
function stepAbout(inp) {
  const a = k.about; k.yaw += a.d; k.speed *= .945; if (k.grounded && a.n % 2) for (const s of [-.5, .5]) puff(k.x - Math.sin(k.yaw) * .7 + Math.cos(k.yaw) * s, k.y + .15, k.z - Math.cos(k.yaw) * .7 - Math.sin(k.yaw) * s, 0xe8e2d6, 1.1); if (--a.n <= 0) { k.dir = k.yaw; k.slide = 0; k.turn = 0; k.speed = Math.max(k.speed, Math.min(48, a.v * .6)); k.about = null; } return { ...inp, stick: 0, accel: false, brake: false, drift: false, driftHit: false, cell: false };
}
function stepKart(inp) {
  if (k.out) { stepOut(); return; }
  if (k.guard) k.guard--;
  if (k.down) inp = coasting(); k.braking = !!inp.brake && !inp.accel && k.speed > -.5 && !k.glide;
  if (k.about) inp = stepAbout(inp); const stick = k.oiled ? 0 : inp.stick;
  k.turn += (stick - k.turn) * P.steerResp; k.vis += (stick - k.vis) * .2;
  if (k.spin > 0) { k.spin--; inp = { ...inp, accel: false, drift: false, driftHit: false, cell: false, stick: k.oiled ? 0 : inp.stick }; k.speed *= k.spinKeep; if (!k.spin) { k.oiled = 0; k.spinKeep = .9; } }

  /* boosts: strongest active one wins */
  const B = k.boost; let mul = 1, push = 0;
  if (B.mini > 0) { mul = P.miniMul; push = 3; }
  if (B.trick > 0) { mul = P.trickMul; push = 6; }
  if (B.pad > 0) { mul = P.padMul; push = 7; }
  if (inp.cell && k.nos > 0 && !k.spin && k.speed > 2) { k.nos = Math.max(0, k.nos - P.nosBurn); if (!(B.nitro > 0) && !quiet) { sfx('nitro'); rumble(200, .5, .6); } B.nitro = 3; if (!k.nos && !quiet) note('Tank empty', '#7fd4ff'); }
  if (B.nitro > 0) { mul = Math.max(mul, P.nosMul); push = Math.max(push, 5); }
  for (const q in B) if (B[q] > 0) B[q]--;


  /* wheelie: same input as tricks, but on the ground. Up lifts, down drops. */
  if (k.wheelieWait) k.wheelieWait--;
  if (VH.wheelies) {
    if (k.wheelie) {
      if (inp.trick === 'down' && !k.wheelieWait) endWheelie(20);
      else if (++k.wheelie > P.wheelieT || k.spin || (k.wheelie > 15 && k.speed < P.topSpeed * .3)) endWheelie();
    } else if (inp.trick === 'up' && k.grounded && !k.drift && !k.wheelieWait && k.speed > 0 && !k.spin) { k.wheelie = 1; k.wheelieWait = 20; sfx('wheelie'); rumble(90, .1, .4); }
    if (inp.driftHit) endWheelie();
  }

  /* speed limit, then speed */
  let lim = P.topSpeed * (mul + (k.wheelie ? P.wheelie : 0));
  let R = ALL[k.surf] || SURF.asphalt; const sky = WEATHER[wx], rain = sky.wet > 0, fall = sky.wet || sky.snow;
  if (fall) { const t = rain ? RAIN : SNOWFALL, w = t[k.surf] || t.asphalt, m = q => (w[q] ?? 1) ** fall; R = { ...R, grip: R.grip * (k.surf === 'asphalt' ? (rain ? P.wetGrip : P.snowGrip) ** fall : m('grip')), speed: R.speed * m('speed'), brake: R.brake * m('brake'), accel: R.accel * m('accel') }; }
  if (k.surf === 'shallow') R = { ...R, speed: P.fordSpeed };
  if (R.grip < 1 || R.speed < 1) R = { ...R, speed: R.speed > 1 ? R.speed : 1 - (1 - R.speed) * P.loose, grip: Math.min(1, R.grip * P.looseGrip) };
  const slick = R.grip < 1;
  const free = B.pad > 0 || B.trick > 0 || B.nitro > 0;      // these three carry you over loose ground at full speed
  if (k.grounded && !free) lim *= k.surf === 'mat' ? P.offroad : R.speed;
  if (k.grounded && !k.drift) lim *= 1 - P.turnLoss2 * Math.abs(k.turn);
  /* hills: the steepness of the road the way you are pointing, + is uphill. It moves both the top speed and how fast you get there */
  const hill = k.grounded && !k.feat && !k.on ? clamp((roadY(((k.s + Math.cos(k.dir - Math.atan2(at(k.s).tx, at(k.s).tz)) * 2) % N + N) % N) - roadY(k.s)) / 2 * (Math.abs(k.l) < HALF + 4 ? 1 : .4), -.35, .35) : 0; k.hill = (k.hill || 0) + (hill - (k.hill || 0)) * .12;
  lim *= 1 - clamp(k.hill * P.hillTop, -.26, .3);
  if (lim >= k.limit) k.limit = lim; else if (k.grounded) k.limit = Math.max(lim, k.limit - P.bleed);
  const still = Math.abs(k.speed) < 8 && k.grounded;
  const charging = still && inp.accel && inp.brake && !k.drift;
  if (charging) {
    k.speed *= .8; k.stand++; endWheelie();
    k.yaw -= k.turn * 2.4 * DEG; k.dir = k.yaw; k.slide = 0;
    if (k.stand === 75) { sfx('tier', 1); rumble(90, .15, .5); }
  } else {
    if (k.stand >= 75 && inp.accel && !inp.brake) { boost('mini', P.standT); note('Standstill boost', '#58b0ff'); }
    k.stand = 0;
    if (push) k.speed = Math.min(k.speed + push, Math.max(k.limit, k.speed));
    else if (k.grounded || k.hopping) {
      if (inp.accel && !inp.brake) { k.speed += k.speed < 0 ? P.brake * 1.5 : accelAt(k.speed / k.limit) * P.accel * R.accel; k.revWait = 0; }
      else if (inp.brake) {
        if (k.speed > 0) { k.speed = Math.max(0, k.speed - P.brake * R.brake); k.revWait = 12; }
        else if (k.revWait > 0) k.revWait--;
        else k.speed = Math.max(-P.reverse, k.speed - .8);
      } else { k.speed *= Math.min(.998, P.coast * R.coast); if (Math.abs(k.speed) < .3) k.speed = 0; }
    }
  }
  if (Math.abs(k.speed) > 6) k.speed -= k.hill * P.hillPull * Math.sign(k.speed);
  if (k.speed > k.limit) k.speed = k.limit;
  if (slick && !free && k.grounded && k.speed > 0) k.speed *= 1 - R.scrub * Math.sin(k.slip) ** 2;            // sideways costs speed
  k.wspin = k.grounded && inp.accel ? R.spin * (1 - clamp(k.speed / k.limit, 0, 1) * .8) : 0;

  /* hop and drift */
  const fast = k.speed >= P.topSpeed * P.driftMin * Math.min(1, R.speed + .15);
  const wantDir = Math.abs(stick) > .3 ? Math.sign(stick) : 0;
  /* quad: no hop. Hold the button and steer, in either order, and it powerslides. */
  if (VH.noHop) {
    k.held = inp.drift && (inp.driftHit || k.held);
    if (k.held && !charging && !k.spin && !k.drift) { if (!k.grounded) { k.armed = true; k.want ||= wantDir; } else if (wantDir && fast) beginDrift(wantDir); }
    if (k.drift) k.held = false;
  }
  else if (inp.driftHit && !charging) {
    if (k.grounded && !k.drift) { k.vy = Math.max(P.hop, k.feat ? k.vy : 0); k.grounded = false; k.air = 0; k.hopping = true; k.launch = k.feat && k.feat.type !== 'pad' ? k.feat : null; k.want = wantDir; k.armed = true; sfx('hop'); }
    else if (!k.grounded && !k.drift) { k.armed = true; k.want = wantDir; }
  }
  if (k.armed && !k.grounded && !k.want) k.want = wantDir;
  if (!inp.drift) { k.armed = false; endDrift(true); }
  if (k.drift && (!fast || k.spin)) endDrift(false);      // in the air a held drift stays as it was: same slide, same charge, and it carries on where you land

  /* glider */
  if (k.glide && (inp.brake || k.spin)) { if (k.trick?.gl) { if (!k.trick.id) k.tricks--; k.trick = null; } closeGlider(); }
  else if (!k.glide && !k.grounded && k.launch?.glide && !k.trick && k.air > P.glideOpen && k.speed > P.topSpeed * .4) openGlider();
  if (k.glide) { endDrift(false); stepGlide(inp, push, mul); }
  k.open = clamp(k.open + (k.glide ? .034 : -.055), 0, 1);

  /* steering: work out how far the nose turns this step */
  const sp = Math.abs(k.speed); let rate;
  if (k.drift) {
    const inward = k.turn * k.drift;                      // +1 into the corner, -1 out of it
    k.driftT++; k.kick *= P.kickFade;
    rate = k.drift * P.driftTurn * (1 + k.kick) * (inward >= 0 ? lerp(P.shareMid, 1, inward) : lerp(P.shareMid, P.shareOut, -inward));
    if (k.air <= 5) { const goal = k.drift * P.slide * lerp(.4, 1, clamp(R.grip * 5, 0, 1)); k.slide += clamp(goal - k.slide, -P.slideIn, P.slideIn); }
    if (k.grounded) {
      const add = stick * k.drift >= 3 / 7 ? P.chargeIn : P.chargeBase;
      if (VH.tiers > 2 && k.charge2 > P.tier2) k.charge3 = Math.min(P.tier3 + 1, k.charge3 + add); else if (k.charge > P.tier1 && VH.tiers > 1) k.charge2 = Math.min(P.tier2 + 1, k.charge2 + add); else k.charge = Math.min(P.tier1 + 1, k.charge + add);
      const t = tier();
      if (t > k.lastTier) { k.lastTier = t; sfx('tier', t); rumble(90, .15, .5); }
    }
  } else {
    const share = sp < 1 ? 0 : sp < 20 ? lerp(.4, 1, sp / 20) : lerp(1, P.steerFast, clamp((sp - 20) / 50, 0, 1));
    rate = P.steer * share * (k.hopping && k.want ? k.want * P.hopTurn : k.turn) * Math.sign(k.speed || 1) * (k.wheelie ? P.wheelieTurn : 1);
    if (k.grounded) { k.slide -= clamp(k.slide, -P.slideOut, P.slideOut); if (!k.slide) k.exit = 0; }
  }
  if (!k.grounded && k.drift && k.air > 3) rate *= .06; else if (!k.grounded && k.air > 20) rate *= .1;
  if (k.grounded) rate *= R.turn;
  if (!k.grounded && (k.trick?.id || inp.trickA || inp.trickB)) rate *= .15;             // the stick is picking a trick, not steering
  if (!k.glide && !k.pipe) k.yaw -= rate * DEG;
  /* travel: held while hopping or in the air, so any turn there opens the slide */
  if (k.glide || k.pipe) {}
  else if (k.hopping || k.air > 5) k.slide = clamp(wrap(k.dir - k.yaw) / DEG, -60, 60);
  else {
    k.dir += wrap(k.yaw + k.slide * DEG - k.dir) * (k.oiled ? .012 : k.surf === 'mat' ? P.gripMat * .65 ** fall : Math.min(P.gripRoad, R.grip) * (slick && !inp.accel ? .65 : 1));   // power helps the tyres pull on loose ground
    const over = wrap(k.dir - k.yaw); if (Math.abs(over) > 75 * DEG && k.speed > 0) k.dir = k.yaw + Math.sign(over) * 75 * DEG;
  }
  k.slip = Math.abs(wrap(k.dir - k.yaw));
  /* lean: tipping into a turn also carries a bike a little sideways */
  const tip = (k.drift ? k.drift * (.8 + .2 * k.turn * k.drift) : k.wheelie || k.air > 20 || k.glide ? 0 : k.turn * .55 * clamp(k.speed / 40, 0, 1)) - k.lean;
  k.lean += tip * .13;
  if (k.grounded && P.leanShift) { const m = tip * .13 * P.leanShift * clamp(k.speed / P.topSpeed, 0, 1); k.x -= Math.cos(k.yaw) * m; k.z += Math.sin(k.yaw) * m; }
  const lift = !VH.wheelies ? 0 : k.wheelie ? .62 : B.pad > 0 && k.grounded && !k.drift ? .22 : 0;
  k.wrot += (lift - k.wrot) * (k.wheelie ? .16 : .11);

  /* tricks: the direction pressed is the direction the kart rotates.
     up = front flip, down = back flip, left / right = barrel roll that way.
     With enough air left they chain, and each one adds to the landing boost. */
  /* A tap flips. Holding the direction only aims, so a trick button can still follow:
     the flip waits for the release, and is dropped if the hold was a long one. */
  if (k.trickBuf) k.trickBuf--; if (k.recent) k.recent--;
  const flip = d => { k.trickBuf = 14; k.trickDir = d; };
  if (inp.trick) { k.recent = 20; k.recentDir = inp.trick; if (inp.aim === inp.trick) { k.aimT = 1; k.aimDir = inp.trick; } else { k.aimT = 0; flip(inp.trick); } }
  else if (k.aimT) { if (inp.aim === k.aimDir) k.aimT++; else { if (k.aimT <= P.tapT) flip(k.aimDir); k.aimT = 0; } }
  if (k.trick && ++k.trick.t >= k.trick.dur) { if (k.trick.id) { award(k.trick.id, k.trick.pts); k.tricks++; } if (k.trick.gl) { k.vy = Math.max(k.vy, 7 * .6 ** (k.list.length - 1) - 3); k.speed = Math.min(P.topSpeed * 1.2, k.speed + 7); if (!quiet) sfx('gust'); } k.trick = null; }      // a finished wing trick catches a little lift
  /* combos: trick button 1, 2 or both, plus a direction. A short wait lets both buttons register. */
  if (k.wob) k.wob--;
  const swap = () => k.trick && !k.trick.id && k.trick.t < k.trick.dur * .7;      // a flip this young can still become a button trick
  if (canTrick()) { if (inp.trickAHit) { k.cA = 1; k.cWait ||= 1; } if (inp.trickBHit) { k.cB = 1; k.cWait ||= 1; } }
  if (k.cWait && ((k.cA && k.cB) || ++k.cWait > 5)) {
    const x = inp.stick, y = inp.aimY || 0, set = inp.aim || (swap() ? k.trick.dir : k.recent ? k.recentDir : null);       // a held or just tapped direction beats the steering stick
    k.combo = { g: k.cA && k.cB ? 'AB' : k.cA ? 'A' : 'B', dir: set || (Math.abs(x) > .35 && Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'right') : y > .35 ? 'down' : y < -.35 ? 'up' : k.trick?.dir || 'up') }; k.cBuf = 16; k.aimT = k.recent = k.trickBuf = 0; k.cA = k.cB = k.cWait = 0;
  } else if (k.cBuf) k.cBuf--;
  const roomy = f => { const ok = k.y - ground(k.x, k.z).h > f * .07 + 1; if (!ok && !noteT && !quiet) note('Too low', '#ffb59a'); return ok; };      // not enough air left to finish it
  if (k.cBuf && !k.grounded && (!k.glide || k.open > .7) && (k.launch || !k.hopping) && (!k.trick || swap()) && k.air > 2 && k.speed > P.topSpeed * .25) {
    const c = k.combo, gl = !!k.glide, tr = (gl ? GLIDES : TRICKS)[vid][c.g][c.dir], pts = COMBO[c.g][1], full = Math.round(COMBO[c.g][0] * (gl ? 1.45 : VH.quick || 1)); let dur = full, from = null;
    if (gl && k.trick) { k.pts = k.trick.was.pts; k.list = k.trick.was.list; k.tricks--; }
    if (gl && !roomy(full)) { k.cBuf = 0; k.trick = null; }
    else {
    if (k.trick && !gl) {                                          // take the flip back, unwind it the short way, and fit the trick into the air that is left
      const f = k.trick, over = Math.max(0, k.y - ground(k.x, k.z).h), left = (k.vy + Math.sqrt(Math.max(0, k.vy * k.vy + 200 * P.gravity * over))) / P.gravity - 2; dur = Math.round(clamp(left, full * .65, full));
      let a = smooth(f.t / f.dur) * Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; from = f.side ? [0, 0, a * f.side] : [f.dir === 'up' ? a : -a, 0, 0]; k.pts = f.was.pts; k.list = f.was.list; k.tricks--;
    }
    k.trick = { id: (gl ? 'g' : '') + c.g + c.dir, name: tr.name, g: c.g, dir: c.dir, t: 0, dur, pts, from, gl }; k.cBuf = 0; k.trickBuf = 0; if (!k.began++ && !gl) k.vy += P.trickLift; endWheelie();
    if (inp.drift) { k.armed = true; k.want = k.drift; } endDrift(false); sfx('trick', c.g === 'AB' ? 3 : k.began); rumble(120, .2, .6); note(tr.name, ['#fff8e8', '#9fe0f5', '#ff9fc4'][['A', 'B', 'AB'].indexOf(c.g)]);
    }
  }
  if (k.glide && k.open > .7 && !k.trick && k.trickBuf) {      // a flick or tap under the wing takes the wing with it
    const side = k.trickDir === 'left' ? -1 : k.trickDir === 'right' ? 1 : 0, dur = side ? 40 : 48; k.trickBuf = 0;
    if (roomy(dur)) { k.trick = { dir: k.trickDir, side, t: 0, dur, gl: true, name: STUNTS[k.trickDir], was: { pts: k.pts, list: k.list } }; k.tricks++; k.began++; award('wing' + k.trickDir, 1); sfx('trick', k.began); rumble(120, .2, .6); note(STUNTS[k.trickDir], '#d6ff2b'); }
  }
  if (!k.grounded && !k.glide && !(k.launch?.glide && k.began) && (k.launch || !k.hopping) && !k.trick && k.trickBuf && k.air > 2 && k.speed > P.topSpeed * .4) {
    const side = k.trickDir === 'left' ? -1 : k.trickDir === 'right' ? 1 : 0, up = k.began ? 0 : P.trickLift;
    const vy = k.vy + up, over = Math.max(0, k.y - ground(k.x, k.z).h), left = (vy + Math.sqrt(Math.max(0, vy * vy + 200 * P.gravity * over))) / P.gravity - 2;
    const full = Math.round((side ? 21 : 27) * (VH.quick || 1));
    if (left >= (k.began ? full * .8 : 11)) {
      k.trick = { dir: k.trickDir, side, t: 0, dur: Math.round(Math.min(full, left)), was: { pts: k.pts, list: k.list } }; k.trickBuf = 0; k.tricks++; k.began++; award('flip' + k.trickDir, 1); k.vy = vy; endWheelie();
      k.kx += -Math.cos(k.yaw) * side * P.trickSlide * .12; k.kz += Math.sin(k.yaw) * side * P.trickSlide * .12;
      if (inp.drift) { k.armed = true; k.want = 0; }
      endDrift(false); sfx('trick', k.tricks); rumble(120, .2, .6);
      if (k.tricks > 1) note(k.tricks + ' tricks', '#ffd23f');
    }
  }

  /* move */
  if (k.pipe) { flyPipe(inp, fast); return; }
  if (k.swing) { k.yaw += k.swing.d; k.dir += k.swing.d; if (!--k.swing.n || !k.grounded) k.swing = null; }
  if (k.on && k.grounded) ridePipe(stick);
  const px = k.x, pz = k.z, v = k.speed * .01; let mx = Math.sin(k.dir) * v, mz = Math.cos(k.dir) * v;
  if (k.on && k.grounded) { const w = k.on, q = (mx * w.nx + mz * w.nz) * (1 - Math.cos(w.th)); mx -= w.nx * q; mz -= w.nz * q; }
  k.x += mx + k.kx; k.z += mz + k.kz;
  k.kx *= .88; k.kz *= .88;
  let g = ground(k.x, k.z);
  const bump = (nx, nz) => {                               // n points away from the obstacle
    const vx = Math.sin(k.dir), vz = Math.cos(k.dir), into = -(vx * nx + vz * nz) * Math.sign(k.speed || 1);
    if (into <= 0) return;
    endWheelie();
    const tx = vx * Math.sign(k.speed || 1) + nx * into, tz = vz * Math.sign(k.speed || 1) + nz * into, tl = Math.hypot(tx, tz);
    const hard = into * Math.abs(k.speed) / P.topSpeed;
    k.kx += nx * hard * .16; k.kz += nz * hard * .16;
    k.speed *= 1 - .75 * into ** 1.6;
    if (tl > .25 && k.speed > 0) { const d = Math.atan2(tx, tz); k.dir += wrap(d - k.dir) * .8; k.yaw += wrap(d - k.yaw) * .3; k.slide = clamp(wrap(k.dir - k.yaw) / DEG, -60, 60); }
    if (hard > .3) { endDrift(false); k.armed = false; k.boost.mini = k.boost.pad = k.boost.trick = 0; k.limit = Math.min(k.limit, P.topSpeed); sfx('hit', hard); rumble(200, hard, hard); for (let i = 0; i < 10; i++) spark(k.x - nx * .8, k.y + .4, k.z - nz * .8, nx * 5, nz * 5, i % 2 ? 0xffd21f : 0xfff2cf, .85); burst(k.x - nx * .8, k.y + .6, k.z - nz * .8, 0xffd21f, 1.2 + hard, 11); }
  };
  if (g.l > WALL - .95) {
    const nx = g.p.tz, nz = -g.p.tx, over = g.l - (WALL - .95);
    k.x += nx * over; k.z += nz * over; bump(nx, nz); g = ground(k.x, k.z);
  }
  { const lim = .95 - inWall(g.s); if (g.l < lim) { const nx = -g.p.tz, nz = g.p.tx, over = lim - g.l; k.x += nx * over; k.z += nz * over; bump(nx, nz); g = ground(k.x, k.z); } }      // the infield wall
  for (const o of PROPS) {
    const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz), r = o.r + .9;
    if (d < r && d > .001 && k.y < o.h) { k.x = o.x + dx / d * r; k.z = o.z + dz / d * r; bump(dx / d, dz / d); g = ground(k.x, k.z); }
  }
  if (g.h - k.y > .55 && k.y < -1 + roadY(g.s)) {          // under the rim: caught by a pit wall
    k.x = px; k.z = pz; k.speed *= -.12; g = ground(px, pz);
  }
  if (k.grounded && g.pipe && g.pipe.d > PIPE.lip - .06 && g.h - k.y < 1.3) {
    const w = g.pipe, sg = Math.sign(k.speed || 1), o = (Math.sin(k.dir) * w.nx + Math.cos(k.dir) * w.nz) * sg, a = (Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz) * sg;
    if (w.e > .2 && o > .1 && k.speed > P.topSpeed * .32) { k.y = g.h; launchPipe(w, o, a, g.s); return; }
    const over = Math.min(w.d - PIPE.lip + .06, .25 + Math.max(0, o) * Math.abs(k.speed) * .0105); k.x -= w.nx * over; k.z -= w.nz * over; if (o > 0) { const h = Math.atan2(w.tx * a * sg, w.tz * a * sg); k.dir += wrap(h - k.dir) * .3; k.yaw += wrap(h - k.yaw) * .3; } g = ground(k.x, k.z);
  }
  if (!k.grounded && g.pipe && g.pipe.d < PIPE.lip) for (let i = 0; i < 6 && g.pipe && g.h - k.y > .02; i++) {      // flew into the curve: come to rest on its face, straight out from where it was touched
    const q = g.pipe, d = g.h - k.y, s = Math.sin(q.th), c = Math.cos(q.th); k.x -= q.nx * d * s * c; k.z -= q.nz * d * s * c; k.y += d * c * c; g = ground(k.x, k.z);
  }
  if (g.pipe && g.h - k.y > 1.3) { k.x = px; k.z = pz; bump(g.pipe.nx, g.pipe.nz); g = ground(px, pz); }      // the back of the wall
  else if (g.h - k.y > .55 && !g.pipe) {                                   // ran into the side or back of a ramp
    const f = g.feat, wasL = locate(px, pz).l, nowL = g.l, side = f ? Math.sign(wasL - f.l) : 0, tx = g.p.tx, tz = g.p.tz;
    if (f && Math.abs(wasL - f.l) >= f.w) {                 // came from beside it: glance off and keep going
      const out = f.w + .06 - Math.abs(nowL - f.l); k.x += -tz * side * out; k.z += tx * side * out; bump(-tz * side, tx * side);
    } else { k.x = px; k.z = pz; bump(tx, tz); }
    g = ground(k.x, k.z);
  }

  if ((g.pit && k.y < roadY(g.s) - 1.1) || (g.zone?.type === 'deep' && k.y < POND - .45 && g.h < POND - .6)) { k.s = g.s; k.l = g.l; goOut(g.pit ? 'pit' : 'water'); return; }
  if (g.zone?.type === 'lava' && !k.guard && k.y < level(g.zone) + .04) { k.s = g.s; k.l = g.l; goOut('lava'); return; }

  /* height */
  if (k.grounded) {
    const fall = k.y + (k.vy - P.gravity) * .01;
    if (fall > g.h + .05) {
      const w = k.on, sg = Math.sign(k.speed || 1), o = w ? (Math.sin(k.dir) * w.nx + Math.cos(k.dir) * w.nz) * sg : 0;
      if (w && w.d > 1.6 && o > .05 && k.speed > P.topSpeed * .32) { launchPipe(w, o, (Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz) * sg, k.s); return; }      // the wall ran out while climbing it: that is a jump too, and it brings you back over the road
      k.grounded = false; k.air = 1; k.y = fall; k.vy -= P.gravity;
      k.launch = k.feat && k.feat.type !== 'pad' ? k.feat : null;
    } else { k.vy = clamp((g.h - k.y) * 100, -60, 60); k.y = g.h; }
  } else {
    k.air++; if (!k.glide) k.vy = Math.max(-120, k.vy - P.gravity); k.y += k.vy * .01;
    if (k.y <= g.h) land(g, inp, fast);
  }
  if (k.grounded && g.surf === 'shallow' && k.surf !== 'shallow' && k.speed > 30) { splash(16, 1); sfx('splash'); }
  if (k.grounded) { k.surf = g.surf; k.feat = g.feat; if (g.feat && (g.feat.type === 'pad' || g.feat.boost) && k.boost.pad < P.padT - 8) { boost('pad', P.padT); if (k.chain && !(frame - k.padAt < 50)) link('pad', 60, 'Boost panel'); k.padAt = frame; } }
  k.s = g.s; k.l = g.l;
  if (k.grounded && g.zone && !k.guard) {
    if (g.zone.type === 'oil' && !k.spin) {                // spun by oil: the kart keeps sliding the way it was going
      if (k.speed > 18) { endDrift(false); k.armed = false; endWheelie(); k.slide = 0; k.yaw = k.dir; k.boost.mini = k.boost.pad = k.boost.trick = 0; k.limit = Math.min(k.limit, P.topSpeed); k.spin = P.oilT; k.spinKeep = P.oilKeep; k.oiled = 1; k.guard = P.oilT + 45; note('Oil', '#c9b8e6'); sfx('slip'); rumble(400, .5, .7); }
      k.coat = 1; k.coatC = 0x17141d;
    }
  }
  if (k.grounded && !g.zone && !g.feat && !k.spin && Math.abs(g.l) < HALF) k.safe = g.s;
  if (k.grounded && (k.surf === 'shallow' || (rain && k.surf === 'asphalt'))) k.coat = Math.max(0, k.coat - (k.surf === 'shallow' ? .06 : .006));   // washed clean
  if (k.grounded) {
    const q = ALL[k.surf];
    k.sink += ((q ? q.depth : 0) - k.sink) * .2;
    if (q && q.rut && q.depth > .03) { k.coat = Math.min(1, k.coat + .03 * k.speed / 60); k.coatC = q.rut; } else k.coat = Math.max(0, k.coat - .0001 * Math.abs(k.speed));   // tyres pick it up, then shed it
    if (q && q.rough && k.speed > 25 && !touchOn && performance.now() > rumbleEnd) rumble(70, q.rough * .22, q.rough * .4);
  }
  if (k.surf === 'mat' && k.grounded && k.speed > 25 && Math.random() < .5) puff(k.x - Math.sin(k.yaw) * .9, k.y + .1, k.z - Math.cos(k.yaw) * .9, WEATHER[wx].snow ? 0xffffff : 0xc9ab80);

  /* tilt to the ground */
  const e = .75, sy = Math.sin(k.yaw), cy = Math.cos(k.yaw);
  let tp = 0, tr = 0;
  if (k.grounded) {
    const hh = (x, z) => clamp(ground(x, z).h, k.y - .5, k.y + .5);
    tp = Math.atan2(hh(k.x - sy * e, k.z - cy * e) - hh(k.x + sy * e, k.z + cy * e), 2 * e);
    tr = Math.atan2(hh(k.x + cy * e, k.z - sy * e) - hh(k.x - cy * e, k.z + sy * e), 2 * e);
    if (g.pipe) { tp = tr = 0; k.on = k.wv = g.pipe; k.wall = g.pipe.th; } else { k.on = null; k.wall = 0; }
  } else k.on = null, k.wall *= .9, tp = k.glide ? clamp(-k.pitchIn * .2 - k.vy * .006, -.45, .5) : clamp(-k.vy * .009, -.35, .4);
  k.pitch += (tp - k.pitch) * (k.grounded ? .35 : .08); k.roll += (tr - k.roll) * .3;
  k.squash *= .82;
  /* springy suspension, drawn on the quad's body */
  const roughNow = k.grounded ? (ALL[k.surf]?.rough || (k.surf === 'mat' ? .35 : 0)) * clamp(k.speed / 60, 0, 1) : 0;
  k.suspV += -k.susp * .07 - k.suspV * .11 + (Math.random() - .5) * roughNow * .016; k.susp = clamp(k.susp + k.suspV, -.1, .19);
}
/* Half pipe. On the wall, the heading is kept as if the curve were rolled out flat; the sideways part of each step is
   then shortened to follow the curve, and gravity slowly turns you back down it. */
function ridePipe(stick) {
  const w = k.on, s = Math.sin(w.th), o = (Math.sin(k.dir) * w.nx + Math.cos(k.dir) * w.nz) * Math.sign(k.speed || 1), turn = Math.cos(k.dir) * w.nx - Math.sin(k.dir) * w.nz, out = -stick * turn;
  const left = (Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz) * Math.sign(k.speed || 1) > 0 ? w.f.len - w.t : w.t;
  const reach = o > .12 ? (PIPE.lip - w.d) * 1.3 / o : 99;            // how far on before you top the wall, at this angle
  if (left < 26 && o > -.3 && w.d > .25 && reach > left - 3) { const d = -Math.sign(turn || 1) * Math.sign(k.speed || 1) * 2.3 * smooth((26 - left) / 12) * DEG; k.yaw += d; k.dir += d; }      // the wall is about to run out: roll back down to the road with your speed
  else if (o > -.35) { const d = -Math.sign(turn || 1) * Math.sign(k.speed || 1) * s * (out > .25 ? .1 : .6) * DEG; k.yaw += d; k.dir += d; }
  k.speed = Math.max(0, k.speed - s * o * (o > 0 ? .5 : .3) * Math.sign(k.speed || 1)) || k.speed;
}
function launchPipe(w, o, a, u) {
  const q = clamp((o * k.speed - 8) / 42, 0, 1), T = Math.round(lerp(46, 82, q) * (.4 + .6 * w.e) * lerp(.45, 1, clamp(w.d / PIPE.lip, 0, 1))), sa = Math.sign(a) || 1, go = Math.abs(a) * k.speed * .0095, end = u + sa * go * T, past = sa > 0 ? end > w.f.s + w.f.len - 7 : end < w.f.s + 7;      // past: the jump carries you off the end of the wall, so come down on the road instead
  if (k.drift) endDrift(true); k.armed = false; endWheelie(); clearRun(); k.trick = null;
  k.pipe = { ...w, d0: Math.min(w.d, PIPE.lip + .1), sa, t: 0, T, p0: Math.asin(clamp(o, 0, 1)), p1: past ? -.16 : -clamp(Math.asin(clamp(o, 0, 1)) * .8, .3, .7), v: go, d1: past ? -2.6 : PIPE.lip * .84 };
  k.grounded = false; k.hopping = false; k.air = 1; k.vy = P.gravity * T / 2; k.launch = { type: 'pipe', big: true }; k.feat = null; k.slide = 0; if (!quiet) { sfx('lip'); rumble(150, .3, .6); for (let i = 0; i < 6; i++) puff(k.x + Math.random() - .5, k.y, k.z + Math.random() - .5, 0xf2ece0, .8); }
}
function flyPipe(inp, fast) {
  const w = k.pipe, u = Math.min(1, ++w.t / w.T), e = smooth(u); k.air++; k.vy = Math.max(-120, k.vy - P.gravity); k.y += k.vy * .01; k.kx = k.kz = 0;
  k.x += w.tx * w.sa * w.v; k.z += w.tz * w.sa * w.v; const L = locate(k.x, k.z), d = w.f.side * L.l - w.f.base; { const q = L.p; w.tx = q.tx; w.tz = q.tz; w.nx = -q.tz * w.f.side; w.nz = q.tx * w.f.side; } const to = lerp(w.d0, w.d1, smooth((u - .15) / .85)) + .35 * Math.sin(Math.PI * u); k.x += w.nx * (to - d); k.z += w.nz * (to - d);
  const p = lerp(w.p0, w.p1, e), c = Math.cos(p) * w.sa, s = Math.sin(p); k.yaw = k.dir = Math.atan2(w.tx * c + w.nx * s, w.tz * c + w.nz * s); k.wv = w; k.wall = lerp(PIPE.th, Math.asin(clamp(w.d1 / PIPE.R, 0, 1)), smooth((u - .55) / .45)); k.pitch *= .8; k.roll *= .8; k.slip = 0; k.squash *= .82; k.lean *= .9;
  const g = ground(k.x, k.z); k.s = g.s; k.l = g.l; if (k.y > g.h || u < .3) return;
  k.pipe = null; k.vy *= .4; land(g, inp, fast, true); k.on = g.pipe; if (!g.pipe) k.wall = 0;
}
/* how the body sits on the wall: the flat heading wrapped back round the curve */
const wq = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), r: new THREE.Quaternion(), e: new THREE.Euler(), y: new THREE.Vector3(0, 1, 0) };
function wallTilt(yaw, th, w) {
  const a = Math.sin(yaw) * w.tx + Math.cos(yaw) * w.tz, o = Math.sin(yaw) * w.nx + Math.cos(yaw) * w.nz, c = Math.cos(th), s = Math.sin(th), t = V(a * w.tx + o * c * w.nx, o * s, a * w.tz + o * c * w.nz), up = V(-w.nx * s, c, -w.nz * s), x = up.clone().cross(t).normalize();
  wq.q.setFromRotationMatrix(wq.m.makeBasis(x, up, t.normalize())); wq.e.setFromQuaternion(wq.q, 'YXZ'); return wq.q.premultiply(wq.r.setFromAxisAngle(wq.y, -yaw));
}
let att = null;                                            // yaw, pitch and roll on a wall, as friends should see them
function land(g, inp, fast, lined) {
  closeGlider();
  if (g.pipe && !lined && g.pipe.th > .15 && k.vy < -14 && k.speed > 10) {        // dropped onto the wall: some of the fall turns into rolling down it. The nose swings round over a few frames
    const w = g.pipe, a = Math.sin(k.dir) * w.tx + Math.cos(k.dir) * w.tz, o = (Math.sin(k.dir) * w.nx + Math.cos(k.dir) * w.nz) * k.speed, down = o * Math.cos(w.th) + k.vy * Math.sin(w.th) * .7;
    k.swing = { n: 14, d: clamp(wrap(Math.atan2(w.tx * a * k.speed + w.nx * down, w.tz * a * k.speed + w.nz * down) - k.dir), -.75, .75) / 14 };
  }
  const impact = -k.vy, wasHop = k.hopping, long = k.air;
  k.y = g.h; k.vy = 0; k.grounded = true; k.hopping = false; k.air = 0; k.big = !!k.launch?.big; k.launch = null; if (g.surf === 'shallow' && k.surf !== 'shallow' && impact > 12) { splash(18, 1.2); sfx('splash'); } k.surf = g.surf; k.feat = g.feat; if (!quiet) landSound(impact);
  k.squash = clamp(impact / 60, 0, .55); k.suspV += clamp(impact / 60, 0, .9) * .075;
  if (k.trick?.id) { if (k.trick.t >= k.trick.dur * .82) { award(k.trick.id, k.trick.pts); k.tricks++; } else if (P.bail) { bail(); return; } }
  k.trick = null;
  if (k.tricks) payOff(k.big);
  clearRun();
  if (impact > 25) { rumble(130, .5, .3); for (let i = 0; i < 8; i++) puff(k.x + Math.random() - .5, k.y + .1, k.z + Math.random() - .5, 0xfff3da); }
  if (k.armed && inp.drift && !k.want && Math.abs(inp.stick) > .3) k.want = Math.sign(inp.stick);
  if (k.armed && inp.drift && k.want && fast && !k.drift) beginDrift(k.want);
  else if (!k.drift) k.armed = false;
}
