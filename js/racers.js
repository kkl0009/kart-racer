'use strict';
/* ================================================================
   RACERS  computer drivers, one on each kind of vehicle.
   They use the very same physics as you: every step the game lends them
   the steering for a moment (drive), and what they "press" comes from
   think(). They look down the road, pick a lane, steer at a point ahead,
   drift the long corners and do tricks when there is air for one.
   Nobody is perfect: each misjudges a few hazards every lap.
   In a room they are driven on the host's page, and everyone else sees a
   stand-in (host.js).
   ================================================================ */
const CREW = [      // skill = share of top speed, nerve = how much they fancy ramps, walls and big tricks, voice = how high they grunt
  { name: 'Moxie', voice: 1.07, v: 'pit', skill: .98, nerve: .9, body: 'f', suit: ['#ff4f9a', '#262b2e'], paint: ['#8ac926', '#262b2e'] },
  { name: 'Brick', voice: 0.9, v: 'quad', skill: .982, nerve: .55, body: 'm', suit: ['#262b2e', '#f7b801'], paint: ['#d62839', '#262b2e'] },
  { name: 'Juno', voice: 0.98, v: 'bike', skill: .98, nerve: .75, body: 'f', suit: ['#1f6fff', '#f4f1e8'], paint: ['#1f6fff', '#f7b801'] },
  { name: 'Dizzy', voice: 1.06, v: 'trike', skill: .98, nerve: 1, body: 'm', suit: ['#8ac926', '#6a3df0'], paint: ['#6a3df0', '#8ac926'] },
  { name: 'Tank', voice: 0.85, v: 'buggy', skill: .985, nerve: .5, body: 'm', suit: ['#f4f1e8', '#d62839'], paint: ['#ff6a1f', '#262b2e'] },
  { name: 'Pixel', voice: 1.03, v: 'kart', skill: .985, nerve: .65, body: 'f', suit: ['#14a3a8', '#f4f1e8'], paint: ['#14a3a8', '#ff4f9a'] },
  { name: 'Fuse', voice: .96, v: 'bike', skill: .977, nerve: .85, body: 'm', suit: ['#ff6a1f', '#262b2e'], paint: ['#262b2e', '#ff6a1f'] },
  { name: 'Duchess', voice: 1.02, v: 'quad', skill: .98, nerve: .6, body: 'f', suit: ['#6a3df0', '#f7b801'], paint: ['#6a3df0', '#f4f1e8'] },
  { name: 'Skids', voice: .93, v: 'pit', skill: .977, nerve: 1, body: 'm', suit: ['#1c8a5a', '#f4f1e8'], paint: ['#f7b801', '#262b2e'] },
  { name: 'Rook', voice: .88, v: 'kart', skill: .985, nerve: .45, body: 'm', suit: ['#262b2e', '#1f6fff'], paint: ['#262b2e', '#d62839'] },
  { name: 'Nova', voice: 1.1, v: 'buggy', skill: .983, nerve: .7, body: 'f', suit: ['#f7b801', '#ff4f9a'], paint: ['#ff4f9a', '#f4f1e8'] },
];
const GRID = 12;                                           // the most riders in a race, people and CPUs together
let racers = [], cpus = load('skidloop.cpus', load('skidloop.field', coarse ? 4 : 8) - 1), myProg = 0, myWas = 0; if (!Number.isInteger(cpus) || cpus < 0 || cpus > CREW.length) cpus = 3;
const cpuRoom = () => net.room && !net.api?.direct ? 0 : clamp(GRID - roomCount() - (typeof mateCast === 'function' ? mateCast().length : 0), 0, CREW.length);      // how many CPU riders there is space for
const rnd = (a, b) => a + Math.random() * (b - a), ahead = d => ((d % N) + N * 1.5) % N - N / 2;      // ahead: a distance round the loop, as + in front or - behind
const heading = s => { const q = at(s); return Math.atan2(q.tx, q.tz); }, bendOver = (s, a, b) => wrap(heading(s + b) - heading(s + a));      // + bends left
const loopPipes = HALFPIPES;

/* Twelve riders is a lot of small parts. A racer's colours never change, so everything rigid and plain on one joint becomes a single mesh. */
const bakeMats = {};
function bake(m) {
  const keep = new Set([...m.flames, ...(m.springs || []), ...m.driver.parts.arms.flatMap(q => [q.a, q.b, q.top]), ...m.driver.parts.legs.flatMap(q => [q.a, q.b])]), sets = new Map(), n3 = new THREE.Matrix3(), v = V(0, 0, 0);
  m.root.updateMatrixWorld(true); m.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || keep.has(o) || o.children.length || !o.visible) return; const q = o.material; if (Array.isArray(q) || !q.isMeshStandardMaterial || q.map || q.transparent || q.emissiveMap || q.userData.visor || q.userData.fire || o.parent === m.root) return; const kind = q.metalness > .5 ? 'steel' : q.roughness < .5 ? 'gloss' : 'dull', key = o.parent.uuid + kind; if (!sets.has(key)) sets.set(key, { kind, parent: o.parent, list: [] }); sets.get(key).list.push(o); });
  for (const { kind, parent, list } of sets.values()) { if (list.length < 2) continue; const pos = [], nor = [], col = [];
    for (const o of list) { o.updateMatrix(); n3.getNormalMatrix(o.matrix); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, c = o.material.color; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } if (g !== o.geometry) g.dispose(); o.removeFromParent(); o.geometry.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); parent.add(new THREE.Mesh(g, bakeMats[kind] ??= kind === 'dull' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }) : gloss(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'steel' ? .38 : .36, metalness: kind === 'steel' ? .8 : .12, envMapIntensity: kind === 'steel' ? .75 : .35, side: THREE.DoubleSide })))); }
}
/* everything needed to draw whoever is k, this instant */
function poseState() { let a = null; if (k.wall > .01 && k.wv) { wallTilt(k.yaw, k.wall, k.wv); a = { yaw: wq.e.y, pitch: wq.e.x, roll: wq.e.z }; } const q = myState(performance.now(), a), o = { k: q.k, d: q.d, tr: q.r, down: k.down && { ...k.down } }; NUMS.forEach((n, i) => o[n] = q.n[i]); return o; }
class Racer {
  constructor(c) {
    this.c = c; this.v = c.v; this.k = { npc: true }; this.P = {}; const set = VEHICLES[c.v].set; for (const g of Object.values(TUNING)) for (const r of g) this.P[r[0]] = set[r[0]] ?? r[2]; this.top = this.P.topSpeed;
    const solid = !(TRIAL.on && this.constructor === Stand); this.g = new Ghost(c.name, solid); this.g.color = c.suit[0]; this.g.paint = { main: c.paint[0], accent: c.paint[1] }; this.g.build(c.v, cleanLook({ body: c.body, main: c.suit[0], accent: c.suit[1] })); this.g.label(c.name); if (solid) bake(this.g.m);
    this.shade = blob.clone(); this.shade.material = blob.material.clone(); scene.add(this.shade); this.big = 1;
  }
  dispose() { this.twin?.drop(); this.twin = null; seatRider(this.g.m); this.g.drop(); scene.remove(this.shade); this.shade.material.dispose(); }
  line(i, n) {                                              // onto the grid
    const [s, l] = gridSpot(i); this.drive(() => { resetKart(s, l); k.nos = rnd(0, 40); });
    Object.assign(this, { prog: ahead(s), was: s, lane: l, wander: rnd(0, 9), nextLook: i * 2, holding: 0, ask: null, react: 8, stuck: 0, plan: null, planAt: -1, err: {}, lap: 0, rev: [20, 30, 45, 55, 70, 0][Math.random() * 6 | 0], prev: null, cur: null, dare: 200, glideFor: 0, slack: 0 }); this.state(); this.state();
  }
  drive(f) {                                                // do something as this racer
    const was = [k, vid, VH, P, quiet, bigMini]; if (k === me) meVid = vid; k = this.k; vid = this.v; VH = VEHICLES[vid]; P = this.P; quiet = true; bigMini = this.big;
    try { return f(); } finally { this.big = bigMini; [k, vid, VH, P, quiet, bigMini] = was; }
  }
  /* ---- looking ahead ---- */
  slip(key) { return this.err[key] ??= Math.random() < .07 ? rnd(2, 4.2) * (Math.random() < .5 ? 1 : -1) : rnd(-.5, .5); }      // how far off they judge a hazard to be, this lap
  cost(c, bend) {
    let cost = 0, over = -1; const s0 = k.s, reach = 12 + Math.abs(k.speed) * .22 + ((ALL[k.surf]?.grip ?? 1) < .1 ? 14 : 0);
    for (let d = 4; d < 74; d += 3) {
      const s = (s0 + d) % N, l = lerp(k.l, c, smooth(d / reach)), near = 1 - d / 110;
      for (const f of FEATURES) { const t = s - f.s; if (t < 0 || t >= f.len) continue; const o = Math.abs(l - f.l); if (f.type === 'pad') { if (o < f.w - .5) cost -= 2.5; } else if (f.type === 'ramp') { if (o < f.w - 1) { cost -= 3.2 * this.c.nerve; over = d + f.len + (f.big ? 48 : f.h * 9); } else if (o < f.w + 1.4) cost += 22 * near; } }
      if (d < over) continue;
      for (const [i, p] of pits.entries()) if (s > p.s - 2 && s < p.s + p.len + 1 && Math.abs(l - p.l - this.slip('p' + i)) < p.w + 1.5) cost += 34 * near;
      for (const [i, z] of zones.entries()) { if (z.s === undefined) continue; const a = (s - z.s) / (z.rs + 3), b = (l - z.l - this.slip('z' + i)) / (z.rl + (z.type === 'shallow' ? 0 : 1.9)); if (a * a + b * b < 1) cost += (z.type === 'lava' ? 40 : z.type === 'oil' ? 34 : 1) * near; }
    }
    for (const q of everyone()) { if (q === k || q.out || q.gone) continue; const d = ahead(q.s - k.s); if (d > 0 && d < 20 && Math.abs(q.l - c) < 2.3) cost += 7 * (1 - d / 22) + (q.speed < k.speed - 4 ? 5 : 0); else if (Math.abs(d) < 2.4 && Math.abs(q.l - c) < 2) cost += 5; }
    const ideal = clamp(-bend * 8, -7, 7) + Math.sin(this.wander + k.s * .011) * 4.2; return cost + Math.abs(c - ideal) * .55 + Math.abs(c - this.lane) * .3 + Math.max(0, Math.abs(c) - 9) * 3;
  }
  /* ---- what to press this step ---- */
  think() {
    const inp = { ...IDLE, accel: true, aimY: 0 }, s = k.s, sp = Math.abs(k.speed), v = sp * .01, bend = bendOver(s, 6, 52), t = at(s);
    if (--this.nextLook <= 0) { this.nextLook = 9 + Math.random() * 5 | 0; let best = 1e9; for (let c = -10; c <= 10; c += 2) { const q = this.cost(c, bend); if (q < best) { best = q; this.pick = c; } } this.urgent = this.cost(clamp(k.l, -10, 10), bend) - best > 13; }      // urgent: something nasty is straight ahead
    this.lane += clamp((this.pick ?? this.lane) - this.lane, this.urgent ? -.55 : -.22, this.urgent ? .55 : .22);
    let aimL = this.lane, L = this.urgent ? 7 + v * 13 : 9 + v * 21;
    /* a run up a wall, now and then */
    const f = loopPipes.find(q => s > q.s - 14 && s < q.s + q.len); if (!f) this.plan = null; else if (k.grounded && s > f.s - 8 && s < f.s + f.len - 32 && this.planAt !== f.s + this.lap * 1e4) { this.planAt = f.s + this.lap * 1e4; if (!k.drift && !this.holding && Math.random() < .42 * this.c.nerve) this.plan = loopPipes.filter(q => q.s === f.s)[k.l > 0 ? 1 : 0]; }
    if (this.plan) { const q = this.plan; if (s > q.s && s < q.s + q.len - 12 && !k.pipe) { aimL = q.side * (q.base + PIPE.lip + 4); L = 19; } else if (s >= q.s + q.len - 12 || k.pipe) this.plan = null; }
    const to = place((s + L) % N, aimL), dx = to.x - k.x, dz = to.z - k.z, lag = wrap(k.yaw - k.dir), e = wrap(Math.atan2(dx, dz) - k.dir - (k.drift || !k.grounded ? 0 : lag * .72)), need = 2 * Math.sin(clamp(e, -1.5, 1.5)) / Math.max(4, Math.hypot(dx, dz)) * v / DEG;      // degrees a step, + is left
    const can = P.steer * lerp(1, P.steerFast, clamp((sp - 20) / 50, 0, 1)) * (ALL[k.surf]?.turn || 1), slick = k.grounded && (ALL[k.surf]?.grip ?? 1) < .5;
    inp.stick = clamp(-need / can * (slick ? 1.5 : 1.15), -1, 1); if (Math.abs(inp.stick) < .06) inp.stick = 0;
    /* corners: hold a drift, open and close it with the stick, let go when the road straightens */
    if (k.drift || this.holding) {
      this.holding++; inp.drift = true; const d = this.side = k.drift || this.side || 1; inp.driftHit = this.holding === 1;
      if (!k.drift) { inp.stick = d; if (this.holding > 34) this.holding = 0; }
      else {
        const x = -need * d / (P.driftTurn * (1 + k.kick)), mid = P.shareMid, q = x >= mid ? (x - mid) / (1 - mid) : (x - mid) / (mid - P.shareOut); inp.stick = clamp(q, -1, 1) * d;
        const X = 8 + v * (10 + Math.abs(k.slide) * .5), more = -bendOver(s, X, X + 34) * d, rest = -wrap(heading(s + X) - k.yaw) * d, charged = k.charge > P.tier1 * .8 && k.charge <= P.tier1; this.slack = x < P.shareOut ? this.slack + 1 : 0;
        if ((rest < (charged ? -.04 : .1) && more < .26) || rest < -.6 || this.slack > 14) { inp.drift = false; this.holding = this.slack = 0; }
      }
    } else if (k.grounded && !this.plan && !k.wob && !k.spin && sp > P.topSpeed * (P.driftMin + .1) && Math.abs(bend) > .42 && Math.abs(bendOver(s, 0, 10 + v * 16)) > .1 && Math.abs(k.slide) < 14 && (Math.abs(need) > can * .42 || Math.abs(bendOver(s, 0, 20)) > .2) && (Math.sign(need) === Math.sign(bend) || Math.abs(need) < can * .3) && !k.feat) { this.side = -Math.sign(bend); this.holding = 1; inp.drift = inp.driftHit = true; inp.stick = this.side; }
    if (Math.abs(e) > .85 && sp > 34 && k.grounded && !k.drift && !this.plan) { inp.accel = false; inp.brake = sp > 50; }
    if (this.urgent && !k.drift && k.grounded && sp > 48 && Math.abs(this.pick - k.l) > 3.5) inp.accel = false;      // lift off while dodging
    /* in the air */
    const high = k.grounded ? 0 : k.y - ground(k.x, k.z).h;
    if (k.grounded || k.out) { this.ask = null; this.react = rnd(3, 11); this.glideFor = 0; }
    else if (k.glide) {
      this.glideFor++; inp.stick = clamp(-e * 2.4, -1, 1); inp.pitch = high > 8 ? -.7 : high < 3.5 ? .5 : 0; if (Math.abs(bendOver(s, 10, 45)) > .5 && this.clear(8) || this.glideFor > 420) inp.brake = true;
      if (high > 9 && !k.trick && Math.random() < .012 * this.c.nerve) inp.trick = ['up', 'down', 'left', 'right'][Math.random() * 4 | 0];
    } else if ((k.launch || k.pipe) && !k.hopping) {
      const left = k.pipe ? k.pipe.T - k.pipe.t : (k.vy + Math.sqrt(Math.max(0, k.vy * k.vy + 200 * P.gravity * Math.max(0, high)))) / P.gravity, dir = ['up', 'down', 'left', 'right'][Math.random() * 4 | 0];
      if (this.ask) { const q = this.ask; if (k.trick?.id || ++q.n > 11) this.ask = null; else { inp.aim = q.dir; inp.trickA = /A/.test(q.g); inp.trickB = /B/.test(q.g); inp.trickAHit = inp.trickA && q.n === 1; inp.trickBHit = inp.trickB && q.n === 1; } }
      else if (!k.trick && k.air > this.react && !(k.launch?.glide)) {
        this.react = k.air + rnd(4, 14); const quick = VH.quick || 1, bold = Math.random() < .05 ? .86 : 1.22, fits = ['AB', 'B', 'A'].filter(g => COMBO[g][0] * quick * bold + 7 < left);      // now and then one goes for a trick that does not fit
        if (fits.length && Math.random() < .55 + .45 * this.c.nerve) this.ask = { g: fits[Math.random() < this.c.nerve ? 0 : fits.length - 1], dir, n: 0 }; else if (left > 25 * quick) inp.trick = dir;
      }
    }
    /* straights: wheelies, nitrous, and the odd bit of cheek */
    const straight = Math.abs(bendOver(s, 0, 95)) < .12 && k.grounded && !k.drift && !this.holding && sp > 55;
    if (VH.wheelies && straight && !k.wheelie && !k.act && Math.random() < .012) inp.trick = 'up'; if (k.wheelie && Math.abs(bendOver(s, 0, 40)) > .16) inp.trick = 'down';
    k.nos = Math.min(100, k.nos + .022); if (straight && k.nos > 45) this.burn = true; if (k.nos < 3 || !k.grounded || Math.abs(bend) > .3) this.burn = false; inp.cell = this.burn;
    if (--this.dare < 0 && k.grounded && !k.drift && !k.wheelie && !k.act && !k.spin && !k.feat && Math.abs(bend) < .3 && !me.gone && Math.hypot(me.x - k.x, me.z - k.z) < 11 && ahead(me.s - k.s) < 3) { this.dare = rnd(700, 2200); dareTo(['left', 'left', 'right', 'down'][Math.random() * 4 | 0]); }
    return inp;
  }
  grudge() {                                                // sometimes one of them lashes out at whoever is alongside
    if (RACE.t < 420 || BT.on && BT.kind !== 'bomb' || this.run?.fin != null || !canKick() || k.drift || k.act || this.plan) return; const t = kickable(.92); if (!t) return;
    if (Math.random() < (t.q === me || t.q.peer ? .011 : .035) * (.4 + this.c.nerve)) kick();
  }
  clear(d) { const g = ground(k.x + Math.sin(k.dir) * d, k.z + Math.cos(k.dir) * d); return !g.pit && !g.zone && Math.abs(g.l) < HALF; }
  /* ---- one step ---- */
  step(waiting) {
    if (BT.on && mode === 'race') { if (this.k.gone) return; if (batHold(this.k)) { waiting = true; this.k.held1 = true; this.k.about = null; this.k.drift = 0; } else if (this.k.held1) { this.k.held1 = false; this.drive(() => boost('pad', this.rev || 30)); } }
    this.drive(() => {
      const gap = RACE.free || RACE.bat && RACE.bat !== 'bomb' ? 0 : this.prog - pace; P.topSpeed = this.top * this.c.skill * (BT.on && BT.kind !== 'bomb' ? (isIt(slotOf(this.k)) ? 1.04 : this.scared ? .95 : .74) : 1) * clamp(1 - gap * .0005, .93, 1.045);      // the field stays loosely together
      if (waiting) { stepKart(IDLE); k.speed = 0; k.revving = this.rev && count < 175 - this.rev * 1.2 ? Math.min(99, 175 - count) : 0; }
      else { k.revving = 0; stepKick(); const inp = k.down ? IDLE : BT.on ? batThink(this) : this.think(); if (k.down) { this.holding = 0; this.ask = null; } else this.grudge(); stepKart(inp); stepCheer(); statStep(); }
      if (k.oiled && k.spin && k.act?.id !== 'M:0') startAct('M:0', MAD.dur);
      if (k.act) { const a = k.act; if (a.id === 'T:left') a.aim = aimAt(nearestRival()); if (++a.t >= a.dur || k.trick || k.out || k.glide || (a.id[0] === 'T' && (k.drift || k.wheelie || k.spin || k.wob))) k.act = null; }
      if (!waiting && !k.out && !k.spin && !k.down) {                  // stuck, or facing the wrong way: start again from clear road
        const t = at(k.s); this.stuck = Math.abs(k.speed) < 9 || !BT.on && Math.sin(k.dir) * t.tx + Math.cos(k.dir) * t.tz < -.15 || Math.abs(k.l) > HALF + 16 ? this.stuck + 1 : Math.max(0, this.stuck - 2);
        if (this.stuck > 150) { this.stuck = 0; this.holding = 0; const n = k.nos; resetKart(k.s, clearSpot(k.s)); k.nos = n; this.lane = k.l; }
      }
      if (k.out) this.fell = true; else if (this.fell) { this.fell = false; this.falls = Math.abs(ahead(k.s - (this.fellAt ?? 1e6))) < 20 ? (this.falls || 1) + 1 : 1; this.fellAt = k.s; if (this.falls > 1) { this.falls = 0; const s = (k.s + 42) % N, n = k.nos; resetKart(s, clearSpot(s)); k.nos = n; this.lane = k.l; this.holding = 0; } }      // twice in the same hole: set down past it
      if (!Number.isFinite(k.x + k.y + k.z + k.speed + k.dir)) resetKart(this.was, 0);
      const d = ahead(k.s - this.was); this.prog += d; if (this.was > N * .8 && k.s < N * .2) { this.lap++; this.err = {}; this.wander = rnd(0, 9); } this.was = k.s; this.state(); this.fx();
    });
  }
  state() { this.drive(() => { this.prev = this.cur; this.cur = poseState(); this.prev ??= this.cur; }); }
  fx() {                                                    // a lighter version of what your own wheels throw up
    if (RACE.phase === 'photo' || viewDist(k.x, k.y, k.z) > 75) return; chargeFx(this.g.m); if (!k.grounded) return;
    const m = this.g.m, sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), t = tier(), c = TIERS[t], R = ALL[surfFx()];
    for (const off of m.rear) { const x = k.x + sy * m.rearZ + cy * off, z = k.z + cy * m.rearZ - sy * off, sd = Math.sign(off) || 1;
      if (k.drift && k.charge > 90 && Math.random() < .35 + t * .15) spark(x, k.y + .08, z, Math.sin(k.dir) * k.speed * .3 + cy * sd * 3, Math.cos(k.dir) * k.speed * .3 - sy * sd * 3, c[Math.random() < .6 ? 0 : 1], .6 + t * .2, .9);
      if (k.speed > 20 && R?.bit && Math.random() < (k.drift ? .3 : .12)) clod(x, k.y + .12, z, Math.sin(k.dir) * k.speed * .25, 2 + Math.random() * 3, Math.cos(k.dir) * k.speed * .25, R.bit, .6);
      if ((k.drift || k.surf === 'mat' || R?.dust) && k.speed > 20 && Math.random() < .14) puff(x, k.y + .15, z, R?.dust || (k.surf === 'mat' ? 0xc9ab80 : 0xf2ece0), .9); }
  }
  draw(al, now, dt) {
    const a = this.prev, c = this.cur; if (!c) return; const jump = Math.hypot(c.x - a.x, c.z - a.z) > 5, u = jump ? 1 : al, v = {}; for (const n of NUMS) v[n] = n === 'yaw' ? a.yaw + wrap(c.yaw - a.yaw) * u : lerp(a[n], c[n], u); if (c.p < a.p || a.tr !== c.tr) v.p = c.p; c.al = u; this.show(v, c, now, dt);
  }
  show(v, c, now, dt) {
    const g = this.g, far = viewDist(v.x, v.y, v.z); g.root.visible = far < (coarse ? 130 : 230); this.shade.visible = false; if (!g.root.visible) { seatRider(g.m); return; } g.show(v, c, now, dt);
    const casts = !coarse && far < 26 && g.solid; if (casts !== this.casts) { this.casts = casts; g.m.root.traverse(o => { if (o.isMesh) o.castShadow = casts; }); }      // real shadows close up, a soft spot further away
    if (g.tag) g.tag.visible = far < 45 && !c.down; const q = ground(v.x, v.z), hi = v.y - q.h; if (far < 90 && !q.pit && !q.pipe && (!this.casts || hi > .15)) { this.shade.visible = true; this.shade.position.set(v.x, q.h + .06, v.z); this.shade.scale.setScalar(1.05 - Math.min(.4, hi * .08)); }
  }
}
/* ---- the field ---- */
let pace = 0; const racing = () => RACE.on && RACE.cpus > 0;
const cast = () => [...mateCast(), ...(racing() ? CREW.slice(0, RACE.cpus) : [])], keyOf = c => c.key || c.name; let castKey = '';
function fieldRacers() {                                    // make or remove riders until the right ones are there: extra players first, then CPUs
  const far1 = !boss() || inHeat() && racers.some(r => r.k.far), want = cast(), key = far1 + '|' + TRIAL.on + want.map(keyOf).join(); if (key === castKey && racers.length === want.length) return; castKey = key; const old = racers; racers = want.map(c => {
    const Kind = far1 && !(boss() && c.seat) ? Stand : c.seat ? Mate : Racer, i = old.findIndex(r => r && r.constructor === Kind && keyOf(r.c) === keyOf(c) && (Kind !== Stand || !!r.g.solid === !TRIAL.on)); if (i < 0) return new Kind(c); const r = old[i]; old[i] = null; return r; }); for (const r of old) r?.dispose();
}
/* rows of three, each lane a little behind the one beside it. You are always in the middle lane, about half way back */
const gridSpot = n => { const row = n / 3 | 0, col = n % 3; return [N - 5 - row * 8.6 - (col === 1 ? 0 : col === 0 ? 2.2 : 4.4), (col - 1) * 6.2]; };
function gridAll() {                                        // RACE.grid lists the people in order: page ids, and m1 to m3 for extra players on the host's screen
  const front = RACE.cpus >> 1, seat = n => gridSpot(front + Math.max(0, RACE.grid.indexOf(n))); { const [s, l] = seat(myId()); resetKart(s, l); } fieldRacers(); let cpu = 0;
  racers.forEach((r, i) => r.line(r.c.seat ? front + Math.max(0, RACE.grid.indexOf('m' + r.c.seat)) : seatOf(cpu++, RACE.grid.length), racers.length)); myWas = k.s; myProg = ahead(k.s);
}
function stepRacers() {
  fieldRacers(); for (const r of racers) if (!r.cur && !r.sample) r.arrive?.();
  myProg += ahead(k.s - myWas); myWas = k.s; RACE.stamp = t0 - acc; stepRivals(); pace = peoplesPace();
  const waiting = mode === 'count'; for (const r of racers) r.step(waiting); if (!waiting && !TRIAL.on) jostle();
}
function goRacers() { for (const r of racers) if (r.mate) r.go(); else if (!r.k.far) r.drive(() => { k.revving = 0; if (BT.on && isIt(slotOf(r.k))) return; if (r.rev) boost('pad', r.rev); else { k.spin = 40; k.burn = 60; } }); }      // one now and then smokes the start
let knocked = 0;
const massOf = q => VEHICLES[q === me ? vid : q.v || racers.find(r => r.k === q)?.v]?.mass || 1;
function jostle() {                                         // nobody drives through anybody: the heavier one gives less ground. People on other pages are moved by their own page, which sees the same knock
  const all = everyone(); if (knocked) knocked--;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (a.far && b.far) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = 1.62; if (d > R || Math.abs(a.y - b.y) > 1.1 || a.out || b.out || a.down || b.down || a.gone || b.gone || a.pipe || b.pipe || a.guard > 20 || b.guard > 20) continue;
    const nx = d > .01 ? dx / d : 1, nz = d > .01 ? dz / d : 0, ma = massOf(a), mb = massOf(b), wa = 2 * mb / (ma + mb), wb = 2 - wa, va = a.speed * .01, vb = b.speed * .01, close = (Math.sin(a.dir) * va - Math.sin(b.dir) * vb) * nx + (Math.cos(a.dir) * va - Math.cos(b.dir) * vb) * nz, q = (R - d) * .06 + clamp(close, 0, .35) * .11;
    a.kx -= nx * q * wa; a.kz -= nz * q * wa; b.kx += nx * q * wb; b.kz += nz * q * wb; const hard = clamp(close / .25, 0, 1); if (b.far) { if (a === me && hard > .3 && !(b.hitT > frame - 24)) tellBump(b, nx, nz, close, wb); b.hitT = frame; } if (a.far) a.hitT = frame; if (hard > .3) { a.suspV += .02 * hard * wa; b.suspV += .02 * hard * wb; }
    if (!knocked) for (const m of [a, b]) mine1(m, () => { if (knocked) return; knocked = 24; sfx('hit', .3 + .5 * hard); rumble(90 + 120 * hard, .3 + .5 * hard, .4); for (let n = 0; n < 5 + 7 * hard; n++) spark((a.x + b.x) / 2, a.y + .5, (a.z + b.z) / 2, Math.sin(a.dir) * a.speed * .4, Math.cos(a.dir) * a.speed * .4, 0xffe2a8, .8); });
  }
}
/* run f as whoever is behind the handlebars, if it is somebody at this screen */
function mine1(q, f) { if (q === me) f(); else racers.find(r => r.mate && r.k === q)?.drive(f); }
function drawRacers(al, now, dt) { if (mode === 'show') return; const on = mode !== 'title' && RACE.phase !== 'photo'; for (const r of racers) if (on) r.draw(al, now, dt); else { r.g.root.visible = r.shade.visible = false; seatRider(r.g.m); } }
/* the two nearest are heard */
const voices = [];
function racerSound() {
  const run = mode === 'race' || mode === 'count', n = 2 + mates().length, near = run && RACE.phase !== 'photo' ? [...racers, ...friendCars()].map(r => [r, r.mate ? 5 : viewDist(r.k.x, r.k.y, r.k.z)]).filter(q => q[1] < 60).sort((a, b) => a[1] - b[1]).slice(0, n) : [];
  for (let i = 0; i < Math.max(n, voices.length); i++) {
    let o = voices[i]; if (!o) { const g = ac.createGain(), p = ac.createStereoPanner?.() || ac.createGain(); g.gain.value = 0; g.connect(p); p.connect(fx); o = voices[i] = { g, p, r: null, s: null }; }
    const keep = near.find(q => q[0] === o.r), pick = keep || near.find(q => !voices.some(w => w.r === q[0]));
    if (!pick) { aim(o.g.gain, 0, .08); if (!near.length) o.r = null; continue; }
    const [r, d] = pick; if (o.r !== r) { o.r = r; o.s?.s.stop(); o.s?.g.disconnect(); o.s = loopOf(r.v + '2', o.g); o.s.g.gain.value = 1; }
    const E = ENGINE[r.v], sp = Math.abs(r.k.speed) / r.top, gear = E.gears.find(q => sp < q) || E.gears.at(-1), rpm = r.k.revving ? E.red * .8 : Math.max(E.idle, E.red * .92 * sp / gear), a = Math.atan2(r.k.x - cam.position.x, r.k.z - cam.position.z) - camS.yaw;
    aim(o.s.s.playbackRate, clamp(rpm / BANK[r.v + '2'][2], .45, 2.1), .05); aim(o.g.gain, r.k.out ? 0 : E.vol * .85 * (1 - d / 60) ** 2, .06); if (o.p.pan) aim(o.p.pan, splitOn() ? 0 : clamp(-Math.sin(a), -1, 1) * .7, .06);
  }
}
/* ---- the menu ---- */
function setCpus(n) { if (!mayChange()) return; n = clamp(n | 0, 0, CREW.length); if (n === cpus) return; cpus = n; save('skidloop.cpus', n); drawField(); }
let fieldKey = '';
function drawField() {                                      // with friends in the room there is space for fewer
  const top = cpuRoom(), on = Math.min(cpus, top), off = typeof locked === 'function' && locked(), key = [top, on, off].join(); if (key === fieldKey) return; fieldKey = key;
  document.querySelectorAll('[data-racers]').forEach(e => { e.innerHTML = Array.from({ length: top + 1 }, (_, n) => `<button data-n="${n}" aria-pressed="${n === on}" ${off ? 'disabled' : ''}>${n}</button>`).join(''); });
}
document.querySelectorAll('[data-racers]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setCpus(+b.dataset.n); }); drawField();
