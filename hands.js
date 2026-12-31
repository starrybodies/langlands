// Direct manipulation. What you grab stays under your finger; what you let go of keeps its momentum.
import { HOME, after, slideTo, nearer, homeward } from './view.js';
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// slide the hyperbolic disc by a: (w + a) / (1 + conj(a) w)
export const slide = (w, a) => { const n = [w[0] + a[0], w[1] + a[1]], c = mul([a[0], -a[1]], w), d = [1 + c[0], c[1]], q = d[0] * d[0] + d[1] * d[1]; return [(n[0] * d[0] + n[1] * d[1]) / q, (n[1] * d[0] - n[0] * d[1]) / q] };
// the one slide that carries w0 to w1
export const carry = (w0, w1) => { const c = [w1[0] - w0[0], w1[1] - w0[1]], k = mul(w1, w0), e = mul(k, [c[0], -c[1]]), q = 1 - k[0] * k[0] - k[1] * k[1]; return [(c[0] + e[0]) / q, (c[1] + e[1]) / q] };
const soften = (v, from, room) => { const n = Math.hypot(...v); if (n <= from) return v; const k = (from + room * (1 - Math.exp(-(n - from) / room))) / n; return [v[0] * k, v[1] * k] };

// mode(): 'glass' slides the disc, 'sky' drags the ground, 'free' orbits, 'none' ignores
// endless(): the glass is whole, so it can be pulled along for ever. Otherwise it gives a little and springs back.
export function makeHands({ cv, mode, plane, surface, rise, aim, unit, home, endless, range, tap, hover, press }) {
  const on = new Map(), lean = [0, 0], push = [0, 0], cam = { yaw: 0, pitch: 0, roll: 0, zoom: 1, x: 0, y: 0, z: 0 }, v = { yaw: 0, pitch: 0, x: 0, y: 0 };
  const mouse = { x: 0, y: 0, cx: 0, cy: 0, in: false, sx: 0, sy: 0, moved: false }, hand = [0, 0, 0], rip = new Float32Array(12).fill(9);
  let grab = null, want = 1, anchor = null, trip = null, turn = 0;
  const glass = { view: HOME, rel: HOME, hold: 0, phase: 0, rest: 99 }, sway = [0, 0], drift = [0, 0]; // which part of the endless plane is showing
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function travel(from, phase, rel, motion) { const n = nearer(after(from, motion)); glass.view = n.view; glass.phase = wrap(phase - n.quarter * Math.PI / 2); glass.rel = after(rel, motion) }
  const mid = p => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }), gap = p => Math.max(12, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)), angle = p => Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);

  function take() {
    const p = [...on.values()], m = mode(); trip = null; grab = null; v.x = v.y = v.yaw = v.pitch = 0;
    if (!p.length || m === 'none') return;
    if (p.length > 1) { const c = mid(p); grab = { kind: 'pinch', d: gap(p), t: angle(p), zoom: cam.zoom, roll: cam.roll, at: m === 'sky' ? surface(c.x, c.y) : null }; return }
    const q = p[0]; q.px = q.x; q.py = q.y;
    if (m === 'glass') { const h = plane(q.x, q.y); if (h && Math.hypot(h[0], h[1]) < .97) {
      const e = [h[1], -h[0]]; grab = { kind: 'glass', w: slide(e, [-lean[0], -lean[1]]) };
      if (endless()) { if (!glass.hold) { glass.hold = 1; glass.rel = HOME } grab.at = grab.last = slide(e, [-sway[0], -sway[1]]); grab.view = glass.view; grab.rel = glass.rel; grab.phase = glass.phase; drift[0] = drift[1] = 0 } return } }
    const h = m === 'sky' && surface(q.x, q.y); grab = h ? { kind: 'pan', at: h } : { kind: 'orbit' };
  }
  function pan(dx, dy) { const a = aim(), h = rise(Math.hypot(a[0], a[1])); cam.x += dx; cam.y += dy; cam.z += rise(Math.hypot(a[0] + dx, a[1] + dy)) - h; a[0] += dx; a[1] += dy }
  function zoomTo(z, at) { const s = z / cam.zoom; if (at && s !== 1) { const a = aim(); cam.x += (at[0] - a[0]) * (1 - s); cam.y += (at[1] - a[1]) * (1 - s); cam.z += (at[2] - a[2]) * (1 - s) } cam.zoom = z }

  function step(dt, rest) { // before the camera is placed
    const p = [...on.values()], ease = l => 1 - Math.exp(-l * dt), back = home(), [lo, hi] = range();
    if (grab?.kind === 'pinch' && p.length > 1) {
      let z = grab.zoom * grab.d / gap(p); if (z < lo) z = lo * Math.sqrt(z / lo); if (z > hi) z = hi * Math.pow(z / hi, .4);
      zoomTo(z, grab.at); want = z; if (grab.at) { let t = angle(p) - grab.t; t = Math.atan2(Math.sin(t), Math.cos(t)); cam.roll = grab.roll - t }
    } else if (trip) {
      trip.t = Math.min(1, trip.t + dt / trip.s); const t = trip.t, e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, a = trip.from, b = trip.to, z = a.zoom * Math.pow(b.zoom / a.zoom, e);
      const u = Math.abs(a.zoom - b.zoom) > .06 * a.zoom ? (a.zoom - z) / (a.zoom - b.zoom) : e; // shrink about one fixed point, so it reads as falling straight in
      for (const k of ['x', 'y', 'z']) cam[k] = mix(a[k], b[k], u); for (const k of ['yaw', 'pitch', 'roll']) cam[k] = mix(a[k], b[k], e); cam.zoom = want = z; if (t === 1) trip = null;
    } else { want = back ? mix(want, 1, ease(1.3)) : clamp(want, lo, hi); zoomTo(cam.zoom * Math.pow(want / cam.zoom, ease(13)), anchor) }

    if (grab?.kind === 'orbit' && p.length) {
      const q = p[0], r = unit(), a = -(q.x - q.px) / r, dy = (q.y - q.py) / r, b = dy * (cam.pitch * dy > 0 ? Math.max(.12, 1 - Math.abs(cam.pitch)) : 1); q.px = q.x; q.py = q.y;
      cam.yaw += a; cam.pitch += b; v.yaw = mix(v.yaw, a / dt, ease(28)); v.pitch = mix(v.pitch, b / dt, ease(28));
    } else if (!p.length && !trip) {
      cam.yaw += v.yaw * dt; cam.pitch += v.pitch * dt; const f = Math.exp(-2.6 * dt); v.yaw *= f; v.pitch *= f;
      if (v.x || v.y) { pan(v.x * dt, v.y * dt); const g = Math.exp(-3.2 * dt); v.x *= g; v.y *= g }
      const a = aim(), r = Math.hypot(a[0], a[1]); if (mode() === 'sky' && r > 48) { const k = (48 / r - 1) * ease(5); pan(a[0] * k, a[1] * k) }
      if (Math.abs(cam.pitch) > .95) cam.pitch = mix(cam.pitch, .95 * Math.sign(cam.pitch), ease(6));
      if (back) for (const k of ['yaw', 'pitch', 'roll', 'x', 'y', 'z']) cam[k] *= Math.exp(-1.6 * dt);
    }
    if (endless()) { // the glass coasts, forgets how it was held, and after a while finds its way home
      if (grab?.view && p.length) glass.rest = 0; else {
        glass.rest += dt; if (Math.hypot(...drift) > .004) { travel(glass.view, glass.phase, glass.rel, slideTo([-drift[0] * dt, -drift[1] * dt])); const f = Math.exp(-1.5 * dt); drift[0] *= f; drift[1] *= f; if (Math.hypot(...drift) > .06) glass.rest = 0 }
        for (const i of [0, 1]) sway[i] = mix(sway[i], rest[i], ease(2.5));
        if (glass.rest > 1.2) { const f = Math.exp(-2.4 * dt); glass.hold = glass.hold < .004 ? 0 : glass.hold * f; glass.phase = Math.abs(glass.phase) < .004 ? 0 : glass.phase * f }
        if (glass.view !== HOME && (back || glass.rest > 9)) { const n = homeward(glass.view, ease(back ? 3 : .7)); glass.view = Math.hypot(n.view[1], n.view[2], n.view[3]) < .0015 ? HOME : n.view; glass.phase = wrap(glass.phase + n.quarter * Math.PI / 2) }
      }
    } else if (glass.view !== HOME) settleGlass();
    if (!(grab?.kind === 'glass' && p.length)) for (let n = 0; n < 2; n++) for (const i of [0, 1]) { push[i] += (7.3 * (rest[i] - lean[i]) - 3.7 * push[i]) * dt / 2; lean[i] += push[i] * dt / 2 } // a soft spring, slightly under-damped

    mouse.sx = mix(mouse.sx, mouse.in ? mouse.x : 0, ease(5)); mouse.sy = mix(mouse.sy, mouse.in ? mouse.y : 0, ease(5));
    const c = p[0] || (mouse.in ? { x: mouse.cx, y: mouse.cy } : null), h = c && mode() === 'glass' ? plane(c.x, c.y) : null;
    if (h) { const k = hand[2] < .03 ? 1 : ease(24); hand[0] = mix(hand[0], h[0], k); hand[1] = mix(hand[1], h[1], k) }
    hand[2] = mix(hand[2], h ? p.length ? 1 : .5 : 0, ease(h ? 10 : 4));
    for (let i = 2; i < 12; i += 4) rip[i] += dt;
    if (mouse.moved) { mouse.moved = false; if (!on.size) hover(mouse.cx, mouse.cy) }
  }
  function hold(dt) { // after the camera is placed: put the grabbed point exactly back under the finger
    if (!grab || !on.size) return false; const p = [...on.values()], c = p.length > 1 ? mid(p) : p[0], k = 1 - Math.exp(-28 * dt);
    if (grab.kind === 'glass') {
      const h = plane(c.x, c.y); if (!h) return false;
      if (grab.view && endless()) {
        const now = slide(soften([h[1], -h[0]], .9, .08), [-sway[0], -sway[1]]), step = carry(grab.last, now); travel(grab.view, grab.phase, grab.rel, slideTo(carry(now, grab.at))); grab.last = now;
        for (const i of [0, 1]) drift[i] = clamp(mix(drift[i], step[i] / dt, k), -2.6, 2.6);
      }
      const a = soften(carry(grab.w, soften([h[1], -h[0]], .88, .09)), .6, .18);
      for (const i of [0, 1]) { push[i] = clamp(mix(push[i], (a[i] - lean[i]) / dt, k), -5, 5); lean[i] = a[i] } return false;
    }
    if (!grab.at) return false; const h = plane(c.x, c.y, grab.at[2]); if (!h) return false;
    const x = grab.at[0] - h[0], y = grab.at[1] - h[1]; pan(x, y); v.x = mix(v.x, x / dt, k); v.y = mix(v.y, y / dt, k); return true;
  }
  const ripple = (x, y, loud = 1) => { const [a, b] = soften([x, y], .8, .15); rip.set([a, b, 0, loud], turn * 4); turn = (turn + 1) % 3 };
  const fly = (to, s = 1.7) => { v.x = v.y = v.yaw = v.pitch = 0; anchor = null; trip = { t: 0, s, from: { ...cam }, to: { ...cam, yaw: 0, pitch: 0, roll: 0, ...to } } };
  function settleGlass() { glass.view = glass.rel = HOME; glass.hold = glass.phase = drift[0] = drift[1] = 0; if (grab?.view) grab.view = null }
  const reset = () => { settleGlass(); Object.assign(cam, { yaw: 0, pitch: 0, roll: 0, zoom: 1, x: 0, y: 0, z: 0 }); v.x = v.y = v.yaw = v.pitch = 0; want = 1; anchor = trip = null };

  const see = e => { mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; mouse.in = e.pointerType !== 'touch' };
  cv.addEventListener('pointerdown', e => { if (e.button > 0) return; see(e); cv.setPointerCapture(e.pointerId); on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, last: e.timeStamp, alone: !on.size, far: false }); for (const q of on.values()) if (on.size > 1) q.alone = false; take(); cv.classList.add('held'); if (on.size === 1) press(e.clientX, e.clientY) });
  cv.addEventListener('pointermove', e => { see(e); mouse.moved = mouse.in; const q = on.get(e.pointerId); if (!q) return; q.x = e.clientX; q.y = e.clientY; q.last = e.timeStamp; if (Math.hypot(q.x - q.x0, q.y - q.y0) > 9) q.far = true });
  const drop = e => {
    const q = on.get(e.pointerId); if (!q) return; on.delete(e.pointerId);
    const quiet = e.timeStamp - q.last > 70, keep = { ...v }, spin = [...push]; // held still before letting go: no throw
    if (on.size) take(); else { grab = null; cv.classList.remove('held'); if (quiet) { v.x = v.y = v.yaw = v.pitch = push[0] = push[1] = drift[0] = drift[1] = 0 } else { Object.assign(v, keep); push[0] = spin[0]; push[1] = spin[1] } }
    if (e.type === 'pointerup' && q.alone && !q.far && e.timeStamp - q.t0 < 350) tap(q.x, q.y, e.pointerType === 'touch');
  };
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, drop);
  cv.addEventListener('pointerleave', () => { mouse.in = false; hover(-1, -1) }); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    const m = mode(); if (m === 'none') return; e.preventDefault(); see(e); trip = null; v.x = v.y = 0;
    const [lo, hi] = range(), d = e.deltaMode ? e.deltaY * 24 : e.deltaY; want = clamp(want * Math.exp(e.ctrlKey ? clamp(d, -40, 40) * .012 : clamp(d, -90, 90) * .0024), lo, hi); anchor = m === 'sky' ? surface(e.clientX, e.clientY) : null;
  }, { passive: false });
  return { lean, push, glass, sway, drift, cam, mouse, hand, rip, step, hold, ripple, fly, reset, get held() { return on.size > 0 }, get flying() { return !!trip } };
}
