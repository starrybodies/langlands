// The wave covers an endless curved plane. The window is a round porthole onto it, and a view says which part it shows.
// A view [a, a', b, b'] is the motion w -> (A w + B) / (B* w + A*) of the disc, with A = a + a'i and B = b + b'i.
const S = Math.sqrt(23);
export const HOME = [1, 0, 0, 0];
const unit = m => { const k = 1 / Math.sqrt(m[0] * m[0] + m[1] * m[1] - m[2] * m[2] - m[3] * m[3]); return m.map(v => v * k) };
// first q, then p
export const after = (p, q) => unit([
  p[0] * q[0] - p[1] * q[1] + p[2] * q[2] + p[3] * q[3], p[0] * q[1] + p[1] * q[0] - p[2] * q[3] + p[3] * q[2],
  p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1], p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0]]);
// the straight slide that moves the middle of the disc to s
export const slideTo = s => { const k = 1 / Math.sqrt(1 - s[0] * s[0] - s[1] * s[1]); return [k, 0, s[0] * k, s[1] * k] };
// a motion of the upper half-plane, written as a motion of the disc
const disc = (a, b, c, d) => [(a + d) / 2, (b - c) / 2, (a - d) / 2, -(b + c) / 2];
// Two motions that bring the wave back to itself at t = 1: the disc turned upside down, and the disc rolled once around its dark eye.
export const WAYS = {
  turn: t => { const a = t * Math.PI / 2; return { view: [Math.cos(a), Math.sin(a), 0, 0], phase: -a } },
  roll: t => ({ view: disc(1, S * t, 0, 1), phase: 0 })
};

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a };
const bezout = (a, b) => { let [r, s, t, r1, s1, t1] = [a, 1, 0, b, 0, 1]; while (r1) { const q = Math.trunc(r / r1); [r, s, t, r1, s1, t1] = [r1, s1, t1, r - q * r1, s - q * s1, t - q * t1] } return r < 0 ? [-s, -t] : [s, t] };
const mod23 = n => ((n % 23) + 23) % 23, square = new Set(Array.from({ length: 22 }, (_, i) => (i + 1) ** 2 % 23)), chi = d => square.has(mod23(d)) ? 1 : -1;

// The wave repeats, so any far-off view equals one near home, up to a quarter turn of its phase.
// Bringing the view back keeps the sum short and sharp however far the glass has been dragged.
export function nearer(m) {
  let quarter = 0;
  for (let step = 0; step < 60; step++) {
    const [a, a1, b, b1] = m; // the middle of the view in the half-plane is i (A* + B) / (A* - B)
    const top = [a + b, b1 - a1], low = [a - b, -(a1 + b1)], L = low[0] ** 2 + low[1] ** 2, x = -(top[1] * low[0] - top[0] * low[1]) / L / S, y = 1 / L / S, turn = Math.round(x);
    if (turn) { m = after(disc(1, -S * turn, 0, 1), m); continue }
    let best = .999, pick = null;
    for (let c = 1; c <= 12; c++) { // half turns, combined with the symmetries that fix the level
      const d = Math.round(-c * x), size = 23 * ((c * x + d) ** 2 + (c * y) ** 2); if (size < best && gcd(c, 23 * d) === 1) { best = size; pick = [1, c, d] }
      if (c < 4) { const e = Math.round(-23 * c * x), s2 = (23 * c * x + e) ** 2 + (23 * c * y) ** 2; if (s2 < best && gcd(23 * c, e) === 1) { best = s2; pick = [0, c, e] } }
    }
    if (!pick) break;
    const [half, c, d] = pick;
    if (half) { const [p, r] = bezout(23 * d, -c); m = after(disc(S * p, r, c, S * d), m); quarter += chi(r) > 0 ? 1 : 3 } // f(gz) = i chi(b) (cz + d) f(z)
    else { const [p, r] = bezout(d, -23 * c); m = after(disc(p, r * S, c * S, d), m); quarter += chi(d) > 0 ? 0 : 2 }
  }
  return { view: m, quarter: quarter % 4 };
}
// part of the way back home. A view and its negative show the same place with the phase turned half way round.
export const homeward = (m, k) => {
  const n = Math.hypot(m[0], m[1]), s = [(m[2] * m[0] - m[3] * m[1]) / n / n, (m[2] * m[1] + m[3] * m[0]) / n / n], r = Math.hypot(...s), t = r ? Math.tanh(Math.atanh(Math.min(.9999, r)) * (1 - k)) / r : 0, turn = Math.atan2(m[1], m[0]), half = Math.abs(turn) > Math.PI / 2 ? turn - Math.sign(turn) * Math.PI : turn;
  const spin = half * (1 - k); return { view: after(slideTo([s[0] * t, s[1] * t]), [Math.cos(spin), Math.sin(spin), 0, 0]), quarter: half === turn ? 0 : 2 };
};
// what the shader needs: numerator and denominator of the point in the half-plane, as lines in w
export const lines = m => ({ D0: [m[0] - m[2], -m[1] - m[3]], D1: [m[2] - m[0], -m[3] - m[1]], N0: [m[0] + m[2], m[3] - m[1]], N1: [m[2] + m[0], m[1] - m[3]] });
