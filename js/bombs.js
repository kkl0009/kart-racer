'use strict';
/* ================================================================
   BOMBS  what the boxes hold in Bomb Squad.
   Boxes stand in rows across the track and out on the dirt. Drive
   through one for a bomb. The host says how many fit in a hand. The kick button throws: ahead by
   itself, further with the stick pushed up, and dropped behind you with
   the stick pulled back or while you look behind. One thrown ahead goes off
   the moment it lands. One left behind lies there a second first. A hit
   takes a star off whoever it caught and gives one to whoever threw it.
   Every page flies every bomb with the same sums. Only the referee's page
   says when one goes off and whom it caught (battle.js).
   ================================================================ */
const BOMB = { fuse: 170, lie: 96, reach: 4, touch: 1.8, arm: 7, own: 34, drop: .0078, back: 300 }, BOMBS = [], BOXES = [], THROW = { '-1': [.1, .02], 0: [.3, .13], 1: [.5, .175] };      // THROW: push and lift, for behind, ahead and far
const starTex = canvasTex(128, 128, c => { c.clearRect(0, 0, 128, 128); c.translate(64, 64); const g = c.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, '#ffffff'); g.addColorStop(.25, '#fff3c0'); g.addColorStop(.6, '#ffb02a'); g.addColorStop(1, '#ff4a0000'); c.fillStyle = g; const r = dice(5); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + r() * .25, l = 26 + r() * 36; c.beginPath(); c.moveTo(Math.cos(a - .09) * 7, Math.sin(a - .09) * 7); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.lineTo(Math.cos(a + .09) * 7, Math.sin(a + .09) * 7); c.fill(); } c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); });
const sparkMats = [0xffffff, 0xffe08a, 0xffb36a].map(c => new THREE.SpriteMaterial({ map: starTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
const bombArt = (() => {                                    // a round black bomb with a steel collar and a lit rope fuse
  const g = new THREE.Group(), skin = gloss(new THREE.MeshStandardMaterial({ color: 0x0c0b11, roughness: .3, metalness: 0, envMapIntensity: .55 })), metal = gloss(mat(0xc4cad2, { metalness: .85, roughness: .25 })), rope = mat(0xe8d5a0, { roughness: .9 }), ember = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
  add(g, new THREE.SphereGeometry(.42, 30, 20), skin); fuse(g, metal, [[new THREE.CylinderGeometry(.13, .17, .11, 20), 0, .43, 0], [new THREE.TorusGeometry(.13, .026, 8, 22), 0, .485, 0, Math.PI / 2]]);
  const path = [[0, .46, 0], [.01, .6, 0], [.07, .7, .02], [.17, .74, .05]], twist = []; for (let i = 0; i < 9; i++) { const q = i / 8; twist.push([new THREE.TorusGeometry(.031, .011, 6, 12), lerp(0, .15, q * q), .5 + .24 * Math.sin(q * 1.5), .045 * q, Math.PI / 2 + .5, 0, -q * 1.2]); } fuse(g, rope, [[pipe(path, .028, 14), 0, 0, 0], ...twist]); fuse(g, ember, [[new THREE.SphereGeometry(.042, 10, 8), .18, .745, .05]]);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xff9a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .7, fog: false })); halo.name = 'halo'; halo.position.set(.19, .75, .05); halo.scale.setScalar(1.1); halo.renderOrder = 5; g.add(halo); sparkMats.forEach((m, i) => { const q = new THREE.Sprite(m); q.name = 'spark' + i; q.position.set(.19, .75, .05); q.renderOrder = 6; g.add(q); }); return g;
})();
/* the fuse: three bursts that jump about, and hot sparks thrown off the tip. q = whoever is carrying it, if anyone */
const fizzAt = new THREE.Vector3();
function fizz(o, q) {
  const s = o.scale.x; for (const e of o.children) { if (!e.isSprite) continue; if (e.name === 'halo') e.scale.setScalar(.95 + Math.random() * .5); else e.scale.setScalar(.4 + Math.random() * 1.05); }
  const tip = fizzAt.set(.19, .75, .05); o.localToWorld(tip); if (viewDist(tip.x, tip.y, tip.z) > 60) return; const vx = q ? Math.sin(q.dir) * q.speed * .55 : 0, vz = q ? Math.cos(q.dir) * q.speed * .55 : 0; if (Math.random() < .8) spark(tip.x, tip.y, tip.z, vx, vz, [0xffffff, 0xffe27a, 0xffb02a, 0xff6a1f][Math.random() * 4 | 0], .28 + s * .35, .55); if (Math.random() < .09) puff(tip.x, tip.y + .05, tip.z, 0xd8d2dc, .5 + s * .5, 20);
}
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
  const i = slotOf(k); if (!holdsBomb() || frame < (k.threw || 0)) return false; k.threw = frame + 22; BT.bombs[i]--; const a = k.yaw + (way < 0 ? Math.PI : 0) + off, v = k.speed * .01, [push, up] = THROW[way], x = k.x + Math.sin(a) * .9 - Math.cos(k.yaw) * .3, z = k.z + Math.cos(a) * .9 + Math.sin(k.yaw) * .3, q = [x, k.y + 1.6, z, Math.sin(k.dir) * v * (way < 0 ? .25 : 1) + Math.sin(a) * push, up + clamp(k.grounded ? 0 : k.vy * .006, -.05, .05), Math.cos(k.dir) * v * (way < 0 ? .25 : 1) + Math.cos(a) * push], id = i * 1000 + bombN++ % 1000;
  heard(k, (vol, pan) => hitShot('swing', .9 * vol, .8, 0, pan)); if (!quiet) rumble(90, .3, .5); startAct(way < 0 ? 'B:b' : 'B:f', 24); k.cheer = null; if (boss()) batEv(1, id, i, ...q.map(r3)); else { spawnBomb(id, i, ...q); claim(1, id, ...q); } return true;
}
const actB = inp => { if (holdsBomb()) throwBomb(inp.look || inp.pitch > .5 || inp.brake ? -1 : inp.pitch < -.5 ? 1 : 0); else kick(inp.stick < -.3 ? 'left' : 'right'); };
function spawnBomb(id, by, x, y, z, vx, vy, vz) { if (BOMBS.some(b => b.id === id) || BOMBS.length > 40 || !BT.L[by]) return; BOMBS.push({ id, by, x, y, z, px: x, py: y, pz: z, vx, vy, vz, t: 0, a: 0, lies: vy < .075, fuse: vy < .075 ? BOMB.lie : BOMB.fuse }); }      // a slow lift can only be one left behind
/* ---- once a step ---- */
function stepBombs() {
  if (BT.ph === 1) BT.L.forEach((e, i) => {                 // boxes, for everyone this page drives
    const q = e.q(); if (!q || q.far || q.gone || q.out || q.down) return; for (const b of BOXES) { if (b.back > frame || Math.abs(b.x - q.x) > 1.75 || Math.abs(b.z - q.z) > 1.75 || Math.abs(b.y - q.y) > 2) continue; if (BT.bombs[i] >= BT.max) continue; b.back = frame + BOMB.back; BT.bombs[i]++; for (let n = 0; n < 14; n++) spark(b.x, b.y + 1, b.z, Math.sin(q.dir) * q.speed * .3 + (Math.random() - .5) * 8, Math.cos(q.dir) * q.speed * .3 + (Math.random() - .5) * 8, [0xff2e88, 0xd6ff2b, 0x19d3e6, 0x7b3cff][n % 4], 1, 1.4); burst(b.x, b.y + 1, b.z, 0xff6ab0, 2, 12); toSeat(i, () => { sfx('box'); rumble(80, .2, .5); }); } });
  for (let n = BOMBS.length - 1; n >= 0; n--) {
    const b = BOMBS[n]; b.t++; b.px = b.x; b.py = b.y; b.pz = b.z; if (b.down) { if (b.t > b.down + 70) BOMBS.splice(n, 1); continue; } b.vy -= BOMB.drop; const g = ground(b.x + b.vx, b.z + b.vz), low = (g.pit ? g.h - 3 : g.h) + .4;
    if (g.l > WALL - .5 || g.l < .5 - inWall(g.s) || (low - .4 - b.y > .6 && !g.pipe)) { if (!b.lies && b.t > 3) { if (boss()) goOff(b); else b.down = b.t; continue; } b.vx *= -.35; b.vz *= -.35; } else { b.x += b.vx; b.z += b.vz; } b.y += b.vy; if (b.y <= low && !b.lies) { b.y = low; if (boss()) goOff(b); else b.down = b.t; continue; }      // thrown: it goes off where it lands, or on a wall. A guest waits for the word, a blink later
    if (b.y <= low) { if (b.vy < -.05) heard(b, v => hitShot('thud0', .4 * v, 1.5)); b.y = low; b.vy = b.vy < -.06 ? b.vy * -.25 : 0; b.vx *= .8; b.vz *= .8; } b.a += Math.hypot(b.vx, b.vz) * 2.2;
    if (!boss()) { if (b.t > b.fuse + 70) BOMBS.splice(n, 1); continue; }
    let hit = b.t >= b.fuse; if (!hit && b.t > BOMB.arm) for (const i of alive()) { if (i === b.by && b.t < BOMB.own) continue; const q = BT.L[i].q(); if (q && !q.gone && !q.down && !q.out && !(q.safe2 > 0) && Math.hypot(q.x - b.x, q.z - b.z) < BOMB.touch + (q.far ? .5 : 0) && Math.abs(q.y + .5 - b.y) < 1.7) { hit = true; break; } } if (hit) goOff(b);
  }
}
function goOff(b) {                                         // the referee counts
  let m = 0, n = 0; if (BT.ph === 1) for (const i of alive()) { const q = BT.L[i].q(); if (!q || q.gone || q.down || q.out || q.safe2 > 0 || Math.hypot(q.x - b.x, q.z - b.z) > BOMB.reach || Math.abs(q.y - b.y) > 3) continue; m |= 1 << i; if (i !== b.by) n++; if (q.far) q.safe2 = 340; BT.lives[i]++; BT.stars[i] = Math.max(0, BT.stars[i] - 1); }
  if (n) { BT.stars[b.by] = Math.min(BT.goal, BT.stars[b.by] + 1); BT.made[b.by] += n; } const top = Math.max(...BT.stars); if (!top) BT.lead = -1; else if (!(BT.lead >= 0 && BT.stars[BT.lead] === top)) BT.lead = BT.stars[b.by] === top ? b.by : BT.stars.indexOf(top); batEv(3, b.id, r3(b.x), r3(b.y), r3(b.z), m, b.by);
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
  const t = now * .001, al = clamp(acc / STEP, 0, 1); for (let i = 0; i < Math.max(BOMBS.length, bombPool.length); i++) { const b = BOMBS[i], o = b ? bombMesh(i) : bombPool[i]; if (!b) { o.visible = false; continue; } o.visible = true; o.position.set(lerp(b.px, b.x, al), lerp(b.py, b.y, al), lerp(b.pz, b.z, al)); fizz(o); const late = b.lies ? b.t / b.fuse : .3, beat = late > .55 ? .12 * Math.max(0, Math.sin(b.t * (.25 + late * .6))) : 0; o.rotation.set(b.a, Math.atan2(b.vx, b.vz), 0, 'YXZ'); o.scale.setScalar((1.05 + beat) * lerp(.5, 1, smooth(b.t / 16))); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = BOXES.length; for (const o of [boxArt.a, boxArt.b, boxArt.c]) { o.visible = true; o.count = n; } BOXES.forEach((b, i) => { const s = b.back > frame ? 0 : smooth(Math.min(1, (frame - b.back) / 16)), y = b.y + 1.15 + Math.sin(t * 2 + i) * .1; q.setFromEuler(e.set(t * .7 + i, t * 1.1 + i, 0)); m.compose(V(b.x, y, b.z), q, V(s, s, s)); boxArt.a.setMatrixAt(i, m); boxArt.c.setMatrixAt(i, m); boxArt.b.setMatrixAt(i, m.compose(V(b.x, y, b.z), q.setFromEuler(e.set(0, t * 2 + i, .4)), V(s * .92, s * .92, s * .92))); }); for (const o of [boxArt.a, boxArt.b, boxArt.c]) o.instanceMatrix.needsUpdate = true;
}
/* ---- CPU riders: where to go, and when to let fly ---- */
function bombPlan(r, i, others) {                            // { w: which way round, l: which lane }
  for (const b of BOMBS) { if (b.by === i && b.t < 40) continue; const q = locate(b.x, b.z), s = ahead(q.s - k.s) * r.way; if (s > 2 && s < 24 && Math.abs(q.l - k.l) < 4.5) return { w: r.way, l: clamp(k.l + (q.l > k.l ? -6 : 6), -10, 10) }; }
  const have = BT.bombs[i], turn = w => w === r.way ? 0 : 75; if (have < Math.min(2, BT.max)) { let best = null; for (const b of BOXES) { if (b.back > frame + 60 || Math.abs(b.l) > 10.5) continue; for (const w of [1, -1]) { const s = ahead(b.s - k.s) * w; if (s < (w === r.way ? 7 : -2) || s > 190) continue; const c = s + Math.abs(b.l - k.l) * 1.5 + turn(w) + (have ? 45 : 0); if (!best || c < best.c) best = { c, w, l: b.l }; } } if (best && best.c < (have ? 110 : 260)) return best; }
  let t = null; if (have) for (const o of others) { if (o.q.down) continue; const b = bestWay(r, o.q, P.topSpeed), c = b.t * (o.j === BT.lead ? .75 : 1) * (o.j === r.after ? .8 : 1); if (!t || c < t.c) t = { c, w: b.w, j: o.j, q: o.q }; } if (!t) return { w: r.way }; r.after = t.j; const d = Math.abs(ahead(t.q.s - k.s)); return { w: d < 14 ? r.way : t.w, l: d < 70 && d > 12 ? clamp(t.q.l, -10, 10) : undefined };
}
/* where will they be when it lands? Throw when that is where it would land */
function bombAim(r, i, others, inp) {
  if (!BT.bombs[i] || frame < (r.bombT || 0) || !k.grounded || k.spin || k.wob || k.about) return; const v = k.speed * .01, vx = Math.sin(k.dir) * v, vz = Math.cos(k.dir) * v;
  for (const o of others) { const q = o.q; if (q.down || q.safe2 > 0 || Math.random() > .05 + .06 * r.c.nerve) continue; const ux = Math.sin(q.dir) * q.speed * .01, uz = Math.cos(q.dir) * q.speed * .01;
    for (const way of [0, 1]) { const [push, up] = THROW[way], T = (up + Math.sqrt(up * up + 2 * BOMB.drop * Math.max(.2, 1.2 + k.y - q.y))) / BOMB.drop, x = q.x + (ux - vx) * T - k.x, z = q.z + (uz - vz) * T - k.z, off = wrap(Math.atan2(x, z) - k.yaw); if (Math.abs(off) < .4 && Math.abs(Math.hypot(x, z) - push * T - .9) < 3) { r.bombT = frame + 140 + Math.random() * 220; throwBomb(way, off + (Math.random() - .5) * (.62 - .25 * r.c.nerve)); return; } }
    const t = toward(q), come = -((q.x - k.x) * (ux - vx * .1) + (q.z - k.z) * (uz - vz * .1)) / Math.max(1, t.d), due = t.d / Math.max(.01, come); if (Math.abs(wrap(t.e + Math.PI)) < .3 && t.d > 4 && t.d < 45 && due > 24 && due < 84) { r.bombT = frame + 70 + Math.random() * 120; throwBomb(-1, (Math.random() - .5) * .2); return; } } void inp;
}
