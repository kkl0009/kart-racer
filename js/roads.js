'use strict';
/* ---- road surfaces: textures are painted in code, 8 m to a tile ---- */
const TILE = 8, roadGroup = new THREE.Group(); scene.add(roadGroup);
function noise(n, cells, oct, seed) {                    // tiling value noise, 0..1
  const out = new Float32Array(n * n); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, cells *= 2, amp *= .5) {
    sum += amp; const g = new Float32Array(cells * cells); let r = seed * 7919 + o * 104729 + 1;
    for (let i = 0; i < g.length; i++) { r = (r * 16807) % 2147483647; g[i] = r / 2147483647; }
    for (let y = 0; y < n; y++) { const fy = y / n * cells, y0 = fy | 0, ty = smooth(fy - y0), a = y0 * cells, b = (y0 + 1) % cells * cells;
      for (let x = 0; x < n; x++) { const fx = x / n * cells, x0 = fx | 0, tx = smooth(fx - x0), x1 = (x0 + 1) % cells; out[y * n + x] += amp * lerp(lerp(g[a + x0], g[a + x1], tx), lerp(g[b + x0], g[b + x1], tx), ty); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
let envTex = null;
function env() {                                          // soft sky reflection for wet and icy surfaces
  if (envTex) return envTex;
  const sc = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 12), c = [], p = g.attributes.position, t = new THREE.Color(), a = new THREE.Color(0xfff2d8), b = new THREE.Color(0x5fb0d2), e = new THREE.Color(0x8a9a8c);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; y < -.05 ? t.copy(e) : t.lerpColors(a, b, smooth(y * 1.6)); c.push(t.r, t.g, t.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromScene(sc, .02).texture; pm.dispose(); return envTex;
}
const surfMats = {};
function surfMat(id) {
  if (surfMats[id]) return surfMats[id];
  if (id === 'asphalt') return surfMats[id] = snowy(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: .85 }), .66);
  const n = 512, A = noise(n, 4, 5, 3 + id.length), B = noise(n, 32, 3, 11 + id.charCodeAt(0)), col = new ImageData(n, n), hgt = new ImageData(n, n), rgh = new ImageData(n, n);
  const hex = h => [h >> 16, h >> 8 & 255, h & 255], mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));
  const PAL = {
    grass: [0x7fa332, 0xa8c44c], sand: [0xd3a761, 0xf0d197], mud: [0x4a2e18, 0x8a5d36], snow: [0xc6d6ea, 0xeef3fa], ice: [0x5f9fbd, 0xa9d3e2],
  }[id].map(hex);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = A[i], b = B[i]; let t, h, ro = 1, c;
    if (id === 'grass') { const mown = (x * 4 / n | 0) % 2 ? .16 : -.16; t = .5 + (a - .5) * 1.1 + (b - .5) * .9 + mown; h = b; }
    else if (id === 'sand') { const rip = .5 + .5 * Math.sin((y / n * 14 + (a - .5) * 3.2) * Math.PI * 2); t = .2 + rip * .5 + (b - .5) * .5 + (a - .5) * .5; h = rip * .7 + b * .3; }
    else if (id === 'mud') { const wet = smooth((.47 - a) * 9); t = (a - .3) * 1.5 + (b - .5) * .6; h = lerp(a * .75 + b * .35, .36, wet); ro = lerp(.75, .06, wet); t = lerp(t, -.1, wet * .8); }
    else if (id === 'snow') { t = .35 + (a - .5) * 1.8 + (b - .5) * .5; h = a * .8 + b * .2; }
    else { t = .35 + (a - .5) * 2.2; h = a * .3; ro = lerp(.05, .28, smooth((a - .5) * 5)); }
    c = mix(PAL[0], PAL[1], t); const q = i * 4;
    for (let j = 0; j < 3; j++) { col.data[q + j] = c[j]; hgt.data[q + j] = h * 255; rgh.data[q + j] = ro * 255; } col.data[q + 3] = hgt.data[q + 3] = rgh.data[q + 3] = 255;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lines = (c, list) => { for (const off of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) for (const p of list) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x + off[0], y + off[1]) : c.moveTo(x + off[0], y + off[1])); c.stroke(); } };
  const cracks = []; if (id === 'ice') for (let i = 0; i < 9; i++) { let x = rnd(0, n), y = rnd(0, n), h = rnd(0, 6.28); const p = [[x, y]]; for (let j = 0; j < 9; j++) { h += rnd(-.6, .6); x += Math.cos(h) * 26; y += Math.sin(h) * 26; p.push([x, y]); if (Math.random() < .25) cracks.push([[x, y], [x + Math.cos(h + 1) * 34, y + Math.sin(h + 1) * 34]]); } cracks.push(p); }
  const tex = (img, extra, srgb) => { const t = canvasTex(n, n, c => { c.putImageData(img, 0, 0); extra?.(c); }); if (!srgb) t.colorSpace = THREE.NoColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({
    map: tex(col, c => {
      if (id === 'grass') { c.lineWidth = 1.3; for (let i = 0; i < 5200; i++) { const x = rnd(0, n), y = rnd(0, n); c.strokeStyle = ['#6f942a66', '#bcd65c66', '#56782466'][i % 3]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-3, 3), y + rnd(4, 10)); c.stroke(); } }
      if (id === 'sand') for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? '#b98a4a55' : '#fff3d680'; c.fillRect(rnd(0, n), rnd(0, n), 1.5, 1.5); }
      if (id === 'mud') for (let i = 0; i < 120; i++) { c.fillStyle = i % 2 ? '#38220f88' : '#a0744a77'; c.beginPath(); c.ellipse(rnd(4, n - 4), rnd(4, n - 4), rnd(1, 4), rnd(1, 3), rnd(0, 3), 0, 7); c.fill(); }
      if (id === 'snow') for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#b9d0ea'; c.fillRect(rnd(0, n), rnd(0, n), 1.5, 1.5); }
      if (id === 'ice') { c.strokeStyle = '#ffffff70'; c.lineWidth = 4; lines(c, cracks); c.strokeStyle = '#ffffffd0'; c.lineWidth = 1.2; lines(c, cracks); }
    }, true),
    bumpMap: tex(hgt), bumpScale: { grass: 2, sand: 3, mud: 5, snow: 3, ice: .5 }[id], roughness: 1,
  });
  if (id === 'mud' || id === 'ice') { m.roughnessMap = tex(rgh); m.envMap = env(); m.envMapIntensity = id === 'ice' ? .45 : .5; }
  return surfMats[id] = id === 'snow' ? m : snowy(m, { ice: .5, grass: .8 }[id] ?? .7);
}
const fringeMats = {}, fringeMat = id => fringeMats[id] ??= (id === 'snow' ? q => q : q => snowy(q, .7))(Object.assign(surfMat(id).clone(), { transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
/* Water and lava on the road sit in basins: that part of the road is cut out and relaid as a fine, dished patch. */
const patches = () => zones.filter(z => z.s !== undefined && z.type !== 'oil').map(z => { const a = Math.floor(z.s - z.rs * 1.18), b = Math.ceil(z.s + z.rs * 1.18), l0 = Math.max(-HALF, z.l - z.rl * 1.18), l1 = Math.min(HALF, z.l + z.rl * 1.18); return { z, s: a, len: b - a, l: (l0 + l1) / 2, w: (l1 - l0) / 2 }; });
const cuts = () => [...pits, ...patches()];
function layPatch(p) {
  const id = surfAt(p.z.s), nl = Math.ceil(p.w * 2 / .38), ns = p.len * 2, pos = [], uv = [], idx = [];
  for (let j = 0; j <= ns; j++) for (let i = 0; i <= nl; i++) { const s = p.s + j / 2, l = lerp(p.l - p.w, p.l + p.w, i / nl), q = place(s, l, .03); q.y += dip(p.z, inZone(p.z, 0, 0, { s, l })); pos.push(q.x, q.y, q.z); id === 'asphalt' ? uv.push((l + HALF) / (2 * HALF), s / 20) : uv.push((l + HALF) / TILE, s / TILE); }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nl; i++) { const a = j * (nl + 1) + i, b = a + 1, c = a + nl + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, surfMat(id)); m.receiveShadow = true; roadGroup.add(m);
}
function sheet(i0, i1, step, cols, material, id, alpha) {   // cols: [offset, height at s]; one smooth grid
  const pos = [], uv = [], rgba = [], idx = [], w = cols.length, holes = cuts().filter(p => p.s < i1 && p.s + p.len > i0), rows = Math.max(1, Math.ceil((i1 - i0) / step));
  for (let j = 0; j <= rows; j++) { const s = Math.min(i1, i0 + j * step); cols.forEach(([l, h], i) => { const p = place(s, l, h(s)); pos.push(p.x, p.y, p.z); id === 'asphalt' ? uv.push((l + HALF) / (2 * HALF), s / 20) : uv.push((l + HALF) / TILE, s / TILE); if (alpha) rgba.push(1, 1, 1, alpha(s, i)); }); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) { if (holes.length) { const s = i0 + (j + .5) * step, l = (cols[i][0] + cols[i + 1][0]) / 2; if (holes.some(p => s >= p.s && s < p.s + p.len && l > p.l - p.w && l < p.l + p.w)) continue; } const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (alpha) g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; roadGroup.add(m); return m;
}
function layPark() {
  const id = road === 'mixed' ? 'asphalt' : road, step = PARK.len / 260;
  const ring = (cols, m, uvOf, col) => { const pos = [], uv = [], c4 = [], idx = [], w = cols.length, c = new THREE.Color();
    for (let j = 0; j < 260; j++) for (const a of [j * step, (j + 1) * step]) cols.forEach(([o, y]) => { const p = parkAt(a, o, y); pos.push(p.x, p.y, p.z); uv.push(...uvOf(a, o)); if (col) { c.set(col(j)); c4.push(c.r, c.g, c.b); } });
    for (let j = 0; j < 260; j++) for (let i = 0; i < w - 1; i++) { const a = j * 2 * w + i, b = a + 1, d = a + w, e = d + 1; idx.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(c4, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; roadGroup.add(o); };
  ring([-1, -.5, 0, .5, 1].map(q => [q * PARK.W, .03]), surfMat(id), id === 'asphalt' ? (a, o) => [(o + PARK.W) / (2 * PARK.W), a / 20] : (a, o) => [(o + PARK.W) / TILE, a / TILE]);
  parkEdge ??= snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), .6);
  for (const sd of [-1, 1]) ring([[sd * (PARK.W - .1), .04], [sd * (PARK.W + .4), .1], [sd * (PARK.W + 1), .04], [sd * (PARK.W + 2.4), -.34]], parkEdge, () => [0, 0], j => j % 2 ? 0xfff3da : 0xe8488a);
}
const ROADART = [], artMats = {};      // arrows before the bends, tags on the straights: along, length, across, half width, what
for (const [n, i] of Object.entries(mark)) if (n.endsWith('0')) { const a = at(i), b = at(i + 14); ROADART.push([i - 30, 12, 0, 4, a.tx * b.tz - a.tz * b.tx > 0 ? 'right' : 'left']); }
ROADART.push([14, 22, 0, 8, 'name'], [N - 60, 16, -4, 5, 'tag'], [280, 16, 3, 5, 'tag2']);
function layArt(s, len, l, w, k) {
  const m = artMats[k] ??= snowy(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: canvasTex(512, 512, (c, W, H) => { const r = dice(k.length * 9); c.save(); if (k === 'name') { c.translate(W / 2, H / 2); c.scale(1, 1.5); piece(c, 'AIR', 0, -75, 150, [SPRAY.acid, SPRAY.cyan], SPRAY.pink, { cloud: INK, max: 440 }); piece(c, 'TIME', 0, 85, 150, [SPRAY.yellow, SPRAY.orange], SPRAY.pink, { cloud: INK, max: 470 }); } else if (k.startsWith('tag')) { tag(c, k === 'tag' ? 'send it' : 'EKO', W / 2, H / 2, 190, k === 'tag' ? SPRAY.white : SPRAY.pink, -.15); } else { if (k === 'left') { c.translate(W, 0); c.scale(-1, 1); } c.shadowColor = SPRAY.orange; c.shadowBlur = 22; c.strokeStyle = SPRAY.orange; c.lineWidth = 70; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(150, 440); c.lineTo(150, 300); c.quadraticCurveTo(150, 190, 260, 190); c.lineTo(400, 190); c.moveTo(310, 80); c.lineTo(420, 190); c.lineTo(310, 300); c.stroke(); for (let i = 0; i < 7; i++) drip(c, 120 + r() * 60, 440, 20 + r() * 40, 7, SPRAY.orange); } c.restore(); }) }), .8);
  const pos = [], uv = [], idx = [], n = 12; for (let j = 0; j <= n; j++) for (const [i, q] of [-1, -.33, .33, 1].entries()) { const p = place(s + len * j / n, l + q * w, .05); pos.push(p.x, p.y, p.z); uv.push((q + 1) / 2, j / n); if (j && i) { const a = j * 4 + i; idx.push(a - 5, a - 4, a - 1, a - 4, a, a - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; roadGroup.add(o);
}
const tuftMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function buildRoad() {
  skyT = 0;
  for (const m of [...roadGroup.children]) { m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); roadGroup.remove(m); }
  patches().forEach(layPatch); layPark();
  for (const [s, len, l, w, k] of ROADART) if ([0, .5, 1].every(q => surfAt(s + len * q) === 'asphalt')) layArt(s, len, l, w, k);
  const list = sections(), across = (n, y) => Array.from({ length: n + 1 }, (_, i) => [lerp(-HALF, HALF, i / n), () => y]);
  list.forEach(([a, id], n) => {
    const b = n + 1 < list.length ? list[n + 1][0] : N, whole = list.length === 1;
    const edges = [...new Set([...across(6, .03).map(q => q[0]), ...cuts().filter(p => p.s < b && p.s + p.len > a).flatMap(p => [p.l - p.w, p.l + p.w])])].sort((m, n) => m - n);
    sheet(a, b, 1, edges.map(l => [l, () => .03]), surfMat(id), id);
    if (!whole && a > 0) sheet(a - 7, a, .5, across(18, .045), fringeMat(id), id, (s, i) => clamp((s - a + 7) / 7 * 1.5 - .15 + .45 * (Math.sin(i * 2.3 + a) * Math.sin(i * .9 + 1) + .4 * Math.sin(s * 1.9 + i * 1.7)) * (1 - (s - a + 7) / 7), 0, 1) * (s > a - 6.9 ? 1 : 0));
    const top = { snow: .34, sand: .24, mud: .13 }[id];
    if (top) for (const sd of [-1, 1]) {                    // banks pushed up along the edges
      const end = s => whole ? 1 : smooth((s - a) / 8) * smooth((b - s) / 8), lump = (s, q) => end(s) * top * (.72 + .28 * Math.sin(s * .55 + q * 2 + sd) * Math.sin(s * .21 + q));
      const cols = [[HALF - 1.5, () => .02], [HALF - .5, s => .02 + lump(s, 1) * .55], [HALF + .5, s => lump(s, 2)], [HALF + 1.5, s => lump(s, 3) * .75], [HALF + 2.9, () => -.06]].map(([l, h]) => [l * sd, h]);
      sheet(a, b, 1, cols, surfMat(id), id).material.side = THREE.DoubleSide;
    }
    if (id === 'grass') {                                   // tufts
      const len = b - a, count = Math.min(coarse ? 2200 : 6500, len * 2 * HALF * 1.1 | 0), g = new THREE.BufferGeometry(), v = [];
      for (let i = 0; i < 5; i++) { const t = i * 1.257, x = Math.cos(t) * .07, z = Math.sin(t) * .07, o = [Math.sin(t) * .022, Math.cos(t) * .022]; v.push(x - o[0], 0, z + o[1], x + o[0], 0, z - o[1], x * 2.4, .16 + (i % 3) * .05, z * 2.4); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      const o = new THREE.InstancedMesh(g, tuftMat, count), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), c = new THREE.Color(), y = V(0, 1, 0);
      for (let i = 0; i < count; i++) { const s = a + Math.random() * len, l = (Math.random() * 2 - 1) * (HALF + .4), p = place(s, l, .02), gg = ground(p.x, p.z), z = gg.feat || gg.zone || gg.pit || gg.pipe ? 0 : .7 + Math.random() * .8; o.setMatrixAt(i, m4.compose(p, q4.setFromAxisAngle(y, Math.random() * 6.3), V(z, z, z))); o.setColorAt(i, c.set([0x86ad33, 0xa6c848, 0x6f9429][i % 3])); }
      o.frustumCulled = false; roadGroup.add(o);
    }
  });
}
