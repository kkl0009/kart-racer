'use strict';
/* ================================================================
   ACTING  what the rider does when it is not a trick: waiting around,
   losing their temper, panicking, and taunting. Only for show: nothing
   here changes how a vehicle drives.

   A clip is a list of moments [when, pose], with when from 0 to 1.
   Hands, feet and hips are measured from the seat: [left, up, forward].
   tor and head are angles: [forward, turn left, lean right].
   h, f = both hands, both feet (mirrored); hL, hR, fL, fR = one side.
   Anything left out stays as it was in the moment before, 0 lets it go
   back to the controls, and every clip ends back there.
   veh = the vehicle itself tips: [pitch, turn, roll]. wing = elbows up.
   finger = [left, right]. wave = [part, axis, how far, how many times,
   from, to, start point]; a negative count only goes one way, like a slap.
   rev = when the engine is blipped. To add one, copy one and change it.
   ================================================================ */
const PARTS = ['hips', 'tor', 'head', 'hL', 'hR', 'fL', 'fR', 'wing', 'finger'];
/* how each rider sits when the vehicle is standing still. Two wheels need a foot down. */
const RESTING = {
  kart: { tor: [-.02, 0, .04], hR: [-.2, .2, .36] },
  bike: { hips: [.09, -.02, .03], tor: [.3, 0, -.1], head: [-.18, 0, .12], fL: [.31, -.84, .1], veh: [0, 0, -.2] },
  trike: { tor: [-.06, 0, 0], head: [.05, 0, 0], hR: [-.2, .1, .3] },
  buggy: { tor: [-.1, 0, -.04], hL: [.56, .42, .16] },
  pit: { hips: [.05, 0, 0], tor: [.12, 0, -.08], head: [-.04, 0, .1], fL: [.34, -.74, .12], hR: [-.19, .1, .28], veh: [0, 0, -.13] },
  quad: { tor: [.08, 0, 0], head: [0, 0, 0], hL: [.24, .1, .3] },
};
const IDLES = {
  kart: [
    { name: 'Drum solo', dur: 210, keys: [[.12, { hL: [.17, .34, .52], hR: [-.17, .34, .52], head: [.1, 0, 0] }], [.7, {}], [.78, { hR: [-.42, .82, .1], hL: [.42, .82, .1], head: [-.2, 0, 0] }], [.9, { h: [.17, .3, .52], head: [.25, 0, 0] }]], wave: [['hL', 1, .1, -16, .1, .72], ['hR', 1, .1, -16, .1, .72, .5], ['head', 0, .13, 8, .1, .74], ['tor', 2, .05, 4, .1, .74]] },
    { name: 'Dozing off', dur: 300, keys: [[.2, { tor: [.08, 0, .05], head: [.2, 0, .1], hL: [.18, .14, .34], hR: [-.18, .14, .34] }], [.35, { head: [.05, 0, .1] }], [.66, { tor: [.28, 0, .16], head: [.55, 0, .3] }], [.7, { tor: [-.16, 0, 0], head: [-.3, 0, 0], h: [.5, .62, .3] }], [.78, { head: [-.05, .7, 0] }], [.86, { head: [-.05, -.7, 0], h: [.155, .22, .56], tor: [0, 0, 0] }]], wave: [['tor', 0, .02, 5, .3, .66]] },
  ],
  bike: [
    { name: 'Itchy throttle', dur: 200, rev: [[.14, .24], [.32, .4], [.5, .74]], keys: [[.1, { tor: [.5, 0, -.08], head: [-.4, 0, .1] }], [.9, {}]], wave: [['head', 0, .1, 5, .1, .85], ['hR', 1, .025, 10, .1, .8], ['veh', 0, .02, 12, .12, .76], ['hips', 1, .02, 12, .12, .76]] },
    { name: 'Visor wipe', dur: 230, keys: [[.14, { tor: [.08, 0, -.05], head: [.1, 0, .05], hL: [.09, .72, .4] }], [.46, {}], [.56, { hL: [.12, .5, .5], head: [.45, .1, 0] }], [.68, { tor: [.42, 0, -.05], head: [.1, .1, 0], hL: [.08, .2, .52] }], [.88, {}]], wave: [['hL', 0, .1, 5, .14, .48], ['hL', 1, .07, -4, .66, .88]] },
  ],
  trike: [
    { name: 'Feet up', dur: 380, keys: [[.12, { tor: [-.3, 0, 0], head: [.1, 0, 0], h: [.3, .5, .1], f: [.3, -.1, .6] }], [.24, { tor: [-.5, 0, 0], head: [.36, 0, 0], h: [.17, .74, -.44], fL: [.16, .24, .74], fR: [-.1, .2, .76], wing: [1] }], [.84, {}]], wave: [['fL', 0, .05, 7, .24, .84], ['head', 2, .1, 3, .26, .84]] },
    { name: 'Got the time?', dur: 230, keys: [[.14, { hL: [.06, .46, .34], tor: [.08, 0, 0], head: [.42, .1, 0], wing: [.5] }], [.3, { hR: [.0, .54, .36] }], [.52, {}], [.62, { h: [.46, .5, .22], head: [-.15, 0, .2], tor: [-.05, 0, 0], wing: [0] }], [.84, { head: [-.1, 0, -.15] }]], wave: [['hR', 1, .05, -5, .28, .54]] },
  ],
  buggy: [
    { name: 'Door drummer', dur: 220, keys: [[.12, { hL: [.62, .46, .12], head: [0, .2, 0] }], [.88, {}]], wave: [['hL', 1, .09, -13, .1, .9], ['head', 0, .12, 6.5, .1, .9], ['head', 2, .1, 3, .1, .9]] },
    { name: 'Finds a tune', dur: 280, keys: [[.12, { hR: [-.04, .34, .52], head: [.3, -.1, 0] }], [.32, {}], [.4, { hR: [-.155, .4, .52], hL: [.155, .4, .52], head: [.1, 0, 0], tor: [.05, 0, 0] }], [.9, {}]], wave: [['hR', 0, .035, 5, .12, .34], ['head', 0, .38, 9, .38, .92], ['tor', 0, .1, 9, .38, .92], ['veh', 0, .012, 9, .4, .92]] },
  ],
  pit: [
    { name: 'Ants in the pants', dur: 180, keys: [[.12, { hips: [0, .06, -.02], tor: [.3, 0, 0], head: [-.2, 0, 0], h: 0, f: [.34, -.74, .1], veh: [0, 0, 0] }], [.86, {}]], wave: [['hips', 1, .11, -8, .1, .88], ['veh', 0, .035, 8, .1, .88], ['head', 1, .5, 2, .1, .88]] },
    { name: 'Nobody? Really?', dur: 260, keys: [[.12, { head: [0, 1.0, 0], tor: [.1, .3, -.08] }], [.28, {}], [.38, { head: [0, -1.0, 0], tor: [.1, -.3, -.08] }], [.54, {}], [.64, { h: [.48, .5, .26], head: [-.15, 0, .28], tor: [-.02, 0, 0] }], [.84, {}]], wave: [['hL', 1, .05, 2, .62, .86], ['hR', 1, .05, 2, .62, .86]] },
  ],
  quad: [
    { name: 'Scout', dur: 280, keys: [[.12, { hips: [0, .3, -.02], tor: [.15, 0, 0], head: [-.05, 0, 0] }], [.22, { hR: [-.12, 1.2, .3], wing: [.9] }], [.34, { tor: [.1, .5, 0], head: [0, .6, 0], hR: [.06, 1.18, .3] }], [.48, {}], [.62, { tor: [.1, -.5, 0], head: [0, -.6, 0], hR: [-.28, 1.18, .22] }], [.78, {}], [.88, { hips: 0, tor: 0, head: 0, hR: 0, wing: 0 }]] },
    { name: 'Big stretch', dur: 260, keys: [[.14, { h: [.3, .74, .2], tor: [-.05, 0, 0] }], [.3, { h: [.16, 1.08, -.06], tor: [-.24, 0, 0], head: [-.3, 0, 0] }], [.44, { tor: [-.2, 0, .3] }], [.56, { tor: [-.2, 0, -.3] }], [.66, { h: [.2, .1, .3], tor: [.05, 0, 0], head: [0, 0, .5] }], [.76, { head: [0, 0, -.5] }], [.88, { head: [0, 0, 0] }]] },
  ],
};
/* D-pad on the ground. Left is the same for everybody and turns to the nearest racer (see rudeness below). */
const BIRD = { name: 'Friendly gesture', dur: 100 };
const TAUNTS = {
  kart: {
    right: { name: 'Royal wave', dur: 140, keys: [[.16, { hips: [0, .1, -.04], tor: [-.06, 0, 0], head: [-.12, -.35, .12], hR: [-.36, .92, .12], hL: [.12, .16, .3] }], [.84, {}]], wave: [['hR', 0, .07, 5, .14, .86], ['head', 2, .1, 2.5, .14, .86]] },
    down: { name: 'Raise the roof', dur: 120, keys: [[.14, { hips: [0, .08, 0], tor: [-.06, 0, 0], head: [-.2, 0, 0], h: [.3, .92, .1] }], [.86, {}]], wave: [['hL', 1, .16, 6, .12, .88], ['hR', 1, .16, 6, .12, .88], ['hips', 1, .035, 6, .12, .88], ['head', 0, .14, 6, .12, .88]] },
  },
  bike: {
    right: { name: 'Look, no hands', dur: 140, keys: [[.16, { hips: [0, .02, 0], tor: [-.1, 0, 0], head: [-.05, 0, 0], h: [.4, .6, .3] }], [.3, { hL: [-.13, .34, .24], hR: [.13, .28, .26], wing: [.3], head: [-.1, .4, 0] }], [.56, { head: [-.1, -.4, 0] }], [.84, {}]], wave: [['head', 0, .1, 6, .3, .86]] },
    down: { name: 'Spanked', dur: 130, keys: [[.18, { hips: [.04, .3, -.12], tor: [.7, -.6, 0], head: [-.4, -.7, 0], hR: [-.075, .235, -.315] }], [.84, {}]], wave: [['hR', 0, -.3, -5, .2, .84], ['hR', 1, .2, -5, .2, .84], ['tor', 2, .05, 5, .2, .84]] },
  },
  trike: {
    right: { name: 'Air guitar', dur: 170, keys: [[.12, { tor: [-.2, .2, .1], head: [.1, .3, 0], hL: [.5, .52, .28], hR: [-.12, .2, .28], fL: [.36, -.4, .55] }], [.7, {}], [.78, { hR: [-.42, 1.0, .1], head: [-.4, 0, 0] }], [.88, { hR: [-.1, .16, .26], head: [.35, 0, 0] }]], wave: [['hR', 1, .12, 9, .1, .72], ['head', 0, .3, 6, .1, .72], ['hL', 0, .07, 3, .1, .72]] },
    down: { name: 'Finger guns', dur: 140, point: 1, keys: [[.12, { h: [.24, .06, .02], tor: [-.05, 0, 0] }], [.24, { h: [.2, .52, .52], head: [.05, .25, 0] }], [.56, {}], [.68, { hL: [.24, .1, .1], hR: [-.05, .66, .36], head: [.12, 0, 0] }], [.84, {}]], wave: [['hL', 1, .11, -3, .26, .56], ['hR', 1, .11, -3, .26, .56, .5]] },
  },
  buggy: {
    right: { name: 'Stirring the pot', dur: 140, keys: [[.14, { h: [.1, .46, .42], tor: [.02, 0, 0], head: [0, 0, 0] }], [.86, {}]], wave: [['hL', 0, .13, 5, .12, .88], ['hR', 0, .13, 5, .12, .88], ['hL', 2, .09, 5, .12, .88, .25], ['hR', 2, .09, 5, .12, .88, .25], ['tor', 2, .14, 5, .12, .88], ['head', 2, .16, 5, .12, .88, .5]] },
    down: { name: 'Talk to the hand', dur: 120, keys: [[.16, { tor: [-.05, 0, -.18], hL: [.8, .62, .14], head: [-.12, -.85, -.1] }], [.84, {}]], wave: [['hL', 1, .06, 4, .2, .84], ['head', 1, .1, 4, .2, .84]] },
  },
  pit: {
    right: { name: 'Chicken', dur: 130, keys: [[.14, { hips: [0, .1, -.03], tor: [.12, 0, 0], head: [-.05, 0, 0], h: [.215, .44, .22], wing: [.62] }], [.86, {}]], wave: [['wing', 0, .5, 7, .12, .88], ['head', 0, .3, 7, .12, .88], ['hips', 1, .04, 7, .12, .88]] },
    down: { name: 'Tail feather', dur: 130, keys: [[.16, { hips: [0, .32, -.26], tor: [1.0, 0, 0], head: [-.5, .5, 0] }], [.5, { head: [-.5, -.5, 0] }], [.84, {}]], wave: [['hips', 0, .14, 7, .14, .86], ['tor', 2, .16, 7, .14, .86], ['veh', 2, .05, 7, .14, .86]] },
  },
  quad: {
    right: { name: 'Gun show', dur: 150, keys: [[.16, { hips: [0, .3, -.03], tor: [-.06, 0, 0], head: [0, .7, 0], h: [.42, 1.1, .02], wing: [1.1] }], [.44, {}], [.56, { head: [.1, -.7, 0] }], [.84, {}]], wave: [['hL', 1, .06, 5, .16, .84], ['hR', 1, .06, 5, .16, .84], ['tor', 2, .1, 2.5, .16, .84]] },
    down: { name: 'King of the hill', dur: 140, keys: [[.16, { hips: [0, .32, -.03], tor: [-.1, 0, 0], head: [-.35, 0, 0], h: [.085, .7, .145], wing: [.55] }], [.72, {}], [.82, { h: [.52, 1.2, .05], wing: [0] }]], wave: [['hL', 2, .24, -8, .16, .74], ['hR', 2, .24, -8, .16, .74, .5], ['tor', 0, .03, 8, .16, .74], ['head', 2, .12, 3.5, .16, .74]] },
  },
};
/* Spun out on a slick: thrown about, then hands up, beating the controls, and a fist for whoever left it there. */
const MAD = { dur: 164, keys: [[.05, { tor: [.2, 0, 0], head: [.1, 0, 0] }], [.38, {}], [.46, { h: [.46, .84, .2], tor: [-.12, 0, 0], head: [-.4, 0, 0] }], [.54, { hL: [.17, .3, .5], hR: [-.17, .3, .5], tor: [.12, 0, 0], head: [.3, 0, 0] }], [.74, {}], [.81, { hL: 0, hR: [-.42, .84, -.02], tor: [-.02, -.5, 0], head: [0, -.95, 0] }], [.94, {}]],
  wave: [['tor', 2, .3, 3, .02, .42], ['head', 2, .3, 3, .02, .42, .3], ['hL', 1, .17, -5, .53, .76], ['hR', 1, .17, -5, .53, .76], ['tor', 0, .1, -5, .53, .76], ['head', 1, .45, 4, .53, .76], ['hR', 1, .08, 5, .8, .95], ['hR', 2, .06, 5, .8, .95, .25]] };
/* Off the track. The buggy's rider is strapped in under a roof, so has versions of their own. */
const PANIC = {
  pit: { keys: [[.07, { tor: [.42, 0, 0], head: [.5, 0, 0] }], [.17, {}], [.24, { hips: [0, .14, -.02], tor: [-.05, 0, 0], head: [-.35, 0, 0], h: [.58, .8, .15] }], [.42, { hips: [0, .42, -.05], h: [.46, 1.36, .02], f: [.24, -.32, .22], head: [-.5, 0, 0] }], [.999, {}]],
    wave: [['hL', 1, .13, 8, .24, 1.2], ['hR', 1, .13, 8, .24, 1.2, .5], ['hL', 2, .2, 8, .24, 1.2, .25], ['hR', 2, .2, 8, .24, 1.2, .75], ['fL', 2, .24, 6, .3, 1.2], ['fR', 2, .24, 6, .3, 1.2, .5], ['head', 1, .4, 5, .3, 1.2]] },
  water: { keys: [[.08, { hips: [0, .1, -.02], tor: [-.15, 0, 0], head: [.35, 0, 0], h: [.6, .72, .15] }], [.24, { hips: [0, .5, -.02], tor: [.2, 0, 0], head: [-.35, 0, 0], h: [.46, .92, .42], f: [.17, -.14, .1] }], [.54, {}], [.64, { hips: [0, .62, -.02], tor: [0, 0, 0], head: [.05, 0, 0], hR: [-.02, 1.33, .3], hL: [.2, 1.66, 0], f: [.16, -.1, .06] }], [.999, {}]],
    wave: [['hL', 1, .2, 6, .2, .56], ['hR', 1, .2, 6, .2, .56, .5], ['hL', 2, .16, 6, .2, .56, .25], ['hR', 2, .16, 6, .2, .56, .75], ['head', 1, .5, 3, .1, .56], ['hL', 0, .14, 5, .66, 1.2]] },
  lava: { keys: [[.09, { hips: [0, .78, 0], tor: [-.05, 0, 0], head: [.2, 0, 0], h: [.55, 1.55, .1], f: [.16, .02, .02] }], [.34, {}], [.44, { tor: [.4, 0, 0], head: [-.1, -.7, 0], h: [.2, .92, -.28] }], [.64, {}], [.74, { tor: [-.05, 0, 0], head: [-.1, 0, 0], h: [.27, 1.56, .08], wing: [.9] }], [.999, {}]],
    wave: [['fL', 1, .24, -9, .06, 1.2], ['fR', 1, .24, -9, .06, 1.2, .5], ['tor', 2, .13, 4.5, .06, 1.2], ['hL', 1, .14, 7, .1, .36], ['hR', 1, .14, 7, .1, .36, .5], ['hL', 2, .14, 6, .42, .66], ['hR', 2, .14, 6, .42, .66, .5], ['head', 1, .6, 5, .72, 1.2]] },
};
const CAGED = {
  pit: { keys: [[.07, { tor: [.25, 0, 0], head: [.5, 0, 0] }], [.17, {}], [.26, { hips: [0, .1, 0], tor: [-.05, 0, 0], head: [-.3, 0, 0], h: [.46, .92, .12] }], [.999, { f: [.2, .12, .56] }]], wave: [['hL', 0, .1, 9, .24, 1.2], ['hR', 0, .1, 9, .24, 1.2], ['hL', 1, .1, 7, .24, 1.2], ['hR', 1, .1, 7, .24, 1.2, .5], ['fL', 1, .12, 6, .24, 1.2], ['fR', 1, .12, 6, .24, 1.2, .5], ['head', 1, .6, 5, .24, 1.2]] },
  water: { keys: [[.08, { tor: [-.1, 0, 0], head: [.4, 0, 0], h: [.4, .6, .3] }], [.22, { hips: [0, .06, 0], h: [.2, .5, .5], head: [-.1, 0, 0] }], [.52, {}], [.62, { hips: [0, .1, 0], hR: [-.02, .8, .32], hL: [.6, .95, .08], head: [-.05, 0, 0] }], [.999, {}]], wave: [['hL', 1, .16, -8, .2, .54], ['hR', 1, .16, -8, .2, .54, .5], ['head', 1, .5, 4, .2, .54], ['hL', 0, .1, 5, .64, 1.2]] },
  lava: { keys: [[.09, { hips: [0, .1, -.04], f: [.16, .2, .5], tor: [-.1, 0, 0], head: [.35, 0, 0], h: [.46, .85, .15] }], [.4, {}], [.5, { h: [.15, .42, .46], head: [.2, 0, 0] }], [.7, {}], [.78, { h: [.24, .84, .08], wing: [.7], head: [-.1, 0, 0] }], [.999, {}]], wave: [['fL', 1, .12, -9, .06, 1.2], ['fR', 1, .12, -9, .06, 1.2, .5], ['hL', 1, .12, 7, .08, .42], ['hR', 1, .12, 7, .08, .42, .5], ['hL', 0, .12, 9, .48, .72], ['hR', 0, .12, 9, .48, .72], ['head', 1, .6, 5, .76, 1.2]] },
};
{ const all = [MAD, ...Object.values(PANIC), ...Object.values(CAGED), ...Object.values(IDLES).flat(), ...Object.values(TAUNTS).flatMap(q => Object.values(q))];      // fill in what each moment carries over from the one before
  for (const c of all) { let was = {}; c.keys = [[0, {}], ...c.keys.map(([u, q]) => { const n = { ...q }; for (const s of ['h', 'f']) if (s in n) { const v = n[s]; n[s + 'L'] ??= v; n[s + 'R'] ??= v && [-v[0], v[1], v[2]]; delete n[s]; } was = { ...was, ...n }; return [u, was]; }), [1, {}]]; c.parts = [...new Set([...Object.keys(was), ...(c.wave || []).map(w => w[0])])]; } }

/* ---- who to be rude to. Today that is anyone else in your room. When there are more racers, add them to this list. ---- */
const RIVALS = [() => [...net.ghosts.values()].filter(g => g.buf.length && g.root.visible).map(g => g.root.position), () => racers.length ? [me, ...racers.map(r => r.k)].filter(q => q !== k && !q.out) : []];
function nearestRival(range = 40) { let best = null, d = range; for (const f of RIVALS) for (const p of f()) { const q = Math.hypot(p.x - k.x, p.z - k.z, (p.y - k.y) * 2); if (q < d) { d = q; best = p; } } return best; }
const aimAt = p => p ? Math.round(wrap(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw) / DEG) : null;      // + is to the left
/* Somebody near: turn to them, arm out at them. Nobody near: held up high for all to see. */
function rudeness(u, aim) {
  const w = smooth(u / .14) * smooth((1 - u) / .14), jab = Math.sin(u * Math.PI * 10) * .04, a = aim === null ? 0 : clamp(aim * DEG, -2.5, 2.5), left = aim !== null && a > .15, sd = left ? 1 : -1, n = left ? 'hL' : 'hR', on = left ? [1, 0] : [0, 1];
  if (aim === null) return { w, p: { hR: [-.27, .98 + jab, .1], tor: [-.05, 0, .06], head: [-.12, 0, .1], finger: on } };
  const turn = clamp(a * .6, -1.05, 1.05), dir = a * .92, r = .42 + jab; return { w, p: { [n]: [sd * .16 * Math.cos(turn) + Math.sin(dir) * r, .8, -sd * .16 * Math.sin(turn) + Math.cos(dir) * r], tor: [0, turn, 0], head: [0, clamp(a - turn, -1.25, 1.25), 0], finger: on } };
}
/* ---- which clip an id stands for. The same short ids travel to other players. ---- */
function findClip(id, vehicle) { const [g, n] = id.split(':'); return g === 'I' ? IDLES[vehicle][n] : g === 'T' ? (n === 'left' ? BIRD : TAUNTS[vehicle][n]) : g === 'K' ? KICKS[vehicle][n] : g === 'M' ? MAD : g === 'O' ? (vehicle === 'buggy' ? CAGED : PANIC)[n] : null; }
const ACT_ID = /^(I:[01]|[TK]:(left|right)|T:down|M:0|O:(pit|water|lava))$/;
/* Lays the current clip over the pose the rider would have anyway. Changes from one to another are blended. */
function actPose(m, vehicle, pose, s, busy) {
  const now = s.now || 0, M = m.acting ||= { key: '', t0: 0, last: null, from: null }, S = [0, ...SEATS[vehicle].hips], put = (q, v) => v.map((n, i) => 'hips hL hR fL fR'.includes(q) ? n + S[i] : n);
  pose.wing ??= [0]; pose.finger ??= [0, 0]; pose.veh = [0, 0, 0];
  if (s.still > .01) { const w = smooth(s.still), R = RESTING[vehicle], b = Math.sin(now * .0019); for (const q in R) { const v = put(q, R[q]); pose[q] = pose[q].map((n, i) => lerp(n, v[i], w)); } pose.tor[0] += .016 * b * w; pose.hips[1] += .005 * b * w; pose.head[0] -= .01 * b * w; }      // standing still: settle down and breathe
  const c = !busy && s.act ? findClip(s.act.id, vehicle) : null, key = c ? s.act.id : '';
  if (key !== M.key) { M.key = key; M.from = M.last; M.t0 = now; }
  if (c) {
    const u = clamp(s.act.u, 0, 1);
    if (c === BIRD) { const { w, p } = rudeness(u, s.act.aim ?? null); for (const q in p) { const v = put(q, p[q]); pose[q] = pose[q].map((n, i) => lerp(n, v[i], w)); } }
    else {
      let i = 1; while (i < c.keys.length - 1 && u > c.keys[i][0]) i++; const [u0, a] = c.keys[i - 1], [u1, b] = c.keys[i], t = smooth((u - u0) / (u1 - u0));
      for (const q of c.parts) { const live = pose[q], x = a[q] ? put(q, a[q]) : live, y = b[q] ? put(q, b[q]) : live; pose[q] = live.map((_, j) => lerp(x[j], y[j], t)); }
      for (const [q, ax, amp, n, from, to, ph = 0] of c.wave || []) { const e = smooth((u - from) / .06) * smooth((to - u) / .06); if (e <= 0) continue; const x = Math.sin((u * Math.abs(n) * (n < 0 ? .5 : 1) + ph * (n < 0 ? .5 : 1)) * Math.PI * 2); pose[q][ax] += amp * e * (n < 0 ? Math.abs(x) : x); }
    }
  }
  if (M.from) { const w = smooth((now - M.t0) / 190); if (w >= 1 || now < M.t0) M.from = null; else for (const q of [...PARTS, 'veh']) if (M.from[q]) pose[q] = pose[q].map((n, i) => lerp(M.from[q][i], n, w)); }
  M.last = {}; for (const q of [...PARTS, 'veh']) M.last[q] = [...pose[q]];
  const [x, y, z] = pose.veh; delete pose.veh; return [x, y, z];
}
/* ---- deciding what to do. Runs 60 times a second beside the physics ---- */
let idleT = 0, idleWait = 150, idleWas = -1;
const dareTo = dir => startAct('T:' + dir, (dir === 'left' ? BIRD : TAUNTS[vid][dir]).dur);
function startAct(id, dur) { k.act = { id, t: 0, dur }; }
function stepActs(inp) {
  const c = k.act, still = k.grounded && !k.down && Math.abs(k.speed) < 1.5 && !k.spin && !k.out && !k.trick, waiting = still && !inp.accel && !inp.brake && !inp.drift && Math.abs(inp.stick || 0) < .3 && !(k.revving > 0);
  if (c) {
    const g = c.id[0], off = k.trick || k.out || k.glide || (!k.grounded && k.air > 14);
    if (off || (g === 'T' && (k.drift || k.wheelie || k.spin || k.wob)) || (g === 'I' && !waiting) || ++c.t >= c.dur) { k.act = null; idleT = 0; idleWait = 90 + Math.random() * 150; }
  }
  if (k.oiled && k.spin && k.act?.id !== 'M:0') startAct('M:0', MAD.dur);
  if (mode !== 'title' && mode !== 'pause' && ['left', 'right', 'down'].includes(inp.trick) && k.grounded && !k.out && !k.spin && !k.wob && !k.drift && !k.wheelie && !k.wheelieWait && !canTrick() && !k.pipe && k.wall < .15 && !k.down && !(k.act && /[TMK]/.test(k.act.id[0]) && k.act.t < k.act.dur * .7)) {
    const t = inp.trick === 'left' ? BIRD : TAUNTS[vid][inp.trick]; startAct('T:' + inp.trick, t.dur); k.cheer = null; note(t.name, '#fff8e8');
  }
  if (k.act?.id === 'T:left') k.act.aim = aimAt(nearestRival());
  if (!waiting) { idleT = 0; idleWait = 150; }
  else if (!k.act && !k.cheer && ++idleT > idleWait) { const l = IDLES[vid], n = idleWas < 0 ? Math.random() * l.length | 0 : (idleWas + 1) % l.length; idleWas = n; startAct('I:' + n, l[n].dur); }
}
const actNow = al => k.out ? { id: 'O:' + k.out, u: Math.min(1, (k.outT + al) / P.outT) } : k.act ? { id: k.act.id, u: Math.min(1, (k.act.t + al) / k.act.dur), aim: k.act.aim ?? null } : null;
const actRev = () => { const c = k.act && findClip(k.act.id, vid); return !!c?.rev && c.rev.some(([a, b]) => { const u = k.act.t / k.act.dur; return u > a && u < b; }); };
