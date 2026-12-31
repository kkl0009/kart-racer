'use strict';
/* ================================================================
   TRACK  corners as [x, z, radius]; straights join them.
   Features are placed by distance along the lap and offset (+right).
   ================================================================ */
const SCALE = 1.35, HALF = 11.5, WALL = HALF + 7;       // SCALE grows the whole layout
const CORNERS = { A: [190, 0, 45], B: [190, -160, 36], C: [118, -160, 36], D: [118, -72, 34], E: [20, -72, 34], F: [20, -190, 46], G: [-250, -160, 55], H: [-215, 0, 50] };
for (const c of Object.values(CORNERS)) for (let i = 0; i < 3; i++) c[i] *= SCALE;
const START = [-70 * SCALE, 0];
const mark = {};
const S = [];                       // samples about 1 m apart
{
  const pts = Object.entries(CORNERS);
  let x = START[0], z = START[1], s = 0;
  const push = (px, pz, tx, tz) => S.push({ x: px, z: pz, tx, tz, y: 0 });
  const line = (x1, z1) => {
    const d = Math.hypot(x1 - x, z1 - z); if (d < .5) { x = x1; z = z1; return; }
    const n = Math.max(1, Math.round(d)), tx = (x1 - x) / d, tz = (z1 - z) / d;
    for (let i = 0; i < n; i++) push(x + tx * d * i / n, z + tz * d * i / n, tx, tz);
    x = x1; z = z1;
  };
  pts.forEach(([name, [cx, cz, r]], i) => {
    const p = i ? pts[i - 1][1] : START, q = i < pts.length - 1 ? pts[i + 1][1] : START;
    const h0 = Math.atan2(cz - p[1], cx - p[0]), h1 = Math.atan2(q[1] - cz, q[0] - cx), turn = wrap(h1 - h0);
    const t = r * Math.tan(Math.abs(turn) / 2);
    line(cx - Math.cos(h0) * t, cz - Math.sin(h0) * t);
    mark[name + '0'] = S.length;
    const sg = Math.sign(turn), ox = x - Math.sin(h0) * r * sg, oz = z + Math.cos(h0) * r * sg;
    const n = Math.max(2, Math.round(Math.abs(turn) * r));
    for (let k = 0; k < n; k++) { const h = h0 + turn * k / n; push(ox + Math.sin(h) * r * sg, oz - Math.cos(h) * r * sg, Math.cos(h), Math.sin(h)); }
    x = ox + Math.sin(h1) * r * sg; z = oz - Math.cos(h1) * r * sg;
    mark[name + '1'] = S.length;
  });
  line(...START);
}
const N = S.length, at = i => S[((Math.round(i) % N) + N) % N];
const HILL = 6;
S.forEach((p, i) => { p.y = HILL * (smooth((i - mark.B0) / (mark.D0 - mark.B0)) - smooth((i - mark.E1 + 8) / (mark.F0 - mark.E1 + 4))); });

const FEATURES = [
  { type: 'pad', s: 45, len: 7, l: -4.5, w: 2.6 },
  { type: 'pad', s: 95, len: 7, l: 4.5, w: 2.6 },
  { type: 'ramp', s: mark.A1 + 22, len: 8, l: -4.8, w: 3, h: 1.5 },
  { type: 'ramp', s: mark.A1 + 42, len: 8, l: 4.8, w: 3, h: 1.5 },
  { type: 'ramp', s: mark.F1 + 32, len: 15, l: 0, w: 6.5, h: 3.6, boost: true, big: true },
  { type: 'ramp', s: 118, len: 18, l: 5.8, w: 4.6, h: 4.2, boost: true, big: true, glide: true },
  { type: 'bump', s: mark.H1 + 26, len: 8, l: 0, w: HALF, h: .95 },
  { type: 'bump', s: mark.H1 + 74, len: 8, l: 0, w: HALF, h: .95 },
];
/* Which surface covers which stretch: [from, surface], in lap order. */
const MIXED = [[0, 'asphalt'], [238, 'grass'], [mark.A1 + 70, 'snow'], [mark.C1 + 8, 'sand'], [mark.E1 + 6, 'mud'], [mark.F1 + 14, 'asphalt'], [mark.G0 - 25, 'ice'], [mark.G1 + 22, 'asphalt']];
const sections = () => road === 'mixed' ? MIXED : [[0, road]];
function surfAt(s) { if (road !== 'mixed') return road; for (let i = MIXED.length - 1; i >= 0; i--) if (s >= MIXED[i][0]) return MIXED[i][1]; return 'asphalt'; }

/* Hazard zones. On the road they sit at s, l (along, across) with half sizes rs, rl;
   on the infield at x, z with rx, rz. Pits are straight-sided boxes in the road. */
const PITS = [{ s: 140, len: 56, l: 4, w: 3.2 }, { s: 1052, len: 30, l: 0, w: 6.5 }, { s: 1385, len: 14, l: 4, w: 3 }];
const ZONES = [
  ...[[212, -5], [268, 3.5], [530, -4], [760, 3], [1100, 8], [1412, -5], [1612, 2]].map(([s, l], i) => ({ type: 'oil', s, l, rs: 2.9, rl: 2.2, p: i * 1.7 })),
  { type: 'shallow', s: 1160, l: 0, rs: 19, rl: 9.6, p: 1 },
  { type: 'deep', x: -35, z: -125, rs: 24, rl: 19, p: 2 }, { type: 'deep', x: 198, z: -50, rs: 21, rl: 14, p: 4 },
  { type: 'lava', s: 1470, l: -6.5, rs: 13, rl: 4.2, p: .5 }, { type: 'lava', s: 1568, l: 6, rs: 7, rl: 4.2, p: 3 },
  { type: 'lava', x: -28, z: -46, rs: 20, rl: 11, p: 5 },
];
const NEEDS = { oil: 'oil', shallow: 'water', deep: 'water', lava: 'lava' };
let pits = [], zones = [];
function pickHazards() { pits = haz.has('pits') ? PITS : []; zones = ZONES.filter(q => haz.has(NEEDS[q.type])); }
pickHazards();
const wob = (z, a) => 1 + .1 * Math.sin(3 * a + z.p) + .06 * Math.sin(5 * a + z.p * 2.3);
function inZone(z, x, zz, q) {                             // 0 at the middle, 1 at the shore
  const a = z.s === undefined ? (x - z.x) / z.rs : (q.s - z.s) / z.rs, b = z.s === undefined ? (zz - z.z) / z.rl : (q.l - z.l) / z.rl;
  return Math.abs(a) > 1.2 || Math.abs(b) > 1.2 ? 9 : Math.hypot(a, b) / wob(z, Math.atan2(b, a));
}
const inPit = (s, l) => pits.find(p => s >= p.s && s < p.s + p.len && Math.abs(l - p.l) < p.w);
const POND = -.28;                                         // water level of the infield ponds
/* Basin shapes, in metres below the ground around them, and how high the liquid stands in each. */
const dip = (z, e) => e >= 1 ? 0 : z.type === 'deep' ? -4.2 * smooth((1 - e) / .55) : z.type === 'shallow' ? -.62 * smooth((1 - e) / .5) : z.type !== 'lava' ? 0 : z.s === undefined ? -1.9 * smooth((1 - e) / .28) : -1.35 * smooth((1 - e) / .26);
const level = z => z.type === 'deep' ? POND : z.type === 'shallow' ? roadY(z.s) - .15 : z.s === undefined ? -.6 : roadY(z.s) - .42;

const PROPS = [];   // solid round things on the infield: {x,z,r,h}

/* Trick park: a paved ring on the infield, made of two straights and two bends.
   a = distance round the ring, o = offset from its middle (+ is right, the outside). */
const PARK = { x0: -225, x1: -125, z: -112, R: 52, W: 9 }; PARK.len = 2 * (PARK.x1 - PARK.x0) + 2 * Math.PI * PARK.R;
const JUMPS = [
  { type: 'ramp', park: true, s: 4, len: 16, l: -4.5, w: 4, h: 4.6, big: true },      // big air on the left
  { type: 'ramp', park: true, s: 4, len: 10, l: 4.5, w: 4, h: 2.4 },                   // medium on the right
  ...[267, 314].map(s => ({ type: 'ramp', park: true, s, len: 8, l: 0, w: 6.5, h: 1.5 })),           // two in a row, with room to land between
];
function parkLocate(x, z) {
  const { x0, x1, R } = PARK, L = x1 - x0, dz = z - PARK.z, dx = x > x1 ? x - x1 : x < x0 ? x - x0 : 0, d = Math.hypot(dx, dz) || 1e-6, nx = dx / d, nz = dz / d, arc = Math.PI * R;
  const a = dx > 0 ? L + R * (Math.PI / 2 - Math.atan2(dz, dx)) : dx < 0 ? 2 * L + arc + R * (((-Math.PI / 2 - Math.atan2(dz, dx)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) : dz > 0 ? x - x0 : L + arc + (x1 - x);
  return { a, o: d - R, tx: nz, tz: -nx };
}
function parkAt(a, o, y = 0) {
  const { x0, x1, R, z, len } = PARK, L = x1 - x0, arc = Math.PI * R; a = ((a % len) + len) % len;
  if (a < L) return V(x0 + a, y, z + R + o);
  if (a < L + arc) { const t = Math.PI / 2 - (a - L) / R; return V(x1 + Math.cos(t) * (R + o), y, z + Math.sin(t) * (R + o)); }
  if (a < 2 * L + arc) return V(x1 - (a - L - arc), y, z - R - o);
  const t = -Math.PI / 2 - (a - 2 * L - arc) / R; return V(x0 + Math.cos(t) * (R + o), y, z + Math.sin(t) * (R + o));
}
const nearPark = (x, z) => x > PARK.x0 - 66 && x < PARK.x1 + 66 && Math.abs(z - PARK.z) < 66;
const where = (f, s, l, y) => f.park ? parkAt(s, l, y) : place(s, l, y);

// nearest-sample lookup grid
const G0 = { x: -300 * SCALE, z: -250 * SCALE, c: 5, nx: Math.ceil(112 * SCALE), nz: Math.ceil(62 * SCALE) }, near = new Int16Array(G0.nx * G0.nz);
for (let j = 0; j < G0.nz; j++) for (let i = 0; i < G0.nx; i++) {
  const x = G0.x + (i + .5) * G0.c, z = G0.z + (j + .5) * G0.c; let b = 0, bd = 1e9;
  for (let k = 0; k < N; k += 2) { const d = (S[k].x - x) ** 2 + (S[k].z - z) ** 2; if (d < bd) { bd = d; b = k; } }
  near[j * G0.nx + i] = b;
}
function locate(x, z) {
  const i = clamp(Math.floor((x - G0.x) / G0.c), 0, G0.nx - 1), j = clamp(Math.floor((z - G0.z) / G0.c), 0, G0.nz - 1);
  let b = near[j * G0.nx + i], bd = 1e9; const c = b;
  for (let k = c - 9; k <= c + 9; k++) { const p = at(k), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = k; } }
  const p = at(b), dx = x - p.x, dz = z - p.z, along = dx * p.tx + dz * p.tz;
  return { s: (((b + along) % N) + N) % N, l: -dx * p.tz + dz * p.tx, p };
}
const roadY = s => { const i = Math.floor(s); return lerp(at(i).y, at(i + 1).y, s - i); };
const featH = (f, t) => f.type === 'ramp' ? f.h * (.35 * t + .65 * t * t) : f.type === 'bump' ? f.h * Math.sin(Math.PI * t) ** 2 : 0;
/* Half pipes: a curved wall along each side of a straight. Climb it, leave the lip, and you come back down onto it.
   base = where the curve starts, across from the middle of the road. R = its radius, th = how steep it is at the lip. */
const PIPE = { R: 5.4, th: 1.36, ease: 8, deck: 1.5 }; PIPE.lip = PIPE.R * Math.sin(PIPE.th);
const HALFPIPES = [{ s: 204, len: 76, base: 10.2 }, { s: 1083, len: 56, base: 10.2 }, { park: true, s: 24, len: 72, base: 8.3 }, { park: true, s: 284, len: 74, base: 8.3 }].flatMap(f => [-1, 1].map(side => ({ ...f, side })));
const pipeEase = (f, t) => smooth(t / PIPE.ease) * smooth((f.len - t) / PIPE.ease), pipeH = d => d <= 0 ? 0 : PIPE.R - Math.sqrt(PIPE.R ** 2 - Math.min(d, PIPE.lip) ** 2);
let pipesOn = false;                                       // off while the scenery is laid, so nothing gets built on top of them
function pipeAt(q, park) {
  for (const f of HALFPIPES) {
    if (f.park && !park) continue; const t = (f.park ? park.a : q.s) - f.s, d = f.side * (f.park ? park.o : q.l) - f.base; if (t <= 0 || t >= f.len || d <= 0 || d > PIPE.lip + PIPE.deck) continue;
    const tx = f.park ? park.tx : q.p.tx, tz = f.park ? park.tz : q.p.tz, e = pipeEase(f, t), x = Math.min(d, PIPE.lip); return { f, t, d, e, h: e * pipeH(d), th: Math.atan(e * x / Math.sqrt(PIPE.R ** 2 - x * x)), tx, tz, nx: -tz * f.side, nz: tx * f.side };
  }
  return null;
}
function ground(x, z) {
  const z__ = z;
  const q = locate(x, z), a = Math.abs(q.l);
  let h = roadY(q.s) * (1 - smooth((a - HALF - 3) / 16)), surf = a <= HALF + .5 ? surfAt(q.s) : 'mat', feat = null;
  for (const f of FEATURES) {
    const t = (((q.s - f.s) % N) + N) % N / f.len;
    if (t < 1 && Math.abs(q.l - f.l) <= f.w) { feat = f; h += featH(f, t); surf = 'asphalt'; }      // ramps and pads always grip
  }
  let zone = null, pit = null, park = null;
  if (surf === 'mat' && nearPark(x, z)) {
    park = parkLocate(x, z); if (Math.abs(park.o) <= PARK.W) surf = road === 'mixed' ? 'asphalt' : road;
    for (const f of JUMPS) { const t = (park.a - f.s) / f.len; if (t >= 0 && t < 1 && Math.abs(park.o - f.l) <= f.w) { feat = f; h += featH(f, t); surf = 'asphalt'; } }
  }
  if (!feat) {
    pit = inPit(q.s, q.l) || null; if (pit) { h -= 14; surf = 'pit'; }
    else for (const z of zones) { const e = inZone(z, x, z__, q); if (e < 1) { zone = z; h += dip(z, e); if ((z.type === 'shallow' || z.type === 'deep') && h < level(z)) surf = 'shallow'; } }
  }
  const pipe = pipesOn && !feat && !pit ? pipeAt(q, park) : null; if (pipe) { h += pipe.h; surf = 'asphalt'; }
  return { h, surf, feat, zone, pit, park, pipe, s: q.s, l: q.l, p: q.p };
}
const place = (s, l, y = 0) => { const i = Math.floor(s), f = s - i, a = at(i), b = at(i + 1); return V(lerp(a.x, b.x, f) - a.tz * l, roadY(((s % N) + N) % N) + y, lerp(a.z, b.z, f) + a.tx * l); };
