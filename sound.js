// The drone is the equation itself: wave n of the window sets overtone n of the tone.
export function makeSound() {
  let ac = null, master, wet, pads = [], filter, wave = null, level = 0, air, bed, riser;
  const overtones = a => { const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = a[i] / Math.pow(i, .75); return ac.createPeriodicWave(re, im) };
  function start(a) {
    if (ac) { ac.resume(); return }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); master = ac.createGain(); master.gain.value = 0;
    const press = ac.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 5; master.connect(press);
    // a soft ceiling, so the blast never clips: untouched below .8, bent to stay under 1 above it
    const half = ac.createGain(), top = ac.createWaveShaper(); half.gain.value = .5; top.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 512 - 2, m = Math.abs(x); return m < .8 ? x : Math.sign(x) * (.8 + .19 * Math.tanh((m - .8) / .19)) }); press.connect(half); half.connect(top); top.connect(ac.destination);
    const len = ac.sampleRate * 4, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) }
    const room = ac.createConvolver(); room.buffer = ir; wet = ac.createGain(); wet.gain.value = .55; wet.connect(room); air = ac.createGain(); room.connect(air); air.connect(master);
    filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 380; filter.Q.value = .4; bed = ac.createGain(); filter.connect(bed); bed.connect(master); bed.connect(wet);
    pads = [55, 82.41, 110, 164.81].map((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.frequency.value = f; g.gain.value = [.20, .11, .10, .05][i]; p.pan.value = [0, -.4, .4, .1][i]; o.connect(g); g.connect(p); p.connect(filter); o.start(); return o });
    // the riser: noise and two voices that climb, held at zero until they are needed
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), out = ac.createGain(), cut = ac.createBiquadFilter(); n.buffer = nb; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 1.6; cut.type = 'lowpass'; out.gain.value = 0; n.connect(nf); nf.connect(out);
    const up = [55, 55.4, 82.6].map(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(cut); o.start(); return [o, f] }); const ug = ac.createGain(); ug.gain.value = .22; cut.connect(ug); ug.connect(out);
    n.start(); out.connect(master); out.connect(wet); riser = { nf, out, cut, up };
    voice(a);
  }
  // 0 to 1: how close the sky is to breaking
  function tension(x) {
    if (!ac) return; const t = ac.currentTime; riser.out.gain.setTargetAtTime(.34 * x * x, t, x ? .08 : .015); riser.nf.frequency.setTargetAtTime(180 * Math.pow(30, x), t, .08); riser.cut.frequency.setTargetAtTime(160 * Math.pow(24, x), t, .08);
    for (const [o, f] of riser.up) o.frequency.setTargetAtTime(f * Math.pow(4, x), t, .08);
  }
  const hush = k => { if (ac) for (const g of [bed, air]) g.gain.setTargetAtTime(1 - k, ac.currentTime, .035) };
  function thump(loud) {
    if (!ac || !level) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(38, t + .16);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + .5); o.connect(g); g.connect(master); o.start(t); o.stop(t + .55);
  }
  // the blast: a falling sub, a wall of noise, and every overtone of one note at once
  function boom() {
    if (!ac || !level) return; const t = ac.currentTime, sub = ac.createOscillator(), sg = ac.createGain();
    sub.frequency.setValueAtTime(130, t); sub.frequency.exponentialRampToValueAtTime(27.5, t + 1.3); sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(.95, t + .01); sg.gain.setValueAtTime(.95, t + .5); sg.gain.exponentialRampToValueAtTime(.0005, t + 5); sub.connect(sg); sg.connect(master); sub.start(t); sub.stop(t + 5.1);
    const n = ac.createBufferSource(), b = ac.createBuffer(2, ac.sampleRate * 3, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3) }
    const nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = b; nf.type = 'lowpass'; nf.frequency.setValueAtTime(9000, t); nf.frequency.exponentialRampToValueAtTime(180, t + 2.6); ng.gain.value = .55; n.connect(nf); nf.connect(ng); ng.connect(master); ng.connect(wet); n.start(t);
    const cf = ac.createBiquadFilter(), cg = ac.createGain(); cf.type = 'lowpass'; cf.frequency.setValueAtTime(300, t); cf.frequency.exponentialRampToValueAtTime(5200, t + 1.6); cf.frequency.exponentialRampToValueAtTime(500, t + 10);
    cg.gain.setValueAtTime(0, t); cg.gain.linearRampToValueAtTime(.30, t + .25); cg.gain.setValueAtTime(.30, t + 3.5); cg.gain.exponentialRampToValueAtTime(.0005, t + 12); cf.connect(cg); cg.connect(master); cg.connect(wet);
    [1, 2, 3, 4, 5, 6, 8, 10, 12, 16].forEach((h, i) => { for (const d of [-6, 6]) { const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = 'sawtooth'; o.frequency.value = 55 * h; o.detune.value = d + i; g.gain.value = .16 / Math.pow(h, .55); p.pan.value = d / 6 * Math.min(.8, i * .12); o.connect(g); g.connect(p); p.connect(cf); o.start(t); o.stop(t + 12.1) } });
  }
  function voice(a) { if (!ac || a === wave) return; wave = a; const w = overtones(a); for (const o of pads) o.setPeriodicWave(w) }
  function mute(off) { if (ac) { level = off ? 0 : .8; master.gain.setTargetAtTime(level, ac.currentTime, .25) } }
  // mood: brightness of the drone, strain: how far the two halves disagree
  function mood(bright, strain) {
    if (!ac) return; const t = ac.currentTime;
    filter.frequency.setTargetAtTime(220 + 2600 * bright, t, .4);
    pads.forEach((o, i) => o.detune.setTargetAtTime(strain * [0, 62, -48, 95][i], t, .25));
  }
  const scale = [0, 2, 4, 7, 9];
  function pluck(step, loud = .2, bell = 2.76) {
    if (!ac || !level) return; const t = ac.currentTime, f = 220 * Math.pow(2, (scale[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);
    const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    o.frequency.value = f; m.frequency.value = f * bell; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(1, t + .5);
    m.connect(mg); mg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + 1.7);
    o.connect(g); g.connect(master); g.connect(wet); o.start(t); m.start(t); o.stop(t + 1.8); m.stop(t + 1.8);
  }
  // one step of a light round a clock: dry and quiet, so sixty-four of them can pass in a second
  function tick(step, loud = .07) {
    if (!ac || !level) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 330 * Math.pow(2, scale[((step % 5) + 5) % 5] / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .003); g.gain.exponentialRampToValueAtTime(.0004, t + .16); o.connect(g); g.connect(master); g.connect(wet); o.start(t); o.stop(t + .18);
  }
  const chord = (steps, loud = .12, gap = 70) => steps.forEach((s, i) => setTimeout(() => pluck(s, loud), i * gap));
  function crash() {
    if (!ac || !level) return; const t = ac.currentTime, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 1.4, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() < .02 ? Math.random() * 2 - 1 : (Math.random() - .5) * .12) * Math.pow(1 - i / d.length, 3);
    n.buffer = b; const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = .5; n.connect(f); f.connect(g); g.connect(master); g.connect(wet); n.start(t);
    for (let i = 0; i < 7; i++) setTimeout(() => pluck(14 + (Math.random() * 9 | 0), .05, 3.9), i * 55);
  }
  return { start, voice, mute, mood, pluck, tick, chord, crash, tension, hush, thump, boom, get on() { return level > 0 } };
}
