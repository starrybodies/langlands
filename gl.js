// The drawing machinery: programs, meshes, pictures to draw into, and the glow laid over the finished frame.
import { quadVS, downFS, upFS, finalFS } from './shaders.js';
export const cv = document.getElementById('c'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
if (!gl || !gl.getExtension('EXT_color_buffer_float')) { document.body.insertAdjacentHTML('beforeend', '<p id="none">This browser cannot draw the piece. It needs WebGL 2 with floating-point colour.</p>'); document.getElementById('poster').remove(); throw new Error('no WebGL 2 float targets') }
export const FMT = gl.getExtension('OES_texture_float_linear') ? gl.RGBA32F : gl.RGBA16F, small = Math.min(innerWidth, innerHeight) < 600;

export function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h), s.split('\n').slice(0, 12).join('\n')); gl.attachShader(p, h) }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type] }
  return { p, u };
}
export function use(g, vals) {
  gl.useProgram(g.p);
  for (const k in vals) { const e = g.u[k]; if (!e) continue; const [l, t] = e, v = vals[k];
    if (t === gl.FLOAT) v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v) }
}
// attrs: name -> [data, size, divisor]
export function mesh(g, attrs) {
  const v = gl.createVertexArray(), bufs = []; gl.bindVertexArray(v);
  for (const k in attrs) { const [d, n, div = 0] = attrs[k], l = gl.getAttribLocation(g.p, k); if (l < 0) continue; const b = gl.createBuffer(); bufs.push(b); v[k] = b; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); if (d instanceof Uint32Array) gl.vertexAttribIPointer(l, n, gl.UNSIGNED_INT, 0, 0); else gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); if (div) gl.vertexAttribDivisor(l, div) }
  gl.bindVertexArray(null); v.free = () => { bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(v) }; return v;
}
export const refill = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW) };
export function target(w, h, fmt) {
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f) } };
}
export const tex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) };
export const strip = n => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = a[i * 4 + 2] = i / (n - 1); a[i * 4 + 1] = -1; a[i * 4 + 3] = 1 } return a };
export const square = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const down = program(quadVS, downFS), up = program(quadVS, upFS), fin = program(quadVS, finalFS), all = mesh(down, { p: [new Float32Array([-1, -1, 3, -1, -1, 3]), 2] });
export const cover = () => { gl.bindVertexArray(all); gl.drawArrays(gl.TRIANGLES, 0, 3) };

// the frame: drawn with smooth edges, then copied, glowed and shown
export const view = { W: 0, H: 0, res: 1 }; let main = null, ms = null, chain = [];
export function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, k = dpr * Math.min(1, Math.sqrt(2.6e6 / (w * h * dpr * dpr))) * view.res;
  const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (W === view.W && H === view.H) return; view.W = cv.width = W; view.H = cv.height = H;
  main?.free(); chain.forEach(c => c.free()); if (ms) { gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); gl.deleteFramebuffer(ms.f) }
  main = target(W, H, gl.RGBA16F); const n = Math.min(4, Math.max(0, ...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)));
  ms = { c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
  chain = []; for (let i = 1, x = W, y = H; i < 8 && Math.min(x, y) > 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); chain.push(target(x, y, gl.RGBA16F)) }
}
export function open() { gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, view.W, view.H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT) }
const pass = (g, u, dst) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : view.W, dst ? dst.h : view.H); use(g, u); cover() };
export function close(u) {
  gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main.f); gl.blitFramebuffer(0, 0, view.W, view.H, 0, 0, view.W, view.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  chain.forEach((c, i) => { const s = i ? chain[i - 1] : main; tex(0, s.t); pass(down, { F: 0, px: [1 / s.w, 1 / s.h], first: i ? 0 : 1 }, c) });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = chain.length - 1; i > 0; i--) { tex(0, chain[i].t); pass(up, { F: 0, px: [1 / chain[i].w, 1 / chain[i].h], k: .86 }, chain[i - 1]) }
  gl.disable(gl.BLEND); tex(0, main.t); tex(1, chain[0].t); pass(fin, { F: 0, B: 1, aspect: view.W / view.H, ...u });
}
