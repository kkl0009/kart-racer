'use strict';
/* ================================================================
   COMBOS  string moves together and the score multiplies. In every mode.
   A move is a trick you landed, a drift, a wheelie, a stretch of nitrous,
   a drift boost or a kick that connects. Each one adds its points to the
   chain and lifts the multiplier. After the last move a short fuse burns:
   do something else before it is gone, or the chain is paid out.
   The same move over and over is worth less each time, both in points
   and in multiplier, so variety is what makes a big one. A drift, a wheelie
   or a burn also earns less the longer it lasts, and after about five
   seconds nothing at all: it only keeps the chain alive.
   Crash and you only keep the plain points, without the multiplier.
   A chain that pays also puts nitrous in your tank, except in Time Trial,
   where everyone's laps have to stay alike.
   k.chain belongs to whoever is k, so CPU riders and split screen players
   have theirs too.
   ================================================================ */
const CHAIN = { fuse: 130, top: 10, hold: 30, dry: 270 }, RATE = { drift: 1, wheelie: 1, nitro: .8 }, FLOW = { drift: 'Drift', wheelie: 'Wheelie', nitro: 'Nitrous' };      // fuse and hold in frames, rate in points a frame
const SAY_WON = [[20000, 'Legendary'], [10000, 'Unreal'], [5000, 'Insane'], [2500, 'Rowdy'], [1000, 'Sick'], [400, 'Nice'], [0, 'Landed']], comboCol = m => m >= 8 ? '#ffffff' : m >= 6 ? '#b58cff' : m >= 4.5 ? SPRAY.pink : m >= 3 ? SPRAY.orange : m >= 2 ? SPRAY.yellow : m > 1 ? SPRAY.cyan : SPRAY.acid;
const worthOf = q => Math.round(q.pts * q.mult / 10) * 10;
/* a move joins the chain */
function link(id, pts, say) {
  if (k.stat?.done) return; const q = k.chain ||= { pts: 0, mult: 1, hits: 0, left: 0, seen: {}, say: '', pop: 0, t: 0 }, n = q.seen[id] || 0; q.seen[id] = n + 1;
  q.pts += pts * Math.max(.2, .75 ** n); if (q.hits) q.mult = Math.min(CHAIN.top, q.mult + Math.max(.05, .5 * .6 ** n)); q.hits++; q.left = CHAIN.fuse; q.say = say; q.pop = 14; if (q.hits > 1 && !quiet) sfx('link', q.hits);
}
/* once a step: moves that last, the fuse, and what breaks it */
function stepChain() {
  const f = k.flow ||= { drift: 0, wheelie: 0, nitro: 0 }, on = { drift: k.drift && k.grounded && k.speed > 20, wheelie: k.wheelie > 0 && k.grounded, nitro: k.boost.nitro > 0 && k.speed > 20 }; if (k.wonT) k.wonT--;
  if (k.out || k.down || k.wob || k.spin) { for (const m in f) f[m] = 0; dropChain(); return; }
  for (const m in RATE) { if (!on[m]) { if (f[m] && !(m === 'nitro' && f[m] < 0)) f[m] = 0; continue; } if (++f[m] === CHAIN.hold) link(m, CHAIN.hold * RATE[m], FLOW[m]); else if (f[m] > CHAIN.hold && k.chain && !k.stat?.done) { const fade = Math.max(0, 1 - (f[m] - CHAIN.hold) / CHAIN.dry); k.chain.pts += RATE[m] * fade * Math.max(.2, .75 ** ((k.chain.seen[m] || 1) - 1)); k.chain.left = CHAIN.fuse; k.chain.dry = fade ? 0 : 2; } else if (f[m] > CHAIN.hold && !k.chain) f[m] = 0; }
  const q = k.chain; if (!q) return; q.t++; if (q.pop) q.pop--; if (q.dry) q.dry--; if (!k.grounded && (k.launch || k.trick || k.glide || k.pipe)) return;      // the fuse waits while you are in the air
  if (--q.left <= 0) payChain();
}
function addScore(n) { if (!quiet) score += n; if (k.stat && !k.stat.done) { k.stat.score += n; k.stat.combo = Math.max(k.stat.combo || 0, n); } }
function payChain() {
  const q = k.chain; if (!q) return; k.chain = null; const won = worthOf(q); if (!won) return; addScore(won); let gas = 0; if (q.hits > 1 && !TRIAL.on) { gas = Math.min(40, 4 + won / 110, 100 - k.nos); k.nos = Math.min(100, k.nos + gas); }
  k.won = { t: q.hits > 1 ? SAY_WON.find(s => won >= s[0])[1] : '', n: won, gas: Math.round(gas), ok: true }; k.wonT = 110; if (q.hits > 1 && !quiet) { sfx('paid', won); if (gas > 1) sfx('bottle', 1); }
}
function dropChain() { const q = k.chain; if (!q) return; k.chain = null; const won = Math.round(q.pts / 10) * 10; addScore(won); k.won = { t: q.hits > 1 ? 'Combo lost' : '', n: won, gas: 0, ok: q.hits < 2 }; k.wonT = 90; }
const noChain = q => { q.chain = q.won = null; q.wonT = 0; q.flow = null; };
/* ---- how it looks: u is a hundredth of the view's height, x the middle, y the bottom ---- */
function paintCombo(c, x, y, u, q = k) {
  const ch = q.chain, now = performance.now(), ink1 = (t, X, Y, s, col, font, al = 'center') => inked(c, t, X, Y, s * u, col, font, al);
  if (!ch) {
    const w = q.won; if (!w || !q.wonT) return false; const age = (w.ok ? 110 : 90) - q.wonT, rise = calm ? 0 : Math.min(1, age / 12), fade = Math.min(1, q.wonT / 18); c.save(); c.globalAlpha = fade; c.translate(x, y - 8 * u - 2.5 * u * rise); if (!calm) c.scale(1.35 - .35 * rise, 1.35 - .35 * rise); c.rotate(-.03);
    if (w.t) ink1(w.t, 0, -5.6 * u, w.ok ? 6.4 : 5, w.ok ? '#ffc21a' : '#ff5a4a', MARK); ink1('+' + w.n.toLocaleString('en-US'), 0, 1.6 * u, w.ok && w.t ? 7 : 5, w.ok ? SPRAY.acid : BONE, FAT); if (w.gas > 1) ink1(`+${w.gas}% nitro`, 0, 7 * u, 3.6, '#7ff0ff', MARK); c.restore(); return true;
  }
  const m = ch.mult, col = comboCol(m), hot = clamp((m - 1) / 5, 0, 1), pop = calm ? 0 : ch.pop / 14, j = calm ? 0 : hot * hot * .35 * u, left = clamp(ch.left / CHAIN.fuse, 0, 1); c.save(); c.translate(x + Math.sin(now * .05) * j, y - 9 * u + Math.cos(now * .063) * j); c.rotate(-.025);
  if (hot > .15) { mist(c, -14 * u, -1 * u, (10 + 9 * hot + 3 * pop) * u, col, .25 + .35 * hot); }
  /* the burst behind the multiplier grows a spike for every move */
  if (ch.hits > 1) { const n = Math.min(26, 8 + ch.hits), R = (6.2 + 2.4 * hot + 1.8 * pop) * u; c.save(); c.translate(-18 * u, 0); c.rotate(calm ? 0 : now * .0004 * (1 + hot * 2)); c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? R * .74 : R * 1.08; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = INK; c.fill(); c.lineWidth = .7 * u; c.strokeStyle = col; c.stroke(); c.restore(); ink1('×' + (m >= 9.95 ? '10' : m.toFixed(1)), -18 * u, .2 * u, 5 + .9 * hot + 1.3 * pop, col, FAT); }
  const X = ch.hits > 1 ? -7 * u : -10 * u; ink1(Math.round(ch.pts).toLocaleString('en-US'), X, .2 * u, 7, BONE, FAT, 'left'); inked(c, (ch.dry ? 'Mix it up!' : ch.say) + (ch.hits > 1 ? `   ${ch.hits} moves` : ''), X, -6 * u, 4 * u, col, MARK, 'left', 36 * u);
  const W = 24 * u, yy = 5.8 * u; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.7 * u; c.beginPath(); c.moveTo(X, yy); c.lineTo(X + W, yy); c.stroke(); if (left > .02) { c.strokeStyle = left < .3 && now % 240 < 120 ? '#ff5a4a' : col; c.lineWidth = 1.4 * u; c.beginPath(); c.moveTo(X, yy); c.lineTo(X + W * left, yy); c.stroke(); } c.restore(); return true;
}
let comboOn = false;
function drawCombo() {                                      // the whole screen's own sheet. Split screen paints it with the other dials
  const e = $('combo'), on = mode === 'race' && !TRIAL.watch && !!(k.chain || k.wonT); if (!on && !comboOn) return; const c = e.getContext('2d'); c.clearRect(0, 0, e.width, e.height); comboOn = on; if (on) { c.lineJoin = 'round'; paintCombo(c, e.width / 2, e.height, 10); }
}
