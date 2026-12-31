'use strict';
const MODELS = Object.fromEntries(Object.entries(MAKE).map(([id, f]) => [id, f()]));
const OUTFIT = makeOutfit(outfit, 2);
for (const id in MODELS) { MODELS[id].driver = makeDriver(SEATS[id]); MODELS[id].body.add(MODELS[id].driver.root); }
// rig = place and heading, tilt = slope, leaning = bike lean, lifter = wheelie about the rear axle
/* The glider: a ram-air paraglider, the kind stunt pilots fly. Open cells along the nose fill with air, two rows of
   lines meet at a riser each side of the rider, and pulling a hand toggle drags down that side's trailing edge. */
const WING = { cells: 21, R: 3.3, arc: .92, H: 4.25, riser: .3 };
const wingGeo = (() => {
  const { cells, R, arc, H } = WING, nu = cells * 4, pos = [], uv = [], te = [], idx = [], M = 9;
  const chord = u => 1.72 * (1 - .52 * Math.abs(u) ** 2.4), foil = t => .3 * (1.48 * Math.sqrt(t) - .63 * t - 1.76 * t * t + 1.42 * t ** 3 - .51 * t ** 4);
  const at3 = (u, t, up) => {                              // u -1..1 across, t 0 nose .. 1 tail, up 1 top skin or -1 bottom
    const a = u * arc, c = chord(u), cell = Math.abs(Math.sin((u + 1) / 2 * cells * Math.PI)), fat = foil(t) * c * (up > 0 ? .82 : -.24) + up * .05 * Math.sqrt(cell) * Math.sin(Math.PI * Math.min(1, t * 1.6 + .12)) * (1 - t * .75), r = R + fat;
    return [Math.sin(a) * r, H + Math.cos(a) * r - R, c * (.42 - t) - Math.abs(u) ** 2 * .22];
  };
  for (const up of [1, -1]) { const b = pos.length / 3; for (let j = 0; j <= M; j++) { const t = (j / M) ** 1.5; for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1; pos.push(...at3(u, t, up)); uv.push((1 - u) / 2, up > 0 ? .5 * (1 - t) : .5 + .5 * t); te.push(t); if (i && j) { const n = b + j * (nu + 1) + i, q = [n - nu - 2, n - nu - 1, n - 1, n - 1, n - nu - 1, n]; idx.push(...(up > 0 ? q : q.reverse())); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('te', new THREE.Float32BufferAttribute(te, 1)); g.setIndex(idx); g.computeVertexNormals();
  const L = [], T = [], tie = (a, b) => { L.push(...a, ...b); T.push(0, 0); }, mix = (a, b, t) => a.map((n, i) => lerp(n, b[i], t));
  for (const s of [1, -1]) for (const [t, z] of [[.1, .07], [.62, -.07]]) for (const g3 of [[.08, .22, .36], [.5, .66, .82, .97]]) { const top = g3.map(u => at3(u * s, t, -1)), mid = top.reduce((a, q) => a.map((n, i) => n + q[i] / top.length), [0, 0, 0]), knot = mix([s * WING.riser, 0, z], mid, .66); tie([s * WING.riser, 0, z], knot); top.forEach(q => tie(knot, q)); }
  for (const s of [1, -1]) { const knot = [s * 1.25, 2.7, -.55]; tie([s * WING.riser, 0, -.1], knot); for (const u of [.45, .62, .78, .92]) tie(knot, at3(u * s, 1, -1)); }          // brake lines
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); return { g, l };
})();
function makeGlider(paint, big = 1) {
  const cv = document.createElement('canvas'); cv.width = 1024 * big; cv.height = 512 * big; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const skin = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x4c4c4c, side: THREE.DoubleSide, roughness: .72 }), pull = { value: 0 };
  skin.onBeforeCompile = s => { s.uniforms.fly = fireT; s.uniforms.pull = pull; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float te; uniform float fly, pull;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float side = clamp(position.x * -.45, -1., 1.), q = te * te; transformed.y -= q * .42 * max(0., side * pull); transformed.y += q * .028 * sin(position.x * 6. + fly * 31.) + (1. - te) * .012 * sin(position.x * 9. - fly * 23.); }`); };
  const g = new THREE.Group(), sail = new THREE.Group(), rig = new THREE.Group(); g.add(rig, sail); g.visible = false;
  const canopy = new THREE.Mesh(wingGeo.g, skin); canopy.castShadow = true; canopy.frustumCulled = false; sail.add(canopy);
  const lines = new THREE.LineSegments(wingGeo.l, new THREE.LineBasicMaterial({ color: 0x2a2630, transparent: true, opacity: .8 })); lines.frustumCulled = false; sail.add(lines);
  const web = mat(0x26222c, { roughness: .8 }), metal = mat(0xc7ccd0, { metalness: .7, roughness: .35 });
  fuse(rig, web, each1(...mirror(s => [rod([s * .2, -.98, -.12], [s * WING.riser, -.02, 0], .017, 6), rod([s * .2, -.98, .1], [s * WING.riser, -.02, 0], .013, 6)]))); fuse(rig, metal, mirror(s => [[new THREE.TorusGeometry(.035, .011, 6, 14), s * WING.riser, 0, 0]]));      // webbing and carabiners
  const w = { g, sail, rig, tex, pull, lines, paint(q) {
    const c = cv.getContext('2d'), r = dice(41), W = 1024, dark = new THREE.Color(q.main).getHSL({}).l < .5, edge = dark ? BONE : INK; c.setTransform(big, 0, 0, big, 0, 0); c.globalAlpha = 1; c.fillStyle = q.main; c.fillRect(0, 0, W, 512);
    const poly = (k, ...p) => { c.fillStyle = k; c.beginPath(); p.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...a)); c.fill(); };
    for (const y of [0, 256]) { c.save(); c.beginPath(); c.rect(0, y, W, 256); c.clip(); c.translate(0, y);
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(W, 0); c.scale(-1, 1); } poly(q.accent, [0, 0], [150, 0], [64, 256], [0, 256]); poly(edge, [168, 0], [196, 0], [110, 256], [82, 256]); poly(q.accent, [214, 0], [224, 0], [138, 256], [128, 256]); c.restore(); }
      for (let i = 0; i < 9; i++) mist(c, r() * W, r() * 256, 60 + r() * 90, r() < .5 ? q.accent : edge, .16); for (let i = 0; i < 70; i++) { c.fillStyle = r() < .5 ? q.accent : edge; c.beginPath(); c.arc(200 + r() * 624, r() * 256, 1 + r() ** 3 * 9, 0, 7); c.fill(); }
      piece(c, 'AIR TIME', W / 2, y ? 126 : 118, 132, ['#ffffff', q.accent], dark ? '#17161b' : '#fbf7ee', { max: 650, cloud: null, rot: -.025, seed: 12 }); tag(c, 'send it', 88, 120, 46, edge, -.35); tag(c, 'EKO', W - 84, 130, 58, edge, .25); c.restore(); }
    c.strokeStyle = '#00000055'; c.lineWidth = 2; for (let i = 0; i <= WING.cells; i++) { const x = i / WING.cells * W; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
    c.fillStyle = '#0d0c10'; for (let i = 0; i < WING.cells; i++) { c.beginPath(); c.roundRect((i + .12) / WING.cells * W, 512 - 256, .76 / WING.cells * W, 0.1, 0); c.roundRect((i + .13) / WING.cells * W, 234, .74 / WING.cells * W, 20, 8); c.fill(); }
    tex.needsUpdate = true; } };
  w.paint(paint); return w;
}
/* op 0 packed .. 1 flying. It streams out behind, fills from the middle, then swings up overhead. */
function flyWing(w, seatAt, op, turn, now) {
  w.g.visible = op > .02; if (!w.g.visible) return; const up = smooth(op * 1.05), fill = smooth((op - .22) / .7), t = now * .001; w.pull.value = turn * op;
  w.g.position.set(0, seatAt[0] + .98, seatAt[1]); w.rig.scale.setScalar(Math.max(.01, smooth(op * 3)));
  w.sail.rotation.set(-(1 - up) * 1.45 + Math.sin(t * 1.9) * .018, 0, turn * -.12 + Math.sin(t * 1.3) * .014); w.sail.scale.set(.06 + .94 * fill + Math.sin(op * Math.PI) * .05, (.5 + .5 * up) * (1 - Math.max(0, seatAt[0] - .475) * .24), .3 + .7 * fill);
}
const glider = makeGlider(paints[vid]);
const rig = new THREE.Group(), tilt = new THREE.Group(), leaning = new THREE.Group(), lifter = new THREE.Group(), seat = new THREE.Group();
rig.add(tilt); tilt.add(leaning); leaning.add(lifter); lifter.add(seat); scene.add(rig);
let kart, driver;
function showModel() { seat.clear(); kart = MODELS[vid]; driver = kart.driver; seat.add(kart.root); kart.root.add(glider.g); glider.paint(paints[vid]); const [y, z] = kart.axle; lifter.position.set(0, y, z); seat.position.set(0, -y, -z); }
showModel();
function setPaint(change) {                                // bodywork colours belong to each vehicle
  paints[vid] = cleanPaint({ ...paints[vid], ...change }, vid); save('skidloop.paint', paints); LIVERY[vid].paint(paints[vid]); glider.paint(paints[vid]); wearSoon(); drawRider();
}
function wearSoon() { clearTimeout(wornT); wornT = setTimeout(() => { worn = dressed(); if (net.room) netSend(performance.now(), true); }, 350); }      // friends get the settled choice, not every step of a colour drag
function setLook(change) {                                 // colours repaint. A different build remakes the riders
  const was = outfit.body; outfit = cleanLook({ ...outfit, ...change }); save('skidloop.rider', outfit); OUTFIT.paint(outfit); OUTFIT.peak.color.set(outfit.accent);
  if (outfit.body !== was) { for (const id in MODELS) { const m = MODELS[id]; m.driver.root.removeFromParent(); m.driver.root.traverse(o => o.geometry?.dispose()); m.driver = makeDriver(SEATS[id]); m.body.add(m.driver.root); } driver = kart.driver; }
  drawRider(); wearSoon();
}
const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b2019, transparent: true, opacity: .3, depthWrite: false })); scene.add(blob);
