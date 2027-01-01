'use strict';
/* ================================================================
   THE FINISH  the scene is drawn off screen, then given bloom, punchy colour and a blur that
   streaks out on a boost. The low-res option (on to begin with) draws it small, like a console feeding a TV,
   and adds cable colour bleed, scan lines and 16-bit style dithering.
   ================================================================ */
let retro = load('skidloop.lowres', true); const LINES = 448;
const RT = {}, target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheetMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flatScene = new THREE.Scene(); sheetMesh.frustumCulled = false; flatScene.add(sheetMesh);
const pass = (u, f) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + f });
const brightPass = pass({ t: null, px: new THREE.Vector2() }, 'uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture2D(t, v + px * (vec2(float(i / 2), float(i - 2 * (i / 2))) * 2. - 1.)).rgb; c = min(c * .25, 3.); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.7, l), 1.); }');
const blurPass = pass({ t: null, px: new THREE.Vector2() }, 'uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + px * 1.38).rgb + texture2D(t, v - px * 1.38).rgb) * .316; c += (texture2D(t, v + px * 3.23).rgb + texture2D(t, v - px * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
const finalPass = pass({ t: null, b: null, size: new THREE.Vector2(), rush: 0, low: 0 }, `uniform sampler2D t, b; uniform vec2 size; uniform float rush, low;
  float bayer(vec2 p) { vec2 q = mod(floor(p), 4.); float a = mod(q.x + q.y * 2., 4.), c = mod(floor(q.x * .5) + floor(q.y * .5) * 2., 4.); return (mod(q.x * 2. + q.y * 3., 4.) * 4. + c + a * .25) / 16. - .5; }
  void main() { vec2 d = v - .5, px = 1. / size; vec3 c;
    c.g = texture2D(t, v).g; c.r = texture2D(t, v + vec2(px.x * .45 * low, 0.)).r; c.b = texture2D(t, v - vec2(px.x * .45 * low, 0.)).b;      // a touch of composite-cable colour bleed
    if (rush > .01) { float k = rush * smoothstep(.2, .8, length(d)); vec3 s = vec3(0.); float j = bayer(v * size) + .5; for (int i = 0; i < 12; i++) s += texture2D(t, v - d * k * .0125 * (float(i) + j)).rgb; c = s / 12.; }
    c += texture2D(b, v).rgb * .55; c = c / (1. + max(0., max(c.r, max(c.g, c.b)) - 1.) * .6);
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); float l = dot(c, vec3(.3, .59, .11));
    c = mix(vec3(l), c, 1.2); c = mix(c, c * c * (3. - 2. * c), .26); c += mix(vec3(.018, .0, .045), vec3(.02, .012, -.02), smoothstep(.15, .75, l));      // contrast, violet shadows, warm highlights
    c *= 1. - dot(d, d) * .32; c *= 1. - low * .015 * (1. - cos(v.y * size.y * 6.2832)); c += bayer(v * size) * mix(1. / 255., 1. / 46., low); gl_FragColor = vec4(c, 1.); }`);
let rush = 0;
function present(dt, vs, t) {
  const a = innerWidth / innerHeight, k = res < 1 ? .86 : 1, full = innerHeight * res, h = Math.round(!retro ? full : Math.min(full, (a >= 1 ? LINES * (vs ? 1.6 : 1) : Math.min(720, LINES / Math.max(a, .6))) * k)), w = Math.round(h * a);
  if (RT.w !== w || RT.h !== h || RT.low !== retro) { RT.low = retro; for (const q of ['main', 'b1', 'b2']) RT[q]?.dispose(); RT.main = target(w, h, { depthBuffer: true, samples: retro ? 0 : coarse ? 2 : 4 }); const q = Math.max(2, Math.round(h / 130)); RT.q = q; RT.b1 = target(Math.ceil(w / q), Math.ceil(h / q)); RT.b2 = target(Math.ceil(w / q), Math.ceil(h / q)); RT.w = w; RT.h = h; }
  rush += ((mode === 'race' && !vs && (kart_boost()) ? 1 : 0) - rush) * Math.min(1, dt * 6);
  const go = (m, to) => { sheetMesh.material = m; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
  if (vs) { const T = RT.main; T.scissorTest = true; for (const q of vs) { const [x, y, vw, vh] = q.at, X = Math.round(x * w), Y = Math.round((1 - y - vh) * h), A = Math.round(vw * w), B = Math.round(vh * h); viewSetup(q, A, B, t); T.viewport.set(X, Y, A, B); T.scissor.set(X, Y, A, B); renderer.setRenderTarget(T); renderer.render(scene, cam); } T.scissorTest = false; T.viewport.set(0, 0, w, h); T.scissor.set(0, 0, w, h); }
  else { renderer.setRenderTarget(RT.main); renderer.render(scene, cam); }
  brightPass.uniforms.t.value = RT.main.texture; brightPass.uniforms.px.value.set(RT.q / 4 / w, RT.q / 4 / h); go(brightPass, RT.b1);
  blurPass.uniforms.t.value = RT.b1.texture; blurPass.uniforms.px.value.set(RT.q / w, 0); go(blurPass, RT.b2); blurPass.uniforms.t.value = RT.b2.texture; blurPass.uniforms.px.value.set(0, RT.q / h); go(blurPass, RT.b1);
  const u = finalPass.uniforms; u.t.value = RT.main.texture; u.b.value = RT.b1.texture; u.size.value.set(w, h); u.rush.value = calm ? 0 : rush; u.low.value = retro ? 1 : 0; go(finalPass, null);
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, kart_boost = () => !!boostKind();

/* sparks, puffs and skid marks: small recycled pools */
const pool = (n, geo, m) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { o.setMatrixAt(i, z); o.setColorAt(i, new THREE.Color(1, 1, 1)); } scene.add(o); return { o, n, i: 0, p: [] }; };
/* glowing sprites: the texture's brightness runs from the spark's own colour to white hot */
function glowing(draw, w = 64, h = 64) {
  const map = canvasTex(w, h, draw); map.colorSpace = THREE.NoColorSpace; const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); float lit = tx.a * tx.r;').replace('#include <color_fragment>', 'diffuseColor = vec4(mix(vColor.rgb * 1.5, vec3(2.4), smoothstep(.55, 1., lit)) * lit, lit * .55);'); }; return m;
}
const streakTex = (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x + .5) / w * 2 - 1, v = (y + .5) / h, end = smooth(v / .12) * (1 - v) ** .9 * 1.25, a = Math.exp(-u * u * 9) * end; d.data.set([255, 255, 255, clamp(a, 0, 1) * 255], (y * w + x) * 4); } c.putImageData(d, 0, 0); };
const glintTex = (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.abs((x + .5) / w * 2 - 1), v = Math.abs((y + .5) / h * 2 - 1), r = Math.hypot(u, v), a = Math.exp(-r * r * 22) + Math.exp(-u * u * 900 - v * v * 7) * .75 + Math.exp(-v * v * 900 - u * u * 11) * .6 + Math.exp(-r * 6) * .22; d.data.set([255, 255, 255, clamp(a * (1 - smooth((r - .6) / .4)), 0, 1) * 255], (y * w + x) * 4); } c.putImageData(d, 0, 0); };
const sparks = pool(420, (() => { const a = new THREE.PlaneGeometry(.075, 1).rotateX(Math.PI / 2), b = a.clone().rotateZ(Math.PI / 2), g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], n)); g.setIndex([...a.index.array, ...[...b.index.array].map(i => i + 4)]); return g; })(), glowing(streakTex, 16, 128));
const bursts = pool(40, new THREE.PlaneGeometry(1, 1), glowing(glintTex, 128, 128)); sparks.o.renderOrder = bursts.o.renderOrder = 5;
function burst(x, y, z, c, size, life = 13, vx = 0, vy = 0, vz = 0) { const i = bursts.i++ % bursts.n; bursts.p[i] = { x, y, z, vx, vy, vz, size: size * 1.7, life, t: 0, rot: (Math.random() - .5) * .5 }; bursts.o.setColorAt(i, C.set(c)); bursts.o.instanceColor.needsUpdate = true; }
const heat = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: canvasTex(64, 64, c => mist(c, 32, 32, 32, '#ffffff', 1)) })); m.renderOrder = 3; m.visible = false; scene.add(m); return m; });      // coloured light under the back wheels
const TIERS = [[0xffe2a8, 0xffb765], [0x66e2ff, 0x1f7bff], [0xffc04a, 0xff4a14], [0xf3ccff, 0xa628ff]];
const clods = pool(240, new THREE.IcosahedronGeometry(.055, 0), new THREE.MeshLambertMaterial());
const puffs = pool(260, new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, map: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffffffa0'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }));
const flat = o => new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });
const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const skids = pool(coarse ? 1400 : 2600, quad, flat({ opacity: .55 }));                          // rubber on asphalt, scratches on ice
const ruts = pool(coarse ? 3000 : 5600, quad.clone(), flat({ opacity: .92, map: canvasTex(64, 128, (c, w, h) => {   // pressed tracks: pale raised rims, dark tread
  const g = c.createLinearGradient(0, 0, w, 0); [[0, '#fff0'], [.1, '#ffffffd0'], [.2, '#ececec'], [.28, '#cfcfcf'], [.72, '#cfcfcf'], [.8, '#ececec'], [.9, '#ffffffd0'], [1, '#fff0']].forEach(q => g.addColorStop(...q));
  c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#b2b2b2'; c.lineWidth = 6; for (let y = -16; y < h + 16; y += 32) { c.beginPath(); c.moveTo(18, y); c.lineTo(32, y + 13); c.lineTo(46, y); c.stroke(); }
}) }));
for (const q of [skids, ruts]) { q.o.receiveShadow = true; q.o.renderOrder = 1; }
let tierWas = 0, boostWas = 0; const QS = new THREE.Quaternion(); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(), one = V(1, 1, 1), fwd = V(0, 0, 1);
function spark(x, y, z, vx, vz, c, size = .5, up = 1) { const i = sparks.i++ % sparks.n; sparks.p[i] = { size, x, y, z, vx: vx + (Math.random() - .5) * 5, vy: (1.5 + Math.random() * 4) * up, vz: vz + (Math.random() - .5) * 5, t: 0, floor: y - .12, life: 18 + Math.random() * 16 }; sparks.o.setColorAt(i, C.set(c)); sparks.o.instanceColor.needsUpdate = true; }
function puff(x, y, z, c, size = 1, life = 24) { const i = puffs.i++ % puffs.n; puffs.p[i] = { size, x, y, z, vx: (Math.random() - .5) * 2, vy: .8 + Math.random(), vz: (Math.random() - .5) * 2, t: 0, life }; puffs.o.setColorAt(i, C.set(c)); puffs.o.instanceColor.needsUpdate = true; }
const rings = pool(140, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: canvasTex(64, 64, c => { c.strokeStyle = '#ffffff60'; c.lineWidth = 7; c.beginPath(); c.arc(32, 32, 25, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(32, 32, 26, 0, 7); c.stroke(); }) }));
rings.o.renderOrder = 3;
const bubbles = pool(14, new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7a22 }));
function ring(x, y, z, size, life, bright = 1, hue) { const i = rings.i++ % rings.n; rings.p[i] = { x, y, z, size, life, t: 0 }; rings.o.setColorAt(i, hue ? C.set(hue) : C.setScalar(bright)); rings.o.instanceColor.needsUpdate = true; }
function splash(n, force) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 4; clod(k.x + Math.cos(a) * .8, k.y + .2, k.z + Math.sin(a) * .8, Math.cos(a) * v + Math.sin(k.dir) * k.speed * .3, (3 + Math.random() * 4.5) * force, Math.sin(a) * v + Math.cos(k.dir) * k.speed * .3, i % 3 ? 0xd6f0f7 : 0x8fd0e4, .5 + Math.random() * .5); if (i % 3 === 0) puff(k.x + Math.cos(a), k.y + .3, k.z + Math.sin(a), 0xe6f6fb); } }
function clod(x, y, z, vx, vy, vz, c, size) { const i = clods.i++ % clods.n; clods.p[i] = { x, y, z, vx, vy, vz, t: 0, life: 26 + Math.random() * 14, size }; clods.o.setColorAt(i, C.set(c)); clods.o.instanceColor.needsUpdate = true; }
/* tracks: each wheel remembers where its last mark ended, so marks join up */
const trail = [], T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), up1 = new THREE.Matrix4(), O0 = V(0, 0, 0), Y1 = V(0, 1, 0);
function stamp(p, a, b, width, c) {
  const i = p.i++ % p.n, d = T0.subVectors(b, a).length();
  Q.setFromRotationMatrix(up1.lookAt(T0, O0, Y1)); M.compose(T1.addVectors(a, b).multiplyScalar(.5), Q, V(width, 1, d * 1.02));
  p.o.setMatrixAt(i, M); p.o.setColorAt(i, c); p.o.instanceMatrix.addUpdateRange(i * 16, 16); p.o.instanceColor.addUpdateRange(i * 3, 3); p.o.instanceMatrix.needsUpdate = p.o.instanceColor.needsUpdate = true;
}
function clearTracks() { M.makeScale(0, 0, 0); for (const p of [skids, ruts]) { for (let i = 0; i < p.n; i++) p.o.setMatrixAt(i, M); p.i = 0; p.o.instanceMatrix.clearUpdateRanges(); p.o.instanceMatrix.needsUpdate = true; } trail.length = 0; }
const coatCol = new THREE.Color(), asphaltCol = new THREE.Color(0x5b5f6b);
function stepTracks(sliding) {
  const fs = surfFx(), thin = fs !== k.surf, R = ALL[fs], sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), ice = k.surf === 'ice', soft = R && R.rut && R.depth > 0;
  kart.contacts.forEach(([ox, oz, w], i) => {
    const rear = oz < 0, shed = !soft && !ice && k.surf !== 'shallow' && k.coat > .12;
    const on = k.grounded && k.wall < .2 && Math.abs(k.speed) > 1 && !(k.wheelie && !rear) && (soft || (ice && (sliding || k.slip > .12)) || (!soft && !ice && k.surf !== 'shallow' && ((sliding && rear) || shed)));
    if (!on) { trail[i] = null; return; }
    const x = k.x + sy * oz + cy * ox, z = k.z + cy * oz - sy * ox, y = lerp(k.y, k.y - Math.tan(k.pitch) * oz, 1) + (k.feat ? .075 : .05), kind = soft ? fs : ice ? 'ice' : sliding && rear ? 'skid' : 'shed', t = trail[i];
    if (!t || t.kind !== kind) { trail[i] = { p: V(x, y, z), kind }; return; }
    const d = Math.hypot(x - t.p.x, z - t.p.z); if (d < 1.1) return;
    const now = V(x, y, z);
    if (d < 4) {
      if (soft) stamp(ruts, t.p, now, w * (1 + Math.min(.8, Math.sin(k.slip) * 1.1)), C.set(thin ? 0x9aa9b8 : R.rut));       // sideways wheels plough wider
      else if (ice) stamp(skids, t.p, now, .05 + Math.sin(k.slip) * .07, C.set(R.rut));
      else if (kind === 'skid') stamp(skids, t.p, now, w * .62, C.set(0x33363e));
      else stamp(ruts, t.p, now, w * .85, coatCol.set(k.coatC).lerp(asphaltCol, 1 - k.coat * .9));             // carried onto clean road, fading out
    }
    t.p = now;
  });
}
function kickUp(sliding) {
  const id = surfFx(), R = ALL[id]; if (!R || !R.bit || k.speed < 14) return;
  const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), force = clamp(k.speed / 80, 0, 1.2) * (sliding ? 1.8 : 1) + (k.wspin > 8 ? .4 : 0), vx = Math.sin(k.dir) * k.speed * .6, vz = Math.cos(k.dir) * k.speed * .6;
  const bits = { grass: .35, sand: .5, mud: 1.3, snow: .6, ice: sliding ? .7 : 0, shallow: 1.6 }[id] * force, size = { grass: .6, sand: .6, mud: .85, snow: .6, ice: .4, shallow: .5 }[id];
  for (const off of kart.rear) {
    const x = k.x + sy * kart.rearZ + cy * off, z = k.z + cy * kart.rearZ - sy * off, r = () => Math.random() - .5;
    for (let n = bits; n > 0; n--) if (Math.random() < n) clod(x + r() * .3, k.y + .12, z + r() * .3, vx * .55 + r() * 5 - sy * 3, 2 + Math.random() * (id === 'mud' ? 5.5 : 3.5) * force, vz * .55 + r() * 5 - cy * 3, id === 'mud' && Math.random() < .3 ? 0x6d4829 : R.bit, size * (.6 + Math.random() * .9));
    if ((id === 'shallow' || (R.dust && !WEATHER[wx].wet)) && Math.random() < .9 * force) puff(x, k.y + (id === 'shallow' ? .8 : .15), z, R.dust || 0xe6f6fb);
  }
}
function ambientFx() {                                     // embers, raindrop rings, spray and wake
  rings.p.forEach((p, i) => { if (!p) return; const f = ++p.t / p.life; if (f >= 1) { rings.p[i] = null; M.makeScale(0, 0, 0); } else { const q = p.size * (.15 + .85 * Math.sqrt(f)) * (f > .75 ? 1 : 1); M.compose(T0.set(p.x, p.y, p.z), Q.identity(), T1.set(q, 1, q)); } rings.o.setMatrixAt(i, M); }); rings.o.instanceMatrix.needsUpdate = true;
  bubbles.p.forEach((p, i) => { if (!p) return; const f = ++p.t / p.life; if (f >= 1) { bubbles.p[i] = null; M.makeScale(0, 0, 0); ring(p.x, p.y + .05, p.z, p.size * 4.5, 22, 1, 0xffb347); for (let j = 0; j < 5; j++) spark(p.x, p.y + .2, p.z, 0, 0, j % 2 ? 0xffd25a : 0xff6a1a); } else { const q = p.size * Math.sqrt(f); M.compose(T0.set(p.x, p.y - q * .45, p.z), Q.identity(), T1.set(q, q, q)); } bubbles.o.setMatrixAt(i, M); }); bubbles.o.instanceMatrix.needsUpdate = true;
  for (const z of zones) if (z.type === 'lava' && Math.random() < .03) { const a = Math.random() * 6.28, e = Math.sqrt(Math.random()) * .75, u = Math.cos(a) * e * z.rs, v = Math.sin(a) * e * z.rl, p = z.s === undefined ? V(z.x + u, 0, z.z + v) : place(z.s + u, z.l + v); if (Math.hypot(p.x - k.x, p.z - k.z) < 80) bubbles.p[bubbles.i++ % bubbles.n] = { x: p.x, y: level(z), z: p.z, t: 0, life: 26 + Math.random() * 22, size: .18 + Math.random() * .34 }; }
  for (const z of zones) if (z.type === 'lava' && Math.random() < .3) { const a = Math.random() * 6.28, e = Math.sqrt(Math.random()) * .8, p = z.s === undefined ? V(z.x + Math.cos(a) * e * z.rs, 0, z.z + Math.sin(a) * e * z.rl) : place(z.s + Math.cos(a) * e * z.rs, z.l + Math.sin(a) * e * z.rl); if (Math.hypot(p.x - k.x, p.z - k.z) < 90) spark(p.x, level(z) + .1, p.z, 0, 0, Math.random() < .5 ? 0xffc040 : 0xff6a1a); }
  const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), wet = WEATHER[wx].drops;
  for (let i = wet * 3.4; i > 0; i--) { if (Math.random() > i) break; const d = 3 + Math.random() * 22, a = camS.yaw + (Math.random() - .5) * 1.3, x = k.x + Math.sin(a) * d, z = k.z + Math.cos(a) * d; const g = ground(x, z); if (!g.pit && (g.surf === 'asphalt' || g.surf === 'mat' || g.surf === 'shallow' || g.surf === 'ice')) ring(x, (g.surf === 'shallow' ? level(g.zone) + .06 : g.h + (g.feat ? .09 : .08)), z, .45, 14, .85); }
  if (!k.grounded || k.speed < 20) return;
  const zn = k.surf === 'shallow' ? ground(k.x, k.z).zone : null, waterY = zn ? level(zn) : k.y;
  if (k.surf === 'shallow' && frame % 5 === 0) for (const o of kart.rear) ring(k.x + sy * kart.rearZ + cy * o, waterY + .06, k.z + cy * kart.rearZ - sy * o, 2.6, 26);
  if (wet && (k.surf === 'asphalt' || k.surf === 'ice' || k.surf === 'mat')) for (const o of kart.rear) if (Math.random() < k.speed / 110 * Math.min(1, wet * 1.4)) puff(k.x + sy * (kart.rearZ - .3) + cy * o, k.y + .3, k.z + cy * (kart.rearZ - .3) - sy * o, 0xb4c2cb, .55);
}
/* Revving on the line, or holding both pedals: sparks off the driven wheels say how well it is going. White, blue, orange, violet,
   and on the line, past violet is too much: the sparks stop and the tyres smoke. After a burnt start they go on smoking. */
function chargeFx(model) {
  const rev = mode === 'count' ? k.revving || 0 : 0, st = k.stand, burn = k.burn > 0; if (burn) k.burn--;
  if (!k.grounded || !(rev > 10 || st > 6 || burn)) return;
  const cooked = rev > 116, t = st ? (st >= 75 ? 1 : 0) : rev >= 100 ? 3 : rev >= 74 ? 2 : rev >= 42 ? 1 : 0, c = TIERS[t], hot = st ? Math.min(1, st / 75) : Math.min(1, rev / 100), sy = Math.sin(k.yaw), cy = Math.cos(k.yaw);
  const step = !burn && !cooked && (st === 75 || rev === 42 || rev === 74 || rev === 100);
  for (const off of model.rear) {
    const x = k.x + sy * model.rearZ + cy * off, z = k.z + cy * model.rearZ - sy * off, sd = off ? Math.sign(off) : Math.random() < .5 ? -1 : 1, r = () => Math.random() - .5;
    if (burn || cooked) { const q = burn ? Math.min(1, k.burn / 30) : 1; if (Math.random() < .3 * q) puff(x + r() * .7 + cy * sd * .35, k.y + .1 + Math.random() * .3, z + r() * .7 - sy * sd * .35, Math.random() < .5 ? 0xd9d6d0 : 0xa7a4a0, .8 + Math.random() * .7, 30 + Math.random() * 18); if (!burn) continue; }
    if (burn || cooked) continue;
    if (step) { burst(x, k.y + .3, z, c[0], 1.2, 14); for (let i = 0; i < 9; i++) spark(x, k.y + .15, z, -sy * 4 + r() * 8, -cy * 4 + r() * 8, c[i % 2], .95, 1.3); }
    for (let n = .25 + hot * 1.3 + t * .35; n > 0; n--) if (Math.random() < n) spark(x, k.y + .08, z, -sy * (4 + hot * 6) + cy * sd * 2, -cy * (4 + hot * 6) - sy * sd * 2, c[Math.random() < .6 ? 0 : 1], (.45 + hot * .5 + t * .12) * (.6 + Math.random() * .6), .55 + hot * .4);
    if (frame % 6 === 0) puff(x, k.y + .15, z, 0xf2ece0, .5 + hot * .5);
  }
  if (t && !cooked) heat2(model, c[1], .6 + hot * .3);
}
function heat2(model, c, q) { heat.forEach((m, i) => { const off = model.rear[i]; if (off === undefined || model !== kart) return; m.visible = true; const s = 1.7 * (.85 + Math.random() * .3); m.position.set(k.x + Math.sin(k.yaw) * model.rearZ + Math.cos(k.yaw) * off, k.y + .09, k.z + Math.cos(k.yaw) * model.rearZ - Math.sin(k.yaw) * off); m.scale.set(s, 1, s); m.material.color.set(c).multiplyScalar(q); }); }
/* wipe everything in the air, so nothing hangs there when the world stops */
function clearFx() { M.makeScale(0, 0, 0); for (const o of [sparks, bursts, clods, puffs, rings, bubbles]) { o.p.length = 0; for (let i = 0; i < o.n; i++) o.o.setMatrixAt(i, M); o.o.instanceMatrix.needsUpdate = true; } for (const m of heat) m.visible = false; }
function stepFx() {
  ambientFx();
  clods.p.forEach((p, i) => { if (!p) return; p.t++; p.x += p.vx / 60; p.y += p.vy / 60; p.z += p.vz / 60; p.vy -= .27; const f = 1 - p.t / p.life; if (f <= 0) { clods.p[i] = null; M.makeScale(0, 0, 0); } else { const s = p.size * Math.min(1, f * 3); M.compose(T0.set(p.x, p.y, p.z), Q.setFromAxisAngle(fwd, p.t * .3), T1.set(s, s, s)); } clods.o.setMatrixAt(i, M); }); clods.o.instanceMatrix.needsUpdate = true;
  for (const [o, gr] of [[sparks, 17], [puffs, 0]]) {
    o.p.forEach((p, i) => { if (!p) return; p.t++; p.x += p.vx / 60; p.y += p.vy / 60; p.z += p.vz / 60; p.vy -= gr / 60; const f = 1 - p.t / p.life; if (gr && p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -.42; p.vx *= .8; p.vz *= .8; }
      if (f <= 0) { o.p[i] = null; M.makeScale(0, 0, 0); } else if (gr) { Q.setFromUnitVectors(fwd, V(p.vx, p.vy, p.vz).normalize()); const q = p.size * smooth(Math.min(1, f * 1.8)); M.compose(V(p.x, p.y, p.z), Q, V(q, q, q * (.3 + Math.min(1.1, Math.hypot(p.vx, p.vy, p.vz) * .042)))); } else { const s = (.35 + (1 - f) * .8) * Math.min(1, f * 2.5) * p.size; M.compose(V(p.x, p.y, p.z), Q.copy(cam.quaternion), V(s, s, s)); }
      o.o.setMatrixAt(i, M); });
    o.o.instanceMatrix.needsUpdate = true;
  }
  bursts.p.forEach((p, i) => { if (!p) return; const f = ++p.t / p.life; p.x += p.vx / 60; p.y += p.vy / 60; p.z += p.vz / 60; if (f >= 1) { bursts.p[i] = null; M.makeScale(0, 0, 0); } else { const s = p.size * smooth(Math.min(1, f * 5)) * (1 - f) ** 1.4; M.compose(T0.set(p.x, p.y, p.z), Q.copy(cam.quaternion).multiply(QS.setFromAxisAngle(fwd, p.rot + f * .5)), T1.set(s, s, s)); } bursts.o.setMatrixAt(i, M); }); bursts.o.instanceMatrix.needsUpdate = true;
  { const t = tier(), hot = k.grounded && ((k.drift && (t || k.charge > 150)) || boostKind()), c = boostKind() ? FIRE[boostKind()][1] : TIERS[t][1]; heat.forEach((m, i) => { const off = kart.rear[i]; m.visible = !!hot && off !== undefined; if (!m.visible) return; const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), s = (1.5 + t * .5) * (.85 + Math.random() * .3); m.position.set(k.x + sy * kart.rearZ + cy * off, k.y + .09, k.z + cy * kart.rearZ - sy * off); m.scale.set(s, 1, s); m.material.color.set(c).multiplyScalar(t || !k.drift ? .8 : .35); }); }
  if (tier() !== tierWas) { if (tier() > tierWas) for (const off of kart.rear) { const x = k.x + Math.sin(k.yaw) * kart.rearZ + Math.cos(k.yaw) * off, z = k.z + Math.cos(k.yaw) * kart.rearZ - Math.sin(k.yaw) * off, c = TIERS[tier()]; burst(x, k.y + .4, z, c[0], 1.25, 15, Math.sin(k.dir) * k.speed * .5, 1, Math.cos(k.dir) * k.speed * .5); for (let i = 0; i < 9; i++) spark(x, k.y + .2, z, Math.sin(k.dir) * k.speed * .4 + (Math.random() - .5) * 9, Math.cos(k.dir) * k.speed * .4 + (Math.random() - .5) * 9, c[i % 2], 1, 1.4); } tierWas = tier(); }
  { const kind = boostKind(), b = kind === 'nitro' ? 500 : Math.max(k.boost.mini, k.boost.pad, k.boost.trick); if (b > boostWas + 5) { const c = FIRE[kind]; for (const f of kart.flames) { f.getWorldPosition(T0); const [x, y, z] = [T0.x, T0.y, T0.z]; burst(x, y, z, c[0], 1.15, 11, Math.sin(k.dir) * k.speed * .55, .5, Math.cos(k.dir) * k.speed * .55); for (let i = 0; i < 8; i++) spark(x, y, z, Math.sin(k.dir) * k.speed * .3 + (Math.random() - .5) * 8, Math.cos(k.dir) * k.speed * .3 + (Math.random() - .5) * 8, c[i % 2], .9); } } else if (b && frame % 4 === 0) { const c = FIRE[kind]; for (const f of kart.flames) { f.getWorldPosition(T0); if (Math.random() < .7) spark(T0.x, T0.y, T0.z, Math.sin(k.dir) * k.speed * .3, Math.cos(k.dir) * k.speed * .3, c[0], .6, .7); } } boostWas = b; }
  { const sl = k.drift || k.slip > .2; stepTracks(sl); if (k.grounded) kickUp(sl); }
  chargeFx(kart);
  if (!k.grounded) return;
  const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), sliding = k.drift || (k.exit && k.slip > .2);
  for (const off of kart.rear) {
    const sd = off ? Math.sign(off) : Math.random() < .5 ? -1 : 1, x = k.x + sy * kart.rearZ + cy * off, z = k.z + cy * kart.rearZ - sy * off;
    if (sliding) {
      if (k.driftT % 5 === 0 && k.surf === 'asphalt' && wx === 'clear') puff(x, k.y + .1, z, 0xf2ece0);
    }
    if (k.drift && k.charge > 90) { const t = tier(), c = TIERS[t]; for (let j = 0; j < 2 + t; j++) if (Math.random() < [.4, .85, .9, .95][t]) spark(x, k.y + .08, z, Math.sin(k.dir) * k.speed * .3 + cy * sd * 3, Math.cos(k.dir) * k.speed * .3 - sy * sd * 3, c[Math.random() < .6 ? 0 : 1], [.6, .95, 1.15, 1.3][t] * (.6 + Math.random() * .6), .8 + t * .25); if (t && k.driftT % 3 === 0) puff(x, k.y + .25, z, c[1], .9 + t * .25); if (t && k.driftT % 5 === 0) burst(x, k.y + .12, z, c[0], .32 + t * .1, 8, Math.sin(k.dir) * k.speed * .6, 0, Math.cos(k.dir) * k.speed * .6); }
  }
}
