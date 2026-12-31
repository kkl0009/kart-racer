'use strict';
/* ---- hazard meshes ---- */
const hazGroup = new THREE.Group(); scene.add(hazGroup);
const hazMats = {}, liquidT = { value: 0 };
let slabs = [];
function hazMat(id) {
  if (hazMats[id]) return hazMats[id];
  const n = 256, img = f => canvasTex(n, n, c => { const d = new ImageData(n, n); for (let i = 0; i < n * n; i++) { const q = f(i % n, i / n | 0, i); d.data.set([q[0], q[1], q[2], q[3] ?? 255], i * 4); } c.putImageData(d, 0, 0); });
  const A = noise(n, 4, 4, 21), B = noise(n, 6, 4, 33), rgb = h => [h >> 16, h >> 8 & 255, h & 255], mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));
  if (id === 'oil') { const T = [0x2a2140, 0x123a44, 0x3d2a14, 0x33152f].map(rgb); hazMats.oil = new THREE.MeshStandardMaterial({ map: img((x, y, i) => { const t = (A[i] * 9) % 4, a = t | 0; return mix(mix(T[a], T[(a + 1) % 4], t - a), [10, 9, 14], .35 + B[i] * .5); }), roughness: .06, metalness: .35, envMap: env(), envMapIntensity: .7, transparent: true, opacity: .93, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
  if (id === 'water') {
    const t = img((x, y, i) => { const v = (Math.abs(A[i] - .5) + Math.abs(B[i] - .5)) * 600; return [v, v, v]; }); t.colorSpace = THREE.NoColorSpace;
    const m = hazMats.water = new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: t, bumpScale: .9, roughness: .16, envMap: env(), envMapIntensity: .7, transparent: true, depthWrite: false });
    m.onBeforeCompile = q => { q.uniforms.uT = liquidT;               // gentle swell, foam where it meets the bank, light veins in the shallows
      q.vertexShader = 'attribute float aD; varying float vD; varying vec2 vW; uniform float uT;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = aD; vW = position.xz; transformed.y += (sin(position.x * .6 + uT * 1.5) * .035 + sin(position.z * .85 - uT * 1.9) * .025) * clamp(aD * 3., .3, 1.);');
      q.fragmentShader = 'varying float vD; varying vec2 vW; uniform float uT;\n' + q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float cz = texture2D(bumpMap, vBumpMapUv * 1.6 + vec2(uT * .015, -uT * .02)).r;
        diffuseColor.rgb += (1. - smoothstep(0., .22, cz)) * .3 * (1. - .75 * clamp(vD * .6, 0., 1.));
        float wob = sin(vW.x * 1.7 + uT) * sin(vW.y * 1.9 - uT * .8) * .035 + sin(uT * 1.1) * .025;
        float edge = smoothstep(.13, .03, vD + wob), band = smoothstep(.05, .0, abs(vD - .24 - wob * 2.)) * .45;
        diffuseColor = mix(diffuseColor, vec4(1., 1., 1., .9), clamp(edge + band, 0., 1.) * .85);`); };
  }
  if (id === 'lava') {
    const H = [0x2b0f0a, 0x8a1d08, 0xff5410, 0xffc648].map(rgb);
    const m = hazMats.lava = new THREE.MeshBasicMaterial({ map: img((x, y, i) => { const v = clamp(1 - Math.min(Math.abs(A[i] - .5), Math.abs(B[i] - .5)) * 11, 0, 1) ** 1.3 * 3, a = Math.min(2, v | 0); return mix(H[a], H[a + 1], v - a); }) });
    m.onBeforeCompile = q => { q.uniforms.uT = liquidT;               // two layers sliding over each other, hottest in the deep middle and along the walls
      q.vertexShader = 'attribute float aD; varying float vD; uniform float uT;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = aD; transformed.y += (sin(position.x * .5 + uT * .7) + sin(position.z * .6 - uT * .5)) * .045;');
      q.fragmentShader = 'varying float vD; uniform float uT;\n' + q.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 low = texture2D(map, vMapUv * .5 + vec2(-uT * .009, uT * .013)).rgb;
        diffuseColor.rgb = diffuseColor.rgb * .75 + low * .6;
        diffuseColor.rgb *= mix(.7, 1.2, clamp(vD * 1.1, 0., 1.)) * (.92 + .08 * sin(uT * 1.6));
        diffuseColor.rgb += vec3(1., .42, .06) * smoothstep(.3, .02, vD) * .55;`); };
  }
  if (id === 'glow') hazMats.glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  if (id === 'slab') hazMats.slab = mat(0x2c1c17, { roughness: 1, flatShading: true, emissive: 0x3a0f02 });
  if (id === 'rock') hazMats.rock = snowy(mat(0x8b9490, { roughness: .95, flatShading: true }));
  if (id === 'crust') hazMats.crust = mat(0x33241f, { roughness: 1, flatShading: true, side: THREE.DoubleSide });
  if (id === 'shore') hazMats.shore = snowy(mat(0xffffff, { roughness: 1, side: THREE.DoubleSide, vertexColors: true }), .8);
  if (id === 'tape') hazMats.tape = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, c => { c.fillStyle = '#ffc12e'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#20322d'; for (const o of [-64, 0, 64]) { c.beginPath(); c.moveTo(o, 64); c.lineTo(o + 32, 64); c.lineTo(o + 96, 0); c.lineTo(o + 64, 0); c.fill(); } }), roughness: .6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (id === 'wall') hazMats.wall = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return hazMats[id];
}
function hazMesh(pos, uv, idx, m, col, size = 3, dep) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, size)); if (dep) g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; hazGroup.add(o); return o; }
function blob2(z, e0, e1, rings, yAt, m, colAt) {                 // a wobbly disc, or a ring when e0 > 0
  const pos = [], uv = [], idx = [], col = [], dep = [], seg = 64;
  for (let r = 0; r <= rings; r++) for (let i = 0; i <= seg; i++) { const e = lerp(e0, e1, r / rings), a = i / seg * Math.PI * 2, q = e * wob(z, a), u = Math.cos(a) * q * z.rs, v = Math.sin(a) * q * z.rl, p = z.s === undefined ? V(z.x + u, 0, z.z + v) : place(z.s + u, z.l + v); const bed = p.y + dip(z, e); p.y = yAt(p, e, r, i); pos.push(p.x, p.y, p.z); dep.push(p.y - bed); if (colAt) col.push(...colAt(p.y - bed, e)); uv.push(u / 7, v / 7); }
  for (let r = 0; r < rings; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const o = hazMesh(pos, uv, idx, m, colAt && col, 4, dep); if (o.geometry.attributes.normal.getY(seg * rings >> 1) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; o.geometry.setIndex(idx); o.geometry.computeVertexNormals(); } return o;
}
function rocks(z, n, e0, e1, size, m) {
  const o = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), m, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler();
  for (let i = 0; i < n; i++) { const a = (i + Math.random() * .7) / n * Math.PI * 2, e = lerp(e0, e1, Math.random()), w = e * wob(z, a), u = Math.cos(a) * w * z.rs, v = Math.sin(a) * w * z.rl, p = z.s === undefined ? V(z.x + u, 0, z.z + v) : place(z.s + u, z.l + v), r = lerp(size[0], size[1], Math.random() ** 1.6); p.y += dip(z, e) + r * .15; o.setMatrixAt(i, m4.compose(p, q.setFromEuler(e3.set(Math.random() * 3, Math.random() * 6, Math.random() * 3)), V(r * 1.2, r * .75, r))); }
  o.castShadow = o.receiveShadow = true; o.frustumCulled = false; hazGroup.add(o);
}
const lavaLight = new THREE.PointLight(0xff6a1f, 0, 26, 1.4); scene.add(lavaLight);     // follows the nearest lava so it lights the vehicle
function buildHazards() {
  slabs = [];
  for (const m of [...hazGroup.children]) { m.geometry.dispose(); hazGroup.remove(m); }
  for (const z of zones) {
    const onRoad = z.s !== undefined, lift = y => (p, e) => p.y + y;
    if (z.type === 'oil') blob2(z, 0, 1, 6, lift(.05), hazMat('oil'));
    const surfaceY = level(z), rgba = (a, b, t) => { const c = new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1)); return [c.r, c.g, c.b]; };
    if (z.type === 'shallow' || z.type === 'deep') {          // the deeper it is, the darker and less see-through
      const far = z.type === 'deep' ? 2.6 : 1.1;
      blob2(z, 0, 1.02, 22, () => surfaceY, hazMat('water'), d => [...rgba(0x8fe0dc, z.type === 'deep' ? 0x0b456b : 0x2a8fb0, d / far), lerp(.3, z.type === 'deep' ? .97 : .75, clamp(d / far, 0, 1))]).renderOrder = 2;
      rocks(z, z.type === 'deep' ? 34 : 12, .3, z.type === 'deep' ? 1.12 : .8, z.type === 'deep' ? [.2, .75] : [.08, .2], hazMat('rock'));
    }
    if (z.type === 'deep') blob2(z, 0, 1.15, 20, (p, e) => p.y + dip(z, e) + (e > 1.12 ? -.04 : .05), hazMat('shore'), (d, e) => [...rgba(0xf0d9a2, 0x937650, (1 - e) * 1.7), 1]);
    if (z.type === 'lava') {
      blob2(z, 0, 1.02, 18, () => surfaceY, hazMat('lava'));
      if (!onRoad) blob2(z, .55, 1.16, 12, (p, e) => p.y + dip(z, e) + (e > 1.12 ? -.04 : .05), hazMat('shore'), (d, e) => [...rgba(0x4a332b, 0x1d100c, (1 - e) * 4), 1]);
      const glow = blob2(z, .8, 1.34, 12, (p, e) => p.y + dip(z, e) + .06, hazMat('glow'), (d, e) => { const g = e < 1 ? .5 * smooth((e - .78) / .14) : (1 - (e - 1) / .34) ** 2 * .34; return [g * .9, g * .26, g * .03, 1]; }); glow.renderOrder = 2;
      rocks(z, onRoad ? 30 : 46, .99, 1.09, onRoad ? [.1, .26] : [.25, .7], hazMat('crust'));
      const n = Math.round(z.rs * z.rl * .13) + 3, o = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, .8, .22, 7), hazMat('slab'), n), list = [];             // floating crust
      for (let i = 0; i < n; i++) { const a = i * 2.4, e = Math.sqrt((i + .5) / n) * .74, u = Math.cos(a) * e * z.rs, v = Math.sin(a) * e * z.rl; list.push({ p: onRoad ? place(z.s + u, z.l + v) : V(z.x + u, 0, z.z + v), a, size: .35 + Math.random() * (onRoad ? .5 : 1.3), y: surfaceY }); }
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; hazGroup.add(o); slabs.push({ o, list });
    }
  }
  for (const q of pits) {
    const n = Math.round(q.len / 2), rim = []; const L = q.l - q.w, R = q.l + q.w;                                // walk round the edge
    for (let i = 0; i <= n; i++) rim.push([q.s + q.len * i / n, L, 0, -1]); for (let i = 0; i <= 4; i++) rim.push([q.s + q.len, lerp(L, R, i / 4), 1, 0]);
    for (let i = n; i >= 0; i--) rim.push([q.s + q.len * i / n, R, 0, 1]); for (let i = 4; i >= 0; i--) rim.push([q.s, lerp(L, R, i / 4), -1, 0]);
    const pos = [], uv = [], idx = [], col = [], bands = [[.03, 0xb08a5a], [-.35, 0xb08a5a], [-.36, 0x8a6d48], [-.8, 0x6a5236], [-.81, 0xc98f55], [-2.4, 0x7a5230], [-6, 0x24180f], [-13, 0x050404]], c = new THREE.Color();
    rim.forEach(([s, l]) => bands.forEach(([y, h]) => { const p = place(s, l, y); pos.push(p.x, p.y, p.z); uv.push(0, 0); c.set(h); col.push(c.r, c.g, c.b); }));
    const w = bands.length; for (let i = 0; i < rim.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    hazMesh(pos, uv, idx, hazMat('wall'), col);
    const f = [[q.s, L], [q.s + q.len, L], [q.s, R], [q.s + q.len, R]].flatMap(([s, l]) => place(s, l, -13).toArray()); hazMesh(f, Array(8).fill(0), [0, 1, 2, 1, 3, 2], new THREE.MeshBasicMaterial({ color: 0x050404, side: THREE.DoubleSide }));
    const tp = [], tu = [], ti = []; let run = 0;                                                              // warning tape round the rim
    const side = (s0, l0, s1, l1, os, ol) => { const m = Math.max(1, Math.round(Math.hypot(s1 - s0, l1 - l0) / 2)), at0 = tp.length / 3; for (let i = 0; i <= m; i++) { const s = lerp(s0, s1, i / m), l = lerp(l0, l1, i / m), a = place(s, l, .055), b = place(s + os, l + ol, .055); tp.push(...a.toArray(), ...b.toArray()); tu.push(i * 2, 0, i * 2, 1); } for (let i = 0; i < m; i++) { const a = at0 + i * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
    side(q.s, L, q.s + q.len, L, 0, -.55); side(q.s, R, q.s + q.len, R, 0, .55); side(q.s, L - .55, q.s, R + .55, -.7, 0); side(q.s + q.len, L - .55, q.s + q.len, R + .55, .7, 0); hazMesh(tp, tu, ti, hazMat('tape'));
  }
  sinkTerrain(); setWeather();
}
