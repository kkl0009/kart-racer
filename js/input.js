'use strict';
/* ================================================================
   INPUT  Xbox controller first, Switch Pro Controller, and keyboard as a fallback
   ================================================================ */
const BTN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-up', 'D-down', 'D-left', 'D-right', 'Xbox'];
const BTN_SW = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'Left stick', 'Right stick', 'D-up', 'D-down', 'D-left', 'D-right', 'Home', 'Capture'];
/* A Switch Pro Controller sits in the hand like an Xbox one, so buttons keep their places and only the names change: the bottom
   button drives on both, and is called A on one and B on the other. In menus it goes by the letter: A chooses, B goes back. */
const isSwitch = p => !!p && /057e|nintendo|pro controller|joy-con/i.test(p.id || ''), namesFor = p => isSwitch(p) ? BTN_SW : BTN, reachOf = {};
/* Its sticks stop short of full travel, by an amount that differs from one to the next: learn it while they are used.
   Browsers that do not know the controller give raw numbers, with the D-pad as one eight-way value */
function readable(p) {
  if (!isSwitch(p)) return p; const raw = p.mapping !== 'standard', wide = raw && p.axes.length > 9, ax = wide ? [0, 1, 3, 4].map(i => p.axes[i] || 0) : [0, 1, 2, 3].map(i => p.axes[i] || 0), key = p.index + p.id, m = reachOf[key] ||= [.78, .78]; let buttons = [...p.buttons];
  for (const j of [0, 1]) { const x = ax[j * 2], y = ax[j * 2 + 1]; m[j] = Math.min(1, Math.max(m[j], Math.abs(x), Math.abs(y))); ax[j * 2] = clamp(x / m[j], -1, 1); ax[j * 2 + 1] = clamp(y / m[j], -1, 1); }
  buttons = buttons.map(b => b.pressed && !(b.value > .3) ? { pressed: true, value: 1 } : b);
  if (raw) { const none = { pressed: false, value: 0 }, h = (wide ? p.axes[9] : 9) * 3.5 + 3.5, d = Math.round(h), on = d >= 0 && d < 8 && Math.abs(h - d) < .15, hat = l => on && l.includes(d) ? { pressed: true, value: 1 } : none; buttons = [...buttons.slice(0, 12), hat([7, 0, 1]), hat([3, 4, 5]), hat([5, 6, 7]), hat([1, 2, 3]), buttons[12] || none]; }
  return { id: p.id, index: p.index, connected: p.connected, mapping: 'standard', buttons, axes: ax, vibrationActuator: p.vibrationActuator };
}
const ACTIONS = { accel: ['Accelerate', [0]], brake: ['Brake, reverse', [6]], drift: ['Hop and drift', [7]], cell: ['Nitrous (hold)', [4]], look: ['Look behind', [2]], kick: ['Kick a racer, or throw a bomb', [1]], trickA: ['Trick button 1 (in the air)', [2]], trickB: ['Trick button 2 (in the air), or quick turn (on the ground, in a battle)', [3]] };
const AIR = ['trickA', 'trickB'], GROUND = ['look'];      // these pairs may share a button, since they never apply together
const defMap = () => Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, [...v[1]]]));
let map = { ...defMap(), ...load('skidloop.map2', {}) };
if (!load('skidloop.map2', {}).kick) { if (map.brake.includes(1)) map.brake = map.brake.length > 1 ? map.brake.filter(q => q !== 1) : [6]; if (Object.entries(map).some(([a, q]) => a !== 'kick' && q.includes(1))) map.kick = []; }      // B used to be a second brake
const KEYS = { accel: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], drift: ['Space'], cell: ['ShiftLeft', 'ShiftRight'], look: ['KeyC'], kick: ['KeyF'], trickA: ['KeyQ'], trickB: ['KeyE'] };
const KTRICK = { KeyI: 'up', KeyK: 'down', KeyJ: 'left', KeyL: 'right' };
const down = new Set(), hit = new Set();
let capture = null, padError = false, padWas = [], padObj = null, rsWas = false, camHold = false; const drag = window.lookDrag = { x: 0, y: 0, on: false };      // drag: looking around with the mouse or a finger
function readPad() {
  let list = [];
  try { list = [...navigator.getGamepads()].filter(Boolean).map(readable); padError = false; } catch { padError = true; }
  if (splitOn()&& mode !== 'pause' || mode === 'title' && seats > 1 && FRONT.at === 'riders') return padObj = seatPads()[0];      // split screen: everyone keeps their own
  // prefer whichever pad is being touched
  padObj = list.find(p => p.connected && p.buttons.some(b => b.pressed)) || list.find(p => p.connected && p.index === padObj?.index) || list.find(p => p.connected && p.mapping === 'standard') || list[0] || null;
  return padObj;
}
function dead(v) { const a = Math.abs(v); return a < .16 ? 0 : Math.sign(v) * Math.min(1, (a - .16) / .74); }
let prevAct = {}, keyStick = 0;
function readInput() {
  const p = readPad(), b = p ? p.buttons.map((x, i) => i === 6 || i === 7 ? x.value > .3 : x.pressed) : [];
  padWas = p ? padWasBy[p.index] || padWas : []; const edge = i => b[i] && !padWas[i];
  if (capture) {
    const i = b.findIndex((v, k) => v && !padWas[k]);
    if (i >= 0) { if (i !== 9 && i !== 8) { for (const a in map) if (!(AIR.includes(a) && GROUND.includes(capture)) && !(GROUND.includes(a) && AIR.includes(capture))) map[a] = map[a].filter(q => q !== i); map[capture] = [i]; save('skidloop.map2', map); } capture = null; drawRemap(); }
    padWas = b; hit.clear(); return null;
  }
  const inp = { stick: p ? dead(p.axes[0] || 0) : 0, pitch: clamp((p ? dead(p.axes[1] || 0) : 0) + (b[13] || down.has('KeyK') ? 1 : 0) - (b[12] || down.has('KeyI') ? 1 : 0), -1, 1),   // pitch: + is pulled back
     trick: null, pad: !!p };
  const kx = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
  keyStick += clamp(kx - keyStick, -.16, .16); if (kx || Math.abs(keyStick) > .05) inp.stick = keyStick;
  if (b.some(Boolean) || Math.abs(inp.stick) > .3 && p) setTouch(false);
  for (const a in ACTIONS) inp[a] = map[a].some(i => b[i]) || KEYS[a].some(k => down.has(k));
  inp.aimY = clamp((p ? dead(p.axes[1] || 0) : 0) + (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0), -1, 1);      // trick direction: - is up
  if (touchOn) {
    if (TC.steer) { inp.stick = TC.steer.v; inp.pitch = inp.aimY = TC.steer.p || 0; }
    inp.trickA ||= TC.held('t1') || TC.held('t3'); inp.trickB ||= TC.held('t2') || TC.held('t3');
    inp.brake ||= TC.held('brake'); inp.drift ||= TC.held('drift'); inp.cell ||= TC.held('cell'); inp.kick ||= TC.held('kick');
    inp.accel ||= mode === 'count' || mode === 'race' && holdLeft(me) > 0 ? TC.held('drift') || TC.held('gas') : TC.held('gas') || (autoGas && !inp.brake);   // in the countdown, hold Drift to rev
  }
  if (edge(12)) inp.trick = 'up'; if (edge(13)) inp.trick = 'down'; if (edge(14)) inp.trick = 'left'; if (edge(15)) inp.trick = 'right';
  inp.aim = b[12] || down.has('KeyI') ? 'up' : b[13] || down.has('KeyK') ? 'down' : b[14] || down.has('KeyJ') ? 'left' : b[15] || down.has('KeyL') ? 'right' : null;      // held: aiming a trick rather than asking for a flip
  const rx = p?.axes[2] || 0, ry = p?.axes[3] || 0, rs = Math.hypot(rx, ry) > .7;
  const inAir = !k.grounded && !k.glide && (k.launch || !k.hopping), flick = mode === 'title' || mode === 'pause' || (inAir && !camHold); if (Math.hypot(rx, ry) < .2) camHold = false;      // in the air a flick is a flip. Otherwise the stick looks around
  if (!flick && Math.hypot(rx, ry) > .2) { camHold = true; inp.camX = dead(rx); inp.camY = dead(ry); }
  if (edge(11)) (mode === 'title' || mode === 'pause') ? inp.songHit = true : inp.camReset = true;
  if (flick && rs && !rsWas) inp.trick = Math.abs(rx) > Math.abs(ry) ? (rx > 0 ? 'right' : 'left') : (ry > 0 ? 'down' : 'up');
  rsWas = rs;
  if (TC.flick) { inp.trick = TC.flick; TC.flick = null; }
  for (const k in KTRICK) if (hit.has(k)) inp.trick = KTRICK[k];
  for (const a in ACTIONS) inp[a + 'Hit'] = inp[a] && !prevAct[a];
  inp.menu = edge(9) || hit.has('Escape'); inp.again = edge(8) || hit.has('Tab'); inp.redo = hit.has('Backspace');
  inp.skyHit = edge(5); inp.recoverHit = hit.has('KeyR'); inp.hazHit = edge(3);
  inp.confirm = hit.has('Enter');
  const typing = document.activeElement?.matches?.('input:not([type=range])'), key = c => !typing && down.has(c), sx = p?.axes[0] || 0, sy = p?.axes[1] || 0, side = Math.abs(sx) > Math.abs(sy);
  inp.nav = { x: b[15] || key('ArrowRight') || side && sx > .55 ? 1 : b[14] || key('ArrowLeft') || side && sx < -.55 ? -1 : 0, y: b[13] || key('ArrowDown') || !side && sy > .55 ? 1 : b[12] || key('ArrowUp') || !side && sy < -.55 ? -1 : 0, a: edge(isSwitch(p) ? 1 : 0) || hit.has('Enter') && navUsed && !!navAt && !document.activeElement?.matches?.('button, input'), b: edge(isSwitch(p) ? 0 : 1), lb: edge(4), rb: edge(5), start: edge(9), scroll: dead(p?.axes[3] || 0) };
  inp.names = b.map((v, i) => v ? namesFor(p)[i] : 0).filter(Boolean);
  prevAct = { ...inp }; padWas = b; if (p) padWasBy[p.index] = b; if (!(splitOn() && mode !== 'pause')) for (const q of allPads()) if (q.index !== p?.index) padWasBy[q.index] = padDown(q); hit.clear();
  return inp;
}
let rumbleEnd = 0;
function rumble(ms, strong, weak = strong) { if (quiet) return; if (who) { try { who.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); } catch {} return; } try { rumbleEnd = performance.now() + ms; if (touchOn) navigator.vibrate?.(Math.min(60, ms * strong)); padObj?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); } catch {} }
addEventListener('keydown', e => {
  if (e.target.matches?.('input')) return;
  wakeAudio(); setTouch(false);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', ...(mode === 'race' || mode === 'count' ? ['Tab'] : [])].includes(e.code)) { if (!(e.code === 'Space' && e.target.matches?.('button') && mode !== 'race')) e.preventDefault(); }
  if (!e.repeat) { down.add(e.code); if (!(e.code === 'Enter' && e.target.matches?.('button'))) hit.add(e.code); }
  if (e.code === 'KeyV' && !e.repeat && mode !== 'title') cycle(1);
  if (e.code === 'KeyN' && !e.repeat && mode !== 'title') setWx();
  if (e.code === 'KeyY' && !e.repeat && mode !== 'title') setTod();
  if (e.code === 'KeyT' && !e.repeat && mode !== 'title') toggleTune();
  if (e.code === 'KeyH' && !e.repeat) $('tele').hidden = !$('tele').hidden;
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  if (e.code === 'KeyU' && !e.repeat) toggleMusic();
  if (e.code === 'KeyO' && !e.repeat && mode !== 'title') nextSong();
});
addEventListener('keyup', e => down.delete(e.code));
document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'race' || mode === 'count')) setMode('pause'); });
addEventListener('blur', () => { down.clear(); if (mode === 'race' || mode === 'count') setMode('pause'); });

{ const v = $('view'); v.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && (mode === 'race' || mode === 'count')) { drag.on = true; v.setPointerCapture(e.pointerId); } }); v.addEventListener('pointermove', e => { if (drag.on && e.pointerType === 'mouse') { drag.x += e.movementX * .006; drag.y += e.movementY * .005; } }); for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, e => { if (e.pointerType === 'mouse') drag.on = false; }); }
/* touch: left side steers, right side has buttons, and a swipe on the right does a trick */
let touchOn = false, autoGas = load('skidloop.auto', true);
const TC = {
  steer: null, flick: null, on: new Map(),
  held(n) { for (const p of this.on.values()) if (p.btn === n) return true; return false; },
  level() { if (this.steer) { this.steer.y0 = this.steer.y ?? this.steer.y0; this.steer.p = 0; } },     // up and down start from where the thumb is
  clear() { this.steer = null; this.on.clear(); this.paint(); },
  paint() {
    document.querySelectorAll('#touch .t').forEach(e => e.classList.toggle('on', this.held(e.dataset.t)));
    const st = $('tstick'); st.firstElementChild.style.transform = `translate(${(this.steer?.v || 0) * 38}px,${k.glide ? (this.steer?.p || 0) * 38 : 0}px)`;
    st.style.left = this.steer ? this.steer.x0 - 60 + 'px' : ''; st.style.top = this.steer ? this.steer.y0 - 60 + 'px' : ''; st.style.bottom = this.steer ? 'auto' : '';
  },
};
function setTouch(v) { if (touchOn === v) return; touchOn = v; document.body.classList.toggle('touch', v); TC.clear(); drawTouch(); drawKeys(); }
function drawTouch() { $('touch').hidden = !touchOn || (mode !== 'race' && mode !== 'count'); $('tgas').hidden = autoGas; airButtons(false); revKey(); }
function revKey() { const t = mode === 'count' || holdLeft(me) > 0 ? 'Rev' : 'Drift', e = $('tdrift'); if (e.textContent !== t) e.textContent = t; }
/* in the air, Brake and Boost turn into the trick buttons */
let airUi = null;
function airButtons(on) { if (on === airUi) return; airUi = on; if (on && Math.abs(TC.steer?.p || 0) < .5) TC.level(); const a = $('tcell'), b = $('tbrake'); a.dataset.t = on ? 't1' : 'cell'; a.textContent = on ? 'Trick 1' : 'Nitro'; b.dataset.t = on ? 't2' : 'brake'; b.textContent = on ? 'Trick 2' : 'Brake'; $('tlook').hidden = on; turnKey(); }
/* in a battle the third trick button turns you round while you are on the ground */
function turnKey() { const e = $('tboth'), turn = !airUi && BT.on, t = turn ? 'Turn' : '1 + 2'; e.hidden = !airUi && !turn; if (e.textContent !== t) { e.textContent = t; e.dataset.t = turn ? 't2' : 't3'; } e.classList.toggle('turn', turn); }
function kickButton(on) { const e = $('tkick'); if (e.hidden === on) e.hidden = !on; }
{
  const el = $('touch');
  const nearest = (x, y) => { let b = null, bd = 1e9; document.querySelectorAll('#touch .t:not([hidden])').forEach(e => { const q = e.getBoundingClientRect(), d = Math.hypot(x - q.left - q.width / 2, y - q.top - q.height / 2) - q.width / 2; if (d < 16 && d < bd) { bd = d; b = e.dataset.t; } }); return b; };
  el.addEventListener('pointerdown', e => {
    if (e.target.id === 'tmenu') return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {}
    const btn = nearest(e.clientX, e.clientY);
    if (!btn && e.clientX < innerWidth * .48) { if (!TC.steer) TC.steer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, v: 0 }; }
    else TC.on.set(e.pointerId, { btn, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY }); if (btn === 'look') drag.on = true;
    TC.paint();
  });
  el.addEventListener('pointermove', e => {
    const s = TC.steer;
    if (s && s.id === e.pointerId) {
      let d = e.clientX - s.x0; const R = 52; if (Math.abs(d) > R) { s.x0 += d - Math.sign(d) * R; d = Math.sign(d) * R; }   // the base follows a long drag
      const a = Math.max(0, Math.abs(d) - 5) / (R - 5); s.v = Math.sign(d) * a ** 1.25; s.y = e.clientY;
      let dy = e.clientY - s.y0; if (Math.abs(dy) > R) { s.y0 += dy - Math.sign(dy) * R; dy = Math.sign(dy) * R; }
      s.p = Math.sign(dy) * Math.max(0, Math.abs(dy) - 9) / (R - 9); TC.paint();
    }
    const p = TC.on.get(e.pointerId);
    if (p && !/^t\d/.test(p.btn)) { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (p.btn === 'look') { drag.x += (e.clientX - p.lx) * .016; drag.y += (e.clientY - p.ly) * .011; p.lx = e.clientX; p.ly = e.clientY; p.far = Math.max(p.far || 0, Math.hypot(dx, dy)); return; }
      if (Math.hypot(dx, dy) > 34) { TC.flick = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); p.x = e.clientX; p.y = e.clientY; } }
  });
  const end = e => { if (TC.steer?.id === e.pointerId) TC.steer = null; const p = TC.on.get(e.pointerId); if (p?.btn === 'look') { drag.on = false; camIdle = p.far > 8 ? 30 : 999; } TC.on.delete(e.pointerId); TC.paint(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(true); }, true);
  $('tmenu').onclick = () => setMode('pause');
  $('autogas').onclick = () => { autoGas = !autoGas; save('skidloop.auto', autoGas); $('autogas').textContent = 'Touch auto-drive: ' + (autoGas ? 'on' : 'off'); drawTouch(); drawKeys(); };
  $('autogas').textContent = 'Touch auto-drive: ' + (autoGas ? 'on' : 'off');
}
