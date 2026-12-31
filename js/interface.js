'use strict';
/* ================================================================
   INTERFACE
   ================================================================ */
const btnNames = a => map[a].map(i => BTN[i]).join(' or ') || 'Not set';
const KN = { accel: 'W or ↑', brake: 'S or ↓', drift: 'Space', cell: 'Shift', look: 'C', kick: 'F', trickA: 'Q', trickB: 'E' };
function drawPick() { document.querySelectorAll('[data-area]').forEach(e => { e.innerHTML = [['loop', 'Test loop', '#ff6a2b'], ['park', 'Trick park', '#e8488a']].map(([id, n, c]) => `<button data-g="${id}" aria-pressed="${id === area}"><i style="background:${c}"></i>${n}</button>`).join(''); });
  document.querySelectorAll('[data-haz]').forEach(e => { e.innerHTML = Object.entries(HAZ).map(([id, [n, c]]) => `<button data-h="${id}" class="${haz.has(id) ? '' : 'off'}" aria-pressed="${haz.has(id)}"><i style="background:${c}"></i>${n}</button>`).join(''); });
  const dots = (list, on) => list.map(([id, n, c]) => `<button data-id="${id}" aria-pressed="${id === on}"><i style="background:${c}"></i>${n}</button>`).join('');
  document.querySelectorAll('[data-wx]').forEach(e => { e.innerHTML = dots(Object.entries(WEATHER).map(([id, q]) => [id, q.name, q.dot]), wx); });
  document.querySelectorAll('[data-tod]').forEach(e => { e.innerHTML = dots([...Object.entries(TIMES).map(([id, q]) => [id, q.name, q.dot]), ['moving', 'Moving', 'linear-gradient(90deg,#ffb98a,#6fbad6 35%,#ff7a45 65%,#1c2a55)']], tod); });
  document.querySelectorAll('[data-roads]').forEach(e => { e.innerHTML = [['mixed', 'Mixed', 'conic-gradient(#5b5f6b 0 17%,#8db53c 0 33%,#e3bd78 0 50%,#6b4527 0 67%,#fff 0 83%,#9fdcf0 0)'], ...Object.entries(SURF).map(([id, q]) => [id, q.name, q.dot])].map(([id, n, c]) => `<button data-r="${id}" aria-pressed="${id === road}"><i style="background:${c}"></i>${n}</button>`).join(''); });
  document.querySelectorAll('[data-pick]').forEach(e => { e.innerHTML = Object.entries(VEHICLES).map(([id, v]) => `<button data-v="${id}" aria-pressed="${id === vid}"><b>${v.name}</b>${v.about}</button>`).join(''); }); $('tname').textContent = VH.name + ' tuning'; }
document.querySelectorAll('[data-pick]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setVehicle(b.dataset.v); });
document.querySelectorAll('[data-roads]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setRoad(b.dataset.r); });
document.querySelectorAll('[data-haz]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setHaz(b.dataset.h); });
for (const [q, set] of [['wx', setWx], ['tod', setTod]]) document.querySelectorAll(`[data-${q}]`).forEach(e => e.onclick = a => { const b = a.target.closest('button'); if (b) set(b.dataset.id); });
document.querySelectorAll('[data-area]').forEach(e => e.onclick = q => { const b = q.target.closest('button'); if (b) setArea(b.dataset.g); });
function drawRider() {
  const row = (key, name, now = outfit) => `<div class="swatch" role="group" aria-label="${name} colour"><span>${name}</span>` + SUITS.map(([n, c]) => `<button data-k="${key}" data-c="${c}" aria-label="${n}" title="${n}" aria-pressed="${now[key] === c}" style="background:${c}"></button>`).join('') + `<input type="color" data-k="${key}" value="${now[key]}" aria-label="Any ${name.toLowerCase()} colour" title="Pick any colour"></div>`;
  document.querySelectorAll('[data-rider]').forEach(e => { if (e.contains(document.activeElement) && document.activeElement.type === 'color') return; e.innerHTML = `<div class="roads" role="group" aria-label="Body type" style="grid-template-columns:1fr 1fr;margin-bottom:10px">` + [['m', 'Masculine'], ['f', 'Feminine']].map(([id, n]) => `<button data-b="${id}" aria-pressed="${outfit.body === id}" style="justify-content:center">${n}</button>`).join('') + '</div>' + row('main', 'Suit') + row('accent', 'Suit trim'); });
  document.querySelectorAll('[data-paint]').forEach(e => { if (e.contains(document.activeElement) && document.activeElement.type === 'color') return; e.innerHTML = row('main', VH.name + ' paint', paints[vid]) + row('accent', VH.name + ' trim', paints[vid]); });
}
for (const [sel, set] of [['rider', q => setLook(q)], ['paint', q => setPaint(q)]]) document.querySelectorAll(`[data-${sel}]`).forEach(e => { e.onclick = q => { const b = q.target.closest('button'); if (b) set(b.dataset.b ? { body: b.dataset.b } : { [b.dataset.k]: b.dataset.c }); }; e.oninput = q => { if (q.target.type === 'color') set({ [q.target.dataset.k]: q.target.value }); }; e.onchange = q => { q.target.blur(); drawRider(); }; });
drawRider();
{ // the painted logo, and the wall behind the menus
  const c = $('logo').getContext('2d'); piece(c, 'AIR', 330, 200, 200, [SPRAY.acid, SPRAY.cyan], SPRAY.white, { cloud: SPRAY.violet, crown: SPRAY.pink, rot: -.07 }); piece(c, 'TIME', 590, 410, 205, [SPRAY.yellow, SPRAY.pink], SPRAY.white, { cloud: SPRAY.orange, rot: -.05, max: 720 });
  const w = document.createElement('canvas'); w.width = 470; w.height = 900; const g = w.getContext('2d'), r = dice(21); grime(g, 470, 900, '#24212a', r, 1.5); for (let y = 0; y < 900; y += 150) { g.fillStyle = '#00000055'; g.fillRect(0, y, 470, 3); } g.globalAlpha = .5; for (const [t, x, y, s, q, a] of [['moxie', 340, 120, 96, '#3d3648', -.2], ['EKO', 120, 330, 130, '#3a3050', .1], ['dusty', 340, 520, 100, '#2f3d48', -.12], ['roost', 130, 730, 110, '#45303f', .08], ['go big', 340, 850, 80, '#3d3648', -.05]]) tag(g, t, x, y, s, q, a, r); document.body.style.setProperty('--wall', `url(${w.toDataURL()})`);
}
function drawTricks() {
  const a = touchOn ? 'Trick 1' : btnNames('trickA'), b = touchOn ? 'Trick 2' : btnNames('trickB'), both = touchOn ? '1 + 2' : `${a} + ${b}`, T = TRICKS[vid];
  const table = T => `<table class="keys" style="margin:8px 0 18px;font-size:16px"><thead><tr><th></th><th>${a}</th><th>${b}</th><th>${both}</th></tr></thead><tbody>` + [['up', 'Up'], ['down', 'Down'], ['left', 'Left'], ['right', 'Right']].map(([d, n]) => `<tr><td><b>${n}</b></td><td>${T.A[d].name}</td><td>${T.B[d].name}</td><td>${T.AB[d].name}</td></tr>`).join('') + '</tbody></table>';
  document.querySelectorAll('[data-tricks]').forEach(e => { e.innerHTML = `<h2 style="font-size:20px;margin:18px 0 2px">${VH.name} tricks</h2><p style="font-size:16px;margin:0">${touchOn ? 'In the air, aim with your left thumb or swipe on the right, then tap.' : 'In the air, hold a direction on the left stick or D-pad and press.'} Land before a trick ends and you bail.</p>` + table(T) + `<h2 style="font-size:20px;margin:18px 0 2px">Paraglider tricks</h2><p style="font-size:16px;margin:0">With the wing open, use the same buttons. ${touchOn ? 'Swipe on the right' : 'Tap the D-pad'} to roll or loop, wing and all. Each one you finish gives you a little lift.</p>` + table(GLIDES[vid]); });
}
function drawKeys() {
  drawTricks();
  const rows = [['Steer', 'Left stick', 'A D or ← →'], ...Object.keys(ACTIONS).map(a => [ACTIONS[a][0], btnNames(a), KN[a]]), ['Look around', 'Right stick, on the ground or gliding. Click it to snap back', 'Drag the mouse'], ['Front or back flip', 'Tap the D-pad or flick the right stick, up or down', 'Tap I or K'], ['Barrel roll', 'Same, left or right', 'Tap J or L'], ...(VH.wheelies ? [['Wheelie', 'D-pad, up to lift and down to drop, on the ground', 'I and K']] : []), ['Taunts', 'D-pad on the ground: left, right or down', 'J, L or K'], ['Glide', 'Left stick: pull back to climb, push forward to dive. Brake folds the glider', 'K climbs, I dives'], ['Change vehicle', 'D-pad left or right, in this menu', 'V'], ['Change road', 'D-pad up or down, in this menu', 'G'], ['Loop or trick park', 'LB, in this menu', 'P'], ['Back to track', 'Button in the pause menu', 'R'], ['Next weather', 'X, in this menu', 'N, any time'], ['Next time of day', 'RB, in this menu', 'Y, any time'], ['Hazards on or off', 'Y, in this menu', 'B'], ['Next song', 'Click the right stick, in this menu', 'O, any time'], ['Music on or off', 'Button in the menus', 'U'], ['Menu / restart', 'Menu / View', 'Esc / Backspace']];
  if (touchOn) {
    $('keyhead').innerHTML = '<tr><th>Action</th><th>Touch</th></tr>';
    $('keyrows').innerHTML = [['Steer', 'Drag your left thumb anywhere on the left side'], ['Drive', autoGas ? 'Automatic' : 'Hold Go'], [VH.noHop ? 'Drift' : 'Hop and drift', VH.noHop ? 'Hold Drift and steer to powerslide' : 'Hold Drift'], ['Trick', 'In the air, aim with your left thumb and tap Trick 1, Trick 2 or 1 + 2'], ['Nitrous', 'Collect blue bottles, then hold Nitro'], ['Kick', 'Tap Kick when it appears: a racer is close enough'], ['Look around', 'Hold the eye button and slide your thumb. Tap it to snap back'], ['Flip or roll', 'In the air, swipe on the right side. Tap a trick button straight after to turn it into that trick'], ...(VH.wheelies ? [['Wheelie', 'On the ground, swipe up on the right side. Swipe down to drop it']] : []), ['Taunts', 'On the ground, swipe left, right or down on the right side'], ['Glide', 'Off the pink ramp: drag your left thumb down to climb, up to dive. Brake folds the glider'], ['Start boost', 'Hold Drift just after the 2'], ['Slow or reverse', 'Hold Brake']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); return;
  }
  $('keyhead').innerHTML = '<tr><th>Action</th><th>Xbox controller</th><th>Keyboard</th></tr>';
  $('keyrows').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
}
function drawRemap() {
  $('remap').innerHTML = Object.keys(ACTIONS).map(a => `<button data-a="${a}" style="display:flex;justify-content:space-between;align-items:center"><span>${ACTIONS[a][0]}</span><span>${capture === a ? 'Press a button…' : btnNames(a)}</span></button>`).join('');
  drawKeys();
}
$('remap').onclick = e => { const b = e.target.closest('button'); if (b) { capture = capture === b.dataset.a ? null : b.dataset.a; drawRemap(); } };
$('remapreset').onclick = () => { map = defMap(); save('skidloop.map2', map); capture = null; drawRemap(); };
$('start').onclick = () => { wakeAudio(); restart(); };
$('online').onclick = () => document.querySelector('#title [data-net]').scrollIntoView({ block: 'start' });
$('resume').onclick = () => { capture = null; setMode(resumeTo); }; $('restart').onclick = () => { capture = null; restart(); };
const drawLook = () => { $('look2003').textContent = 'Low-res console picture: ' + (retro ? 'on' : 'off'); }; $('look2003').onclick = () => { retro = !retro; save('skidloop.lowres', retro); drawLook(); }; drawLook();
const drawFlash = () => { $('flash').textContent = 'Lightning flashes: ' + (flashOn ? 'on' : 'off'); }; $('flash').onclick = () => { flashOn = !flashOn; save('skidloop.flash', flashOn); drawFlash(); }; drawFlash();
$('mute').onclick = toggleMute; $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on');
$('full').onclick = () => { const p = document.documentElement.requestFullscreen?.(); if (!p) $('full').textContent = 'Not available here'; p?.then(() => touchOn && screen.orientation?.lock?.('landscape')).catch(() => { if (!document.fullscreenElement) $('full').textContent = 'Not available here'; }); };
function toggleTune() { $('tune').hidden = !$('tune').hidden; $('dial').style.right = $('tune').hidden ? '' : '376px'; $('hints').style.visibility = $('tune').hidden ? '' : 'hidden'; }
$('opentune').onclick = () => { capture = null; if ($('tune').hidden) toggleTune(); if (!touchOn) setMode(resumeTo); };
$('recover').onclick = () => { capture = null; recover(); setMode(resumeTo); }; $('tclose').onclick = () => { toggleTune(); $('tclose').blur(); };
const shown = (v, st) => String(+v.toFixed(st < .01 ? 3 : st < 1 ? 2 : 0));
function drawTune() {
  $('sliders').innerHTML = Object.entries(TUNING).map(([g, rows]) => (rows.every(q => VH.hide.includes(q[0])) ? '' : `<h3>${g}</h3>`) + rows.filter(q => !VH.hide.includes(q[0])).map(([key, label, , a, b, st, hint]) => `<label class="${P[key] !== DEF[key] ? 'ch' : ''}"><span>${label}</span><output>${shown(P[key], st)}</output><input type="range" id="p-${key}" min="${a}" max="${b}" step="${st}" value="${P[key]}">${hint ? `<small>${hint}</small>` : ''}</label>`).join('')).join('');
}
function drawSurfs() {
  const open = [...document.querySelectorAll('#surfs [open]')].map(e => e.dataset.s);
  $('surfs').innerHTML = Object.entries(SURF).map(([id, q]) => `<details data-s="${id}" ${open.includes(id) ? 'open' : ''}><summary>${q.name}</summary>` + SURF_TUNE.map(([key, label, a, b, st]) => `<label class="${q[key] !== SURF_DEF[id][key] ? 'ch' : ''}"><span>${label}</span><output>${shown(q[key], st)}</output><input type="range" id="s-${id}-${key}" min="${a}" max="${b}" step="${st}" value="${q[key]}"></label>`).join('') + '</details>').join('');
}
const surfDiff = () => { const o = {}; for (const id in SURF) for (const [key] of SURF_TUNE) if (SURF[id][key] !== SURF_DEF[id][key]) (o[id] ??= {})[key] = SURF[id][key]; return o; };
$('surfs').oninput = e => { const [, id, key] = e.target.id.split('-'), st = SURF_TUNE.find(q => q[0] === key)[4]; SURF[id][key] = +e.target.value; e.target.previousElementSibling.textContent = shown(SURF[id][key], st); e.target.parentNode.classList.toggle('ch', SURF[id][key] !== SURF_DEF[id][key]); save('skidloop.surf', surfDiff()); };
$('surfs').onpointerup = e => { if (e.target.matches('input')) e.target.blur(); };
$('sliders').oninput = e => { const key = e.target.id.slice(2), r = Object.values(TUNING).flat().find(r => r[0] === key); P[key] = +e.target.value; e.target.previousElementSibling.textContent = shown(P[key], r[5]); e.target.parentNode.classList.toggle('ch', P[key] !== DEF[key]); save(tuneKey(), Object.fromEntries(Object.entries(P).filter(([q, v]) => v !== DEF[q]))); };
$('sliders').onpointerup = e => e.target.blur?.();
$('treset').onclick = () => { Object.assign(P, DEF); save(tuneKey(), {}); for (const id in SURF) for (const [key] of SURF_TUNE) SURF[id][key] = SURF_DEF[id][key]; save('skidloop.surf', {}); drawTune(); drawSurfs(); $('treset').blur(); };
$('tcopy').onclick = async () => { const b = $('tcopy'); try { await navigator.clipboard.writeText(JSON.stringify({ vehicle: vid, ...P, road, hazards: [...haz], weather: wx, time: tod, surfaces: surfDiff() }, null, 2)); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked here'; } setTimeout(() => b.textContent = 'Copy values', 1500); b.blur(); };
drawRemap(); drawTune(); drawSurfs(); drawPick(); if (area === 'park') { toPark(); snap(); }
if (matchMedia('(pointer: coarse)').matches) setTouch(true);

/* ---- the speedometer: a dial sprayed on the screen. The face is painted once; the needle, number and fills are drawn over it ---- */
const MPH = .75, DIAL = { cx: 232, cy: 150, r: 112, a0: Math.PI * .8, a1: Math.PI * 2.14, max: 100 };       // MPH: display units per physics unit, set by how fast it feels on this oversized track
const dialAt = v => lerp(DIAL.a0, DIAL.a1, clamp(v / DIAL.max, 0, 1.03)); let dialFace = null, dialWas = '', dialNow = 0;
const tankPath = c => { c.beginPath(); c.roundRect(20, 58, 48, 172, [22, 22, 9, 9]); };
function paintDial() {
  const c0 = document.createElement('canvas'); c0.width = 804; c0.height = 540; const c = c0.getContext('2d'), r = dice(64), { cx, cy, r: R } = DIAL; c.scale(2, 2);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = r() * 88; mist(c, cx + Math.cos(a) * q, cy + Math.sin(a) * q * .95, 60 + r() * 28, INK, .42); } for (let i = 0; i < 9; i++) mist(c, cx + (r() - .5) * 220, cy + (r() - .5) * 170, 46, i % 2 ? SPRAY.violet : SPRAY.pink, .3);
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = 112 + r() * 34; c.fillStyle = [INK, SPRAY.pink, SPRAY.acid, SPRAY.cyan][r() * 4 | 0]; c.beginPath(); c.arc(cx + Math.cos(a) * q, cy + Math.sin(a) * q, .5 + r() * 1.9, 0, 7); c.fill(); }
  const ramp = [SPRAY.cyan, SPRAY.cyan, '#4be39a', SPRAY.acid, SPRAY.acid, SPRAY.yellow, SPRAY.yellow, SPRAY.orange, SPRAY.pink, SPRAY.pink]; c.lineCap = 'butt';
  for (const pass of [0, 1]) for (let i = 0; i < 10; i++) { const a = dialAt(i * 10) + .022, b = dialAt(i * 10 + 10) - .022, j = (Math.sin(i * 7.3) * 2.6), w = 17 + i * 1.5; c.strokeStyle = pass ? ramp[i] : INK; c.lineWidth = pass ? w : w + 9; c.beginPath(); c.arc(cx, cy, R + j, a - (pass ? 0 : .02), b + (pass ? 0 : .02)); c.stroke(); if (pass) { c.strokeStyle = '#ffffffb0'; c.lineWidth = 2.2; c.beginPath(); c.arc(cx, cy, R + j + w * .3, a + .03, a + .12); c.stroke(); } }
  for (const i of [1, 4, 7, 9]) { const a = dialAt(i * 10 + 5); drip(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R + 6, 12 + r() * 20, 2.6, ramp[i]); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (let i = 0; i <= 5; i++) { const a = dialAt(i * 20), q = R - 28, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; c.save(); c.translate(x, y); c.rotate((r() - .5) * .3); c.font = `21px ${MARK}`; c.strokeStyle = INK; c.lineWidth = 6; c.strokeText(i * 20, 0, 0); c.fillStyle = BONE; c.fillText(i * 20, 0, 0); c.restore(); }
  for (let i = 0; i < 12; i++) mist(c, 44 + (r() - .5) * 26, 90 + r() * 130, 44, i % 4 ? INK : SPRAY.violet, .4); c.fillStyle = c.strokeStyle = INK; tankPath(c); c.lineWidth = 11; c.stroke(); c.fill(); c.fillStyle = BONE; c.fillRect(37, 44, 14, 12); c.strokeStyle = BONE; c.lineWidth = 3.5; tankPath(c); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(30, 42); c.lineTo(58, 42); c.stroke();
  c.strokeStyle = SPRAY.pink; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - 13, 21); c.lineTo(cx - 16, 6); c.lineTo(cx - 6, 14); c.lineTo(cx, 2); c.lineTo(cx + 6, 14); c.lineTo(cx + 16, 6); c.lineTo(cx + 13, 21); c.closePath(); c.stroke(); return c0;
}
function drawDial(charge, chargeCol, chargeBack, boost, words, say) {
  const v = Math.abs(k.speed) * MPH; dialNow += (v - dialNow) * .35; if (Math.abs(v - dialNow) < .1) dialNow = v; const shown = Math.round(v), key = [dialNow.toFixed(1), shown, charge.toFixed(2), chargeCol, boost.toFixed(2), words, k.nos.toFixed(1), k.boost.nitro > 0 ? frame : 0].join(); if (key === dialWas) return; dialWas = key;
  const e = $('dial'), c = e.getContext('2d'), { cx, cy, r: R } = DIAL; dialFace ??= paintDial(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 804, 540); c.drawImage(dialFace, 0, 0); c.scale(2, 2); c.lineCap = 'round'; c.lineJoin = 'round';
  const arc = (q, a, b, col, w) => { if (b <= a) return; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, q, a, b); c.stroke(); }, a0 = DIAL.a0 + .12, a1 = DIAL.a1 - .12; arc(59, a0, a1, INK, 15); arc(59, a0, a1, chargeBack || '#ffffff2e', 7); if (charge > .01) arc(59, a0, lerp(a0, a1, charge), chargeCol, 8);        // inner ring: drift charge
  { const f = k.nos / 100, burn = k.boost.nitro > 0, top = 226 - 164 * f; c.save(); tankPath(c); c.clip(); if (f > 0) { const g = c.createLinearGradient(0, 226, 0, 62); g.addColorStop(0, '#5a28e0'); g.addColorStop(.6, '#2f8bff'); g.addColorStop(1, '#7ff0ff'); c.fillStyle = g; c.beginPath(); c.moveTo(18, 234); c.lineTo(18, top); for (let i = 0; i <= 10; i++) c.lineTo(18 + i * 5.2, top + Math.sin(i * 1.1 + frame * (burn ? .7 : .06)) * (burn ? 3.5 : 1.6)); c.lineTo(70, 234); c.fill(); c.fillStyle = '#ffffff70'; for (let i = 0; i < 6; i++) { const y = 226 - ((i * 37 + frame * (burn ? 3 : .5)) % 164); if (y > top + 5) { c.beginPath(); c.arc(29 + (i * 17) % 32, y, 1.5 + i % 3, 0, 7); c.fill(); } } } c.fillStyle = '#ffffff40'; c.fillRect(26, 70, 5, 150); c.restore();
    c.strokeStyle = BONE; c.lineWidth = 2.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(68, 226 - 41 * i); c.lineTo(57, 226 - 41 * i); c.stroke(); } c.save(); c.translate(45, 150); c.rotate(-Math.PI / 2); c.font = `27px ${MARK}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = INK; c.lineWidth = 6; c.strokeText('NITRO', 0, 0); c.fillStyle = burn && frame % 8 < 4 ? '#7ff0ff' : BONE; c.fillText('NITRO', 0, 0); c.restore(); }
  const a = dialAt(dialNow) + (boost > 0 ? Math.sin(performance.now() * .05) * .012 : 0), ux = Math.cos(a), uy = Math.sin(a), P = (d, s) => [cx + ux * d - uy * s, cy + uy * d + ux * s], shape = () => { c.beginPath(); [[-16, -7], [70, -4], [70, -12], [107, 0], [70, 12], [70, 4], [-16, 7]].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...P(...q))); c.closePath(); };      // needle: a sprayed arrow
  shape(); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.fillStyle = BONE; c.fill(); c.strokeStyle = SPRAY.red; c.lineWidth = 2.5; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(cx, cy, 13, 0, 7); c.fill(); c.fillStyle = SPRAY.red; c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fill();
  c.save(); c.translate(cx + 2, cy + 58); c.rotate(-.05); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `62px ${FAT}`; const hot = k.boost.nitro > 0 ? '#58c8ff' : boost > 0 ? SPRAY.pink : shown > 58 ? SPRAY.yellow : SPRAY.acid; c.strokeStyle = BONE; c.lineWidth = 19; c.strokeText(shown, 0, 0); c.strokeStyle = INK; c.lineWidth = 12; c.strokeText(shown, 2, 3); c.strokeText(shown, 0, 0); const g = c.createLinearGradient(0, -26, 0, 26); g.addColorStop(0, '#ffffff'); g.addColorStop(.45, hot); g.addColorStop(1, hot); c.fillStyle = g; c.fillText(shown, 0, 0); c.font = `22px ${MARK}`; c.strokeStyle = INK; c.lineWidth = 7; const mx = 34 + String(shown).length * 17; c.strokeText('MPH', mx, 22); c.fillStyle = BONE; c.fillText('MPH', mx, 22); c.restore();
  if (boost > 0) { c.save(); c.translate(122, 248); c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.moveTo(0, 0); c.lineTo(220, -6); c.stroke(); c.strokeStyle = SPRAY.pink; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(220 * boost, -6 * boost); c.stroke(); c.restore(); }
  else if (words) { c.font = `22px ${MARK}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = INK; c.lineWidth = 7; c.strokeText(words, cx, 248, 330); c.fillStyle = chargeCol === '#f4eee0' ? BONE : chargeCol; c.fillText(words, cx, 248, 330); }
  if (say) e.setAttribute('aria-label', `${shown} miles an hour`);
}
let lastStick = 0, lastNames = '', dialN = 0;
function drawHud() {
  if (area === 'park') { $('time').textContent = score.toLocaleString('en-US'); $('lapinfo').textContent = 'Trick points' + (bestJump ? `, best jump ${bestJump.toLocaleString('en-US')}` : ''); }
  else { $('time').textContent = fmt(lapT); $('lapinfo').textContent = `Lap ${lap}` + (last ? `, last ${fmt(last)}` : '') + (best ? `, best ${fmt(best)}` : ''); }
  $('score').textContent = score && area !== 'park' ? `Tricks ${score.toLocaleString('en-US')}` : '';
  $('place').textContent = racers.length ? `${ORD[placeNow()]} of ${racers.length + 1}` : '';
  if (touchOn) airButtons(!k.grounded && canTrick() && !!(k.launch || !k.hopping));
  const t = tier(), st = k.stand, high = k.glide ? k.y - ground(k.x, k.z).h : 0, b = Math.max(k.boost.mini, k.boost.pad, k.boost.trick) * (k.boost.nitro > 0 ? 0 : 1), one = VH.tiers < 2;
  const fill = k.glide ? clamp(high / 15, 0, 1) : k.wheelie ? 1 - k.wheelie / P.wheelieT : st ? Math.min(1, st / 75) : t === VH.tiers ? 1 : t === 2 ? k.charge3 / P.tier3 : t === 1 ? k.charge2 / P.tier2 : k.charge / P.tier1, col = k.glide ? '#ff2e88' : k.wheelie ? '#d6ff2b' : t === 3 ? '#a43bff' : t === 2 ? '#a43bff' : t === 1 ? (one ? '#19d3e6' : '#ffc21a') : st ? '#19d3e6' : '#f4eee0';
  drawDial(fill, col, one || t === 3 ? '' : t === 2 ? '#ff5a1f' : t === 1 ? '#19d3e6' : '', b ? Math.min(1, b / k.boostMax) : 0, k.glide ? `Height ${high.toFixed(1)} m` : k.boost.nitro > 0 ? 'Nitrous' : k.wheelie ? 'Wheelie' : st ? (st >= 75 ? 'Release brake now' : 'Hold it') : t === 3 ? 'Mega boost ready' : t === 2 ? 'Super boost ready' : t === 1 ? 'Boost ready' : k.drift ? 'Drifting' : '', ++dialN % 60 === 0);
  { const t = mode === 'race' && racers.length && canKick() ? kickable() : null, e = $('kickhint'); if (touchOn) kickButton(!!t || k.act?.id[0] === 'K' && k.grounded); const say = t && !touchOn ? `${padObj ? btnNames('kick') : KN.kick}  Kick ${nameOf(t.q)}` : ''; if (e.textContent !== say) e.textContent = say; }
  $('fade').style.opacity = k.down && !k.out ? clamp((k.down.t - KICK.off + 14) / 12, 0, 1) : k.out ? clamp((k.outT - P.outT + 14) / 12, 0, 1) : clamp((k.guard - 38) / 12, 0, 1) * (k.oiled || k.spin ? 0 : 1);
  $('note').style.opacity = Math.min(1, noteT / 12);
  $('tstate').textContent = k.down ? 'Kicked off' : k.out ? ({ pit: 'Falling', water: 'Sinking', lava: 'Burning' })[k.out] : k.spin ? 'Spinning' : k.glide ? 'Gliding' : k.trick ? k.trick.name || ({ up: 'Front flip', down: 'Back flip', left: 'Roll left', right: 'Roll right' })[k.trick.dir] : k.drift ? (k.drift > 0 ? 'Drifting right' : 'Drifting left') : k.hopping ? 'Hop' : k.wheelie ? 'Wheelie' : k.grounded ? (k.exit ? 'Drift exit' : 'Driving') : 'Airborne';
  $('tsurf').textContent = !k.grounded ? 'Air' : k.feat ? ({ pad: 'Boost pad', ramp: 'Ramp', bump: 'Bump' })[k.feat.type] : ALL[k.surf]?.name || 'Off-road';
  $('tslip').textContent = Math.round(k.slip / DEG) + '°'; $('tair').textContent = k.air + ' frames';
  $('stick').firstElementChild.style.left = `calc(${50 + lastStick * 47}% - 5px)`; $('tbtn').textContent = lastNames || 'none';
}
let padMsg = '';
function drawPad() {
  const ok = !!padObj, m = padError ? 'This page is not allowed to read controllers. Open the game on its own page instead, or use the keyboard.' : ok ? 'Controller connected' + (padObj.mapping === 'standard' ? '. Press A or Menu to start.' : ', but in a non-standard layout. You may need to remap it in the menu.') : touchOn ? 'Touch controls are on. Turn your phone sideways for the best view. A Bluetooth controller also works.' : 'No controller yet. Connect it, click this page, then press any button on it.';
  if (m !== padMsg) { padMsg = m; document.querySelectorAll('[data-pad]').forEach(e => { e.textContent = m; e.classList.toggle('ok', ok); }); }
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
