'use strict';
/* MUSIC  each song is an MP3 in the songs folder, fetched only when it is chosen. It plays its intro once,
   then loops between two matching bars. Pausing muffles it.
   To add a song: put the MP3 in songs/ and add a line here. file = its name, loop = the stretch that repeats, in seconds. */
const TRACKS = [
  { id: 'theme', name: 'Air Time', kind: 'Heavy rock', dot: SPRAY.orange, file: 'air-time', loop: [10.407479, 132.441375] },
  { id: 'fence', name: 'Over the Fence', kind: 'Speed rock', dot: SPRAY.cyan, file: 'over-the-fence', loop: [6.050667, 144.050667] },
  { id: 'curb', name: 'Curb Service', kind: 'Hip-hop metal', dot: SPRAY.violet, file: 'curb-service', loop: [10.038000, 140.038000] },
  { id: 'gravel', name: 'Gravel Mouth', kind: 'Grunge metal', dot: '#8ac926', file: 'gravel-mouth', loop: [18.509500, 166.201812] },
  { id: 'corner', name: 'Corner Store Kings', kind: 'Hip-hop', dot: '#ffc21a', file: 'corner-store-kings', loop: [5.321646, 153.013958] },
  { id: 'sneakers', name: 'Sunburnt Sneakers', kind: 'Funk rock', dot: '#ff2e88', file: 'sunburnt-sneakers', loop: [8.243125, 135.422604] },
  { id: 'voltage', name: 'Barefoot Voltage', kind: 'Blues rock', dot: '#3f8cff', file: 'barefoot-voltage', loop: [9.279646, 175.433500] },
  { id: 'static', name: 'Static Bloom', kind: 'Hip-hop nu metal', dot: '#c9ced6', file: 'static-bloom', loop: [9.642062, 163.242063] },
  { id: 'halo', name: 'Milk Crate Halo', kind: 'Moody grunge', dot: '#7fe3d4', file: 'milk-crate-halo', loop: [8.173583, 154.614271] },
  { id: 'hive', name: 'Kick the Hive', kind: 'Heavy nu metal', dot: '#c1121f', file: 'kick-the-hive', loop: [6.905438, 157.762583] },
  { id: 'basement', name: 'Basement Weather', kind: 'Dark hip-hop metal', dot: '#5a6b8c', file: 'basement-weather', loop: [10.293563, 173.697833] },
  { id: 'glass', name: 'Glass Cathedral', kind: 'Alternative metal', dot: '#b8a1ff', file: 'glass-cathedral', loop: [11.650896, 162.618625] },
  { id: 'stairs', name: 'Ninety-Nine Stairs', kind: 'Progressive metal', dot: '#2ec4b6', file: 'ninety-nine-stairs', loop: [12.538000, 231.288000] },
  { id: 'couch', name: 'Couch Cushion Money', kind: 'Punk rock', dot: '#b6ff3b', file: 'couch-cushion-money', loop: [5.630187, 150.746479] },
];
const MUSIC = { song: TRACKS[0], pick: TRACKS.find(t => t.id === load('skidloop.song', 'theme')) || TRACKS[0], vol: load('skidloop.vol.music', load('skidloop.music', 60) ? 80 : 0), last: 80, peek: 0, src: null, gain: null, f: null, state: '' };
async function startMusic() {
  if (!ac || MUSIC.state || !MUSIC.vol) return; MUSIC.state = 'loading'; const song = MUSIC.song;
  try {
    
    const buf = await ac.decodeAudioData(await fetchSound(`songs/${song.file}.mp3`)); if (MUSIC.song !== song) { MUSIC.state = ''; startMusic(); return; }      // changed while it was loading
    if (!MUSIC.gain) { MUSIC.gain = ac.createGain(); MUSIC.f = ac.createBiquadFilter(); MUSIC.f.type = 'lowpass'; MUSIC.f.frequency.value = 20000; MUSIC.gain.gain.value = 0; MUSIC.f.connect(MUSIC.gain); MUSIC.gain.connect(master); }
    const q = MUSIC.src = ac.createBufferSource(); q.buffer = buf; q.loop = true; q.loopStart = song.loop[0]; q.loopEnd = song.loop[1]; q.connect(MUSIC.f); q.start(); MUSIC.state = 'on'; mixMusic();
  } catch { MUSIC.state = 'failed'; }
  drawMusic();
}
function setSong(id) {                                     // what plays on the track
  const t = TRACKS.find(q => q.id === id); if (!t || t === MUSIC.pick && t === MUSIC.song) return; MUSIC.pick = t; save('skidloop.song', id); if (!MUSIC.vol) setMusic(MUSIC.last || 80); playSong(t); if (mode === 'race' || mode === 'count') note(t.name, '#19d3e6');
}
function playSong(t) {                                      // the old song stops, the new one starts from the top
  if (t === MUSIC.song) { drawMusic(); return; } MUSIC.song = t;
  if (MUSIC.state !== 'loading') { try { MUSIC.src?.stop(); } catch {} MUSIC.src?.disconnect(); MUSIC.src = null; MUSIC.state = ''; startMusic(); } drawMusic();
}
const nextSong = () => setSong(TRACKS[(TRACKS.indexOf(MUSIC.pick) + 1) % TRACKS.length].id);
function mixMusic() { if (MUSIC.state !== 'on') return; const n = ac.currentTime, low = mode === 'pause' && !MUSIC.peek; MUSIC.gain.gain.setTargetAtTime(curve(MUSIC.vol) * MUSIC_TOP * (low ? .75 : 1), n, .12); MUSIC.f.frequency.setTargetAtTime(low ? 520 : 20000, n, low ? .08 : .15); }
function setMusic(v) { if (v) MUSIC.last = v; MUSIC.vol = v; save('skidloop.vol.music', v); startMusic(); mixMusic(); drawMusic(); }
const toggleMusic = () => setMusic(MUSIC.vol ? 0 : MUSIC.last || 80);
function drawMusic() { const t = MUSIC.state === 'failed' ? 'Music: not available here' : 'Music: ' + (MUSIC.vol ? 'on' : 'off'); document.querySelectorAll('[data-music]').forEach(e => { e.textContent = t; }); document.querySelectorAll('[data-vol]').forEach(e => { const v = e.dataset.vol === 'music' ? MUSIC.vol : VOL.fx; e.value = v; e.parentElement.querySelector('output').textContent = v || 'Off'; }); document.querySelectorAll('[data-songs]').forEach(e => { e.innerHTML = TRACKS.map(q => `<button data-id="${q.id}" aria-pressed="${q === MUSIC.pick}"><i style="background:${q.dot}"></i><span style="text-align:left;line-height:1.1">${q.name}<br><small style="font-weight:600;font-size:14px">${q.kind}</small></span></button>`).join(''); }); }
document.querySelectorAll('[data-songs]').forEach(e => { e.onclick = q => { const b = q.target.closest('button'); if (b) setSong(b.dataset.id); }; });
document.querySelectorAll('[data-music]').forEach(e => { e.onclick = toggleMusic; }); document.querySelectorAll('[data-vol]').forEach(e => { e.oninput = () => {
  if (e.dataset.vol === 'music') { clearTimeout(MUSIC.peek); MUSIC.peek = setTimeout(() => { MUSIC.peek = 0; mixMusic(); }, 2500); setMusic(+e.value); return; }      // the pause menu muffles the music: clear it while you listen
  VOL.fx = +e.value; save('skidloop.vol.fx', VOL.fx); if (fx) fx.gain.setTargetAtTime(fxLevel(), ac.currentTime, .03); drawMusic(); const n = performance.now(); if (n - (VOL.t || 0) > 260 && ac?.state === 'running') { VOL.t = n; shot('susp', .6); shot('landroad', .6); }      // something to judge it by
}; }); drawMusic();
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume().catch(() => {}); });
function toggleMute() { muted = !muted; save('skidloop.mute', muted); if (master) master.gain.value = muted ? 0 : 1; $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); }
for (const e of ['pointerdown', 'pointerup', 'touchend']) addEventListener(e, wakeAudio);
