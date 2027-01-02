'use strict';
/* ================================================================
   MUSIC  the menus have the theme. Out on the track the jukebox takes
   over: it shuffles through every song in the rotation and plays each
   once, through to its own ending, or keeps to a single one if you say so. Each player's page has
   its own, online too.
   Songs are MP3s in the songs folder, fetched when needed. A song plays
   its intro, then can loop between two matching bars. Pausing muffles it.
   If a song does not arrive it is asked for again until it does.
   To add one: put the MP3 in songs/ and add a line here. file = its name,
   loop = the stretch that repeats, in seconds. Its ending goes in songs/ends/
   under the same name: it takes over on the bar where the loop would repeat.
   Without one the song simply fades into the next.
   ================================================================ */
const TRACKS = [
  { id: 'theme', name: 'Air Time', kind: 'Heavy rock', dot: SPRAY.orange, file: 'air-time', best: 0.213, loop: [10.407479, 132.441375] },
  { id: 'fence', name: 'Over the Fence', kind: 'Speed rock', dot: SPRAY.cyan, file: 'over-the-fence', best: 0.714, loop: [6.050667, 144.050667] },
  { id: 'curb', name: 'Curb Service', kind: 'Hip-hop metal', dot: SPRAY.violet, file: 'curb-service', best: 0.388, loop: [10.038000, 140.038000] },
  { id: 'gravel', name: 'Gravel Mouth', kind: 'Grunge metal', dot: '#8ac926', file: 'gravel-mouth', best: 0.528, loop: [18.509500, 166.201812] },
  { id: 'corner', name: 'Corner Store Kings', kind: 'Hip-hop', dot: '#ffc21a', file: 'corner-store-kings', best: 0.836, loop: [5.321646, 153.013958] },
  { id: 'sneakers', name: 'Sunburnt Sneakers', kind: 'Funk rock', dot: '#ff2e88', file: 'sunburnt-sneakers', best: 0.676, loop: [8.243125, 135.422604] },
  { id: 'voltage', name: 'Barefoot Voltage', kind: 'Blues rock', dot: '#3f8cff', file: 'barefoot-voltage', best: 0.764, loop: [9.279646, 175.433500] },
  { id: 'static', name: 'Static Bloom', kind: 'Hip-hop nu metal', dot: '#c9ced6', file: 'static-bloom', best: 0.840, loop: [9.642062, 163.242063] },
  { id: 'halo', name: 'Milk Crate Halo', kind: 'Moody grunge', dot: '#7fe3d4', file: 'milk-crate-halo', best: 0.751, loop: [8.173583, 154.614271] },
  { id: 'hive', name: 'Kick the Hive', kind: 'Heavy nu metal', dot: '#c1121f', file: 'kick-the-hive', best: 0.766, loop: [6.905438, 157.762583] },
  { id: 'basement', name: 'Basement Weather', kind: 'Dark hip-hop metal', dot: '#5a6b8c', file: 'basement-weather', best: 0.851, loop: [10.293563, 173.697833] },
  { id: 'glass', name: 'Glass Cathedral', kind: 'Alternative metal', dot: '#b8a1ff', file: 'glass-cathedral', best: 0.749, loop: [11.650896, 162.618625] },
  { id: 'stairs', name: 'Ninety-Nine Stairs', kind: 'Progressive metal', dot: '#2ec4b6', file: 'ninety-nine-stairs', best: 0.880, loop: [12.538000, 231.288000] },
  { id: 'couch', name: 'Couch Cushion Money', kind: 'Punk rock', dot: '#b6ff3b', file: 'couch-cushion-money', best: 0.817, loop: [5.630187, 150.746479] },
  { id: 'curfew', name: 'Past Curfew', kind: 'Heavy hip-hop', dot: '#6a3df0', file: 'past-curfew', best: 0.672, loop: [10.587438, 189.928104] },
  { id: 'leather', name: 'Patent Leather', kind: 'Dance rock to rave', dot: '#e8e8f0', file: 'patent-leather', best: 0.859, loop: [7.657042, 190.514187] },
  { id: 'haze', name: 'Heat Haze', kind: 'Alternative metal', dot: '#e8785a', file: 'heat-haze', best: 0.792, loop: [10.472771, 187.864083] },
  { id: 'strobe', name: 'Strobe Damage', kind: 'Rave metal', dot: '#39ff88', file: 'strobe-damage', best: 0.841, loop: [12.838000, 179.238000] },
  { id: 'drill', name: 'Fire Drill', kind: 'Frantic stop-start metal', dot: '#ff5a2a', file: 'fire-drill', best: 0.873, loop: [9.833917, 195.956354] },
  { id: 'chrome', name: 'Chrome Coastline', kind: 'West Coast funk, heavy', dot: '#ffb84a', file: 'chrome-coastline', best: 0.817, loop: [10.472771, 187.864083] },
];
const songOf = id => TRACKS.find(t => t.id === id) || null;
const JUKE = { out: new Set([].concat(load('skidloop.songs.out', [])).filter(songOf)), only: songOf(load('skidloop.songs.only', ''))?.id || '', bag: [], next: null }; if (JUKE.out.size >= TRACKS.length) JUKE.out.clear();
const MUSIC = { song: TRACKS[0], menu: true, vol: load('skidloop.vol.music', load('skidloop.music', 60) ? 80 : 0), last: 80, peek: 0, src: null, gain: null, f: null, state: '', turn: 0, from: 0, end: 0, tries: 0, outro: null, out: 0 };
/* a taste of one song, from its best part, in the settings or the pause menu. Afterwards the music goes back to where it was */
const SAMPLE = { id: '', back: null, at: 0, skip: 0, timer: 0 }, SAMPLE_LEN = 20;
const songBytes = new Map(), songBufs = new Map(), SONG_FADE = 6;
function bytesOf(t) { let p = songBytes.get(t.id); if (!p) { p = fetchSound(`songs/${t.file}.mp3`); songBytes.set(t.id, p); p.catch(() => songBytes.delete(t.id)); for (const id of songBytes.keys()) if (songBytes.size > 3 && id !== t.id && id !== TRACKS[0].id) songBytes.delete(id); } return p; }
async function bufferOf(t) { if (songBufs.has(t.id)) return songBufs.get(t.id); const b = await ac.decodeAudioData((await bytesOf(t)).slice(0)); for (const id of songBufs.keys()) if (id !== TRACKS[0].id || coarse) songBufs.delete(id); songBufs.set(t.id, b); return b; }      // the theme stays ready, so the menu is never quiet
/* the last bars of a song: fetched once it is playing, and only kept until it has been used */
const songEnd = { id: '', buf: null, lead: 0, failed: false };
async function endingOf(t) { if (songEnd.id === t.id && (songEnd.buf || !songEnd.failed)) return; Object.assign(songEnd, { id: t.id, buf: null, failed: false }); try { const b = await ac.decodeAudioData(await fetchSound(`songs/ends/${t.file}.mp3`)); if (songEnd.id !== t.id) return; const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .02) i++; songEnd.lead = i / b.sampleRate; songEnd.buf = b; } catch { if (songEnd.id === t.id) songEnd.failed = true; } }
function playEnding() {                                     // lined up so its first hit lands exactly on the bar
  const s = MUSIC.src, at0 = MUSIC.end, q = ac.createBufferSource(), g = ac.createGain(); q.buffer = songEnd.buf; q.connect(g); g.connect(MUSIC.f); q.start(Math.max(ac.currentTime, at0 - songEnd.lead)); s.g.gain.setValueAtTime(1, at0 - .006); s.g.gain.linearRampToValueAtTime(0, at0 + .03); s.q.stop(at0 + .08); s.q.onended = () => { s.q.disconnect(); s.g.disconnect(); };
  MUSIC.src = { q, g }; MUSIC.outro = at0 + songEnd.buf.duration - songEnd.lead + .45; if (!JUKE.only) { JUKE.next ||= drawSong(); bufferOf(JUKE.next).catch(() => {}); }
}
const forever = () => MUSIC.menu || !!SAMPLE.id || JUKE.only === MUSIC.song.id;
/* makes sure the song that should be playing is playing. Called whenever anything changes, and twice a second */
async function startMusic() {
  if (!ac || MUSIC.state || !MUSIC.vol) return; const t = MUSIC.song, turn = ++MUSIC.turn; MUSIC.state = 'loading'; let buf = null; try { buf = await bufferOf(t); } catch {}
  if (turn !== MUSIC.turn) return; if (!buf) { MUSIC.state = 'again'; MUSIC.tries++; setTimeout(() => { if (turn === MUSIC.turn && MUSIC.state === 'again') { MUSIC.state = ''; startMusic(); } }, Math.min(8000, 700 * MUSIC.tries)); drawMusic(); return; }
  if (!MUSIC.gain) { MUSIC.gain = ac.createGain(); MUSIC.f = ac.createBiquadFilter(); MUSIC.f.type = 'lowpass'; MUSIC.f.frequency.value = 20000; MUSIC.gain.gain.value = 0; MUSIC.f.connect(MUSIC.gain); MUSIC.gain.connect(master); }
  const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = buf; q.loop = true; [q.loopStart, q.loopEnd] = t.loop; q.connect(g); g.connect(MUSIC.f); const t0 = ac.currentTime + .03; const skip = SAMPLE.skip; SAMPLE.skip = 0; q.start(t0, skip); if (skip) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + .35); } MUSIC.src = { q, g }; MUSIC.outro = null; MUSIC.from = t0 - skip; MUSIC.end = MUSIC.from + t.loop[1]; MUSIC.state = 'on'; MUSIC.tries = 0; if (SAMPLE.id) { clearTimeout(SAMPLE.timer); SAMPLE.timer = setTimeout(endSample, SAMPLE_LEN * 1000); } mixMusic(); drawMusic();
  if (!MUSIC.menu && !SAMPLE.id) { showRecord(t); if (!forever()) { JUKE.next ||= drawSong(); bytesOf(JUKE.next).catch(() => {}); endingOf(t); } }
}
function endSong(fade = .25) { const s = MUSIC.src; MUSIC.src = MUSIC.outro = null; MUSIC.state = ''; MUSIC.turn++; if (!s) return; const n = ac.currentTime; s.g.gain.cancelScheduledValues(n); s.g.gain.setValueAtTime(1, n); s.g.gain.linearRampToValueAtTime(0, n + fade); s.q.stop(n + fade + .05); s.q.onended = () => { s.q.disconnect(); s.g.disconnect(); }; }
const songAt = () => { const [a, b] = MUSIC.song.loop; let t = MUSIC.state === 'on' && !MUSIC.outro ? ac.currentTime - MUSIC.from : 0; while (t > b) t -= b - a; return Math.max(0, t); };
function sampleSong(id) { if (SAMPLE.id === id) { endSample(); return; } const t = songOf(id); if (!t) return; wakeAudio(); if (!ac) return; if (!MUSIC.vol) setMusic(MUSIC.last || 80); if (!SAMPLE.id) { SAMPLE.back = MUSIC.song; SAMPLE.at = songAt(); } SAMPLE.id = id; MUSIC.song = t; MUSIC.tries = 0; endSong(.2); SAMPLE.skip = t.loop[0] + (t.loop[1] - t.loop[0]) * t.best; startMusic(); mixMusic(); drawMusic(); }
function endSample(quick) { if (!SAMPLE.id) return; clearTimeout(SAMPLE.timer); SAMPLE.id = ''; SAMPLE.skip = 0; const t = SAMPLE.back; if (quick !== true && t) { MUSIC.song = t; endSong(.5); SAMPLE.skip = SAMPLE.at; startMusic(); } mixMusic(); drawMusic(); }
function playSong(t, fade) { if (SAMPLE.id) endSample(true); if (t === MUSIC.song && MUSIC.state === 'on') { drawMusic(); return; } MUSIC.song = t; MUSIC.tries = 0; endSong(fade); startMusic(); drawMusic(); }
/* ---- the jukebox: every song once, in a new order each time round ---- */
function drawSong() { const l = TRACKS.filter(t => !JUKE.out.has(t.id)); JUKE.bag = JUKE.bag.filter(t => !JUKE.out.has(t.id)); if (!JUKE.bag.length) { JUKE.bag = l.map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(q => q[1]); if (JUKE.bag.length > 1 && JUKE.bag[0] === MUSIC.song) JUKE.bag.push(JUKE.bag.shift()); } return JUKE.bag.shift(); }
function takeNext() { const t = JUKE.next && !JUKE.out.has(JUKE.next.id) ? JUKE.next : drawSong(); JUKE.next = null; return t; }
function nextSong(fade) { if (MUSIC.menu) return; if (JUKE.only) { JUKE.only = ''; save('skidloop.songs.only', ''); } const t = takeNext(); if (t === MUSIC.song) { endSong(.2); startMusic(); } else playSong(t, typeof fade === 'number' ? fade : .4); }
function frSong() { const menu = mode === 'title'; if (menu === MUSIC.menu) return; MUSIC.menu = menu; playSong(menu ? TRACKS[0] : songOf(JUKE.only) || takeNext(), .5); if (!menu && MUSIC.state === 'on') { showRecord(MUSIC.song); const [a, b] = MUSIC.song.loop; MUSIC.end = MUSIC.from + b; while (MUSIC.end < ac.currentTime + 2) MUSIC.end += b - a; } }
setInterval(() => {                                        // the needle: brings the next song in when this one has had its turn, and wakes a player that has stopped
  if (!ac || ac.state !== 'running' || !MUSIC.vol) return; if (!MUSIC.state) { startMusic(); return; } if (MUSIC.state !== 'on') return; const n = ac.currentTime, L = MUSIC.song.loop[1] - MUSIC.song.loop[0];
  if (MUSIC.outro) { if (n >= MUSIC.outro) { if (JUKE.only === MUSIC.song.id) { endSong(.05); startMusic(); } else nextSong(.05); } return; }
  if (forever()) { while (MUSIC.end < n + 1) MUSIC.end += L; return; } endingOf(MUSIC.song); if (n < MUSIC.end - .9) return;
  if (songEnd.id === MUSIC.song.id && songEnd.buf && n < MUSIC.end - .02) playEnding(); else if (n >= MUSIC.end - .02) { if (songEnd.failed) nextSong(SONG_FADE); else MUSIC.end += L; }      // not here yet: once more round
}, 250);
function songToggle(id) { if (JUKE.out.has(id)) JUKE.out.delete(id); else if (JUKE.out.size < TRACKS.length - 1) JUKE.out.add(id); else return; save('skidloop.songs.out', [...JUKE.out]); drawMusic(); }
function songOnly(id) { JUKE.only = JUKE.only === id ? '' : id; save('skidloop.songs.only', JUKE.only); if (JUKE.only && !MUSIC.menu) { if (!MUSIC.vol) setMusic(MUSIC.last || 80); playSong(songOf(id), .4); } drawMusic(); }
const setSong = id => { if (songOf(id) && JUKE.only !== id) songOnly(id); };
/* ---- what is on: a record in the corner for a few seconds ---- */
let recordT = 0;
function showRecord(t) { const e = $('record'); if (!e || mode === 'title') return; e.style.setProperty('--c', t.dot); e.querySelector('b').textContent = t.name; e.querySelector('small').textContent = t.kind; e.hidden = false; e.classList.remove('bye'); clearTimeout(recordT); recordT = setTimeout(() => { e.classList.add('bye'); recordT = setTimeout(() => { e.hidden = true; }, 500); }, 6500); }
function mixMusic() { if (MUSIC.state !== 'on') return; const n = ac.currentTime, low = mode === 'pause' && !MUSIC.peek && !SAMPLE.id; MUSIC.gain.gain.setTargetAtTime(curve(MUSIC.vol) * MUSIC_TOP * (low ? .75 : mode === 'count' ? .62 : 1), n, mode === 'race' ? .5 : .12); MUSIC.f.frequency.setTargetAtTime(low ? 520 : 20000, n, low ? .08 : .15); }
function setMusic(v) { if (v) MUSIC.last = v; MUSIC.vol = v; save('skidloop.vol.music', v); if (MUSIC.state === 'again') MUSIC.state = ''; startMusic(); mixMusic(); drawMusic(); }
const toggleMusic = () => setMusic(MUSIC.vol ? 0 : MUSIC.last || 80);
function drawMusic() {
  const t = 'Music: ' + (MUSIC.vol ? 'on' : 'off'); document.querySelectorAll('[data-music]').forEach(e => { e.textContent = t; }); document.querySelectorAll('[data-vol]').forEach(e => { const v = e.dataset.vol === 'music' ? MUSIC.vol : VOL.fx; e.value = v; e.parentElement.querySelector('output').textContent = v || 'Off'; });
  const one = songOf(JUKE.only), n = TRACKS.length - JUKE.out.size; document.querySelectorAll('[data-songnote]').forEach(e => { e.textContent = SAMPLE.id ? `Listening to ${songOf(SAMPLE.id).name}.` : one ? `Only ${one.name}, over and over.` : `Shuffling ${n} of ${TRACKS.length} songs.` + (MUSIC.menu || MUSIC.state !== 'on' ? '' : ` Now playing: ${MUSIC.song.name}.`); });
  document.querySelectorAll('[data-songs]').forEach(e => { if (!e.children.length) e.innerHTML = TRACKS.map(q => `<div class="song" data-id="${q.id}"><button data-in><i style="background:${q.dot}"></i><span>${q.name}<br><small>${q.kind}</small></span></button><button data-try><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg></button><button data-only aria-label="Play only ${q.name}" title="Play only this one"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a7 7 0 0 1 7-6h7M15 2l3.500 3L15 8M20 13a7 7 0 0 1-7 6H6M9 22l-3.500-3L9 16"/></svg></button></div>`).join('');
    for (const r of e.children) { const id = r.dataset.id, [a, c, b] = r.children, on = SAMPLE.id === id; if (c.getAttribute('aria-pressed') !== String(on)) { c.setAttribute('aria-pressed', on); c.setAttribute('aria-label', (on ? 'Stop ' : 'Listen to ') + songOf(id).name); c.title = on ? 'Stop' : 'Listen'; c.querySelector('path').setAttribute('d', on ? 'M5 5h14v14H5z' : 'M7 4v16l13-8z'); } a.setAttribute('aria-pressed', !JUKE.out.has(id)); b.setAttribute('aria-pressed', JUKE.only === id); r.classList.toggle('now', !MUSIC.menu && MUSIC.song.id === id); } });
}
document.querySelectorAll('[data-songs]').forEach(e => { e.onclick = q => { const b = q.target.closest('button'), id = b?.closest('.song')?.dataset.id; if (id) 'try' in b.dataset ? sampleSong(id) : 'only' in b.dataset ? songOnly(id) : songToggle(id); }; }); document.querySelectorAll('[data-skip]').forEach(e => { e.onclick = () => nextSong(); });
document.querySelectorAll('[data-allsongs]').forEach(e => { e.onclick = () => { JUKE.out.clear(); JUKE.only = ''; save('skidloop.songs.out', []); save('skidloop.songs.only', ''); drawMusic(); }; });
document.querySelectorAll('[data-music]').forEach(e => { e.onclick = toggleMusic; }); document.querySelectorAll('[data-vol]').forEach(e => { e.oninput = () => {
  if (e.dataset.vol === 'music') { clearTimeout(MUSIC.peek); MUSIC.peek = setTimeout(() => { MUSIC.peek = 0; mixMusic(); }, 2500); setMusic(+e.value); return; }      // the pause menu muffles the music: clear it while you listen
  VOL.fx = +e.value; save('skidloop.vol.fx', VOL.fx); if (fx) fx.gain.setTargetAtTime(fxLevel(), ac.currentTime, .03); drawMusic(); const n = performance.now(); if (n - (VOL.t || 0) > 260 && ac?.state === 'running') { VOL.t = n; shot('susp', .6); shot('landroad', .6); }      // something to judge it by
}; }); drawMusic();
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume().catch(() => {}); });
function toggleMute() { muted = !muted; save('skidloop.mute', muted); if (master) master.gain.value = muted ? 0 : 1; $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); }
for (const e of ['pointerdown', 'pointerup', 'touchend']) addEventListener(e, wakeAudio);
