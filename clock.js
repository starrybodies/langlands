// The first clock has five hours. x + 1 is one step on from x. x cubed is counted out from the top, hour by hour.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t) };
export const HOURS = 5;
export function walk(x, tau, slow) { // where both lights are, tau seconds after x was picked
  const cube = x ** 3, beat = slow ? .36 : Math.min(.24, .7 / Math.max(1, cube)), lead = slow ? 1.45 : .3, end = lead + beat * cube;
  const n = clamp((tau - lead) / beat, 0, cube), whole = Math.floor(n), pos = cube > 9 ? n : whole + ease((n - whole) * 1.7);
  return { x, cube, one: x + ease((tau - (slow ? .5 : .05)) / (slow ? .55 : .25)), pos, counted: Math.round(pos), begun: tau > lead, since: tau - end, meets: cube % HOURS === (x + 1) % HOURS };
}

const $ = i => document.getElementById(i), set = (e, v) => { if (e.textContent !== v) e.textContent = v };
export function makeClock(pick) {
  $('hours').innerHTML = Array.from({ length: HOURS }, (_, h) => `<button aria-label="Try hour ${h}">${h}</button>`).join('');
  const spots = [...$('hours').children]; spots.forEach((b, h) => { b.onclick = () => pick(h) });
  // project(x, y, z) says where a point of the scene is on the screen, w is what walk() returned
  function words(on, w, project, solved) {
    $('hours').style.opacity = $('dial').style.opacity = on; $('hours').classList.toggle('off', on <= 0); $('dial').classList.toggle('off', on <= 0); if (on <= 0) return;
    spots.forEach((b, h) => { const a = h / HOURS * 2 * Math.PI, q = project(.375 * Math.sin(a), .375 * Math.cos(a), 0); b.style.transform = `translate(${q[0] * innerWidth}px,${q[1] * innerHeight}px) translate(-50%,-50%)`; b.classList.toggle('yes', solved && h === 2); b.classList.toggle('now', !!w && w.x === h) });
    const c = project(0, 0, 0), r = project(.22, 0, 0); $('dial').style.transform = `translate(${c[0] * innerWidth}px,${c[1] * innerHeight}px) translate(-50%,-50%)`; $('dial').style.fontSize = (r[0] - c[0]) * innerWidth * .27 + 'px';
    $('dial').classList.toggle('idle', !w); if (!w) return;
    const done = w.since > 0; set($('dx'), String(w.x)); set($('dc'), w.begun ? String(w.cube) : ''); set($('dl'), done && w.cube >= HOURS ? ' → ' + w.cube % HOURS : '');
    set($('do'), String(w.x + 1)); set($('dm'), w.x + 1 >= HOURS && w.one >= w.x + .99 ? ' → ' + (w.x + 1) % HOURS : ''); $('dial').dataset.end = done ? w.meets ? 'yes' : 'no' : '';
  }
  return { words };
}
