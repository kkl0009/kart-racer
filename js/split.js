'use strict';
/* ================================================================
   SPLIT SCREEN  up to four players at one computer.
   You are player 1. Each extra player is a Mate: a racer (racers.js)
   whose buttons come from a controller instead of a head. For each step
   the game lends them the steering wheel, the camera and the notes, so
   the same physics, tricks, kicks and nitrous work for everyone.
   Every player gets a view of the one world, and a small set of dials
   painted on a single sheet laid over all of them (drawViews).
   In a room, extra players live on the host's page and are sent to the
   others the same way CPU riders are (host.js).
   ================================================================ */
const SEAT_COL = [SPRAY.acid, SPRAY.cyan, SPRAY.orange, SPRAY.pink];
const MATE0 = [{ v: 'quad', body: 'f', main: '#1f6fff', accent: '#f4f1e8', p1: '#1f6fff', p2: '#262b2e' }, { v: 'trike', body: 'm', main: '#ff6a1f', accent: '#262b2e', p1: '#ff6a1f', p2: '#262b2e' }, { v: 'bike', body: 'f', main: '#ff4f9a', accent: '#f4f1e8', p1: '#ff4f9a', p2: '#262b2e' }];
const cleanMate = (m, i) => { const d = MATE0[i], hex = (q, z) => /^#[0-9a-f]{6}$/i.test(q) ? q : z; m ||= {}; return { v: Object.hasOwn(VEHICLES, m.v) ? m.v : d.v, body: m.body === 'm' || m.body === 'f' ? m.body : d.body, main: hex(m.main, d.main), accent: hex(m.accent, d.accent), p1: hex(m.p1, d.p1), p2: hex(m.p2, d.p2) }; };
let seats = 1; const mateSet = [0, 1, 2].map(i => cleanMate(load('skidloop.mates', [])[i], i));
const mateNames = [0, 1, 2].map(i => cleanName(load('skidloop.matenames', [])[i])), mateName = i => mateNames[i - 1] || 'P' + (i + 1);      // what the others at this screen call themselves
const mateOf = (m, i, name) => ({ who: name, key: ['m' + i, name, ...Object.values(m)].join('|'), name, seat: i, v: m.v, body: m.body, suit: [m.main, m.accent], paint: [m.p1, m.p2], skill: 1, nerve: .6, voice: m.body === 'f' ? 1.02 : .95, set: m });
/* who is sharing the host's screen: yours if you are in charge, otherwise the ones the host tells us about */
function mateCast() { return boss() ? mateSet.slice(0, seats - 1).map((m, i) => ({ ...mateOf(m, i + 1, mateNames[i] || (net.room ? net.name.slice(0, 10) + ' P' + (i + 2) : 'P' + (i + 2))), who: mateName(i + 1) })) : news && news.id === heatId() ? news.mates : []; }
const mates = () => racers.filter(r => r.mate), splitOn = () => !TRIAL.watch && seats > 1 && boss() && (mode === 'race' || mode === 'count' || mode === 'pause'), matesOut = () => mates().some(r => r.run && r.run.fin === null);
const nearestSeat = q => { let best = me, d = 1e9; for (const o of [me, ...mates().map(r => r.k)]) { const n = Math.hypot(o.x - q.x, o.z - q.z); if (n < d) { d = n; best = o; } } return best; };
/* ---- controllers. With one each, player 1 has the first. With one too few, player 1 has the keyboard ---- */
let who = null; const NODRAG = { x: 0, y: 0, on: false }, padWasBy = {};
const allPads = () => { try { return [...navigator.getGamepads()].filter(p => p && p.connected && p.buttons.length > 9).map(readable).sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard') || a.index - b.index); } catch { return []; } };
const seatPads = () => { const l = allPads(); return l.length >= seats ? l : [null, ...l]; };
const padDown = p => p ? p.buttons.map((x, i) => i === 6 || i === 7 ? x.value > .3 : x.pressed) : [];
class Mate extends Racer {
  constructor(c) { super(c); this.mate = true; this.cam = { ...camS }; this.CA = { ...camS }; this.idle = 0; this.points = 0; this.waits = [0, 150]; this.held = {}; this.hits = {}; this.act0 = {}; this.say0 = { t: '', c: '', n: 0 }; this.far = 0; this.flick = null; this.revs = 0; this.shot = { p: V(0, 0, 0), q: new THREE.Quaternion(), fov: 60 }; }
  drive(f) {
    const was = [k, vid, VH, P, quiet, bigMini, camS, camIdle, who, score, idleT, idleWait]; if (k === me) meVid = vid;
    k = this.k; vid = this.v; VH = VEHICLES[vid]; P = this.P; quiet = RACE.phase === 'photo'; bigMini = this.big; camS = this.cam; camIdle = this.idle; who = this; score = this.points; [idleT, idleWait] = this.waits;
    try { return f(); } finally { this.big = bigMini; this.idle = camIdle; this.points = score; this.waits = [idleT, idleWait]; [k, vid, VH, P, quiet, bigMini, camS, camIdle, who, score, idleT, idleWait] = was; }
  }
  say(t, c) { this.say0 = { t, c, n: 60 }; }
  place(s, l) { this.drive(() => { resetKart(s, l); k.nos = 0; snapCam(); }); Object.assign(this, { prog: ahead(s), was: s, lane: l, pick: l, wander: 2, nextLook: 0, holding: 0, ask: null, react: 9, stuck: 0, plan: null, planAt: -1, err: {}, lap: 0, dare: 1e9, glideFor: 0, slack: 0, revs: 0, prev: null, cur: null, points: 0 }); this.CA = { ...this.cam }; this.state(); this.state(); this.view = { ...this.cur }; }
  line(i) { this.place(...gridSpot(i)); }
  arrive() { this.place((me.s - 3 + N) % N, clamp(me.l + (this.c.seat % 2 ? 3.2 : -3.2) * Math.ceil(this.c.seat / 2), -9, 9)); if (RACE.on) { this.run = fresh(); this.k.stat = newStats(); } this.k.stat ||= newStats(); }
  /* what this player's controller says, gathered once a frame. Taps are kept until a step uses them */
  poll() {
    const p = this.pad = seatPads()[this.c.seat] || null, b = padDown(p), was = padWasBy[p?.index] || b, edge = i => b[i] && !was[i], inp = { stick: p ? dead(p.axes[0] || 0) : 0, pad: !!p }; const y = p ? dead(p.axes[1] || 0) : 0, q = this.k;
    inp.pitch = clamp(y + (b[13] ? 1 : 0) - (b[12] ? 1 : 0), -1, 1); inp.aimY = y; for (const a in ACTIONS) { inp[a] = map[a].some(i => b[i]); if (inp[a] && !this.act0[a]) this.hits[a + 'Hit'] = true; } this.act0 = inp;
    inp.aim = b[12] ? 'up' : b[13] ? 'down' : b[14] ? 'left' : b[15] ? 'right' : null; for (const [i, d] of [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) if (edge(i)) this.flick = d;
    const rx = p?.axes[2] || 0, ry = p?.axes[3] || 0, R = Math.hypot(rx, ry), inAir = !q.grounded && !q.glide && (q.launch || !q.hopping); if (R < .2) this.looking = false; if (!(inAir && !this.looking) && R > .2) { this.looking = true; inp.camX = dead(rx); inp.camY = dead(ry); } else if (inAir && R > .7 && !this.rs) this.flick = Math.abs(rx) > Math.abs(ry) ? (rx > 0 ? 'right' : 'left') : (ry > 0 ? 'down' : 'up'); this.rs = R > .7;
    if (edge(11)) this.hits.camReset = true; if (edge(8)) toggleStats(); if (p) padWasBy[p.index] = b; this.held = inp; if (edge(9) && !(RACE.online && mode === 'count')) return true;
  }
  take() { const i = { ...IDLE, ...this.held, ...this.hits, trick: this.flick }; this.hits = {}; this.flick = null; return i; }
  step(waiting) {
    if (BT.on && mode === 'race') { if (this.k.gone) { const q = this.take(); if (q.trick === 'left' || q.trick === 'right' || q.driftHit) specTurn(this, q.trick === 'left' ? -1 : 1); return; } }
    let inp = this.take(); if (BT.on && mode === 'race') this.drive(() => { if (batHold(k)) inp = holdOn(inp); else letGo(); if (inp.trickBHit && !canTrick()) quickTurn(inp.stick); }); if (mode === 'pause') inp = { ...IDLE }; this.drive(() => {
      P.topSpeed = this.top; if (this.say0.n) this.say0.n--; const done = this.run && this.run.fin !== null && RACE.on;
      if (waiting) { this.revs = inp.accel ? this.revs + 1 : 0; stepActs({ ...inp, trick: null }); stepKart(IDLE); k.speed = 0; k.revving = this.revs; }
      else {
        if (!k.held1) k.revving = 0; if (k.goT) k.goT--; if (done) { const q = this.think(); for (const n of ['camX', 'camY', 'camReset', 'look']) q[n] = inp[n]; inp = q; } else if (inp.recoverHit) { const n = k.nos; resetKart(k.s, 0); k.nos = n; snapCam(); }
        stepActs(inp); if (inp.kickHit) actB(inp); stepKick(); stepKart(inp); stepCheer(); if (!quiet) stepNitro(); statStep();
      }
      if (!Number.isFinite(k.x + k.y + k.z + k.speed + k.dir + k.turn)) { resetKart(this.was, 0); this.holding = 0; snapCam(); }
      this.prog += ahead(k.s - this.was); this.was = k.s; this.state(); if (!quiet) { this.fx(); stepCam(inp); }
    });
  }
  go() { if (BT.on && isIt(slotOf(this.k))) return; this.drive(() => { k.revving = 0; k.goT = 45; const r = startResult(this.revs); if (r === 'burn') { k.spin = 55; k.burn = 70; note('Too early', '#ffb59a'); } else if (r) { boost('pad', r); note(r === 70 ? 'Perfect start' : 'Start boost', '#ffd23f'); } }); }
  crossed() { this.drive(() => { if (this.run.fin !== null) { note('Finish', '#d6ff2b'); sfx('finish'); rumble(300, .5, .5); k.safe2 = 1e9; this.lane = this.pick = clamp(k.l, -8, 8); this.holding = 0; } else { note(this.run.n === RACE.laps - 1 ? 'Final lap' : 'Lap ' + (this.run.n + 1), '#ffd23f'); sfx('tier', this.run.n === RACE.laps - 1 ? 3 : 1); } }); }
  show(v, c, now, dt) { this.view = v; super.show(v, c, now, dt); }
  /* point their camera, from the same rules as yours */
  aim(al, dt) { if (specOn(this.k)) { specCam(this, dt); this.shot.p.copy(cam.position); this.shot.q.copy(cam.quaternion); this.shot.fov = cam.fov; return; } if (!this.view) return; this.drive(() => { const was = far; far = this.far; let v = this.view; if (k.down) { const w = downAt(k.down, al); v = { ...v, x: w.x, y: w.y - .4, z: w.z }; } aimCam({ ...v, wall: k.wall }, k.wall > .01 && k.wv, this.CA, al, dt); this.far = far; far = was; this.shot.p.copy(cam.position); this.shot.q.copy(cam.quaternion); this.shot.fov = cam.fov; }); }
}
/* ---- the views ---- */
const SPLIT = { shot: { p: V(0, 0, 0), q: new THREE.Quaternion(), fov: 60 }, tag: null };
function splitRects(n) { return n === 2 ? [[0, 0, 1, .5], [0, .5, 1, .5]] : [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]].slice(0, n); }      // x, y from the top, width, height
function views() { if (!splitOn()) return null; const l = mates(); if (!l.length) return null; const R = splitRects(l.length + 1); return [{ r: null, shot: SPLIT.shot, at: R[0] }, ...l.map((r, i) => ({ r, shot: r.shot, at: R[i + 1] }))]; }
const viewDist = (x, y, z) => { let d = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z); if (splitOn()) { d = Math.hypot(x - SPLIT.shot.p.x, y - SPLIT.shot.p.y, z - SPLIT.shot.p.z); for (const r of mates()) d = Math.min(d, Math.hypot(x - r.shot.p.x, y - r.shot.p.y, z - r.shot.p.z)); } return d; };
function viewSetup(vw, w, h, t) {                          // everything that belongs to one pair of eyes: camera, sun, headlight, rain and name tags
  cam.position.copy(vw.shot.p); cam.quaternion.copy(vw.shot.q); cam.aspect = w / h; cam.fov = vw.shot.fov * (cam.aspect > 2.4 ? .8 : 1); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const sp = specOn(vw.r ? vw.r.k : me) ? SPEC.get(vw.r || 'me') : null, q = sp || (vw.r ? vw.r.view : rig.position), yaw = sp ? sp.yaw || 0 : vw.r ? vw.r.view.yaw : rig.rotation.y, sx = Math.sin(yaw), cz = Math.cos(yaw); sun.target.position.set(q.x, q.y, q.z); sun.position.set(q.x, q.y, q.z).add(sunDir); beam.position.set(q.x + sx * 3, q.y + 7, q.z + cz * 3); beam.target.position.set(q.x + sx * 13, q.y, q.z + cz * 13); sun.target.updateMatrixWorld(); beam.target.updateMatrixWorld();
  trialEyes(vw, t); drops(t); for (const r of mates()) if (r.g.tag) r.g.tag.visible = r !== vw.r && !r.k.down; if (SPLIT.tag) SPLIT.tag.visible = !!vw.r && !me.down;
}
function p1Tag() { const on = splitOn(); if (on && !SPLIT.tag) { const g = new Ghost('p1', true); g.color = SEAT_COL[0]; g.label('P1'); SPLIT.tag = g.tag; rig.add(g.tag); scene.remove(g.root); } if (SPLIT.tag) { SPLIT.tag.visible = false; if (kart) SPLIT.tag.position.y = kart.wing + .7; } }
/* ---- the dials for each view ---- */
let sheetC = null;
function drawViews(vs) {
  const e = $('views'), on = !!vs; document.body.classList.toggle('split', on); if (e.hidden === on) e.hidden = !on; if (!on) return;
  const d = Math.min(1.5, devicePixelRatio), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d); if (e.width !== W || e.height !== H) { e.width = W; e.height = H; } const c = sheetC ||= e.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = 'round'; c.lineCap = 'round';
  const board = RACE.on ? entrants().sort(byPlace) : null;
  vs.forEach((vw, i) => { const [x, y, w, h] = vw.at, r = vw.r, f = () => viewDials(c, x * W, y * H, w * W, h * H, i, r, board, vs.length < 3 ? 0 : x ? 1 : -1); r ? r.drive(f) : f(); });
  c.strokeStyle = INK; c.lineWidth = 6 * d; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); if (vs.length > 2) { c.moveTo(W / 2, 0); c.lineTo(W / 2, H); } c.stroke();
  if (vs.length === 3) quarterBoard(c, W / 2, H / 2, W / 2, H / 2, board); else if (vs.length === 2) drawMap(c, W - H * .4, H * .01, H * .38, H * .25); else drawMap(c, W / 2 - H * .17, H / 2 - H * .14, H * .34, H * .28);
}
const inked = (c, t, x, y, size, col, font, align = 'left', max) => { c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.strokeStyle = INK; c.lineWidth = size * .24; c.strokeText(t, x, y, max); c.fillStyle = col; c.fillText(t, x, y, max); };
function viewDials(c, x, y, w, h, i, r, board, side) {   // side: -1 left column, 1 right column. Everything hugs the outer edge, clear of the map in the middle
  const u = Math.min(h, w * .62) / 100, run = r ? r.run : mine, fin = RACE.on ? run?.fin : null, me1 = board?.find(e => r ? e.r === r : e.me), pl = me1 ? board.indexOf(me1) + 1 : 0, prog = r ? r.prog : myProg; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const out = k.down && !k.out ? clamp((k.down.t - KICK.off + 14) / 12, 0, 1) : k.out ? clamp((k.outT - P.outT + 14) / 12, 0, 1) : clamp((k.guard - 38) / 12, 0, 1) * (k.oiled || k.spin ? 0 : 1); if (out > 0) { c.globalAlpha = out; c.fillStyle = INK; c.fillRect(x, y, w, h); c.globalAlpha = 1; }
  const right = side > 0, ex = right ? x + w - 4 * u : x + 4 * u, al = right ? 'right' : 'left', dir = right ? -1 : 1; inked(c, 'P' + (i + 1), ex, y + 7 * u, 8 * u, SEAT_COL[i], MARK, al);
  const slot = BT.on ? slotOf(k) : -1; if (slot >= 0 && k.gone) { inked(c, 'Watching ' + batName(specOf(r || 'me').i), x + w / 2, y + h - 10 * u, 8 * u, SPRAY.yellow, MARK, 'center', w * .9); c.restore(); return; }
  if (slot >= 0) { inked(c, batClock(), ex + dir * 14 * u, y + 7 * u, 8.5 * u, SPRAY.acid, FAT, al); paintBattle(c, ex, y + 14 * u, .8 * u, al, slot); } else if (RACE.on && RACE.free) { inked(c, fmt(Math.max(0, RACE.limit - (mode === 'count' ? 0 : RACE.t))), ex + dir * 14 * u, y + 7 * u, 8.5 * u, SPRAY.acid, FAT, al); inked(c, (k.stat?.score || 0).toLocaleString('en-US') + ' pts', ex, y + 17 * u, 8 * u, '#ffc21a', MARK, al); } else if (RACE.on) { inked(c, fmt(fin ?? RACE.t), ex + dir * 14 * u, y + 7 * u, 8.5 * u, SPRAY.acid, FAT, al); inked(c, `Lap ${Math.min((run?.n || 0) + 1, RACE.laps)}/${RACE.laps}`, ex, y + 17 * u, 7 * u, '#ffc21a', MARK, al); }
  const T = r ? r.trial : TRIAL.me; if (TRIAL.on && T) { inked(c, fmt(mode === 'count' ? 0 : RACE.t - T.from), ex + dir * 14 * u, y + 7 * u, 8.5 * u, SPRAY.acid, FAT, al); inked(c, 'Lap ' + (T.n + 1), ex, y + 17 * u, 7 * u, '#ffc21a', MARK, al); const top = r ? r.rec?.t : TRIAL.rec?.t; if (top) inked(c, 'best ' + fmt(top), ex, y + 25 * u, 5.5 * u, SPRAY.cyan, MARK, al); if (T.say) { const yy = y + (top ? 34 : 26) * u; inked(c, T.say.name.split(' vs ')[0], ex, yy, 5 * u, BONE, MARK, al); inked(c, T.say.by === null ? fmt(T.say.t) : signed(T.say.by), ex, yy + 8 * u, 8 * u, deltaCol(T.say.by), FAT, al); } }
  if (score && !TRIAL.on && !(RACE.on && (RACE.free || RACE.bat))) inked(c, 'tricks ' + score.toLocaleString('en-US'), ex, y + (RACE.on ? 26 : 17) * u, 5.5 * u, SPRAY.orange, MARK, al);
  if (pl && board.length > 1 && (!RACE.bat || RACE.bat === 'bomb') && (RACE.bat || fin !== null && fin !== undefined || RACE.free || prog < RACE.laps * N - 70)) { const ph = 25 * u, pw = ph * PW / PH; c.drawImage(placeSheet(pl), side < 0 ? x + 48 * u : right ? x + w - 48 * u - pw : x + 2 * u, y + h - ph - 2 * u, pw, ph); }
  /* speed, nitrous and the drift charge */
  const v = Math.round(Math.abs(k.speed) * MPH), q = chargeNow(), X = side < 0 ? x + 45 * u : x + w - 5 * u, Y = y + h - 9 * u, bw = 40 * u, bar = (yy, f, col, th) => { c.strokeStyle = INK; c.lineWidth = th + 3 * u; c.beginPath(); c.moveTo(X - bw, yy); c.lineTo(X, yy); c.stroke(); c.strokeStyle = '#ffffff30'; c.lineWidth = th; c.stroke(); if (f > .01) { c.strokeStyle = col; c.beginPath(); c.moveTo(X - bw, yy); c.lineTo(X - bw + bw * Math.min(1, f), yy); c.stroke(); } };
  inked(c, 'mph', X, Y - 12 * u, 5.5 * u, BONE, MARK, 'right'); inked(c, v, X - 13 * u, Y - 14 * u, 15 * u, q.boost > 0 ? SPRAY.pink : k.boost.nitro > 0 ? '#58c8ff' : SPRAY.acid, FAT, 'right'); bar(Y, k.nos / 100, slot >= 0 && isIt(slot) ? (frame % 10 < 5 ? '#ff3b1a' : '#ff8a1a') : k.boost.nitro > 0 ? '#7ff0ff' : '#2f8bff', 3.6 * u); if (q.fill > .01 || q.boost > 0) bar(Y + 6 * u, q.boost > 0 ? q.boost : q.fill, q.boost > 0 ? SPRAY.pink : q.col, 2.2 * u);
  if (slot >= 0) { const n = holdLeft(k); if (n > 0) { if (n <= 180) inked(c, Math.ceil(n / 60), x + w / 2, y + h * .36, 30 * u, SPRAY.acid, FAT, 'center'); inked(c, BT.kind === 'infect' ? 'You are infected' : 'You are It', x + w / 2, y + h - 34 * u, 8 * u, '#ff5a3a', MARK, 'center', w * .9); inked(c, 'Aim with the stick, gas just after 2 for a boost', x + w / 2, y + h - 25 * u, 5.6 * u, BONE, MARK, 'center', w * .9); } }
  /* notes */
  const s = r ? r.say0 : { t: noteSay[0], c: noteSay[1], n: noteT }, kq = !holdsBomb() && !fin && (RACE.phase === 'run' || RACE.phase === 'roam') && mode === 'race' && canKick() ? kickable() : null; if (s.n > 0 && s.t) { c.globalAlpha = Math.min(1, s.n / 12); inked(c, s.t, x + w / 2, y + 24 * u, 11 * u, s.c || BONE, MARK, 'center', w * .9); c.globalAlpha = 1; } else if (kq) inked(c, (r || padObj ? btnNames('kick', r ? r.pad : padObj) : KN.kick) + '  Kick ' + nameOf(kq.q), x + w / 2, y + h - 27 * u, 6.5 * u, SPRAY.acid, MARK, 'center', w * .6); if (mode === 'race' && (k.chain || k.wonT)) paintCombo(c, x + w / 2 + (side < 0 ? 17 : side > 0 ? -24 : 0) * u, y + h - 1 * u, u * .82);
  if (r && !seatPads()[r.c.seat]) inked(c, 'Turn on a controller', x + w / 2, y + h * .5, 8 * u, SPRAY.yellow, MARK, 'center', w * .9); else if (fin !== null && fin !== undefined && RACE.wait2) inked(c, RACE.wait2, x + w / 2, y + h * .42, 7 * u, '#ffc21a', MARK, 'center', w * .9);
  c.restore();
}
function quarterBoard(c, x, y, w, h, board) {               // three players leave a corner over: the map, and who is where
  c.fillStyle = '#1b1920'; c.fillRect(x, y, w, h); const u = Math.min(h, w * .62) / 100, l = board ? board.slice(0, 12) : null; drawMap(c, x + 4 * u, y + 5 * u, l ? w * .52 : w - 8 * u, h - 10 * u, true);
  if (l) l.forEach((e, i) => { const yy = y + (9 + i * 7.4) * u, X = x + w * .58; inked(c, i + 1, X + 5 * u, yy, 5.4 * u, BONE, FAT, 'right'); c.fillStyle = e.color; c.beginPath(); c.arc(X + 10 * u, yy, 2 * u, 0, 7); c.fill(); inked(c, e.name, X + 14 * u, yy, 5.6 * u, e.me || e.r?.mate ? SEAT_COL[e.r?.mate ? e.r.c.seat : 0] : BONE, MARK, 'left', w * .28); });
}
/* ---- the menu ---- */
const splitLock = () => coarse ? 'Split screen is for computers.' : !boss() ? 'In somebody else\'s room only the host can share their screen. Host the room yourself to use split screen.' : mode !== 'title' ? 'Go back to the menus to change who is playing.' : '';
function setSeats(n) { if (splitLock() || n === seats) return; seats = clamp(n, 1, 4); for (const p of allPads()) padWasBy[p.index] = padDown(p); drawSeats(); drawField(); drawRaceMenu(); seatThem(); }
function seatThem() { if (mode === 'title' || RACE.on) return; const old = new Map(mates().filter(r => r.cur).map(r => [r.c.seat, { r, s: r.k.s, l: r.k.l, yaw: r.k.yaw, speed: r.k.speed, stat: r.k.stat, points: r.points, cam: { ...r.cam } }])); fieldRacers();
  for (const r of mates()) if (!r.cur) { const o = old.get(r.c.seat); if (!o) { r.arrive(); continue; } r.place(o.s, clamp(o.l, -HALF, HALF)); r.k.yaw = r.k.dir = o.yaw; r.k.speed = o.speed; r.k.stat = o.stat; r.points = o.points; r.cam = o.cam; r.CA = { ...o.cam }; r.state(); r.state(); } }      // new players appear beside you at once, even with the menu open
function setMate(i, change) { if (!mayDress()) return; mateSet[i] = cleanMate({ ...mateSet[i], ...change }, i); save('skidloop.mates', mateSet); drawSeats(); seatThem(); }
let seatKey = '';
function drawSeats() {
  const no = splitLock(), pads = seatPads(), key = JSON.stringify([seats, mateSet, no, pads.map(p => !!p)]); if (key === seatKey) return; seatKey = key;
  document.querySelectorAll('[data-split]').forEach(e => { e.hidden = coarse; }); document.querySelectorAll('[data-seats]').forEach(e => { e.innerHTML = [1, 2, 3, 4].map(n => `<button data-n="${n}" aria-pressed="${n === seats}" ${no ? 'disabled' : ''}>${n}</button>`).join(''); });
  const with1 = p => p ? (isSwitch(p) ? 'Switch controller ' : 'controller ') + (allPads().findIndex(q => q.index === p.index) + 1) : null; document.querySelectorAll('[data-seatnote]').forEach(e => { e.textContent = no || (seats === 1 ? 'Extra players each need a controller. With one too few, player 1 uses the keyboard.' : `Player 1: ${with1(pads[0]) || 'keyboard'}. ` + Array.from({ length: seats - 1 }, (_, i) => `Player ${i + 2}: ${with1(pads[i + 1]) || 'turn on a controller'}.`).join(' ')); });
  const row = (key, name, now) => `<div class="swatch" role="group" aria-label="${name} colour"><span>${name}</span>` + SUITS.map(([n, c]) => `<button data-k="${key}" data-c="${c}" aria-label="${n}" title="${n}" aria-pressed="${now === c}" style="background:${c}"></button>`).join('') + '</div>';
  document.querySelectorAll('[data-mates]').forEach(e => { e.innerHTML = !boss() || coarse ? '' : mateSet.slice(0, seats - 1).map((m, i) => `<details class="mate" data-i="${i}" ${openMate === i ? 'open' : ''}><summary style="border-color:${SEAT_COL[i + 1]}">Player ${i + 2}: ${VEHICLES[m.v].name}</summary><div class="roads">` + Object.entries(VEHICLES).map(([id, v]) => `<button data-k="v" data-c="${id}" aria-pressed="${id === m.v}">${v.name}</button>`).join('') + '</div><div class="roads">' + [['m', 'Masculine'], ['f', 'Feminine']].map(([id, n]) => `<button data-k="body" data-c="${id}" aria-pressed="${id === m.body}">${n}</button>`).join('') + '</div>' + row('main', 'Suit', m.main) + row('accent', 'Suit trim', m.accent) + row('p1', 'Vehicle paint', m.p1) + row('p2', 'Vehicle trim', m.p2) + '</details>').join(''); });
}
let openMate = -1;
document.querySelectorAll('[data-seats]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setSeats(+b.dataset.n); });
document.querySelectorAll('[data-mates]').forEach(e => { e.onclick = q => { const b = q.target.closest('button'), d = q.target.closest('.mate'); if (b && d) { openMate = +d.dataset.i; setMate(+d.dataset.i, { [b.dataset.k]: b.dataset.c }); } else if (q.target.closest('summary')) openMate = d.open ? -1 : +d.dataset.i; }; });
for (const n of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(n, () => drawSeats()); drawSeats();
