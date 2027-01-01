'use strict';
let slow = 0, seen = 0; const STEP = 1000 / 60;
let acc = 0;
let pending = { trick: null, edges: {} };
const hit0 = { esc: false, go: false }, HITS = ['kickHit', 'driftHit', 'cellHit', 'recoverHit', 'lookHit', 'trickAHit', 'trickBHit', 'menu', 'again', 'redo', 'confirm', 'skyHit', 'hazHit', 'camReset', 'songHit'];
let oops = 0;
function loop(now) { requestAnimationFrame(loop); try { turn(now); } catch (e) { if (++oops < 6) console.error(e); if (oops < 20) mend(); } }      // one bad frame must not stop the game
function turn(now) {
  const dt = Math.min(100, now - t0 || 16); t0 = now; if (window.skidloopTest) return;
  acc += dt * hitPace(dt / 1000);
  slow += dt; if (++seen === 90) { if (slow / seen > 20 && res > .7) { res = Math.max(.7, res * .82); renderer.setPixelRatio(res); resize(); } slow = seen = 0; }   // drop resolution on slow devices
  hit0.esc = hit.has('Escape'); hit0.go = hit.has('Enter'); const inp = readInput();
  if (inp) {
    if (mode === 'show') { if (SHOW.phase !== 'results' && (inp.nav.a || inp.nav.start || hit0.go)) { skipShow(); inp.nav.a = inp.nav.start = false; } stepShow(dt / 1000); }
    if (mode === 'title' || mode === 'pause' || mode === 'show' && SHOW.phase === 'results') { const esc = hit0.esc; stepMenu(inp, now); if (esc) { inp.menu = mode === 'pause'; if (mode === 'title') frBack(); } } stepFront(now);
    if (splitOn() && mode !== 'pause') for (const r of mates()) if (r.poll() && mode === 'race') { setMode('pause'); break; }
    lastStick = inp.stick; lastNames = inp.names.join(' ');
    if (inp.trick) pending.trick = inp.trick; for (const h of HITS) if (inp[h]) pending.edges[h] = true;   // keep taps between steps
    while (acc >= STEP) { acc -= STEP; snap(); const f = { ...inp, trick: pending.trick }; for (const h of HITS) f[h] = !!pending.edges[h]; pending = { trick: null, edges: {} }; tick(f); }
  } else acc = 0;
  draw(clamp(acc / STEP, 0, 1), now, dt / 1000); if (mode !== 'title' && mode !== 'show') drawHud(); drawPad(); netSend(performance.now());
  if (ac && ac.state === 'running') { runSound(Math.min(.05, dt / 1000)); if (motor.loops) racerSound(); }
}
pipesOn = true;
window.skidloop = { get buses() { return { master, fx }; }, thunder, landSound, VOL, pipes: HALFPIPES, PIPE, glides: GLIDES, songs: TRACKS, setSong, camS, Ghost, myState, soundStep: runSound, poseVehicle, IDLES, TAUNTS, setSeats, setMate, views, seatPads, stepRivals, jostle, mend, RACE, SHOW, FRONT, TRIAL, startTrial, SPLITS, board, boardList, boardAdd, CREW_LAPS, toggleStats, garageLight, clearFx, frShow, frLeave, frStart, frReady, frNext, cupTable, MODES, CUPS, startRace, roam, setLaps, pilotInput, beginShow, resetKart, N, entrants, skipShow, stepShow, raceStep, get mine() { return mine; }, get prog() { return myProg; }, setProg(v) { myProg = v; }, kick, knockOff, HIT, jolt, hitPace, hitShot, grunt, voiceOf, get hitBuf() { return hitBuf; }, kickable, KICK, KICKS, get racers() { return racers; }, setCpus, setField: n => setCpus(n - 1), get field() { return cpus + 1; }, get cpus() { return cpus; }, boss, hostName, botNews, rivals, mateSet,  get news() { return news; }, drawClock, drawSpot, placeSheet, get navAt() { return navAt; },  get standing() { return placeNow(); }, startAct, stepActs, models: MODELS, motor, bank: BANK, seats: SEATS, glider, cheer, net, bottles: BOTTLES, vehicles: VEHICLES, usable: i => bottleOk[i], setLook, setPaint, paints, present, get rider() { return outfit; }, driverOf: () => kart.driver, cam, rig, music: MUSIC, get ac() { return ac; }, kart: k, inWall, props: PROPS, set quiet(v) { quiet = v; }, tricks: TRICKS, get score() { return score; }, setHaz, setWx, setTod, strike, get weather() { return wx; }, get time() { return tod; }, set clock(v) { clock = v; skyT = 0; }, scene, renderer, hazards: () => [...haz], zones: ZONES, pits: PITS, place, setVehicle, setRoad, surfaces: SURF, surfAt, get road() { return road; }, roadGroup, stepFx, get vehicle() { return vid; }, params: P, features: FEATURES, marks: mark, length: N, at, ground, tick, stepKart, restart, draw, drawHud, snap, IDLE, get mode() { return mode; }, get last() { return last; } };   // handy from the console
requestAnimationFrame(loop);
netStart();
