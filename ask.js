// Two roads to the same number. The equation has to try every hour of the clock. The wave is read off a product that never mentions it.
import { strength, steps, isPrime } from './math.js';
export const TOP = 9999991; // the largest prime below ten million
export const nextPrime = (n, step = 1) => { n = Math.min(TOP, Math.max(2, Math.round(n) || 2)); while (!isPrime(n)) n += step; return n };
const $ = i => document.getElementById(i), num = n => n.toLocaleString('en-US'), put = (e, h) => { if (e.last !== h) e.innerHTML = e.last = h };
const term = (n, a, first) => (a < 0 ? (first ? '−' : ' −\u00a0') : first ? '' : ' +\u00a0') + (Math.abs(a) === 1 ? '' : Math.abs(a)) + 'q' + (n > 1 ? `<sup>${num(n)}</sup>` : '');
const START = (() => { let s = '', used = 0; for (let n = 1; used < 9; n++) { const a = strength(n); if (a) { s += term(n, a, !used); used++ } } return 'Multiply it out:<br>' + s + ' + …' })();

export function makeAsk(ask) { // ask(p): a visitor wants to know about p
  const q = { p: 0, x: 0, found: [], times: [], told: 0, set, reach, words };
  let line = '';
  function set(p) {
    q.p = p; q.x = 0; q.found = []; q.times = []; q.told = strength(p) + 1; const near = [];
    for (let n = p - 1; n > 0 && near.length < 2; n--) { const a = strength(n); if (a) near.unshift([n, a]) }
    line = (near.length > 1 && near[0][0] > 1 ? '… ' : '') + `<i>${near.map(([n, a], i) => term(n, a, near[0][0] === 1 && !i)).join('')}</i><b>${term(p, q.told - 1)}</b><i>`;
    for (let n = p + 1, more = 0; more < 1; n++) { const a = strength(n); if (a) { line += term(n, a); more++ } } line += '</i> …';
  }
  function reach(k, now) { // the hand is k of the way round, and every hour it has passed has really been tried
    const p = q.p, end = Math.floor(p * Math.min(1, Math.max(0, k))), before = q.found.length;
    for (; q.x < end; q.x++) { const x = q.x; if ((x * x % p * x - x - 1) % p === 0) { q.found.push(x); q.times.push(now) } }
    return q.found.length - before;
  }
  function words(on, k) { // k below 0: nothing has been asked yet
    $('duel').classList.toggle('off', !on); if (!on) return; const any = q.p > 0, done = any && q.x >= q.p, c = q.found.length, a = q.told - 1;
    $('duel').classList.toggle('same', done); if (any && document.activeElement !== $('prime')) { const v = num(q.p); if ($('prime').value !== v) $('prime').value = v }
    put($('lbig'), any ? String(c) : ''); put($('lsay'), any ? `${num(q.x)} of ${num(q.p)} hours tried<br>${c ? 'x = ' + q.found.map(num).join(', ') : done ? 'none works' : '&nbsp;'}` : 'Try every hour of the clock.<br>&nbsp;<br>&nbsp;');
    const told = any && k > .12; put($('rbig'), told ? String(q.told) : ''); put($('rsay'), told ? `${num(steps(q.p))} step${steps(q.p) > 1 ? 's' : ''}<br>${line}<br>strength ${a < 0 ? '−1' : a}, so the count is ${q.told}` : START);
  }
  $('ask').onsubmit = e => { e.preventDefault(); const n = +$('prime').value.replace(/\D/g, ''); if (n) { $('prime').blur(); ask(nextPrime(Math.min(n, TOP))) } };
  $('less').onclick = () => ask(q.p > 2 ? nextPrime(q.p - 1, -1) : 2); $('more').onclick = () => ask(q.p < TOP ? nextPrime(q.p + 1) : TOP);
  return q;
}
