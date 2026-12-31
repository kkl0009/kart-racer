'use strict';
/* ================================================================
   NITROUS  bottles scattered round the lot fill a tank you spend by holding a button.
   While it burns, loose ground does not slow you, so the big bottles sit off the road.
   ================================================================ */
const BOTTLES = [];                                        // { x, y, z, big, back } back = frame it returns
{
  const drop = (s, l, big, up = 0) => { const p = place(s, l), g = ground(p.x, p.z); BOTTLES.push({ x: p.x, y: (g.pit ? p.y : g.h) + up, z: p.z, big, back: 0, up }); }, M0 = i => mark[i], row = (s, l, n = 3, gap = 9, dl = 0) => { for (let i = 0; i < n; i++) drop(s + i * gap, l + i * dl); };
  row(78, -6); row(M0('A0') + 8, 5.5, 3, 11, -1); row(M0('B1') + 4, -6, 3, 9); row(M0('D0') + 4, 4, 3, 10, -3); row((M0('E1') + M0('F0')) / 2, 6); row(M0('F0') + 24, 7, 3, 12); row(M0('G0') - 60, -7, 3, 10, 2); row(M0('H0') - 30, 5, 3, 10, -1.5); row(N - 95, 0);
  drop(FEATURES.find(f => f.big && !f.glide).s + 34, 0, true, 3.1);                                          // hung in the air past the big ramp
  for (const [s, l] of [[M0('A0') + 26, -(HALF + 9)], [M0('C0') + 6, HALF + 3.6], [M0('E0') + 14, -(HALF + 8)], [M0('F1') - 20, -(HALF + 12)], [M0('G0') + 30, -(HALF + 13)], [M0('H0') + 20, -(HALF + 10)]]) drop(s, l, true);
  for (let i = 0; i < 9; i++) { const a = PARK.len * (i + .4) / 9; if (JUMPS.some(f => a > f.s - 5 && a < f.s + f.len + 5)) continue; const p = parkAt(a, i % 2 ? 5 : -5); BOTTLES.push({ x: p.x, y: 0, z: p.z, big: i % 4 === 0, back: 0, up: 0 }); }
  for (const b of BOTTLES) for (const o of PROPS) { const d = Math.hypot(b.x - o.x, b.z - o.z); if (d < o.r + 2 && d > .01) { b.x = o.x + (b.x - o.x) / d * (o.r + 2.4); b.z = o.z + (b.z - o.z) / d * (o.r + 2.4); } }
}
const usable = b => { const g = ground(b.x, b.z); return !g.pit && !(g.zone && g.zone.type !== 'shallow' && g.zone.type !== 'oil') || b.up > 2; };
let bottleOk = BOTTLES.map(() => true); const checkBottles = () => { bottleOk = BOTTLES.map(usable); };
const bottleArt = (() => {
  const label = canvasTex(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2f6bff'); g.addColorStop(1, '#5a28e0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = SPRAY.acid; c.fillRect(0, 26, w, 12); c.fillRect(0, h - 40, w, 14); for (const x of [64, 192]) { c.save(); c.translate(x, 128); c.rotate(-Math.PI / 2); piece(c, 'N2O', 0, 0, 62, ['#ffffff', SPRAY.cyan], INK, { cloud: null, rot: 0 }); c.restore(); } }), g0 = new THREE.Group();
  const paint = fuse(g0, gloss(new THREE.MeshStandardMaterial({ map: label, roughness: .28, metalness: .35, envMapIntensity: .5, emissive: 0x2244aa, emissiveIntensity: .35, emissiveMap: label })), [[new THREE.CylinderGeometry(.17, .17, .56, 22, 1, true), 0, .36, 0]]);
  const caps = fuse(g0, gloss(mat(0xb9c3cc, { metalness: .85, roughness: .28 })), [[new THREE.SphereGeometry(.17, 20, 8, 0, 6.3, 0, Math.PI / 2), 0, .64, 0, 0, 0, 0, 1, .7, 1], [new THREE.CylinderGeometry(.17, .15, .06, 20), 0, .06, 0], [new THREE.CylinderGeometry(.045, .055, .12, 12), 0, .8, 0], [new THREE.TorusGeometry(.07, .014, 6, 18), 0, .89, 0, Math.PI / 2], [new THREE.CylinderGeometry(.02, .02, .13, 8), .07, .82, 0, 0, 0, Math.PI / 2]]);
  const n = BOTTLES.length, set = m => { const o = new THREE.InstancedMesh(m.geometry, m.material, n); o.frustumCulled = false; o.castShadow = true; o.material.userData.clear = true; scene.add(o); return o; };
  const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: canvasTex(128, 128, c => { mist(c, 64, 64, 64, '#3f7bff', .75); c.strokeStyle = '#a8e6ff'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 45, 0, 7); c.stroke(); }) }), n); halo.frustumCulled = false; halo.renderOrder = 3; scene.add(halo); return { a: set(paint), b: set(caps), halo };
})();
function stepNitro() {                                     // after the physics step: burn effects and pick-ups
  for (let i = 0; i < BOTTLES.length; i++) {
    const b = BOTTLES[i]; if (b.back > frame || !bottleOk[i]) continue; const r = b.big ? 2.3 : 1.75; if (Math.abs(b.x - k.x) > r || Math.abs(b.z - k.z) > r || Math.abs(b.y + .5 - k.y - .5) > 2.2 || k.out) continue;
    b.back = frame + P.nosBack * 60; const add = b.big ? P.nosBig : P.nosSmall; k.nos = Math.min(100, k.nos + add); sfx('bottle', b.big ? 2 : 1); rumble(b.big ? 160 : 70, .15, .5); if (b.big) note('Big bottle', '#7fd4ff');
    burst(b.x, b.y + .7, b.z, 0x7fc8ff, b.big ? 2.2 : 1.4, 16); for (let j = 0; j < (b.big ? 22 : 11); j++) spark(b.x, b.y + .6, b.z, Math.sin(k.dir) * k.speed * .35 + (Math.random() - .5) * 8, Math.cos(k.dir) * k.speed * .35 + (Math.random() - .5) * 8, j % 2 ? 0x9fe6ff : 0x7a5bff, .8, 1.3);
  }
}
function drawBottles(t) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0); BOTTLES.forEach((b, i) => {
    const on = bottleOk[i] && b.back <= frame, grow = on ? smooth(Math.min(1, (frame - b.back) / 18)) : 0, s = (b.big ? 2.05 : 1.35) * grow, y = b.y + .28 + Math.sin(t * 2.2 + i) * .09; m4.compose(V(b.x, y, b.z), q.setFromAxisAngle(Y, t * 1.7 + i), V(s, s, s)); bottleArt.a.setMatrixAt(i, m4); bottleArt.b.setMatrixAt(i, m4);
    const h = s * (1.55 + .1 * Math.sin(t * 4 + i)); bottleArt.halo.setMatrixAt(i, m4.compose(V(b.x, y + .42 * s, b.z), cam.quaternion, V(h, h, h))); });
  for (const o of [bottleArt.a, bottleArt.b, bottleArt.halo]) o.instanceMatrix.needsUpdate = true;
}
