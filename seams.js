// The window repeats one piece of glass for ever. This finds the edges of that piece and of its copies, as arcs in the disc.
// The motions are z -> z + 1, those that fix level 23, and those combined with z -> -1/(23 z).
const S = Math.sqrt(23), gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a };
const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]], inverse = m => [m[3], -m[1], -m[2], m[0]];
const move = (m, [x, y]) => { const c = m[2] * x + m[3], d = m[2] * y, q = c * c + d * d, a = m[0] * x + m[1], b = m[0] * y; return [(a * c + b * d) / q, (b * c - a * d) / q] };
const disc = ([x, y]) => { const a = S * x, b = S * y, q = a * a + (b + 1) * (b + 1); return [(a * a + b * b - 1) / q, -2 * a / q] }; // (Sz - i) / (Sz + i)
const solve = (a, m) => { for (let x = 0; x < m; x++) if ((((a * x) % m) + m) % m === 1 % m) return x };

// the lowest walls of the piece that reaches up to the top eye: half circles |cz + d| = 1
function walls() {
  const all = [];
  for (let c = 1; c <= 14; c++) for (let d = -c; d <= c; d++) if (gcd(c, 23 * d) === 1) { const a = solve(23 * d, c) ?? 0, b = (23 * a * d - 1) / c; all.push({ at: -d / c, r: 1 / c / S, m: [S * a, b / S, S * c, S * d] }) }
  for (let c = 1; c <= 3; c++) for (let d = -23 * c; d <= 23 * c; d++) if (gcd(23 * c, d) === 1) { const a = solve(d, 23 * c), b = (a * d - 1) / 23 / c; all.push({ at: -d / 23 / c, r: 1 / 23 / c, m: [a, b, 23 * c, d] }) }
  const best = x => { let h = 0, w = null; for (const c of all) { const y = c.r * c.r - (x - c.at) ** 2; if (y > h + 1e-13) { h = y; w = c } } return w };
  const out = [], n = 20000; let from = -.5, now = best(-.5 + 1e-7);
  for (let i = 1; i <= n; i++) { const x = -.5 + i / n - (i === n ? 1e-7 : 0), w = best(x); if (w !== now || i === n) { const to = i === n ? .5 : ((now.r ** 2 - w.r ** 2) - (now.at ** 2 - w.at ** 2)) / 2 / (w.at - now.at); out.push({ ...now, from, to }); from = to; now = w } }
  return out;
}
export function seams(most = 260, K = 14) {
  const low = walls(), y = (w, x) => Math.sqrt(Math.max(1e-9, w.r ** 2 - (x - w.at) ** 2)), edge = [];
  for (const w of low) { const a = Math.atan2(y(w, w.from), w.from - w.at), b = Math.atan2(y(w, w.to), w.to - w.at), l = []; const f = t => Math.log(Math.tan(t / 2)), g = u => 2 * Math.atan(Math.exp(u)); for (let i = 0; i <= K; i++) { const t = g(f(a) + (f(b) - f(a)) * i / K); l.push([w.at + w.r * Math.cos(t), w.r * Math.sin(t)]) } edge.push(l) }
  const foot = y(low.at(-1), .5), side = []; for (let i = 0; i <= 3 * K; i++) side.push([.5, foot * Math.pow(60 / foot, i / 3 / K)]); edge.push(side);
  const steps = [[1, 1, 0, 1], [1, -1, 0, 1], ...low.flatMap(w => [w.m, inverse(w.m)])], key = m => { const s = m.find(v => Math.abs(v) > 1e-6) < 0 ? -1 : 1; return m.map(v => Math.round(v * s * 1e4)).join() };
  const seen = new Set(), copies = [], heart = [0, .3]; let queue = [[1, 0, 0, 1]]; seen.add(key(queue[0]));
  while (queue.length && copies.length < most) { queue.sort((p, q) => p.far - q.far); const m = queue.shift(); copies.push(m); for (const s of steps) { const n = mul(m, s), k = key(n); if (seen.has(k)) continue; seen.add(k); const w = disc(move(n, heart)); n.far = Math.hypot(...w); if (n.far < .9985) queue.push(n) } }
  const a = [], b = [], drawn = new Set();
  for (const m of copies) for (const l of edge) {
    const p = l.map(z => disc(move(m, z))), c = p[p.length >> 1], id = c.map(v => Math.round(v * 2e3)).join(); if (drawn.has(id)) continue; drawn.add(id);
    for (let i = 0; i + 1 < p.length; i++) { const u = p[i], v = p[i + 1], w = p[i + 2] || [2 * v[0] - u[0], 2 * v[1] - u[1]]; for (const [q, n, e] of [[u, v, -1], [u, v, 1], [v, w, -1], [v, w, -1], [u, v, 1], [v, w, 1]]) { a.push(...q, ...n); b.push(e, i / p.length) } }
  }
  return { a: new Float32Array(a), b: new Float32Array(b), n: b.length / 2, copies: copies.length, walls: low };
}
