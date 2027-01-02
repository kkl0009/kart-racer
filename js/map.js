'use strict';
/* ================================================================
   THE MAP  the whole loop from above, with everyone on it. You are the
   arrow, extra players are arrows in their own colours, everybody else
   is a dot in the colour of their name tag. The striped mark is the line.
   ================================================================ */
const MAP = (() => { const l = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let s = 0; s < N; s += 7) { const p = place(s, 0), x = -p.x, y = -p.z; l.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const turn = y1 - y0 > x1 - x0; return { l, turn, x0, x1, y0, y1 }; })();      // seen from above with +z up the page, x runs right to left
function drawMap(c, x, y, w, h, bare) {
  const { l, turn, x0, x1, y0, y1 } = MAP, bw = turn ? y1 - y0 : x1 - x0, bh = turn ? x1 - x0 : y1 - y0, k1 = Math.min(w * .88 / bw, h * .86 / bh), at1 = (a, b) => { const u = a - (x0 + x1) / 2, v = b - (y0 + y1) / 2; return turn ? [x + w / 2 - v * k1, y + h / 2 + u * k1] : [x + w / 2 + u * k1, y + h / 2 + v * k1]; }, pt = q => at1(-q.x, -q.z), u = Math.min(w, h * 1.5) / 100;
  c.save(); c.lineJoin = c.lineCap = 'round'; c.beginPath(); l.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...at1(...q))); c.closePath(); c.strokeStyle = '#141217e0'; c.lineWidth = 9.5 * u; c.stroke(); c.strokeStyle = '#f4eee0'; c.lineWidth = 5 * u; c.stroke(); c.strokeStyle = '#4a4653'; c.lineWidth = 3.4 * u; c.stroke();
  { const a = pt(place(0, -HALF * 1.8)), b = pt(place(0, HALF * 1.8)); c.strokeStyle = INK; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1.8 * u; c.stroke(); }
  const dot = (q, col, r, faint) => { const [a, b] = pt(q); c.globalAlpha = faint ? .45 : 1; c.fillStyle = INK; c.beginPath(); c.arc(a, b, (r + 1.1) * u, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(a, b, r * u, 0, 7); c.fill(); c.globalAlpha = 1; };
  const arrow = (q, col) => { const [a, b] = pt(q), f = pt({ x: q.x + Math.sin(q.yaw) * 5, z: q.z + Math.cos(q.yaw) * 5 }); c.save(); c.translate(a, b); c.rotate(Math.atan2(f[1] - b, f[0] - a)); c.beginPath(); c.moveTo(5.6 * u, 0); c.lineTo(-3.8 * u, 4 * u); c.lineTo(-1.8 * u, 0); c.lineTo(-3.8 * u, -4 * u); c.closePath(); c.strokeStyle = INK; c.lineWidth = 2.6 * u; c.stroke(); c.fillStyle = col; c.fill(); c.restore(); };
  if (BT.on && BT.kind === 'bomb') for (const b of BOXES) if (b.back <= frame) { const [a, e] = pt(b); c.fillStyle = '#ff6ab0'; c.fillRect(a - u, e - u, 2 * u, 2 * u); }
  const redQ = q => BT.on && isIt(slotOf(q)), beat = 1 + .25 * Math.sin(performance.now() * .01); for (const r of racers) if (!r.mate && r.cur && !r.k.gone) dot(r.k, redQ(r.k) ? '#ff2a12' : r.c.suit[0] === '#262b2e' ? '#8d95a3' : r.c.suit[0], redQ(r.k) ? 3.2 * beat : 2.5);
  for (const g of net.ghosts.values()) { const q = rivals.get(g.peer), b = g.buf.at(-1); if ((q || b) && !q?.gone) dot(q || b, q && redQ(q) ? '#ff2a12' : g.color, q && redQ(q) ? 3.6 * beat : 3, !q); }
  if (TRIAL.on && TRIAL.spot && !TRIAL.watch) { c.globalAlpha = .75; arrow(TRIAL.spot, SPRAY.yellow); c.globalAlpha = 1; dot(TRIAL.spot, BONE, 1); } if (TRIAL.on) for (const r of mates()) if (r.ghost?.spot) { c.globalAlpha = .55; arrow(r.ghost.spot, SEAT_COL[r.c.seat]); c.globalAlpha = 1; dot(r.ghost.spot, BONE, 1); }
  for (const r of mates()) if (r.cur && !r.k.gone) arrow(r.k, redQ(r.k) ? '#ff2a12' : SEAT_COL[r.c.seat]); if (!(BT.on && me.gone)) arrow(TRIAL.watch ? TRIAL.watch.k : me, TRIAL.watch ? SPRAY.yellow : redQ(me) ? '#ff2a12' : SEAT_COL[0]); c.restore();
}
let mapN = 0;
function stepMap() { const e = $('map'), on = !splitOn(); if (e.hidden === on) e.hidden = !on; if (!on || ++mapN % 2) return; const c = e.getContext('2d'); c.clearRect(0, 0, e.width, e.height); drawMap(c, 0, 0, e.width, e.height); }
