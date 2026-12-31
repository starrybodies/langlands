// A visitor's own equation, x^3 + d x = m, worked out from nothing: count on every clock, then turn the counts into a wave.
import * as M from './math.js';
import { sup } from './script.js';
const $ = i => document.getElementById(i), num = n => n.toLocaleString('en-US');
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const nameOf = (d, m) => `x³ + ${d > 1 ? d : ''}x = ${m}`.replace(/ /g, '\u00a0');
export function makeOwn(d, m) {
  const form = M.shrink([1, 0, d, -m]), level = Math.abs(M.discriminant(form)), N = Math.min(16000, Math.max(M.N, Math.ceil(58 * Math.sqrt(level)))), table = M.sieve(N), counts = {};
  let root = 0, i = 0; for (let r = 1; r <= m; r++) if (r ** 3 + d * r === m) root = r;
  const own = { d, m, root, level, clocks: 0, hours: 0, a: null, gm: 1, hairs: [], first: [], name: nameOf(d, m), left: nameOf(d, m).split('\u00a0=')[0], date: `${d} ${MONTHS[m - 1]}`, work };
  function work(ms) { // true once the wave is ready
    if (own.a) return true;
    for (const end = performance.now() + ms; i < table.primes.length; i++) {
      if (performance.now() > end) return false; const p = table.primes[i]; counts[p] = M.places(form, p); own.clocks++; own.hours += p;
      if (p <= M.N) { const s = M.solutions(p, 0, -d, m); if (own.first.length < 6) own.first.push(s.length); for (const x of s) own.hairs.push([x, i, s.length]) }
    }
    const a = M.waves(counts, level, null, table);
    if (root) { // the equation falls apart, x = root and a square root, so its wave also has a constant part
      const sign = n => { let s = 1; while (n > 1) { const p = table.least[n]; s *= counts[p] - 2; n /= p } return s }; let s = 0; for (let n = 1; n <= level; n++) s += sign(n) * n; a[0] = -s / level / 2;
    }
    own.gm = M.peak(a, level) * Math.sqrt(Math.sqrt(level)); own.a = a; return true;
  }
  return own;
}

// the form at the end of the film
export function makeForm({ see, link }) {
  $('month').innerHTML = MONTHS.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
  const days = () => { const d = +$('day').value || 29; $('day').innerHTML = Array.from({ length: DAYS[$('month').value - 1] }, (_, i) => `<option>${i + 1}</option>`).join(''); $('day').value = Math.min(d, DAYS[$('month').value - 1]); say() };
  const say = () => { $('yeq').innerHTML = sup(nameOf(+$('day').value, +$('month').value)) };
  $('month').onchange = days; $('day').onchange = say; $('date').onsubmit = e => { e.preventDefault(); see(+$('day').value, +$('month').value) }; $('link').onclick = link;
  const pick = (d, m) => { $('month').value = m; days(); $('day').value = d; say() }; pick(29, 12);
  return { pick };
}
export const facts = o => `Counted on ${num(o.clocks)} clocks, ${num(o.hours)} hours in all. ` + (o.root ? `x = ${o.root} works on every one of them, and that makes the bright beam at the top.` : 'Touch a light to see one solution.');
