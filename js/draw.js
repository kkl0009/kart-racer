'use strict';
/* render state is blended between the last two physics steps */
const SNAP = ['x', 'y', 'z', 'yaw', 'dir', 'pitch', 'roll', 'vis', 'squash', 'slip', 'lean', 'wrot', 'open', 'sink', 'susp', 'wall'], CS = ['yaw', 'ky', 'fov', 'oy', 'op'];
let heatUp = 0, lastFire = 'mini1'; let A = {}, CA = {}; const snap = () => { for (const q of SNAP) A[q] = k[q]; for (const q of CS) CA[q] = camS[q]; if (typeof racers !== 'undefined') for (const r of racers) if (!r.k.far) { r.prev = r.cur; if (r.mate) Object.assign(r.CA, r.cam); } }; snapCam(); snap();
let spinA = 0, wheelA = 0, lean = 0, bank = 0, far = 0, t0 = 0, lookB = 0, airUp = 0, stillB = 0;
/* Poses a vehicle and its rider from a small state, so other players' ghosts move exactly as you do. */
function poseVehicle(m, vehicle, s, T, al) {
  // trick poses
  m.root.rotation.set(0, 0, 0); m.root.position.set(0, 0, 0); s.wing?.quaternion.identity(); const px = T?.gl ? SEATS[vehicle].hips[0] + 2.2 : .6; let armUp = 0;
  if (T && !T.id) {
    const e = smooth((T.t + al) / T.dur), a = e * Math.PI * 2; armUp = Math.sin(e * Math.PI);
    if (T.side) { m.root.rotation.z = a * T.side; m.root.position.set(px * Math.sin(a) * T.side, px * (1 - Math.cos(a)), 0); }          // turn about the middle, not the wheels
    else { const d = T.dir === 'up' ? 1 : -1; m.root.rotation.x = a * d; m.root.position.set(0, px * (1 - Math.cos(a)), -px * Math.sin(a) * d); }
    if (T.gl) armUp = 0;
  }
  // the rider: seated pose plus steering, blended into a trick pose
  const pose = JSON.parse(JSON.stringify(m.driver.base)), bikeish = !m.sway || m.springs || m.astride;
  pose.tor[0] += (s.boost ? -.12 : 0) + armUp * .3 + Math.max(0, s.susp) * (m.springs ? 2.4 : 0); pose.tor[1] -= s.turn * .12; pose.tor[2] += s.turn * (m.springs ? .29 : .13) + (s.drift ? s.drift * (m.springs ? .2 : .1) : 0);
  pose.hips[1] -= Math.max(0, s.susp) * (m.springs ? .5 : 0); pose.head[1] -= s.turn * .35; pose.head[2] -= s.turn * .08;
  for (const [q, sd] of [['hL', 1], ['hR', -1]]) if (bikeish) pose[q][2] += s.turn * .3 * pose[q][0]; else pose[q][1] += sd * s.turn * .06;
  if (s.wrot > .01 && !T) { const q = s.wrot; pose.tor[0] -= q * .55; pose.hips[2] -= q * .22; pose.hips[1] += q * .06; pose.head[0] += q * .5; }       // weight back in a wheelie
  const H = pose.hips, caged = vehicle === 'buggy', ease = (q, sd, to, w) => { const n = 'h' + (sd > 0 ? 'L' : 'R'); pose[n] = pose[n].map((a, i) => lerp(a, to[i], w)); };
  if (s.up > .01) { const q = s.up; if (bikeish) { H[1] += .13 * q; H[2] -= .06 * q; pose.tor[0] += .16 * q; pose.head[0] -= .16 * q; } }                    // up on the pegs in the air
  if (s.dip > .01) { const q = Math.min(1, s.dip * 1.9); H[1] -= (bikeish ? .13 : .03) * q; pose.tor[0] += (bikeish ? .3 : .14) * q; pose.head[0] += .1 * q; }           // knees and elbows take the landing
  if (s.open > .3) { const q = smooth((s.open - .3) / .6), y = H[1] + (caged ? .84 : .9), p = d => .32 * Math.max(0, d); pose.tor[0] *= 1 - q * .75; pose.head[0] = pose.head[0] * (1 - q) - .08 * q; ease(0, 1, [.29, y - p(-s.turn), H[2] + .06], q); ease(0, -1, [-.29, y - p(s.turn), H[2] + .06], q); }      // hands on the toggles
  if (s.look > .01) { const q = smooth(s.look); pose.tor[1] -= .98 * q; pose.tor[2] += .12 * q; pose.head[1] -= 1.3 * q; pose.head[0] = lerp(pose.head[0], .02, q); ease(0, -1, caged ? [-.2, H[1] + .5, H[2] - .16] : bikeish ? [-.3, H[1] + .06, H[2] - .34] : [-.36, H[1] + .16, H[2] - .3], q); }      // backing up: over the right shoulder, one hand off
  const tip = actPose(m, vehicle, pose, s, !!T);            // waiting, raging, panicking, taunting: see acting.js
  if (!T) m.root.rotation.set(...tip, 'YXZ'); else m.root.rotation.order = 'XYZ';
  if (s.cheer && !s.act) {
    const { u, kind } = s.cheer, q = smooth(u / .16) * smooth((1 - u) / .22), b = Math.sin(u * Math.PI * 7), x = caged ? .7 : 1, lift = kind && bikeish ? .15 * q : 0; H[1] += lift; const y = H[1], z = H[2];
    if (kind === 0) { ease(0, -1, [-.27 * x, y + .86 + .16 * b, z + .14], q); pose.tor[1] += .16 * q; pose.head[0] -= .12 * q; }                                      // fist pump
    else if (kind === 1) { ease(0, 1, [.4 * x, y + 1.0 + .06 * b, z], q); ease(0, -1, [-.4 * x, y + 1.0 - .06 * b, z], q); pose.tor[0] -= (pose.tor[0] + .1) * q; pose.head[0] = lerp(pose.head[0], -.28, q); pose.tor[2] += .1 * b * q; }          // both arms up
    else if (kind === 2) { ease(0, 1, [.16 * x, y + 1.06, z + .16], q); ease(0, -1, [-.05, y + .4, z + .26 + .05 * b], q); pose.tor[0] -= (pose.tor[0] + .04) * q; pose.head[0] = lerp(pose.head[0], -.34, q); }                       // point at the sky, thump the chest
    else if (kind === 3) { ease(0, 1, [.62, y + (caged ? .62 : .74) + .05 * b, z + .14 + .13 * b], q); pose.head[1] += .55 * q; pose.tor[2] -= .1 * q; }                                                     // wave to the crowd
    else { ease(0, -1, [-.3 * x + .16 * Math.sin(u * 26) * x, y + 1.02, z + .02 + .12 * Math.cos(u * 26)], q); pose.head[0] = lerp(pose.head[0], -.2, q); pose.tor[0] -= pose.tor[0] * .6 * q; }                          // lasso
  }
  m.carry = (m.carry || 0) + ((m.bombs ? 1 : 0) - (m.carry || 0)) * .2; { const toss = s.act?.id[0] === 'B' ? s.act : null; if (!T && (m.carry > .02 || toss)) bombArm(pose, toss, m.carry, caged); m.tossing = !!toss && toss.u < .8; }
  m.driver.root.quaternion.identity(); m.driver.root.position.set(0, 0, 0); let W = 0;
  if (T?.id) {
    const tr = (T.gl ? GLIDES : TRICKS)[vehicle][T.g][T.dir], u = clamp((T.t + al) / T.dur, 0, 1), ramp = tr.path.length ? .36 : .3, e = smooth(tr.free ? (u - .2) / .6 : u); W = smooth(u / ramp) * smooth((1 - u) / ramp);
    for (const q in pose) if (tr.path.length) pose[q] = along([pose[q], ...tr.path.map((p, i, l) => p[q] || pose[q].map((n, j) => lerp(n, (tr[q] || pose[q])[j], (i + 1) / (l.length + 1)))), tr[q] || pose[q]], ramp ? 1 - Math.acos(clamp(2 * W - 1, -1, 1)) / Math.PI : 0); else if (tr[q]) pose[q] = pose[q].map((n, i) => lerp(n, tr[q][i], W));
    const w = tr.veh || [0, 0, 0], sp = tr.spin || [0, 0, 0], piv = V(0, .62, 0), full = i => w[i] * W + sp[i] * Math.PI * 2 * e;
    if (T.gl) {                                             // the vehicle swings from the risers, or everything turns about a point up the lines
      const Qe = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), h = SEATS[vehicle].hips, top = V(0, h[0] + .98, h[1]), hang = tr.free ? V(0, .62, 0) : top, mid = V(0, h[0] + 2.2, h[1]), qv = Qe(full(0), full(1), full(2)), wh = tr.whole || [0, 0, 0], bk = tr.bank || [0, 0, 0], qw = Qe(wh[0] * 6.2832 * e, wh[1] * 6.2832 * e, wh[2] * 6.2832 * e).multiply(Qe(bk[0] * W, bk[1] * W, bk[2] * W)), back = qv.clone().invert();
      m.root.quaternion.copy(qw).multiply(qv); m.root.position.copy(hang).sub(hang.clone().applyQuaternion(qv)).sub(mid).applyQuaternion(qw).add(mid); s.wing?.quaternion.copy(back); if (tr.free) { m.driver.root.quaternion.copy(back); m.driver.root.position.copy(m.root.position).negate().applyQuaternion(back); s.wing?.position.copy(top).sub(m.root.position).applyQuaternion(back); }      // it spins on its own axle while you and the wing stay put
    } else {
    m.root.quaternion.setFromEuler(new THREE.Euler(full(0), full(1), full(2), 'YXZ')); if (T.from) { const q = 1 - smooth(u / .35); m.root.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(T.from[0] * q, 0, T.from[2] * q))); } m.root.position.copy(piv).sub(piv.clone().applyQuaternion(m.root.quaternion));
    if (tr.free) { const inv = m.root.quaternion.clone().invert(); m.driver.root.quaternion.copy(inv); m.driver.root.position.copy(m.root.position).negate().applyQuaternion(inv); }
    }
  }
  if (s.wob) { const q = s.wob / 48; s.tilt.rotation.z += Math.sin(s.wob * .55) * .3 * q; s.tilt.rotation.x += Math.sin(s.wob * .4) * .1 * q; pose.tor[2] += Math.sin(s.wob * .55 + 1) * .5 * q; pose.tor[0] += .4 * q; }
  if (s.down) { toppled(m, s.down, s.al ?? 1); throwRider(m, s.down, s.al ?? 1); return; } seatRider(m);
  m.driver.apply(pose, W); m.hand = pose.hR;
}
/* one arm up with a bomb in it, and the throw: over the top, or a flick back over the shoulder */
function bombArm(pose, toss, w, caged) {
  const H = pose.hips, x = caged ? .7 : .36, y = H[1] + (caged ? .55 : .9), z = H[2], hold = [-x, y, z + (caged ? .12 : .04)]; let to = hold, q = w, tw = -.18 * w, lean = 0;
  if (toss) { const u = toss.u, go = smooth(u / .28), home = smooth((u - .55) / .45), end = toss.id === 'B:f' ? (caged ? [-.66, y + .05, z + .5] : [-.16, y - .12, z + .74]) : [-x * .8, y - .1, z - .62]; q = 1; to = hold.map((n, i) => lerp(lerp(n, end[i], go), n, home)); if (!w) q = 1 - home; const k1 = go * (1 - home); tw = (toss.id === 'B:f' ? .55 : -.7) * k1 - .18 * (1 - k1); lean = (toss.id === 'B:f' ? .3 : -.22) * k1; }
  pose.hR = pose.hR.map((n, i) => lerp(n, to[i], q)); pose.tor[1] += tw; pose.tor[0] += lean; pose.head[1] -= tw * .7;
}
/* the chase camera, for whoever is k. v = where they are drawn, CA = where the camera was a step ago */
function aimCam(v, steep, CA, al, dt) {
    const y = CA.yaw + wrap(camS.yaw - CA.yaw) * al + (camS.back ? Math.PI : 0) + lerp(CA.oy, camS.oy, al), op = lerp(CA.op, camS.op, al), look = smooth(Math.hypot(wrap(lerp(CA.oy, camS.oy, al)), op) * 2.5), ky = lerp(CA.ky, camS.ky, al), sx = Math.sin(y), cz = Math.cos(y);
    far += ((k.glide ? 1 : 0) - far) * Math.min(1, dt * 3); const cd = P.camDist * (1 + far * .55), ch = P.camHeight - far * .15;
    let cx = v.x - sx * cd, cy = ky + ch, czz = v.z - cz * cd; if (steep) { const q = 2.6 * smooth(v.wall); cx -= k.wv.nx * q; czz -= k.wv.nz * q; } cy = Math.max(cy, ground(cx, czz).h + .8, k.out ? roadY(k.s) * (k.out === 'pit' ? 1 : 0) + 1.2 : -99);
    let ax = v.x + sx * 2.2, ay = lerp(ky, v.y, .45) + (k.down ? .8 : 1) + far * .55, az = v.z + cz * 2.2;
    if (look > 0) { const ty = v.y + .95 + far * 1.3, el = clamp(Math.atan2(ch - .95, cd) + op, -.5, 1.45), R = Math.hypot(cd, ch - .95), qx = v.x - sx * R * Math.cos(el), qz = v.z - cz * R * Math.cos(el), qy = Math.max(ty + R * Math.sin(el), ground(qx, qz).h + .3); cx = lerp(cx, qx, look); cy = lerp(cy, qy, look); czz = lerp(czz, qz, look); ax = lerp(ax, v.x, look); ay = lerp(ay, ty, look); az = lerp(az, v.z, look); }
    const fell = k.out === 'pit' ? smooth(k.outT / 30) : 0; if (fell) { ax = lerp(ax, v.x, fell); ay = lerp(ay, v.y + 1.1, fell); az = lerp(az, v.z, fell); }      // watch them go
    cam.position.set(cx, cy, czz); cam.lookAt(ax, ay, az);
    cam.fov = lerp(CA.fov, camS.fov, al) * (cam.aspect < 1 ? 1.25 : 1) * (1 - fell * .3 * smooth(k.outT / 80));
}
function draw(al, now, dt) {
  cam.aspect = innerWidth / innerHeight; { const vs = views(); if (vs && vs.length > 2) cam.aspect = innerWidth / innerHeight; else if (vs) cam.aspect *= 2; }
  const v = {}; for (const q of SNAP) v[q] = q === 'yaw' || q === 'dir' ? A[q] + wrap(k[q] - A[q]) * al : lerp(A[q], k[q], al);
  v.turn = v.vis;
  if (Math.hypot(k.x - A.x, k.z - A.z) > 5) { v.x = k.x; v.y = k.y; v.z = k.z; }
  rig.position.set(v.x, v.y + .03 - v.sink * (k.grounded ? 1 : 0), v.z); rig.rotation.set(0, v.yaw + (k.spin ? (k.oiled ? k.spin / P.oilT * Math.PI * 4 : k.spin * .22) : 0), 0);
  tilt.rotation.set(v.pitch, 0, v.roll, 'YXZ'); leaning.rotation.z = v.lean * kart.lean; lifter.rotation.x = -v.wrot;
  const steep = v.wall > .01 && k.wv; att = null; if (steep) { tilt.quaternion.copy(wallTilt(v.yaw, v.wall, k.wv)); att = { yaw: wq.e.y, pitch: wq.e.x, roll: wq.e.z }; }
  bank += ((k.glide ? v.turn * (kart.lean > .5 ? .16 : .42) : 0) - bank) * Math.min(1, dt * 5); tilt.rotation.z += bank;
  flyWing(glider, SEATS[vid].hips, v.open, v.turn, now);
  const run = mode === 'race' || mode === 'count';
  lean += (((k.drift ? -k.drift * .07 : 0) - v.turn * .05) * -1 - lean) * Math.min(1, dt * 10);
  const shake = run ? Math.sin(now * .09) * .006 * (1 + (k.revving ? 1.5 : 0)) + (k.grounded ? (ALL[k.surf]?.rough || 0) * Math.min(1, Math.abs(k.speed) / 60) * .035 * Math.sin(now * .061) * Math.sin(now * .037 + 1) : 0) : 0;
  { const go = (a, on, r) => a + ((on ? 1 : 0) - a) * Math.min(1, dt * r); lookB = go(lookB, run && k.speed < -1, 6); stillB = go(stillB, k.grounded && Math.abs(k.speed) < 1.5 && !k.spin && !k.out && !k.trick, Math.abs(k.speed) < 1.5 ? 4 : 9); airUp = go(airUp, !k.grounded && k.air > 10 && !k.glide && !k.trick, 7); }
  kart.rubber.color.set(0x1e2423).lerp(C.set(k.coatC || 0), k.coat * .75);
  kart.body.rotation.z = lean * kart.sway; kart.body.position.y = -v.squash * .16 + shake; if (kart.springs) { kart.body.position.y -= v.susp; kart.springs.forEach(q => { q.scale.y = 1 - v.susp * 2.2; q.position.y = .55 - v.susp * .5; }); }
  kart.body.scale.set(1 + v.squash * .12, 1 - v.squash * .22, 1 + v.squash * .08);
  poseVehicle(kart, vid, { turn: v.turn, drift: k.drift, susp: v.susp, wrot: v.wrot, boost: k.boost.pad || k.boost.trick || k.boost.nitro > 0, wob: k.wob, tilt, wing: glider.g, look: lookB, up: airUp, open: v.open, dip: k.grounded ? v.squash : 0, now, al, down: k.down, still: stillB && !k.down ? stillB : 0, act: actNow(al), cheer: k.cheer && { kind: k.cheer.kind, u: Math.min(1, (k.cheer.t + al) / k.cheer.dur) } }, k.trick, al);
  kart.steer(v.turn, k.drift); lightUp(kart, run && k.braking, dt);
  if (run) spinA += (k.speed * .6 + (k.revving ? 25 : 0) + (k.stand ? 40 : 0) + k.wspin) * dt;
  for (const w of kart.wheels) { w.spin.rotation.x = spinA / w.r; }
  const kind = boostKind(); fireT.value = now * .001 % 600; heatUp += ((kind && run ? 1 : 0) - heatUp) * Math.min(1, dt * (kind ? 16 : 7)); if (kind) lastFire = kind;
  { const c = FIRE[lastFire], big = lastFire === 'nitro' ? 1.35 : lastFire === 'mini1' ? .85 : 1.12; kart.flames.forEach((f, i) => { const u = f.userData.m.uniforms, flick = 1 + .07 * Math.sin(now * .031 + i * 2) + .05 * Math.sin(now * .083 + i); f.visible = heatUp > .02; if (!f.visible) return; u.a.value.set(c[0]); u.b.value.set(c[1]); u.jet.value = lastFire === 'nitro' ? 1 : 0; u.k.value = Math.min(1, heatUp * 1.3); f.scale.set(big * (.6 + .4 * heatUp), big * flick * (.25 + .75 * heatUp), 1); f.scale.z = f.scale.x; f.userData.glow.material.color.set(c[0]); f.userData.glow.material.opacity = .5 * heatUp * flick; }); }
  const gg = ground(v.x, v.z), gh = gg.zone?.type === 'deep' ? Math.max(gg.h, POND) : gg.h, hi = gg.pit ? 0 : v.y - gh; blob.position.set(v.x, gh + .07, v.z); blob.scale.setScalar(1.05 - Math.min(.4, hi * .08)); blob.visible = hi > .15 && !gg.pipe;

  if (k.down && mode !== 'title') { const w = downAt(k.down, al); v.x = w.x; v.y = w.y - .4; v.z = w.z; }      // the view stays with whoever fell, and watches the vehicle go
  for (const id in MODELS) if (id !== vid) seatRider(MODELS[id]);
  rig.visible = mode !== 'show'; frUnshift(); if (mode === 'show') { blob.visible = false; const p = drawShow(now, dt); v.x = p.x; v.y = p.y; v.z = p.z; }
  else if (mode === 'title') { const p = drawFront(v, now, dt); v.x = p.x; v.y = p.y; v.z = p.z; }
  else {
    aimCam(v, steep, CA, al, dt);
  }
  if (mode !== 'title' && mode !== 'show') shakeCam();
  cam.updateProjectionMatrix(); p1Tag(); if (splitOn()) { SPLIT.shot.p.copy(cam.position); SPLIT.shot.q.copy(cam.quaternion); SPLIT.shot.fov = cam.fov; }
  drawBottles(now * .001);
  crowd.forEach((o, i) => { o.position.y = Math.max(0, Math.sin(now * .0085 + i * 1.7)) * (.1 + i % 3 * .07); });
  sun.target.position.set(v.x, v.y, v.z); sun.position.set(v.x, v.y, v.z).add(sunDir);
  { const a = v.yaw, sx = Math.sin(a), cz = Math.cos(a); beam.position.set(v.x + sx * 3, v.y + 7, v.z + cz * 3); beam.target.position.set(v.x + sx * 13, v.y, v.z + cz * 13); }
  netDraw(performance.now(), dt); drawRacers(al, now, dt); drawBattle(now, dt); if (specOn(me)) { const q = SPEC.get('me'); v.x = q.x; v.y = q.y; v.z = q.z; v.yaw = q.yaw || 0; sun.target.position.set(v.x, v.y, v.z); sun.position.set(v.x, v.y, v.z).add(sunDir); } if (splitOn()) for (const r of mates()) r.aim(al, dt); drawTrial(al, now, dt); drawWeather(now, dt); garageLight(); const vs = views(); present(dt, vs, now * .001); drawViews(vs);
  if (innerWidth <= 620 && mode === 'pause') { const e = document.querySelector(`#${mode} .see`), g = renderer.domElement, w = g.width, h = w * e.height / e.width; e.getContext('2d').drawImage(g, 0, (g.height - h) * (mode === 'title' ? .27 : .5), w, h, 0, 0, e.width, e.height); }      // the menu covers the view on an upright phone, so show the rider in it
}
