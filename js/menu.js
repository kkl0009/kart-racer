'use strict';
/* ================================================================
   MENU BY CONTROLLER  D-pad or left stick moves a highlight round the
   panel, A presses, B goes back, the bumpers jump between sections,
   the right stick scrolls. The arrow keys do the same as the D-pad.
   ================================================================ */
let navAt = null, navBox = null, navHeld = null, navNext = 0, navUsed = false;
const panel = () => !$('tune').hidden && mode !== 'title' ? $('tune') : mode === 'title' ? $('s-' + FRONT.at) : mode === 'pause' ? TRIAL.ending ? $('ended') : $('pause') : mode === 'show' && SHOW.phase === 'results' ? $('results') : null;
const navList = p => [...p.querySelectorAll('button, input, summary')].filter(e => !e.disabled && e.type !== 'color' && e.type !== 'text' && !(e.tagName === 'INPUT' && e.type !== 'range') && e.offsetParent !== null);
function navTo(e, p, quick) {
  document.querySelectorAll('.nav').forEach(q => q !== e && q.classList.remove('nav')); navAt = e; if (!e) return; e.classList.add('nav');
  const r = e.getBoundingClientRect(), b = p.getBoundingClientRect(), room = Math.min(150, b.height * .25); let d = 0; if (r.top < b.top + room) d = r.top - b.top - room; else if (r.bottom > b.bottom - room) d = r.bottom - b.bottom + room;
  if (d) { if (Math.abs(d) > 1200 || quick || calm) p.scrollTop += d; else p.scrollBy({ top: d, behavior: 'smooth' }); } navBox = { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 + p.scrollTop };
}
const boxOf = (e, p) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + p.scrollTop, b: r.bottom + p.scrollTop, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 + p.scrollTop }; };
function navHere(p) {                                       // the highlighted control, found again if the panel has been redrawn since
  if (navAt && navAt.isConnected && p.contains(navAt) && navAt.offsetParent !== null) return navAt; const l = navList(p); if (!l.length) return null;
  if (!navBox || !navAt) return null; let best = null, d = 1e9; for (const e of l) { const b = boxOf(e, p), q = Math.hypot(b.x - navBox.x, b.y - navBox.y); if (q < d) { d = q; best = e; } } if (best) navTo(best, p, true); return best;
}
function navMove(p, dx, dy) {
  const l = navList(p), from = navHere(p); if (!from) { navTo(p.querySelector('button.go') || l[0], p); return; } const a = boxOf(from, p);
  if (dx && from.type === 'range') { const st = +from.step || 1; from.value = +from.value + dx * st * (st >= (from.max - from.min) / 30 ? 1 : Math.max(1, Math.round((from.max - from.min) / 40 / st))); from.dispatchEvent(new Event('input', { bubbles: true })); from.dispatchEvent(new Event('change', { bubbles: true })); return; }
  let best = null, score = 1e9; for (const e of l) { if (e === from) continue; const b = boxOf(e, p); let q;
    if (dx) { const lap = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (lap < 4 || (b.x - a.x) * dx < 4) continue; q = (b.x - a.x) * dx; }
    else { const gap = dy > 0 ? b.t - a.b : a.t - b.b; if (gap < -6) continue; const off = Math.max(0, Math.max(b.l - a.x, a.x - b.r)); q = gap + off * .35 + Math.abs(b.x - a.x) * .02; }
    if (q < score) { score = q; best = e; } }
  if (best) { navTo(best, p); sfx('nav'); }
}
function navJump(p, d) {                                    // to the first control of the next or previous section
  const l = navList(p), heads = [...p.querySelectorAll('.rowname, h2, h3')].filter(e => e.offsetParent !== null), from = navHere(p), y = from ? boxOf(from, p).y : -1e9, firsts = [l[0], ...heads.map(h => l.find(e => h.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING))].filter((e, i, q) => e && q.indexOf(e) === i);
  const pick = d > 0 ? firsts.find(e => boxOf(e, p).y > y + 12) : firsts.filter(e => boxOf(e, p).y < y - 12).pop(); if (pick) { navTo(pick, p); sfx('nav'); }
}
function navBack() { if (!$('tune').hidden) { toggleTune(); return; } if (mode === 'pause') TRIAL.ending ? stayOn() : setMode(resumeTo); else if (mode === 'title') frBack(); else if (mode === 'show' && $('resmore').dataset.to === 'times') drawResults('times'); }
/* Called every frame while a menu is up. Everything the controller presses is used up here, so nothing leaks into the race. */
function stepMenu(inp, now) {
  const p = panel(), n = inp.nav; if (!p) return; document.body.classList.toggle('padded', inp.pad && navUsed || inp.pad);
  if (mode === 'title') { if (FRONT.at === 'press' && (n.a || n.start)) { frPress(); n.a = n.start = false; } if (FRONT.at === 'riders') { stepRiders(inp, now); for (const h of HITS) inp[h] = false; inp.trick = null; return; } }
  if (inp.pad && !navHere(p) && !document.activeElement?.matches?.('input[type=text], .net input')) navTo(p.querySelector('button.go') || navList(p)[0], p, true);
  const dir = n.x ? (n.x > 0 ? 'r' : 'l') : n.y ? (n.y > 0 ? 'd' : 'u') : null;
  if (!dir) navHeld = null; else if (dir !== navHeld || now > navNext) { navNext = now + (dir !== navHeld ? 360 : navAt?.type === 'range' ? 60 : 105); navHeld = dir; navUsed = true; navMove(p, dir === 'r' ? 1 : dir === 'l' ? -1 : 0, dir === 'd' ? 1 : dir === 'u' ? -1 : 0); }
  if (n.scroll) p.scrollTop += n.scroll * 16; if (n.lb) navJump(p, -1); if (n.rb) navJump(p, 1);
  const was = mode; if (n.a) { const e = navHere(p); if (e && e.type !== 'range') { wakeAudio(); sfx('pick'); e.click(); const q = panel(); if (q === p) navHere(q); } } else if (n.b) navBack();
  if (n.start && mode === was) { wakeAudio(); if (mode === 'title') { if (FRONT.at === 'press') frPress(); else { const e = navHere(p) || p.querySelector('button.go'); if (e && e.type !== 'range') e.click(); } } else if (mode === 'pause') setMode(resumeTo); }
  for (const h of HITS) if (h !== 'songHit' && !(h === 'confirm' && !navUsed)) inp[h] = false; inp.trick = null; if (mode !== was) { navTo(null); navBox = null; inp.accel = inp.brake = inp.drift = inp.cell = false; }
}
