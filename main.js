import * as M from './math.js';
import * as G from './shaders.js';
import { makeSound } from './sound.js';
import { makeHands, slide } from './hands.js';

const $ = i => document.getElementById(i), { TAU, N, primes } = M, LEVEL = 23;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t) }, ramp = (t, a, b) => ease((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- the numbers ----------
const truth = M.counts(0, 1, 1), base = M.waves(truth, LEVEL), top = M.peak(base, LEVEL);
const wrong = { ...truth, 5: 3 }, cracked = M.waves(wrong, LEVEL), crackedGap = M.gap(cracked, LEVEL, M.peak(cracked, LEVEL));
const order = Object.fromEntries(primes.map((p, i) => [p, i]));
const SHOWN = primes.slice(0, 18);

// ---------- the film ----------
const CH = [['Count', 0], ['Waves', 14], ['Window', 29], ['Break', 50], ['Sky', 66]], END = 110, STILLS = [12.5, 25.5, 48, 56, 110];
const BOOM = 90.9, AFTER = 101; // the sky catches; the sky is yours
const CAPS = [
  [.4, 5.4, 'x³ = x + 1, on a clock with 5 hours. Only x = 2 works: 8 and 3 land on the same hour.'.replace(/ (?=[=+]|2|1)|(?<=[=+]) /g, '\u00a0')],
  [5.8, 9.8, 'Do the same on a clock for every prime.'],
  [10, 14, 'Bright points are solutions. The counts follow no visible pattern.'],
  [15, 19.6, 'Let each count set the strength of one wave.'],
  [21.5, 28.2, 'Seen from the end, the waves pile up on each other.'],
  [30, 36, 'Add them together, one prime at a time.'],
  [37, 43.4, 'The glass stays loose until the two halves agree.'],
  [44.6, 47.4, 'Each filament is one solution of the equation, at one prime. No visible order.'],
  [47.6, 50.4, 'The glass is the wave they add up to. Perfect symmetry.'],
  [66.8, 73.4, 'This equation is not special. Its neighbours have windows of their own.'],
  [74.6, 79.4, 'Every point is another equation. The lit ones were known to have a wave.'],
  [79.9, 85.2, 'In 1967, Robert Langlands guessed that all of them do. Most of the sky stayed dark.'],
  [97.6, AFTER + 1.6, 'Every equation has a wave.'],
  [AFTER + 1.8, 1e9, 'Touch any point to meet its equation.']];
const yearAt = t => t < 80.3 ? 1967 : Math.min(2026, 1967 + (t - 80.3) / 4.7 * 59.5);
const num = n => Math.round(n).toLocaleString('en-US');
const FORM = [ // the same thing, as mathematicians write it
  [.8, 5.4, 'N<sub>5</sub> = #{ x mod 5 : x<sup>3</sup> = x + 1 } = 1'],
  [5.8, 14, () => 'N<sub>p</sub> = ' + SHOWN.slice(0, clamp(Math.floor((T - 5.2) / .36), 0, 18)).map(p => truth[p]).join(', ') + ', …'],
  [15, 21, 'a<sub>p</sub> = N<sub>p</sub> − 1'],
  [21.8, 28.4, 'a<sub>1</sub>cos 2πx + a<sub>2</sub>cos 4πx + a<sub>3</sub>cos 6πx + …'],
  [30, 43.6, () => '<big><b>𝔭</b> = ' + (primes[Math.max(0, primes.findLastIndex(p => heardAt(p) <= T))]) + '</big>f(z) = Σ a<sub>n</sub> q<sup>n</sup>, &nbsp;q = e<sup>2πiz</sup>'],
  [44.6, 50, 'f(z) = q ∏ (1 − q<sup>n</sup>)(1 − q<sup>23n</sup>)'],
  [51, 65.4, () => `f(−1/(23z)) <em class="${strain > .002 ? 'no' : ''}">${strain > .002 ? '≠' : '='}</em> −i√23 z f(z)`],
  [67, 73.4, 'level 23, 31, 59, 83, 87, 107, 139, …'],
  [74.6, 85.2, () => `<big>${Math.floor(yearAt(T))}</big>${num(litBy(yearAt(T)))} of ${num(EQ.length)} lit`],
  [BOOM + .5, 97.2, () => `<big>${num(litNow())}</big>of ${num(EQ.length)} lit`],
  [97.6, 1e9, '<big>L(s, ρ) = L(s, π)</big>']];
const BIG = [ // the few words that get the whole screen
  [86.3, 89.0, '29 December 2026<small>An unsigned proof appears. Eighteen million lines.</small>', 'date'],
  [BOOM + 1.15, 96, 'All of them.', 'all']];
const CAM = [ // time, eye, target
  [0, 0, -.05, 1.5, 0, -.05, 0], [5, .1, -.2, 1.75, 0, -.04, 0], [9.5, -.8, -3.2, 6.4, 0, -.2, 0], [14, 1.8, -5.6, 8.4, 0, -.2, 0],
  [18.5, 11.5, 5.4, 8.6, 1.2, -.5, -4.6], [21.5, 9.2, 4.2, 10., .8, -.3, -3.4], [25, .3, .3, 8.6, 0, 0, 0], [29, 0, 0, 5.4, 0, 0, 0],
  [31.5, 0, .02, 3.1, 0, -.12, 0], [36, 0, .1, 3.5, 0, .08, 0], [39.5, .4, .1, 4.5, 0, .32, 0], [42, .4, -.5, 4.1, 0, .06, 0], [45, 0, 0, 3.5, 0, 0, 0], [50, -.35, .25, 4.7, 0, 0, 0],
  [55, .9, -.5, 4.9, 0, 0, 0], [60, -.9, -.6, 4.7, 0, 0, 0],  [66, 0, 0, 4.9, 0, 0, 0], [70.5, -2.2, 1.6, 12, 0, 0, 0], [75.5, 2.6, -3.5, 27, 0, 0, 0],
  [80, 3, -15, 52, 0, 0, 0], [84.6, 0, -40, 86, 0, -4, 2], [86.8, 0, -7, 24, 0, 0, 0], [88.6, 0, 0, 3.5, 0, 0, 0], [BOOM, 0, 0, 3.1, 0, 0, 0],
  [91.4, 0, -.3, 5, 0, 0, 0], [91.9, 0, -1.6, 11, 0, 0, 0], [92.9, 0, -11, 36, 0, 0, 0], [93.9, 0, -24, 70, 0, 0, 0], [95, 0, -30, 118, 0, 0, 0], [97.4, 0, -14, 184, 0, 0, 0], [AFTER, 0, 0, 198, 0, 0, 0], [END, 0, 0, 198, 0, 0, 0]];
function camera(t) {
  t = clamp(t, 0, END); let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1], z = CAM[Math.max(0, i - 1)], c = CAM[Math.min(CAM.length - 1, i + 2)], h = b[0] - a[0], k = clamp((t - a[0]) / h), o = [];
  for (let j = 1; j < 7; j++) {
    const m0 = i ? (b[j] - z[j]) / (b[0] - z[0]) * h : 0, m1 = c === b ? 0 : (c[j] - a[j]) / (c[0] - a[0]) * h, k2 = k * k, k3 = k2 * k;
    o.push((2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * b[j] + (k3 - k2) * m1);
  }
  return o;
}
// the blast: where its front is, how small the glass has drawn in, how far the light has gone out
const frontAt = t => t < BOOM ? -10 : 51 * Math.pow(clamp((t - BOOM) / 5), 1.3);
const swellAt = t => t < 88.3 || t > BOOM + 3 ? 1 : t < BOOM ? mix(1, .012, Math.pow(clamp((t - 88.3) / 1.9), 2.2)) : 1 - Math.exp(-(t - BOOM) * 5) * Math.cos((t - BOOM) * 8);
const nightAt = t => t > BOOM ? 1 : ramp(t, 84.8, 87.6);
const heardAt = p => { const i = order[p]; return i < 18 ? 32.6 + i * .52 : 42 + (i - 18) / primes.length * 1.9 };

// ---------- state ----------
let T = 47.5, playing = false, poster = true, clock = 0, last = 0, mine = null, count = { ...truth };
let shift = [0, 0], cap = -1, big = -1, flash = 0, burst = 0;
const sound = makeSound();

// ---------- drawing machinery ----------
const cv = $('c'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
const okFloat = gl && gl.getExtension('EXT_color_buffer_float');
if (!okFloat) { document.body.insertAdjacentHTML('beforeend', '<p id="none">This browser cannot draw the piece. It needs WebGL 2 with floating-point colour.</p>'); $('poster').remove(); throw new Error('no WebGL 2 float targets') }
const fine = !!gl.getExtension('OES_texture_float_linear'), FMT = fine ? gl.RGBA32F : gl.RGBA16F, small = Math.min(innerWidth, innerHeight) < 600;

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h), s.split('\n').slice(0, 12).join('\n')); gl.attachShader(p, h) }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type] }
  return { p, u };
}
function use(g, vals) {
  gl.useProgram(g.p);
  for (const k in vals) { const e = g.u[k]; if (!e) continue; const [l, t] = e, v = vals[k];
    if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v) }
}
// attrs: name -> [data, size, divisor]
function mesh(g, attrs) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  for (const k in attrs) { const [d, n, div = 0] = attrs[k], l = gl.getAttribLocation(g.p, k); if (l < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); if (d instanceof Uint32Array) gl.vertexAttribIPointer(l, n, gl.UNSIGNED_INT, 0, 0); else gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(l, div) }
  gl.bindVertexArray(null); return v;
}
function target(w, h, fmt, filter = gl.LINEAR) {
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f) } };
}
const tex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) };
const P = { field: program(G.quadVS, G.fieldFS), win: program(G.windowVS, G.windowFS), corona: program(G.coronaVS, G.coronaFS), dust: program(G.dustVS, G.dustFS), wave: program(G.waveVS, G.waveFS), hall: program(G.hallVS, G.hallFS), star: program(G.starVS, G.starFS), back: program(G.quadVS, G.backFS), down: program(G.quadVS, G.downFS), up: program(G.quadVS, G.upFS), fin: program(G.quadVS, G.finalFS) };
const tri = new Float32Array([-1, -1, 3, -1, -1, 3]), full = mesh(P.field, { p: [tri, 2] });
const strip = n => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = a[i * 4 + 2] = i / (n - 1); a[i * 4 + 1] = -1; a[i * 4 + 3] = 1 } return a };
const square = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

// ---------- the wave as a texture ----------
const coefTex = gl.createTexture(), COEF_H = Math.ceil((N + 1) / 64), coefBuf = new Float32Array(64 * COEF_H);
gl.bindTexture(gl.TEXTURE_2D, coefTex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
const quick = target(small ? 512 : 768, small ? 512 : 768, FMT), sharp = target(small ? 1024 : 1536, small ? 1024 : 1536, FMT); let field = quick;
const COLS = 8, ROWS = 6, CELL = small ? 128 : 256, atlas = target(COLS * CELL, ROWS * CELL, gl.RGBA16F);
function paint(dst, a, level, x = 0, y = 0, n = dst.w) {
  coefBuf.set(a); tex(0, coefTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 64, COEF_H, 0, gl.RED, gl.FLOAT, coefBuf);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(x, y, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  use(P.field, { A: 0, S: Math.sqrt(level), N }); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLES, 0, 3);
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

// ---------- corona: every solution at every prime up to 2400 ----------
const CORONA = []; for (const p of primes) for (const x of M.solutions(p, 0, 1, 1)) CORONA.push(x / p * TAU, order[p], .13 + 1.05 * Math.pow(p, -.30), truth[p]);
const SEG = 26, cor = new Float32Array(CORONA), vCor = mesh(P.corona, { s: [strip(SEG), 2], a: [cor, 4, 1] }), vTip = mesh(P.corona, { s: [new Float32Array([1, 0]), 2, 0], a: [cor, 4, 1] });

// ---------- dust: every hour of every clock up to 600 ----------
const DUST = [], TRAIL = []; primes.filter(p => p <= 600).forEach((p, i) => { const l = M.solutions(p, 0, 1, 1), s = new Set(l); for (let x = 0; x < p; x++) { const nx = l.find(v => v >= x); DUST.push(p, x, i, s.has(x) ? s.size : 0); TRAIL.push(nx === undefined ? 0 : Math.exp(-(nx - x) / p * 7)) } });
for (let x = 0; x < 5; x += .02) { DUST.push(5, x, 2, 0); TRAIL.push(x < 2 ? .15 + x * .2 : .1) } // the rim of the first clock
const vDust = mesh(P.dust, { a: [new Float32Array(DUST), 4], trail: [new Float32Array(TRAIL), 1] });

// ---------- waves 1 to 60 ----------
const WAVES = 60, WSEG = small ? 500 : 1000, vWave = mesh(P.wave, { s: [strip(WSEG), 2], a: [new Float32Array(Array.from({ length: WAVES }, (_, i) => [i + 1, base[i + 1]]).flat()), 2, 1] });

// ---------- the sky ----------
const GOLD = Math.PI * (3 - Math.sqrt(5)), bowl = r => .0085 * r * r;
const NB = M.neighbours(COLS * ROWS); let nbReady = 0;
NB.forEach((e, i) => { const r = 1.88 * Math.sqrt(i + 2.1), t = (i + 1) * GOLD; Object.assign(e, { x: r * Math.cos(t), y: r * Math.sin(t), z: bowl(r), gm: 1 }) });
let vHall = null;
function hallMesh() { vHall = mesh(P.hall, { p: [square, 2], a: [new Float32Array(NB.flatMap(e => [e.x, e.y, e.z, 1.0])), 4, 1], b: [new Float32Array(NB.flatMap((e, i) => [i % COLS, i / COLS | 0, e.gm])), 3, 1] }) }
const EQ = M.equations(), pos = new Float32Array(EQ.length * 4), hue = new Float32Array(EQ.length * 2), sig = new Uint32Array(EQ.length * 2), sigs = []; let eqReady = 0, vStar = null;
const R0 = 1.88 * Math.sqrt(NB.length + 2.1) + .9;
EQ.forEach((q, i) => { const r = Math.sqrt(R0 * R0 + .088 * i), t = i * GOLD; pos.set([r * Math.cos(t), r * Math.sin(t), bowl(r), .315], i * 4) });
const year = EQ.map(q => M.known(q)), litBy = y => year.reduce((n, k) => n + (k && k <= y ? 1 : 0), 0);
const litNow = () => { const r = frontAt(T), n = clamp(Math.floor((r * r - R0 * R0) / .088), 0, EQ.length); return Math.max(litBy(2026), r < R0 ? 0 : n) };
function prepare() { // a little each frame
  if (nbReady < NB.length) {
    const e = NB[nbReady], a = M.waves(M.counts(e.a, e.b, e.c), e.D); e.gm = M.peak(a, e.D) * Math.sqrt(Math.sqrt(e.D)); // g = |F| sqrt(1-r^2) / sqrt(S)
    paint(atlas, a, e.D, (nbReady % COLS) * CELL, (nbReady / COLS | 0) * CELL, CELL); if (++nbReady === NB.length) hallMesh();
  }
  if (eqReady < EQ.length) {
    for (const end = Math.min(EQ.length, eqReady + 700); eqReady < end; eqReady++) {
      const q = EQ[eqReady], s = M.signature(q); sigs.push(s); let a = 0, b = 0, m = 0; for (let k = 0; k < 8; k++) { a |= s[k] << (4 * k); b |= s[k + 8] << (4 * k); m += s[k] + s[k + 8] }
      sig[eqReady * 2] = a >>> 0; sig[eqReady * 2 + 1] = b >>> 0; hue[eqReady * 2] = clamp((q.n - 2) / 11.6 + (m / 16 - 1) * .10 + .02); hue[eqReady * 2 + 1] = M.known(q) || 1e5;
    }
    if (eqReady === EQ.length) vStar = mesh(P.star, { p: [square, 2], a: [pos, 4, 1], sig: [sig, 2, 1], b: [hue, 2, 1] });
  }
}

// ---------- which wave are we looking at ----------
const midFilm = t => t < 53 ? 0 : t < 60 ? ramp(t, 53, 54.6) : 1 - ramp(t, 60, 62.2);
let painted = '', coefNow = base, strain = 0;
const blend = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = new Float32Array(N + 1); for (let i = 0; i <= N; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o };
function hear(now) {
  let key, a, moving = false;
  if (mine) { const k = ease((now - mine.t0) / 1300); a = blend(mine.from, mine.to, k); moving = k < 1; key = 'mine' + mine.t0 + (moving ? now : ''); strain = mix(mine.g0, mine.g1, k); if (!moving && mine.last) mine = null }
  else if (T < 45) { a = null; moving = true; key = 'b' + (T < 32 ? 0 : T.toFixed(3)); strain = clamp(1 - (T - 32) / 12) * .5 }
  else { const k = midFilm(T); a = blend(base, cracked, k); moving = k > 0 && k < 1; key = 'f' + k.toFixed(4); strain = k * crackedGap }
  if (key !== painted && !(T < 28.5 && !poster)) {
    if (!a) a = M.waves(truth, LEVEL, p => clamp((T - heardAt(p)) / .7) ** .7);
    coefNow = a; field = moving ? quick : sharp; paint(field, a, LEVEL); painted = key; if (!moving) sound.voice(a);
  }
}

// ---------- frame ----------
let W = 0, H = 0, res = 1, main = null, ms = null, depth = null, chain = [];
function size() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, cap = Math.sqrt(2.6e6 / (w * h * dpr * dpr)), k = dpr * Math.min(1, cap) * res;
  const nw = Math.max(2, Math.round(w * k)), nh = Math.max(2, Math.round(h * k)); if (nw === W && nh === H) return; W = nw; H = nh; cv.width = W; cv.height = H;
  main?.free(); chain.forEach(c => c.free()); if (ms) { gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); gl.deleteFramebuffer(ms.f) }
  main = target(W, H, gl.RGBA16F); const sm = Math.min(4, Math.max(0, ...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)));
  ms = { c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), f: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.RGBA16F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
  chain = []; for (let i = 1, x = W, y = H; i < 8 && Math.min(x, y) > 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); chain.push(target(x, y, gl.RGBA16F)) }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let VP = new Float32Array(16), eye = [0, 0, 5], lens = 1, aim = [0, 0, 0], basis = null;
function settle(dt) { // slide the picture sideways to make room for words
  const wide = innerWidth / innerHeight, side = poster || (T > 50 && T < 65.5), blast = T > 85 && T < 97;
  const to = blast ? [0, 0] : wide > 1.25 ? [poster ? .47 : side ? .36 : 0, 0] : wide < .85 ? [0, side ? .34 : .14] : [0, .06], k = poster && clock < 1.5 ? 1 : 1 - Math.exp(-dt * 2.2); shift = shift.map((v, i) => mix(v, to[i], k));
}
function look() {
  const c = camera(T), cam = hands.cam, wide = innerWidth / innerHeight, sway = still ? 0 : 1, near = 1 - ramp(T, 66, 72), after = T - BOOM, jolt = still || after < 0 || after > 2.5 ? 0 : .035 * Math.exp(-after * 2.6);
  const t = aim = [c[3] + cam.x, c[4] + cam.y, c[5] + cam.z], d = [c[0] - c[3], c[1] - c[4], c[2] - c[5]], L = Math.hypot(...d), R = L * cam.zoom, m = hands.mouse;
  const yaw = Math.atan2(d[0], d[2]) + cam.yaw + sway * (.035 * Math.sin(clock * .21) + m.sx * (.03 + .03 * near)) + jolt * Math.sin(T * 67), pit = clamp(Math.asin(d[1] / L) + cam.pitch + sway * (.03 * Math.sin(clock * .17 + 1) - m.sy * (.03 + .02 * near)) + jolt * Math.cos(T * 83), -1.35, 1.35);
  const e = eye = [t[0] + R * Math.sin(yaw) * Math.cos(pit), t[1] + R * Math.sin(pit), t[2] + R * Math.cos(yaw) * Math.cos(pit)];
  const z = unit([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), roll = cam.roll + sway * .04 * Math.sin(clock * .13) * ramp(T, 68, 74) + jolt * Math.sin(T * 51), x = unit(cross([Math.sin(roll), Math.cos(roll), 0], z)), y = cross(z, x), f = 1 / Math.tan(.349), fx = wide > 1 ? f / wide : f, fy = wide > 1 ? f : f * wide, n = .02, r = 500, A = (r + n) / (n - r), B = 2 * r * n / (n - r);
  lens = fy; basis = { x, y, z, fx, fy };
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1], p = [fx, 0, 0, 0, 0, fy, 0, 0, -shift[0], -shift[1], A, -1, 0, 0, B, 0];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += p[k * 4 + j] * v[i * 4 + k]; VP[i * 4 + j] = s }
}
// where a point on the screen lands: on a flat plane at height h, or on the bowl of the sky
const plane = (cx, cy, h = 0) => { const b = basis, a = (cx / innerWidth * 2 - 1 - shift[0]) / b.fx, c = (1 - cy / innerHeight * 2 - shift[1]) / b.fy, d = [0, 1, 2].map(i => b.x[i] * a + b.y[i] * c - b.z[i]), t = (h - eye[2]) / d[2]; return t > 0 && t < 900 ? [eye[0] + d[0] * t, eye[1] + d[1] * t, h] : null };
const surface = (cx, cy) => { let p = plane(cx, cy, aim[2]); for (let i = 0; i < 10 && p; i++) p = plane(cx, cy, bowl(Math.min(60, Math.hypot(p[0], p[1])))); return p };
const project = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * .5 + .5, .5 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * .5, w] };

const inks = [[0, [.004, .040, .030], [.001, .010, .012]], [14, [.006, .034, .030], [.004, .008, .012]], [31, [.030, .014, .010], [.001, .010, .010]], [44, [.006, .046, .032], [.001, .012, .012]], [51, [.006, .046, .032], [.001, .012, .012]], [54, [.085, .008, .006], [.016, .004, .008]], [60, [.085, .008, .006], [.016, .004, .008]], [63, [.006, .046, .032], [.001, .012, .012]], [74, [.002, .022, .026], [.001, .008, .012]], [84.6, [.002, .018, .020], [.001, .008, .010]], [87.5, [.0004, .003, .003], [.0002, .001, .0012]], [BOOM, [.0002, .001, .001], [.0001, .0006, .0006]], [91.0, [.055, .070, .018], [.006, .020, .012]], [92.4, [.010, .032, .018], [.001, .010, .010]], [AFTER, [.004, .024, .018], [.001, .009, .010]]];
function ink(t) { let i = 0; while (i < inks.length - 2 && t > inks[i + 1][0]) i++; const a = inks[i], b = inks[i + 1], k = ramp(t, a[0], b[0]); return [1, 2].map(j => a[j].map((v, q) => mix(v, b[j][q], k))) }
let quad = (g, u, dst) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H); use(g, u); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLES, 0, 3) };

function draw(now) {
  size(); hear(now);
  const time = clock, scale = H * lens, v = { VP, eye, time, scale };
  const curl = .972 * (1 - ramp(T, 35, 43.5)), grow = poster || T > BOOM ? 1 : ramp(T, 44, 49.5) * (1 - ramp(T, 87.4, 89.5)), lit = poster ? 1 : ramp(T, 29.6, 31.6), gm = top * Math.sqrt(Math.sqrt(LEVEL)), front = poster ? -10 : frontAt(T), swell = poster ? 1 : swellAt(T), night = poster ? 0 : nightAt(T), open = ramp(T, 66.5, 74), wake = ramp(T, 72, 77.5), giant = T > BOOM && !poster, touch = { hand: hands.hand, 'rip[0]': hands.rip };
  const k = still ? 0 : 1, lk = 1 - curl, lean = hands.lean, m = hands.mouse, lamp = [1.5 * Math.sin(time * .37) + m.sx * 1.4, 1.1 * Math.cos(time * .29) + m.sy * 1.2, 1.5];

  gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  const [c1, c2] = ink(poster ? 47 : T); use(P.back, { aspect: W / H, c1, c2, off: [shift[0] * W / H, shift[1]] }); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  if (lit > 0) {
    tex(0, field.t); use(P.win, { ...v, ...touch, swell, F: 0, lean, curl, gm, shake: poster ? 0 : T < 45 ? .75 : 1, relief: .26 * lk, lit: lit * (swell < 1 && !giant ? 1 + 5 * (1 / Math.max(.05, swell) - 1) * .5 : 1) * (giant ? 1 + 2.2 * Math.exp(-(T - BOOM) * 2.5) : 1), cell: .115, lamp });
    gl.bindVertexArray(vWin); gl.drawArrays(gl.TRIANGLES, 0, SHARD.n);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  if (open > 0 && vHall) {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); tex(0, atlas.t); use(P.hall, { ...v, F: 0, grid: [COLS, ROWS], open, night, front }); gl.bindVertexArray(vHall); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NB.length); gl.blendFunc(gl.ONE, gl.ONE);
  }
  const behind = poster ? 1 : ramp(T, 44.5, 49) * (1 - ramp(T, 66, 69.5));
  if (behind > 0) { use(P.dust, { ...v, clock: 99, morph: 0, out_: 1, behind }); gl.bindVertexArray(vDust); gl.drawArrays(gl.POINTS, 0, DUST.length / 4) }
  if (T < 19.5 && !poster) { use(P.dust, { ...v, clock: T, morph: ramp(T, 14, 18.4), behind: 0, out_: 1 - ramp(T, 17.2, 19.4) }); gl.bindVertexArray(vDust); gl.drawArrays(gl.POINTS, 0, DUST.length / 4) }
  if (T > 15 && T < 32.5 && !poster) { use(P.wave, { ...v, draw: clamp((T - 15.6) / 4.6), fold: ramp(T, 21.8, 25.6), fade: 1 - ramp(T, 29.8, 32.2), shift: time * .035 }); gl.bindVertexArray(vWave); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, WSEG * 2, WAVES) }
  if (grow > 0) {
    const heard = poster || T > 50 ? (time * 9) % 420 - 20 : (T - 44) * 66, size = giant ? clamp(front, .3, 49) : 1, [chosen, bad] = marked();
    const u = { ...v, lean: giant ? [0, 0] : lean, hand: giant ? [0, 0, 0] : hands.hand, grow, heard, big: size, lift: giant ? bowl(size) : 0, chosen, wrong: bad, glow: giant ? 1 + 3.5 * Math.exp(-(T - BOOM) * .9) : 1 + 2.5 * ramp(T, 86, 88.4) };
    gl.bindVertexArray(vCor); use(P.corona, { ...u, tip: 0 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2, cor.length / 4);
    gl.bindVertexArray(vTip); use(P.corona, { ...u, tip: 1 }); gl.drawArraysInstanced(gl.POINTS, 0, 1, cor.length / 4);
  }
  if (wake > 0 && vStar) { tex(0, field.t); use(P.star, { ...v, F: 0, gm, front, wake, night, year: yearAt(T), mosaic: ramp(T, 94.6, 98.6), tap: [...skyTap.at, skyTap.r, skyTap.k], sel: sel?.kind === 'star' ? pos.slice(sel.i * 4, sel.i * 4 + 3) : [999, 999, 0] }); gl.bindVertexArray(vStar); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, EQ.length) }
  gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  chain.forEach((c, i) => { const s = i ? chain[i - 1] : main; tex(0, s.t); quad(P.down, { F: 0, px: [1 / s.w, 1 / s.h], first: i ? 0 : 1 }, c) });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = chain.length - 1; i > 0; i--) { tex(0, chain[i].t); quad(P.up, { F: 0, px: [1 / chain[i].w, 1 / chain[i].h], k: .86 }, chain[i - 1]) }
  gl.disable(gl.BLEND); 
  const heart = project(0, 0, 0);
  tex(0, main.t); tex(1, chain[0].t); quad(P.fin, { F: 0, B: 1, bloom: poster || !giant ? .115 : mix(.24, .15, ramp(T, BOOM, 97)), flash, burst, rays: giant && !still ? 1.05 * Math.exp(-(T - BOOM) * .7) : 0, aspect: W / H, shock: giant && !still ? [heart[0], 1 - heart[1], (T - BOOM) * .75, Math.exp(-(T - BOOM) * 1.5)] : [.5, .5, 9, 0], time: k * time, dim: poster ? 1 : ramp(T, -.1, .8) * .999 + .001 });
}

// ---------- words, sounds and controls ----------
const icon = { play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM16 8c2 2 2 6 0 8l1.4 1.4c2.8-2.8 2.8-8 0-10.8z"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM16 9l5 6m0-6l-5 6" stroke="currentColor" stroke-width="1.6"/></svg>' };
$('play').insertAdjacentHTML('afterend', CH.map(([n], i) => `<button class="ch" data-i="${i}">${n}<i><b></b></i></button>`).join(''));
$('hours').innerHTML = '01234'.replace(/./g, d => `<span>${d}</span>`);
const show = (id, on) => $(id).classList.toggle('off', !on), set = (e, k, v) => { if (e[k] !== v) e[k] = v };
function tiles() { $('tiles').innerHTML = SHOWN.map(p => `<button id="p${p}" class="${count[p] !== truth[p] ? 'bad' : ''}" aria-label="Prime ${p}, count ${count[p]}"><span>${p}</span><i>${'<s></s>'.repeat(count[p])}</i></button>`).join('') }
let film5 = false, prev = T, mathNow = '';
// the series itself, set in a ring around the window. Changed terms turn red.
let ringKey = '';
function series(a) {
  let o = '', used = 0; for (let n = 1; n <= 400 && used < 246; n++) {
    const c = Math.round(a[n]), was = Math.round(base[n]); if (!c && !was) continue;
    const t = (c < 0 ? ' − ' : n > 1 ? ' + ' : '') + (Math.abs(c) === 1 ? '' : Math.abs(c)) + 'q' + (n > 1 ? `<tspan dy="-.56em" font-size=".64em">${n}</tspan><tspan dy=".36em">\u200a</tspan>` : ''); used += 4 + (Math.abs(c) !== 1) + .62 * String(n).length; o += c === was ? t : `<tspan class="no">${t}</tspan>`;
  } return o + ' + …';
}
function fit() { // the last term must meet the first without touching it
  const t = $('q').parentNode; t.style.fontSize = '20px'; const L = t.getComputedTextLength(); if (L) t.style.fontSize = Math.min(27, 20 * 2790 / L) + 'px';
}
document.fonts.ready.then(() => { ringKey = '' });
function ringText() {
  const on = poster ? 1 : ramp(T, 34, 37) * (1 - ramp(T, 66, 68.5)) + ramp(T, 86.6, 87.8) * (1 - ramp(T, 89.4, 90)), el = $('ring'); el.style.opacity = on; if (!on) return;
  const k = T < 45 && !poster ? 'h' + primes.findLastIndex(p => heardAt(p) + .5 <= T) : mine ? 'm' + mine.t0 : midFilm(T) > .5 ? 'x' : 'full';
  if (k !== ringKey) { ringKey = k; const h = +k.slice(1); $('q').innerHTML = series(k[0] === 'h' ? M.waves(truth, LEVEL, p => order[p] <= h ? 1 : 0) : mine ? mine.to : k === 'x' ? cracked : base); fit() }
  const R = 1.80 * (poster ? 1 : swellAt(T)), c = project(0, 0, 0), x = project(R, 0, 0), y = project(0, R, 0), w = innerWidth, g = innerHeight, s = 1 / 450;
  el.style.transform = `matrix(${(x[0] - c[0]) * w * s},${(x[1] - c[1]) * g * s},${(c[0] - y[0]) * w * s},${(c[1] - y[1]) * g * s},${c[0] * w},${c[1] * g}) rotate(${clock * 1.6 + 900 * Math.pow(clamp((T - 86.6) / 3.4), 3)}deg)`;
}
function words() {
  ringText(); if (poster) return;
  const i = CAPS.findIndex(c => T >= c[0] && T < c[1]);
  if (i !== cap) { cap = i; if (i >= 0) $('cap').textContent = CAPS[i][2]; show('cap', i >= 0) }
  const b = BIG.findIndex(c => T >= c[0] && T < c[1]);
  if (b !== big) { big = b; if (b >= 0) { $('big').innerHTML = BIG[b][2]; $('big').className = 'off ' + BIG[b][3]; void $('big').offsetWidth } show('big', b >= 0) }
  if (b >= 0 && !still) { const s = T - BIG[b][0]; $('big').style.scale = BIG[b][3] === 'all' ? 1 + .9 * Math.exp(-s * 5) + .012 * s : 1 + .010 * s }
  const hold = playing && T > 85.8 && T < 97; show('scrim', !hold); $('bar').classList.toggle('low', hold);
  show('links', T > AFTER); document.body.classList.toggle('end', T > AFTER); show('out', mode() === 'sky' && T > AFTER && hands.cam.zoom < .55); follow();
  show('panel', T > 51 && T < 65.4);
  const fo = FORM.find(c => T >= c[0] && T < c[1]), ht = fo ? (typeof fo[2] === 'string' ? fo[2] : fo[2]()) : ''; show('math', !!fo); if (fo && ht !== mathNow) $('math').innerHTML = mathNow = ht;
  if (T >= 50 && T < 66 && !mine) { const b = T >= 53 && T < 60.6; if (b !== film5) { film5 = b; count = b ? { ...wrong } : { ...truth }; tiles() } }
  set($('num'), 'textContent', (T >= 50 && T < 66 ? strain : 0).toFixed(3));
  document.querySelectorAll('.ch').forEach((b, j) => { const a = CH[j][1], z = CH[j + 1]?.[1] ?? END; b.classList.toggle('on', T >= a && (T < z || j === 4)); b.querySelector('b').style.width = clamp((T - a) / (z - a)) * 100 + '%' });
  const lab = ramp(T, .3, 1.2) * (1 - ramp(T, 4.6, 5.6)); $('hours').style.opacity = lab;
  if (lab > 0) [...$('hours').children].forEach((s, x) => { const q = project(.335 * Math.sin(x / 5 * TAU), .335 * Math.cos(x / 5 * TAU), 0); s.style.transform = `translate(${q[0] * innerWidth}px,${q[1] * innerHeight}px) translate(-50%,-50%)`; s.style.color = x === 2 ? 'var(--sun)' : 'var(--dim)' });
}
function cues() { // things that happen once as time passes
  const hit = t => prev < t && T >= t && T - prev < 1;
  if (hit(.6)) sound.pluck(5, .16);
  for (let i = 0; i < 18; i++) { if (hit(5.4 + i * .42) && truth[SHOWN[i]]) sound.pluck(i % 11 + 2, .07); if (hit(heardAt(SHOWN[i]))) { flash = .10; const c = truth[SHOWN[i]]; if (c) for (let j = 0; j < c; j++) sound.pluck(i % 12 + j * 2, .13); else sound.pluck(i % 5 - 5, .10) } }
  if (hit(44)) { flash = .8;[0, 2, 4, 7, 9].forEach((s, i) => setTimeout(() => sound.pluck(s + 3, .14), i * 90)) }
  if (hit(53.2)) { sound.crash(); flash = .4 }
  if (hit(61.8)) { flash = .5;[0, 3, 5, 8].forEach((s, i) => setTimeout(() => sound.pluck(s + 3, .12), i * 80)) }
  if (T > 66.5 && T < 74 && Math.floor(T * 5) !== Math.floor(prev * 5) && T > prev) sound.pluck((T * 7 | 0) % 14, .05);
  for (const t of [86.3, 87.3, 88.1, 88.7, 89.1, 89.4, 89.65, 89.85, 90.02]) if (hit(t)) sound.thump(.55);
  if (T > 80.3 && T < 85 && Math.floor(yearAt(T)) !== Math.floor(yearAt(prev))) sound.pluck(Math.floor(yearAt(T)) === 1981 || Math.floor(yearAt(T)) === 1989 ? 9 : -4, Math.floor(yearAt(T)) === 1981 || Math.floor(yearAt(T)) === 1989 ? .12 : .03);
  if (hit(BOOM)) { sound.hush(0); sound.boom(); burst = still ? 0 : 5; if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([30, 40, 220]) }
  if (T > BOOM + .4 && T < 97 && Math.floor(T * 11) !== Math.floor(prev * 11) && T > prev) sound.pluck(Math.floor((T - BOOM) * 2.4) + (Math.random() * 6 | 0), .06);
  prev = T;
}
const bright = () => poster ? .3 : T < 14 ? .08 : T < 29 ? .22 : T < 44 ? mix(.15, .5, (T - 29) / 15) : T < 66 ? .42 : T < 80 ? .16 : T < BOOM ? mix(.16, .02, ramp(T, 80, 85)) : mix(.95, .5, ramp(T, BOOM, AFTER));

function go(t, run = !still) { T = t; prev = t - .01; mine = null; count = { ...truth }; film5 = false; hands.reset(); point(null); burst = 0; painted = ''; cap = big = -2; tiles(); playing = run; buttons() }
function buttons() { $('play').innerHTML = playing ? icon.pause : icon.play; $('play').setAttribute('aria-label', playing ? 'Pause' : T >= END ? 'Play again' : 'Play'); $('snd').innerHTML = sound.on ? icon.on : icon.off; $('snd').setAttribute('aria-label', sound.on ? 'Turn sound off' : 'Turn sound on') }
function begin(loud) { sound.start(base); sound.mute(!loud); poster = false; opened(); go(still ? STILLS[0] : 0) }
$('begin').onclick = () => begin(true); $('quiet').onclick = () => begin(false);
const jump = i => go(still ? STILLS[i] : CH[i][1]);
const chapter = () => { let i = CH.length - 1; while (T < CH[i][1]) i--; return i };
function toggle() { if (still) { jump((chapter() + 1) % 5); return } if (T >= END) go(0); else { if (!playing && mine) mend(); playing = !playing } buttons() }
$('play').onclick = toggle; $('snd').onclick = () => { sound.start(coefNow); sound.mute(sound.on); buttons() };
$('bar').addEventListener('click', e => { const b = e.target.closest('.ch'); if (b) jump(+b.dataset.i) });
addEventListener('keydown', e => { if (poster || e.target.closest?.('#tiles')) return; if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); toggle() } if (e.key === 'ArrowRight') jump(Math.min(4, chapter() + 1)); if (e.key === 'ArrowLeft') jump(Math.max(0, chapter() - 1)) });
function change(next, lastOne) { const to = M.waves(next, LEVEL), g1 = M.gap(to, LEVEL, M.peak(to, LEVEL)); mine = { from: coefNow, to, g0: strain, g1, t0: performance.now(), last: lastOne }; if (g1 > strain + .02) { sound.crash(); flash = .35 } else if (g1 < .001) { flash = .4; sound.pluck(7, .12); sound.pluck(10, .1) } count = next; tiles() }
function mend() { if (T > 52.9) T = Math.max(T, 62.3); change({ ...truth }, true); }
$('tiles').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = +b.id.slice(1); playing = false; change({ ...count, [p]: (count[p] + 1) % 4 }); buttons(); $('p' + p).focus() };
$('heal').onclick = () => { playing = false; mend(); mine.last = false; buttons() };

// ---------- touch: slide the glass, drag the sky, read what you point at ----------
const mode = () => poster ? 'glass' : playing && T > 85 && T < 97 ? 'none' : T >= 43.5 && T < 66 ? 'glass' : T >= 72 ? 'sky' : 'free';
const skyTap = { at: [0, 0], r: 99, k: 0 }; let sel = null;
const hands = makeHands({
  cv, mode, plane, surface, rise: bowl, aim: () => aim, unit: () => Math.max(150, lens / Math.hypot(eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]) * innerHeight / 2), home: () => poster || playing,
  press(x, y) { if (mode() !== 'glass') return; const h = plane(x, y); if (!h || Math.hypot(h[0], h[1]) > 1) return; hands.ripple(h[0], h[1], .8); sound.pluck(Math.round((1 - Math.hypot(h[0], h[1])) * 9) + 1, .07) },
  hover(x, y) { if (hands.flying) return; const h = x < 0 ? null : find(x, y, 20); if (h || !sel?.pinned) point(h) },
  tap(x, y, finger) {
    const h = find(x, y, finger ? 34 : 22); if (h) h.pinned = true; point(h); if (mode() !== 'sky') { if (h) sound.pluck(primes.indexOf(h.p) % 12 + 3, .1); return }
    const s = surface(x, y); if (s) Object.assign(skyTap, { at: [s[0], s[1]], r: 0, k: 1 }); if (!h) return; sound.pluck(6, .1); sound.pluck(9, .07);
    if (T > AFTER) { playing = false; buttons(); const c = camera(T), q = h.at(); hands.fly({ x: q[0] - c[3], y: q[1] - c[4], z: q[2] - c[5], zoom: h.kind === 'star' ? .0125 * 1.5 : .034 }) }
  }
});
$('out').onclick = () => { point(null); hands.fly({ x: 0, y: 0, z: 0, zoom: 1 }, 1.9) };
// where a filament is right now, the same sum the shader does
function hair(i, k) {
  const a = cor[i * 4], b = slide([Math.cos(a), Math.sin(a)], hands.lean), ph = Math.atan2(b[0], -b[1]), se = a * 43.7 % 1, t = clock, len = cor[i * 4 + 2] * (1 + .05 * Math.sin(t * .9 + se * 20));
  const w = (k * k * .22 * Math.sin(t * .62 + ph * 3 + k * 1.8) + k * .055 * Math.sin(t * 1.9 + se * 40 - k * 5)) * Math.min(len * 1.6, 1), r = 1.004 + len * k * (1 - .12 * k); return [r * Math.cos(ph + w), r * Math.sin(ph + w), 0];
}
function find(cx, cy, reach) {
  let best = reach, hit = null; const m = mode(), near = (q, rad, o) => { const s = project(q[0], q[1], q[2]); if (s[2] < .1) return; const d = Math.hypot(s[0] * innerWidth - cx, s[1] * innerHeight - cy) - rad * lens / s[2] * innerHeight * .4; if (d < best) { best = d; hit = o } };
  if (m === 'glass' && (poster || T > 46)) { for (let i = 0; i < CORONA.length / 4; i++) for (const k of [1, .6]) near(hair(i, k), 0, i); if (hit === null) return null; const i = hit, p = primes[cor[i * 4 + 1]], x = Math.round(cor[i * 4] / TAU * p), y = (x + 1) % p; return { kind: 'hair', i, p, at: () => hair(i, 1), name: `x = ${num(x)}`, note: `On a clock with ${num(p)} hours, x³ and x + 1 both land on ${num(y)}.` } }
  if (m !== 'sky' || (T > 84 && T < 97)) return null;
  near([0, 0, 0], 1, { a: 0, b: 1, c: 1, x: 0, y: 0, z: 0, label: 'x³ = x + 1' }); for (const q of NB) near([q.x, q.y, q.z], 1, q);
  if (T > 74 && best > 0) for (let i = 0; i < EQ.length; i++) near([pos[i * 4], pos[i * 4 + 1], pos[i * 4 + 2]], .1, i);
  if (hit === null) return null; const star = typeof hit === 'number', s = star ? sigs[hit] : hit.s || (hit.s = primes.slice(0, 6).map(p => M.solutions(p, hit.a, hit.b, hit.c).length)); if (!s) return null;
  return { kind: star ? 'star' : 'window', i: hit, at: star ? () => pos.slice(hit * 4, hit * 4 + 3) : () => [hit.x, hit.y, hit.z], name: star ? M.label(EQ[hit]) : hit.label, note: star ? `Each petal is one prime’s count of solutions: ${[...s].slice(0, 6).join(', ')}, …` : 'Solutions at 2, 3, 5, 7, 11, 13: ' + [...s].slice(0, 6).join(', ') };
}
function point(h) { // show what is being pointed at
  const tip = $('tip'); if (h && sel && h.kind === sel.kind && h.i === sel.i) { sel.pinned ||= h.pinned; return } sel = h; tip.hidden = !h; cv.classList.toggle('on', !!h); if (!h) return;
  tip.innerHTML = h.name.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, d => `<sup>${[...d].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')}</sup>`) + `<small>${h.note.replace('x³', 'x<sup>3</sup>')}</small>`; h.w = tip.offsetWidth; h.h = tip.offsetHeight;
}
function follow() { // the label rides with the thing it names
  if (!sel) return; if (sel.kind === 'hair' ? mode() !== 'glass' : mode() !== 'sky') { point(null); return }
  const q = project(...sel.at()), x = q[0] * innerWidth, y = q[1] * innerHeight, rad = sel.kind === 'hair' ? 8 : (sel.kind === 'star' ? .2 : 1) * lens / q[2] * innerHeight / 2, r = Math.min(rad, innerHeight * .3); if (x < -60 || x > innerWidth + 60 || y < -60 || y > innerHeight + 60) { if (!hands.flying) point(null); return }
  const right = x + r + 16 + sel.w < innerWidth - 8, tx = right ? x + r + 16 : clamp(x - sel.w / 2, 8, innerWidth - sel.w - 8), ty = right ? y - sel.h / 2 : y - r - sel.h - 18; $('tip').style.transform = `translate(${tx.toFixed(1)}px,${clamp(ty, 8, innerHeight - sel.h - 8).toFixed(1)}px)`;
}
// the filaments to light up: the prime being pointed at, or the one whose count was changed
function marked() { if (sel?.kind === 'hair') return [cor[sel.i * 4 + 1], 0]; if (T >= 50 && T < 66 && !poster) { const p = SHOWN.find(p => count[p] !== truth[p]); if (p) return [order[p], 1] } return [-99, 0] }

function opened() { show('poster', false); show('bar', true); show('scrim', true); $('orbit').className = '' }
let slow = 0;
function frame(now) {
  const dt = last ? Math.min(.05, (now - last) / 1000) : 0; const raw = now - last; last = now;
  if (!still) clock += dt; flash *= Math.exp(-3.7 * dt); burst *= Math.exp(-7.5 * dt); skyTap.r += dt * Math.max(3, 20 * hands.cam.zoom); skyTap.k *= Math.exp(-1.6 * dt);
  if (playing) { T = Math.min(END, T + dt); if (T >= END) { playing = false; buttons() } }
  if (!document.hidden && raw > 45 && raw < 200) { if (++slow > 60 && res > .6) { res *= .85; slow = 0 } } else slow = Math.max(0, slow - 1);
  const flat = poster ? 1 : 1 - .972 * (1 - ramp(T, 35, 43.5)), near = 1 - ramp(T, 66, 72), idle = still ? 0 : .045, ms_ = hands.mouse;
  const amb = flat * near, rest = [amb * (.07 * ms_.sy + idle * Math.sin(clock * .31)), amb * (-.07 * ms_.sx + idle * Math.cos(clock * .27))];
  if (dt) { hands.step(dt, rest); settle(dt); look(); if (hands.hold(dt)) look() } else look();
  prepare(); cues(); draw(now); words();
  const speed = Math.min(1, Math.hypot(...hands.push) * .35); sound.mood(Math.min(1, bright() + speed * .5), Math.max(strain, speed * .12));
  sound.tension(playing && T > 85.6 && T < 90.15 ? (T - 85.6) / 4.55 : 0); if (!poster) sound.hush(playing && T > 90.12 && T < BOOM ? 1 : T > 85 && T < BOOM ? ramp(T, 85, 87) * .7 : 0);
  requestAnimationFrame(frame);
}
tiles(); buttons(); window.film = { under: (x, y) => { const h = mode() === 'sky' ? surface(x, y) : plane(x, y); return mode() === 'sky' ? h : slide([h[1], -h[0]], [-hands.lean[0], -hands.lean[1]]) }, at: t => { if (poster) { poster = false; opened() } go(t, false) }, play: () => { playing = true }, info: () => ({ lean: [...hands.lean], cam: { ...hands.cam }, sel: sel?.name, T, W, H, res, nbReady, eqReady, strain }) };
requestAnimationFrame(frame);
