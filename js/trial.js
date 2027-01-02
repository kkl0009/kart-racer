'use strict';
/* ================================================================
   TIME TRIAL  as many laps as you like, and your best one counts.
   Each page runs its own clock, so friends can come and go. Nobody can
   touch anybody: friends, and the others on a split screen, are only
   see-through figures, and everyone has their own set of bottles.
   Every lap starts even: half a tank, and the push of a perfect start.
   Three gates round the lap say how you compare with the ghost you race, or
   with your best, which is kept in this browser with a recording of it.
   Ghosts can be swapped: as a file, or by being in the same room.
   THE BOARD holds the best time of each rider on each vehicle. There is
   no server behind the game: it lives in each player's browser, and
   people in the same room swap theirs.
   ================================================================ */
const TRIAL = { on: false, me: null, rec: null, pick: load('skidloop.ghostpick', 'mine'), ending: false, g: null, key: '', twin: null, prev: null, cur: null, gates: null }, trackId = () => evTrack().id || 'test';
const SPLITS = [.25, .5, .75].map(q => { const bad = s => FEATURES.some(f => s > f.s - 12 && s < f.s + f.len + (f.glide ? 40 : 12)) || HALFPIPES.some(p => s > p.s - 6 && s < p.s + p.len + 6); let s = Math.round(q * N); for (let d = 0; d < 200; d++) { if (!bad(s + d)) return s + d; if (!bad(s - d)) return s - d; } return s; });
const freshTrial = prog => ({ was: prog, n: 0, from: 0, cps: [], tape: [], gas: [], ev: [], laps: [], best: null, last: null, void: false, say: null });
const recKey = () => 'skidloop.trial2.' + trackId();
const okRec = r => !!r && Number.isFinite(r.t) && r.t > 900 && r.t < 36000 && Object.hasOwn(VEHICLES, r.v) && fine(r.cps, 3) && Array.isArray(r.tape) && r.tape.length > 4 && r.tape.length < 4000 && r.tape.every(q => Array.isArray(q) && q.length === 4 + NUMS.length && typeof q[3] === 'string' && q.every((n, i) => i === 3 || Number.isFinite(n)));
function loadRec() { const r = load(recKey(), null); TRIAL.rec = okRec(r) ? r : null; }
/* the others at this screen go by name: whoever types Jake gets Jake's best lap back, whichever seat he is in */
const nameTag = s => { let h = 7; for (const c of s.toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36).slice(-4).padStart(4, '0'); }, mateKey = r => recKey() + '.@' + r.c.who.toLowerCase(), mateId = r => deviceId + ':' + nameTag(r.c.who), loadMate = r => { const q = load(mateKey(r), null); r.rec = okRec(q) ? q : null; };
/* ---- which ghost: none, your own best, or one somebody gave you ---- */
const GHOSTS = [].concat(load('skidloop.ghosts', [])).filter(okRec).slice(0, 8), rival = () => TRIAL.pick === 'off' ? null : TRIAL.pick === 'mine' ? TRIAL.rec : GHOSTS.find(g => g.id === TRIAL.pick) || TRIAL.rec, toBeat = () => rival() || TRIAL.rec;
const ghostName = g => g === TRIAL.rec ? 'Best lap' : g.n || 'Friend';
function pickGhost(id) { TRIAL.pick = id; save('skidloop.ghostpick', id); drawGhosts(); }
/* the tank and the sounds are extras: laps from before they were kept do without */
const extras = g => ({ ...(Array.isArray(g.gas) && g.gas.length === g.tape.length && g.gas.every(n => Number.isFinite(n) && n >= 0 && n <= 100) ? { gas: g.gas } : {}), ...(Array.isArray(g.ev) && g.ev.length <= 500 && g.ev.every(e => Array.isArray(e) && e.length === 3 && e.every(Number.isFinite) && KEPT[e[1]]) ? { ev: g.ev } : {}) });
function keepGhost(g) { if (!okRec(g)) return false; const c = { t: g.t, v: g.v, look: cleanLook(g.look || LOOK0), paint: cleanPaint(g.paint, g.v), cps: g.cps, tape: g.tape, ...extras(g), n: cleanName(g.n) || 'Friend', id: /^[a-z0-9]{6}$/.test(g.id) ? g.id : 'x' + Math.random().toString(36).slice(2, 7).padEnd(5, '0') }, i = GHOSTS.findIndex(q => q.id === c.id); if (i >= 0) { if (GHOSTS[i].t <= c.t + .005) return true; GHOSTS[i] = c; } else { GHOSTS.unshift(c); if (GHOSTS.length > 8) { const k1 = GHOSTS.findLastIndex(q => q.id !== TRIAL.pick); GHOSTS.splice(k1, 1); } } save('skidloop.ghosts', GHOSTS); drawGhosts(); return true; }
function dropGhost(id) { const i = GHOSTS.findIndex(g => g.id === id); if (i >= 0) GHOSTS.splice(i, 1); save('skidloop.ghosts', GHOSTS); if (TRIAL.pick === id) TRIAL.pick = 'mine'; drawGhosts(); }
const myGhost = () => TRIAL.rec && { ...TRIAL.rec, n: net.name, id: deviceId };
/* as a file */
async function shareGhost() {
  const g = myGhost(); if (!g) { ghostSay('Set a lap first. Then there is a ghost to share.'); return; } const f = new File([JSON.stringify({ airtime: 'ghost', track: trackId(), g })], `air-time-ghost-${(g.n.replace(/[^\w-]+/g, '-') || 'me').toLowerCase()}-${fmt(g.t).replace(/[:.]/g, '-')}.json`, { type: 'application/json' });
  try { if (coarse && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'Air Time ghost' }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); ghostSay('Saved. Send the file to a friend, and they load it here.');
}
async function readGhost(f) {
  let q; try { if (f.size > 1.5e6) throw 0; q = JSON.parse(await f.text()); if (q.airtime !== 'ghost' || !okRec(q.g)) throw 0; } catch { ghostSay(`"${f.name}" is not an Air Time ghost. Look for a file whose name starts with air-time-ghost.`); sfx('nav'); return; }
  const g = { ...q.g }; if (g.id === deviceId || !/^[a-z0-9]{6}$/.test(g.id)) g.id = 'f' + nameTag(g.id + ':' + Math.round(g.t * 10)) + (g.id === deviceId ? 'm' : 'x');      // one of your own laps can come back too, as a ghost beside your best
  keepGhost(g); pickGhost(g.id); const had = GHOSTS.find(e => e.id === g.id); ghostSay(`Loaded. You are racing ${had?.n || 'your friend'}, ${fmt(had?.t || g.t)} on the ${VEHICLES[(had || g).v].name.toLowerCase()}.`); sfx('tier', 2);
}
/* browsers only open their file window after a real click or key press. A controller does not count, so the next click or key opens it instead */
let askFile = false;
function loadGhost() { if (navigator.userActivation && !navigator.userActivation.isActive) { askFile = true; ghostSay('Your browser will not open files for a controller. Press any key on the keyboard or click the mouse to choose the file, or drag it onto the game.'); return; } askFile = false; ghostSay('Choose a file whose name starts with air-time-ghost.'); $('ghostfile').click(); }
for (const n of ['keydown', 'click']) addEventListener(n, e => { if (!askFile || !e.isTrusted) return; askFile = false; if (e.key === 'Escape' || mode !== 'title' && mode !== 'pause') return; e.preventDefault(); e.stopPropagation(); loadGhost(); }, true);
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (!f) return; readGhost(f); if (!evMode().trial || mode === 'race') note('Ghost loaded', SPRAY.yellow); });
const ghostSay = t => document.querySelectorAll('[data-ghostsay]').forEach(e => { e.textContent = t; });
/* through the room: your best goes out in small pieces, round and round, and everyone puts it together */
const PIECE = 450; let parcel = null, parts = new Map();
const squash = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
async function unsquash(b) { const rd = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > 1e6) { rd.cancel(); throw new Error('too big'); } out.push(value); } return new Blob(out).text(); }
async function wrapGhost(g) { const c = g.tape[0].map((_, i) => i === 3 ? g.tape.map(q => q[3]) : (l => l.map((n, j) => j ? n - l[j - 1] : n))(g.tape.map(q => Math.round(q[i] * (i === 0 ? 10 : 100))))), b = await squash(new TextEncoder().encode(JSON.stringify({ ...g, tape: c, ...(g.gas ? { gas: g.gas.map((n, j) => j ? n - g.gas[j - 1] : n) } : {}) }))); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }
async function openGhost(s) { const g = JSON.parse(await unsquash(Uint8Array.from(atob(s), c => c.charCodeAt(0)))), c = g.tape; if (!Array.isArray(c) || c.length !== 4 + NUMS.length || c.some(l => !Array.isArray(l) || l.length !== c[0].length)) return null; const cols = c.map((l, i) => { if (i === 3) return l; let a = 0; return l.map(n => (a += n) / (i === 0 ? 10 : 100)); }); g.tape = cols[0].map((_, j) => cols.map(l => l[j])); if (Array.isArray(g.gas)) { let a = 0; g.gas = g.gas.map(n => a += n); } return g; }
function ghostNews(now) {
  const want = net.room && evMode().trial && TRIAL.rec && typeof CompressionStream === 'function' ? TRIAL.rec : null; if (!want) { parcel = null; return { q: null }; }
  const crowd = [...net.ghosts.keys()].join(); if (!parcel || parcel.rec !== want) { const p = parcel = { rec: want, s: '', i: 0, at: 0, crowd: '', left: 0 }; wrapGhost(myGhost()).then(s => { p.s = s; p.n = Math.ceil(s.length / PIECE); p.id = deviceId + Math.round(want.t * 10).toString(36); }).catch(() => {}); }
  const p = parcel; if (!p.s || !crowd) return { q: null }; if (p.crowd !== crowd) { p.crowd = crowd; p.left = p.n * 5; } if (now - p.at > (p.left > 0 ? 190 : 650)) { p.at = now; p.i = (p.i + 1) % p.n; p.left--; } return { q: [p.id, p.i, p.n, p.s.slice(p.i * PIECE, p.i * PIECE + PIECE)] };
}
function hearGhost(g, q) {
  if (!Array.isArray(q) || q.length !== 4 || !/^[a-z0-9]{7,12}$/.test(q[0]) || !Number.isInteger(q[1]) || !Number.isInteger(q[2]) || q[2] < 1 || q[2] > 400 || q[1] < 0 || q[1] >= q[2] || typeof q[3] !== 'string' || q[3].length > PIECE) return;
  let o = parts.get(g.peer); if (!o || o.id !== q[0] || o.n !== q[2]) parts.set(g.peer, o = { id: q[0], n: q[2], l: new Map(), done: false }); if (o.done) return; o.l.set(q[1], q[3]); if (o.l.size < o.n) return; o.done = true;
  openGhost(Array.from({ length: o.n }, (_, i) => o.l.get(i)).join('')).then(r => { if (!r || r.id === deviceId) return; r.n = g.name || r.n; const had = GHOSTS.find(q1 => q1.id === r.id); if (keepGhost(r) && (!had || had.t > r.t + .005)) note(`${r.n}'s ghost: ${fmt(r.t)}`, g.color); }).catch(() => {});
}
/* the picker, in the options and in the pause menu */
function drawGhosts() {
  document.querySelectorAll('[data-ghosts]').forEach(box => { const row = (id, t, sub, can) => { const b = document.createElement('button'), i = document.createElement('small'); b.dataset.id = id; b.setAttribute('aria-pressed', id === TRIAL.pick || id === 'mine' && TRIAL.pick !== 'off' && rival() === TRIAL.rec && TRIAL.pick !== id); b.disabled = !can; b.append(t); i.textContent = sub; b.append(i); return b; };
    box.replaceChildren(row('off', 'No ghost', 'Just the clock', true), row('mine', 'My best', TRIAL.rec ? `${VEHICLES[TRIAL.rec.v].name}, ${fmt(TRIAL.rec.t)}` : 'No lap yet', true), ...GHOSTS.map(g => row(g.id, g.n, `${VEHICLES[g.v].name}, ${fmt(g.t)}`, true))); });
  document.querySelectorAll('[data-ghostwatch]').forEach(b => { const best1 = b.dataset.ghostwatch === 'best', g = best1 ? TRIAL.rec : rival() || TRIAL.rec; b.hidden = !g; if (g) b.textContent = g === TRIAL.rec ? 'Watch my best lap' : `Watch ${g.n}'s lap`; });
  document.querySelectorAll('[data-ghostdrop]').forEach(b => { const g = GHOSTS.find(q => q.id === TRIAL.pick); b.hidden = !g; if (g) b.textContent = `Remove ${g.n}'s ghost`; });
}
function startTrial() {
  endShow(); Object.assign(RACE, { on: false, phase: 'trial', online: false, order: [], t: 0, wait: 0 }); RACE.ents.clear(); rivals.clear(); TRIAL.on = true; stock(true); common(); loadRec(); resetKart(N - 14, 0); k.nos = 50; k.bots = {}; me.stat = newStats(); myWas = k.s; myProg = ahead(k.s); TRIAL.me = freshTrial(myProg); TRIAL.prev = TRIAL.cur = null; fieldRacers();
  for (const r of racers) if (r.mate) { r.place(N - 14, 0); r.run = null; r.k.nos = 50; r.k.bots = {}; r.k.stat = newStats(); r.k.gone = false; r.trial = freshTrial(r.prog); loadMate(r); r.ghost ||= { g: null, key: '', spot: null }; } gates(true); TRIAL.ending = false; drawGhosts(); $('big').textContent = ''; snapCam(); snap(); count = 200; setMode('count');
}
function endTrial() { if (!TRIAL.on) return; dropWatch(); TRIAL.on = false; stock(false); gates(false); TRIAL.me = null; TRIAL.g?.drop(); TRIAL.g = null; TRIAL.key = ''; TRIAL.twin?.drop(); TRIAL.twin = null; $('delta').hidden = true; castKey = ''; for (const r of racers) { r.ghost?.g?.drop(); r.ghost = null; r.twin?.drop(); r.twin = null; r.trial = null; } }
/* ---- keeping time, once a step, for whoever is k ---- */
function trialStep() { RACE.t++; stepLap(TRIAL.me, myProg, null); TRIAL.prev = TRIAL.cur; TRIAL.cur = poseState(); for (const r of racers) if (r.mate && r.trial) r.drive(() => stepLap(r.trial, r.prog, r)); }
const tapeRow = t => { const q = myState(0); return [Math.round(t * 10) / 10, q.k & ~4, q.d, q.r, ...q.n.map(v => Math.round(v * 100) / 100)]; };
const roll = T => { T.tape.push(tapeRow(RACE.t - T.from)); T.gas.push(Math.round(k.nos)); };      // gas: what was in the tank, row by row
function stepLap(T, prog, r) {
  const d = Math.max(.001, prog - T.was); if (Math.abs(prog - T.was) > 40) T.void = true; T.was = prog; if (T.say && --T.say.n <= 0) T.say = null; if (RACE.t % 4 === 0) roll(T);
  for (;;) {
    const i = T.cps.length, goal = T.n * N + (i < 3 ? SPLITS[i] : N); if (prog < goal) return; const when = RACE.t - clamp((prog - goal) / d, 0, 1), t = when - T.from, ref = r ? r.rec : toBeat(), own = r ? r.rec : TRIAL.rec, tag = ref && !r && ref !== TRIAL.rec ? ' vs ' + ghostName(ref) : '';
    if (i < 3) { T.cps.push(t); T.say = { name: 'Split ' + (i + 1) + tag, t, by: ref ? t - ref.cps[i] : null, n: 170 }; sfx('beep', ref && t > ref.cps[i] ? 392 : 660); continue; }
    roll(T); if (!T.void) T.laps.push(t); T.last = t; T.say = { name: T.void ? 'Lap not counted' : 'Lap ' + T.laps.length + tag, t, by: ref ? t - ref.t : null, n: 210 };
    if (!T.void) {
      const v = vid, rank = boardAdd({ id: r ? mateId(r) : deviceId, n: r ? r.c.who : net.name, v, t }); if (!T.best || t < T.best.t) T.best = { t, cps: T.cps };
      if (!own || t < own.t) { const rec = { t, v, look: r ? { body: r.c.body, main: r.c.suit[0], accent: r.c.suit[1] } : { ...outfit }, paint: r ? { main: r.c.paint[0], accent: r.c.paint[1] } : { ...paints[vid] }, cps: T.cps, tape: T.tape, gas: T.gas, ev: T.ev.slice(), when: Date.now() }; if (r) { r.rec = rec; save(mateKey(r), rec); } else { TRIAL.rec = rec; save(recKey(), rec); drawGhosts(); } note(rank && rank < 11 ? `Best lap! No. ${rank}` : 'Best lap!', '#ffd23f'); sfx('tier', 3); } else sfx('tier', 1);
    }
    k.nos = 50; k.goT = 0; boost('pad', 70);                // every lap starts even
    T.from = when; T.n++; T.cps = []; T.void = false; T.tape = [tapeRow(RACE.t - when)]; T.gas = [50]; T.ev = [[0, KEPT.indexOf('boost'), 70]];
  }
}
const signed = d => (d < 0 ? '−' : '+') + (Math.abs(d) / 60).toFixed(2), deltaCol = d => d === null ? BONE : d <= 0 ? SPRAY.acid : '#ff5a4a';
let deltaKey = '';
function drawDelta() {                                      // the figure after each gate, small and at the side so tricks keep the middle. On a split screen it is painted by viewDials
  const s = TRIAL.on && !splitOn() && mode === 'race' ? lapNow().say : null, key = s ? s.name + s.t : ''; if (key === deltaKey) return; deltaKey = key; const e = $('delta'); e.hidden = !s; if (!s) return;
  e.querySelector('small').textContent = s.name; const b = e.querySelector('b'); b.textContent = s.by === null ? fmt(s.t) : signed(s.by); b.style.color = deltaCol(s.by); e.querySelector('i').textContent = s.by === null ? '' : fmt(s.t); if (!calm) e.animate?.([{ transform: 'translateX(-30%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
}
/* ---- the gates ---- */
function gates(on) {
  if (on && !TRIAL.gates) { const g = TRIAL.gates = new THREE.Group(), pole = mat(0x2a2730), stripe = canvasTex(512, 64, (c, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#19d3e6' : '#f4eee0'; c.fillRect(x * 32, y * 32, 32, 32); } }), m = new THREE.MeshLambertMaterial({ map: stripe, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); m.userData.clear = pole.userData.clear = true;
    SPLITS.forEach((s, i) => { const t = at(s), yaw = Math.atan2(t.tx, t.tz), a = place(s, 0), q = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 1.3).rotateX(-Math.PI / 2), m); q.position.set(a.x, a.y + .06, a.z); q.rotation.y = yaw; g.add(q);
      const flag = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(128, 384, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#19d3e6'); l.addColorStop(1, '#6a3df0'); c.fillStyle = l; c.fillRect(0, 0, w, h); c.font = `150px ${FAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 22; c.strokeText(i + 1, w / 2, 120); c.fillStyle = BONE; c.fillText(i + 1, w / 2, 120); c.save(); c.translate(w / 2, 285); c.rotate(-Math.PI / 2); c.font = `52px ${MARK}`; c.fillText('SPLIT', 0, 0); c.restore(); }) }); flag.userData.clear = true;
      for (const sd of [-1, 1]) { const p = place(s, sd * (HALF + 2)), y = ground(p.x, p.z).h; add(g, new THREE.CylinderGeometry(.08, .1, 5.6, 10), pole, p.x, y + 2.8, p.z); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 4).translate(.72, 0, 0), flag); f.position.set(p.x, y + 3.5, p.z); f.rotation.y = yaw + (sd > 0 ? Math.PI : 0) + Math.PI; f.castShadow = true; g.add(f); } }); scene.add(g); }
  if (TRIAL.gates) TRIAL.gates.visible = on;
}
/* ---- see-through figures: your best lap, and the others on a split screen as each other see them ---- */
const between = (a, b, u) => { const v = {}; for (const n of NUMS) v[n] = n === 'yaw' ? a.yaw + wrap(b.yaw - a.yaw) * u : lerp(a[n], b[n], u); if (b.p < a.p || a.tr !== b.tr) v.p = u < .5 ? a.p : b.p; return v; }, rowState = r => { const o = { k: r[1], d: r[2], tr: r[3] }; NUMS.forEach((n, i) => { o[n] = r[4 + i]; }); return o; };
const figure = (v, look, paint, col, name) => { const g = new Ghost('ghost', false); g.color = col; g.paint = paint; g.build(v, cleanLook(look)); if (name) g.label(name); return g; };
/* o holds one player's ghost: its figure and where it is now */
function playGhost(o, rec, name, col, from, al, now, dt) {
  const key = rec ? rec.v + rec.t + (rec.id || '') : ''; if (key !== o.key) { o.key = key; o.g?.drop(); o.g = rec ? figure(rec.v, rec.look, rec.paint, col, name) : null; } if (!o.g) { o.spot = null; return; }
  const t = RACE.t - from + (mode === 'race' ? al : 0), l = rec.tape, g = o.g; if (mode === 'count' || t > rec.t || t < 0) { g.root.visible = false; seatRider(g.m); g.alpha = 0; o.spot = null; return; }
  let a = 0, b = l.length - 1; while (b - a > 1) { const q = a + b >> 1; if (l[q][0] <= t) a = q; else b = q; } const A1 = rowState(l[a]), B1 = rowState(l[b]), jump = Math.hypot(A1.x - B1.x, A1.z - B1.z) > 14, u = jump ? 0 : clamp((t - l[a][0]) / Math.max(.1, l[b][0] - l[a][0]), 0, 1); g.seen = now; const at1 = between(A1, B1, u); o.spot = { x: at1.x, z: at1.z, yaw: at1.yaw }; g.show(at1, u < .5 ? A1 : B1, now, dt);
}
function drawTrial(al, now, dt) {
  if (!TRIAL.on || mode === 'show' || mode === 'title') return; if (TRIAL.watch) { drawWatch(al, now, dt); return; } const r0 = rival(); playGhost(TRIAL, r0, r0 && ghostName(r0), SPRAY.yellow, TRIAL.me.from, al, now, dt); for (const r of mates()) if (r.ghost && r.trial) playGhost(r.ghost, TRIAL.pick === 'off' ? null : r.rec, 'Best lap', SEAT_COL[r.c.seat], r.trial.from, al, now, dt);
  if (!splitOn()) return; const c = TRIAL.cur || poseState(), p = TRIAL.prev || c; TRIAL.twin ||= figure(vid, outfit, paints[vid], SEAT_COL[0], 'P1'); TRIAL.twin.seen = now; TRIAL.twin.show(between(p, c, al), c, now, dt);
  for (const r of mates()) { if (!r.view || !r.cur) continue; r.twin ||= figure(r.v, { body: r.c.body, main: r.c.suit[0], accent: r.c.suit[1] }, { main: r.c.paint[0], accent: r.c.paint[1] }, SEAT_COL[r.c.seat], r.c.name); r.twin.seen = now; r.twin.show(r.view, r.cur, now, dt); }
}
/* whose eyes are these? They see themselves solid and everyone else see-through */
function trialEyes(vw, t) {
  if (!TRIAL.on) return; rig.visible = !vw.r; if (TRIAL.twin) TRIAL.twin.root.visible = !!vw.r; if (TRIAL.g && vw.r) TRIAL.g.root.visible = false; for (const r of mates()) if (r.ghost?.g) r.ghost.g.root.visible = r === vw.r && !!r.ghost.spot; for (const r of mates()) { r.g.root.visible = r === vw.r; if (r.shade.visible && r !== vw.r) r.shade.visible = false; if (r.twin) r.twin.root.visible = r !== vw.r; } const f = () => drawBottles(t); vw.r ? vw.r.drive(f) : f();
}
/* ================================================================
   THE BOARD
   ================================================================ */
let deviceId = load('skidloop.id', ''); if (!/^[a-z0-9]{6}$/.test(deviceId)) { deviceId = (Math.random().toString(36) + 'abcdef').slice(2, 8); save('skidloop.id', deviceId); } if (!load('skidloop.name', '')) save('skidloop.name', net.name);      // so your times stay yours
const BOARD_SIZE = 40, FREE = [1, 2, 3, 5];                // minutes a freestyle run can last
/* a board is a track's lap times (test), or its trick scores over so many minutes (test-2) */
const CREW_LAPS = { test: [['Moxie', 'pit', 1773.1], ['Juno', 'bike', 1692.6], ['Pixel', 'kart', 1733.5], ['Brick', 'quad', 1799.1], ['Dizzy', 'trike', 1835.7], ['Tank', 'buggy', 1785.8]] }, CREW_RUNS = { 'test-1': [['Juno', 'bike', 14580], ['Brick', 'quad', 12900], ['Moxie', 'pit', 12180], ['Dizzy', 'trike', 10790], ['Tank', 'buggy', 9190], ['Pixel', 'kart', 6590]], 'test-2': [['Dizzy', 'trike', 26730], ['Brick', 'quad', 24770], ['Juno', 'bike', 21350], ['Tank', 'buggy', 20480], ['Moxie', 'pit', 20150], ['Pixel', 'kart', 17920]], 'test-3': [['Brick', 'quad', 41090], ['Juno', 'bike', 35840], ['Moxie', 'pit', 32020], ['Tank', 'buggy', 29000], ['Dizzy', 'trike', 27390], ['Pixel', 'kart', 24900]], 'test-5': [['Juno', 'bike', 65990], ['Brick', 'quad', 57580], ['Moxie', 'pit', 56750], ['Tank', 'buggy', 55540], ['Dizzy', 'trike', 53680], ['Pixel', 'kart', 43620]] };      // what the CPU riders really managed here, as something to aim at
const byScore = id => id.includes('-'), boardKey = id => (byScore(id) ? 'skidloop.board3.' : 'skidloop.board2.') + id, boards = {}, BOARD_IDS = ['test', ...FREE.map(n => 'test-' + n)], okLine = (e, id) => e && /^[a-z0-9]{6}(:[a-z0-9]{1,4})?$/.test(e.id) && Object.hasOwn(VEHICLES, e.v) && Number.isFinite(e.t) && (byScore(id) ? e.t >= 10 && e.t < 5e6 : e.t > 900 && e.t < 36000), better = (a, b, id) => byScore(id) ? a > b + .5 : a < b - .005;
const board = (id = trackId()) => boards[id] ??= [].concat(load(boardKey(id), [])).filter(e => okLine(e, id)).map(e => ({ ...e, n: cleanName(e.n) || 'Driver' }));
function boardAdd(e, id = trackId()) {                      // returns where it stands, CPU riders included, if it was an improvement
  if (!okLine(e, id)) return 0; const l = board(id), had = l.find(q => q.id === e.id && q.v === e.v); if (had && !better(e.t, had.t, id)) { if (e.n && had.n !== e.n) { had.n = e.n; save(boardKey(id), l); } return 0; } if (had) Object.assign(had, e); else l.push(e); l.sort((a, b) => byScore(id) ? b.t - a.t : a.t - b.t); l.length = Math.min(l.length, BOARD_SIZE); save(boardKey(id), l); return boardList(id, 99).findIndex(q => q.id === e.id && q.v === e.v) + 1;
}
let boardTurn = 0, boardAt = 0, boardOut = null;
const isMine = e => !e.cpu && e.id.slice(0, 6) === deviceId, boardList = (id = trackId(), n = 10) => [...board(id), ...((byScore(id) ? CREW_RUNS : CREW_LAPS)[id] || []).map(([n1, v, t]) => ({ n: n1, v, t, cpu: true, id: 'cpu' }))].sort((a, b) => byScore(id) ? b.t - a.t : a.t - b.t).slice(0, n);
/* one line at a time goes out with your presence, and comes round again */
function boardNews(now) { if (inHeat()) return { y: null }; if (now - boardAt > 700 || !boardOut) { boardAt = now; const l = BOARD_IDS.flatMap(id => board(id).slice(0, 12).map(e => [id, e])), q = l[boardTurn++ % Math.max(1, l.length)]; boardOut = q ? [q[0], q[1].id, q[1].id === deviceId ? net.name : q[1].n, q[1].v, Math.round(q[1].t * 100) / 100] : null; } return { y: boardOut }; }
function hearTime(y) { if (!Array.isArray(y) || y.length !== 5 || !BOARD_IDS.includes(y[0]) || typeof y[1] !== 'string' || y[1].slice(0, 6) === deviceId) return; boardAdd({ id: y[1], n: cleanName(y[2]) || 'Driver', v: y[3], t: y[4] }, y[0]); }
function drawBoard(box, n = 10, id = trackId()) {
  const l = boardList(id, n), T = document.createElement('table'); T.className = 'board'; l.forEach((e, i) => { const r = T.insertRow(); if (isMine(e)) r.className = 'me'; const w = e.id === deviceId ? net.name : e.n; for (const q of [i + 1, w, VEHICLES[e.v].name, byScore(id) ? e.t.toLocaleString('en-US') : fmt(e.t)]) r.insertCell().textContent = q; if (e.cpu) r.cells[1].append(Object.assign(document.createElement('small'), { textContent: ' CPU' })); }); if (!l.length) T.insertRow().insertCell().textContent = 'Nobody yet.'; box.replaceChildren(T);
}
/* ---- ending a session ---- */
function endSession() { TRIAL.ending = true; $('pause').hidden = true; $('ended').hidden = false; navTo(null); navBox = null; drawEnd(); sfx('pick'); }
function stayOn() { TRIAL.ending = false; $('ended').hidden = true; setMode(resumeTo); }
function drawEnd() {
  const T = TRIAL.me, best1 = T.laps.length ? Math.min(...T.laps) : null, rec = TRIAL.rec, top = best1 !== null && rec && best1 <= rec.t + .005, q = me.stat, mean = T.laps.length ? T.laps.reduce((a, b) => a + b, 0) / T.laps.length : null, on = boardList(trackId(), 99).findIndex(isMine) + 1;
  $('endsub').textContent = `${evTrack().name}, ${VEHICLES[vid].name}`; const big = (name, v, sub) => { const d = document.createElement('div'), a = document.createElement('small'), b = document.createElement('b'), c = document.createElement('span'); a.textContent = name; b.textContent = v; c.textContent = sub || ''; d.append(a, b, c); return d; };
  $('endbig').replaceChildren(big('Best ever', rec ? fmt(rec.t) : '–', rec ? (top ? 'Set this session!' : `${VEHICLES[rec.v].name}${rec.when ? ', ' + new Date(rec.when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}`) : 'No lap yet'), big('Best this session', best1 === null ? '–' : fmt(best1), best1 !== null && rec && !top ? signed(best1 - rec.t) + ' on your best' : ''), big('Laps done', T.laps.length, mean === null ? '' : 'average ' + fmt(mean)));
  const E = $('endtable'); E.replaceChildren(); for (const [n, v] of [['Place on the board', on ? ORDINAL(on).toLowerCase() : '–'], ['Riding time', clockOf(q.time)], ['Distance', (q.dist * MILE).toFixed(2) + ' mi'], ['Top speed', Math.round(q.top * MPH) + ' mph'], ['Tricks landed', q.tricks], ['Wipeouts', q.wipe], ...mates().map(r => [r.c.who, `${r.rec ? fmt(r.rec.t) + ' ever, ' : ''}${r.trial?.best ? fmt(r.trial.best.t) + ' today' : 'no lap today'}`])]) { const r = E.insertRow(); r.insertCell().textContent = n; r.insertCell().textContent = v; }
  const l = $('endlaps'); l.replaceChildren(...T.laps.slice(-12).map((t, i) => { const e = document.createElement('li'); e.textContent = `Lap ${Math.max(0, T.laps.length - 12) + i + 1}  ${fmt(t)}`; if (t === best1) e.className = 'top'; return e; })); $('endgo').textContent = net.room && !boss() ? 'Leave room' : 'Main menu'; $('endshare').hidden = !rec; ghostSay('');
}
/* ================================================================
   SESSION STATS  View (or Tab) lays these over the game, in any mode.
   ================================================================ */
const STAT_ROWS = [['Riding time', q => clockOf(q.time)], ['Distance', q => (q.dist * MILE).toFixed(2) + ' mi'], ['Top speed', q => Math.round(q.top * MPH) + ' mph'], ['Drifted', q => Math.round(q.drift) + ' m'], ['Boosted', q => Math.round(q.boost) + ' m'], ['Longest air', q => (q.air / 60).toFixed(1) + ' s'], ['Tricks landed', q => q.tricks], ['Trick score', q => q.score.toLocaleString('en-US')], ['Best combo', q => (q.combo || 0).toLocaleString('en-US')], ['Bottles', q => q.bottles], ['Wipeouts', q => q.wipe], ['Kicks landed', q => q.kicks]], MILE = .75 / 216000, clockOf = f => { const s = f / 60 | 0; return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
let statsOn = false, statsAt = 0;
function toggleStats(on = !statsOn) { on = on && (mode === 'race' || mode === 'count'); if (on === statsOn) return; statsOn = on; statsAt = 0; $('stats').hidden = !on; if (on) { sfx('pick'); drawStats(true); } }
function drawStats(now1) {
  if (!statsOn) return; if (mode !== 'race' && mode !== 'count') { toggleStats(false); return; } if (!now1 && ++statsAt % 30) return; const who1 = [[seats > 1 && boss() ? 'P1' : net.code ? net.name : 'You', me.stat, TRIAL.me || (RACE.on ? { laps: mine.splits } : null), outfit.main], ...mates().map(r => [r.c.name, r.k.stat, r.trial || (r.run && RACE.on ? { laps: r.run.splits } : null), r.c.suit[0]])];
  const free = RACE.on && RACE.free; $('stats').classList.toggle('ranks', !!free || BT.on); if (BT.on) { drawBatRanks(); return; } if (free) { drawRanks(); return; }
  $('statshead').textContent = evMode().name; $('statssub').textContent = TRIAL.on ? 'This time trial' : RACE.on ? 'This race' : 'This session'; const T = $('statstable'); T.replaceChildren(); const row = (name, f, cls) => { const r = T.insertRow(); if (cls) r.className = cls; r.insertCell().textContent = name; for (const q of who1) { const v = f(q); r.insertCell().textContent = v ?? '–'; } };
  if (who1.length > 1) row('', q => q[0], 'names'); if (who1.some(q => q[2])) { const best1 = q => q[2]?.laps.length ? fmt(Math.min(...q[2].laps)) : null; row('Laps done', q => q[2]?.laps.length); row('Best lap', best1); if (TRIAL.on) { row('Last lap', q => q[2]?.last ? fmt(q[2].last) : null); row('Average lap', q => q[2]?.laps.length ? fmt(q[2].laps.reduce((a, b) => a + b, 0) / q[2].laps.length) : null); } } else if (me.stat?.laps) { row('Laps done', q => q[1]?.laps || null); row('Best lap', q => q[1]?.bestLap ? fmt(q[1].bestLap) : null); }
  for (const [n, f] of STAT_ROWS) row(n, q => q[1] && f(q[1])); $('statsboard').hidden = !TRIAL.on; if (TRIAL.on) { drawBoard($('statsboard'), 10); $('statsboard').prepend(Object.assign(document.createElement('h3'), { className: 'rowname', textContent: 'Best times' })); }
}
/* in Freestyle the same button shows who is winning instead. The rest of the numbers wait for the results */
function drawRanks() {
  const l = entrants().sort(byPlace), left = Math.max(0, RACE.limit - (mode === 'count' ? 0 : RACE.t)), T = $('statstable'); $('statshead').textContent = 'Freestyle'; $('statssub').textContent = `${clockOf(left)} left`; T.replaceChildren();
  l.forEach((e, i) => { const r = T.insertRow(); if (e.me || e.r?.mate) r.className = 'me'; r.insertCell().textContent = i + 1; const n = r.insertCell(), dot = document.createElement('i'); dot.style.background = e.color; n.append(dot, e.name); r.insertCell().textContent = Math.round(e.pts || 0).toLocaleString('en-US'); });
  const b = $('statsboard'); b.hidden = false; drawBoard(b, 10, runBoard()); b.prepend(Object.assign(document.createElement('h3'), { className: 'rowname', textContent: `All-time high scores, ${RACE.free} min` }));
}
