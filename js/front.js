'use strict';
/* ================================================================
   FRONT END  title screen, main menu, and the road from there to an event.
   press -> main -> players -> cups -> (tracks) -> riders -> options -> event
   All of it happens while mode is 'title'. FRONT.at is the screen.
   Alone or with friends it is the same path. In a room the host walks it
   and everybody else's page follows: the host's presence carries f (where
   they are and what they picked), each guest's carries whether they are in
   and ready. Someone who joins during an event waits until it is over,
   or drops straight in if it is an open one such as Free Roam.
   To add a cup or a track, edit CUPS. A track with no picture gets the
   under construction card. Every track runs on the test track for now.
   ================================================================ */
const MODES = [
  { id: 'gp', name: 'Grand Prix', col: SPRAY.acid, kind: 'race', say: 'One cup, four races. Points for every finish, and the most points after the last race takes the cup.' },
  { id: 'versus', name: 'Versus Race', col: SPRAY.pink, kind: 'race', say: 'Pick a track, pick the laps, and settle it.' },
  { id: 'trial', name: 'Time Trial', col: SPRAY.cyan, kind: 'open', trial: true, say: 'As many laps as you want. Your best one goes on the board, and comes back as a ghost to chase.' },
  { id: 'free', name: 'Freestyle', col: SPRAY.orange, kind: 'race', free: true, say: 'Tricks, drifts, wheelies and nitrous all score. String them together to multiply it. Highest score when time is up wins.' },
  { id: 'battle', name: 'Battle', col: SPRAY.red, kind: 'race', bat: true, say: 'Infection, Hot Potato and Bomb Squad. Kick first, apologise never.' },
  { id: 'remix', name: 'Remix', col: SPRAY.violet, kind: 'open', draft: true, say: 'The party mode: random challenges out of every other mode, and a few found nowhere else.' },
  { id: 'roam', name: 'Free Roam', col: SPRAY.yellow, kind: 'open', say: 'No clock, no positions. Learn the track, find the lines, drive with friends.' },
];
const CUPS = Array.from({ length: 8 }, (_, c) => ({ name: 'Cup ' + (c + 1), col: [SPRAY.acid, SPRAY.cyan, SPRAY.pink, SPRAY.yellow, SPRAY.orange, SPRAY.violet, '#4be39a', SPRAY.red][c], tracks: Array.from({ length: 4 }, (_, t) => c + t ? { name: 'Track ' + (c * 4 + t + 1) } : { name: 'Test Track', pic: 'img/track-1.jpg' }) }));
const LEVELS = [['Easy', false], ['Normal', true], ['Hard', false], ['Brutal', false]], GP_LAPS = 3, POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];      // difficulties other than Normal are still to come
const FRONT = { at: 'press', mode: 0, bat: 0, cup: 0, track: 0, ev: 0, race: 0, cpus: null, in: 0, late: 0, ready: [false, false, false, false], row: [0, 0, 0, 0], since: 0, pts: [], hot: null, nav: [{}, {}, {}, {}], key: '', list: '', was: null };
const evMode = () => MODES[FRONT.mode], evCup = () => CUPS[FRONT.cup], evTrack = () => evCup().tracks[evMode().id === 'gp' ? FRONT.race : FRONT.track], isGP = () => evMode().id === 'gp';
/* who may pick the sky: cups, time trials and freestyle always run in clear weather, so results compare.
   The time of day only changes the light, so time trials may pick that */
let freeMin = load('skidloop.free', 2); if (!FREE.includes(freeMin)) freeMin = 2;
const todFree = () => skyFree() || !!evMode().trial, skyFree = () => !isGP() && !evMode().trial && !evMode().free, skyWas = (key, l, d) => { const v = load('skidloop.' + key, d); return v === 'moving' && key === 'tod' || Object.hasOwn(l, v) ? v : d; };
function frSky(on) { if (!boss()) return; const own = !on || skyFree(); useRules({ road: 'asphalt', haz: [], laps, cpus, wx: own ? skyWas('wx', WEATHER, 'clear') : 'clear', tod: !on || todFree() ? skyWas('tod', TIMES, 'day') : 'day' }); }
const raceLaps = () => evMode().bat ? batCode() : evMode().free ? 100 + freeMin : isGP() && FRONT.cpus !== null ? GP_LAPS : laps, raceCpus = () => FRONT.cpus === null ? Math.min(cpus, cpuRoom()) : FRONT.cpus;      // FRONT.cpus is set while an event is on, so a cup keeps its field
const allReady = () => FRONT.ready.slice(0, seats).every(Boolean), frRoom = () => [...net.ghosts.values()].filter(g => g.name);

/* ---- moving between screens ---- */
const STEPS = { cups: 'Pick a cup', tracks: 'Pick a track', riders: 'Pick your rider', options: 'Event options' };
function frShow(at) {
  endSample(); const was = FRONT.at; FRONT.at = at; FRONT.since = performance.now(); FRONT.hot = null; document.querySelectorAll('#title .scr').forEach(e => { e.hidden = e.id !== 's-' + at; }); $('title').className = 'at-' + at;
  if (at === 'riders' && was !== 'riders') { FRONT.row.fill(0); FRONT.key = ''; } if (at === 'settings') $('sysslot').append($('sysopts')), drawRemap();
  frDraw(); navTo(null); navBox = null; const s = $('s-' + at); s.scrollTop = 0; if (at !== 'riders' && (padObj || navUsed)) { const e = s.querySelector('[data-first]') || s.querySelector('button.go') || navList(s)[0]; if (e) navTo(e, s, true); } if (net.room) netSend(performance.now(), true);
}
/* out of an event and back to the menus */
function frLeave(at) { FRONT.cpus = null; FRONT.in = 0; FRONT.ready.fill(false); if (!$('tune').hidden) toggleTune(); roam(); frSky(false); setMode('title'); resetKart(); snapCam(); snap(); frShow(at); }
function frPress() { wakeAudio(); startMusic(); sfx('pick'); frShow(net.busy || net.room && !boss() ? 'wait' : 'main'); }
function frPickMode(i) { FRONT.mode = i; frShow(MODES[i].bat ? 'battles' : 'players'); }
function frPickCup(c) { FRONT.cup = c; FRONT.track = FRONT.race = 0; if (isGP()) frRiders(); else frShow('tracks'); }
function frPickTrack(t) { FRONT.track = t; frRiders(); }
function frRiders() { FRONT.ready.fill(false); frShow('riders'); }
function frBack() {
  const at = FRONT.at; if (at === 'press') return; sfx('nav');
  if (at === 'riders') { if (FRONT.ready[0]) { frReady(0, false); return; } if (net.room && !boss()) return; frShow(isGP() ? 'cups' : 'tracks'); }
  else if (at === 'options') frRiders(); else if (at === 'wait') return; else if (net.room && !boss()) frShow('wait');
  else frShow({ main: 'press', players: evMode().bat ? 'battles' : 'main', battles: 'main', cups: 'players', tracks: 'cups', join: 'main', settings: 'main' }[at] || 'main');
}
/* ---- starting and carrying on ---- */
function frStart() {
  wakeAudio(); FRONT.ev++; FRONT.race = 0; FRONT.pts = []; FRONT.in = 1; frSky(true); const m = evMode();
  if (m.kind === 'open') { FRONT.cpus = null; frOpen(); return; } FRONT.cpus = Math.min(isGP() ? CREW.length : m.bat && !friends().length && seats < 2 ? Math.max(1, cpus) : cpus, clamp(GRID - 1 - mateCast().length - friends().length, 0, CREW.length), cpuRoom()); startRace();
}
function frOpen() { FRONT.in = 1; if (evMode().trial) { startTrial(); return; } roam(); if (evMode().draft) note(evMode().name + ': rules under construction', SPRAY.acid); }
function frNext() {                                         // the big button on the results: the next race of the cup, or the same race again
  if (!isGP() || FRONT.cpus === null) { startRace(); return; } if ($('resagain').dataset.to === 'cup') { drawResults('cup'); return; }
  if (FRONT.race > 2) frLeave('cups'); else { FRONT.race++; startRace(); }
}
/* ---- friends go by name here, so one who drops out and comes back keeps their points ---- */
/* ---- cup points. Every page adds up its own from the same finishing order ---- */
const riderKey = e => e.me ? myId() : e.peer && 'n' + e.name || (e.r.c.seat ? 'm' + e.r.c.seat : 'c' + e.r.c.name);
function frScore() { if (!RACE.on || !isGP() || !FRONT.in) return; const p = {}; RACE.order.forEach((e, i) => { let q = riderKey(e); while (p[q]) q += '+'; p[q] = { name: e.name, color: e.color, me: e.me || !!e.r?.mate && boss(), n: e.fin === null ? 0 : POINTS[i] || 0, at: i }; }); FRONT.pts[FRONT.race] = p; }
function cupTable() { const all = new Map(); FRONT.pts.forEach((p, r) => { for (const q in p) { const e = all.get(q) || { ...p[q], total: 0, got: [0, 0, 0, 0] }; e.got[r] = p[q].n; e.total += p[q].n; e.at = p[q].at; all.set(q, e); } }); return [...all.values()].sort((a, b) => b.total - a.total || a.at - b.at); }
/* ---- the room: what the host says, and following it ---- */
const frStage = () => mode !== 'title' ? 4 : { cups: 1, tracks: 1, riders: 2, options: 3 }[FRONT.at] || 0;
const frontNews = () => ({ f: boss() ? [1, frStage(), FRONT.mode, FRONT.cup, FRONT.track, FRONT.ev, evMode().bat ? FRONT.bat : FRONT.race] : [0, mode !== 'title' || FRONT.in ? 1 : 0, allReady() ? 1 : 0] });
function hearFront(g, f) {
  const ok = Array.isArray(f) && f.every(n => Number.isInteger(n) && n >= 0); if (!ok) { g.front = null; return; }
  g.front = f[0] === 1 && f.length === 7 && f[1] < 5 && MODES[f[2]] && CUPS[f[3]] && f[4] < 4 && f[6] < 4 && f[5] < 1e6 ? { host: true, stage: f[1], mode: f[2], cup: f[3], track: f[4], ev: f[5], race: f[6] } : f[0] === 0 && f.length === 3 ? { in: f[1] === 1, ready: f[2] === 1 } : null;
}
const atTable = () => friends1().filter(g => g.front && !g.front.host && g.front.in), friends1 = () => net.room ? [...net.ghosts.values()] : [];
function frFollow() {
  if (!net.room && !net.busy && FRONT.at === 'wait' && mode === 'title') frShow(net.why ? 'join' : 'main'); if (!net.room || boss()) return; const h = net.ghosts.get(hostId())?.front; if (!h?.host) { if (mode === 'title' && !['press', 'settings', 'wait'].includes(FRONT.at)) frShow('wait'); return; }
  FRONT.mode = h.mode; FRONT.cup = h.cup; FRONT.track = h.track; if (MODES[h.mode].bat) { FRONT.bat = Math.min(h.race, BATTLES.length - 1); FRONT.race = 0; } else FRONT.race = h.race; const other = h.ev !== FRONT.ev; if (other) { FRONT.ev = h.ev; FRONT.pts = []; }
  if (mode !== 'title') { FRONT.cpus = h.stage === 4 ? 0 : null; if (h.stage < 4) { frLeave('wait'); note('The host went back to the menus', '#fff8e8'); } else if (other && MODES[h.mode].kind === 'open') frOpen(); return; }
  if (['press', 'settings'].includes(FRONT.at)) return; const go = at => { if (FRONT.at !== at) frShow(at); }, open = MODES[h.mode].kind === 'open'; FRONT.late = 0;
  if (h.stage < 2) { FRONT.in = 0; FRONT.ready.fill(false); go('wait'); }
  else if (h.stage < 4) { if (!FRONT.in) { FRONT.in = 1; FRONT.ready.fill(false); go('riders'); } else go(h.stage === 3 && allReady() ? 'wait' : 'riders'); }
  else if (open) { if (FRONT.in || FRONT.at === 'riders' && allReady()) frOpen(); else { FRONT.late = 1; go('riders'); } }
  else { const r = net.ghosts.get(hostId()).race; if (FRONT.in && r && r.ph > 0) FRONT.in = 0; if (!FRONT.in) go('wait'); }
}
/* ---- who plays what ---- */
const lookOf = i => i ? mateSet[i - 1] : { v: vid, body: outfit.body, main: outfit.main, accent: outfit.accent, p1: paints[vid].main, p2: paints[vid].accent };
function setOf(i, key, val) { if (FRONT.ready[i]) return; if (i) setMate(i - 1, { [key]: val }); else if (key === 'v') setVehicle(val); else if (key === 'p1' || key === 'p2') setPaint({ [key === 'p1' ? 'main' : 'accent']: val }); else setLook({ [key]: val }); frDrawRiders(); }
const ROWS = [['v', 'Vehicle'], ['body', 'Build'], ['main', 'Suit'], ['accent', 'Suit trim'], ['p1', 'Paint'], ['p2', 'Paint trim']];
function turnRow(i, key, d) { const l = key === 'v' ? Object.keys(VEHICLES) : key === 'body' ? ['m', 'f'] : SUITS.map(q => q[1]), now = l.indexOf(lookOf(i)[key]); setOf(i, key, l[now < 0 ? 0 : (now + d + l.length) % l.length]); }
function frReady(i, on = !FRONT.ready[i]) { if (on === FRONT.ready[i]) return; FRONT.ready[i] = on; sfx(on ? 'pick' : 'nav'); if (FRONT.line?.[i]) FRONT.line[i].cheer = on ? performance.now() : 0; frDrawRiders(); if (net.room) netSend(performance.now(), true); }
function frDrawRiders() {
  if (FRONT.at !== 'riders') return; const key = JSON.stringify([seats, FRONT.ready, FRONT.row, net.code, net.name, touchOn, Array.from({ length: seats }, (_, i) => lookOf(i)), seatPads().slice(0, seats).map(p => !!p)]); if (key === FRONT.key) return; FRONT.key = key;
  if (document.activeElement?.type === 'color') return; const box = $('ridercards'); box.style.setProperty('--n', seats); box.className = 'n' + seats;
  box.innerHTML = Array.from({ length: seats }, (_, i) => { const q = lookOf(i), on = FRONT.ready[i], row = FRONT.row[i], cur = n => !touchOn && (on ? n === 6 : row === n) ? ' cur' : ''; return `<div class="rcard${on ? ' set' : ''}" data-i="${i}" style="--col:${SEAT_COL[i]}"><header><b>P${i + 1}</b><span></span></header>` + ROWS.map(([k1, name], n) => `<div class="rrow${cur(n)}" role="group" aria-label="${name}" data-row="${n}"><span>${name}</span>` + (n < 2 ? `<button data-k="${k1}" data-d="-1" aria-label="Previous ${name.toLowerCase()}">‹</button><output>${n ? (q.body === 'm' ? 'Masculine' : 'Feminine') : VEHICLES[q.v].name}</output><button data-k="${k1}" data-d="1" aria-label="Next ${name.toLowerCase()}">›</button>` : `<div class="dots">` + SUITS.map(([c, h]) => `<button data-k="${k1}" data-c="${h}" aria-label="${c}" title="${c}" aria-pressed="${q[k1] === h}" style="background:${h}"></button>`).join('') + `<input type="color" data-k="${k1}" value="${q[k1]}" aria-label="Any ${name.toLowerCase()} colour" title="Any colour"></div>`) + '</div>').join('') + `<button class="ok${cur(6)}" data-ok>${on ? 'Ready!' : 'Ready'}</button>${!touchOn && seats > 1 && !seatPads()[i] ? `<small>${i ? 'Needs a controller to race' : 'Racing on the keyboard'}</small>` : ''}</div>`; }).join('');
  box.querySelectorAll('header span').forEach((e, i) => { e.textContent = VEHICLES[lookOf(i).v].about; });
}
$('ridercards').onclick = e => { const c = e.target.closest('.rcard'), b = e.target.closest('button'); if (!c || !b) return; const i = +c.dataset.i; if ('ok' in b.dataset) { wakeAudio(); frReady(i); return; } FRONT.row[i] = +b.closest('.rrow').dataset.row; if (b.dataset.d) turnRow(i, b.dataset.k, +b.dataset.d); else setOf(i, b.dataset.k, b.dataset.c); sfx('nav'); };
$('ridercards').oninput = e => { if (e.target.type === 'color') setOf(+e.target.closest('.rcard').dataset.i, e.target.dataset.k, e.target.value); }; $('ridercards').onchange = e => { e.target.blur?.(); FRONT.key = ''; frDrawRiders(); };
function padNav(i, now) { const p = padFor(i), b = padDown(p), q = FRONT.nav[i], was = q.p === p?.index && q.b || b, sx = p?.axes[0] || 0, sy = p?.axes[1] || 0, side = Math.abs(sx) > Math.abs(sy), sw = isSwitch(p); q.b = b; q.p = p?.index; return { x: b[15] || side && sx > .55 ? 1 : b[14] || side && sx < -.55 ? -1 : 0, y: b[13] || !side && sy > .55 ? 1 : b[12] || !side && sy < -.55 ? -1 : 0, a: b[sw ? 1 : 0] && !was[sw ? 1 : 0], b: b[sw ? 0 : 1] && !was[sw ? 0 : 1] }; }
/* too few controllers: once its own player is ready, a controller picks for the next player who has none */
let lent = null;
function lendPad() { const l = seatPads().slice(0, seats), need = l.findIndex((p, i) => !p && !FRONT.ready[i]), from = need < 0 ? -1 : l.findIndex((p, i) => p && FRONT.ready[i]); lent = from < 0 ? null : { to: need, from, pad: l[from] }; }
const padFor = i => lent?.to === i ? lent.pad : lent?.from === i ? null : seatPads()[i] || null;
function stepRiders(inp, now) {                             // everyone at this screen chooses at once, each with their own controller
  lendPad();
  for (let i = 0; i < seats; i++) {
    const n = i || lent ? padNav(i, now) : { ...inp.nav }, q = FRONT.nav[i], dir = n.y ? (n.y > 0 ? 'd' : 'u') : n.x ? (n.x > 0 ? 'r' : 'l') : ''; if (!i && hit0.go && !document.activeElement?.matches?.('button, input')) n.a = true;
    if (!dir) q.held = ''; else if (dir !== q.held || now > q.next) { q.next = now + (dir !== q.held ? 340 : 130); q.held = dir; if (!FRONT.ready[i]) { if (n.y) FRONT.row[i] = (FRONT.row[i] + n.y + ROWS.length + 1) % (ROWS.length + 1); else if (FRONT.row[i] < ROWS.length) turnRow(i, ROWS[FRONT.row[i]][0], n.x); sfx('nav'); frDrawRiders(); } }
    if (n.a) frReady(i, true); else if (n.b) { if (i) frReady(i, false); else frBack(); } if (FRONT.at !== 'riders') return;
  }
}
/* ---- once a frame ---- */
function stepFront(now) {
  frFollow(); const b = boss(); if (FRONT.was !== b) { const had = FRONT.was; FRONT.was = b; if (b && had === false) { FRONT.late = 0; if (mode === 'title' && ['wait', 'riders'].includes(FRONT.at)) frShow('main'); if (mode === 'show' && SHOW.phase === 'results') resButtons($('resmore').dataset.to === 'times' ? 'stats' : 'times'); } frDraw(); }
  if (mode !== 'title') return; const s = $('s-' + FRONT.at);
  if (FRONT.at === 'main') { const e = s.querySelector('.nav[data-m]') || FRONT.hot; frAbout(e ? +e.dataset.m : FRONT.mode); }
  frPeople(); if (FRONT.at === 'riders') { const wait = atTable().filter(g => !g.front.ready); $('ridergo').hidden = !(b && allReady() && wait.length); if (b && allReady() && !wait.length && now - FRONT.since > 1100 && !FRONT.ready.slice(0, seats).some((_, i) => now - (FRONT.line?.[i]?.cheer || 0) < 750)) frShow('options'); }
}
let aboutN = -1;
function frAbout(i) { if (i === aboutN) return; aboutN = i; const m = MODES[i], e = $('about'); e.style.setProperty('--col', m.col); e.querySelector('h2').textContent = m.name; e.querySelector('p').textContent = m.say; e.querySelector('small').hidden = !m.draft; }
function frPeople() {                                       // the strip of friends, on every screen after the main menu
  const on = !!net.code, l = on ? frRoom().map(g => [g.name, g.color, g.peer === hostId(), g.front?.host ? '' : g.front?.in ? (g.front.ready ? 'ready' : 'choosing') : 'waiting', g.vehicle]) : [], key = JSON.stringify([on, net.code, net.name, l, boss(), FRONT.at, allReady(), net.ghosts.get(hostId())?.front, RACE.on]); if (key === FRONT.list) return; FRONT.list = key;
  document.querySelectorAll('[data-folk]').forEach(box => { box.hidden = !on; if (!on) return; const chip = (n, c, h, s) => el('span', { className: 'chip' + (s === 'ready' ? ' set' : '') }, el('i', { style: 'background:' + c }), n + (h ? ' (host)' : ''), ...(s ? [el('em', { textContent: s })] : [])); box.replaceChildren(el('b', { textContent: 'Room ' + net.code }), chip(net.name, outfit.main, boss(), FRONT.at === 'riders' ? (allReady() ? 'ready' : 'choosing') : ''), ...l.map(q => chip(q[0], q[1], q[2], FRONT.at === 'riders' ? q[3] : ''))); });
  if (FRONT.at === 'wait') { const h = net.ghosts.get(hostId())?.front, n = hostName(), m = h && MODES[h.mode]; $('waithead').textContent = !h ? 'Getting in' : h.stage === 4 ? 'Event in progress' : h.stage === 3 ? 'Almost there' : 'You are in'; $('waitsay').textContent = !h ? 'Reaching the room…' : h.stage === 4 ? `${n} and the others are in the middle of ${m.name}. You are in the next one. Watching while you wait comes later.` : h.stage === 3 ? `${n} is setting the event options. It starts as soon as they are done.` : h.stage === 1 ? `${n} picked ${m.name} and is choosing ${m.id === 'gp' ? 'a cup' : 'a track'}.` : `${n} is at the main menu. When they pick something, you go along.`; }
  const g = $('playersgo'); g.textContent = net.room && frRoom().length ? `Continue with ${frRoom().length + seats}` : 'Continue';
}
/* ---- drawing the screens ---- */
const card1 = (t, i, c) => `<button class="track" data-t="${i}" ${i === 0 ? 'data-first' : ''}><span class="pic${t.pic ? '' : ' soon'}" ${t.pic ? `style="background-image:url(${asset(t.pic)})"` : ''}>${t.pic ? '' : '<em>Under construction</em>'}</span><b>${t.name}</b><small>Race ${i + 1}</small></button>`;
function frDraw() {
  const m0 = evMode(), at = FRONT.at, m = m0.bat && at !== 'battles' ? { ...m0, name: BATTLES[FRONT.bat].name, col: BATTLES[FRONT.bat].col } : m0; if (at === 'battles') drawBattles(); document.querySelectorAll('[data-crumb]').forEach(e => { e.textContent = [m.name, ...(['tracks', 'riders', 'options'].includes(at) ? [evCup().name] : []), ...(['riders', 'options'].includes(at) && !isGP() ? [evTrack().name] : [])].join('  /  '); }); $('title').style.setProperty('--col', m.col);
  if (at === 'players') { drawSeats(); } if (at === 'cups') $('cupgrid').innerHTML = CUPS.map((c, i) => `<button class="cup" data-c="${i}" ${i === FRONT.cup ? 'data-first' : ''} style="--c:${c.col}"><i>${i + 1}</i><b>${c.name}</b><small>4 tracks${i ? ', under construction' : ''}</small></button>`).join('');
  if (at === 'tracks') $('trackgrid').innerHTML = evCup().tracks.map(card1).join('');
  if (at === 'riders') { FRONT.key = ''; frDrawRiders(); }
  if (at === 'options') { const race = m.kind === 'race'; $('optlaps').hidden = !race || isGP() || !!m.free || !!m.bat; $('optlimit').hidden = $('opthigh').hidden = !m.free; $('optbat').hidden = !m.bat; if (m.bat) drawBatOpts(); if (m.free) drawLimit(); $('optcpus').hidden = !race || isGP(); $('optlevel').hidden = !race || isGP() || !!m.free; $('optsky').hidden = !todFree(); $('optwx').hidden = !skyFree(); $('opttrial').hidden = !m.trial; $('nameline').hidden = !m.trial && !m.free; if (m.trial) { drawGhosts(); ghostSay(''); drawBoard($('optboard')); } $('boardname').value = net.name; drawNames(); $('optlevels').innerHTML = LEVELS.map(([n, on]) => `<button aria-pressed="${on}" ${on ? '' : 'disabled'}>${n}${on ? '' : ' <small>soon</small>'}</button>`).join(''); $('optnote').textContent = isGP() ? `${evCup().name}: four races of ${GP_LAPS} laps against a full grid of ${GRID}. Difficulty comes later, with the cc classes.` : m.draft ? `${m.name} has no rules yet. For now it opens the track for everyone to ride freely.` : m.id === 'roam' ? 'The track is open until you go back to the menu. Friends can drop in at any time.' : m.trial ? 'Ride as many laps as you like. Every lap starts with half a tank and a boost, and everyone else is only a ghost.' : m.free ? 'Every trick you land scores. Chain them in one jump for more, and never repeat yourself.' : ''; drawRaceMenu(); drawField(); drawPick(); drawRules(); }
  FRONT.list = ''; aboutN = -1;
}
const onTap = (id, sel, f) => { $(id).onclick = e => { const b = e.target.closest(sel); if (b) { wakeAudio(); sfx('pick'); f(b); } }; };
$('modes').innerHTML = MODES.map((m, i) => `<button data-m="${i}" ${i ? '' : 'data-first'} style="--col:${m.col}">${m.name}</button>`).join('');
onTap('modes', 'button', b => frPickMode(+b.dataset.m)); onTap('batgrid', 'button', b => { FRONT.bat = +b.dataset.b; frShow('players'); }); onTap('cupgrid', 'button', b => frPickCup(+b.dataset.c)); onTap('trackgrid', 'button', b => frPickTrack(+b.dataset.t)); $('modes').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'mouse') FRONT.hot = b; });
/* one highlight, whoever is pointing: the mouse moves it only when the mouse itself moves */
$('title').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return; document.body.classList.remove('padded'); const b = e.target.closest('#modes button, .cup, .track, .bat'); if (b && b !== navAt) { document.querySelectorAll('.nav').forEach(q => q.classList.remove('nav')); navAt = b; b.classList.add('nav'); } });
document.querySelectorAll('[data-ghosts]').forEach(b => { b.onclick = e => { const q = e.target.closest('button'); if (q) { sfx('pick'); pickGhost(q.dataset.id); } }; }); document.querySelectorAll('[data-ghostdrop]').forEach(b => { b.onclick = () => dropGhost(TRIAL.pick); }); document.querySelectorAll('[data-ghostshare]').forEach(b => { b.onclick = shareGhost; });
document.querySelectorAll('[data-ghostload]').forEach(b => { b.onclick = loadGhost; }); $('ghostfile').onchange = e => { const f = e.target.files[0]; if (f) readGhost(f); e.target.value = ''; }; drawGhosts();
function drawLimit() { $('optlimits').innerHTML = FREE.map(n => `<button data-n="${n}" aria-pressed="${n === freeMin}">${n} min</button>`).join(''); $('highhead').textContent = `All-time high scores, ${freeMin} min`; drawBoard($('optscores'), 10, trackId() + '-' + freeMin); }
function drawBatOpts() {
  const b = BATTLES[FRONT.bat], on = (l, now, f) => l.map(n => `<button data-n="${n}" aria-pressed="${n === now}">${f(n)}</button>`).join(''); $('batsay').textContent = b.id === 'tag' ? 'Each round lasts 30 to 60 seconds, and only the last ten are shown. Over 9 riders, three start as It. Over 4, two do. Otherwise one.' : b.id === 'infect' ? 'One rider picked at random starts infected. Kick an infected rider off and they go back to the start line.' : 'Drive through the boxes for bombs. The kick button throws, and it goes off when it lands. Push the stick up to throw further, or pull it back to leave one behind you. Getting hit costs you a star.';
  $('bathead').textContent = b.id === 'infect' ? 'Time' : b.id === 'bomb' ? 'Stars to win' : 'How it works'; const e = $('batopts'); e.hidden = b.id === 'tag'; $('batholds').hidden = $('batholdhead').hidden = b.id !== 'bomb'; $('batholds').innerHTML = on(BAT_HOLD, batHolds, n => n); e.className = 'roads four'; e.innerHTML = b.id === 'infect' ? on(BAT_MINS, batMin, n => n + ' min') : b.id === 'bomb' ? on(BAT_STARS, batStars, n => n) : ''; $('batturn').textContent = `Quick turn: ${touchOn ? 'the Turn button' : padObj ? btnNames('trickB') + ', on the ground' : KN.trickB + ', on the ground'}.`;
}
$('batopts').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (BATTLES[FRONT.bat].id === 'bomb') { batStars = +b.dataset.n; save('skidloop.batstars', batStars); } else { batMin = +b.dataset.n; save('skidloop.batmin', batMin); } drawBatOpts(); }; $('batholds').onclick = e => { const b = e.target.closest('button'); if (!b) return; batHolds = +b.dataset.n; save('skidloop.bathold', batHolds); drawBatOpts(); }; $('spec').onclick = () => specTurn('me', 1);
$('optlimits').onclick = e => { const b = e.target.closest('button'); if (b) { freeMin = +b.dataset.n; save('skidloop.free', freeMin); drawLimit(); } };
$('endgo').onclick = () => { if (net.room && !boss()) netLeave(); frLeave('main'); }; $('endstay').onclick = stayOn;
/* the pause menu only offers what this mode lets you change */
function pauseParts() { const open = evMode().id === 'roam' && !RACE.on, hints = $('hints'); $('proam').hidden = !open; $('opentune').hidden = !open; $('ptrial').hidden = !TRIAL.on; $('quit').textContent = TRIAL.on ? 'End session' : net.room && !boss() ? 'Leave room' : 'Quit to menu'; $('restart').textContent = TRIAL.on ? 'Start again' : RACE.online && RACE.on ? 'Back to the road' : 'Restart'; $('recover').hidden = RACE.online && RACE.on; hints.querySelector('span').hidden = !open; if (TRIAL.on) drawGhosts(); if (open && mode === 'pause') { seatKey = ''; drawSeats(); } }
/* a name each for everyone at this screen. It carries their best lap and their place on the boards */
function drawNames() { const n = coarse || !boss() ? 1 : seats; $('name1').textContent = n > 1 ? 'Player 1' : 'Your name on the board'; $('names').innerHTML = Array.from({ length: n - 1 }, (_, i) => `<label style="--col:${SEAT_COL[i + 1]}"><span>Player ${i + 2}</span><input data-i="${i}" maxlength="14" autocomplete="off" spellcheck="false" placeholder="P${i + 2}"></label>`).join(''); $('names').querySelectorAll('input').forEach(e => { e.value = mateNames[+e.dataset.i]; }); $('nameline').className = n > 1 ? 'many' : ''; }
$('names').onchange = e => { const i = +e.target.dataset.i; mateNames[i] = cleanName(e.target.value); if (/^p[2-4]$/i.test(mateNames[i])) mateNames[i] = ''; e.target.value = mateNames[i]; save('skidloop.matenames', mateNames); if (evMode().trial) drawBoard($('optboard')); else drawLimit(); }; $('names').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('boardname').onchange = e => { net.name = cleanName(e.target.value) || net.name; e.target.value = net.name; save('skidloop.name', net.name); if (evMode().trial) drawBoard($('optboard')); else if (evMode().free) drawLimit(); drawNet(true); }; $('boardname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('openstats').onclick = () => { setMode(resumeTo); toggleStats(true); }; $('statsclose').onclick = () => toggleStats(false);
$('start').onclick = frPress; $('playersgo').onclick = () => { sfx('pick'); frShow('cups'); }; $('ridergo').onclick = () => frShow('options'); $('optgo').onclick = frStart; $('tojoin').onclick = () => frShow('join'); $('toset').onclick = () => frShow('settings'); $('waitleave').onclick = () => { netLeave(); frShow('main'); }; $('quit').onclick = () => { capture = null; if (TRIAL.on) { endSession(); return; } if (net.room && !boss()) netLeave(); frLeave('main'); };
document.querySelectorAll('[data-back]').forEach(e => { e.onclick = frBack; });
/* ================================================================
   WHAT IS BEHIND THE MENUS
   ================================================================ */
/* The title screen's footage. A stand-in until the tracks are done: the crew throwing tricks over the test track, cut together live */
const CLIPS = [      // who, trick, from which ramp, how far and how high, camera, seconds, and whether the wing is out
  { c: 2, tr: 'AB:left', r: 0, len: 30, up: 6.5, cam: 'side', d: 2.7 }, { c: 0, tr: 'B:up', r: 1, len: 24, up: 5.5, cam: 'low', d: 2.5 }, { c: 1, tr: 'AB:down', r: 2, len: 28, up: 6, cam: 'orbit', d: 2.9 },
  { c: 5, tr: 'A:right', r: 0, len: 46, up: 12, cam: 'wing', d: 3.1, wing: 1 }, { c: 3, tr: 'F:down', r: 1, len: 26, up: 6.5, cam: 'side', d: 2.5 }, { c: 6, tr: 'AB:up', r: 2, len: 28, up: 6.5, cam: 'low', d: 2.6 }, { c: 4, tr: 'B:right', r: 0, len: 26, up: 5, cam: 'orbit', d: 2.7 },
];
const REEL = { i: 0, t: 0, cast: new Map() }, frGhost = (v, look, paint, col) => { const g = new Ghost('front', true); g.color = col; g.paint = paint; g.build(v, cleanLook(look)); if (!coarse) g.m.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; };
const jumps = () => { const l = FEATURES.filter(f => f.type === 'ramp' && !f.glide); return l.length ? l : [{ s: 30, len: 6, l: 0 }]; };
function drawReel(now, dt) {
  const R = REEL; R.t += dt; let c = CLIPS[R.i]; if (R.t > c.d) { const g = R.cast.get(c.c); if (g) g.root.visible = false; R.i = (R.i + 1) % CLIPS.length; R.t = 0; c = CLIPS[R.i]; }
  let g = R.cast.get(c.c); if (!g) { const w = CREW[c.c]; R.cast.set(c.c, g = frGhost(w.v, { body: w.body, main: w.suit[0], accent: w.suit[1] }, { main: w.paint[0], accent: w.paint[1] }, w.suit[0])); }
  const l = jumps(), f = l[c.r % l.length], u = R.t / c.d, s0 = f.s + f.len, run = c.cam === 'low' ? 1 : Math.min(f.len, 6), s = s0 - run + (c.len + run) * u, e = clamp((s - s0) / c.len, 0, 1), air1 = s > s0, p = place((s + N) % N, f.l), t = at((s + N) % N), hAt = q => { const z = place((q + N) % N, f.l); return ground(z.x, z.z).h; };
  const onR = q => hAt(Math.min(q, s0 - .12)), lip = onR(s0), rise = (onR(s0) - onR(s0 - 1.6)) / 1.48, end = hAt(s0 + c.len), up = (rise * c.len + lip - end) / 4, more = Math.max(0, c.up - up), arc = q => lip + (end - lip) * q + up * 4 * q * (1 - q) + more * 16 * (q * (1 - q)) ** 2, y = air1 ? arc(e) : onR(s), yaw = Math.atan2(t.tx, t.tz), ramp = (onR(s + .7) - hAt(s - .7)) / (Math.min(s + .7, s0 - .12) - s + .7), fly = (end - lip + up * 4 * (1 - 2 * e) + more * 32 * e * (1 - e) * (1 - 2 * e)) / c.len, slope = air1 ? lerp(rise, fly * .6, smooth(e / .25)) : Math.min(ramp, rise), air = (e - .13) / .72;      // up the ramp on its wheels, then off the lip at the angle it had
  const v = { ...REST_POSE, x: p.x, y, z: p.z, yaw, pitch: -Math.atan(slope), speed: 55, turn: air1 ? Math.sin(u * 5) * .3 * smooth(e / .2) : 0, open: c.wing ? smooth((e - .06) * 5) * (1 - smooth((e - .93) * 15)) : 0, p: clamp(air, 0, 1) }; g.show(v, { k: air1 ? 0 : 1, d: 0, tr: air > 0 && air < 1 ? (c.wing ? 'g' : '') + c.tr : '', al: 1 }, now, dt);
  const mid = s0 + c.len * .5, at3 = (ds, dl, h) => { const q = place((mid + ds + N) % N, f.l + dl); return V(q.x, q.y + h, q.z); }, side = R.i % 2 ? 1 : -1; cam.up.set(0, 1, 0);
  if (c.cam === 'side') cam.position.copy(at3(3, 8.5 * side, 1.6)); else if (c.cam === 'low') cam.position.copy(at3(c.len * .5 + 5 - u * 2, 2.6 * side, .7)); else if (c.cam === 'wing') { const a = yaw + Math.PI + .7 * side - u * .5; cam.position.set(v.x + Math.sin(a) * 8.5, y + 2.2, v.z + Math.cos(a) * 8.5); } else { const a = yaw + side * (.6 + u * 1.7); cam.position.set(v.x + Math.sin(a) * 5.2, y + .8 - u * 1.1, v.z + Math.cos(a) * 5.2); }
  if (c.cam !== 'orbit') cam.position.y = Math.max(cam.position.y, roadY(((s % N) + N) % N) + .5); cam.lookAt(v.x, y + (c.wing ? 1.7 : .8), v.z); if (cam.aspect > 1) shiftView(-.1, -.04); cam.fov = (c.cam === 'side' ? 44 : c.cam === 'low' ? 40 : 50) * (cam.aspect < 1 ? 1.35 : 1); return v;
}
/* the riders being chosen, side by side, each above their own card */
function drawLine(now, dt) {
  const n = seats, L = FRONT.line ||= [], p0 = V(GARAGE.x, 0, 0), fx1 = 0, fz = 1, narrow = cam.aspect < 1, fov = 26, tan1 = Math.tan(fov * DEG / 2), D = Math.max(narrow ? 11 : 12.2, n * 1.5 / (tan1 * cam.aspect)), halfW = tan1 * D * cam.aspect, face = Math.atan2(fx1, fz);
  for (let i = 0; i < 4; i++) { const q = i < n ? lookOf(i) : null, key = q && JSON.stringify(q); let o = L[i]; if (o && o.key !== key) { o.g.drop(); o = L[i] = null; } if (q && !o) o = L[i] = { key, cheer: FRONT.ready[i] ? 1 : 0, g: frGhost(q.v, q, { main: q.p1, accent: q.p2 }, q.main) }; if (!o) continue;
    const X = ((i + .5) / n * 2 - 1) * halfW, x = p0.x - fz * X * -1, z = p0.z + fx1 * X * -1, h = (now - o.cheer) / 1500, on = o.cheer && h < 1; o.g.show({ ...REST_POSE, x, y: p0.y, z, yaw: face - .55 + Math.sin(now * .0005 + i) * .35, p: on ? clamp(h, 0, 1) : 0 }, { k: 1, d: 0, tr: on ? 'C:' + (i % 2 ? 4 : 1) : '', al: 1 }, now, dt); }
  cam.up.set(0, 1, 0); cam.position.set(p0.x + fx1 * D, p0.y + 1.7, p0.z + fz * D); cam.lookAt(p0.x, p0.y + .95, p0.z); cam.fov = fov; shiftView(innerHeight <= 480 ? .24 : 0, innerHeight <= 480 ? 0 : narrow ? .2 : .235); return { x: p0.x, y: p0.y, z: p0.z };
}
let frShift = false; const shiftView = (x, y) => { frShift = true; cam.setViewOffset(innerWidth, innerHeight, x * innerWidth, y * innerHeight, innerWidth, innerHeight); };      // slides the picture, so the subject sits clear of the menu
function dropFront() { for (const g of REEL.cast.values()) g.drop(); REEL.cast.clear(); for (const o of FRONT.line || []) o?.g.drop(); FRONT.line = []; }
/* called from draw(). Aims the camera and says where the light should follow */
function drawFront(v, now, dt) {
  const reel = FRONT.at === 'press', line = FRONT.at === 'riders'; if (!reel) for (const g of REEL.cast.values()) if (g.root.visible) { g.root.visible = false; seatRider(g.m); } if (!line && FRONT.line?.length) { for (const o of FRONT.line) o?.g.drop(); FRONT.line = []; }
  rig.visible = !reel && !line; if (reel || line) { blob.visible = false; return reel ? drawReel(now, dt) : drawLine(now, dt); }
  const a = now * .00016; cam.position.set(v.x + Math.sin(a) * 5, v.y + 1.7, v.z + Math.cos(a) * 5); cam.up.set(0, 1, 0); cam.lookAt(v.x, v.y + .8, v.z); cam.fov = 45; frShift = innerWidth > 800; shiftView(frShift ? -.2 : 0, frShift ? .03 : 0); return v;
}
const frUnshift = () => { if (frShift) { cam.clearViewOffset(); frShift = false; } };
