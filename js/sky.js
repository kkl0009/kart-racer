'use strict';
/* ================================================================
   SKY  weather and time of day
   setWeather() switches the materials. drawSky() eases the light, fog
   and falling rain or snow towards whatever is chosen.
   ================================================================ */
const DROPS = coarse ? 700 : 1500, FLAKES = coarse ? 900 : 2200, seeds = (n, h) => Array.from({ length: n }, () => [Math.random() * 40, Math.random() * h, Math.random() * 40, .9 + Math.random() * .5]);
const fallGeo = (n, per) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * per * 3), 3).setUsage(THREE.DynamicDrawUsage)); return g; };
const rainSeed = seeds(DROPS, 18), snowSeed = seeds(FLAKES, 16);
const rainMesh = new THREE.LineSegments(fallGeo(DROPS, 2), new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: .42, fog: false }));
const snowMesh = new THREE.Points(fallGeo(FLAKES, 1), new THREE.PointsMaterial({ color: 0xffffff, size: .13, transparent: true, opacity: .95, depthWrite: false, fog: false, map: canvasTex(32, 32, c => { const g = c.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffffffd0'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }) }));
for (const m of [rainMesh, snowMesh]) { m.frustumCulled = false; m.visible = false; scene.add(m); }

/* street lamps: bent pins round the outside of the loop and the trick park, each with a pool of light painted on the road */
const lampMat = new THREE.MeshBasicMaterial({ color: 0x9aa5a0 }), poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
{
  const spots = [], pos = [], col = [], idx = [], warm = new THREE.Color(0xffc477), G = 14;
  const lay = (posAt, half, mid) => {                       // posAt(along, across): a grid that follows the road
    const at0 = pos.length / 3, R = 14; for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) { const a = lerp(-R, R, i / G), l = lerp(-half, half, j / G), p = posAt(a, l), q = Math.max(0, 1 - (a * a + (l - mid) ** 2) / (R * R)) ** 2; pos.push(p.x, p.y, p.z); col.push(warm.r * q, warm.g * q, warm.b * q); }
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const a = at0 + i * (G + 1) + j; idx.push(a, a + 1, a + G + 1, a + 1, a + G + 2, a + G + 1); }
  };
  const busy = s => [...FEATURES, ...PITS].some(f => f.type !== 'pad' && s > f.s - 13 && s < f.s + f.len + 13);
  for (let s = 24; s < N - 20; s += 44) { let q = s; while (busy(q) && q < s + 30) q += 5; const p = place(q, WALL + 1.6), w = locate(p.x, p.z); if (busy(q) || w.l < WALL) continue; p.y = ground(p.x, p.z).h; spots.push([p, place(q, HALF + 1.5)]); lay((a, l) => place(q + a, l, .075), HALF, 5); }
  for (let a = 30; a < PARK.len - 20; a += 48) { if (JUMPS.some(f => a > f.s - 13 && a < f.s + f.len + 13) || HALFPIPES.some(f => f.park && a > f.s - 3 && a < f.s + f.len + 3)) continue; const p = parkAt(a, PARK.W + 3.4); if (Math.abs(locate(p.x, p.z).l) < WALL + 2) continue; p.y = ground(p.x, p.z).h; PROPS.push({ x: p.x, z: p.z, r: .3, h: 9 }); spots.push([p, parkAt(a, PARK.W - 1)]); lay((b, l) => parkAt(a + b, l, .075), PARK.W, 3); }
  const n = spots.length, steel = mat(0x39464a, { roughness: .5 }), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), X = V(1, 0, 0);
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .2, 8.4, 8).translate(0, 4.2, 0), steel, n), arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .14, .14), steel, n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.55, 14, 10), lampMat, n);
  spots.forEach(([a, b], i) => { const d = V(b.x - a.x, 0, b.z - a.z), len = Math.min(5, d.length()); d.normalize(); q4.setFromUnitVectors(X, d); post.setMatrixAt(i, m4.makeTranslation(a.x, a.y, a.z)); arm.setMatrixAt(i, m4.compose(V(a.x + d.x * len / 2, a.y + 8.3, a.z + d.z * len / 2), q4, V(len, 1, 1))); head.setMatrixAt(i, m4.compose(V(a.x + d.x * len, a.y + 8.1, a.z + d.z * len), q4, V(1, .6, 1))); });
  for (const o of [post, arm, head]) { o.frustumCulled = false; o.castShadow = o !== head; scene.add(o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); poolMat.side = THREE.DoubleSide;
  const o = new THREE.Mesh(g, poolMat); o.renderOrder = 2; scene.add(o);
}

/* lightning: a jagged ribbon that faces the camera, one soft flash, then thunder. Strikes are at least four seconds apart. */
let flashOn = load('skidloop.flash', !matchMedia('(prefers-reduced-motion: reduce)').matches), flash = 0, nextBolt = 2.5;
const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xf2f0ff, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide, depthWrite: false })); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt);
function strike(turn = (Math.random() - .5) * 1.7, dist = 130 + Math.random() ** 1.4 * 330) {
  const f = cam.getWorldDirection(V(0, 0, 0)), a = Math.atan2(f.x, f.z) + turn, sx = Math.cos(a), sz = -Math.sin(a), bx = cam.position.x + Math.sin(a) * dist, bz = cam.position.z + Math.cos(a) * dist, pos = [], idx = [];
  const run = (x, y, end, w, step, drift) => { let n = 0; const base = pos.length / 3; for (;; n++) { const q = w * (.45 + .55 * Math.max(0, y / 230)); pos.push(bx + sx * (x - q), y, bz + sz * (x - q), bx + sx * (x + q), y, bz + sz * (x + q)); if (n) { const b = base + n * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } if (y <= end) break; y = Math.max(end, y - step * (.5 + Math.random())); x += (Math.random() - .5) * step * 1.5 + drift; if (w > .8 && y > 40 && Math.random() < .28) limbs.push([x, y, Math.random() < .5 ? -1 : 1]); } };
  const limbs = []; run((Math.random() - .5) * 60, 235, -2, 1 + dist / 420, 15, 0); for (const [x, y, d] of limbs.slice(0, 4)) run(x, y, Math.max(5, y - 35 - Math.random() * 60), .45, 10, d * 5);
  bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry(); bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bolt.geometry.setIndex(idx); flash = 1; thunder(dist);
}

let puddles = null, clock = 1;                              // clock: 0 dawn, 1 day, 2 sunset, 3 night
function setWeather() {
  skyT = 0; const on = WEATHER[wx].wet > 0, a = surfMat('asphalt');
  if (on && !puddles) { const n = 256, A = noise(n, 9, 4, 77), d = new ImageData(n, n); for (let i = 0; i < n * n; i++) { const v = lerp(50, 255, smooth((A[i] - .38) * 7)); d.data.set([v, v, v, 255], i * 4); } puddles = canvasTex(n, n, c => c.putImageData(d, 0, 0)); puddles.colorSpace = THREE.NoColorSpace; }
  a.roughnessMap = on ? puddles : null; for (const m of [a, matGround]) { m.envMap = on ? env() : null; m.needsUpdate = true; }
}
const LC = ['low', 'high', 'cloud', 'fog', 'hc', 'hg', 'sc'], LN = ['hi', 'si', 'lum', 'lamp', 'stars', 'near', 'far', 'disc', 'wet', 'snow', 'drops', 'flakes', 'lean'], TK = Object.keys(TIMES), sunDir = V(38, 75, 30);
let look = null;
function goalLook() {                                      // the time of day, then the weather laid over it
  const T = tod === 'moving' ? clock : TK.indexOf(tod), i = Math.floor(T) % 4, f = smooth((T % 1 - .25) / .5), a = TIMES[TK[i]], b = TIMES[TK[(i + 1) % 4]], w = WEATHER[wx], o = {}, c = new THREE.Color();
  for (const q of LC) o[q] = new THREE.Color(a[q]).lerp(c.set(b[q]), f); for (const q of ['hi', 'si', 'lum', 'lamp', 'stars']) o[q] = lerp(a[q], b[q], f);
  if (i >= 2) o.si *= Math.abs(2 * f - 1);                                              // the sun fades out before the moon takes over, and back
  o.dir = i >= 2 ? V(...(f < .5 ? a : b).dir) : V(...a.dir).lerp(V(...b.dir), f);
  const grey = l => c.set(l).multiplyScalar(.35 + .65 * o.lum ** .8).multiplyScalar(o.lum < .3 ? .5 : 1);
  for (const q of ['low', 'high', 'cloud']) { const t = new THREE.Color(w.sky); o[q].multiply(t.lerp(c.set(0xffffff), 1 - w.over)); }
  if (w.over) { for (const q of ['low', 'high']) o[q].lerp(grey(w.haze), .35 * w.over); o.fog.lerp(grey(w.haze), w.over); o.hc.lerp(c.set(0xcfdde8), .8 * w.over * Math.min(1, o.lum)); }
  o.hi *= w.hemi; o.si *= w.sun; o.lamp = Math.max(o.lamp, w.lamp); o.disc = Math.max(0, 1 - w.over * 1.25); o.stars *= 1 - w.over; for (const q of ['near', 'far', 'wet', 'snow', 'drops', 'flakes', 'lean']) o[q] = w[q];
  if (o.lum < .5) o.far = Math.min(o.far, 420); return o;
}
function drawSky(t, dt) {
  const w = WEATHER[wx], playing = mode === 'race' || mode === 'count'; if (tod === 'moving' && mode !== 'pause') { clock = (clock + dt * 4 / DAY_LEN) % 4; skyT = Math.min(skyT, 3); }
  if (skyT < 4) {                                          // still changing: ease towards the goal, then leave everything alone
    const g = goalLook(), e = look ? 1 - Math.exp(-dt * 2.2) : 1; skyT += dt; if (!look) { look = { ...g }; cover.value = w.snow; }
    for (const q of LC) look[q].lerp(g[q], e); for (const q of LN) look[q] = lerp(look[q], g[q], e); look.dir.lerp(g.dir, e); if (skyT >= 4) Object.assign(look, g);
    const L = look, u = skyDome.material.uniforms, wet = Math.min(1, L.wet), dim = .2 + .8 * L.lum, c = new THREE.Color();
    u.low.value.copy(L.low); u.high.value.copy(L.high); u.glow.value.copy(L.sc); u.dir.value.copy(L.dir).normalize(); u.disc.value = L.disc; u.stars.value = L.stars; cloudMat.color.copy(L.cloud); scene.fog.color.copy(L.fog); scene.fog.near = L.near; scene.fog.far = L.far;
    hemi.color.copy(L.hc); hemi.groundColor.copy(L.hg); sun.color.copy(L.sc); sun.intensity = L.si; sunDir.copy(L.dir);
    beam.intensity = 30 * smooth((L.lamp - .2) / .7); { const n = smooth(L.lamp * 2); lampGlow.color.set(0xb8bdb8).lerp(c.set(0xfff4d0), n).multiplyScalar(1 + n * 1.2); windowMat.emissiveIntensity = n * .9; cityMat.color.copy(L.fog).lerp(L.high, .42).multiplyScalar(.8); cityLights.opacity = n * .9 * (1 - (scene.fog.far < 300 ? .8 : 0)); } lampMat.color.set(0x9aa5a0).lerp(c.set(0xfff0c8), smooth(L.lamp * 2)); poolMat.opacity = .5 * smooth(L.lamp) * (L.lum < .5 ? 1 : .6);
    const a = surfMat('asphalt'), shine = Math.sqrt(wet) * L.lum; a.color.set(0xffffff).lerp(c.set(0xa0a5b0), wet); a.roughness = lerp(.85, .42, Math.sqrt(wet)); a.envMapIntensity = .8 * shine; matGround.color.set(0xffffff).lerp(c.set(0xb9c2be), wet); matGround.roughness = lerp(.95, .4, wet); matGround.envMapIntensity = .35 * shine;
    for (const m of [...Object.values(surfMats), ...Object.values(fringeMats), hazMats.water, hazMats.oil, OUTFIT.visor, ...shiny]) if (m?.envMap && m !== a) { m.userData.env0 ??= m.envMapIntensity; m.envMapIntensity = m.userData.env0 * L.lum; }
    for (const m of [puffs, rings]) m.o.material.color.setScalar(dim); hazMats.wall?.color.setScalar(dim); tuftMat.color.setRGB(dim, dim, dim).lerp(c.setRGB(1.5 * dim, 1.8 * dim, 2.6 * dim), L.snow); rainMesh.material.color.set(0xe8f4ff).multiplyScalar(.45 + .55 * L.lum); snowMesh.material.color.setScalar(.5 + .5 * L.lum);
  }
  cover.value += clamp(w.snow - cover.value, -dt / 5, dt / 12);                        // settles slowly, melts faster
  if (w.bolts && playing && (nextBolt -= dt) < 0) { nextBolt = 4.5 + Math.random() * 8; strike(); }
  if (flash > 0) flash = Math.max(0, flash - dt / (flashOn ? .55 : 1.2));
  bolt.visible = flash > .02; bolt.material.opacity = Math.min(1, flash * 1.6); const lit = flashOn ? flash * flash * .8 : 0; skyDome.material.uniforms.flash.value = lit; hemi.intensity = look.hi + lit * 2.6;
  scene.fog.color.copy(look.fog); if (lit) scene.fog.color.lerp(C.set(0xb9c2e0), lit * .5);

  const c = cam.position, W = 40, mod = (v, m) => ((v % m) + m) % m; rainMesh.visible = look.drops > .01; snowMesh.visible = look.flakes > .01;
  if (rainMesh.visible) {
    const H = 18, n = Math.round(DROPS * look.drops), p = rainMesh.geometry.attributes.position, A = p.array, len = .5 + look.drops * .45, L = look.lean; rainMesh.geometry.setDrawRange(0, n * 2); rainMesh.material.opacity = .26 + look.drops * .2;
    for (let i = 0, j = 0; i < n; i++, j += 6) { const [x, y, z, sp] = rainSeed[i], fall = t * 24 * sp, px = c.x - W / 2 + mod(x - fall * L - c.x, W), py = c.y - 7 + mod(y - fall - c.y, H), pz = c.z - W / 2 + mod(z - fall * L * .5 - c.z, W), q = len * sp; A[j] = px; A[j + 1] = py; A[j + 2] = pz; A[j + 3] = px + L * q; A[j + 4] = py + q; A[j + 5] = pz + L * .5 * q; } p.needsUpdate = true;
  }
  if (snowMesh.visible) {
    const H = 16, n = Math.round(FLAKES * look.flakes), p = snowMesh.geometry.attributes.position, A = p.array; snowMesh.geometry.setDrawRange(0, n);
    for (let i = 0, j = 0; i < n; i++, j += 3) { const [x, y, z, sp] = snowSeed[i]; A[j] = c.x - W / 2 + mod(x + t * 1.4 * sp + Math.sin(t * sp + i) * .5 - c.x, W); A[j + 1] = c.y - 6 + mod(y - t * 2.3 * sp - c.y, H); A[j + 2] = c.z - W / 2 + mod(z + Math.cos(t * .8 * sp + i) * .5 - c.z, W); } p.needsUpdate = true;
  }
}
function drawWeather(now, dt) {
  const t = now * .001; liquidT.value = t % 3600; if (hazMats.water) hazMats.water.bumpMap.offset.set(t * .03, t * .02);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
  for (const { o, list } of slabs) { list.forEach((b, i) => { const x = b.p.x + Math.sin(t * .13 + b.a) * .5, z = b.p.z + Math.cos(t * .11 + b.a * 2) * .5; o.setMatrixAt(i, m4.compose(V(x, b.y + Math.sin(t * .8 + b.a) * .05 - .02, z), q4.setFromEuler(e4.set(Math.sin(t * .6 + b.a) * .07, b.a + t * .03, Math.cos(t * .5 + b.a) * .07)), V(b.size, 1, b.size * .8))); }); o.instanceMatrix.needsUpdate = true; }
  let nearest = null, nd = 1e9; for (const z of zones) if (z.type === 'lava') { const p = z.s === undefined ? V(z.x, 0, z.z) : place(z.s, z.l), d = Math.hypot(p.x - k.x, p.z - k.z); if (d < nd) { nd = d; nearest = [p, z]; } }
  if (nearest) lavaLight.position.set(lerp(nearest[0].x, k.x, .35), level(nearest[1]) + 1.6, lerp(nearest[0].z, k.z, .35)); lavaLight.intensity = nearest ? clamp((60 - nd) / 30, 0, 1) * (26 + 4 * Math.sin(t * 5)) : 0;
  if (hazMats.lava) hazMats.lava.map.offset.set(Math.sin(t * .11) * .3, t * .018);
  drawSky(t, dt);
}
OUTFIT.visor.envMap = env(); shine = env; shiny.forEach(m => { m.envMap = env(); m.needsUpdate = true; });
buildHazards();
{ const t = performance.now(); buildRoad(); roadGroup.userData.ms = performance.now() - t; }
