'use strict';
/* ================================================================
   SOUND  engines, tyres, landings and effects
   ================================================================ */
let ac, master, fx, wet, jetG, muted = load('skidloop.mute', false);
/* Recorded and modelled sounds live in one file, marked out here as [start, length, engine rpm]. Loops carry a little
   extra at both ends, so any stretch one loop long joins up with itself. */
const BANK = {kart0:[0.14,1.5,2600],kart1:[1.8,1.144195,4300],kart2:[3.1042,1.15161,6200],kart3:[4.4158,1.15,8400],kart4:[5.7258,1.15,10800],bike0:[7.0358,1.482358,1700],bike1:[8.67816,1.16,3000],bike2:[9.99816,1.147823,4600],bike3:[11.30599,1.145465,6600],bike4:[12.61145,1.146667,9000],quad0:[13.91812,1.542857,1400],quad1:[15.62098,1.151995,2500],quad2:[16.93297,1.136848,3800],quad3:[18.22982,1.155556,5400],quad4:[19.54537,1.15068,7300],trike0:[20.85605,1.52,1500],trike1:[22.53605,1.153855,2600],trike2:[23.84991,1.153855,3900],trike3:[25.16376,1.144444,5400],trike4:[26.46821,1.148571,7000],buggy0:[27.77678,1.515782,950],buggy1:[29.45256,1.136848,1900],buggy2:[30.74941,1.16,3000],buggy3:[32.06941,1.144195,4300],buggy4:[33.37361,1.15932,5900],pit0:[34.69293,1.515782,1900],pit1:[36.36871,1.163628,3300],pit2:[37.69234,1.151995,5000],pit3:[39.00433,1.148571,7000],pit4:[40.3129,1.148934,9400],squeal:[41.62184,3.157098,0],dirt:[44.93893,2.4,0],sand:[47.49893,2.4,0],grass:[50.05893,2.4,0],snow:[52.61893,2.4,0],ice:[55.17893,2.4,0],mud:[57.73893,2.579342,0],wet:[60.47828,2.78127,0],road:[63.41955,2.4,0],wind:[65.97955,2.4,0],susp:[68.47955,0.55],landhard:[69.07955,0.65],landroad:[69.77955,0.4],landdirt:[70.22952,0.8],landsoft:[71.07952,0.55],landmud:[71.67952,0.85],landwet:[72.57952,0.85],canopy:[73.47952,1.0],knock:[74.52952,0.55],scrape:[75.12952,0.65]};
/* Engines: five running speeds each, cross-faded and pitched to the current revs. gears = share of top speed where each one runs out. */
const ENGINE = {
  kart: { idle: 2700, red: 11600, gears: [.42, .72, 1.12], vol: .4, heavy: .35, tyre: 1.08 },                       // 125 two-stroke
  bike: { idle: 1750, red: 9600, gears: [.27, .46, .65, .85, 1.14], vol: .44, heavy: .35, tyre: 1 },                 // 450 single
  quad: { idle: 1450, red: 7900, gears: [.27, .47, .69, .92, 1.16], vol: .5, heavy: .6, tyre: .92 },                 // 400 single, big quiet muffler
  trike: { idle: 1550, red: 7700, gears: [.25, .44, .64, .87, 1.14], vol: .4, heavy: .5, tyre: .95 },                // 250 two-stroke
  buggy: { idle: 980, red: 6500, gears: [.33, .58, .85, 1.18], vol: .5, heavy: 1, tyre: .82 },                       // flat four, straight pipes
  pit: { idle: 1950, red: 10200, gears: [.32, .56, .82, 1.14], vol: .38, heavy: .15, tyre: 1.16 },                   // 110 four-stroke
};
/* What each ground sounds like: rolling loop and level, sliding loop and level, landing. */
const TREAD = {
  asphalt: ['road', .3, 'squeal', .42, 'landroad'], grass: ['grass', .3, 'dirt', .34, 'landdirt'], sand: ['sand', .32, 'sand', .34, 'landsoft'], mud: ['mud', .42, 'mud', .3, 'landmud'],
  snow: ['snow', .36, 'snow', .34, 'landsoft'], ice: ['ice', .16, 'ice', .5, 'landroad'], shallow: ['wet', .42, 'wet', .35, 'landwet'], mat: ['dirt', .36, 'dirt', .4, 'landdirt'],
};
const TYRES = [...new Set(Object.values(TREAD).flatMap(q => [q[0], q[2]]))], motor = { rpm: 1500, gear: 0, cut: 0, gas: 0, brake: 0, id: '', on: [], loops: null, buf: null, bus: null, f: null };
const aim = (p, v, tc = .05) => { if (p.was !== undefined && Math.abs(p.was - v) <= Math.abs(v) * .004) return; p.was = v; p.setTargetAtTime(v, ac.currentTime, tc); };
/* Volumes, 0 to 100. The two scales are matched so that equal settings leave the music clearly on top. */
const VOL = { fx: load('skidloop.vol.fx', 70) }, curve = v => (v / 100) ** 1.6, fxLevel = () => curve(VOL.fx) * FX_TOP, FX_TOP = 1.32, MUSIC_TOP = .84;
function loopOf(id, out) { const [at, len] = BANK[id], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = motor.buf; s.loop = true; s.loopStart = at; s.loopEnd = at + len; g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, at + Math.random() * len * .9); return { s, g }; }
function shot(id, vol = .5, rate = 1, when = 0) { if (!motor.buf || !(vol > .005)) return false; const [at, len] = BANK[id], s = ac.createBufferSource(), g = ac.createGain(), n = ac.currentTime + when; s.buffer = motor.buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(fx); s.start(n, at, len); return true; }
/* Kicks, falls and the riders' voices live in a file of their own: [start, length] in seconds. f = women, m = men */
const HITS_AT = { smack0: [0.096, 0.428], smack1: [0.596, 0.428], smack2: [1.096, 0.428], thud0: [1.596, 0.508], thud1: [2.176, 0.508], swing: [2.756, 0.308], f1: [3.136, 0.4529], f2: [3.6609, 0.4693], f3: [4.2022, 0.4527], f4: [4.7269, 0.2495], f5: [5.0484, 0.3771], m1: [5.4975, 0.3511], m2: [5.9206, 0.3861], m3: [6.3787, 0.1986], m4: [6.6493, 0.3501] };
let hitBuf = null; const saidLast = {};
async function loadHits() { try { hitBuf = await ac.decodeAudioData(await fetchSound('sounds/hits.mp3')); } catch {} }
function hitShot(id, vol = 1, rate = 1, when = 0, pan = 0) { if (quiet || !ac || ac.state !== 'running' || !hitBuf || !(vol > .01)) return; const [at, len] = HITS_AT[id], s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.(), n = ac.currentTime + when; s.buffer = hitBuf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(fx); } else g.connect(fx); s.start(n, at, len); }
/* a grunt from someone: never the same recording twice running. pitch belongs to the rider */
function grunt(body, vol, pitch = 1, when = 0, pan = 0) { const l = body === 'f' ? ['f1', 'f2', 'f3', 'f4', 'f5'] : ['m1', 'm2', 'm3', 'm4'], r = l.filter(q => q !== saidLast[body]), id = r[Math.random() * r.length | 0]; saidLast[body] = id; hitShot(id, vol, pitch * (.97 + Math.random() * .06), when, pan); return id; }
/* the countdown: three hits and a go, [start, length]. Made of drums, steel and scratches with no notes in them, so they sit on top of any song */
const COUNT_AT = { 3: [.1, 1], 2: [1.2, 1], 1: [2.3, 1], 0: [3.4, 2.6] }; let countBuf = null;
async function loadCount() { for (let i = 0; i < 3 && !countBuf; i++) try { countBuf = await ac.decodeAudioData(await fetchSound('sounds/countdown.mp3')); } catch {} }
function countSound(n) { if (!ac || ac.state !== 'running') return; if (!countBuf) { sfx('beep', n ? 440 : 880); return; } const [at, len] = COUNT_AT[n], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = countBuf; g.gain.value = .8; s.connect(g); g.connect(fx); s.start(0, at, len); }
/* ---- what a ghost's lap sounded like: [when, which, how much], written down as it happens and played back by watch.js ---- */
const KEPT = ['hop', 'wheelie', 'glide', 'fold', 'slip', 'fall', 'splash', 'burn', 'nitro', 'boost', 'bottle', 'tier', 'lip', 'trick', 'hit', 'gust', 'land', 'swing'];
function keepSound(n, v = 1) { if (quiet || !TRIAL.on || TRIAL.watch || mode !== 'race') return; const T = who ? who.trial : TRIAL.me, i = KEPT.indexOf(n); if (T && i >= 0 && T.ev.length < 500) T.ev.push([Math.round((RACE.t - T.from) * 10) / 10, i, Math.round(v * 100) / 100]); }
/* whose engine is running: yours, or the one in the ghost you are watching */
const heardVid = () => TRIAL.watch ? TRIAL.watch.rec.v : vid, topOf = v => v === vid ? P.topSpeed : VEHICLES[v].set.topSpeed ?? Object.values(TUNING).flat().find(r => r[0] === 'topSpeed')[2];
async function loadBank() {
  try {  motor.buf = await ac.decodeAudioData(await fetchSound('sounds/effects.mp3')); }
  catch { return; }                                        // no engine note then, but the game still plays
  motor.bus = ac.createGain(); motor.bus.gain.value = 0; motor.f = ac.createBiquadFilter(); motor.f.type = 'lowpass'; motor.f.frequency.value = 2000; motor.f.connect(motor.bus); motor.bus.connect(fx);
  motor.loops = Object.fromEntries([...TYRES, 'wind'].map(id => [id, loopOf(id, fx)]));
}
function landSound(impact) {
  if (impact > 5) keepSound('land', impact); if (!ac || ac.state !== 'running' || !(impact > 5)) return; const E = ENGINE[heardVid()], q = clamp((impact - 6) / 52, 0, 1), on = k.feat ? 'asphalt' : surfFx(), r = (1.18 - E.heavy * .32) * (.95 + Math.random() * .1);
  shot('susp', .16 + .6 * q, r); shot((TREAD[on] || TREAD.mat)[4], .12 + .62 * q, r * (on === 'ice' ? .85 : 1)); if (q > .45) shot('landhard', (q - .35) * (.6 + E.heavy * .4), r); if (on === 'asphalt' && WEATHER[wx].wet) shot('landwet', .25 * q, 1.2);
}
/* Every frame: revs and gears for the engine, then the tyres, then the air rushing past. */
function runSound(dt) {
  const vid = heardVid(), VH = VEHICLES[vid], top = topOf(vid), run = mode === 'race' || mode === 'count', n = ac.currentTime; aim(wet.gain, mode !== 'title' ? WEATHER[wx].hiss * .55 : 0, .3); aim(jetG.gain, run && k.boost.nitro > 0 ? .2 : 0); if (!motor.loops) return;
  if (motor.id !== vid) { motor.on.forEach(q => { q.g.gain.setTargetAtTime(0, n, .03); q.s.stop(n + .2); }); motor.id = vid; motor.gear = 0; motor.rpm = ENGINE[vid].idle; motor.on = [0, 1, 2, 3, 4].map(i => loopOf(vid + i, motor.f)); }
  const E = ENGINE[vid], G = E.gears, sp = Math.abs(k.speed) / top, air = !k.grounded && !k.hopping && k.air > 4, rev = mode === 'count' ? k.revving > 0 : k.stand > 0 || actRev(), dead = !!k.out; motor.cut = Math.max(0, motor.cut - dt);
  let gas = !run || dead ? 0 : mode === 'count' ? (rev ? 1 : 0) : rev ? 1 : k.speed < -.5 && motor.brake ? .6 : motor.brake ? 0 : motor.gas, want;
  if (k.speed < 0) { motor.gear = 0; want = lerp(E.idle, E.red * .62, Math.min(1, sp / .3)); }
  else { if (!air) { while (motor.gear < G.length - 1 && sp > G[motor.gear]) { motor.gear++; motor.cut = .1; } while (motor.gear && sp < G[motor.gear - 1] * .82) { motor.gear--; motor.cut = .05; } } want = E.red * .94 * sp / G[motor.gear]; }
  if (rev) want = E.red * (.74 + .1 * Math.sin(n * 9)); else if (air && !k.glide) want = gas ? E.red * .98 : Math.max(E.idle, want * .55); else if (gas && k.grounded) { if (!motor.gear) want = Math.max(want, lerp(E.idle, E.red, .3)); want *= 1 + Math.min(.22, (k.wspin || 0) / 90) + (k.drift ? .05 : 0) + (k.boost.nitro > 0 ? .06 : 0); }
  if (dead) want = E.idle * .8; want = clamp(want, E.idle, E.red); motor.rpm += (want - motor.rpm) * Math.min(1, dt * (want > motor.rpm ? 8.5 : 6.5)); const load = gas * (motor.cut > 0 ? .15 : 1) * (motor.rpm > E.red * .955 && (n * 17 | 0) % 2 ? .35 : 1);      // the limiter stutters
  const R = [0, 1, 2, 3, 4].map(i => BANK[vid + i][2]); let b = 0; while (b < 3 && motor.rpm > R[b + 1]) b++; const x = clamp(Math.log(motor.rpm / R[b]) / Math.log(R[b + 1] / R[b]), 0, 1);
  motor.on.forEach((q, i) => { aim(q.s.playbackRate, clamp(motor.rpm / R[i], .4, 2.4), .025); aim(q.g.gain, i === b ? Math.cos(x * Math.PI / 2) : i === b + 1 ? Math.sin(x * Math.PI / 2) : 0, .03); });
  aim(motor.f.frequency, 900 + 9500 * load + 1500 * motor.rpm / E.red, .04); aim(motor.bus.gain, run && !dead ? E.vol * 1.5 * (.42 + .58 * load) * (.8 + .2 * motor.rpm / E.red) : 0, run ? .05 : .12);
  // tyres
  const lv = Object.fromEntries(TYRES.map(q => [q, 0])), rt = {}, v = Math.min(1.25, Math.abs(k.speed) / 80), on = k.feat ? 'asphalt' : surfFx(), [roll, rollV, skid, skidV] = TREAD[on] || TREAD.mat;
  if (run && k.grounded && !dead) {
    const wetRoad = on === 'asphalt' && WEATHER[wx].wet > 0, side = Math.sin(Math.min(1.4, k.slip)), slide = clamp(Math.max(side * 1.7 - .12, k.drift ? (VH.tiers > 1 ? .6 : .34) : 0, k.spin ? .8 : 0) * Math.min(1, v * 2.2), 0, 1), lock = motor.brake && k.speed > 22 ? .5 : 0, burn = rev && k.stand ? .55 : gas && k.wspin > 9 ? .4 : 0, bite = Math.max(slide, lock * v * 1.2, burn);
    lv[roll] += rollV * v ** .8; rt[roll] = (.62 + .5 * v) * E.tyre; if (bite > .04) { lv[skid] += skidV * bite * (wetRoad ? .3 : 1); rt[skid] = skid === 'squeal' ? E.tyre * (.84 + .16 * v + .1 * slide + .02 * Math.sin(n * 7)) : Math.max(rt[skid] || 0, (.8 + .45 * v) * E.tyre); } if (wetRoad) { lv.wet += .15 * v + .1 * slide; rt.wet = .8 + .4 * v; }
  }
  for (const q of TYRES) { aim(motor.loops[q].g.gain, lv[q] * 1.45, lv[q] ? .045 : .07); if (rt[q]) aim(motor.loops[q].s.playbackRate, rt[q], .06); }
  const gust = run ? Math.max(0, v - .35) * .16 + (k.glide ? .3 + .3 * Math.max(0, -k.pitchIn) : air ? .14 * v : 0) : 0; aim(motor.loops.wind.g.gain, gust * 1.45, .12); aim(motor.loops.wind.s.playbackRate, .75 + .5 * v, .1);
}
function wakeAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); if (ac.state === 'running') startMusic(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : 1; const lid = ac.createDynamicsCompressor(); lid.threshold.value = -3; lid.knee.value = 3; lid.ratio.value = 20; lid.attack.value = .002; lid.release.value = .12; master.connect(lid); lid.connect(ac.destination); fx = ac.createGain(); fx.gain.value = fxLevel(); const cap = ac.createDynamicsCompressor(); cap.threshold.value = -9; cap.ratio.value = 6; cap.attack.value = .004; cap.release.value = .18; fx.connect(cap); cap.connect(master);
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ac.noise = b; const n = ac.createBufferSource(); n.buffer = b; n.loop = true; n.start();
    const wf = ac.createBiquadFilter(); wet = ac.createGain(); wf.type = 'highpass'; wf.frequency.value = 2200; wet.gain.value = 0; n.connect(wf); wf.connect(wet); wet.connect(fx);
    const jf = ac.createBiquadFilter(); jetG = ac.createGain(); jf.type = 'bandpass'; jf.frequency.value = 2600; jf.Q.value = .6; jetG.gain.value = 0; n.connect(jf); jf.connect(jetG); jetG.connect(fx);
    loadBank(); loadHits(); loadCount(); startMusic();
  } catch { ac = null; }
}
function tone(f0, f1, t, type = 'sine', vol = .2, when = 0) { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + when; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(g); g.connect(fx); o.start(n); o.stop(n + t); }
function hiss(f0, f1, t, vol) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime; s.buffer = ac.noise; s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.001, n + t); s.connect(f); f.connect(g); g.connect(fx); s.start(); s.stop(n + t); }
function sfx(n, v = 1) {
  keepSound(n, v);
  if (quiet || !ac || ac.state !== 'running') return;
  if (n === 'hop') shot('susp', .22, 1.5);
  if (n === 'wheelie') tone(180, 420, .2, 'sawtooth', .1);
  if (n === 'glide') shot('canopy', .85);
  if (n === 'fold') shot('canopy', .35, 1.35);
  if (n === 'slip') { tone(900, 380, .5, 'triangle', .18); tone(640, 300, .6, 'sine', .14, .08); }
  if (n === 'fall') { tone(620, 90, .8, 'triangle', .22); }
  if (n === 'splash') { hiss(1600, 260, .6, .8); hiss(500, 180, .35, .5); }
  if (n === 'burn') { hiss(3200, 700, 1, .5); tone(120, 50, .5, 'sawtooth', .16); }
  if (n === 'nitro') { hiss(700, 5200, .5, .55); tone(70, 190, .45, 'sawtooth', .16); }
  if (n === 'bottle') { tone(v > 1 ? 660 : 880, v > 1 ? 1320 : 1760, .13, 'triangle', .2); tone(v > 1 ? 990 : 1320, v > 1 ? 1980 : 2640, .2, 'sine', .14, .06); hiss(3000, 6500, .22 * v, .16); }
  if (n === 'boost') { hiss(500, 2600, clamp(v / 60, .35, 1.3), .55); tone(110, 240, .3, 'sawtooth', .12); }
  if (n === 'tier') { const f = [0, 740, 990, 1240][v] || 740; tone(f, f * 1.01, .09, 'square', .07); tone(f * 1.5, f * 1.51, .14, 'square', .07, .07); }
  if (n === 'lip') { hiss(260, 1700, .32, .5); shot('susp', .3, 1.35); }
  if (n === 'link') { const f = 440 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24][Math.min(v - 1, 10)] / 12); tone(f, f * 1.005, .1, 'square', .05); tone(f * 2, f * 2, .12, 'triangle', .07, .03); }
  if (n === 'paid') { const l = clamp(Math.round(v / 900), 1, 5); for (let i = 0; i <= l; i++) { const f = 523 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12); tone(f, f * 1.01, .2, 'square', .06, i * .06); } hiss(900, 5200, .2 + l * .09, .18); }
  if (n === 'infect') { tone(220, 110, .5, 'sawtooth', .16); tone(233, 104, .55, 'sawtooth', .14, .04); tone(660, 330, .3, 'square', .05, .02); hiss(500, 2600, .45, .35); }
  if (n === 'boom') { tone(150, 28, .9, 'sine', .75 * v); tone(90, 30, .5, 'sawtooth', .3 * v); hiss(2400, 90, 1.1, 1.3 * v); hiss(500, 60, .7, 1 * v); shot('landhard', .9 * v, .6); }
  if (n === 'box') { hiss(3800, 7000, .16, .35); shot('knock', .5, 1.5); tone(523, 784, .1, 'square', .07); tone(1046, 1568, .16, 'triangle', .14, .07); }
  if (n === 'star') { for (let i = 0; i < 3 + v; i++) { const f = 660 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12); tone(f, f * 1.01, .22, 'square', .07, i * .07); } }
  if (n === 'finish') { for (const [f, w] of [[660, 0], [880, .12], [1320, .24]]) tone(f, f * 1.01, .3, 'square', .09, w); hiss(400, 3200, .7, .3); }
  if (n === 'winner') { for (const [f, w] of [[523, 0], [659, .13], [784, .26], [1047, .4], [784, .56], [1047, .68]]) { tone(f, f * 1.005, .32, 'square', .08, w); tone(f / 2, f / 2, .32, 'sawtooth', .06, w); } hiss(900, 5000, 1.1, .22); }
  if (n === 'shutter') { hiss(5200, 2600, .05, .5); shot('knock', .35, 2.6); }
  if (n === 'nav') shot('knock', .12, 2.3);
  if (n === 'pick') { shot('knock', .3, 1.7); tone(620, 930, .07, 'triangle', .08); }
  if (n === 'gust') hiss(350, 1300, .4, .35);
  if (n === 'trick') { const v2 = 1 + (Math.min(v, 4) - 1) * .19; tone(520 * v2, 1040 * v2, .16, 'triangle', .2); tone(780 * v2, 1560 * v2, .18, 'triangle', .14, .08); }
  if (n === 'hit') { shot('knock', .75 * clamp(v, .35, 1), .9 + Math.random() * .2); shot('susp', .4 * clamp(v, .35, 1), 1.2); if (v > .45) shot('scrape', .22 * v, 1.1, .04); }
  if (n === 'beep') tone(v, v, .22, 'triangle', .25);
}
function thunder(dist) {                                    // rolls in after the flash, later and duller the further away it struck
  if (!ac || ac.state !== 'running') return; const n = ac.currentTime + dist / 343, near = clamp(1 - (dist - 120) / 480, 0, 1), len = 2.6 + (1 - near) * 1.6;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = ac.noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(220 + near * 1500, n); f.frequency.exponentialRampToValueAtTime(70, n + len);
  g.gain.setValueAtTime(.0001, n); g.gain.linearRampToValueAtTime(.35 + near * .75, n + .05 + (1 - near) * .3); for (let i = 1; i < 5; i++) g.gain.linearRampToValueAtTime((.5 + near * .5) * (.25 + Math.random() * .6) * (1 - i / 5.5), n + len * i / 5); g.gain.linearRampToValueAtTime(.0001, n + len);
  s.connect(f); f.connect(g); const soft = ac.createGain(); soft.gain.value = .6; g.connect(soft); soft.connect(fx); s.start(n); s.stop(n + len);
}
