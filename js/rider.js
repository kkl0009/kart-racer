'use strict';
/* The rider is a jointed figure in race gear. A pose is just points in the vehicle's space: hips, torso
   and head angles, two hands, two feet. Elbows and knees bend to suit. +x is the vehicle's left. */
const UPPER = [.29, .34], LOWER = [.42, .45];               // arm and leg segment lengths
/* ---- the outfit: what a rider wears. Colours are painted onto small textures, so a change only repaints them. ---- */
const SUITS = [['Red', '#d62839'], ['Orange', '#ff6a1f'], ['Yellow', '#f7b801'], ['Lime', '#8ac926'], ['Green', '#1c8a5a'], ['Teal', '#14a3a8'], ['Blue', '#1f6fff'], ['Violet', '#6a3df0'], ['Pink', '#ff4f9a'], ['White', '#f4f1e8'], ['Black', '#262b2e']];
const LOOK0 = { body: 'm', main: '#d62839', accent: '#f4f1e8' };
function cleanLook(q) { const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d; return { body: q?.body === 'f' ? 'f' : 'm', main: hex(q?.main, LOOK0.main), accent: hex(q?.accent, LOOK0.accent) }; }
let outfit = cleanLook(load('skidloop.rider', null));
const visorMat = () => new THREE.MeshStandardMaterial({ color: 0x11161c, metalness: .75, roughness: .1, envMapIntensity: 1.1, userData: { visor: true } });
function makeOutfit(look, big = 1) {
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w * big; c.height = h * big; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const T = { torso: cv(512, 256), arm: cv(128, 128), leg: cv(128, 128), helm: cv(512, 256) }, o = { T, dark: mat(0x20262a, { roughness: .82 }), hard: mat(0x2b3236, { roughness: .38 }), sole: mat(0x111416, { roughness: .95 }), visor: visorMat(), main: mat(0xffffff, { roughness: .72 }), accent: mat(0xffffff, { roughness: .4 }) };
  for (const q in T) o['t' + q] = mat(0xffffff, { map: T[q], roughness: q === 'helm' ? .28 : .74 });
  o.paint = l => {
    o.main.color.set(l.main); o.accent.color.set(l.accent); const lum = new THREE.Color(l.accent).getHSL({}).l, line = lum > .55 ? '#1d2326' : '#f6f3ea', D = '#23292d';
    const on = (t, f) => { const c = t.image.getContext('2d'); c.setTransform(big, 0, 0, big, 0, 0); c.fillStyle = l.main; c.fillRect(0, 0, 512, 256); f(c); t.needsUpdate = true; }, poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.fill(); };
    on(T.torso, c => {                                     // middle = back, both ends = chest, quarters = sides. Top = collar
      for (const x of [128, 384]) poly(c, D, [x - 34, 60], [x + 34, 60], [x + 24, 150], [x + 40, 256], [x - 40, 256], [x - 24, 150]);                      // stretch panels
      for (const x of [0, 256, 512]) {                     // the same slashes front and back
        poly(c, l.accent, [x - 92, 78], [x, 150], [x + 92, 78], [x + 92, 116], [x, 188], [x - 92, 116]); poly(c, line, [x - 92, 122], [x, 194], [x + 92, 122], [x + 92, 130], [x, 202], [x - 92, 130]); poly(c, D, [x - 60, 214], [x, 246], [x + 60, 214], [x + 60, 256], [x - 60, 256]);
      }
      c.fillStyle = l.accent; c.fillRect(0, 0, 512, 22); c.fillStyle = D; c.fillRect(0, 22, 512, 5); c.fillRect(0, 26, 3, 230); c.fillRect(509, 26, 3, 230);     // collar and zip
      c.fillStyle = new THREE.Color(l.main).getHSL({}).l > .6 ? '#1d2326' : '#ffffff'; c.font = '400 25px Chango, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AIR TIME', 256, 62);
    });
    on(T.arm, c => { poly(c, D, [46, 0], [82, 0], [82, 128], [46, 128]); for (const x of [0, 128]) { poly(c, l.accent, [x - 20, 0], [x + 20, 0], [x + 12, 128], [x - 12, 128]); poly(c, line, [x + 23, 0], [x + 27, 0], [x + 19, 128], [x + 15, 128]); poly(c, line, [x - 27, 0], [x - 23, 0], [x - 15, 128], [x - 19, 128]); } c.fillStyle = D; c.fillRect(0, 60, 128, 3); });
    on(T.leg, c => { poly(c, D, [42, 0], [86, 0], [80, 128], [48, 128]); for (const x of [0, 128]) { poly(c, l.accent, [x - 26, 20], [x, 52], [x + 26, 20], [x + 26, 62], [x, 96], [x - 26, 62]); poly(c, line, [x - 26, 68], [x, 102], [x + 26, 68], [x + 26, 74], [x, 108], [x - 26, 74]); } });
    on(T.helm, c => {                                      // x: 128 = face, 384 = back of the head. Top = crown
      for (const x of [384, -128]) { poly(c, l.accent, [x - 16, 0], [x + 16, 0], [x + 30, 150], [x - 30, 150]); poly(c, line, [x - 23, 0], [x - 18, 0], [x - 33, 150], [x - 40, 150]); poly(c, line, [x + 23, 0], [x + 18, 0], [x + 33, 150], [x + 40, 150]); }
      for (const s of [1, -1]) for (const w of [0, 512]) { const x = v => 128 + s * v + w; poly(c, l.accent, [x(60), 92], [x(150), 118], [x(210), 104], [x(190), 142], [x(120), 158], [x(58), 150]); poly(c, line, [x(58), 158], [x(120), 166], [x(196), 146], [x(192), 154], [x(120), 174], [x(58), 166]); poly(c, l.accent, [x(12), 0], [x(26), 0], [x(46), 78], [x(20), 78]); }
      c.fillStyle = D; c.fillRect(0, 196, 512, 60);
    });
  };
  o.dispose = () => { for (const q in T) T[q].dispose(); for (const q in o) if (o[q]?.isMaterial) o[q].dispose(); };
  o.paint(look); return o;
}
/* Several shapes that share a material become one mesh. */
function fuse(parent, m, list) {
  const pos = [], nor = [], uv = [], M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = V(0, 0, 0);
  for (const [geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of list) {
    M4.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)); N3.getNormalMatrix(M4); const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M4); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); nor.push(v.x, v.y, v.z); uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); } geo.dispose(); g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return add(parent, g, m);
}
/* Builds. torso rows: height, half width, depth in front, depth behind. Limbs are widths along their length.
   Both builds share one skeleton and drive exactly the same. */
const BUILDS = {
  m: { sh: .23, hip: .115, torso: [[-.05, .17, .125, .13], [.04, .168, .12, .125], [.13, .165, .118, .115], [.24, .19, .13, .125], [.34, .218, .148, .142], [.43, .225, .14, .145], [.5, .19, .11, .12], [.55, .115, .085, .09], [.61, .078, .075, .08]],
    upper: [.082, .083, .076, .066, .058], fore: [.06, .062, .055, .047, .046], thigh: [.108, .108, .096, .082, .076], shin: [.078, .082, .076, .07, .07], pelvis: [.187, .15, .165], hand: 1 },
  f: { sh: .2, hip: .118, torso: [[-.05, .182, .128, .14], [.04, .16, .115, .122], [.13, .132, .1, .1], [.23, .15, .118, .108], [.31, .172, .156, .118], [.38, .182, .15, .122], [.46, .178, .108, .115], [.53, .108, .078, .085], [.61, .068, .068, .072]],
    upper: [.068, .068, .062, .055, .05], fore: [.052, .053, .048, .042, .042], thigh: [.112, .108, .092, .076, .07], shin: [.071, .076, .069, .063, .064], pelvis: [.196, .15, .175], hand: .9 },
};
function loft(rows, seg = 28) {                            // a smooth tube through oval rings. u runs round from chest to back to chest
  const pos = [], uv = [], idx = [], fine = [], y0 = rows[0][0], y1 = rows.at(-1)[0], C = new THREE.CatmullRomCurve3(rows.map(q => V(q[0], q[1], q[2]))), E = new THREE.CatmullRomCurve3(rows.map(q => V(q[0], q[3], 0))); for (let i = 0; i <= 26; i++) { const a = C.getPoint(i / 26), b = E.getPoint(i / 26); fine.push([a.x, a.y, a.z, b.y]); }
  fine.forEach(([y, w, f, b], j) => { for (let i = 0; i <= seg; i++) { const a = (i / seg - .5) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), q = 1 / (Math.abs(s) ** 2.35 + Math.abs(c) ** 2.35) ** (1 / 2.35); pos.push(-s * w * q, y, -c * q * (c > 0 ? b : f)); uv.push(i / seg, (y - y0) / (y1 - y0)); if (j && i) { const n = j * (seg + 1) + i; idx.push(n - seg - 2, n - seg - 1, n, n - seg - 2, n, n - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, r = fine.length; for (let j = 0; j < r; j++) { const a = j * (seg + 1), b = a + seg, x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); } return g;      // no seam down the zip
}
function sleeve(w, len, folds) {                           // a tapered limb with creases near the joint. y runs towards the hand or foot
  const pts = [], n = 18; for (let i = 0; i <= n; i++) { const t = i / n, a = t * (w.length - 1), j = Math.min(w.length - 2, a | 0), r = lerp(w[j], w[j + 1], smooth(a - j)); pts.push(new THREE.Vector2(r * (1 + folds * .045 * Math.sin(t * 34) * (smooth((t - .55) / .3) + smooth((.3 - t) / .3))), (t - .5) * len)); } return new THREE.LatheGeometry(pts, 18);
}
function makeDriver(seat, wear = OUTFIT, body = outfit.body) {
  const g = new THREE.Group(), W = BUILDS[body], sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), H = W.hand, hS = body === 'f' ? .95 : 1;
  const pelvis = new THREE.Group(); g.add(pelvis); fuse(pelvis, wear.main, [[sph(1, 22, 16), 0, 0, 0, 0, 0, 0, ...W.pelvis]]); fuse(pelvis, wear.dark, [[sph(1, 18, 12), 0, -.022, -.012, 0, 0, 0, W.pelvis[0] * .9, W.pelvis[1] * .98, W.pelvis[2] * 1]]);
  const torso = new THREE.Group(); g.add(torso); fuse(torso, wear.ttorso, [[loft(W.torso)]]);
  const waist = W.torso[1]; fuse(torso, wear.hard, [
    [loft([[.0, waist[1] + .012, waist[2] + .012, waist[3] + .014], [.035, waist[1] + .014, waist[2] + .014, waist[3] + .016], [.07, waist[1] + .008, waist[2] + .008, waist[3] + .01]])],                       // kidney belt
    ...[.14, .215, .29].map((y, i) => [rbox(.15 + i * .025, .07, .035, .015), 0, y, -(.122 + i * .014) - (body === 'm' ? .004 : -.008), .08 - i * .05]), [cyl(.085, .108, .05, 22), 0, .588, 0]]);                      // spine armour, collar
  fuse(torso, wear.accent, [1, -1].map(s => [sph(1, 18, 12), s * (W.sh - .012), .488, .004, 0, 0, s * -.35, .098 * hS, .058, .1 * hS]));            // shoulder caps
  /* helmet: full face, with a chin bar, a wrap-round visor and a dirt-bike peak */
  const head = new THREE.Group(); head.position.set(0, .592, .012); torso.add(head); const hx = .2, hy = .222, hz = .226, cy = .185, bow = (r, a0, y, k, fz = 1) => new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => { const a = lerp(-a0, a0, i / 10); return V(Math.sin(a) * r, y + k * (1 - Math.cos(a)), Math.cos(a) * r * fz); }));
  fuse(head, wear.thelm, [[sph(1, 36, 26), 0, cy, 0, 0, 0, 0, hx, hy, hz]]);
  const peak = new THREE.BufferGeometry(); { const p = [], ix = [], t = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 12; i++) { const a = (i / 12 - .5) * 1.9, q = j / 5; for (const up of [0]) p.push(Math.sin(a) * (.202 - q * .03), .315 + q * .035 - a * a * .072 - q * a * a * .015 + up, Math.cos(a) * .19 + q * (.185 - a * a * .06)); t.push(0, 0); if (j && i) { const n = j * 13 + i; ix.push(n - 14, n - 1, n, n - 14, n, n - 13); } } peak.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); peak.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); peak.setIndex(ix); peak.computeVertexNormals(); }
  fuse(head, wear.main, [[sph(1, 30, 20), 0, .098, .052, .1, 0, 0, .168, .112, .212]]);
  { const s = wear.peak ??= Object.assign(wear.accent.clone(), { side: THREE.DoubleSide }); s.color.copy(wear.accent.color); fuse(head, s, [[peak]]); }
  fuse(head, wear.hard, [[rbox(.07, .034, .03, .012), 0, .082, .256], [rbox(.045, .016, .03, .007), .082, .098, .232, 0, .5], [rbox(.045, .016, .03, .007), -.082, .098, .232, 0, -.5], [rbox(.045, .016, .03, .007), .08, .068, .226, 0, .5], [rbox(.045, .016, .03, .007), -.08, .068, .226, 0, -.5], ...[1, -1].map(s => [cyl(.034, .034, .018, 18), s * .2, .19, .045, 0, 0, Math.PI / 2]), [new THREE.TubeGeometry(bow(.148, Math.PI, 0, 0, 1.12), 36, .016, 8), 0, .024, 0], [rbox(.12, .02, .06, .02), 0, .315, -.17, .75]]);
  fuse(head, wear.visor, [[new THREE.SphereGeometry(1, 30, 12, Math.PI / 2 - 1.18, 2.36, Math.PI * .335, Math.PI * .235), 0, cy, 0, 0, 0, 0, hx * 1.035, hy * 1.03, hz * 1.045]]);
  const arms = [1, -1].map(sd => {
    const mid = new THREE.Group(), end = new THREE.Group(), top = fuse(g, wear.main, [[sph(W.upper[0] * 1.03)]]); g.add(mid, end);
    fuse(mid, wear.main, [[sph(W.upper[4] * 1.02)]]); fuse(mid, wear.hard, [[sph(1), 0, 0, .02, 0, 0, 0, .05 * H, .068 * H, .046 * H]]);                                 // elbow cup
    fuse(end, wear.hard, [[cyl(.05 * H, .046 * H, .055), 0, -.045, 0], [sph(1), 0, .025, 0, 0, 0, 0, .05 * H, .062 * H, .056 * H], [sph(1), sd * -.04 * H, .02, .022, 0, 0, sd * .5, .02, .042 * H, .022]]); fuse(end, wear.accent, [[rbox(.07 * H, .05, .022, .01), 0, .028, .045 * H]]);          // glove
    const finger = new THREE.Group(); end.add(finger); finger.visible = false; fuse(finger, wear.accent, [[cyl(.021, .024, .15, 10), 0, .135, .0], [sph(.021, 10, 8), 0, .21, 0]]); fuse(finger, wear.hard, [[rbox(.1 * H, .05, .07, .018), 0, .075, 0]]);          // one finger, for special occasions
    return { sd, finger, a: fuse(g, wear.tarm, [[sleeve(W.upper, UPPER[0], 1)]]), b: fuse(g, wear.tarm, [[sleeve(W.fore, UPPER[1], 1)]]), top, mid, end };
  });
  const flip = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 1).normalize(), Math.PI), shoe = (w, h, d, r, x, y, z) => { const q = rbox(w, h, d, r); q.translate(x, y, z); q.applyQuaternion(flip); return [q]; };
  const legs = [1, -1].map(sd => {
    const mid = new THREE.Group(), end = new THREE.Group(), b = new THREE.Group(), L = LOWER[1], s = W.shin; g.add(mid, end, b);
    fuse(mid, wear.main, [[sph(W.thigh[4] * 1.03)]]); fuse(mid, wear.hard, [[sph(1, 18, 14), 0, .012, .026, 0, 0, 0, .068 * hS, .095 * hS, .062 * hS]]); fuse(mid, wear.accent, [[rbox(.06, .075, .02, .02), 0, 0, .083 * hS]]);   // knee guard
    fuse(b, wear.main, [[sleeve([s[0], s[1], s[1], s[1], s[1]], L * .45, 1), 0, -L * .275, 0]]); fuse(b, wear.dark, [[sleeve([s[1] * 1.1, s[2] * 1.12, s[3] * 1.06, s[4] * 1.02, s[4]], L * .66, 0), 0, L * .17, 0]]);                              // tall boot
    fuse(b, wear.accent, [[rbox(.075, L * .46, .025, .012), 0, L * .13, s[2] * 1.05]]); fuse(b, wear.hard, [.02, .16, .29].map(y => [cyl(s[2] * 1.17, s[2] * 1.15, .026, 20), 0, L * y, 0]));       // shin plate, buckles
    fuse(end, wear.dark, [shoe(.105 * hS, .085, .27, .035, 0, .0, .0), shoe(.1 * hS, .1, .13, .04, 0, .04, -.07)]); fuse(end, wear.sole, [shoe(.115 * hS, .03, .29, .03, 0, -.045, .0), shoe(.11 * hS, .03, .08, .02, 0, -.06, -.1)]); fuse(end, wear.accent, [shoe(.108 * hS, .035, .075, .03, 0, .022, .1)]);
    return { sd, a: fuse(g, wear.tleg, [[sleeve(W.thigh, LOWER[0], 1)]]), b, mid, end };
  });
  // default pose: seated, hands on the controls
  const hand = V(...seat.grip);
  const base = { hips: [0, ...seat.hips], tor: [seat.lean, 0, 0], head: [-seat.lean * .75, 0, 0], hL: hand.toArray(), hR: [-hand.x, hand.y, hand.z], fL: [...seat.foot], fR: [-seat.foot[0], seat.foot[1], seat.foot[2]] };
  const A = V(0, 0, 0), B = V(0, 0, 0), K = V(0, 0, 0), D = V(0, 0, 0), N = V(0, 0, 0), E = V(0, 0, 0);
  const X1 = V(0, 0, 0), Y2 = V(0, 0, 0), Z1 = V(0, 0, 0), R4 = new THREE.Matrix4();
  const face = (o, y, z) => { Y2.copy(y).normalize(); Z1.copy(z).addScaledVector(Y2, -z.dot(Y2)); if (Z1.lengthSq() < 1e-6) Z1.set(Y2.y, -Y2.x, .01); Z1.normalize(); X1.crossVectors(Y2, Z1); o.quaternion.setFromRotationMatrix(R4.makeBasis(X1, Y2, Z1)); };      // y along the limb, z out over the joint
  const lay = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); face(m, E.subVectors(b, a), N); };
  function bend(q, l, pole) {                                // two-bone reach from A towards B, joint swinging towards pole
    D.subVectors(B, A); const d = clamp(D.length(), .12, l[0] + l[1] - .006); D.normalize(); B.copy(A).addScaledVector(D, d);
    const x = (l[0] ** 2 - l[1] ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l[0] ** 2 - x * x)); N.copy(pole).addScaledVector(D, -pole.dot(D)); if (N.lengthSq() < 1e-4) N.set(0, 0, 1).addScaledVector(D, -D.z); N.normalize();
    K.copy(A).addScaledVector(D, x).addScaledVector(N, h); lay(q.a, A, K); lay(q.b, K, B); q.mid.position.copy(K); face(q.mid, D, N); q.end.position.copy(B);
  }
  const pole = V(0, 0, 0), toe = V(0, 0, 0), shin = V(0, 0, 0);
  function apply(p, loose = 0) {                             // loose: 0 seated, 1 mid-trick (toes point)
    pelvis.position.set(...p.hips); pelvis.rotation.set(p.tor[0] * .5, p.tor[1], p.tor[2] * .7); torso.position.copy(pelvis.position); torso.rotation.set(...p.tor); head.rotation.set(...p.head); torso.updateMatrix();
    for (const q of arms) { A.set(q.sd * W.sh, .47, .01).applyMatrix4(torso.matrix); q.top.position.copy(A); B.set(...(q.sd > 0 ? p.hL : p.hR)); pole.set(q.sd * .9, -.6 + (p.wing?.[0] || 0) * 1.4, -.35).applyEuler(torso.rotation); bend(q, UPPER, pole); q.end.quaternion.copy(q.b.quaternion); const f = p.finger?.[q.sd > 0 ? 0 : 1] || 0; q.finger.visible = f > .3; q.finger.scale.set(1, f, 1); }
    for (const q of legs) { A.set(q.sd * W.hip, -.02, .04).applyEuler(torso.rotation).multiplyScalar(1).add(pelvis.position); B.set(...(q.sd > 0 ? p.fL : p.fR)); pole.set(q.sd * .45, .75, .8).lerp(E.set(q.sd * .3, -.2, 1).applyEuler(torso.rotation), loose * .8); bend(q, LOWER, pole);
      shin.subVectors(B, K).normalize(); toe.set(0, 0, 1).addScaledVector(shin, -shin.z).normalize().lerp(shin, loose * .75).normalize(); face(q.end, toe, E.copy(shin).multiplyScalar(-1).addScaledVector(N, .15)); q.end.position.addScaledVector(toe, .06); }
  }
  apply(base);
  return { root: g, base, apply, lean: seat.lean, parts: { pelvis, torso, head, arms, legs } };
}
