'use strict';
/* ================================================================
   BOMBS  what the boxes hold in Bomb Squad.
   Boxes stand in rows across the track and out on the dirt. Drive
   through one for a bomb, three at most. The kick button throws: ahead by
   itself, further with the stick pushed up, and dropped behind you with
   the stick pulled back or while you look behind. A hit takes a star off
   whoever it caught and gives one to whoever threw it. Three stars win.
   Every page flies every bomb with the same sums. Only the referee's page
   says when one goes off and whom it caught (battle.js).
   ================================================================ */
const BOMB = { fuse: 170, reach: 4, touch: 1.8, arm: 7, own: 34, drop: .0078, max: 3, back: 300 }, BOMBS = [], BOXES = [];
const bombArt = (() => {                                    // a fat black ball somebody has been at with a spray can
  const g = new THREE.Group(), skin = gloss(new THREE.MeshStandardMaterial({ roughness: .3, metalness: .35, envMapIntensity: .6, map: canvasTex(256, 128, (c, w, h) => { const r = dice(9); c.fillStyle = '#1d1b22'; c.fillRect(0, 0, w, h); for (const [x, y, q, col] of [[50, 60, 26, SPRAY.acid], [150, 74, 22, SPRAY.pink], [222, 46, 20, SPRAY.cyan], [104, 30, 13, SPRAY.orange]]) splat(c, x, y, q, col, r, 9); drip(c, 52, 70, 26, 4, SPRAY.acid); drip(c, 152, 84, 22, 4, SPRAY.pink); }) })), metal = gloss(mat(0xb9c0c8, { metalness: .8, roughness: .3 })), rope = mat(0xe6d3a0);
  add(g, new THREE.SphereGeometry(.42, 26, 18), skin); fuse(g, metal, [[new THREE.CylinderGeometry(.13, .16, .12, 16), 0, .44, 0], [new THREE.TorusGeometry(.13, .022, 6, 18), 0, .5, 0, Math.PI / 2]]); fuse(g, rope, [[pipe([[0, .48, 0], [.02, .6, 0], [.1, .68, .02], [.2, .66, .05]], .024, 12), 0, 0, 0]]);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffc23a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.set(.21, .67, .05); s.scale.setScalar(.7); s.renderOrder = 5; g.add(s); return g;
})();
const boxArt = (() => {                                     // a clear crate with taped steel edges and a bomb rattling about inside
  const g0 = new THREE.Group(), E = .62, edge = gloss(mat(0xffffff, { metalness: .2, roughness: .35, emissive: 0xffffff, emissiveIntensity: .25, map: canvasTex(64, 64, c => { for (let i = -1; i < 4; i++) { c.fillStyle = i % 2 ? '#d6ff2b' : '#1b1920'; c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 64, 64); c.lineTo(i * 32 + 32, 64); c.fill(); } }) })), l = [], n = 40;
  for (const a of [-E, E]) for (const b of [-E, E]) l.push([rbox(E * 2 + .14, .14, .14, .03), 0, a, b], [rbox(.14, E * 2, .14, .03), a, 0, b], [rbox(.14, .14, E * 2, .03), a, b, 0]); const frame1 = fuse(g0, edge, l);
  const pane = new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, map: canvasTex(128, 128, c => { const q = c.createLinearGradient(0, 0, 128, 128); q.addColorStop(0, '#ff2e88'); q.addColorStop(.5, '#7b3cff'); q.addColorStop(1, '#19d3e6'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ffffff60'; c.beginPath(); c.moveTo(10, 60); c.lineTo(60, 10); c.lineTo(84, 10); c.lineTo(10, 84); c.fill(); tag(c, 'boom', 66, 78, 38, '#fbf7ee', -.2, dice(3)); }) }), ball = bombArt.children[0];
  const set = (geo, m, o = 0) => { const q = new THREE.InstancedMesh(geo, m, n); q.frustumCulled = false; q.renderOrder = o; q.castShadow = !o; q.count = 0; q.visible = false; m.userData.clear = true; scene.add(q); return q; }; return { n, a: set(frame1.geometry, edge), b: set(ball.geometry, ball.material), c: set(new THREE.BoxGeometry(E * 2, E * 2, E * 2), pane, 3) };
})();
function setBoxes() {
  if (!BOXES.length) { const drop1 = (s, l) => { s = (s + N) % N; const p = place(s, l), g = ground(p.x, p.z); if (g.pit || g.feat || g.pipe || PROPS.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1.6) || BOXES.length >= boxArt.n) return; BOXES.push({ x: p.x, y: g.h, z: p.z, s, l, back: 0 }); }, bad = s => FEATURES.some(f => s > f.s - 9 && s < f.s + f.len + (f.glide ? 46 : f.big ? 30 : 14)) || HALFPIPES.some(p => s > p.s - 5 && s < p.s + p.len + 5);
    const rows = 9; for (let i = 0; i < rows; i++) { let s = 62 + i * (N - 90) / rows; for (let d = 0; d < 60 && bad(s); d += 4) s += 4; for (const l of i % 2 ? [-7.5, 0, 7.5] : [-8.5, -3, 3, 8.5]) drop1(s, l); if (i % 2) drop1(s + 20, (i % 4 === 1 ? -1 : 1) * (HALF + 3.5)); } }
  for (const b of BOXES) b.back = 0;
}
function clearBombs() { BOMBS.length = 0; for (const o of bombPool) o.visible = false; boxArt.a.visible = boxArt.b.visible = boxArt.c.visible = false; }
const bombPool = [], bombMesh = i => bombPool[i] ||= (o => { scene.add(o); return o; })(bombArt.clone());
/* ---- throwing, for whoever is k ---- */
let bombN = 0;
const holdsBomb = () => BT.on && BT.kind === 'bomb' && BT.ph === 1 && mode === 'race' && !k.down && !k.out && !k.gone && BT.bombs[slotOf(k)] > 0;
function throwBomb(way = 0, off = 0) {                       // way: 1 far, 0 ahead, -1 behind
  const i = slotOf(k); if (!holdsBomb() || frame < (k.threw || 0)) return false; k.threw = frame + 22; BT.bombs[i]--; const a = k.yaw + (way < 0 ? Math.PI : 0) + off, v = k.speed * .01, push = [.3, .5, .1][way < 0 ? 2 : way], up = [.13, .175, .06][way < 0 ? 2 : way], x = k.x + Math.sin(a) * .9 - Math.cos(k.yaw) * .3, z = k.z + Math.cos(a) * .9 + Math.sin(k.yaw) * .3, q = [x, k.y + 1.6, z, Math.sin(k.dir) * v * (way < 0 ? .25 : 1) + Math.sin(a) * push, up + clamp(k.grounded ? 0 : k.vy * .006, -.05, .05), Math.cos(k.dir) * v * (way < 0 ? .25 : 1) + Math.cos(a) * push], id = i * 1000 + bombN++ % 1000;
  heard(k, (vol, pan) => hitShot('swing', .9 * vol, .8, 0, pan)); if (!quiet) rumble(90, .3, .5); startAct(way < 0 ? 'B:b' : 'B:f', 24); k.cheer = null; if (boss()) batEv(1, id, i, ...q.map(r3)); else { spawnBomb(id, i, ...q); claim(1, id, ...q); } return true;
}
const actB = inp => { if (holdsBomb()) throwBomb(inp.look || inp.pitch > .5 || inp.brake ? -1 : inp.pitch < -.5 ? 1 : 0); else kick(inp.stick < -.3 ? 'left' : 'right'); };
function spawnBomb(id, by, x, y, z, vx, vy, vz) { if (BOMBS.some(b => b.id === id) || BOMBS.length > 40 || !BT.L[by]) return; BOMBS.push({ id, by, x, y, z, px: x, py: y, pz: z, vx, vy, vz, t: 0, a: 0 }); }
/* ---- once a step ---- */
function stepBombs() {
  if (BT.ph === 1) BT.L.forEach((e, i) => {                 // boxes, for everyone this page drives
    const q = e.q(); if (!q || q.far || q.gone || q.out || q.down) return; for (const b of BOXES) { if (b.back > frame || Math.abs(b.x - q.x) > 1.75 || Math.abs(b.z - q.z) > 1.75 || Math.abs(b.y - q.y) > 2) continue; if (BT.bombs[i] >= BOMB.max) continue; b.back = frame + BOMB.back; BT.bombs[i]++; for (let n = 0; n < 14; n++) spark(b.x, b.y + 1, b.z, Math.sin(q.dir) * q.speed * .3 + (Math.random() - .5) * 8, Math.cos(q.dir) * q.speed * .3 + (Math.random() - .5) * 8, [0xff2e88, 0xd6ff2b, 0x19d3e6, 0x7b3cff][n % 4], 1, 1.4); burst(b.x, b.y + 1, b.z, 0xff6ab0, 2, 12); toSeat(i, () => { sfx('box'); rumble(80, .2, .5); }); } });
  for (let n = BOMBS.length - 1; n >= 0; n--) {
    const b = BOMBS[n]; b.t++; b.px = b.x; b.py = b.y; b.pz = b.z; b.vy -= BOMB.drop; const g = ground(b.x + b.vx, b.z + b.vz), low = (g.pit ? g.h - 3 : g.h) + .4;
    if (g.l > WALL - .5 || g.l < .5 - inWall(g.s) || (low - .4 - b.y > .6 && !g.pipe)) { b.vx *= -.35; b.vz *= -.35; } else { b.x += b.vx; b.z += b.vz; } b.y += b.vy; if (b.y <= low) { if (b.vy < -.05) heard(b, v => hitShot('thud0', .4 * v, 1.5)); b.y = low; b.vy = b.vy < -.045 ? b.vy * -.38 : 0; b.vx *= .93; b.vz *= .93; } b.a += Math.hypot(b.vx, b.vz) * 2.2;
    if (b.t % 3 === 0) spark(b.x, b.y + .6, b.z, 0, 0, 0xffc23a, .45, .7); if (!boss()) { if (b.t > BOMB.fuse + 70) BOMBS.splice(n, 1); continue; }
    let hit = b.t >= BOMB.fuse; if (!hit && b.t > BOMB.arm) for (const i of alive()) { if (i === b.by && b.t < BOMB.own) continue; const q = BT.L[i].q(); if (q && !q.gone && !q.down && !q.out && !(q.safe2 > 0) && Math.hypot(q.x - b.x, q.z - b.z) < BOMB.touch + (q.far ? .5 : 0) && Math.abs(q.y + .5 - b.y) < 1.7) { hit = true; break; } } if (hit) goOff(b);
  }
}
function goOff(b) {                                         // the referee counts
  let m = 0, n = 0; if (BT.ph === 1) for (const i of alive()) { const q = BT.L[i].q(); if (!q || q.gone || q.down || q.out || q.safe2 > 0 || Math.hypot(q.x - b.x, q.z - b.z) > BOMB.reach || Math.abs(q.y - b.y) > 3) continue; m |= 1 << i; if (i !== b.by) n++; if (q.far) q.safe2 = 340; BT.lives[i]++; BT.stars[i] = Math.max(0, BT.stars[i] - 1); }
  if (n) { BT.stars[b.by] = Math.min(3, BT.stars[b.by] + 1); BT.made[b.by] += n; } const top = Math.max(...BT.stars); if (!top) BT.lead = -1; else if (!(BT.lead >= 0 && BT.stars[BT.lead] === top)) BT.lead = BT.stars[b.by] === top ? b.by : BT.stars.indexOf(top); batEv(3, b.id, r3(b.x), r3(b.y), r3(b.z), m, b.by);
}
function boomSeen(id, x, y, z, m, by) {
  const n = BOMBS.findIndex(b => b.id === id); if (n >= 0) BOMBS.splice(n, 1); boomFx(x, y, z);
  BT.L.forEach((e, i) => { if (!has(m, i)) return; const q = e.q(); if (q && !q.far && !q.down && !q.out) knockOff(q, { x: x + .01, y, z, label: i === by ? 'your own bomb' : batName(by), boom: true }); }); const l = batSlots(i => has(m, i) && i !== by); if (l.length) toSeat(by, () => { note(l.length > 1 ? `${l.length} hits!` : 'Hit ' + batName(l[0]), '#ffd23f'); rumble(200, .6, .6); });
}
function boomFx(x, y, z) {
  for (const [c, s, t] of [[0xffffff, 6, 9], [0xffc23a, 7.5, 16], [0xff5a1f, 8.5, 22], [0xff2e88, 6, 26]]) burst(x + (Math.random() - .5), y + .6, z + (Math.random() - .5), c, s, t); for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 13; spark(x, y + .3, z, Math.cos(a) * v, Math.sin(a) * v, [0xffd23f, 0xff5a1f, 0xd6ff2b, 0xff2e88, 0x19d3e6][i % 5], 1.5, 2); } for (let i = 0; i < 15; i++) { const a = Math.random() * 6.28, r = Math.random() * 2.6; puff(x + Math.cos(a) * r, y + .3 + Math.random(), z + Math.sin(a) * r, i % 3 ? 0x4a4650 : 0x8a8490, 2.6, 46); } for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; clod(x, y + .2, z, Math.cos(a) * 7, 4 + Math.random() * 6, Math.sin(a) * 7, 0x2a262e, .9); }
  heard({ x, z, y }, (v, pan) => { sfx('boom', v); hitShot('smack0', .9 * v, .6, 0, pan); }); const d = Math.hypot(x - me.x, z - me.z); if (d < 22 && !me.gone && !calm && HIT.t > .2) Object.assign(HIT, { t: .05, hold: 0, len: 0, amp: .8 * (1 - d / 22), x: 0, z: 0 });
}
function drawBombs(now) {
  const t = now * .001, al = clamp(acc / STEP, 0, 1); for (let i = 0; i < Math.max(BOMBS.length, bombPool.length); i++) { const b = BOMBS[i], o = b ? bombMesh(i) : bombPool[i]; if (!b) { o.visible = false; continue; } o.visible = true; o.position.set(lerp(b.px, b.x, al), lerp(b.py, b.y, al), lerp(b.pz, b.z, al)); const late = b.t / BOMB.fuse, beat = late > .55 ? .12 * Math.max(0, Math.sin(b.t * (.25 + late * .6))) : 0; o.rotation.set(b.a, Math.atan2(b.vx, b.vz), 0, 'YXZ'); o.scale.setScalar(1.05 + beat); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = BOXES.length; for (const o of [boxArt.a, boxArt.b, boxArt.c]) { o.visible = true; o.count = n; } BOXES.forEach((b, i) => { const s = b.back > frame ? 0 : smooth(Math.min(1, (frame - b.back) / 16)), y = b.y + 1.15 + Math.sin(t * 2 + i) * .1; q.setFromEuler(e.set(t * .7 + i, t * 1.1 + i, 0)); m.compose(V(b.x, y, b.z), q, V(s, s, s)); boxArt.a.setMatrixAt(i, m); boxArt.c.setMatrixAt(i, m); boxArt.b.setMatrixAt(i, m.compose(V(b.x, y, b.z), q.setFromEuler(e.set(0, t * 2 + i, .4)), V(s * .92, s * .92, s * .92))); }); for (const o of [boxArt.a, boxArt.b, boxArt.c]) o.instanceMatrix.needsUpdate = true;
}
/* ---- CPU riders: where to go, and when to let fly ---- */
function bombPlan(r, i, others) {
  for (const b of BOMBS) { if (b.by === i && b.t < 40) continue; const s = ahead(locate(b.x, b.z).s - k.s); if (s > 2 && s < 20) { const l = locate(b.x, b.z).l; if (Math.abs(l - k.l) < 4.5) return clamp(k.l + (l > k.l ? -6 : 6), -10, 10); } }
  if (BT.bombs[i] < 2) { let best = null, d = 95; for (const b of BOXES) { if (b.back > frame + 60 || Math.abs(b.l) > 10.5) continue; const s = ahead(b.s - k.s); if (s < 7 || s > d) continue; const w = s + Math.abs(b.l - k.l) * 1.5; if (!best || w < best.w) best = { b, w }; } if (best) return best.b.l; }
  if (BT.bombs[i]) { let t = null; for (const o of others) { const s = ahead(o.q.s - k.s); if (s > 8 && s < 60 && (!t || s < t.s)) t = { s, q: o.q }; } if (t && t.s > 14) return clamp(t.q.l, -10, 10); } return null;
}
function bombAim(r, i, others, inp) {
  if (!BT.bombs[i] || frame < (r.bombT || 0) || !k.grounded || k.spin || k.wob) return; for (const o of others) { if (o.q.down || o.q.safe2 > 0) continue; const t = toward(o.q, 22), back = Math.abs(wrap(t.e + Math.PI)) < .35, sure = .035 + .05 * r.c.nerve; if (Math.random() > sure) continue; if (Math.abs(t.e) < .3 && t.d > 7 && t.d < 32) { r.bombT = frame + 60 + Math.random() * 110; throwBomb(t.d > 19 ? 1 : 0, t.e + (Math.random() - .5) * .12); return; } if (back && t.d > 4 && t.d < 15) { r.bombT = frame + 70 + Math.random() * 120; throwBomb(-1, (Math.random() - .5) * .2); return; } } void inp;
}
