'use strict';
/* ================================================================
   STREET ART  everything painted on walls, signs and stickers is drawn here in code
   ================================================================ */
const INK = '#141217', BONE = '#f4eee0', SPRAY = { orange: '#ff5a1f', acid: '#d6ff2b', cyan: '#19d3e6', pink: '#ff2e88', violet: '#7b3cff', yellow: '#ffc21a', red: '#e8202f', white: '#fbf7ee' };
const dice = seed => (seed = Math.abs(seed | 0) % 2147483645 + 1, () => (seed = (seed * 16807) % 2147483647) / 2147483647), FAT = 'Chango, Impact, sans-serif', HAND = '"Sedgwick Ave Display", "Comic Sans MS", cursive', MARK = '"Permanent Marker", "Comic Sans MS", cursive';
function mist(c, x, y, r, col, a = .5) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
function drip(c, x, y, len, w, col) { c.fillStyle = col; c.fillRect(x - w / 2, y, w, len); c.beginPath(); c.arc(x, y + len, w * .75, 0, 7); c.fill(); }
/* a hand-style tag: one quick line with a fat cap */
function tag(c, txt, x, y, size, col, rot = 0, r = dice(txt.length * 77 + size | 0)) {
  c.save(); c.translate(x, y); c.rotate(rot); c.font = `${size}px ${HAND}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = c.strokeStyle = col; c.lineWidth = size * .035; c.lineJoin = 'round'; c.shadowColor = col; c.shadowBlur = size * .1; c.fillText(txt, 0, 0); c.strokeText(txt, 0, 0); c.shadowBlur = 0;
  const w = c.measureText(txt).width; for (let i = 0; i < 3; i++) drip(c, (r() - .5) * w * .9, size * .1, size * (.25 + r() * .5), Math.max(1.5, size * .03), col); c.restore();
}
/* a piece: fat tumbling letters with a block shadow, fades, bubbles, shine and drips */
function piece(c, txt, x, y, size, [hi, lo], edge, o = {}) {
  const r = dice(o.seed || txt.length * 131 + 7), L = [], pad = size * .9; c.save(); c.font = `${size}px ${FAT}`; let w = 0; for (const ch of txt) { const q = ch === ' ' ? size * .34 : c.measureText(ch).width; L.push({ ch, x: w + q / 2, dy: (r() - .5) * size * .2, rot: (r() - .5) * .3, k: .92 + r() * .24 }); w += q * .93; }
  const fit = Math.min(1, (o.max || 1e9) / (w + size * .5)); c.translate(x, y); c.rotate(o.rot ?? -.03); c.scale(fit, fit); c.translate(-w / 2, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (o.cloud !== null) for (let i = 0; i < 16; i++) mist(c, r() * w, (r() - .5) * size * 1.3, size * (.45 + r() * .6), o.cloud || edge, .3);
  const each = (g, f) => L.forEach(q => { if (q.ch === ' ') return; g.save(); g.translate(q.x, q.dy); g.rotate(q.rot); g.scale(q.k, q.k * 1.12); f(q); g.restore(); });
  c.strokeStyle = edge; c.lineWidth = size * .36; each(c, q => c.strokeText(q.ch, 0, 0)); c.strokeStyle = c.fillStyle = o.block || INK; c.lineWidth = size * .15; for (let d = 14; d >= 0; d--) { c.save(); c.translate(d * size * .013, d * size * .016); each(c, q => c.strokeText(q.ch, 0, 0)); c.restore(); }
  const t = document.createElement('canvas'), S = 1.5; t.width = (w + pad * 2) * S; t.height = size * 3 * S; const g = t.getContext('2d'); g.scale(S, S); g.translate(pad, size * 1.5); g.font = c.font; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = g.createLinearGradient(0, -size * .55, 0, size * .6); f.addColorStop(0, hi); f.addColorStop(.48, hi); f.addColorStop(.52, lo); f.addColorStop(1, lo); g.fillStyle = f; each(g, q => g.fillText(q.ch, 0, 0));
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 10; i++) mist(g, r() * w, size * (r() * .5 - .1), size * .4, o.glow || '#ffffff', .28); for (let i = 0; i < w / size * 9; i++) { g.globalAlpha = .8; g.fillStyle = r() < .5 ? hi : o.dot || '#ffffff'; g.beginPath(); g.arc(r() * w, size * (.05 + r() * .5), size * (.015 + r() * .05), 0, 7); g.fill(); } g.globalAlpha = .95; g.strokeStyle = '#ffffff'; g.lineWidth = size * .035; g.setLineDash([size * .34, size * .5]); g.translate(size * .035, size * .045); each(g, q => g.strokeText(q.ch, 0, 0));
  c.drawImage(t, -pad, -size * 1.5, w + pad * 2, size * 3); c.strokeStyle = o.line || INK; c.lineWidth = size * .035; each(c, q => c.strokeText(q.ch, 0, 0)); for (let i = 0; i < L.length * .8; i++) { const q = L[r() * L.length | 0]; if (q.ch !== ' ') drip(c, q.x + (r() - .5) * size * .3, size * .5, size * (.12 + r() * .4), size * .035, r() < .6 ? lo : edge); }
  if (o.crown) { const q = L[0]; c.translate(q.x - size * .1, -size * .92); c.rotate(-.25); c.strokeStyle = o.crown; c.lineWidth = size * .07; c.beginPath(); c.moveTo(-size * .26, size * .16); c.lineTo(-size * .3, -size * .16); c.lineTo(-size * .12, 0); c.lineTo(0, -size * .24); c.lineTo(size * .12, 0); c.lineTo(size * .3, -size * .16); c.lineTo(size * .26, size * .16); c.closePath(); c.stroke(); }
  c.restore();
}
function grime(c, w, h, base, r, k = 1) {                  // stained concrete
  c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 260 * k; i++) { c.fillStyle = r() < .5 ? '#0000000e' : '#ffffff12'; const q = 1 + r() * 4; c.fillRect(r() * w, r() * h, q, q); }
  for (let i = 0; i < w / 26; i++) { const x = r() * w, g = c.createLinearGradient(0, 0, 0, h * (.3 + r() * .7)); g.addColorStop(0, '#1a130c40'); g.addColorStop(1, '#1a130c00'); c.fillStyle = g; c.fillRect(x, 0, 2 + r() * 14, h); }
}
function bricks(c, w, h, a, r) { c.fillStyle = '#857668'; c.fillRect(0, 0, w, h); const bw = 32, bh = 13; for (let y = 0, j = 0; y < h; y += bh, j++) for (let x = -bw; x < w; x += bw) { c.fillStyle = a[r() * a.length | 0]; c.fillRect(x + (j % 2) * bw / 2 + 1, y + 1, bw - 2, bh - 2); } for (let i = 0; i < 30; i++) mist(c, r() * w, r() * h, 60, '#1b120c', .12); }
function ribs(c, w, h, col, r) { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { c.fillStyle = '#ffffff22'; c.fillRect(x, 0, 5, h); c.fillStyle = '#00000038'; c.fillRect(x + 9, 0, 5, h); } for (let i = 0; i < 14; i++) mist(c, r() * w, h * (r() < .5 ? 0 : 1), 50, '#5b2a10', .45); }
const WALLS = [
  (c, w, h, r) => { bricks(c, w, h, ['#8f4a35', '#9c553c', '#7d3f2e', '#a5634a'], r); piece(c, 'SEND IT', w / 2, h * .5, 118, [SPRAY.yellow, SPRAY.orange], SPRAY.cyan, { max: w * .94, crown: SPRAY.white }); tag(c, 'moxie', w * .14, h * .86, 40, SPRAY.white, -.1); },
  (c, w, h, r) => { ribs(c, w, h, '#2f6f86', r); piece(c, 'BIG AIR', w / 2, h * .48, 120, [SPRAY.white, SPRAY.pink], SPRAY.acid, { max: w * .94 }); tag(c, 'NO BRAKES', w * .76, h * .87, 40, SPRAY.acid, .04); },
  (c, w, h, r) => { grime(c, w, h, '#a8a297', r); piece(c, 'ROOST', w / 2, h * .5, 134, [SPRAY.cyan, SPRAY.violet], INK, { max: w * .94, cloud: SPRAY.pink, crown: SPRAY.yellow, block: '#3a1470' }); tag(c, 'dusty', w * .85, h * .2, 38, SPRAY.red, .1); },
  (c, w, h, r) => { ribs(c, w, h, '#b8502e', r); piece(c, 'LOUD', w / 2, h * .48, 140, [SPRAY.acid, '#2fa84f'], SPRAY.white, { max: w * .9, cloud: INK }); tag(c, 'since day one', w * .3, h * .88, 36, SPRAY.white, -.05); },
  (c, w, h, r) => { bricks(c, w, h, ['#77706a', '#857d75', '#6a635e', '#918980'], r); piece(c, 'DIRT KREW', w / 2, h * .5, 108, [SPRAY.orange, SPRAY.red], SPRAY.yellow, { max: w * .95, cloud: SPRAY.violet }); tag(c, 'eko', w * .1, h * .2, 48, SPRAY.cyan, -.15); },
  (c, w, h, r) => { grime(c, w, h, '#8d8a86', r); for (const [x, y, q, s] of [['moxie', .2, SPRAY.pink, 70], ['EKO', .5, INK, 96], ['dusty', .8, SPRAY.cyan, 74], ['hang time', .33, SPRAY.yellow, 60], ['3rd shift', .7, SPRAY.white, 56]].map(([t, x, q, s], i) => [t, [w * x, h * (i < 3 ? .32 : .72)], q, s])) tag(c, x, ...y, s, q, (r() - .5) * .3); },
];
const REST = [['#b0644a', '#bd7156', '#a05640'], ['#a39a90', '#b0a79c', '#958c83']];

/* ---- paintwork: each vehicle has a body colour and a trim colour, sprayed onto textures with tags, chips and dirt ---- */
const PAINT0 = { kart: { main: '#ff6a1f', accent: '#f4f1e8' }, bike: { main: '#1f6fff', accent: '#ff6a1f' }, quad: { main: '#f7b801', accent: '#14a3a8' }, trike: { main: '#d62839', accent: '#f4f1e8' }, buggy: { main: '#8ac926', accent: '#262b2e' }, pit: { main: '#ff4f9a', accent: '#6a3df0' } }, RACE_NO = { kart: '07', bike: '23', quad: '88', trike: '3', buggy: '51', pit: '13' };
const cleanPaint = (q, id) => { const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d; return { main: hex(q?.main, PAINT0[id].main), accent: hex(q?.accent, PAINT0[id].accent) }; };
const paints = Object.fromEntries(Object.keys(PAINT0).map(id => [id, cleanPaint(load('skidloop.paint', {})?.[id], id)]));
const shiny = new Set(); let shine = null;                    // metal and lacquer pick up the sky once it exists
function gloss(m) { shiny.add(m); if (shine) m.envMap = shine(); return m; }
function makeLivery(id, col, big = 1) {
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w * big; c.height = h * big; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const T = { shell: cv(512, 512), side: cv(512, 256), plate: cv(128, 128) }, L = { T, id };
  L.shell = gloss(mat(0xffffff, { map: T.shell, roughness: .36, metalness: .12, envMapIntensity: .32, side: THREE.DoubleSide })); L.side = gloss(mat(0xffffff, { map: T.side, roughness: .36, metalness: .12, envMapIntensity: .32, side: THREE.DoubleSide })); L.plate = mat(0xffffff, { map: T.plate, roughness: .6, side: THREE.DoubleSide });
  L.trim = gloss(mat(0xffffff, { roughness: .45, metalness: .25, envMapIntensity: .4 })); L.steel = gloss(mat(0x8f959a, { metalness: .85, roughness: .36, envMapIntensity: .75 })); L.iron = gloss(mat(0x4a4d52, { metalness: .75, roughness: .5, envMapIntensity: .8 })); L.dark = mat(0x1d1f23, { roughness: .85 }); L.vinyl = mat(0x2a2a2e, { roughness: .62 }); L.lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }); L.tail = new THREE.MeshBasicMaterial({ color: 0xff2b2b }); L.rubber = mat(0x1e2423, { roughness: .95 });
  L.paint = q => {
    const r = dice(id.length * 91 + 5), D = '#17161b', lum = new THREE.Color(q.main).getHSL({}).l, line = lum > .62 ? D : '#f6f3ea'; L.trim.color.set(q.accent);
    const on = (t, w, h, f) => { const c = t.image.getContext('2d'); c.setTransform(big, 0, 0, big, 0, 0); c.fillStyle = q.main; c.fillRect(0, 0, w, h); f(c); t.needsUpdate = true; }, poly = (c, k, ...p) => { c.fillStyle = k; c.beginPath(); p.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...a)); c.fill(); };
    const wear = (c, w, h, low) => { for (let i = 0; i < 70; i++) { c.fillStyle = r() < .5 ? '#d9d4c8bb' : '#1a181cbb'; c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 3); c.fillRect(0, 0, 3 + r() * 13, .8 + r() * 1.3); c.restore(); } low(c); };
    const mud = (c, x, y, s) => { for (let i = 0; i < 9; i++) mist(c, x + (r() - .5) * s * 2, y + (r() - .5) * s, 14 + r() * s * .7, '#6b4d2f', .42); c.fillStyle = '#5e4227'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(x + (r() - .5) * s * 3, y + (r() - .5) * s * 1.6, .8 + r() * 2.8, 0, 7); c.fill(); } };
    on(T.shell, 512, 512, c => {                            // across: underside at both edges, spine in the middle. Up: tail to nose
      poly(c, q.accent, [256, 512], [150, 512], [196, 250], [222, 0], [290, 0], [316, 250], [362, 512]); poly(c, D, [142, 512], [150, 512], [196, 250], [222, 0], [214, 0], [186, 250]); poly(c, D, [370, 512], [362, 512], [316, 250], [290, 0], [298, 0], [326, 250]); poly(c, q.main, [226, 512], [286, 512], [272, 300], [240, 300]);
      for (const s of [-1, 1]) { const x = v => 256 + s * v; poly(c, D, [x(96), 60], [x(210), 190], [x(210), 260], [x(96), 130]); poly(c, q.accent, [x(100), 84], [x(206), 206], [x(206), 238], [x(100), 116]); poly(c, line, [x(92), 330], [x(206), 420], [x(206), 432], [x(92), 342]); }
      tag(c, 'EKO', 118, 390, 58, line, -.5, r); tag(c, 'moxie', 396, 330, 48, line, .5, r); for (let i = 0; i < 5; i++) mist(c, r() * 512, r() * 512, 60, q.accent, .22);
      wear(c, 512, 512, () => { for (const x of [0, 512, 30, 482]) for (let y = 30; y < 512; y += 90) mud(c, x, y, 34); });
    });
    on(T.side, 512, 256, c => {                             // seen from the side, rear at the left
      poly(c, D, [0, 210], [170, 60], [330, 120], [512, 6], [512, 78], [330, 190], [180, 130], [0, 256]); poly(c, q.accent, [0, 222], [172, 78], [330, 136], [512, 24], [512, 62], [330, 174], [180, 114], [0, 246]); poly(c, line, [190, 40], [330, 96], [470, 10], [440, 10], [328, 82], [200, 30]);
      piece(c, 'AIR', 120, 74, 62, ['#ffffff', q.accent], D, { cloud: null, rot: -.1 }); tag(c, 'send it', 400, 214, 40, line, -.12, r); wear(c, 512, 256, () => { for (let x = 20; x < 512; x += 80) mud(c, x, 256, 36); });
    });
    on(T.plate, 128, 128, c => { c.fillStyle = '#f2ecdc'; c.fillRect(0, 0, 128, 128); c.strokeStyle = D; c.lineWidth = 7; c.strokeRect(6, 6, 116, 116); c.fillStyle = D; c.font = `76px ${FAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(64, 68); c.rotate(-.05); c.fillText(RACE_NO[id], 0, 0, 104); c.restore(); mud(c, 64, 126, 24); });
  };
  L.dispose = () => { for (const t in T) T[t].dispose(); for (const k in L) if (L[k]?.isMaterial) { shiny.delete(L[k]); L[k].dispose(); } }; L.paint(col); return L;
}
const LIVERY = Object.fromEntries(Object.keys(PAINT0).map(id => [id, makeLivery(id, paints[id], 1.5)]));
