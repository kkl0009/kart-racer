'use strict';
/* ================================================================
   KICKS  boot a racer off their vehicle when they are alongside.
   A kick goes out on the side the nearest racer is on. If the boot
   arrives while they are still in reach, they come off: the rider is
   thrown clear, tumbles and slides, while the vehicle rolls on without
   them. Then they pick themselves up and are put back on.
   Racers can do it to each other, and to you.
   ================================================================ */
const KICK = { dur: 30, from: 8, to: 14, wait: 26, side: 2.45, along: 1.75, off: 150, safe: 210 };      // frames, and metres. off = how long a fall costs, safe = how long after one you cannot be kicked again
/* the kick itself, for each side: knee up, boot out, back again. Written like the clips in acting.js */
const kickClip = (tuck, out, up, lean, rock) => ({ dur: KICK.dur, keys: [[.17, { hips: [-.13, up * .5, -.02], fL: tuck, tor: [.2, -.1, lean * .55], head: [-.1, .75, 0], veh: [0, 0, rock * .7] }], [.27, { hips: [.03, up * 1.1, .02], fL: out, tor: [-.06, .22, lean * 1.2], head: [0, 1.05, -lean * .6], veh: [0, 0, -rock] }], [.5, { hips: [.01, up, 0], tor: [-.03, .18, lean * 1.1] }], [.74, { hips: [-.04, up * .4, 0], fL: tuck, tor: [.08, 0, lean * .35], head: [0, .4, 0], veh: [0, 0, rock * .35] }]] });
const KICKS = Object.fromEntries(Object.entries({
  kart: kickClip([.3, .3, .3], [.93, .34, .12], .18, .42, .035), bike: kickClip([.36, -.16, .22], [.96, .02, .06], .06, .42, .1), pit: kickClip([.36, -.12, .22], [.95, .06, .06], .06, .42, .11),
  trike: kickClip([.38, -.1, .24], [.96, .04, .08], .08, .4, .06), quad: kickClip([.42, -.06, .22], [.97, .1, .06], .1, .42, .05), buggy: kickClip([.26, .3, .34], [.92, .52, .1], .12, .34, .025),
}).map(([v, c]) => {
  const flip = (q, p) => { if (p[0] === 'f') return [-q[0], q[1], q[2]]; return p === 'hips' ? [-q[0], q[1], q[2]] : [q[0], -q[1], -q[2]]; }, right = { dur: c.dur, keys: c.keys.map(([u, q]) => [u, Object.fromEntries(Object.entries(q).map(([p, n]) => [p === 'fL' ? 'fR' : p, flip(n, p)]))]) };
  for (const d of [c, right]) { let was = {}; d.keys = [[0, {}], ...d.keys.map(([u, q]) => [u, was = { ...was, ...q }]), [1, {}]]; d.parts = Object.keys(was); } return [v, { left: c, right }];
}));
const everyone = () => [me, ...racers.map(r => r.k), ...people()], nameOf = q => q.label || (q.peer ? q.name : racers.find(r => r.k === q)?.c.name || 'You');
const steady = q => !q.gone && !q.down && !q.out && !q.glide && !q.pipe && !(q.safe2 > 0);
/* where someone is, seen from whoever is k: metres to the left and ahead */
function beside(q) { const dx = q.x - k.x, dz = q.z - k.z, s = Math.sin(k.yaw), c = Math.cos(k.yaw); return { left: dx * c - dz * s, ahead: dx * s + dz * c, up: q.y - k.y }; }
function kickable(slack = 1) {                              // the nearest racer a boot could reach
  let best = null, d = 9; for (const q of everyone()) { if (q === k || !steady(q)) continue; const b = beside(q); if (Math.abs(b.up) > 1.1 || Math.abs(b.left) > KICK.side * slack || Math.abs(b.left) < .35 || Math.abs(b.ahead) > KICK.along * slack) continue; const n = Math.hypot(b.left, b.ahead); if (n < d) { d = n; best = { q, ...b }; } } return best;
}
const canKick = () => !TRIAL.on && !(k.kickWait > 0) && !k.down && !k.out && !k.spin && !k.trick && !k.glide && !k.pipe && !k.wob && (k.grounded || k.air < 16);
function kick(want) {
  if (!canKick()) return; const t = kickable(1.5), side = t ? (t.left > 0 ? 'left' : 'right') : want || 'right';
  keepSound('swing'); startAct('K:' + side, KICK.dur); k.kickWait = KICK.dur + KICK.wait; k.cheer = null; k.landed = false; k.mark = kickable()?.q || null; endWheelie(10); heard(k, (v, pan) => hitShot('swing', .5 * v, .95 + Math.random() * .1, .05, pan)); rumble(60, .1, .3);
}
function stepKick() {                                       // once a frame for whoever is k
  if (k.kickWait > 0) k.kickWait--; if (k.safe2 > 0) k.safe2--; if (k.down) stepDown();
  const a = k.act; if (!a || a.id[0] !== 'K' || k.landed || a.t < KICK.from || a.t > KICK.to) return;
  let t = k.mark && steady(k.mark) ? { q: k.mark, ...beside(k.mark) } : null; if (!t || Math.abs(t.left) > KICK.side * 1.45 || Math.abs(t.ahead) > KICK.along * 1.6 || Math.abs(t.up) > 1.4) t = kickable();      // whoever was in reach when it began gets a little less room to escape
  if (!t || (t.left > 0) !== (a.id === 'K:left')) return;
  k.landed = true; if (k.stat && !k.stat.done) k.stat.kicks++; link('kick', 150, 'Kick'); const s = t.left > 0 ? 1 : -1; k.kx -= Math.cos(k.yaw) * s * .035; k.kz += Math.sin(k.yaw) * s * .035; k.suspV += .03;  knockOff(t.q, k);
}
function knockOff(q, by) {
  if (q.far) tellKick(q, by); const dx = q.x - by.x, dz = q.z - by.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, v = q.speed * .01, v0 = q.v || racers.find(r => r.k === q)?.v || vidOfMe(), h = SEATS[v0].hips, s = Math.sin(q.yaw), c = Math.cos(q.yaw);
  const sd = nx * c - nz * s > 0 ? 1 : -1;                  // which way they go over: + is their left
  Object.assign(q, { act: null, cheer: null, trick: null, drift: 0, charge: 0, charge2: 0, charge3: 0, wheelie: 0, glide: 0, armed: false, spin: 0, oiled: 0, wob: 0, swing: null, stand: 0, kickWait: 0 }); for (const n in q.boost) q.boost[n] = 0;
  q.kx += nx * .075; q.kz += nz * .075; q.swing = { n: 9, d: sd * .16 / 9 }; q.suspV += .05; q.speed *= .98;      // the blow shoves the vehicle too, and knocks its nose aside
  const m = { x: q.x + s * h[1] + nx * .3, y: q.y + h[0], z: q.z + c * h[1] + nz * .3 };
  q.down = { t: 0, sd, by, ...m, px: m.x, py: m.y, pz: m.z, vx: Math.sin(q.dir) * v * .86 + nx * .085, vy: .06, vz: Math.cos(q.dir) * v * .86 + nz * .085, yaw: q.yaw, pyaw: q.yaw, face: Math.atan2(Math.sin(q.dir) * v + nx * .03, Math.cos(q.dir) * v + nz * .03), ang: 0, pang: 0, rate: .1 + v * .13, rest: false, roll: q.speed, tip: 0, ptip: 0 };
  const hx = m.x - nx * .4, hz = m.z - nz * .4, cs = Math.sin(q.dir) * q.speed * .4, cc = Math.cos(q.dir) * q.speed * .4;
  burst(hx, m.y + .3, hz, 0xffffff, 2.6, 9, cs, 0, cc); burst(hx, m.y + .3, hz, 0xffb43a, 1.7, 16, cs, 0, cc); for (let i = 0; i < 16; i++) spark(hx, m.y + .25, hz, nx * 9 + cs, nz * 9 + cc, i % 3 ? 0xffd21f : 0xffffff, 1.05, 1.2); for (let i = 0; i < 5; i++) puff(hx + (Math.random() - .5) * .6, m.y + .2, hz + (Math.random() - .5) * .6, 0xe0dacd, 1.1);
  heard(q, (v, pan) => { hitShot('smack' + (Math.random() * 3 | 0), 1.25 * v, .94 + Math.random() * .12, 0, pan); shotLoud('knock', .4 * v, .6); const w = voiceOf(q); grunt(w.body, 1.35 * v, w.pitch, .045, pan); });
  if (BT.on && !by.boom && boss()) { const i = slotOf(by), j = slotOf(q); if (isIt(i) && !isIt(j)) touch(i, j); }
  const was = quiet; quiet = false; mine1(q, () => { rumble(480, 1, 1); note((by.boom ? 'Blown up by ' : 'Kicked off by ') + nameOf(by), '#ffb59a'); if (q === me) jolt(1, -nx, -nz); }); mine1(by, () => { rumble(260, 1, .7); note('Kicked off ' + nameOf(q), '#d6ff2b'); if (by === me) jolt(.7, nx, nz); }); quiet = was;
}
/* ---- weight: a beat of stillness, then slow motion that runs back up to speed, and a knock to the camera ---- */
const HIT = { t: 9, hold: 0, len: 0, amp: 0, x: 0, z: 0 };
function jolt(power, x, z) { Object.assign(HIT, { t: 0, hold: .055 + .035 * power, len: .2 + .16 * power, amp: calm ? 0 : power, x, z }); }
function hitPace(dt) { if (HIT.t > HIT.hold + HIT.len) return 1; HIT.t += dt; if (inHeat() || net.ghosts.size || splitOn()) return 1; const u = (HIT.t - HIT.hold) / HIT.len; return u <= 0 ? .03 : u >= 1 ? 1 : lerp(.3, 1, u * u); }      // how fast time runs right now. dt in seconds
function shakeCam() {
  const u = HIT.t / .5; if (!HIT.amp || u >= 1) return; const a = HIT.amp * (1 - u) ** 2, w = HIT.t * 60; cam.position.x += HIT.x * a * .2 * Math.cos(w * .55) + Math.sin(w * 1.9) * a * .05; cam.position.z += HIT.z * a * .2 * Math.cos(w * .55) + Math.sin(w * 2.3 + 1) * a * .05; cam.position.y += Math.sin(w * 1.7 + 2) * a * .085;
  cam.rotateZ(Math.sin(w * .8 + .6) * a * .035); cam.fov *= 1 - .085 * a;
}
/* ---- who hears what, and whose voice it is ---- */
const shotLoud = (id, vol, rate) => { if (!quiet && ac?.state === 'running') shot(id, vol, rate); };
function heard(q, f) { if (RACE.phase === 'photo') return; const o = nearestSeat(q), dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz); if (d > 55) return; const was = quiet, a = Math.atan2(dx, dz) - camS.yaw; quiet = false; f((1 - d / 55) ** 1.5, d < 1 || splitOn() ? 0 : -Math.sin(a) * .6); quiet = was; }
function voiceOf(q) { if (q.peer) return { body: q.body, pitch: 1 }; const r = racers.find(r => r.k === q); return r ? { body: r.c.body, pitch: r.c.voice || 1 } : { body: outfit.body, pitch: 1 }; }
const vidOfMe = () => k === me ? vid : meVid; let meVid = vid;      // while a racer is being driven, vid is theirs
const TWO = { bike: 1, pit: 1 };
/* The fall. The rider is a body of their own now, rolling to a stop, and then on their feet again. */
function stepDown() {
  const d = k.down; d.t++; d.px = d.x; d.py = d.y; d.pz = d.z; d.pang = d.ang; d.pyaw = d.yaw; d.ptip = d.tip;
  const g = ground(d.x + d.vx, d.z + d.vz), low = g.h + .17, sp = Math.hypot(d.vx, d.vz); d.vy -= .0044; d.y += d.vy; if (d.t > 9) { d.vx *= .974; d.vz *= .974; }
  if (g.l > WALL - .5 || g.l < .5 - inWall(g.s) || (g.h - d.y > .5 && !g.pipe)) { d.vx *= -.25; d.vz *= -.25; } else { d.x += d.vx; d.z += d.vz; }
  if (d.y <= low) {
    if (d.vy < -.02 && !g.pit) { for (let i = 0; i < 5; i++) puff(d.x + Math.random() - .5, low, d.z + Math.random() - .5, surfDust(g.surf), .9); heard(d, (v, pan) => { const f = clamp(-d.vy / .06, .3, 1); hitShot('thud' + (d.t & 1), 1.05 * f * v, .92 + Math.random() * .16, 0, pan); if (!d.said && f > .5 && Math.random() < .6) { d.said = true; const w = voiceOf(k); grunt(w.body, .6 * v, w.pitch * .95, .03, pan); } if (k === me) { rumble(120, .7 * f, .4); if (HIT.t > .5 && !calm) Object.assign(HIT, { t: .12, hold: 0, len: 0, amp: .4 * f, x: 0, z: 0 }); } }); }
    d.y = low; d.vy = d.vy < -.022 ? d.vy * -.38 : 0; d.vx *= .9; d.vz *= .9; if (sp > .12 && d.t % 4 === 0) puff(d.x, low, d.z, surfDust(g.surf), .7);
  }
  if (d.t < 84) {                                           // head over heels, slower and slower, until flat on their back
    const roll = clamp(sp / .42, 0, .3); d.rate += ((d.y <= low + .02 ? roll : d.rate) - d.rate) * .12;
    if (!d.rest && sp < .09 && d.y <= low + .02) { d.rest = true; d.flat = Math.ceil((d.ang + Math.PI / 2 - .5) / (Math.PI * 2)) * Math.PI * 2 - Math.PI / 2; }
    if (d.rest) d.ang += (d.flat - d.ang) * .14; else d.ang += d.rate; d.yaw += wrap(d.face - d.yaw) * .12;
  } else { d.flat ??= Math.ceil((d.ang + Math.PI / 2 - .5) / (Math.PI * 2)) * Math.PI * 2 - Math.PI / 2; d.vx *= .85; d.vz *= .85; d.up = smooth((d.t - 92) / 20); d.ang += (lerp(d.flat, d.flat + Math.PI / 2, d.up) - d.ang) * .3; if (d.t > 100) d.yaw += wrap(Math.atan2(d.by.x - d.x, d.by.z - d.z) - d.yaw) * .1; }      // up, and turning to see who it was
  /* the vehicle, on its own */
  if (k.out) return; if (d.t < 62 && d.roll > 0) { d.roll *= .984; if (k.speed < d.roll * .6) d.roll = 0; else k.speed = Math.max(k.speed, d.roll); }      // it runs on ahead even through sand, unless it has hit something
  if (d.tip > .7) k.speed *= .975; d.tip = TWO[vid] ? smooth((d.t - 20) / 24) : 0;
  if (d.tip > .8 && k.grounded && k.speed > 12) { const s = Math.sin(k.yaw), c = Math.cos(k.yaw); if (d.t % 2) spark(k.x + c * d.sd * .7, k.y + .1, k.z - s * d.sd * .7, Math.sin(k.dir) * k.speed * .4, Math.cos(k.dir) * k.speed * .4, d.t % 4 ? 0xffd21f : 0xfff2cf, .7); }
  if (d.t >= KICK.off) remount();
}
const surfDust = s => ({ grass: 0x9fb866, sand: 0xe6c68c, mud: 0x6b4527, snow: 0xffffff, ice: 0xe6f8ff, shallow: 0xd6f0f7, mat: 0xc9ab80 })[s] || 0xe0dacd;
const coasting = () => ({ ...IDLE, stick: Math.sin(k.down.t * .07) * .12 + k.down.sd * -.05 });      // nobody is holding the bars
function remount() {
  const nos = k.nos, s = k.s, l = k.l, keep = k.npc, i = BT.on && BT.kind !== 'bomb' ? slotOf(k) : -1, by = i >= 0 && k.down?.by ? slotOf(k.down.by) : -1;
  if (i >= 0 && by >= 0 && isIt(i) && !isIt(by)) { resetKart(N - 16, (i % 3 - 1) * 5); k.pen = 185; note('Back to the start', '#ffb59a'); } else { const l1 = clamp(l, -8, 8), p = place(s, l1), g = ground(p.x, p.z); resetKart(s, g.pit || g.zone || g.feat ? clearSpot(s) : l1); }
  k.npc = keep; k.nos = nos; k.guard = 50; k.safe2 = KICK.safe; k.kickWait = 0; if (!quiet) snapCam(); for (let i = 0; i < 6; i++) puff(k.x + Math.random() - .5, k.y + .4, k.z + Math.random() - .5, 0xf2ece0, 1.1);
}
/* ---- drawing a rider who is not on anything ---- */
const downAt = (d, al) => ({ x: lerp(d.px, d.x, al), y: lerp(d.py, d.y, al), z: lerp(d.pz, d.z, al), yaw: d.pyaw + wrap(d.yaw - d.pyaw) * al, ang: lerp(d.pang, d.ang, al), t: d.t + al, up: d.up || 0 });
function seatRider(m) { const r = m.driver.root; if (r.parent !== m.body) { m.body.add(r); r.position.set(0, 0, 0); r.quaternion.identity(); } }
function throwRider(m, d, al) {
  const r = m.driver.root, w = downAt(d, al), t = w.t; if (r.parent !== scene) scene.add(r);
  const fold = (1 - smooth((t - 5) / 12)) * smooth(t / 2), flail = smooth((t - 5) / 9) * (1 - smooth((t - 44) / 24)), up = w.up, a = t * .42, mad = smooth((t - 112) / 8), out = 1 - up, S = Math.sin(a), C2 = Math.cos(a), tuck = flail * .55;
  /* a figure standing with its hips a metre up. Lying down is the same figure, turned over */
  const p = { hips: [0, 1, 0], tor: [.12 * up + tuck * .8 + .55 * fold, 0, .12 * mad * Math.sin(t * .3) - d.sd * .75 * fold], head: [-.05 + tuck * .5, 0, 0], wing: [0], finger: [0, 0],
    hL: [lerp(.55, .3, up) + .1 * S * flail, lerp(1.35, 1.02, up) + .28 * S * flail, .08 + .25 * C2 * flail + .1 * up], hR: [-lerp(.55, .3, up) + .1 * C2 * flail, lerp(1.35, 1.02, up) - .28 * C2 * flail, .08 + .25 * S * flail + .1 * up],
    fL: [lerp(.24, .15, up), .17 + tuck * .62 + .16 * S * flail, .04 + tuck * .7], fR: [-lerp(.24, .15, up), .17 + tuck * .62 - .16 * S * flail, .04 + tuck * .7] };
  if (fold > 0) { for (const [n, z] of [['hL', 1], ['hR', -1]]) p[n] = p[n].map((a, i) => lerp(a, [-d.sd * .3 + z * .16, 1.28, .5][i], fold)); for (const [n, z] of [['fL', 1], ['fR', -1]]) p[n] = p[n].map((a, i) => lerp(a, [-d.sd * .38 + z * .16, .42, .36][i], fold)); p.head[0] += .35 * fold; }      // bent double round the boot, arms and legs left behind
  if (up > 0 && up < 1) { const q = Math.sin(up * Math.PI); p.hips[1] -= .34 * q; p.tor[0] += .5 * q; p.fL[2] += .22 * q; p.fR[2] += .1 * q; p.hL[1] -= .3 * q; }      // pushing up off a knee
  if (mad > 0) { p.hR = [lerp(p.hR[0], -.33, mad), lerp(p.hR[1], 1.95 + .09 * Math.sin(t * .62), mad), lerp(p.hR[2], .18 + .06 * Math.cos(t * .62), mad)]; p.head[0] -= .15 * mad; }
  r.quaternion.setFromEuler(new THREE.Euler(w.ang, w.yaw, 0, 'YXZ')); const lift = up * .77, h = V(0, p.hips[1] + (up > 0 && up < 1 ? .34 * Math.sin(up * Math.PI) : 0), 0).applyQuaternion(r.quaternion);
  r.position.set(w.x - h.x, w.y + lift - h.y, w.z - h.z); m.driver.apply(p, flail * .7);
}
function toppled(m, d, al) {                                // a bike with nobody on it ends up on its side
  const q = lerp(d.ptip, d.tip, al); if (q <= 0) return; m.root.rotation.z -= d.sd * 1.28 * q; m.root.position.y += .22 * q;
}
