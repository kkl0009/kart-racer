'use strict';
/* ================================================================
   TUNING  every handling number lives here
   [key, label, default, min, max, step, hint]
   Speed: units/frame. Turn: degrees/frame. Time: frames at 60 fps.
   ================================================================ */
const TUNING = {
  'Speed': [
    ['topSpeed', 'Top speed', 80, 40, 120, 1],
    ['accel', 'Acceleration', 1, .3, 3, .05],
    ['brake', 'Brake strength', 1.5, .3, 5, .1],
    ['reverse', 'Reverse speed', 20, 5, 50, 1],
    ['coast', 'Coasting (speed kept per frame)', .985, .95, 1, .001],
    ['offroad', 'Off-road speed', .55, .2, 1, .01],
    ['bleed', 'Speed lost per frame after a boost', 3, .2, 8, .1],
    ['hillTop', 'Hills: effect on top speed', 1.7, 0, 5, .1, 'Slower up, faster down'],
    ['hillPull', 'Hills: pull on the way up and down', 3, 0, 10, .1],
  ],
  'Steering': [
    ['steer', 'Steering rate', 1.3, .4, 3, .05],
    ['steerFast', 'Share of that left at top speed', .5, .1, 1, .01],
    ['steerResp', 'Stick response', .86, .05, 1, .01],
    ['turnLoss2', 'Speed lost in full lock', .006, 0, .3, .002],
    ['gripRoad', 'Grip on road', 1, .03, 1, .01, 'How fast travel lines up with where the kart is heading'],
    ['gripMat', 'Grip off road', .1, .02, 1, .01],
    ['hopTurn', 'Extra steering during a hop', 1.4, .5, 3, .05],
  ],
  'Hop and drift': [
    ['hop', 'Hop strength', 10, 0, 25, .5],
    ['driftMin', 'Lowest drift speed (share of top)', .55, .2, .9, .01],
    ['driftTurn', 'Drift turn, stick fully in', 1.05, .3, 3, .01],
    ['shareMid', 'Share of that, stick neutral', .6, 0, 1, .01],
    ['shareOut', 'Share of that, stick fully out', .2, -.2, 1, .01],
    ['driftKick', 'Extra turn early in a drift', .5, 0, 1.5, .05],
    ['kickFade', 'How slowly that extra fades', .99, .9, .999, .001],
    ['slide', 'Outward slide angle', 45, 0, 60, 1, 'How far the nose points inside the direction of travel'],
    ['slideIn', 'Slide build-up, degrees per frame', 2.75, .3, 8, .05],
    ['slideOut', 'Slide fade after release, degrees per frame', .8, .1, 5, .05],
  ],
  'Drift boost': [
    ['chargeIn', 'Charge per frame, stick in', 5, 1, 15, 1],
    ['chargeBase', 'Charge per frame, otherwise', 2, 0, 10, 1],
    ['tier1', 'Charge for tier 1 (blue)', 270, 30, 600, 10],
    ['tier2', 'Further charge for tier 2 (orange)', 300, 30, 600, 10],
    ['tier3', 'Further charge for tier 3 (violet)', 340, 30, 800, 10],
    ['miniT', 'Tier 1 length', 27, 5, 120, 1],
    ['miniT2', 'Tier 2 length', 81, 10, 240, 1],
    ['miniT3', 'Tier 3 length', 128, 10, 300, 1],
    ['miniMul', 'Drift boost speed', 1.2, 1, 2, .01],
    ['standT', 'Standstill boost length', 30, 5, 120, 1],
  ],
  'Rough ground': [
    ['loose', 'Slowdown on loose surfaces', 1, 0, 1.5, .01, '1 is normal, 0 ignores them'],
    ['looseGrip', 'Grip on loose surfaces', 1, .3, 4, .05],
  ],
  'Wheelie and lean': [
    ['wheelie', 'Top speed added by a wheelie', .15, 0, .6, .01],
    ['wheelieT', 'Longest wheelie', 180, 30, 600, 10],
    ['wheelieTurn', 'Steering left in a wheelie', .2, 0, 1, .01],
    ['leanShift', 'Sideways move when leaning (metres)', 0, 0, 3, .05],
  ],
  'Pads and tricks': [
    ['padMul', 'Boost pad speed', 1.4, 1, 2, .01],
    ['padT', 'Pad boost length', 60, 5, 180, 1],
    ['trickMul', 'Trick boost speed', 1.3, 1, 2, .01],
    ['trickSmallT', 'Small trick length', 40, 5, 180, 1],
    ['trickBigT', 'Big trick length', 70, 5, 180, 1],
    ['trickMoreT', 'Added per extra trick point', 20, 0, 90, 1],
    ['bail', 'Bail if a combo is unfinished on landing (1 = yes)', 1, 0, 1, 1],
    ['trickSlide', 'Sideways move in a roll (metres)', 2.4, 0, 8, .1],
    ['trickLift', 'Trick lift', 3, 0, 15, .5],
    ['tapT', 'Longest press that still flips', 24, 4, 60, 1, 'Hold a direction for longer than this and it only aims'],
    ['gravity', 'Gravity', 1.3, .3, 3, .05],
  ],
  'Glider': [
    ['glideOpen', 'Frames in the air before it opens', 8, 0, 40, 1],
    ['glideSink', 'Sink, stick neutral', 9, 0, 40, .5],
    ['glideFloat', 'Sink, pulled right back', 6, 0, 30, .5],
    ['glideDive', 'Sink, pushed right forward', 40, 5, 100, 1],
    ['glideZoom', 'Climb from spare speed', 26, 0, 200, 5, 'Pulling back while fast trades speed for height'],
    ['glideSpeed', 'Air speed, stick neutral', 1, .5, 1.6, .01, 'Air speeds are shares of top speed'],
    ['glideSlow', 'Air speed, pulled right back', .78, .3, 1.5, .01],
    ['glideFast', 'Air speed, pushed right forward', 1.22, .6, 2, .01],
    ['glideTurn', 'Turning in the air', .85, .1, 2.5, .05],
    ['glideDrift', 'How firmly travel follows the nose', .07, .01, .5, .01],
    ['glideBack', 'Pull back to climb (1), or push (-1)', 1, -1, 1, 2],
  ],
  'Nitrous': [
    ['nosMul', 'Speed while it burns', 1.33, 1, 2, .01],
    ['nosBurn', 'Tank used per frame, percent', .34, .05, 2, .01],
    ['nosSmall', 'Small bottle, percent of a tank', 7, 1, 100, 1],
    ['nosBig', 'Big bottle, percent of a tank', 28, 1, 100, 1],
    ['nosBack', 'Seconds before a bottle comes back', 12, 1, 60, 1],
  ],
  'Hazards': [
    ['oilT', 'Oil spin length', 66, 10, 180, 2],
    ['oilKeep', 'Speed kept per frame in a spin', .984, .9, 1, .002],
    ['wetGrip', 'Asphalt grip in rain', .15, .02, 1, .01, 'Light rain keeps more of it, a downpour less'],
    ['snowGrip', 'Asphalt grip in snowfall', .3, .02, 1, .01],
    ['fordSpeed', 'Top speed in shallow water', .7, .2, 1, .01],
    ['outT', 'Frames before you are put back', 104, 20, 180, 2],
  ],
  'Camera': [
    ['camDist', 'Distance', 5.4, 3, 12, .1],
    ['camHeight', 'Height', 2.35, 1, 6, .05],
    ['camFollow', 'Turn follow', .13, .02, .6, .01],
    ['fov', 'Field of view', 62, 40, 100, 1],
  ],
};
/* Vehicles: each starts from the table above and changes only what differs.
   tiers = drift boost levels, hide = sliders that do nothing for it. */
const VEHICLES = {
  kart: { name: 'Kart', about: 'Drift king. Charges soonest, and its three boosts hit hardest.', tiers: 3, mass: 1, set: {
    topSpeed: 84.5, accel: 1.2, steer: 1.4, miniMul: 1.3, tier1: 220, tier2: 240, tier3: 270, loose: .55, looseGrip: 1.3, offroad: .68,      // the drift specialist: charges soonest, and its boosts pull hardest
  }, hide: ['wheelie', 'wheelieT', 'wheelieTurn', 'leanShift'] },
  bike: { name: 'Bike', about: 'Turns in tight. One drift boost, plus wheelies.', tiers: 1, mass: .8, wheelies: true, hide: ['tier2', 'miniT2', 'tier3', 'miniT3'], set: {
    topSpeed: 82, accel: .85, offroad: .51, steer: 1.35, steerResp: .9, turnLoss2: .006, gripMat: .08,
    driftTurn: .94, driftKick: 0, slide: 0, slideIn: 5, slideOut: 5, miniT: 37, leanShift: 1,
  } },
  quad: { name: 'Quad', about: 'Loose and tough. Powerslides and wheelies.', tiers: 3, mass: 1.15, noHop: true, wheelies: true, hide: ['leanShift', 'hopTurn', 'hop'], set: {
    miniMul: 1.23, wheelie: .1, wheelieT: 130, wheelieTurn: .4,          // shorter and slower than the bike's, but it still steers
    topSpeed: 80, accel: 1.25, brake: 1.7, offroad: .74, steer: 1.6, steerFast: .54, steerResp: .45, turnLoss2: .012, gripRoad: .24, gripMat: .17,
    hop: 7, driftMin: .4, driftTurn: 1.16, shareMid: .62, shareOut: .12, driftKick: .3, slide: 36, slideIn: 1.9, slideOut: 1.1, miniT: 24, miniT2: 68, miniT3: 108, loose: .6, looseGrip: 1.7,
  } },
  trike: { name: 'Three-wheeler', about: 'Twitchy and tippy. Best wheelies, easy slides.', tiers: 3, mass: 1.05, noHop: true, wheelies: true, hide: ['leanShift', 'hopTurn', 'hop'], set: {
    miniMul: 1.22, trickMul: 1.33, wheelie: .14, wheelieT: 160, wheelieTurn: .3,
    topSpeed: 79, accel: 1.4, brake: 1.4, offroad: .78, steer: 1.8, steerFast: .5, steerResp: .6, turnLoss2: .016, gripRoad: .2, gripMat: .15,
    driftMin: .38, driftTurn: 1.24, shareMid: .56, shareOut: .05, driftKick: .5, slide: 40, slideIn: 2.5, slideOut: 1.2, miniT: 25, miniT2: 66, miniT3: 104, loose: .55, looseGrip: 1.6,
  } },
  buggy: { name: 'Dune buggy', about: 'The heavyweight. High top speed, barely notices dirt, and shoves everyone else aside.', tiers: 3, mass: 1.45, noHop: true, hide: ['leanShift', 'hopTurn', 'hop', 'wheelie', 'wheelieT', 'wheelieTurn'], set: {
    topSpeed: 86, accel: .9, brake: 1.35, offroad: .82, steer: 1.35, steerFast: .52, steerResp: .45, turnLoss2: .02, miniMul: 1.22, gripRoad: .24, gripMat: .2, bleed: 2.4,
    driftMin: .48, driftTurn: 1.02, shareMid: .62, shareOut: .22, driftKick: .45, slide: 43, slideIn: 1.8, slideOut: .75, tier1: 270, tier2: 300, tier3: 330, miniT: 26, miniT2: 76, miniT3: 122, loose: .5, looseGrip: 2,
  } },
  pit: { name: 'Pit bike', about: 'Tiny and nimble. Lower top speed, quicker tricks.', tiers: 1, mass: .7, wheelies: true, quick: .78, hide: ['tier2', 'miniT2', 'tier3', 'miniT3'], set: {
    wheelie: .14, topSpeed: 80, accel: 1.65, brake: 1.9, offroad: .5, steer: 1.5, steerResp: .26, turnLoss2: .004, gripMat: .1, hop: 11,
    driftTurn: 1.1, driftKick: 0, slide: 0, slideIn: 5, slideOut: 5, chargeIn: 6, miniT: 36, leanShift: .8,
  } },
};
let vid = load('skidloop.vehicle', 'kart'); if (!VEHICLES[vid]) vid = 'kart';
let VH = VEHICLES[vid];
let P = {}; const DEF = {}, tuneKey = () => 'skidloop.tune' + (vid === 'kart' ? '' : '.' + vid), bestKey = () => 'skidloop.best3' + (vid === 'kart' ? '' : '.' + vid) + (road === 'asphalt' ? '' : '.' + road) + (haz.size || wx !== 'clear' ? '.h-' + [...haz, ...(wx === 'clear' ? [] : [wx])].sort().join('-') : '');
function loadParams() {
  for (const g of Object.values(TUNING)) for (const r of g) DEF[r[0]] = VH.set[r[0]] ?? r[2];
  Object.assign(P, DEF);
  for (const [k, v] of Object.entries(load(tuneKey(), {}))) if (k in DEF && Number.isFinite(v)) P[k] = v;
}
loadParams();

/* Road surfaces. grip = how fast travel lines up with the nose (1 = at once, .02 = skating).
   scrub = speed lost while sideways, depth = how far wheels sink (m), rough = rattle,
   roll = [tone, loudness] of the tyre noise, rut = colour of the tracks left behind. */
const SURF = {
  asphalt: { name: 'Asphalt', dot: '#5b5f6b', speed: 1, grip: 1, turn: 1, accel: 1, brake: 1, coast: 1, scrub: 0, depth: 0, rough: 0, spin: 0, roll: [420, .025], rut: 0x33363e },
  grass: { name: 'Grass', dot: '#8db53c', speed: .8, grip: .28, turn: .95, accel: .85, brake: .8, coast: .995, scrub: .006, depth: .025, rough: .5, spin: 5, roll: [900, .06], rut: 0x6d8c30, bit: 0x86ad3a },
  sand: { name: 'Sand', dot: '#e3bd78', speed: .7, grip: .15, turn: .9, accel: .7, brake: 1.15, coast: .98, scrub: .012, depth: .06, rough: .25, spin: 14, roll: [2300, .08], rut: 0xc6995a, bit: 0xdab270, dust: 0xe6c68c },
  mud: { name: 'Mud', dot: '#6b4527', speed: .6, grip: .11, turn: .82, accel: .6, brake: .9, coast: .985, scrub: .009, depth: .09, rough: .45, spin: 20, roll: [260, .16], rut: 0x4a2f1a, bit: 0x51341d },
  snow: { name: 'Snow', dot: '#ffffff', speed: .86, grip: .07, turn: 1, accel: .75, brake: .5, coast: .998, scrub: .006, depth: .07, rough: .1, spin: 14, roll: [1500, .06], rut: 0xb4c9e2, bit: 0xffffff, dust: 0xffffff },
  ice: { name: 'Ice', dot: '#9fdcf0', speed: 1, grip: .024, turn: 1.05, accel: .45, brake: .22, coast: 1.012, scrub: .0015, depth: 0, rough: 0, spin: 26, roll: [3800, .02], rut: 0xf4fcff, bit: 0xe6f8ff },
};
const SURF_TUNE = [['speed', 'Top speed', .2, 1.3, .01], ['grip', 'Grip', .005, 1, .005], ['turn', 'Steering', .3, 1.6, .01], ['accel', 'Acceleration', .1, 1.5, .01], ['brake', 'Braking', .05, 1.5, .01]];
const SURF_DEF = JSON.parse(JSON.stringify(SURF));
{ const saved = load('skidloop.surf', {}); for (const id in saved) for (const q of SURF_TUNE) if (SURF[id] && Number.isFinite(saved[id]?.[q[0]])) SURF[id][q[0]] = saved[id][q[0]]; }
/* Hazards: each can be switched on or off. */
const HAZ = { oil: ['Oil', '#2b2533'], pits: ['Pits', '#0d0f12'], water: ['Water', '#2f9fc4'], lava: ['Lava', '#ff5a12'] };
const hadRain = [].concat(load('skidloop.haz', [])).includes('rain');
let haz = new Set();                                        // off for now. setHaz() still works from the console
/* Weather. wet and snow drive the physics: 1 is plain rain or steady snow, and the tables
   below are raised to that power. The rest is the look: over = how overcast, sun and hemi =
   light left, near and far = fog in metres, drops and flakes = how much is falling, lean = wind. */
const WEATHER = {
  clear: { name: 'Clear', dot: '#ffd23f', wet: 0, snow: 0, over: 0, sun: 1, hemi: 1, near: 180, far: 560, sky: 0xffffff, haze: 0xf3ead2, drops: 0, flakes: 0, lean: 0, lamp: 0, hiss: 0 },
  drizzle: { name: 'Light rain', dot: '#b9cdd8', wet: .4, snow: 0, over: .6, sun: .55, hemi: 1, near: 130, far: 490, sky: 0xadb9c1, haze: 0xb4bcbb, drops: .3, flakes: 0, lean: .03, lamp: 0, hiss: .018 },
  rain: { name: 'Rain', dot: '#7f9db3', wet: 1, snow: 0, over: 1, sun: .29, hemi: 1.03, near: 90, far: 420, sky: 0x8d9ba6, haze: 0x8f9a9d, drops: .62, flakes: 0, lean: .08, lamp: .15, hiss: .05 },
  downpour: { name: 'Downpour', dot: '#4f6d86', wet: 1.35, snow: 0, over: 1, sun: .14, hemi: .95, near: 25, far: 250, sky: 0x74828d, haze: 0x7a878c, drops: 1, flakes: 0, lean: .16, lamp: .45, hiss: .1 },
  storm: { name: 'Thunderstorm', dot: '#3d3f63', wet: 1.35, snow: 0, over: 1, sun: .1, hemi: .62, near: 45, far: 340, sky: 0x4a5264, haze: 0x4d5768, drops: 1, flakes: 0, lean: .3, lamp: .8, hiss: .085, bolts: true },
  snowfall: { name: 'Snowfall', dot: '#ffffff', wet: 0, snow: 1, over: 1, sun: .38, hemi: 1.02, near: 30, far: 270, sky: 0xc3ced8, haze: 0xcfd8de, drops: 0, flakes: 1, lean: .12, lamp: .1, hiss: 0 },
};
let wx = load('skidloop.wx', hadRain ? 'rain' : 'clear'); if (!WEATHER[wx]) wx = 'clear';
/* Time of day: four looks that the moving clock blends between. Light only, never physics. */
const TIMES = {
  dawn: { name: 'Dawn', dot: '#ffb98a', low: 0xffd6ae, high: 0x86aed6, cloud: 0xffe6d6, fog: 0xeed3bf, hc: 0xffe9de, hg: 0x8a7258, sc: 0xffb87c, hi: 1.3, si: 2.1, lum: .8, lamp: .25, stars: 0, dir: [62, 30, -34] },
  day: { name: 'Day', dot: '#6fbad6', low: 0xf7dfae, high: 0x2f8fd0, cloud: 0xfff6e4, fog: 0xe3cfa6, hc: 0xdcecff, hg: 0x9a7f58, sc: 0xffe6b4, hi: 1.65, si: 3, lum: 1, lamp: 0, stars: 0, dir: [38, 75, 30] },
  sunset: { name: 'Sunset', dot: '#ff7a45', low: 0xff8a3d, high: 0x5a3f9a, cloud: 0xff9a8a, fog: 0xc9805f, hc: 0xffd3c4, hg: 0x6a5560, sc: 0xff8442, hi: 1.05, si: 2.3, lum: .6, lamp: .5, stars: .12, dir: [-66, 22, 26] },
  night: { name: 'Night', dot: '#1c2a55', low: 0x263a66, high: 0x070d24, cloud: 0x2c3a5c, fog: 0x16213c, hc: 0x93aeea, hg: 0x26364a, sc: 0xa9c4ff, hi: .8, si: .75, lum: .17, lamp: 1, stars: 1, dir: [30, 72, -44] },
};
const DAY_LEN = 240;                                       // seconds for the moving clock to go all the way round
let tod = load('skidloop.tod', 'day'); if (tod !== 'moving' && !TIMES[tod]) tod = 'day';
/* What rain does to each surface, as multipliers. Damp sand packs down and gets faster. */
const RAIN = { asphalt: { brake: .7 }, grass: { grip: .55, brake: .7, speed: .95 }, sand: { grip: 1.6, speed: 1.12, accel: 1.15 }, mud: { grip: .7, speed: .92 }, snow: { grip: .85, speed: .95 }, ice: { grip: .7 }, shallow: {} };
/* What falling snow does: a slippery layer on hard ground, but frozen mud firms up and ice gains some bite. */
const SNOWFALL = { asphalt: { brake: .7, accel: .85, speed: .97 }, grass: { grip: .6, brake: .75, speed: .94 }, sand: { grip: .8, speed: 1.05 }, mud: { grip: 1.5, speed: 1.12, accel: 1.1 }, snow: { grip: .85, speed: .94 }, ice: { grip: 1.6, brake: 1.4 }, shallow: {} };
const surfFx = () => WEATHER[wx].snow && !k.feat && k.surf !== 'ice' && k.surf !== 'shallow' ? 'snow' : k.surf;       // what the tyres are visibly driving on
const ALL = { ...SURF, shallow: { name: 'Shallow water', speed: .7, grip: .3, turn: .95, accel: .8, brake: .9, coast: .98, scrub: .004, depth: 0, rough: .1, spin: 8, roll: [650, .15], bit: 0xd6f0f7 } };
let road = 'asphalt';                                       // the test track is all asphalt for now. setRoad() still works from the console
