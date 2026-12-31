import * as M from './math.js';
import * as G from './shaders.js';
import { cv, gl, FMT, small, program, use, mesh, refill, target, tex, strip, square, cover, view, fit, open, close } from './gl.js';
import { makeSound } from './sound.js';
import { makeHands, slide } from './hands.js';
import { HOME, WAYS, after, lines } from './view.js';
import { seams } from './seams.js';
import { story, END, BOOM, AFTER, CHAPTERS, STILLS, TRIES, MOVES, ASKS, PLACE, LIE, HEALED, LOCK, yearAt, MILESTONES, CAPS, BIG, sup } from './script.js';
import { walk, makeClock, HOURS } from './clock.js';
import { makeAsk } from './ask.js';
import { makeOwn, makeForm, facts } from './own.js';

const $ = i => document.getElementById(i), { TAU, N, primes } = M, LEVEL = 23;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t) }, ramp = (t, a, b) => ease((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, num = n => Math.round(n).toLocaleString('en-US');

// ---------- the numbers ----------
const truth = M.counts(0, 1, 1), base = M.waves(truth, LEVEL), top = M.peak(base, LEVEL), scaleOf = (peak, level) => peak * Math.sqrt(Math.sqrt(level)), GAIN = scaleOf(top, LEVEL);
const wrong = { ...truth, 5: 3 }, cracked = M.waves(wrong, LEVEL), crackedGap = M.gap(cracked, LEVEL, M.peak(cracked, LEVEL));
const order = Object.fromEntries(primes.map((p, i) => [p, i])), SHOWN = primes.slice(0, 18);

// ---------- state ----------
// S is film time. T is story time, which the pictures run on; it waits while a scene of its own plays.
let S = 0, T = 47.5, playing = false, poster = true, clock = 0, last = 0, shift = [0, 0, 1], flash = 0, burst = 0;
let mine = null, count = { ...truth }; // counts a visitor has changed
let tried = null, asked = null, own = null; // an hour, a prime, an equation a visitor has picked
const sound = makeSound(), during = ([a, b]) => !poster && S >= a && S < b;
const heardAt = p => { const i = order[p]; return i < 18 ? 32.6 + i * .52 : 42 + (i - 18) / primes.length * 1.9 };
const midFilm = t => poster || t < 53 ? 0 : t < 60 ? ramp(t, 53, 54.6) : 1 - ramp(t, 60, 62.2);
const moving = () => { if (!poster) for (const [a, b, way] of MOVES) if (S > a && S < b) return WAYS[way](ease((S - a) / (b - a))); return { view: HOME, phase: 0 } };
const whole = () => !mine && !own?.on && (poster || (T >= 44.6 && T < 66)) && midFilm(T) === 0; // the glass is complete, so it can roll for ever

// ---------- camera ----------
const CAM = [ // story time, eye, target
  [0, 0, -.05, 1.44, 0, -.01, 0], [3, .10, -.14, 1.44, 0, -.01, 0], [5, .1, -.24, 1.8, 0, -.04, 0], [9.5, -.8, -3.2, 6.4, 0, -.2, 0], [14, 1.8, -5.6, 8.4, 0, -.2, 0],
  [18.5, 11.5, 5.4, 8.6, 1.2, -.5, -4.6], [21.5, 9.2, 4.2, 10., .8, -.3, -3.4], [25, .3, .3, 8.6, 0, 0, 0], [29, 0, 0, 5.4, 0, 0, 0],
  [31.5, 0, .02, 3.1, 0, -.12, 0], [36, 0, .1, 3.5, 0, .08, 0], [39.5, .4, .1, 4.5, 0, .32, 0], [42, .4, -.5, 4.1, 0, .06, 0], [45, 0, 0, 3.5, 0, 0, 0], [50, -.35, .25, 4.7, 0, 0, 0],
  [55, .9, -.5, 4.9, 0, 0, 0], [60, -.9, -.6, 4.7, 0, 0, 0], [66, 0, 0, 4.9, 0, 0, 0], [70.5, -2.2, 1.6, 12, 0, 0, 0], [75.5, 2.6, -3.5, 27, 0, 0, 0],
  [80, 3, -15, 52, 0, 0, 0], [84.6, 0, -40, 86, 0, -4, 2], [86.8, 0, -7, 24, 0, 0, 0], [88.6, 0, 0, 3.5, 0, 0, 0], [BOOM, 0, 0, 3.1, 0, 0, 0],
  [91.4, 0, -.3, 5, 0, 0, 0], [91.9, 0, -1.6, 11, 0, 0, 0], [92.9, 0, -11, 36, 0, 0, 0], [93.9, 0, -24, 70, 0, 0, 0], [95, 0, -30, 118, 0, 0, 0], [97.4, 0, -14, 184, 0, 0, 0], [AFTER, 0, 0, 198, 0, 0, 0], [AFTER + 9, 0, 0, 198, 0, 0, 0]];
const FAR = 198;
function camera(t) {
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1], z = CAM[Math.max(0, i - 1)], c = CAM[Math.min(CAM.length - 1, i + 2)], h = b[0] - a[0], k = clamp((t - a[0]) / h), o = [];
  for (let j = 1; j < 7; j++) {
    const m0 = i ? (b[j] - z[j]) / (b[0] - z[0]) * h : 0, m1 = c === b ? 0 : (c[j] - a[j]) / (c[0] - a[0]) * h, k2 = k * k, k3 = k2 * k;
    o.push((2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * b[j] + (k3 - k2) * m1);
  }
  return o;
}
// the blast: where its front is, how small the glass has drawn in, how far the light has gone out
const frontAt = t => poster || t < BOOM ? -10 : 51 * Math.pow(clamp((t - BOOM) / 5), 1.3);
const swellAt = t => poster || t < 88.3 || t > BOOM + 3 ? 1 : t < BOOM ? mix(1, .012, Math.pow(clamp((t - 88.3) / 1.9), 2.2)) : 1 - Math.exp(-(t - BOOM) * 5) * Math.cos((t - BOOM) * 8);
const nightAt = t => poster ? 0 : t > BOOM ? 1 : ramp(t, 84.8, 87.6);

// ---------- programs ----------
const P = { field: program(G.quadVS, G.fieldFS), win: program(G.windowVS, G.windowFS), corona: program(G.coronaVS, G.coronaFS), dust: program(G.dustVS, G.dustFS), wave: program(G.waveVS, G.waveFS), sum: program(G.sumVS, G.waveFS), walk: program(G.walkVS, G.walkFS), seam: program(G.seamVS, G.coronaFS), hall: program(G.hallVS, G.hallFS), star: program(G.starVS, G.starFS), back: program(G.quadVS, G.backFS) };

// ---------- a wave becomes a picture ----------
const coefTex = gl.createTexture(), buffers = new Map(); let loaded = null;
gl.bindTexture(gl.TEXTURE_2D, coefTex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
const quick = target(small ? 512 : 768, small ? 512 : 768, FMT), sharp = target(small ? 1024 : 1536, small ? 1024 : 1536, FMT); let field = quick;
const COLS = 8, ROWS = 6, CELL = small ? 128 : 256, atlas = target(COLS * CELL, ROWS * CELL, gl.RGBA16F);
function paint(dst, a, level, gain, { x = 0, y = 0, n = dst.w, view = HOME, rel = HOME, hold = 0, phase = 0, fold = 0, clip } = {}) {
  tex(0, coefTex); if (a !== loaded) { const rows = Math.ceil(a.length / 64); if (!buffers.has(rows)) buffers.set(rows, new Float32Array(64 * rows)); const b = buffers.get(rows); b.set(a); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 64, rows, 0, gl.RED, gl.FLOAT, b); loaded = a }
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(x, y, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); if (clip) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...clip) }
  use(P.field, { A: 0, S: Math.sqrt(level), N: a.length - 1, gain: Math.log(gain), a0: a[0], fold, hold, phase, J: rel, ...lines(view) }); cover(); gl.disable(gl.SCISSOR_TEST);
}

// ---------- shards: the disc cut into triangles, each cut finer so it can bend ----------
const SHARD = (() => {
  const m = 15, k = 7, w = [], c = [], h = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const key = new Map(), at = (s, i, j) => { // point j of ring i in sector s
    let q = (s * i + j) % (6 * i || 1); const id = i + ':' + q; if (key.has(id)) return key.get(id);
    let r = Math.pow(i / m, .92), t = i ? q / (6 * i) * TAU : 0; if (i && i < m) { r += (rnd() - .5) * .62 / m; t += (rnd() - .5) * .62 / i } const v = [r * Math.cos(t), r * Math.sin(t)]; key.set(id, v); return v };
  const cut = (A, B, C) => {
    const g = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3], r = [rnd(), rnd(), rnd()], P = (i, j) => [A[0] + (B[0] - A[0]) * i / k + (C[0] - A[0]) * j / k, A[1] + (B[1] - A[1]) * i / k + (C[1] - A[1]) * j / k];
    const put = q => { w.push(...q); c.push(...g); h.push(...r) };
    for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) { put(P(i, j)); put(P(i + 1, j)); put(P(i, j + 1)); if (j < k - i - 1) { put(P(i + 1, j)); put(P(i + 1, j + 1)); put(P(i, j + 1)) } }
  };
  for (let s = 0; s < 6; s++) for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) { cut(at(s, i, j), at(s, i + 1, j), at(s, i + 1, j + 1)); if (j < i) cut(at(s, i, j), at(s, i + 1, j + 1), at(s, i, j + 1)) }
  return { n: w.length / 2, w: new Float32Array(w), c: new Float32Array(c), h: new Float32Array(h) };
})();
const vWin = mesh(P.win, { w: [SHARD.w, 2], c: [SHARD.c, 2], rnd: [SHARD.h, 3] });
const SEAM = seams(small ? 90 : 150, 10), vSeam = mesh(P.seam, { a: [SEAM.a, 4], b: [SEAM.b, 2] });

// ---------- filaments: one for every solution at every prime up to 2400, at its hour, clockwise from the top ----------
const SEG = 26, hourAt = (x, p) => (x ? 1 - x / p : 0) * TAU;
function filaments(list) { const a = new Float32Array(list.flat()); return { a, n: list.length, line: mesh(P.corona, { s: [strip(SEG), 2], a: [a, 4, 1] }), tip: mesh(P.corona, { s: [new Float32Array([1, 0]), 2, 0], a: [a, 4, 1] }) } }
const reach = p => .13 + 1.05 * Math.pow(p, -.30), first = filaments(primes.flatMap((p, i) => M.solutions(p, 0, 1, 1).map(x => [hourAt(x, p), i, reach(p), truth[p]])));
const few = filaments([[0, -7, 0, 0], [0, -7, 0, 0], [0, -7, 0, 0]]); // the solutions at the prime being asked about
const worn = () => own?.on && own.hair ? own.hair : first;
function comb(f, u) { gl.bindVertexArray(f.line); use(P.corona, { ...u, tip: 0 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2, f.n); gl.bindVertexArray(f.tip); use(P.corona, { ...u, tip: 1 }); gl.drawArraysInstanced(gl.POINTS, 0, 1, f.n) }

// ---------- dust: every hour of every clock up to 600 ----------
const DUST = [], TRAIL = []; primes.filter(p => p <= 600).forEach((p, i) => { const l = M.solutions(p, 0, 1, 1), s = new Set(l); for (let x = 0; x < p; x++) { const nx = l.find(v => v >= x); DUST.push(p, x, i, s.has(x) ? s.size : 0); TRAIL.push(nx === undefined ? 0 : Math.exp(-(nx - x) / p * 7)) } });
for (let x = 0; x < 5; x += .02) { DUST.push(5, x, 2, 0); TRAIL.push(x < 2 ? .15 + x * .2 : .1) } // the rim of the first clock
const vDust = mesh(P.dust, { a: [new Float32Array(DUST), 4], trail: [new Float32Array(TRAIL), 1] });

// ---------- waves 1 to 60 ----------
const WAVES = 60, LONG = small ? 700 : 1200, long = strip(LONG), vWave = mesh(P.wave, { s: [long, 2], a: [new Float32Array(Array.from({ length: WAVES }, (_, i) => [i + 1, base[i + 1]]).flat()), 2, 1] }), SLICES = small ? 28 : 46, vSum = mesh(P.sum, { s: [long, 2], i: [new Float32Array(Array.from({ length: SLICES }, (_, i) => i * 46 / SLICES)), 1, 1] }), vWalk = mesh(P.walk, { s: [long, 2] });

// ---------- the sky ----------
const GOLD = Math.PI * (3 - Math.sqrt(5)), bowl = r => .0085 * r * r;
const NB = M.neighbours(COLS * ROWS); let nbReady = 0;
NB.forEach((e, i) => { const r = 1.88 * Math.sqrt(i + 2.1), t = (i + 1) * GOLD; Object.assign(e, { x: r * Math.cos(t), y: r * Math.sin(t), z: bowl(r) }) });
const vHall = mesh(P.hall, { p: [square, 2], a: [new Float32Array(NB.flatMap(e => [e.x, e.y, e.z, 1.0])), 4, 1], b: [new Float32Array(NB.flatMap((e, i) => [i % COLS, i / COLS | 0])), 2, 1] });
const EQ = M.equations(), pos = new Float32Array(EQ.length * 4), hue = new Float32Array(EQ.length * 2), sig = new Uint32Array(EQ.length * 2), sigs = []; let eqReady = 0, vStar = null;
const R0 = 1.88 * Math.sqrt(NB.length + 2.1) + .9;
EQ.forEach((q, i) => { const r = Math.sqrt(R0 * R0 + .088 * i), t = i * GOLD; pos.set([r * Math.cos(t), r * Math.sin(t), bowl(r), .315], i * 4) });
const year = EQ.map(q => M.known(q)), litBy = y => year.reduce((n, k) => n + (k && k <= y ? 1 : 0), 0);
const litNow = () => { const r = frontAt(T), n = clamp(Math.floor((r * r - R0 * R0) / .088), 0, EQ.length); return Math.max(litBy(2026), r < R0 ? 0 : n) };
function prepare() { // a little each frame
  if (nbReady < NB.length) {
    const e = NB[nbReady], a = M.waves(M.counts(e.a, e.b, e.c), e.D);
    paint(atlas, a, e.D, scaleOf(M.peak(a, e.D), e.D), { x: (nbReady % COLS) * CELL, y: (nbReady / COLS | 0) * CELL, n: CELL }); nbReady++;
  }
  if (eqReady < EQ.length) {
    for (const end = Math.min(EQ.length, eqReady + 700); eqReady < end; eqReady++) {
      const q = EQ[eqReady], s = M.signature(q); sigs.push(s); let a = 0, b = 0, m = 0; for (let k = 0; k < 8; k++) { a |= s[k] << (4 * k); b |= s[k + 8] << (4 * k); m += s[k] + s[k + 8] }
      sig[eqReady * 2] = a >>> 0; sig[eqReady * 2 + 1] = b >>> 0; hue[eqReady * 2] = clamp((q.n - 2) / 11.6 + (m / 16 - 1) * .10 + .02); hue[eqReady * 2 + 1] = M.known(q) || 1e5;
    }
    if (eqReady === EQ.length) vStar = mesh(P.star, { p: [square, 2], a: [pos, 4, 1], sig: [sig, 2, 1], b: [hue, 2, 1] });
  }
}

// ---------- which wave are we looking at, and from where ----------
let painted = '', crisp = false, coefNow = base, strain = 0, seen = { view: HOME, rel: HOME, hold: 0, phase: 0 };
const blend = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = new Float32Array(N + 1); for (let i = 0; i <= N; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o };
function hear(now) {
  let key, a = null;
  if (mine) { const k = ease((now - mine.t0) / 1300); a = blend(mine.from, mine.to, k); key = 'm' + mine.t0 + ':' + k; strain = mix(mine.g0, mine.g1, k); if (k === 1 && mine.last) mine = null }
  else if (T < 44.6 && !poster) { key = 'b' + (T < 32 ? 0 : T.toFixed(3)); strain = clamp(1 - (T - 32) / 12) * .5 }
  else { const k = midFilm(T); a = blend(base, cracked, k); key = 'f' + k.toFixed(4); strain = k * crackedGap }
  const r = moving(), h = hands.glass; seen = whole() ? { view: r.view === HOME ? h.view : after(r.view, h.view), rel: h.rel, hold: h.hold, phase: h.phase + r.phase } : { view: HOME, rel: HOME, hold: 0, phase: 0 };
  if (seen.view !== HOME || seen.hold || seen.phase) key += seen.view.map(v => v.toFixed(5)) + ',' + seen.hold.toFixed(4) + ',' + seen.phase.toFixed(4);
  if (T < 28.5 && !poster) return;
  const fresh = key !== painted; if (!fresh && crisp) return; // drawn quickly while it changes, sharply once it rests
  coefNow = a || (fresh ? M.waves(truth, LEVEL, p => clamp((T - heardAt(p)) / .7) ** .7) : coefNow); field = fresh ? quick : sharp; paint(field, coefNow, LEVEL, GAIN, seen); painted = key; crisp = !fresh; if (crisp) sound.voice(coefNow);
}

// ---------- a visitor's own equation takes over the window, tile by tile ----------
let budget = 4e7; const TILE = 96;
function see(d, m, stay) {
  own?.free?.(); own = Object.assign(makeOwn(d, m), { on: true, open: false, stay, at: 0, grow: 0, tiles: null, hair: null });
  own.free = () => { own.T?.free(); own.hair?.line.free(); own.hair?.tip.free() };
}
function ownReady() {
  const n = sharp.w, S = Math.sqrt(own.level); own.T = target(n, n, FMT); own.tiles = [];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, field.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, own.T.f); gl.blitFramebuffer(0, 0, field.w, field.h, 0, 0, n, n, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  for (let x = 0; x < n; x += TILE) for (let y = 0; y < n; y += TILE) { // what a tile costs: how many waves have to be added at each of its points
    let cost = 0, near = 9; for (const i of [.02, .5, .98]) for (const j of [.02, .5, .98]) { const u = Math.abs((x + i * TILE) / n * 2 - 1), v = (y + j * TILE) / n * 2 - 1, r2 = u * u + v * v; near = Math.min(near, r2); cost += r2 > 1.02 ? 0 : Math.min(own.a.length, 15 * S * ((1 - u) ** 2 + v * v) / TAU / Math.max(.013, 1 - r2)) }
    if (near < 1.03) own.tiles.push([x, y, cost / 9 * TILE * TILE, near + .35 * Math.sin(Math.atan2(y - n / 2, x - n / 2) * 3) ** 2 * near]);
  }
  own.tiles.sort((p, q) => p[3] - q[3]);
}
function ownStep(dt, raw) {
  if (!own?.on) return; if (!own.a) { if (own.work(8)) ownReady(); return }
  if (own.at < own.tiles.length) {
    if (raw < 22) budget = Math.min(1.6e8, budget * 1.12); else if (raw > 36) budget = Math.max(6e6, budget * .6);
    for (let spent = 0; own.at < own.tiles.length && spent < budget; own.at++) { const [x, y, cost] = own.tiles[own.at]; paint(own.T, own.a, own.level, own.gm, { fold: 1, clip: [x, y, TILE, TILE] }); spent += cost }
    if (own.at % 7 === 0) sound.pluck(own.at / 7 % 14 | 0, .04); if (own.at < own.tiles.length) return;
    own.hair = filaments(own.hairs.map(([x, i, c]) => [hourAt(x, primes[i]), i, reach(primes[i]), c])); sound.voice(own.a); sound.chord([3, 5, 8, 10], .1, 110); if (own.stay) own.grow = 1; else enter();
  }
  if (own.open || own.stay) own.grow = still ? 1 : Math.min(1, own.grow + dt / 3.2 * (hands.flying ? .25 : 1));
}
const zoomIn = () => (innerWidth > innerHeight ? 3.7 : 4.7) / FAR, atDoor = () => own?.open ? 1 - ramp(Math.log(hands.cam.zoom), Math.log(.026), Math.log(.15)) : 0;
function enter() { own.open = true; point(null); hands.fly({ x: 0, y: 0, z: 0, zoom: zoomIn() }, still ? .01 : 3) }
function leave() { point(null); if (own) own.open = false; hands.fly({ x: 0, y: 0, z: 0, zoom: 1 }, still ? .01 : 1.9) }

// ---------- where the camera stands ----------
const within = ([a, b], rise, fall) => poster ? 0 : ramp(S, a, a + rise) * (1 - ramp(S, b - .8, b - .8 + fall)); // comes up as a scene starts, goes as it ends
const asksDate = () => during(PLACE.yours) && !own?.open && hands.cam.zoom > .5, asks = () => within(PLACE.ask, 1.8, 1.6); // the form at the end, the two roads
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let VP = new Float32Array(16), eye = [0, 0, 5], lens = 1, aim = [0, 0, 0], basis = null;
const TALL = matchMedia('(max-aspect-ratio:1/1)'), SIDE = { poster: [.47, 0], clock: [.24, .09], pane: [.2, 0], spoil: [.36, 0], ask: [0, .06], mine: [.36, 0], end: [.27, .05] };
const BLOCK = { poster: ['#peq', 0, .92], spoil: ['#panel', 76, .85], ask: ['#duel .side', 76, .84], mine: ['#mine', 48, .8], end: ['#math', 48, 1] }; // on a tall screen: the words below the picture, the height taken above it, its width against the screen's
let room = [0, 1], roomFor = '', age = 0;
function settle(dt) { // put the picture beside the words or above them, and shrink it if they need the space
  const w = innerWidth, h = innerHeight, at = poster ? 'poster' : during(PLACE.spoil) ? 'spoil' : own?.open ? 'mine' : during(PLACE.clock) ? 'clock' : during(PLACE.pane) ? 'pane' : during(PLACE.ask) ? 'ask' : asksDate() ? 'end' : '', blast = T > 85 && T < 97 && !poster;
  if (TALL.matches && (at !== roomFor || ++age > 20)) { const [el, top, need] = BLOCK[at] ?? [null, 0, .92], low = el ? document.querySelector(el).getBoundingClientRect().top : h - 150; room = [1 - (top + low) / h, clamp((low - top) / (w * need), .5, 1)]; roomFor = at; age = 0 }
  const to = blast ? [0, 0, 1] : TALL.matches ? [0, ...room] : [...(SIDE[at] ?? [0, 0]), Math.min(1, w / h / 1.6)], k = clock < 1.5 && poster ? 1 : 1 - Math.exp(-dt * 2.2); shift = shift.map((v, i) => mix(v, to[i], still ? 1 : k));
}
function look() {
  const c = camera(T), cam = hands.cam, wide = innerWidth / innerHeight, sway = still ? 0 : 1, near = 1 - ramp(T, 66, 72) + atDoor(), after = T - BOOM, jolt = still || after < 0 || after > 2.5 ? 0 : .035 * Math.exp(-after * 2.6);
  const t = aim = [c[3] + cam.x, c[4] + cam.y, c[5] + cam.z], d = [c[0] - c[3], c[1] - c[4], c[2] - c[5]], L = Math.hypot(...d), R = L * cam.zoom * (1 + .12 * asks()), m = hands.mouse;
  const yaw = Math.atan2(d[0], d[2]) + cam.yaw + sway * (.035 * Math.sin(clock * .21) + m.sx * (.03 + .03 * near)) + jolt * Math.sin(T * 67), pit = clamp(Math.asin(d[1] / L) + cam.pitch + sway * (.03 * Math.sin(clock * .17 + 1) - m.sy * (.03 + .02 * near)) + jolt * Math.cos(T * 83), -1.35, 1.35);
  const e = eye = [t[0] + R * Math.sin(yaw) * Math.cos(pit), t[1] + R * Math.sin(pit), t[2] + R * Math.cos(yaw) * Math.cos(pit)];
  const z = unit([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), roll = cam.roll + sway * .04 * Math.sin(clock * .13) * ramp(T, 68, 74) * (1 - atDoor()) + jolt * Math.sin(T * 51), x = unit(cross([Math.sin(roll), Math.cos(roll), 0], z)), y = cross(z, x), f = shift[2] / Math.tan(.349), fx = wide > 1 ? f / wide : f, fy = wide > 1 ? f : f * wide, n = .02, r = 500, A = (r + n) / (n - r), B = 2 * r * n / (n - r);
  lens = fy; basis = { x, y, z, fx, fy };
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1], p = [fx, 0, 0, 0, 0, fy, 0, 0, -shift[0], -shift[1], A, -1, 0, 0, B, 0];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += p[k * 4 + j] * v[i * 4 + k]; VP[i * 4 + j] = s }
}
// where a point on the screen lands: on a flat plane at height h, or on the bowl of the sky
const plane = (cx, cy, h = 0) => { const b = basis, a = (cx / innerWidth * 2 - 1 - shift[0]) / b.fx, c = (1 - cy / innerHeight * 2 - shift[1]) / b.fy, d = [0, 1, 2].map(i => b.x[i] * a + b.y[i] * c - b.z[i]), t = (h - eye[2]) / d[2]; return t > 0 && t < 900 ? [eye[0] + d[0] * t, eye[1] + d[1] * t, h] : null };
const surface = (cx, cy) => { let p = plane(cx, cy, aim[2]); for (let i = 0; i < 10 && p; i++) p = plane(cx, cy, bowl(Math.min(60, Math.hypot(p[0], p[1])))); return p };
const project = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * .5 + .5, .5 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * .5, w] };

// ---------- the two scenes with lights that walk round a clock ----------
const line = (v, u) => { use(P.walk, { ...v, tip: 0, ticks: 0, coil: 0, even: 1, ...u }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, LONG * 2) }, spot = (v, u) => { use(P.walk, { ...v, tip: 1, ticks: 0, coil: 0, ...u }); gl.drawArrays(gl.POINTS, 0, u.ticks || 1) };
const SUN = [1, .72, .22], LIME = [.62, 1, .12], FACE = [.40, .62, .34], by = (c, k) => c.map(v => v * k);
function trying() { if (tried) return walk(tried.x, still ? 99 : tried.s, tried.x === 2); let t = null; for (const a of TRIES) if (S >= a[0]) t = a; return t && walk(t[1], S - t[0], t[2]) }
const dialOn = () => poster ? 0 : 1 - ramp(S, PLACE.clock[1] - 1.2, PLACE.clock[1] - .1), solved = () => tried ? tried.solved : S > TRIES[0][0] + 4.6;
function drawClock(v) {
  const on = dialOn(), turn = TAU / HOURS, inn = ramp(S, .3, 2), w = trying(), beat = still ? 1 : .8 + .2 * Math.sin(clock * 3); if (on <= 0) return;
  gl.bindVertexArray(vWalk); line(v, { R: .275, from: 0, to: TAU * inn, wid: .0022, tint: by(FACE, on) });
  for (let h = 0; h < HOURS; h++) spot(v, { R: .275, to: h * turn, size: h === 2 && solved() ? .11 : .038, tint: by(h === 2 && solved() ? SUN : FACE, on * ramp(inn * 5.6 - h, 0, .6) * (h === 2 && solved() ? 1.5 * beat : 1.6)) });
  if (!w) return;
  const g = w.pos * turn, coil = Math.min(.010, .042 / Math.max(1, w.cube * turn)) , b = w.one * turn, after = Math.max(0, w.since), glow = w.meets ? 1 + 2.4 * Math.exp(-after * 2.2) * (w.since > 0) : w.since > 0 ? .35 + .65 * Math.exp(-after * 5) : 1, k = on * glow;
  if (w.begun) { line(v, { R: .300, coil, from: 0, to: g, wid: .0030, tint: by(SUN, .50 * k) }); line(v, { R: .300, coil, from: Math.max(0, g - 1.5), to: g, wid: .0062, even: 0, tint: by(SUN, 1.5 * k) }); spot(v, { R: .300, coil, to: g, size: .075 + .10 * Math.exp(-after * 3) * (w.since > 0 && w.meets), tint: by(SUN, 1.5 * k) }) }
  line(v, { R: .248, from: w.x * turn, to: b, wid: .0055, even: .25, tint: by(LIME, 1.0 * k) }); spot(v, { R: .248, to: w.x * turn, size: .036, tint: by(LIME, .7 * k) }); spot(v, { R: .248, to: b, size: .070 + .10 * Math.exp(-after * 3) * (w.since > 0 && w.meets), tint: by(LIME, 1.4 * k) });
}
const ask = makeAsk(p => { playing = false; asked = { p, s: 0, len: p < 200 ? 1.8 : p < 2e4 ? 2.4 : 3.6 }; ask.set(p); buttons(); sound.pluck(4, .1) });
function asking() { if (asked) return [asked.p, still ? 1 : (asked.s - .3) / asked.len]; let a = null; for (const q of ASKS) if (S >= q[0]) a = q; return during(PLACE.ask) && a ? [a[1], still ? 1 : (S - a[0]) / a[2]] : null }
function askStep(dt) {
  const q = asking(); if (asked) asked.s += dt; if (!q) { ask.p = 0; return } const [p, k] = q;
  if (p !== ask.p || Math.floor(p * clamp(k)) < ask.x) ask.set(p);
  const was = ask.x < p, n = ask.reach(k, clock); if (n) { sound.chord(ask.found.map((_, i) => 4 + 2 * i).slice(-n), .13); if (!still) { flash = .12; for (const x of ask.found.slice(-n)) hands.ripple(.95 * Math.sin(x / p * TAU), .95 * Math.cos(x / p * TAU), 1.2) } }
  if (was && ask.x >= p && !still) { flash = .22; sound.chord([7, 9, 12], .1, 60) }
}
function drawAsk(v, u) {
  const on = within(PLACE.ask, 1.4, 1), q = asking(); if (on <= 0) return;
  gl.bindVertexArray(vWalk); line(v, { R: 1.045, from: 0, to: TAU, wid: .0035, tint: by(FACE, .55 * on) }); if (!q || !ask.p) return;
  const p = ask.p, k = clamp(q[1]), g = ask.x / p * TAU, done = k >= 1;
  if (p <= 1500) spot(v, { R: 1.045, ticks: p, to: g, size: clamp(2.4 / p, .012, .05), tint: by(SUN, .9 * on) });
  if (!done) { line(v, { R: 1.045, from: Math.max(0, g - 1.9), to: g, wid: .016, even: 0, tint: by(SUN, 2 * on) }); spot(v, { R: 1.045, to: g, size: .20, tint: by(SUN, 2.2 * on) }) }
  few.a.fill(0); ask.found.forEach((x, i) => few.a.set([hourAt(x, p), -7, .66 * (still ? 1 : 1 - Math.exp(-(clock - ask.times[i]) * 4)), 2], i * 4)); for (const m of [few.line, few.tip]) refill(m.a, few.a);
  comb(few, { ...u, grow: 1, chosen: -7, wrong: 0, glow: 1.25 * on }); gl.bindVertexArray(vWalk); for (const x of ask.found) spot(v, { R: 1.045, to: x / p * TAU, size: .16, tint: by(SUN, 1.8 * on) });
}

// ---------- the picture ----------
const inks = [[0, [.004, .040, .030], [.001, .010, .012]], [14, [.006, .034, .030], [.004, .008, .012]], [31, [.030, .014, .010], [.001, .010, .010]], [44, [.006, .046, .032], [.001, .012, .012]], [51, [.006, .046, .032], [.001, .012, .012]], [54, [.085, .008, .006], [.016, .004, .008]], [60, [.085, .008, .006], [.016, .004, .008]], [63, [.006, .046, .032], [.001, .012, .012]], [74, [.002, .022, .026], [.001, .008, .012]], [84.6, [.002, .018, .020], [.001, .008, .010]], [87.5, [.0004, .003, .003], [.0002, .001, .0012]], [BOOM, [.0002, .001, .001], [.0001, .0006, .0006]], [91.0, [.055, .070, .018], [.006, .020, .012]], [92.4, [.010, .032, .018], [.001, .010, .010]], [AFTER, [.004, .024, .018], [.001, .009, .010]]];
function ink(t) { let i = 0; while (i < inks.length - 2 && t > inks[i + 1][0]) i++; const a = inks[i], b = inks[i + 1], k = ramp(t, a[0], b[0]); return [1, 2].map(j => a[j].map((v, q) => mix(v, b[j][q], k))) }
let tracery = 0, calm = [-99, 0, -99, 0]; // filaments part around the hand, and the one it points at holds still
function draw(now, dt) {
  fit(); hear(now); const { W, H } = view, glass = own?.on && own.T ? own.T : field, door = atDoor();
  const time = clock, v = { VP, eye, time, scale: H * lens }, giant = T > BOOM && !poster, near = !giant || door > 0;
  const curl = .972 * (1 - (poster ? 1 : ramp(T, 35, 43.5))), grow = poster ? own?.stay && own.hair ? own.grow : 1 : giant ? 1 : ramp(S, ...PLACE.hair) * (1 - ramp(T, 87.4, 89.5)), lit = poster ? 1 : ramp(T, 29.6, 31.6), front = frontAt(T), swell = swellAt(T), night = nightAt(T), opening = ramp(T, 66.5, 74) * (1 - .9 * door), wake = ramp(T, 72, 77.5), touch = { hand: hands.hand, 'rip[0]': hands.rip };
  const lk = 1 - curl, free = whole(), lean = free ? hands.sway : hands.lean, m = hands.mouse, lamp = [1.5 * Math.sin(time * .37) + m.sx * 1.4, 1.1 * Math.cos(time * .29) + m.sy * 1.2, 1.5], blaze = giant ? Math.exp(-(T - BOOM) * 2.5) : 0;

  open(); const [c1, c2] = ink(poster ? 47 : T); use(P.back, { aspect: W / H, c1, c2, off: [shift[0] * W / H, shift[1]] }); cover();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  const sheet = { ...v, ...touch, swell, F: 0, lean, curl, shake: free || giant ? 0 : T < 45 ? .75 : 1, relief: .26 * lk };
  if (lit > 0) {
    tex(0, glass.t); use(P.win, { ...sheet, J: seen.rel, hold: seen.hold, lit: lit * (swell < 1 && !giant ? 1 + 2.5 * (1 / Math.max(.05, swell) - 1) : 1) * (1 + 2.2 * blaze), cell: .115, lamp });
    gl.bindVertexArray(vWin); gl.drawArrays(gl.TRIANGLES, 0, SHARD.n);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  const wanted = free ? Math.max(poster ? 0 : ramp(S, MOVES[0][0] - 1, MOVES[0][0] + .6) * (1 - ramp(S, MOVES.at(-1)[1] + .1, MOVES.at(-1)[1] + 1.5)), hands.glass.hold ** .5 * (hands.glass.view === HOME ? 0 : 1)) : 0; tracery = still ? wanted : mix(tracery, wanted, 1 - Math.exp(-dt * 5));
  if (tracery > .01) { tex(0, glass.t); use(P.seam, { ...sheet, on: tracery, V: seen.view }); gl.bindVertexArray(vSeam); gl.drawArrays(gl.TRIANGLES, 0, SEAM.n) }
  if (opening > 0 && nbReady === NB.length) {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); tex(0, atlas.t); use(P.hall, { ...v, F: 0, grid: [COLS, ROWS], open: opening, night, front }); gl.bindVertexArray(vHall); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NB.length); gl.blendFunc(gl.ONE, gl.ONE);
  }
  const quiet = asks(), behind = (poster ? 1 : ramp(T, 44.7, 49) * (1 - ramp(T, 66, 69.5))) * (1 - .6 * quiet);
  if (behind > 0) { use(P.dust, { ...v, clock: 99, morph: 0, out_: 1, behind }); gl.bindVertexArray(vDust); gl.drawArrays(gl.POINTS, 0, DUST.length / 4) }
  if (!poster && T < 19.5) { use(P.dust, { ...v, clock: T, morph: ramp(T, 14, 18.4), behind: 0, out_: 1 - ramp(T, 17.2, 19.4) }); gl.bindVertexArray(vDust); gl.drawArrays(gl.POINTS, 0, DUST.length / 4) }
  if (!poster && T < 6) drawClock(v);
  if (!poster && T > 15 && T < 32.5) {
    const sum = ramp(T, 22.4, 25.2), fan = ramp(T, 25.8, 29.6), fade = 1 - ramp(T, 30, 32.4), u = { ...v, fade: fade * (1 - .9 * fan), sum, fan, curl, slices: 46, shift: time * .035 % 1 * (1 - fan) };
    use(P.wave, { ...u, draw: clamp((T - 15.6) / 4.6), fold: ramp(T, 21.8, 25.6) }); gl.bindVertexArray(vWave); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, LONG * 2, WAVES);
    if (sum > 0) { use(P.sum, { ...u, fade, 'a[0]': base.subarray(0, 61) }); gl.bindVertexArray(vSum); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, LONG * 2, fan > 0 ? SLICES : 1) }
  }
  const [chosen, bad] = marked(); if (chosen !== calm[0]) calm = [chosen, chosen === calm[2] ? calm[3] : 0, calm[0], calm[1]]; const firm = 1 - Math.exp(-dt * 14); calm[1] += (1 - calm[1]) * firm; calm[3] *= 1 - firm;
  const hair = { ...v, lean, hand: hands.hand, calm, grow, heard: poster || T > 50 ? (time * 9) % 420 - 20 : (T - 44) * 66, big: 1, lift: 0, chosen, wrong: bad, glow: (1 + 2.5 * ramp(T, 86, 88.4)) * (1 - .82 * quiet) };
  if (giant) comb(worn(), { ...hair, lean: [0, 0], hand: [0, 0, 0], big: clamp(front, .3, 49), lift: bowl(clamp(front, .3, 49)), glow: 1 + 3.5 * Math.exp(-(T - BOOM) * .9) }); else if (grow > 0) comb(worn(), hair);
  if (giant && door > 0 && own.hair) comb(own.hair, { ...hair, lean: hands.lean, hand: hands.hand, grow: own.grow, glow: door });
  drawAsk(v, hair);
  if (wake > 0 && vStar) { tex(0, glass.t); use(P.star, { ...v, F: 0, front, wake, night, year: yearAt(S), mosaic: ramp(T, 94.6, 98.6), tap: [...skyTap.at, skyTap.r, skyTap.k], sel: sel?.kind === 'star' ? pos.slice(sel.i * 4, sel.i * 4 + 3) : [999, 999, 0] }); gl.bindVertexArray(vStar); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, EQ.length) }
  const heart = project(0, 0, 0), quake = giant && !still;
  close({ bloom: !giant ? .115 : mix(.24, .15, ramp(T, BOOM, 97)), flash, burst, rays: quake ? 1.05 * Math.exp(-(T - BOOM) * .7) : 0, shock: quake ? [heart[0], 1 - heart[1], (T - BOOM) * .75, Math.exp(-(T - BOOM) * 1.5)] : [.5, .5, 9, 0], time: still ? 0 : time, dim: poster ? 1 : (ramp(S, -.1, .8) * .999 + .001) * (1 - .7 * within(PLACE.letter, 1.2, 1.2)) }); // the sky dims for the letter

}

// ---------- words ----------
const icon = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM16 8c2 2 2 6 0 8l1.4 1.4c2.8-2.8 2.8-8 0-10.8z"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM16 9l5 6m0-6l-5 6" stroke="currentColor" stroke-width="1.6"/></svg>' };
$('play').insertAdjacentHTML('afterend', CHAPTERS.map(([n], i) => `<button class="ch" data-i="${i}">${n}<i><b></b></i></button>`).join(''));
const show = (id, on) => $(id).classList.toggle('off', !on), set = (e, k, v) => { if (e[k] !== v) e[k] = v };
function tiles() { $('tiles').innerHTML = SHOWN.map(p => `<button id="p${p}" class="${count[p] !== truth[p] ? 'bad' : ''}" aria-label="Prime ${p}, count ${count[p]}"><span>${p}</span><i>${'<s></s>'.repeat(count[p])}</i></button>`).join('') }
const guess = () => { const n = clamp(Math.floor((S - PLACE.guess[0]) / .32), 0, 16); return SHOWN.slice(0, n).map(p => `<span>${truth[p]}</span>`).join('') + (n < 16 ? '' : '<span class="ask">?</span>') };
const milestone = () => { const m = MILESTONES.findLast(m => yearAt(S) >= m[0]); return m && S < PLACE.years[1] - .8 ? `<span class="mile"><b>${m[0]}</b> ${m[1]}</span>` : '' };
const FORM = [ // the same thing, closer to how mathematicians write it
  [12.7, 17.3, 'N<sub>5</sub> = 1'],
  [18.3, 28, () => `<big class="row17">${guess()}</big>solutions on clocks of 2, 3, 5, 7, 11, 13 … 59 hours`],
  [33.3, 39.2, 'a<sub>p</sub> = N<sub>p</sub> − 1'],
  [39.6, 46, 'a<sub>1</sub>cos 2πx + a<sub>2</sub>cos 4πx + a<sub>3</sub>cos 6πx + …'],
  [47.2, 60.6, () => '<big><b>𝔭</b> = ' + (primes[Math.max(0, primes.findLastIndex(p => heardAt(p) <= T))]) + '</big>f(z) = Σ a<sub>n</sub> q<sup>n</sup>, &nbsp;q = e<sup>2πiz</sup>'],
  [63.9, 67.1, 'f(−1/(23z)) = −i√23 z f(z)'],
  [67.3, 72.1, 'f(z + 1) = f(z)'],
  [84.2, 97.2, () => `f(−1/(23z)) <em class="${strain > .002 ? 'no' : ''}">${strain > .002 ? '≠' : '='}</em> −i√23 z f(z)`],
  [120.4, 126, 'level 23, 31, 59, 83, 87, 107, 139, …'],
  [126.4, 131.8, () => `<big>${num(EQ.length)}</big>equations, ${num(litBy(1967))} of them lit`],
  [142.8, 154.4, () => `<big>${Math.floor(yearAt(S))}</big>${num(litBy(yearAt(S)))} of ${num(EQ.length)} lit${milestone()}`],
  [163.5, 169.2, () => `<big>${num(litNow())}</big>of ${num(EQ.length)} lit`],
  [169.6, 1e9, '<big>L(s, ρ) = L(s, π)</big>an equation on the left, a wave on the right']];
let spoiled = false, was = 0, prev = T, mathNow = '', cap = -1, big = -1, step = {};

// the series itself, set in a ring around the window. Changed terms turn red.
let ringKey = '';
function series(a, ref = a) {
  let o = '', used = 0; for (let n = 1; n <= 400 && used < 246; n++) {
    const c = Math.round(a[n]), old = Math.round(ref[n]); if (!c && !old) continue;
    const t = (c < 0 ? ' − ' : n > 1 ? ' + ' : '') + (Math.abs(c) === 1 ? '' : Math.abs(c)) + 'q' + (n > 1 ? `<tspan dy="-.56em" font-size=".64em">${n}</tspan><tspan dy=".36em">\u200a</tspan>` : ''); used += 4 + (Math.abs(c) !== 1) + .62 * String(n).length; o += c === old ? t : `<tspan class="no">${t}</tspan>`;
  } return o + ' + …';
}
function snug() { // the last term must meet the first without touching it
  const t = $('q').parentNode; t.style.fontSize = '20px'; const L = t.getComputedTextLength(); if (L) t.style.fontSize = Math.min(27, 20 * 2790 / L) + 'px';
}
document.fonts.ready.then(() => { ringKey = '' });
function ringText() {
  const mineNow = own?.on && own.hair && (poster || own.open), on = poster ? 1 : mineNow ? atDoor() : ramp(T, 34, 37) * (1 - ramp(S, PLACE.ask[0] - .8, PLACE.ask[0] + .2)) + ramp(T, 86.6, 87.8) * (1 - ramp(T, 89.4, 90)), el = $('ring'); el.style.opacity = on; if (!on) return;
  const k = mineNow ? own.name : T < 45 && !poster ? 'h' + primes.findLastIndex(p => heardAt(p) + .5 <= T) : mine ? 'm' + mine.t0 : midFilm(T) > .5 ? 'x' : 'full';
  if (k !== ringKey) { ringKey = k; const h = +k.slice(1); $('q').innerHTML = mineNow ? series(own.a) : k[0] === 'h' ? series(M.waves(truth, LEVEL, p => order[p] <= h ? 1 : 0), base) : series(mine ? mine.to : k === 'x' ? cracked : base, base); snug() }
  const R = 1.80 * swellAt(T), c = project(0, 0, 0), x = project(R, 0, 0), y = project(0, R, 0), w = innerWidth, g = innerHeight, s = 1 / 450;
  el.style.transform = `matrix(${(x[0] - c[0]) * w * s},${(x[1] - c[1]) * g * s},${(c[0] - y[0]) * w * s},${(c[1] - y[1]) * g * s},${c[0] * w},${c[1] * g}) rotate(${clock * 1.6 + (poster ? 0 : 900 * Math.pow(clamp((T - 86.6) / 3.4), 3))}deg)`;
}
function words() {
  ringText(); set($('orbit'), 'className', poster ? 'title' : during(PLACE.spoil) || own?.open ? 'side' : ''); follow(); if (poster) return;
  dial.words(dialOn(), trying(), project, solved()); ask.words(during(PLACE.ask) || !!asked, asking()?.[1] ?? -1);
  const yours = during(PLACE.yours), busy = own?.on && !own.open && own.at < (own.tiles?.length ?? 1), i = yours ? -1 : CAPS.findIndex(c => S >= c[0] && S < c[1]);
  if (i !== cap) { cap = i; if (i >= 0) $('cap').innerHTML = sup(CAPS[i][2]); show('cap', i >= 0) }
  const b = BIG.findIndex(c => S >= c[0] && S < c[1]);
  if (b !== big) { big = b; if (b >= 0) { $('big').innerHTML = BIG[b][2]; $('big').className = 'off ' + BIG[b][3]; void $('big').offsetWidth } show('big', b >= 0) }
  if (b >= 0 && !still) { const s = S - BIG[b][0]; $('big').style.scale = BIG[b][3] === 'all' ? 1 + .9 * Math.exp(-s * 5) + .012 * s : 1 + .010 * s }
  const hold = playing && T > 85.8 && T < 97; show('scrim', !hold); $('bar').classList.toggle('low', hold);
  show('links', yours); const at = during(PLACE.spoil) ? 'spoil' : during(PLACE.ask) ? 'ask' : yours ? 'yours' : ''; if (document.body.dataset.at !== at) document.body.dataset.at = at; show('out', yours && (own?.open || (mode() === 'sky' && hands.cam.zoom < .55)));
  show('yours', asksDate() && !busy); show('mine', yours && !!own?.open && !!own.hair); show('panel', S > LIE - 2.7 && S < PLACE.spoil[1]);
  const fo = busy && yours ? [0, 0, `<big>${num(own.hours)}</big>hours tried on ${num(own.clocks)} clocks<br>${sup(own.name)}`] : own?.open ? null : FORM.find(c => S >= c[0] && S < c[1]), ht = fo ? (typeof fo[2] === 'string' ? fo[2] : fo[2]()) : ''; show('math', !!fo); if (fo && ht !== mathNow) $('math').innerHTML = mathNow = ht;
  if (during(PLACE.spoil) && !mine) { const b = S >= LIE && T < 60.6; if (b !== spoiled) { spoiled = b; count = b ? { ...wrong } : { ...truth }; tiles() } }
  set($('num'), 'textContent', (during(PLACE.spoil) ? strain : 0).toFixed(3));
  document.querySelectorAll('.ch').forEach((b, j) => { const a = CHAPTERS[j][1], z = CHAPTERS[j + 1]?.[1] ?? END; b.classList.toggle('on', S >= a && (S < z || j === CHAPTERS.length - 1)); b.querySelector('b').style.width = clamp((S - a) / (z - a)) * 100 + '%' });
}
function cues() { // things that happen once as time passes
  const at = s => was < s && S >= s && S - was < 1, hit = t => prev < t && T >= t && T - prev < 1;
  if (at(.6)) sound.pluck(5, .16);
  const w = dialOn() > .2 ? trying() : null; if (w && (playing || tried)) { // the first clock ticks as the light goes round
    const now = { x: w.x, n: w.counted, one: w.one >= w.x + .9, end: w.since > 0 }; if (now.x !== step.x) step = { x: w.x, n: 0, one: false, end: false };
    if (now.n > step.n) sound.tick(now.n, w.cube > 9 ? .035 : .08); if (now.one && !step.one) sound.tick(7, .08); if (now.end && !step.end) { if (w.meets) { sound.chord([5, 7, 10], .13); if (!still) flash = .22; if (tried) tried.solved = true } else sound.pluck(-5, .08) } step = now;
  }
  for (let i = 0; i < 18; i++) { if (at(PLACE.guess[0] + .1 + i * .32) && i < 16 && truth[SHOWN[i]]) sound.pluck(i % 11 + 2, .07); if (hit(heardAt(SHOWN[i]))) { flash = .10; const c = truth[SHOWN[i]]; if (c) for (let j = 0; j < c; j++) sound.pluck(i % 12 + j * 2, .13); else sound.pluck(i % 5 - 5, .10) } }
  if (at(PLACE.guess[1])) sound.pluck(4, .1); // the question hangs in the air
  if (at(LOCK)) { flash = .8; sound.chord([3, 5, 7, 10, 12], .14, 90) }
  for (const [, b, way] of MOVES) if (at(b - .15)) { flash = .35; sound.chord(way === 'turn' ? [5, 8, 10] : [3, 7, 12], .13, 80) }
  if (hit(53.2)) { sound.crash(); flash = .4 }
  if (hit(61.8)) { flash = .5; sound.chord([3, 6, 8, 11], .12, 80) }
  if (T > 66.5 && T < 74 && Math.floor(T * 5) !== Math.floor(prev * 5) && T > prev) sound.pluck((T * 7 | 0) % 14, .05);
  for (const t of [86.3, 87.3, 88.1, 88.7, 89.1, 89.4, 89.65, 89.85, 90.02]) if (hit(t)) sound.thump(.55);
  if (during(PLACE.years)) { const y = Math.floor(yearAt(S)), o = Math.floor(yearAt(was)); if (y !== o && S > was) { const m = MILESTONES.some(m => m[0] === y); if (m) sound.chord([5, 9, 12], .11); else sound.pluck(-4, .03) } }
  if (hit(BOOM)) { sound.hush(0); sound.boom(); burst = still ? 0 : 5; if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([30, 40, 220]) }
  if (T > BOOM + .4 && T < 97 && Math.floor(T * 11) !== Math.floor(prev * 11) && T > prev) sound.pluck(Math.floor((T - BOOM) * 2.4) + (Math.random() * 6 | 0), .06);
  prev = T; was = S;
}
const bright = () => poster ? .3 : T < 14 ? .08 : S < PLACE.sum[0] ? .16 : T < 29 ? mix(.16, .52, ramp(S, PLACE.sum[0], PLACE.sum[0] + 4)) : T < 44 ? mix(.24, .5, (T - 29) / 15) : T < 66 ? .42 : T < 80 ? .16 : T < BOOM ? mix(.16, .02, ramp(T, 80, 85)) : mix(.95, .5, ramp(T, BOOM, AFTER));

// ---------- controls ----------
function go(s, run = !still) { S = s; was = s - .01; T = story(s); prev = T - .01; mine = tried = asked = null; step = {}; count = { ...truth }; spoiled = false; if (own) { own.on = own.open = false } hands.reset(); point(null); burst = 0; painted = ''; cap = big = -2; tiles(); playing = run; buttons() }
function buttons() { $('play').innerHTML = playing ? icon.pause : icon.play; $('play').setAttribute('aria-label', playing ? 'Pause' : S >= END ? 'Play again' : still ? 'Next picture' : 'Play'); $('snd').innerHTML = sound.on ? icon.on : icon.off; $('snd').setAttribute('aria-label', sound.on ? 'Turn sound off' : 'Turn sound on') }
function begin(loud) { sound.start(base); sound.mute(!loud); poster = false; opened(); go(still ? STILLS[0] : 0) }
function opened() { show('poster', false); show('bar', true); show('scrim', true) }
$('begin').onclick = () => begin(true); $('quiet').onclick = () => begin(false);
const jump = i => go(still ? STILLS.find(s => s >= CHAPTERS[i][1]) : CHAPTERS[i][1]), chapter = () => { let i = CHAPTERS.length - 1; while (S < CHAPTERS[i][1]) i--; return i };
function toggle() { if (still) { go(STILLS.find(s => s > S) ?? STILLS[0]); return } if (S >= END) go(0); else { if (!playing) { if (mine) mend(); tried = asked = null } playing = !playing } buttons() }
$('play').onclick = toggle; $('snd').onclick = () => { sound.start(own?.on && own.a ? own.a : coefNow); sound.mute(sound.on); buttons() };
$('bar').addEventListener('click', e => { const b = e.target.closest('.ch'); if (b) jump(+b.dataset.i) });
addEventListener('keydown', e => { if (poster || e.target.closest?.('#tiles,input,select')) return; if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); toggle() } if (e.key === 'ArrowRight') jump(Math.min(CHAPTERS.length - 1, chapter() + 1)); if (e.key === 'ArrowLeft') jump(Math.max(0, chapter() - 1)) });
const dial = makeClock(h => { playing = false; tried = { x: h, s: 0, solved: solved() }; step = {}; buttons() });
function change(next, lastOne) { const to = M.waves(next, LEVEL), g1 = M.gap(to, LEVEL, M.peak(to, LEVEL)); mine = { from: coefNow, to, g0: strain, g1, t0: performance.now(), last: lastOne }; if (g1 > strain + .02) { sound.crash(); flash = .35 } else if (g1 < .001) { flash = .4; sound.chord([7, 10], .11) } count = next; tiles() }
function mend() { if (T > 52.9) S = Math.max(S, HEALED); change({ ...truth }, true) }
$('tiles').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = +b.id.slice(1); playing = false; change({ ...count, [p]: (count[p] + 1) % 4 }); buttons(); $('p' + p).focus() };
$('heal').onclick = () => { playing = false; mend(); mine.last = false; buttons() };
const linkTo = o => `${document.querySelector('meta[property="og:url"]').content}#${o.d}-${o.m}`;
const form = makeForm({
  see(d, m) { playing = false; S = END; T = story(S); hands.fly({ x: 0, y: 0, z: 0, zoom: 1 }, .6); see(d, m); buttons(); $('eq').innerHTML = sup(own.name); $('facts').textContent = ''; const o = own, wait = setInterval(() => { if (own !== o) clearInterval(wait); else if (o.hair) { $('facts').textContent = facts(o); clearInterval(wait) } }, 100) },
  async link() { const url = linkTo(own); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: own.name, url }); else { await navigator.clipboard.writeText(url); $('link').textContent = 'Copied' } } catch { $('link').textContent = url } setTimeout(() => { $('link').textContent = 'Copy its link' }, 2600) }
});
$('again').onclick = leave; $('out').onclick = leave;

// ---------- touch: roll the glass, drag the sky, read what you point at ----------
const mode = () => poster || own?.open ? 'glass' : playing && T > 85 && T < 97 ? 'none' : T >= 43.5 && T < 66 ? 'glass' : T >= 72 ? 'sky' : 'free';
const skyTap = { at: [0, 0], r: 99, k: 0 }; let sel = null;
const hands = makeHands({
  cv, mode, plane, surface, rise: bowl, endless: whole, range: () => own?.open ? [zoomIn() * .55, zoomIn() * 1.4] : mode() === 'sky' ? [.018, 1.12] : [.55, 1.4], aim: () => aim, unit: () => Math.max(150, lens / Math.hypot(eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]) * innerHeight / 2), home: () => poster || playing,
  press(x, y) { if (mode() !== 'glass') return; const h = plane(x, y); if (!h || Math.hypot(h[0], h[1]) > 1) return; hands.ripple(h[0], h[1], .8); sound.pluck(Math.round((1 - Math.hypot(h[0], h[1])) * 9) + 1, .07) },
  hover(x, y) { if (hands.flying) return; const h = x < 0 ? null : find(x, y, 20); if (h || !sel?.pinned) point(h) },
  tap(x, y, finger) {
    const h = find(x, y, finger ? 34 : 22); if (h) h.pinned = true; point(h); if (mode() !== 'sky') { if (h) sound.pluck(primes.indexOf(h.p) % 12 + 3, .1); return }
    const s = surface(x, y); if (s) Object.assign(skyTap, { at: [s[0], s[1]], r: 0, k: 1 }); if (!h) return; sound.pluck(6, .1); sound.pluck(9, .07);
    if (T > AFTER) { playing = false; buttons(); const c = camera(T), q = h.at(); hands.fly({ x: q[0] - c[3], y: q[1] - c[4], z: q[2] - c[5], zoom: h.kind === 'star' ? .0125 * 1.5 : .034 }) }
  }
});
// where a filament is right now, the same sum the shader does
function hair(i, k) {
  const c = worn().a, a = c[i * 4], b = slide([Math.cos(a), Math.sin(a)], whole() ? hands.sway : hands.lean), ph = Math.atan2(b[0], -b[1]), se = a * 43.7 - Math.floor(a * 43.7), t = clock, len = c[i * 4 + 2] * (1 + .05 * Math.sin(t * .9 + se * 20));
  const w = (k * k * .22 * Math.sin(t * .62 + ph * 3 + k * 1.8) + k * .055 * Math.sin(t * 1.9 + se * 40 - k * 5)) * Math.min(len * 1.6, 1), r = 1.004 + len * k * (1 - .12 * k); return [r * Math.cos(ph + w), r * Math.sin(ph + w), (.42 * k * k * Math.sin(t * .55 + se * 30 + ph * 2) + .10 * k * Math.sin(t * 1.4 + se * 11 - k * 3)) * len * 1.6];
}
function find(cx, cy, reach) {
  let best = reach, hit = null; const m = mode(), near = (q, rad, o) => { const s = project(q[0], q[1], q[2]); if (s[2] < .1) return; const d = Math.hypot(s[0] * innerWidth - cx, s[1] * innerHeight - cy) - rad * lens / s[2] * innerHeight * .4; if (d < best) { best = d; hit = o } };
  if (m === 'glass' && (poster || own?.open || T > 46)) {
    const { a, n } = worn(), o = own?.on && own.hair ? own : null; for (let i = 0; i < n; i++) for (const k of [1, .6]) near(hair(i, k), 0, i); if (hit === null) return null;
    const i = hit, p = primes[a[i * 4 + 1]], x = (p - Math.round(a[i * 4] / TAU * p)) % p, y = o ? o.m % p : (x + 1) % p; return { kind: 'hair', i, p, at: () => hair(i, 1), name: `x = ${num(x)}`, note: `On a clock with ${num(p)} hours, ${o ? `${o.left} and ${o.m}` : 'x³ and x + 1'} both land on ${num(y)}.` };
  }
  if (m !== 'sky' || (T > 84 && T < 97)) return null;
  near([0, 0, 0], 1, { a: 0, b: 1, c: 1, x: 0, y: 0, z: 0, label: 'x³ = x + 1' }); for (const q of NB) near([q.x, q.y, q.z], 1, q);
  if (T > 74 && best > 0) for (let i = 0; i < EQ.length; i++) near([pos[i * 4], pos[i * 4 + 1], pos[i * 4 + 2]], .1, i);
  if (hit === null) return null; const star = typeof hit === 'number', s = star ? sigs[hit] : hit.s || (hit.s = primes.slice(0, 6).map(p => M.solutions(p, hit.a, hit.b, hit.c).length)); if (!s) return null;
  return { kind: star ? 'star' : 'window', i: hit, at: star ? () => pos.slice(hit * 4, hit * 4 + 3) : () => [hit.x, hit.y, hit.z], name: star ? M.label(EQ[hit]) : hit.label, note: star ? `Each petal is one prime’s count of solutions: ${[...s].slice(0, 6).join(', ')}, …` : 'Solutions at 2, 3, 5, 7, 11, 13: ' + [...s].slice(0, 6).join(', ') };
}
function point(h) { // show what is being pointed at
  const tip = $('tip'); if (h && sel && h.kind === sel.kind && h.i === sel.i) { sel.pinned ||= h.pinned; return } sel = h; tip.hidden = !h; cv.classList.toggle('on', !!h); if (!h) return;
  tip.innerHTML = sup(h.name) + `<small>${sup(h.note)}</small>`; h.w = tip.offsetWidth; h.h = tip.offsetHeight;
}
function follow() { // the label rides with the thing it names
  if (!sel) return; if (sel.kind === 'hair' ? mode() !== 'glass' : mode() !== 'sky') { point(null); return }
  const q = project(...sel.at()), x = q[0] * innerWidth, y = q[1] * innerHeight, rad = sel.kind === 'hair' ? 8 : (sel.kind === 'star' ? .2 : 1) * lens / q[2] * innerHeight / 2, r = Math.min(rad, innerHeight * .3); if (x < -60 || x > innerWidth + 60 || y < -60 || y > innerHeight + 60) { if (!hands.flying) point(null); return }
  const right = x + r + 16 + sel.w < innerWidth - 8, tx = right ? x + r + 16 : clamp(x - sel.w / 2, 8, innerWidth - sel.w - 8), ty = right ? y - sel.h / 2 : y - r - sel.h - 18; $('tip').style.transform = `translate(${tx.toFixed(1)}px,${clamp(ty, 8, innerHeight - sel.h - 8).toFixed(1)}px)`;
}
// the filaments to light up: the prime being pointed at, or the one whose count was changed
function marked() { if (sel?.kind === 'hair') return [worn().a[sel.i * 4 + 1], 0]; if (during(PLACE.spoil)) { const p = SHOWN.find(p => count[p] !== truth[p]); if (p) return [order[p], 1] } return [-99, 0] }

// ---------- every frame ----------
let slow = 0;
function frame(now) {
  const raw = now - last, dt = last ? Math.min(.05, raw / 1000) : 0; last = now;
  if (!still) clock += dt; if (tried) tried.s += dt; flash *= Math.exp(-3.7 * dt); burst *= Math.exp(-7.5 * dt); skyTap.r += dt * Math.max(3, 20 * hands.cam.zoom); skyTap.k *= Math.exp(-1.6 * dt);
  if (playing) { S = Math.min(END, S + dt); if (S >= END) { playing = false; buttons() } } T = poster ? 47.5 : story(S);
  if (!document.hidden && raw > 45 && raw < 200 && !(own?.on && !own.hair)) { if (++slow > 60 && view.res > .6) { view.res *= .85; slow = 0 } } else slow = Math.max(0, slow - 1);
  const flat = poster ? 1 : 1 - .972 * (1 - ramp(T, 35, 43.5)), near = poster || own?.open ? 1 : 1 - ramp(T, 66, 72), idle = still ? 0 : .045, m = hands.mouse;
  const amb = flat * near, rest = [amb * (.07 * m.sy + idle * Math.sin(clock * .31)), amb * (-.07 * m.sx + idle * Math.cos(clock * .27))];
  if (dt) { hands.step(dt, rest); settle(dt); look(); if (hands.hold(dt)) look() } else look();
  prepare(); ownStep(dt, raw); askStep(dt); cues(); draw(now, dt); words();
  const speed = Math.min(1, Math.hypot(...hands.push) * .35 + Math.hypot(...hands.drift) * .25); sound.mood(Math.min(1, bright() + speed * .5), Math.max(strain, speed * .12));
  sound.tension(playing && T > 85.6 && T < 90.15 ? (T - 85.6) / 4.55 : 0); if (!poster) sound.hush(playing && T > 90.12 && T < BOOM ? 1 : T > 85 && T < BOOM ? ramp(T, 85, 87) * .7 : 0);
  requestAnimationFrame(frame);
}
const sent = location.hash.match(/^#(\d{1,2})-(\d{1,2})$/)?.slice(1).map(Number); // someone was sent a window
if (sent && sent[1] >= 1 && sent[1] <= 12 && sent[0] >= 1 && sent[0] <= 31) { form.pick(...sent); see(...sent, true); $('peq').innerHTML = sup(own.name); $('peq').classList.add('long'); $('pabout').textContent = `This window was painted from a date, ${own.date}. Each filament is one solution of its equation. The glass is the wave they add up to.` }
tiles(); buttons();
window.film = { under: (x, y) => { const h = mode() === 'sky' ? surface(x, y) : plane(x, y); return mode() === 'sky' ? h : slide([h[1], -h[0]], [-hands.lean[0], -hands.lean[1]]) }, at: s => { if (poster) { poster = false; opened() } go(s, false) }, play: () => { playing = true }, ask, hands, info: () => ({ lean: [...hands.lean], glass: { ...hands.glass }, cam: { ...hands.cam }, sel: sel?.name, S, T, W: view.W, H: view.H, res: view.res, nbReady, eqReady, strain, own: own && { on: own.on, open: own.open, at: own.at, of: own.tiles?.length, clocks: own.clocks, budget } }) };
requestAnimationFrame(frame);
