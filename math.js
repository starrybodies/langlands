// Everything on screen starts here, with counting.
export const N = 2400, TAU = 2 * Math.PI;

export const primes = [];
const least = new Int32Array(N + 1), rest = new Int32Array(N + 1), part = new Int32Array(N + 1);
for (let i = 2; i <= N; i++) if (!least[i]) { primes.push(i); for (let j = i; j <= N; j += i) if (!least[j]) least[j] = i }
for (let n = 2; n <= N; n++) { let m = n, q = 1; while (m % least[n] === 0) { m /= least[n]; q *= least[n] } rest[n] = m; part[n] = q }

// solutions of x^3 = a x^2 + b x + c on a clock with p hours
export function solutions(p, a, b, c) {
  const s = [], m = v => ((v % p) + p) % p, A = m(a), B = m(b), C = m(c);
  for (let x = 0; x < p; x++) if ((((x - A) * x % p - B) % p * x - C) % p === 0) s.push(x);
  return s;
}
export function counts(a, b, c) { const o = {}; for (const p of primes) o[p] = solutions(p, a, b, c).length; return o }

// the counts at the primes fix the strength of every wave
export function waves(cnt, level, heard) {
  const a = new Float32Array(N + 1); a[1] = 1;
  for (let n = 2; n <= N; n++) {
    if (rest[n] > 1) { a[n] = a[part[n]] * a[rest[n]]; continue }
    const p = least[n], s = heard ? heard(p) : 1, ap = (cnt[p] - 1) * s, chi = (level % p === 0 ? 0 : cnt[p] === 1 ? -1 : 1) * s;
    a[n] = n === p ? ap : ap * a[n / p] - chi * a[n / p / p];
  }
  return a;
}

// size of the wave at a point of the disc, used to compare the two halves
export function size(a, level, u, v) {
  const S = Math.sqrt(level), d2 = (1 - u) ** 2 + v * v, y = (1 - u * u - v * v) / d2 / S, x = -2 * v / d2 / S;
  const top = Math.min(N, Math.ceil(16 / (TAU * y)) + 2); let re = 0, im = 0;
  for (let n = 1; n <= top; n++) if (a[n]) { const e = a[n] * Math.exp(-TAU * n * y), t = TAU * ((n * x) % 1); re += e * Math.cos(t); im += e * Math.sin(t) }
  return Math.hypot(re, im) * Math.sqrt(y);
}
const spots = [];
for (const r of [.15, .3, .45, .6, .72, .82, .9, .95]) for (let k = 0; k < 14; k++) { const t = (k + .5) / 14 * Math.PI - Math.PI / 2; spots.push([r * Math.cos(t), r * Math.sin(t)]) }
export const peak = (a, level) => Math.max(...spots.map(p => size(a, level, ...p)));
export const gap = (a, level, top) => Math.max(...spots.map(([u, v]) => Math.abs(size(a, level, u, v) - size(a, level, -u, v)))) / top;

const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
export function text(n, terms) { // terms: [coefficient, power]
  let s = '';
  for (const [c, k] of terms) if (c) {
    const m = Math.abs(c), body = k ? (m > 1 ? m : '') + 'x' + (k > 1 ? sup(k) : '') : String(m);
    s += s ? (c < 0 ? ' − ' : ' + ') + body : (c < 0 ? '−' : '') + body;
  }
  return 'x' + sup(n) + ' = ' + s;
}

// neighbours of x^3 = x + 1: cubics with one real root and squarefree discriminant -D.
// Each has a wave of level D, so each has a window.
export function neighbours(max) {
  const best = new Map(), free = n => { for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) return false; return true };
  for (let a = -1; a <= 1; a++) for (let b = -9; b <= 9; b++) for (let c = -9; c <= 9; c++) {
    if (!c) continue;
    let root = false; for (let r = -9; r <= 9; r++) if (r && r ** 3 === a * r * r + b * r + c) root = true;
    if (root) continue;
    const A = -a, B = -b, C = -c, D = -(A * A * B * B - 4 * B ** 3 - 4 * A ** 3 * C + 18 * A * B * C - 27 * C * C);
    if (D <= 23 || !free(D)) continue;
    const w = Math.abs(a) * 1.1 + Math.abs(b) + Math.abs(c) + (c < 0 ? .3 : 0) + (b < 0 ? .2 : 0);
    if (!best.has(D) || best.get(D).w > w) best.set(D, { D, a, b, c, w });
  }
  return [...best.values()].sort((p, q) => p.D - q.D).slice(0, max).map(e => ({ ...e, label: text(3, [[e.a, 2], [e.b, 1], [e.c, 0]]) }));
}

// the sky: x^n = a x^k + b, ordered by degree, then by size of the numbers
export const TIERS = [[2, 110], [3, 260], [4, 700], [5, 1900], [6, 2100], [7, 2300], [8, 2500], [9, 2700], [10, 2800], [11, 2900], [12, 3000], [13, 3000]];
export const SKY = 16; // counts at the first 16 primes are stored with every star
export function equations() {
  const all = [];
  for (const [n, want] of TIERS) {
    const tier = [];
    for (let h = 1; tier.length < want; h++) for (let a = -h; a <= h; a++) for (const b of new Set([h - Math.abs(a), Math.abs(a) - h])) {
      if (!b) continue;
      let root = false; for (let r = -Math.abs(b); r <= Math.abs(b) && !root; r++) if (r) for (let k = 1; k < n; k++) if (r ** n === a * r ** k + b) root = true;
      if (root) continue;
      if (!a) { tier.push({ n, k: 0, a, b }); continue }
      for (let k = 1; k < n; k++) tier.push({ n, k, a, b });
    }
    all.push(...tier.slice(0, want));
  }
  return all;
}
const pows = primes.slice(0, SKY).map(p => { const t = []; for (let e = 0; e <= 13; e++) { const r = new Uint8Array(p); for (let x = 0; x < p; x++) { let v = 1; for (let i = 0; i < e; i++) v = v * x % p; r[x] = v } t.push(r) } return t });
export function signature(q) {
  const o = new Uint8Array(SKY);
  for (let i = 0; i < SKY; i++) {
    const p = primes[i], t = pows[i], A = ((q.a % p) + p) % p, B = ((q.b % p) + p) % p; let c = 0;
    for (let x = 0; x < p; x++) if (t[q.n][x] === (A * t[q.k][x] + B) % p) c++;
    o[i] = Math.min(c, 15);
  }
  return o;
}
// the year each was known to have a wave: quadratics and cubics by 1967, quartics with Tunnell's theorem (1981),
// pure roots x^n = b with Arthur and Clozel's base change (1989). 0: not one of these families.
export const known = q => q.n < 4 ? 1960 : q.n === 4 ? 1981 : q.a === 0 ? 1989 : 0;
export const label = q => text(q.n, [[q.a, q.k], [q.b, 0]]);
