'use strict';
/* Tricks. Groups: A = button 1, B = button 2, AB = both, each with four directions.
   h, f = both hands, both feet (mirrored); hL, hR, fL, fR = one side. Left out = stays on the controls.
   veh = how far the vehicle is thrown (pitch, yaw, roll), spin = full turns, free = it spins under the rider. */
const COMBO = { A: [22, 1], B: [30, 2], AB: [42, 4] };       // frames needed, points
const HALFPI = Math.PI / 2;
const TRICKS = {
  kart: {                                                   // clambers around the cockpit, spins the kart like a tray
    A: {
      up: { name: 'Sunroof', hips: [0, 1.12, -.26], tor: [0, 0, 0], head: [-.3, 0, 0], h: [.42, 2.2, -.2], f: [.15, .42, -.22] },
      down: { name: 'Deck Chair', hips: [0, .92, -.3], tor: [-.62, 0, 0], head: [.4, 0, 0], h: [.42, 1.3, -.75], f: [.17, 1.12, .5] },
      left: { name: 'Drive-By', hips: [.3, .66, -.2], tor: [.1, 0, -.95], head: [0, 0, .5], hL: [1.25, 1.35, .1], fL: [.95, .5, .15] },
      right: { name: 'Side Saddle', hips: [-.5, .68, -.05], tor: [0, -.9, .15], head: [0, -.3, 0], hR: [-.95, 1.55, -.1], hL: [-.25, .72, -.5], fL: [-1.12, .5, .32], fR: [-1.2, .62, .02] },
    },
    B: {
      up: { name: 'Bonnet Surf', hips: [0, 1.18, .5], tor: [.25, 0, 0], head: [-.1, 0, 0], h: [.78, 1.6, .5], fL: [.2, .56, .82], fR: [-.2, .56, .42] },
      down: { name: 'Lookout', via: [{ hips: [0, 1.36, -.36], f: [.14, .98, -.28] }], hips: [0, 1.62, -.72], tor: [.05, .35, 0], head: [.1, .5, 0], hL: [.16, 2.36, -.4], hR: [-.36, 1.62, -.7], f: [.14, .86, -.72] },
      left: { name: 'Lazy Susan', spin: [0, 1, 0], hips: [0, .62, -.24], tor: [-.15, 0, 0], h: [.72, 1.55, -.1], f: [.5, .92, .45] },
      right: { name: 'Tea Tray', spin: [0, 0, 1], free: true, hips: [0, 1.95, -.2], tor: [.35, 0, 0], h: [.6, 2.25, .3], f: [.3, 1.55, .1] },
    },
    AB: {
      up: { name: 'Kite Tail', via: [{ hips: [0, 1.32, -.5], tor: [.5, 0, 0], h: [.3, 1.2, .1], f: [.15, 1.0, -.55] }], veh: [-.35, 0, 0], hips: [0, 1.4, -1.12], tor: [1.35, 0, 0], head: [-.9, 0, 0], h: [.2, .95, -.45], f: [.16, 1.55, -2.0] },
      down: { name: 'Paperweight', hips: [0, 1.86, .3], tor: [Math.PI - .12, 0, 0], head: [-.4, 0, 0], h: [.17, .8, .3], f: [.42, 2.66, .2] },
      left: { name: 'Spin Cycle', spin: [0, 2, 0], hips: [0, 1.0, -.25], tor: [0, 0, 0], h: [.76, 1.9, -.25], f: [.62, .72, .3] },
      right: { name: 'Pancake', spin: [1, 0, 0], free: true, hips: [0, 2.2, -.25], tor: [.2, 0, 0], head: [.6, 0, 0], h: [.5, 2.0, .35], f: [.55, 2.1, .55] },
    },
  },
  bike: {                                                   // long, stretched shapes, and the bike thrown flat
    A: {
      up: { name: 'Proud Post', hips: [0, 1.28, -.3], tor: [-.12, 0, 0], head: [-.25, 0, 0], h: [.46, 2.3, -.3] },
      down: { name: 'Tail Perch', hips: [0, 1.16, -.86], tor: [-.45, 0, 0], head: [.2, 0, 0], h: [.42, 1.28, -1.28], f: [.24, 1.1, -.08] },
      left: { name: 'Wave Off', hips: [.12, 1.12, -.4], tor: [.3, 0, -.45], hL: [.98, 1.9, -.1], fL: [.98, 1.0, -.5] },
      right: { name: 'Bench Seat', via: [{ hips: [-.03, 1.26, -.42], fL: [.02, 1.22, .22] }], hips: [-.12, 1.1, -.42], tor: [.3, -.55, 0], fL: [-.66, .92, .16], fR: [-.86, .86, -.2] },
    },
    B: {
      up: { name: 'Long Reach', hips: [0, 1.42, -.42], tor: [1.35, 0, 0], head: [-1.0, 0, 0], f: [.14, 1.6, -1.26] },
      down: { name: 'Folded Page', veh: [-.5, 0, 0], hips: [0, 1.22, -.5], tor: [1.05, 0, 0], head: [-.5, 0, 0], f: [.3, 1.24, .36] },
      left: { name: 'Flat Pack', veh: [0, .35, -1.3], hips: [.06, 1.22, -.4], tor: [.5, 0, .75], head: [-.3, 0, .5], fR: [-.46, .74, -.42] },
      right: { name: 'Crosswind', veh: [.1, -1.05, .65], hips: [-.04, 1.18, -.44], tor: [.45, .8, -.45], head: [-.3, .5, 0], fL: [.62, .82, -.55], fR: [-.44, .7, -.42] },
    },
    AB: {
      up: { name: 'Paper Plane', hips: [0, 1.72, -.45], tor: [1.45, 0, 0], head: [-1.1, 0, 0], h: [.85, 1.8, -.25], f: [.12, 1.8, -1.3] },
      down: { name: 'Page Turner', spin: [-1, 0, 0], hips: [0, 1.36, -.5], tor: [1.25, 0, 0], head: [-.8, 0, 0], f: [.5, 1.6, -1.15] },
      left: { name: 'Compass', spin: [0, 1, 0], free: true, hips: [0, 1.9, -.2], tor: [.15, 0, 0], h: [.7, 2.2, 0], f: [.55, 1.45, .3] },
      right: { name: 'Corkscrew', spin: [0, 0, 1], hips: [0, 1.18, -.38], tor: [.55, 0, 0], hR: [-.75, 1.95, -.1], f: [.66, 1.1, -.75] },
    },
  },
  trike: {                                                  // old school: swagger, hood rides and a lot of holding on
    A: {
      up: { name: 'High Rise', hips: [0, 1.36, -.42], tor: [-.1, 0, 0], head: [-.2, 0, 0], h: [.62, 2.2, -.3], f: [.2, .99, -.5] },
      down: { name: 'Armchair', hips: [0, 1.12, -.72], tor: [-.8, 0, 0], head: [.45, 0, 0], h: [.5, 1.34, -1.1], f: [.3, 1.2, .25] },
      left: { name: 'Mailbox', hips: [.16, 1.24, -.34], tor: [.1, .3, -.55], head: [0, 0, .4], hL: [1.02, 1.7, .1], fL: [1.0, 1.06, -.3], fR: [-.38, .92, -.2] },
      right: { name: 'Porch Swing', via: [{ hips: [-.1, 1.3, -.32], fL: [.0, 1.3, .15] }], hips: [-.3, 1.14, -.3], tor: [.05, -.8, .1], head: [0, -.2, 0], hL: [-.1, 1.06, -.72], fL: [-.92, .9, .3], fR: [-1.0, .92, -.05] },
    },
    B: {
      up: { name: 'Flagpole', veh: [-.25, 0, 0], hips: [0, 1.5, -.72], tor: [1.4, 0, 0], head: [-1.0, 0, 0], f: [.12, 1.62, -1.58] },
      down: { name: 'Lamp Rider', hips: [0, 1.5, .72], tor: [-.15, 0, 0], h: [.5, 1.62, .3], f: [.24, .86, 1.0] },
      left: { name: 'Barn Swing', veh: [-.4, .95, .35], hips: [.06, 1.14, -.36], tor: [.35, -.5, .1], hL: [.92, 1.95, -.05], fL: [.7, .8, -.5] },
      right: { name: 'Tightrope', via: [{ hips: [.2, 1.3, -.32], fR: [-.2, 1.1, -.08] }], veh: [0, 0, .95], hips: [.4, 1.18, -.3], tor: [.15, 0, -.8], head: [0, 0, .55], hL: [1.05, 1.9, -.2], fL: [.8, .7, -.1], fR: [.12, 1.05, -.1] },
    },
    AB: {
      up: { name: 'Windsock', hips: [0, 1.62, -1.3], tor: [1.4, 0, 0], head: [-1.0, 0, 0], h: [.24, 1.0, -.95], f: [.3, 1.85, -2.14] },
      down: { name: 'Tumble Dry', spin: [-1, 0, 0], hips: [0, 1.24, -.4], tor: [.3, 0, 0], h: [.66, 2.0, -.35], f: [.75, 1.15, .1] },
      left: { name: 'Weathervane', spin: [0, 1, 0], free: true, hips: [0, 1.95, -.2], tor: [.1, 0, 0], hL: [.75, 2.6, -.1], hR: [-.4, 1.95, .05], f: [.5, 1.6, .1] },
      right: { name: 'Barber Pole', spin: [0, 0, 1], hips: [0, 1.2, -.34], tor: [.9, 0, 0], head: [-.6, 0, 0], f: [.35, 1.5, -1.1] },
    },
  },
  buggy: {                                                  // out through the roof and back before the ground arrives
    A: {
      up: { name: 'Skylight', via: 1, hips: [0, 1.4, -.2], tor: [0, 0, 0], head: [-.25, 0, 0], h: [.55, 2.55, -.15], f: [.14, .6, -.2] },
      down: { name: 'Sun Deck', hips: [0, 1.84, -.34], tor: [-.7, 0, 0], head: [.4, 0, 0], h: [.42, 1.72, -.72], f: [.2, 2.02, .48] },
      left: { name: 'Drive-Thru', via: [{ hips: [.13, .7, -.18], tor: [.05, 0, -.95], head: [0, 0, .5], hL: [.95, 1.3, .0], hR: [.42, .78, .0], fL: [.2, .42, .42], fR: [-.05, .42, .45] }, { hips: [.28, .92, -.2], tor: [.05, 0, -.95], head: [0, 0, .5], hL: [1.2, 1.45, .05], hR: [.46, .72, .02], fL: [.62, .9, -.04], fR: [.05, .45, .3] }], hips: [.42, 1.0, -.2], tor: [.05, 0, -.9], head: [0, 0, .5], hL: [1.36, 1.6, .15], hR: [.47, .7, .02], fL: [1.2, .86, -.14], fR: [.12, .5, .1] },
      right: { name: 'Side Step', via: [{ hips: [-.12, .74, -.18], tor: [0, 0, 1.0], head: [0, 0, -.5], hL: [-.5, 1.25, .02], hR: [-.95, 1.0, -.05], fL: [.12, .45, .4], fR: [-.1, .42, .32] }, { hips: [-.5, 1.06, -.22], tor: [0, 0, 1.05], head: [0, 0, -.5], hL: [-1.0, 1.9, -.05], hR: [-1.35, 1.35, -.1], fL: [.2, .98, -.08], fR: [-.05, .88, -.1] }], hips: [-.8, 1.34, -.2], tor: [0, -.4, .3], hL: [-.35, 2.2, -.1], hR: [-1.42, 2.0, -.1], fL: [-.54, .76, -.02], fR: [-1.2, .74, -.25] },
    },
    B: {
      up: { name: 'Dune Surf', via: [1, 2, 3, { hips: [0, 2.3, .62], tor: [.2, .2, 0], head: [0, 0, 0], h: [.7, 2.5, .6], fL: [.18, 1.98, .72], fR: [-.18, 1.95, .5] }], hips: [0, 1.38, .95], tor: [.15, .5, 0], head: [0, -.3, 0], h: [.82, 1.85, .9], fL: [.2, .7, 1.2], fR: [-.2, .8, .84] },
      down: { name: "Crow's Nest", hips: [0, 2.46, -.12], tor: [.05, .3, 0], head: [.1, .3, 0], hL: [.18, 3.15, .15], hR: [-.42, 2.45, -.1], f: [.37, 1.68, -.12] },
      left: { name: 'Merry-Go', spin: [0, 1, 0], hips: [0, 1.84, -.34], tor: [-.1, 0, 0], h: [.85, 2.6, -.3], f: [.5, 1.98, .3] },
      right: { name: 'Dice Roll', via: 0, spin: [0, 0, 1], hips: [0, .5, -.16], tor: [.02, 0, 0], h: [.33, 1.46, -.12] },
    },
    AB: {
      up: { name: 'Tow Rope', via: [1, 2, 3, { hips: [0, 2.15, -.85], tor: [1.0, 0, 0], head: [-.7, 0, 0], h: [.36, 1.75, -.5], f: [.16, 2.05, -1.5] }], veh: [-.3, 0, 0], hips: [0, 1.62, -1.62], tor: [1.4, 0, 0], head: [-1.0, 0, 0], h: [.36, 1.38, -.68], f: [.16, 1.75, -2.5] },
      down: { name: 'Chandelier', hips: [0, 2.72, -.12], tor: [Math.PI - .08, 0, 0], head: [-.4, 0, 0], h: [.36, 1.62, -.12], f: [.55, 3.45, -.2] },
      left: { name: 'Washing Machine', via: 1, spin: [0, 2, 0], hips: [0, 1.42, -.2], tor: [0, 0, 0], h: [.85, 2.3, -.2], f: [.14, .62, -.2] },
      right: { name: 'Beach Umbrella', spin: [0, 0, 1], free: true, hips: [0, 3.0, -.2], tor: [.15, 0, 0], h: [.72, 3.6, -.1], f: [.5, 2.45, .2] },
    },
  },
  pit: {                                                    // small bike, big gestures
    A: {
      up: { name: 'Tiptoes', hips: [0, 1.26, -.3], tor: [-.05, 0, 0], head: [-.2, 0, 0], h: [.4, 2.24, -.25], f: [.12, .82, -.3] },
      down: { name: 'Banana Seat', hips: [0, .98, -.62], tor: [-.7, 0, 0], head: [.4, 0, 0], h: [.45, 1.15, -1.0], f: [.28, 1.05, .22] },
      left: { name: 'Kickstand', hips: [.14, .98, -.3], tor: [.2, 0, -.5], hL: [.95, 1.7, -.1], fL: [.98, .62, -.15] },
      right: { name: 'Heel Click', hips: [0, .98, -.42], tor: [-.1, 0, 0], head: [.1, 0, 0], f: [.07, 1.36, .42] },
    },
    B: {
      up: { name: 'Pogo', hips: [0, 1.55, -.1], tor: [.55, 0, 0], head: [-.4, 0, 0], f: [.36, 1.0, -.25] },
      down: { name: 'Nose Pick', veh: [.75, 0, 0], hips: [0, 1.3, -.55], tor: [.75, 0, 0], head: [-.5, 0, 0], f: [.24, .98, -.85] },
      left: { name: 'Broom Sweep', spin: [0, 1, 0], free: true, hips: [0, 1.5, -.15], tor: [.6, 0, 0], head: [-.4, 0, 0], h: [.2, 1.2, .3], f: [.2, 1.28, -.75] },
      right: { name: 'Pocket Knife', veh: [0, .4, -1.45], hips: [-.1, 1.0, -.3], tor: [.55, 0, .6], head: [-.3, 0, -.4], fR: [-.8, .75, -.4] },
    },
    AB: {
      up: { name: 'Loose Change', hips: [0, 1.62, -.4], tor: [1.4, 0, 0], head: [-1.0, 0, 0], h: [.6, 1.6, .3], f: [.45, 1.75, -1.2] },
      down: { name: 'Yo-Yo', spin: [-2, 0, 0], hips: [0, 1.02, -.3], tor: [.5, 0, 0], head: [-.3, 0, 0] },
      left: { name: 'Coin Toss', spin: [0, 0, -2], hips: [0, .98, -.3], tor: [.7, 0, 0], head: [-.4, 0, 0], f: [.2, .6, -.5] },
      right: { name: 'Fidget', spin: [0, 2, 0], free: true, hips: [0, 1.75, -.15], tor: [.1, 0, 0], h: [.72, 2.3, 0], f: [.6, 1.4, .15] },
    },
  },
  quad: {                                                   // big, planted, rowdy: feet on fenders, hanging off the rack
    A: {
      up: { name: 'Barn Door', hips: [0, 1.42, -.2], tor: [0, 0, 0], h: [.82, 1.9, -.2], f: [.56, .98, -.5] },
      down: { name: 'Rack Nap', hips: [0, 1.14, -.62], tor: [-.95, 0, 0], head: [.5, 0, 0], h: [.36, 1.5, -1.2], f: [.24, 1.02, .24] },
      left: { name: 'Boot Out', hips: [.16, 1.24, -.3], tor: [.1, 0, -.5], fL: [1.08, 1.1, .0], hL: [.92, 1.8, -.35], fR: [-.42, .98, -.2] },
      right: { name: 'Gate Hop', via: [{ hips: [-.12, 1.32, -.28], fL: [.0, 1.3, .2] }], hips: [-.32, 1.3, -.25], tor: [.2, -.3, .3], fL: [-.52, 1.02, .3], fR: [-.98, .86, -.1], hR: [-.98, 1.85, -.4] },
    },
    B: {
      up: { name: 'Mud Flap', via: [{ hips: [0, 1.42, -.6], tor: [.7, 0, 0], h: [.3, 1.15, -.1], f: [.55, 1.05, -.7] }], veh: [-.3, 0, 0], hips: [0, 1.46, -1.3], tor: [1.35, 0, 0], head: [-.9, 0, 0], h: [.26, 1.05, -.72], f: [.42, 1.65, -2.1] },
      down: { name: 'Hood Ornament', via: [{ hips: [0, 1.62, -.1], f: [.55, 1.08, .1] }], hips: [0, 1.66, .5], tor: [.1, 0, 0], h: [.4, 1.7, .45], f: [.5, .92, .62] },
      left: { name: 'Haymaker', veh: [-.55, .85, .2], hips: [.05, 1.14, -.36], tor: [.4, -.6, .1], hL: [.9, 1.9, .1] },
      right: { name: 'Two-Wheeler', via: [{ hips: [.2, 1.26, -.28], fR: [-.22, 1.08, -.05] }], veh: [0, -.2, 1.05], hips: [.42, 1.12, -.25], tor: [.2, 0, -.85], head: [0, 0, .5], fL: [.72, .62, -.1], fR: [.1, 1.02, .1] },
    },
    AB: {
      up: { name: 'Wheelbarrow', via: [{ hips: [0, 1.7, .1], tor: [1.3, 0, 0], h: [.32, 1.2, .5], f: [.6, 1.35, -.45] }], hips: [0, 1.78, .98], tor: [Math.PI - .1, 0, 0], head: [-.4, 0, 0], h: [.25, .74, 1.0], f: [.6, 2.45, .85] },
      down: { name: 'Bucking Bale', spin: [-1, 0, 0], hips: [0, 1.3, -.42], tor: [-.5, 0, 0], hR: [-.65, 2.15, -.9], f: [.62, 1.12, .3] },
      left: { name: 'Roundabout', spin: [0, 1, 0], free: true, hips: [0, 2.0, -.2], tor: [.2, 0, 0], h: [.8, 2.35, .1], f: [.72, 1.65, .1] },
      right: { name: 'Hay Roller', spin: [0, 0, 1], hips: [0, 1.2, -.3], tor: [.2, 0, 0], h: [.72, 1.9, -.1], f: [.82, 1.1, -.2] },
    },
  },
};
for (const v of Object.values(TRICKS)) for (const g of Object.values(v)) for (const t of Object.values(g)) for (const q of ['h', 'f']) if (t[q]) { t[q + 'L'] ??= t[q]; t[q + 'R'] ??= [-t[q][0], t[q][1], t[q][2]]; }
/* The buggy's rider has a cage to get through, so moves there go by way of these poses: stand up under the roof opening,
   spring out with the legs straight, then tuck above it. via: how many of the three to use, or a list of its own. */
const VIA = { buggy: [
  { hips: [0, .97, -.2], tor: [-.02, 0, 0], head: [0, 0, 0], h: [.12, 2.02, -.12], f: [.13, .3, .02] },
  { hips: [0, 2.0, -.22], tor: [0, 0, 0], head: [0, 0, 0], h: [.36, 2.7, .05], f: [.12, 1.17, -.24] },
  { hips: [0, 2.42, -.16], tor: [.12, 0, 0], head: [0, 0, 0], h: [.42, 2.75, .2], f: [.16, 1.84, -.12] },
] };
for (const [v, set] of Object.entries(TRICKS)) for (const g of Object.values(set)) for (const t of Object.values(g)) { const w = t.via ?? (VIA[v] ? 3 : 0); t.path = Array.isArray(w) ? w.map(q => typeof q === 'number' ? VIA[v][q - 1] : q) : (VIA[v] || []).slice(0, w); }
for (const t of [...VIA.buggy, ...Object.values(TRICKS).flatMap(v => Object.values(v).flatMap(g => Object.values(g).flatMap(t => t.path)))]) for (const q of ['h', 'f']) if (t[q]) { t[q + 'L'] ??= t[q]; t[q + 'R'] ??= [-t[q][0], t[q][1], t[q][2]]; }
const along = (P, t) => { const n = P.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, x | 0), u = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((q, j) => { const m0 = i ? (c[j] - a[j]) / 2 : 0, m1 = i < n - 1 ? (d[j] - q) / 2 : 0, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * q + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * m1; }); };
/* Paraglider tricks: hanging under an open wing leaves both hands free. Same buttons as jump tricks.
   Heights are measured from where the rider sits, or from the roof for the buggy. whole = turns of wing and all,
   bank = how far everything leans, veh and spin = the vehicle alone, swinging from the risers. */
const GLIDE_SET = (y, z, hang, caged, deep = 0) => {
  const p = (x, b, c) => [x, y + b, z + c], g = q => [q, y + hang, z + .06], seated = caged ? { path: [] } : {}, stand = caged ? {} : { path: [{ hips: p(0, .62 + deep, -.26), tor: [.55, 0, 0], h: g(.29), f: p(.15, .16 + deep, -.34) }] };
  const T = {
    A: {
      up: { name: 'Caped Crusader', hips: p(0, .42, -.7), tor: [1.42, 0, 0], head: [-1.05, 0, 0], hL: g(.29), hR: p(-.12, .5, .55), f: p(.12, .5, -1.55), ...stand },
      down: { name: 'Hammock', hips: p(0, .16 + deep, .08), tor: [-1.1, 0, 0], head: [.6, 0, 0], h: p(.2, .62 + deep, -.62), f: p(.13, .5 + deep, .88) },
      left: { name: 'Postcard', hips: p(.12, .14, -.04), tor: [0, .2, -.45], head: [0, .3, .3], hL: p(.98, .82, .15), hR: g(-.29), fL: p(.92, .1, .2), fR: p(-.16, -.02, .36) },
      right: { name: 'Lotus', hips: p(0, .34, -.12), tor: [0, 0, 0], head: [.05, 0, 0], h: p(.44, .5, .26), fL: p(-.13, .24, .32), fR: p(.13, .3, .4) },
    },
    B: {
      up: { name: 'Bat Hang', hips: p(0, 1.06, -.1), tor: [Math.PI - .12, 0, 0], head: [-.35, 0, 0], h: p(.5, -.02, -.3), f: p(.27, 1.86, .0) },
      down: { name: 'Swing Set', veh: [-.75, 0, 0], ...(caged ? {} : { hips: p(0, .04, -.08), tor: [-.35, 0, 0], f: p(.2, .22, .8) }), ...seated },
      left: { name: 'Helicopter', spin: [0, 1, 0], ...(caged ? {} : { hL: p(.85, .72, 0), hR: p(-.85, .72, 0) }), ...seated },
      right: { name: 'Rotisserie', spin: [0, 0, 1], free: true, hips: p(0, 1.32, -.1), tor: [.05, 0, 0], h: [.29, y + 2.2, z + .06], f: p(.2, 1.16, .3), ...(deep ? stand : {}) },
    },
    AB: {
      up: { name: 'No Strings', hips: p(0, .95, -1.0), tor: [1.5, 0, 0], head: [-1.0, 0, 0], h: p(.82, 1.12, -.25), f: p(.5, 1.2, -1.8), ...stand },
      down: { name: 'Double Tumble', whole: [-2, 0, 0], ...(caged ? {} : { f: p(.2, -.05, .5) }), ...seated },
      left: { name: 'Corkscrew', whole: [0, 0, -2], ...seated },
      right: { name: 'Death Spiral', whole: [0, -2, 0], bank: [0, 0, 1.15], ...(caged ? {} : { hips: p(-.1, .1, -.05), tor: [0, 0, .4], hR: p(-.9, .7, .1) }), ...seated },
    },
  };
  for (const s of Object.values(T)) for (const t of Object.values(s)) { for (const q of t.path || []) for (const n of ['h', 'f']) if (q[n]) { q[n + 'L'] ??= q[n]; q[n + 'R'] ??= [-q[n][0], q[n][1], q[n][2]]; } t.path ??= caged ? VIA.buggy : []; for (const q of ['h', 'f']) if (t[q]) { t[q + 'L'] ??= t[q]; t[q + 'R'] ??= [-t[q][0], t[q][1], t[q][2]]; } }
  return T;
};
const GLIDES = Object.fromEntries(Object.entries(SEATS).map(([id, s]) => [id, id === 'buggy' ? GLIDE_SET(1.76, -.16, .68, true) : GLIDE_SET(...s.hips, .9, false, id === 'kart' ? .34 : 0)])), STUNTS = { up: 'Tumble', down: 'Loop', left: 'Barrel roll', right: 'Barrel roll' };
