'use strict';
/* ================================================================
   BATTLE  three party games on the race track.
   Infection: one rider starts red, five seconds late. Touch someone and
     they turn red too. Everyone red before the clock runs out: the
     infected win. Anyone left clean: the survivors do.
   Hot Potato: whoever is It tags someone else to be rid of it. When the
     hidden clock runs out, everyone who is It is out. The next round picks
     from those left, right where they are. Last one riding wins.
   Whoever starts red is held for five seconds: long enough to aim, and to
     charge a start like the one off the grid. Kicked off by someone clean,
     they go back to the start line and are held there a moment.
   Bomb Squad: bombs from the boxes. A hit gives you a star and takes one
     off them. The host sets how many win it, and how
     many bombs fit in a hand (bombs.js).
   A battle travels as a lap count, like a freestyle run does: 200 + its
   minutes, 300, or 1000 + 10 x stars + bombs held. The host's page is the referee: it decides
   who touched whom and sends the whole state about 20 times a second
   (battleNews). Every other page shows that, and reports a touch or a
   throw of its own (claim), which the referee checks.
   Riders are numbered the same on every page: the people on the grid in
   order, then the CPU riders. it, out: one bit for each.
   ph: 1 on, 2 a breather, 3 over.
   To add a battle: a line in BATTLES, a code in batOf and its rules here.
   ================================================================ */
const BATTLES = [
  { id: 'infect', name: 'Infection', col: '#ff3b2a', say: 'One rider starts infected, five seconds behind, with endless nitrous. Touch someone and they turn too. Infect everyone before time runs out, or survive.' },
  { id: 'tag', name: 'Hot Potato', col: SPRAY.orange, say: 'Whoever is It has endless nitrous. Run into someone to pass it on. Nobody knows when it blows until the last ten seconds. If you are It, you are out. Last one riding wins.' },
  { id: 'bomb', name: 'Bomb Squad', col: SPRAY.acid, say: 'Smash the boxes, grab bombs, throw them. Every hit wins you a star and costs them one. First to the star count wins.' },
];
const BAT_MINS = [1, 2, 3, 5]; let batMin = load('skidloop.batmin', 2); if (!BAT_MINS.includes(batMin)) batMin = 2;
const BAT_STARS = [3, 5, 7, 10], BAT_HOLD = [1, 2, 3, 5]; let batStars = load('skidloop.batstars', 3), batHolds = load('skidloop.bathold', 3); if (!BAT_STARS.includes(batStars)) batStars = 3; if (!BAT_HOLD.includes(batHolds)) batHolds = 3;
const goalOf = n => (n - 1000) / 10 | 0, holdOf = n => (n - 1000) % 10;
const batCode = () => [200 + batMin, 300, 1000 + batStars * 10 + batHolds][FRONT.bat], batOf = n => BAT_MINS.includes(n - 200) ? 'infect' : n === 300 ? 'tag' : n > 1000 && BAT_STARS.includes(goalOf(n)) && BAT_HOLD.includes(holdOf(n)) ? 'bomb' : '';
const BT = { on: false, kind: '', L: [], ph: 1, rnd: 1, t: 0, end: 0, it: 0, out: 0, lead: -1, stars: [], lives: [], when: [], made: [], first: 0, bombs: [], evs: [], n: 0, heard: 0, safe: [], ready: [], outAt: [], seen: null, last: false, redWon: false, at: 0, goal: 3, max: 3 };
const has = (m, i) => i >= 0 && !!(m >> i & 1), isIt = i => has(BT.it, i), isOut = i => has(BT.out, i), batSlots = f => BT.L.map((_, i) => i).filter(f), alive = () => batSlots(i => !isOut(i)), countOf = l => l.length;
const batGone = i => isOut(i) && frame - (BT.outAt[i] ?? frame) > 125, slotOf = q => BT.L.findIndex(e => e.q() === q), batHead = () => BT.kind === 'bomb' ? 0 : 300, batLeft = () => Math.max(0, BT.end - BT.t), clean = () => alive().filter(i => !isIt(i));
const holdLeft = q => !BT.on || mode !== 'race' || BT.ph !== 1 || q.gone ? 0 : Math.max(q.pen || 0, isIt(slotOf(q)) ? batHead() - BT.t : 0), batHold = q => holdLeft(q) > 0;      // steps until they may go: It gives the rest a head start
/* held: turn on the spot, and rev for the same start boost as off the grid. Then let go */
function holdOn(inp) { k.chg = inp.accel ? (k.chg || 0) + 1 : 0; k.held1 = true; k.revving = k.chg; k.drift = 0; k.trick = null; k.about = null; if (k.glide) { closeGlider(); k.launch = null; } k.wheelie = 0; if (k.grounded && !k.out && !k.down) { k.yaw -= inp.stick * 3.4 * DEG; k.dir = k.yaw; k.slide = 0; camS.yaw += wrap(k.yaw - camS.yaw) * .12; } const o = { ...IDLE }; for (const n of ['camX', 'camY', 'camReset', 'look']) o[n] = inp[n]; return o; }
function letGo() { if (!k.held1) return; k.held1 = false; k.revving = 0; k.goT = 45; const r = startResult(k.chg || 0); k.chg = 0; if (r === 'burn') { k.spin = 55; k.burn = 70; note('Too early', '#ffb59a'); } else if (r) { boost('pad', r); note(r === 70 ? 'Perfect start' : 'Start boost', '#ffd23f'); } }
const batName = i => { const e = BT.L[i]; return !e ? 'Someone' : e.me ? (RACE.online ? net.name : seats > 1 ? 'P1' : 'You') : e.peer ? net.ghosts.get(e.peer)?.name || e.name : e.r.c.name; }, isLocal = e => e.me || !!e.r?.mate, starters = n => n > 9 ? 3 : n > 4 ? 2 : 1;
function pickIt(l, n) { let m = 0; for (const i of [...l].sort(() => Math.random() - .5).slice(0, Math.min(n, l.length - 1))) m |= 1 << i; return m; }
function battleInit() {                                     // once everyone is on the grid
  const kind = batOf(RACE.laps); clearBattle(); if (!kind) return; const n = [];
  for (const id of RACE.grid) { const r = /^m[123]$/.test(id) ? racers.find(q => q.c.seat === +id[1]) : null; if (id === myId()) n.push({ me: true, q: () => me }); else if (r) n.push({ r, q: () => r.k }); else if (!/^m[123]$/.test(id)) n.push({ peer: id, name: net.ghosts.get(id)?.name || 'Driver', q: () => rivals.get(id) || null }); }
  for (const r of racers) if (!r.c.seat) n.push({ r, cpu: true, q: () => r.k }); const zero = () => n.map(() => 0);
  Object.assign(BT, { on: true, kind, goal: kind === 'bomb' ? goalOf(RACE.laps) : 3, max: kind === 'bomb' ? holdOf(RACE.laps) : 3, L: n, ph: 1, rnd: 1, t: 0, it: 0, out: 0, lead: -1, stars: zero(), lives: zero(), when: zero(), made: zero(), first: 0, bombs: zero(), evs: [], heard: 0, safe: zero(), ready: zero(), outAt: [], last: false, redWon: false, at: performance.now(), seen: null, end: kind === 'infect' ? (RACE.laps - 200) * 3600 : 36000 }); net.claims = [];
  if (boss()) { if (kind !== 'bomb') BT.first = BT.it = pickIt(alive(), kind === 'tag' ? starters(n.length) : 1); if (kind === 'tag') BT.end = fuseTime(); } BT.seen = { it: 0, out: 0, rnd: 1, ph: 1, lead: -1, stars: zero() }; if (kind === 'bomb') setBoxes();
}
const fuseTime = () => 300 + 1800 + Math.round(Math.random() * 1800);
function clearBattle() { if (BT.on) for (const e of BT.L) markOf(e, null); BT.on = false; BT.L = []; clearBombs(); SPEC.clear(); document.body.classList.remove('spect'); if ($('spec')) $('spec').hidden = true; }
/* ---- events: [count, what, ...]. Done here at once, and sent to everyone else for a couple of seconds ---- */
function batEv(...e) { const q = [++BT.n, ...e]; BT.evs.push({ at: performance.now(), q }); batDo(q); }
function batDo([, what, ...a]) { if (what === 1) spawnBomb(...a); else if (what === 3) boomSeen(...a); else if (what === 4) blowSeen(a[0]); else if (what === 5) passSeen(a[0], a[1]); }
function battleNews() { if (!BT.on || !inHeat()) return 0; const now = performance.now(); BT.evs = BT.evs.filter(e => now - e.at < 2200).slice(-14); return [BT.rnd, BT.ph, BT.t, BT.end, BT.it, BT.out, BT.lead, BT.first, +BT.redWon, BT.stars, BT.lives, BT.when, BT.made, BT.bombs, BT.evs.map(e => e.q)]; }
function hearBattle(z) {
  if (!BT.on || boss() || !Array.isArray(z) || z.length !== 15 || !z.slice(0, 9).every(Number.isInteger) || !z.slice(9, 14).every(l => fine(l, BT.L.length)) || !Array.isArray(z[14])) return; BT.at = performance.now();
  BT.rnd = z[0]; BT.ph = clamp(z[1], 0, 3); if (Math.abs(z[2] - BT.t) > 14 || z[1] !== BT.was) BT.t = z[2]; BT.was = z[1]; BT.end = z[3]; BT.it = z[4]; BT.out = z[5]; BT.lead = z[6]; BT.first = z[7]; BT.redWon = !!z[8]; [BT.stars, BT.lives, BT.when, BT.made] = z.slice(9, 13); BT.L.forEach((e, i) => { if (!e.me) BT.bombs[i] = z[13][i]; });
  for (const e of z[14].slice(0, 14)) { if (!Array.isArray(e) || e.length < 3 || e.length > 12 || !e.every(Number.isFinite) || e[0] <= BT.heard) continue; BT.heard = e[0]; batDo(e); }
}
/* what this page saw its own rider do. The referee has the last word */
let claimN = 0; function claim(...e) { const now = performance.now(); net.claims = (net.claims || []).filter(q => now - q.at < 1600).slice(-3); net.claims.push({ at: now, q: [++claimN, ...e.map(r3)] }); netSend(now, true); }
const claimNews = () => { const now = performance.now(), i = BT.on && inHeat() ? BT.L.findIndex(e => e.me) : -1; return { c: i < 0 ? null : [BT.bombs[i], ...(net.claims || []).filter(q => now - q.at < 1600).map(q => q.q)] }; };
function hearClaim(g, c) {
  if (!Array.isArray(c) || c.length > 6) { g.claim ??= 0; return; } const i = BT.on && boss() ? BT.L.findIndex(e => e.peer === g.peer) : -1; if (i >= 0 && Number.isInteger(c[0])) BT.bombs[i] = clamp(c[0], 0, BT.max);
  for (const e of c.slice(1)) { if (!Array.isArray(e) || e.length < 3 || e.length > 9 || !e.every(Number.isFinite) || e[0] <= (g.claim ?? 0)) continue; g.claim = e[0]; if (i < 0 || BT.ph !== 1 || isOut(i)) continue; const q = BT.L[i].q();
    if (e[1] === 0) { const j = e[2], o = BT.L[j]?.q(); if (o && q && Math.hypot(o.x - q.x, o.z - q.z) < 9) { if (isIt(i) && !isIt(j)) touch(i, j); else if (isIt(j) && !isIt(i)) touch(j, i); } }
    else if (e[1] === 1 && e.length === 9 && q && Math.hypot(e[3] - q.x, e[5] - q.z) < 14 && e.slice(6).every(n => Math.abs(n) < 1.6)) batEv(1, e[2], i, ...e.slice(3)); }
}
/* ---- the referee ---- */
function touch(i, j) {                                      // i is It and has run into j
  if (!boss() || BT.kind === 'bomb' || BT.ph !== 1 || BT.t < batHead() || !isIt(i) || isIt(j) || isOut(i) || isOut(j) || BT.t < BT.ready[i] || BT.t < BT.safe[j]) return;
  BT.it |= 1 << j; BT.made[i]++; BT.ready[j] = BT.t + 50; if (BT.kind === 'tag') { BT.it &= ~(1 << i); BT.safe[i] = BT.t + 90; } else BT.when[j] = BT.t; batEv(5, i, j);
}
const canTouch = (a, b, R) => a && b && !a.down && !b.down && !a.out && !b.out && !a.gone && !b.gone && !a.pipe && !b.pipe && Math.abs(a.y - b.y) < 1.5 && Math.hypot(a.x - b.x, a.z - b.z) < R;
function finishBattle() { BT.last = true; BT.ph = 2; BT.t = 0; }
function referee() {
  const l = alive(); for (const i of l) { const e = BT.L[i]; if (e.peer && !net.ghosts.has(e.peer)) { BT.out |= 1 << i; BT.when[i] = BT.kind === 'tag' ? BT.rnd : BT.t; } }
  if (BT.ph === 2) {
    if (BT.last) { if (BT.t > 150) BT.ph = 3; return; } if (BT.t < 150) return; const q = alive(); if (q.length < 2) { BT.ph = 3; return; }
    BT.rnd++; BT.it = pickIt(q, starters(q.length)); BT.end = fuseTime(); BT.safe.fill(0); BT.ready.fill(0); BT.ph = 1; BT.t = 0; return;
  }
  if (BT.ph !== 1) return; if (BT.kind === 'bomb') { if (BT.stars.some(n => n >= BT.goal) || alive().length < 2 || BT.t > BT.end) finishBattle(); return; }
  const its = alive().filter(isIt), free = clean(); if (!its.length && free.length > 1) BT.it |= pickIt(free, 1);      // It has left the room
  if (BT.t >= batHead()) for (const i of its) for (const j of free) { const a = BT.L[i].q(), b = BT.L[j].q(); if (canTouch(a, b, a?.far || b?.far ? 2.5 : 1.95)) touch(i, j); }
  if (BT.kind === 'infect') { if (!clean().length) { BT.redWon = true; finishBattle(); } else if (BT.t >= BT.end) finishBattle(); return; }
  if (BT.t >= BT.end) { const m = BT.it & ~BT.out; batEv(4, m); BT.out |= m; BT.it = 0; for (const i of batSlots(i => has(m, i))) BT.when[i] = BT.rnd; if (alive().length < 2) finishBattle(); else { BT.ph = 2; BT.t = 0; } } else if (alive().length < 2) finishBattle();
}
/* ---- once a step, on every page ---- */
function battleStep(run) {
  if (RACE.online) { watchFriends(); checkBots(); }
  if (RACE.phase === 'done') { if (++RACE.wait > 20) { $('big').textContent = ''; $('photo').hidden = true; beginShow(); } return; } if (!run) return; BT.t++; if (boss()) referee(); else if (performance.now() - BT.at > 8000) BT.ph = 3; else if (BT.ph === 1 && BT.kind !== 'bomb') mineTouch(); react();
  BT.L.forEach((e, i) => { const q = e.q(); if (!q) return; q.gone = batGone(i); if (q.far) return; if (isIt(i)) q.nos = 100; if (batHold(q)) { if (!q.out && !q.down) q.speed = 0; for (const b in q.boost) q.boost[b] = 0; if (q.pen) q.pen--; } });
  heldClock();
  if (BT.kind === 'bomb') stepBombs(); const left = batLeft(); if (BT.ph === 1 && BT.kind !== 'bomb' && left <= 600) { const n = Math.ceil(left / 60); if (left % 60 === 0 && left) { sfx('beep', left > 180 ? 440 : 660); if (!splitOn()) $('big').textContent = n; } if (left === 600) note('Ten seconds!', '#ffd23f'); }
  if (BT.ph === 3) endBattle();
}
/* three, two, one for whoever at this screen is being held */
function heldClock() { let beep = -1; eachSeat(i => { const n = holdLeft(k); if (n > 0 && n <= 180 && n % 60 === 0) beep = Math.max(beep, n / 60); if (n === 1) beep = Math.max(beep, 0); }); if (beep >= 0) countSound(beep); if (splitOn()) return; const n = holdLeft(me), e = $('big'); if (n > 0) { const t = n <= 180 ? String(Math.ceil(n / 60)) : ''; if (e.textContent !== t) e.textContent = t; BT.held = true; } else if (BT.held) { BT.held = false; e.textContent = me.gone ? '' : 'Go'; } }
function mineTouch() {                                      // a guest's own bumps, seen without delay
  if (BT.t < batHead() || me.gone || frame < (BT.told || 0)) return; const i = BT.L.findIndex(e => e.me); if (isOut(i)) return; for (const j of alive()) if (j !== i && isIt(i) !== isIt(j) && canTouch(me, BT.L[j].q(), 1.95)) { BT.told = frame + 25; claim(0, j); return; }
}
const toSeat = (i, f) => { const e = BT.L[i]; if (e?.me) f(); else if (e?.r?.mate) { const was = quiet; e.r.drive(f); quiet = was; } }, eachSeat = f => BT.L.forEach((e, i) => { if (isLocal(e)) toSeat(i, () => f(i)); });
/* whatever changed since the last step, told to whoever is watching here */
function react() {
  const s = BT.seen, red = BT.kind === 'infect'; if (!s) return; if (s.rnd !== BT.rnd) { s.rnd = BT.rnd; s.it = 0; BT.it && eachSeat(i => { if (!isIt(i)) note(`Round ${BT.rnd}. ${batSlots(isIt).map(batName).join(' and ')} ${batSlots(isIt).length > 1 || batName(batSlots(isIt)[0]) === 'You' ? 'are' : 'is'} It`, '#ffd23f'); }); }
  if (s.ph !== BT.ph) { if (BT.ph === 2) $('big').textContent = ''; s.ph = BT.ph; }
  const fresh1 = BT.it & ~s.it; if (fresh1) { for (const i of batSlots(i => has(fresh1, i))) { const begins = BT.t < 30 || !s.it; if (begins) toSeat(i, () => { if (BT.t >= batHead()) note(red ? 'You are infected' : 'You are It', '#ff5a3a'); sfx('infect'); }); } }
  s.it = BT.it; const gone1 = BT.out & ~s.out; if (gone1) for (const i of batSlots(i => has(gone1, i))) { BT.outAt[i] = frame; toSeat(i, () => { dropChain(); note('You are out', '#ff5a3a'); }); } s.out = BT.out;
  if (BT.kind === 'bomb') { BT.stars.forEach((n, i) => { if (n > s.stars[i]) toSeat(i, () => { sfx('star', n); }); s.stars[i] = n; }); if (s.lead !== BT.lead) { if (BT.lead >= 0) toSeat(BT.lead, () => note('You have the crown', '#ffd23f')); s.lead = BT.lead; } }
}
function passSeen(i, j) {                                   // i got j
  const red = BT.kind === 'infect', b = BT.L[j]?.q(), a = BT.L[i]?.q(); if (!b) return; for (let n = 0; n < 16; n++) spark(b.x, b.y + .8, b.z, (Math.random() - .5) * 9, (Math.random() - .5) * 9, n % 2 ? 0xff3b1a : 0xffb030, 1.1, 1.4); burst(b.x, b.y + 1, b.z, 0xff4a1a, 3, 16); heard(b, v => { sfx('infect'); hitShot('smack1', .7 * v); });
  toSeat(j, () => { note((red ? 'Infected by ' : 'Tagged by ') + batName(i), '#ff5a3a'); rumble(400, .9, .9); }); if (!b.far && !b.down && !b.out) { b.spin = red ? 22 : 40; b.drift = 0; b.trick = null; b.spinKeep = .93; }      // a moment to get away from them
  if (!red) { const o = BT.L[i].q(); if (o) o.safeTo = frame + 90; }
  toSeat(i, () => { note(red ? 'Infected ' + batName(j) : 'Passed it to ' + batName(j), red ? '#ff8a5a' : SPRAY.acid); rumble(180, .5, .6); }); const n = clean().length; if (red) eachSeat(q => { if (q !== i && q !== j) note(n ? `${batName(j)} is infected. ${n} left` : 'Everyone is infected', '#ffb59a'); }); void a;
}
function blowSeen(m) { for (const i of batSlots(i => has(m, i))) { const q = BT.L[i].q(); if (!q) continue; boomFx(q.x, q.y + .6, q.z); if (!q.far && !q.down) knockOff(q, { x: q.x - Math.sin(q.yaw) * .6, y: q.y, z: q.z - Math.cos(q.yaw) * .6, label: 'the clock', boom: true }); } const l = batSlots(i => has(m, i)).map(batName); eachSeat(i => { if (!has(m, i)) note(l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)} are out` : `${l[0]} ${l[0] === 'You' ? 'are' : 'is'} out`, '#ffd23f'); }); }
function placeIt() { let n = BT.L.length; BT.L.forEach((e, i) => { if (!isIt(i) || e.far1) return; const [s, a] = gridSpot(n++ + 2); e.far1 = true; if (e.me) { resetKart(s, a); k.nos = 100; snapCam(); snap(); myWas = k.s; myProg = ahead(k.s); } else if (e.r && !e.r.k.far) { if (e.r.mate) e.r.place(s, a); else e.r.line(n + 1); } }); }      // the first time, during the countdown
function endBattle() {
  if (RACE.phase !== 'run') return; payChain(); for (const r of mates()) r.drive(payChain); mine.fin = RACE.t; me.stat.done = true; for (const r of racers) { r.run.fin = RACE.t; if (r.k.stat) r.k.stat.done = true; } for (const e of RACE.ents.values()) e.fin = RACE.t;
  RACE.phase = 'done'; RACE.wait = 0; pilot && (pilot.live = false); sfx('finish'); if (net.room) netSend(performance.now(), true);
}
/* ---- who came where ---- */
const entSlot = e => BT.L.findIndex(q => e.me ? q.me : e.r ? q.r === e.r : q.peer === e.peer);
function batScore(i) { if (i < 0) return -1; if (BT.kind === 'bomb') return BT.stars[i] * 1e7 + BT.made[i] * 1e4 - BT.lives[i]; if (BT.kind === 'tag') return isOut(i) ? BT.when[i] * 100 + BT.made[i] : 1e6; return BT.redWon ? (has(BT.first, i) ? 1e7 : 0) + BT.made[i] * 1e5 + BT.when[i] / 1e3 : isIt(i) || isOut(i) ? BT.when[i] : 1e7 + (1 - i * .01); }
const batWinText = w => BT.kind === 'infect' ? (BT.redWon ? 'INFECTED WIN' : clean().length === 1 ? null : 'SURVIVORS WIN') : null;
function batFate(i) {
  if (BT.kind === 'bomb') return `${BT.made[i]} ${BT.made[i] === 1 ? 'hit' : 'hits'}, caught ${BT.lives[i] === 1 ? 'once' : BT.lives[i] === 2 ? 'twice' : BT.lives[i] + ' times'}`; if (BT.kind === 'tag') return isOut(i) ? `Out in round ${BT.when[i]}` : BT.ph === 3 || BT.last ? 'Last one riding' : isIt(i) ? 'It' : 'In'; return has(BT.first, i) ? 'Patient zero' : isIt(i) ? 'Infected at ' + clockOf(BT.when[i]) : isOut(i) ? 'Left' : BT.ph === 3 || BT.last ? 'Survived' : 'Clean';
}
const starText = i => BT.goal > 5 ? `★ ${BT.stars[i]}/${BT.goal}` : '★'.repeat(BT.stars[i]) + '☆'.repeat(Math.max(0, BT.goal - BT.stars[i]));
function drawBatRun(T, cell) {
  const l = RACE.order, b = BATTLES.find(q => q.id === BT.kind), bomb = BT.kind === 'bomb'; $('restitle').textContent = 'Results'; $('ressub').textContent = `${b.name}, ${l.length} riders${BT.kind === 'tag' ? `, ${BT.rnd} ${BT.rnd === 1 ? 'round' : 'rounds'}` : ''}`; T.replaceChildren(); T.className = 'times'; const h = T.insertRow(); for (const q of ['', 'Rider', 'Vehicle', bomb ? 'Stars' : 'How it went', bomb ? 'How it went' : BT.kind === 'tag' ? 'Tags' : 'Infected', 'Kicks landed']) cell(h, q, 'h');
  l.forEach((e, n) => { const i = entSlot(e), r = T.insertRow(); if (e.me || e.r?.mate) r.className = 'me'; const im = new Image(); im.src = badge(n + 1); im.alt = ORDINAL(n + 1).toLowerCase(); cell(r, im, 'spot'); const s = document.createElement('span'), dot = document.createElement('i'); dot.style.background = e.color; s.append(dot, e.name); cell(r, s, 'who'); cell(r, VEHICLES[e.v]?.name || ''); if (bomb) { cell(r, starText(i), 'big'); cell(r, batFate(i)); } else { cell(r, batFate(i)); cell(r, BT.made[i]); } cell(r, e.stat?.kicks ?? ''); }); $('resnote').textContent = BT.kind === 'infect' ? (BT.redWon ? 'Nobody got away.' : `${clean().length} of ${BT.L.length} made it.`) : '';
}
function drawBatRanks() {                                   // on View or Tab while it is going on
  const T = $('statstable'), l = batSlots(() => true).sort((a, b) => isOut(a) - isOut(b) || (BT.kind === 'bomb' ? batScore(b) - batScore(a) : isIt(b) - isIt(a))); $('statshead').textContent = BATTLES.find(q => q.id === BT.kind).name; $('statssub').textContent = BT.kind === 'tag' ? `Round ${BT.rnd}, ${alive().length} left` : BT.kind === 'infect' ? `${clean().length} clean, ${clockOf(batLeft())} left` : `First to ${BT.goal} stars`; T.replaceChildren(); $('statsboard').hidden = true;
  l.forEach((i, n) => { const e = BT.L[i], r = T.insertRow(); if (isLocal(e)) r.className = 'me'; r.insertCell().textContent = n + 1; const c = r.insertCell(), dot = document.createElement('i'); dot.style.background = colOf(i); c.append(dot, batName(i)); r.insertCell().textContent = BT.kind === 'bomb' ? starText(i) + '  ' + batFate(i) : batFate(i); });
}
const colOf = i => { const e = BT.L[i]; return e.me ? outfit.main : e.r ? e.r.c.suit[0] : net.ghosts.get(e.peer)?.look?.main || '#fff'; };
/* ================================================================
   CPU RIDERS IN A BATTLE. They drive the track as they always do, and
   this leans on the steering: hunt, get away, fetch a box, throw.
   ================================================================ */
function toward(q, lead = 0) { const t = Math.hypot(q.x - k.x, q.z - k.z), x = q.x + Math.sin(q.dir) * q.speed * .01 * lead, z = q.z + Math.cos(q.dir) * q.speed * .01 * lead; return { d: t, e: wrap(Math.atan2(x - k.x, z - k.z) - k.dir - (k.drift || !k.grounded ? 0 : wrap(k.yaw - k.dir) * .72)), s: ahead(q.s - k.s) }; }
const closing = (q, w) => q.speed * Math.cos(q.dir - heading(q.s)) * w;      // how fast q is moving in direction w round the loop
/* Steps to reach q going round in direction w: +1 with the lap, -1 against it. Someone coming towards you is a short trip, someone running away is a long one */
function trip(q, w, mine) { const d = ((ahead(q.s - k.s) * w) % N + N) % N; return d / (Math.max(18, mine - closing(q, w)) * .01) + (Math.cos(k.dir - heading(k.s)) * w < 0 ? 55 : 0); }
function bestWay(r, q, mine) { const a = trip(q, 1, mine) * (r.way > 0 ? .85 : 1), b = trip(q, -1, mine) * (r.way < 0 ? .85 : 1); return { w: a < b ? 1 : -1, t: Math.min(a, b) }; }
function goWay(r, w) { if (!r.way) r.way = 1; if (w !== r.way && frame > (r.wayAt || 0)) { r.way = w; r.wayAt = frame + (BT.kind === 'bomb' ? 330 : isIt(slotOf(k)) ? 280 : 130); r.nextLook = 0; r.holding = 0; } return r.way; }
/* the lap run backwards. The back of a ramp is a wall, so those are driven round */
function laneBack(r, want) {
  let best = 1e9, pick = k.l; const from = clamp(k.l, -10, 10); for (let c = -10; c <= 10; c += 2) { let cost = Math.abs(c - (want ?? Math.sin(r.wander + k.s * .011) * 5)) * (want === undefined ? .5 : .8) + Math.abs(c - from) * .25 + Math.max(0, Math.abs(c) - 9) * 3;
    for (let d = 1; d < 76; d += 3) { const s1 = (k.s - d + N) % N, l = lerp(k.l, c, smooth(d / (10 + Math.abs(k.speed) * .2))), near = 1 - d / 110; for (const f of FEATURES) if (s1 > f.s - 2 && s1 < f.s + f.len + 4) { const o = Math.abs(l - f.l); if (f.type === 'ramp' && o < f.w + 1.5) cost += 40 * near; else if (f.type === 'pad' && o < f.w - .5) cost -= 2; } for (const p of pits) if (s1 > p.s - 2 && s1 < p.s + p.len + 3 && Math.abs(l - p.l) < p.w + 1.6) cost += 40 * near; for (const z of zones) if (z.s !== undefined) { const a = (s1 - z.s) / (z.rs + 3), b = (l - z.l) / (z.rl + 1.9); if (a * a + b * b < 1 && z.type !== 'shallow') cost += 36 * near; } if (pipesOn) for (const p of HALFPIPES) if (s1 > p.s && s1 < p.s + p.len && Math.abs(l) > 8.5) cost += 6; }
    for (const q of everyone()) { if (q === k || q.out || q.gone || want !== undefined && Math.abs(q.l - want) < 1) continue; const d = -ahead(q.s - k.s); if (d > 0 && d < 30 && Math.abs(q.l - c) < 2.4) cost += 6; } if (cost < best) { best = cost; pick = c; } } return pick;
}
function thinkBack(r, want) {
  const inp = { ...IDLE, accel: true, aimY: 0 }, v = Math.abs(k.speed) * .01; r.holding = 0; r.plan = null; r.ask = null; if (--r.nextLook <= 0 || !Number.isFinite(r.pick)) { r.nextLook = 8; r.pick = laneBack(r, want); } r.lane = clamp(r.lane + clamp(r.pick - r.lane, -.4, .4), -11, 11);
  const to = place((k.s - 9 - v * 19 + N) % N, r.lane), e = wrap(Math.atan2(to.x - k.x, to.z - k.z) - k.dir - (k.grounded ? wrap(k.yaw - k.dir) * .72 : 0)), can = P.steer * lerp(1, P.steerFast, clamp((k.speed - 20) / 50, 0, 1)) * (ALL[k.surf]?.turn || 1), need = 2 * Math.sin(clamp(e, -1.5, 1.5)) / Math.max(4, Math.hypot(to.x - k.x, to.z - k.z)) * v / DEG;
  inp.stick = clamp(-need / can * 1.15, -1, 1); if (Math.abs(need) > can * 1.15 && k.speed > 40 || Math.abs(e) > .8 && k.speed > 30) { inp.accel = false; inp.brake = k.speed > 62; } inp.cell = k.nos > 45 && Math.abs(inp.stick) < .3; if (k.glide) inp.brake = true; return inp;
}
/* drive round in direction w, turning about first if that is the other way */
function rove(r, w, want) { const f = Math.cos(k.dir - heading(k.s)) * w; if (f < -.3 && k.grounded && !k.glide && !k.pipe) quickTurn(0); if (w < 0) return thinkBack(r, want); if (want !== undefined) { r.pick = want; r.nextLook = 5; } return r.think(); }
function batThink(r) {
  const i = slotOf(r.k); if (i < 0) return r.think(); r.wander ??= 0; r.nextLook ??= 0; r.lane ??= k.l; r.way ||= 1; const bomb = BT.kind === 'bomb', red = !bomb && isIt(i), others = alive().filter(j => j !== i).map(j => ({ j, q: BT.L[j].q() })).filter(o => o.q && !o.q.gone && !o.q.out); let inp;
  if (bomb) { const g = bombPlan(r, i, others); inp = rove(r, goWay(r, g.w), g.l); bombAim(r, i, others, inp); return inp; }
  if (red) {
    let prey = null; for (const o of others) { if (isIt(o.j) || BT.t < BT.safe[o.j]) continue; const b = bestWay(r, o.q, P.topSpeed * 1.1); b.t *= o.j === r.after ? .75 : 1; if (!prey || b.t < prey.t) prey = { ...o, ...b }; } if (!prey) return rove(r, r.way); r.after = prey.j;
    const t = toward(prey.q, 10), same = Math.abs(t.s) < 60 && Math.abs(prey.q.y - k.y) < 3, w = t.d < 30 ? r.way : goWay(r, prey.w), meet = closing(prey.q, w) < -12, gap = t.s * w;
    inp = rove(r, w, Math.abs(t.s) < 95 ? clamp(prey.q.l, -10.5, 10.5) : undefined); inp.cell = k.grounded && !r.urgent && (k.drift ? Math.abs(k.slide) < 30 : Math.abs(inp.stick) < .8);
    if (meet && gap > 0 && gap < 75 && k.speed > 42) { inp.cell = false; inp.accel = false; inp.brake = k.speed > 70; }      // they are coming to us: slow down enough to step across
    if (t.d < 30 && same && k.grounded && !k.pipe && (gap > -8 || prey.q.speed < 22)) { inp.drift = inp.driftHit = false; r.holding = 0; inp.stick = clamp(-t.e * 2.6, -1, 1); inp.accel = !(meet && k.speed > 42); inp.brake = false; inp.cell = !meet && Math.abs(t.e) < .35; const bendy = Math.max(.02, Math.abs(Math.sin(clamp(t.e, -1.57, 1.57)))), most = Math.max(13, (t.d - .6) / (2 * bendy) * P.steer * DEG * 78); if (Math.abs(t.e) > .12 && k.speed > most) { inp.accel = false; inp.cell = false; inp.brake = k.speed > most + 7; } if (Math.abs(t.e) > 2.1 && k.speed > 16 || Math.abs(t.e) > .45 && prey.q.speed < 22 && t.d < 18) quickTurn(t.e > 0 ? -1 : 1, Math.min(Math.PI, Math.abs(t.e))); r.way = Math.cos(k.dir - heading(k.s)) < 0 ? -1 : 1; }      // never faster than it could still turn into them: otherwise it only circles
    return inp;
  }
  /* clean: keep away from red, whichever side it comes from */
  let front = null, back = null, near = null; for (const o of others) { if (!isIt(o.j)) continue; const s = ahead(o.q.s - k.s) * r.way, d = Math.hypot(o.q.x - k.x, o.q.z - k.z); if (s > 0 ? !front || s < front.s : !back || s > back.s) (s > 0 ? front = { s, q: o.q } : back = { s, q: o.q }); if (!near || d < near.d) near = { d, q: o.q, s }; }
  r.scared = !!near && near.d < 60; let w = r.way; if (front && front.s < 85 && front.s > 14 && closing(front.q, r.way) < 20 && !(back && back.s > -60)) w = -r.way; else if (!r.scared && Math.random() < .0011) w = -r.way; w = goWay(r, w);      // nothing says they must lap the same way all day
  let want; if (near && near.d < 34 && near.s > -12) { const dl = near.q.l - k.l; want = clamp(k.l + (dl > 0 ? -1 : 1) * 7, -10, 10); if (Math.abs(want) > 9.5 && Math.abs(dl) < 5) want = -Math.sign(want) * 7; }
  inp = rove(r, w, want); if (!r.scared) inp.cell = false; if (near && near.d < 26 && k.nos > 4 && k.grounded && !k.drift && Math.abs(inp.stick) < .5) inp.cell = true; if (near && near.d < 4.2 && Math.random() < .05 * (.4 + r.c.nerve) && canKick() && kickable(.92)) kick(); return inp;
}
/* ================================================================
   WATCHING, once you are out. A chase view of someone still in it.
   ================================================================ */
const SPEC = new Map(), figOf = e => e.me ? { root: rig, m: kart } : e.r ? { root: e.r.g.root, m: e.r.g.m, r: e.r } : (g => g?.m ? { root: g.root, m: g.m } : null)(net.ghosts.get(e.peer));
const specOn = q => BT.on && RACE.phase === 'run' && mode !== 'title' && !!q.gone;
function specOf(key) { let s = SPEC.get(key); const l = alive().filter(i => figOf(BT.L[i])); if (!s) { const by = l.find(isIt) ?? (BT.lead >= 0 && !isOut(BT.lead) ? BT.lead : l[0]); SPEC.set(key, s = { i: by ?? 0, yaw: null, x: 0, y: 0, z: 0 }); } if (!l.includes(s.i) && l.length) { s.i = l[0]; s.yaw = null; } return s; }
function specTurn(key, d) { const s = specOf(key), l = alive(); if (!l.length) return; s.i = l[(l.indexOf(s.i) + d + l.length) % l.length]; s.yaw = null; sfx('nav'); }
function specCam(key, dt) {
  const s = specOf(key), f = BT.L[s.i] && figOf(BT.L[s.i]); if (!f) return; const q = BT.L[s.i].q(), far1 = q && Math.hypot(f.root.position.x - q.x, f.root.position.z - q.z) > 9, p = far1 ? q : f.root.position, y = far1 ? q.yaw : f.root.rotation.y;      // a figure too far off to be drawn stands still: go by where the rider really is
  if (s.yaw === null || Math.hypot(p.x - s.x, p.z - s.z) > 20) { s.yaw = y; s.ky = p.y; } s.yaw += wrap(y - s.yaw) * Math.min(1, dt * 4.5); s.ky += (p.y - s.ky) * Math.min(1, dt * 9); s.x = p.x; s.y = p.y; s.z = p.z;
  const sx = Math.sin(s.yaw), cz = Math.cos(s.yaw), x = p.x - sx * P.camDist, z = p.z - cz * P.camDist; cam.position.set(x, Math.max(s.ky + P.camHeight, ground(x, z).h + .8), z); cam.up.set(0, 1, 0); cam.lookAt(p.x + sx * 2, p.y + 1, p.z + cz * 2); cam.fov = P.fov * (cam.aspect < 1 ? 1.25 : 1); cam.updateProjectionMatrix();
}
function specStep(inp) { const d = inp.trick === 'left' ? -1 : inp.trick === 'right' || inp.driftHit || inp.confirm ? 1 : 0; if (d) specTurn('me', d); }
/* ================================================================
   HOW IT LOOKS: a red glow, a crown, a bomb on the back
   ================================================================ */
const crownArt = (() => { const g = new THREE.Group(), gold = gloss(mat(0xf7b92b, { metalness: .75, roughness: .25, side: THREE.DoubleSide, emissive: 0x5a3200, emissiveIntensity: .6 })), red = mat(0xd81f3a, { roughness: .3, emissive: 0x500008 }), n = 30, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, up = Math.abs((i / n * 6 % 1) * 2 - 1); for (const [r, y] of [[.15, 0], [.15 + .035 * up, .09 + .1 * up]]) pos.push(Math.sin(a) * r, y, Math.cos(a) * r); if (i) { const q = i * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); add(g, b, gold); fuse(g, gold, [[new THREE.TorusGeometry(.152, .016, 8, 30), 0, .01, 0, Math.PI / 2], ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [new THREE.SphereGeometry(.024, 10, 8), Math.sin(a) * .187, .2, Math.cos(a) * .187]; })]); fuse(g, red, Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * Math.PI * 2; return [new THREE.SphereGeometry(.02, 8, 6), Math.sin(a) * .158, .055, Math.cos(a) * .158]; })); return g; })();
const hazeMat = new THREE.SpriteMaterial({ map: haloTex, color: 0xff2a10, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .95, fog: false }), ringMat = new THREE.MeshBasicMaterial({ map: haloTex, color: 0xff3a18, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), marks = new WeakMap();
function markOf(e, want) {                                  // want: { it, crown, bomb } or null to take everything off
  const f = figOf(e); if (!f?.m?.driver) return; let o = marks.get(f.m); if (!o) { if (!want || !(want.it || want.crown || want.bomb)) return; o = { haze: new THREE.Sprite(hazeMat), ring: new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), ringMat), crown: crownArt.clone(), bomb: bombArt.clone() }; o.haze.scale.setScalar(6.4); o.haze.position.y = .85; o.haze.renderOrder = 3; o.ring.position.y = .09; o.ring.renderOrder = 2; f.m.root.add(o.haze, o.ring); o.crown.position.set(0, .375, -.015); o.crown.rotation.x = -.06; o.crown.scale.setScalar(1.25); f.m.driver.parts.head.add(o.crown); f.m.driver.root.add(o.bomb); marks.set(f.m, o); }
  const w = want || {}; o.haze.visible = o.ring.visible = !!w.it; o.crown.visible = !!w.crown; f.m.bombs = !!w.bomb; const show1 = !!w.bomb && !f.m.tossing; o.grow = show1 ? Math.min(1, (o.grow || 0) + .14) : 0; o.bomb.visible = show1; if (show1) { const h = f.m.driver.parts.arms[1].end, up = V(0, 1, 0).applyQuaternion(h.quaternion); up.y += .9; up.normalize(); o.bomb.scale.setScalar(.5 * (o.grow < 1 ? 1.15 * smooth(o.grow) : 1)); o.bomb.position.copy(h.position).addScaledVector(V(0, 1, 0).applyQuaternion(h.quaternion), .035).addScaledVector(up, .225 * o.grow); o.bomb.quaternion.setFromUnitVectors(V(0, 1, 0), up); fizz(o.bomb, want.q); } const L = f.m.livery, hot = w.it ? .8 + .35 * Math.sin(performance.now() * .009) : 0; for (const q of [L.shell, L.side]) if (q?.emissive) q.emissive.setRGB(hot, hot * .07, 0);
}
function drawBattle(now, dt) {                              // after everyone has been put in their place for this frame
  const c = document.body.classList, on = BT.on && mode !== 'show' && mode !== 'title', sp = on && specOn(me) && !splitOn(); if (c.contains('spect') !== sp) { c.toggle('spect', sp); $('spec').hidden = !sp; } if (!on) return;
  BT.L.forEach((e, i) => { const q = e.q(), f = figOf(e); if (!f) return; if (q?.gone) { f.root.visible = false; if (f.r) f.r.shade.visible = false; if (e.me) blob.visible = false; if (f.m) seatRider(f.m); } markOf(e, q?.gone ? null : { it: isIt(i) && !isOut(i), crown: BT.lead === i, bomb: BT.kind === 'bomb' && BT.bombs[i] > 0, q });
    if (isIt(i) && q && !q.gone && Math.random() < .5 && viewDist(q.x, q.y, q.z) < 80) spark(q.x + (Math.random() - .5) * 1.1, q.y + .5, q.z + (Math.random() - .5) * 1.1, Math.sin(q.dir) * q.speed * .3, Math.cos(q.dir) * q.speed * .3, Math.random() < .5 ? 0xff3a12 : 0xff8a1a, .8, 1); });
  if (BT.kind === 'bomb') drawBombs(now); if (specOn(me)) { specCam('me', dt); if (splitOn()) { SPLIT.shot.p.copy(cam.position); SPLIT.shot.q.copy(cam.quaternion); SPLIT.shot.fov = cam.fov; } const s = SPEC.get('me'), t = 'Watching ' + batName(s.i); if ($('specname').textContent !== t) $('specname').textContent = t; const h = touchOn ? 'Tap to change' : '◄ ► to change'; if ($('spec').lastElementChild.textContent !== h) $('spec').lastElementChild.textContent = h; }
}
/* ---- the panel under the clock. Split screen paints it with the other dials ---- */
function starPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
/* the bomb in the corner: lit, with its sparks going, or dark when your hands are empty */
function bombIcon(c, x, y, r, lit) {
  c.save(); c.translate(x, y); c.scale(r, r); c.lineCap = 'round'; const fuse1 = () => { c.beginPath(); c.moveTo(.52, -.72); c.quadraticCurveTo(.72, -1.25, 1.2, -1.12); c.stroke(); }; c.strokeStyle = INK; c.lineWidth = .52; fuse1(); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 1.18, 0, 7); c.fill();
  const g = c.createRadialGradient(-.35, -.4, .05, 0, 0, 1.05); for (const [q, v] of lit ? [[0, '#8f8aa8'], [.35, '#4a4560'], [1, '#211d2c']] : [[0, '#77727f'], [1, '#4a4653']]) g.addColorStop(q, v); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.save(); c.rotate(.63); c.fillStyle = INK; c.beginPath(); c.roundRect(-.4, -1.3, .8, .44, .1); c.fill(); c.fillStyle = lit ? '#c8ced8' : '#6a6572'; c.beginPath(); c.roundRect(-.29, -1.19, .58, .25, .06); c.fill(); c.restore(); c.strokeStyle = lit ? '#f0dca6' : '#7a7582'; c.lineWidth = .2; fuse1();
  c.fillStyle = lit ? '#ffffffd0' : '#ffffff50'; c.beginPath(); c.ellipse(-.42, -.45, .27, .15, -.75, 0, 7); c.fill();
  if (lit) { c.translate(1.24, -1.12); const f = frame >> 2, n = 9; for (const [q, col] of [[1, INK], [.8, '#ff5a1f'], [.62, '#ffd23f'], [.34, '#ffffff']]) { c.fillStyle = col; c.beginPath(); for (let a = 0; a < n * 2; a++) { const t = a * Math.PI / n + f * 1.7, h = (a % 2 ? .42 : .8 + .45 * Math.abs(Math.sin(a * 7.3 + f * 2.1))) * q; c[a ? 'lineTo' : 'moveTo'](Math.cos(t) * h, Math.sin(t) * h); } c.closePath(); c.fill(); } for (let a = 0; a < 4; a++) { const t = a * 1.9 + f * .9, h = 1.15 + (f * .37 + a * .3) % .7; c.fillStyle = a % 2 ? '#ffd23f' : '#ff7a2a'; c.beginPath(); c.arc(Math.cos(t) * h, Math.sin(t) * h, .1, 0, 7); c.fill(); } }
  c.restore();
}
function paintBattle(c, x, y, u, al, i) {                    // x, y: the top outer corner
  const d = al === 'right' ? -1 : 1, out = isOut(i); c.save(); c.lineJoin = 'round';
  if (BT.kind === 'bomb') {
    const mark = (path, n, col, yy, r, of) => { for (let j = 0; j < of; j++) { path(c, x + d * (r + j * r * 2.35), yy, r); c.strokeStyle = INK; c.lineWidth = r * .62; c.stroke(); c.fillStyle = j < n ? col : '#4a4653'; c.fill(); } };
    if (BT.goal > 5) { mark(starPath, 1, '#ffd23f', y + 5 * u, 5 * u, 1); inked(c, `${BT.stars[i]}/${BT.goal}`, x + d * 13 * u, y + 5 * u, 9 * u, BT.stars[i] ? '#ffd23f' : BONE, FAT, al); } else mark(starPath, BT.stars[i], '#ffd23f', y + 5 * u, BT.goal > 3 ? 4.2 * u : 5 * u, BT.goal);
    const n = BT.bombs[i], yy = y + 20 * u; bombIcon(c, x + d * 6 * u, yy, 5 * u, n > 0); inked(c, String(n), x + d * 17 * u, yy, 10 * u, n >= BT.max ? '#ffd23f' : n ? BONE : '#9a95a5', FAT, al); inked(c, '/' + BT.max, x + d * (al === 'right' ? 13 : 25) * u, yy + 1.6 * u, 5.4 * u, '#c9c3d4', FAT, al);
  } else { const red = isIt(i), t = out ? 'Out' : BT.kind === 'infect' ? (red ? 'Infected' : 'Clean') : red ? 'You are It' : 'Stay away'; inked(c, t, x, y + 5 * u, 8 * u * (red && !calm ? 1 + .05 * Math.sin(performance.now() * .012) : 1), out ? '#9a95a5' : red ? '#ff4a2a' : SPRAY.acid, MARK, al); const n = clean().length; inked(c, BT.kind === 'infect' ? (red ? `${n} to catch` : `${n} clean`) : `${alive().length} still in`, x, y + 14 * u, 5.4 * u, BONE, MARK, al); const q = BT.L[i].q(), h = BT.ph === 1 ? batHead() - BT.t : 0, mine1 = q && holdLeft(q), t1 = mine1 > 0 ? `You start in ${Math.ceil(mine1 / 60)}` : h > 0 ? `${BT.kind === 'infect' ? 'Infected starts' : 'It starts'} in ${Math.ceil(h / 60)}` : q && q.safeTo > frame && !red ? 'Safe for a second' : ''; if (t1) inked(c, t1, x, y + 22.5 * u, 5.8 * u, mine1 > 0 || h > 0 ? '#ff8a4a' : SPRAY.cyan, MARK, al); }
  c.restore();
}
const batClock = () => { const t = f => { const s = Math.ceil(f / 60); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }; return mode === 'count' ? (BT.kind === 'infect' ? t(BT.end) : BT.kind === 'tag' ? '?:??' : '0:00') : BT.kind === 'infect' ? t(BT.ph === 1 ? batLeft() : 0) : BT.kind === 'tag' ? (BT.ph === 1 && batLeft() <= 600 ? t(batLeft()) : '?:??') : BT.ph === 1 ? BT.shown = t(Math.max(0, BT.t - 59)) : BT.shown || '0:00'; }, batTape = () => BT.kind === 'tag' ? 'ROUND ' + BT.rnd : BT.kind === 'infect' ? clean().length + ' LEFT' : `TO ${BT.goal} ★`;
let btKey = '';
function drawBatHud() {
  const e = $('bt'), on = BT.on && (mode === 'race' || mode === 'count') && !me.gone; if (e.hidden === on) e.hidden = !on; if (!on) return; const i = BT.L.findIndex(q => q.me), key = [BT.it, BT.out, BT.stars[i], BT.lives[i], BT.bombs[i], frame >> 2].join(); if (key === btKey) return; btKey = key; const c = e.getContext('2d'); c.clearRect(0, 0, e.width, e.height); paintBattle(c, 14, 10, 6, 'left', i);
}
function drawHeld() { const e = $('held'), n = holdLeft(me); if (e.hidden === n > 0) e.hidden = n <= 0; if (n > 0) { const t = BT.kind === 'infect' ? 'You are infected' : 'You are It'; if (e.firstElementChild.textContent !== t) e.firstElementChild.textContent = t; const h = `Aim with the stick. ${touchOn ? 'Hold Rev' : 'Hit the gas'} just after 2 for a start boost.`; if (e.lastElementChild.textContent !== h) e.lastElementChild.textContent = h; } }
/* ---- the menu ---- */
function drawBattles() { $('batgrid').innerHTML = BATTLES.map((b, i) => `<button class="bat" data-b="${i}" ${i === FRONT.bat ? 'data-first' : ''} style="--c:${b.col}"><canvas width="360" height="200" aria-hidden="true"></canvas><b>${b.name}</b><small>${b.say}</small></button>`).join(''); $('batgrid').querySelectorAll('canvas').forEach((e, i) => batPicture(e.getContext('2d'), i)); }
function batPicture(c, i) {
  const r = dice(31 + i), w = 360, h = 200; c.fillStyle = '#1b1920'; c.fillRect(0, 0, w, h); for (const [x, y, q, col] of [[[90, 110, 120, '#ff3b2a'], [290, 80, 110, SPRAY.violet]], [[180, 100, 130, SPRAY.orange], [300, 150, 90, SPRAY.yellow]], [[120, 90, 120, SPRAY.acid], [290, 130, 110, SPRAY.pink]]][i]) mist(c, x, y, q, col, .7); splat(c, 180, 100, 80, INK, r, 14); c.lineJoin = 'round'; const face = (x, y, q, col) => { c.fillStyle = INK; c.beginPath(); c.arc(x, y, q + 7, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.fillStyle = '#15131c'; c.beginPath(); c.roundRect(x - q * .82, y - q * .28, q * 1.64, q * .56, q * .26); c.fill(); c.strokeStyle = '#ffffff90'; c.lineWidth = q * .09; c.beginPath(); c.moveTo(x - q * .5, y - q * .1); c.lineTo(x + q * .05, y - q * .1); c.stroke(); };
  if (i === 0) { face(95, 104, 46, '#ff3b2a'); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.28; c.strokeStyle = '#ff3b2a'; c.lineWidth = 7; c.beginPath(); c.moveTo(95 + Math.cos(a) * 58, 104 + Math.sin(a) * 58); c.lineTo(95 + Math.cos(a) * 74, 104 + Math.sin(a) * 74); c.stroke(); } face(218, 82, 27, '#f4eee0'); face(282, 122, 27, SPRAY.cyan); face(318, 62, 23, SPRAY.acid); }
  if (i === 1) { face(180, 108, 52, SPRAY.orange); c.fillStyle = INK; c.beginPath(); c.arc(262, 62, 36, 0, 7); c.fill(); c.fillStyle = BONE; c.beginPath(); c.arc(262, 62, 29, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(262, 42); c.lineTo(262, 62); c.lineTo(276, 70); c.stroke(); c.font = `44px ${FAT}`; c.textAlign = 'center'; c.strokeStyle = INK; c.lineWidth = 12; c.strokeText('?', 92, 78); c.fillStyle = SPRAY.yellow; c.fillText('?', 92, 78); }
  if (i === 2) { c.fillStyle = BONE; c.beginPath(); c.arc(150, 118, 57, 0, 7); c.fill(); c.fillStyle = '#17151b'; c.beginPath(); c.arc(150, 118, 50, 0, 7); c.fill(); splat(c, 138, 124, 30, SPRAY.acid, r, 9); c.strokeStyle = BONE; c.lineWidth = 8; c.beginPath(); c.moveTo(183, 78); c.quadraticCurveTo(204, 46, 226, 62); c.stroke(); for (const [q, col] of [[26, '#ff5a1f'], [16, '#ffd23f'], [7, '#fff']]) { starPath(c, 232, 62, q); c.fillStyle = col; c.fill(); } for (let j = 0; j < 3; j++) { starPath(c, 250 + j * 38, 150 - j * 6, 19); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.fillStyle = j < 2 ? '#ffd23f' : '#4a4653'; c.fill(); } }
}
