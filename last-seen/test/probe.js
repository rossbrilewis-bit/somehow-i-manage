// Put into the page before it loads, to find out what loading is spending its time on. The browser hands work to the graphics chip and carries on, so a slow
// job is normally blamed on whatever comes after it. This reads one pixel back after every call, which waits for that call to finish, and adds the time up by kind.
(() => {
  const P = WebGL2RenderingContext.prototype, by = {}, src = new Map(), name = new Map(), drawn = new Set(), px = new Uint8Array(4); let cur = null, busy = false, last = '';
  const add = (k, ms) => { const e = by[k] ??= { n: 0, ms: 0, max: 0 }; e.n++; e.ms += ms; e.max = Math.max(e.max, ms); };
  const read = P.readPixels, bind = P.bindFramebuffer, get = P.getParameter;
  let tiny = null; // one pixel of our own: reading the screen itself would copy all of it every time
  const wait = gl => { const f = get.call(gl, gl.READ_FRAMEBUFFER_BINDING), d = get.call(gl, gl.DRAW_FRAMEBUFFER_BINDING); if (!tiny) { tiny = gl.createFramebuffer(); const r = gl.createRenderbuffer(), was = get.call(gl, gl.RENDERBUFFER_BINDING); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1); bind.call(gl, gl.FRAMEBUFFER, tiny); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); gl.bindRenderbuffer(gl.RENDERBUFFER, was); bind.call(gl, gl.DRAW_FRAMEBUFFER, d); } bind.call(gl, gl.READ_FRAMEBUFFER, tiny); read.call(gl, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); bind.call(gl, gl.READ_FRAMEBUFFER, f); };
  // waiting costs time itself on an emulator, so repeats of the same kind of call are waited for in batches
  const seen = {}, due = k => { const n = seen[k] = (seen[k] | 0) + 1; return n < 4 || n % (k === 'bufferData' ? 100 : 25) === 0; }; let owed = '';
  const wrap = (f, key, before) => { const o = P[f]; P[f] = function (...a) { if (busy || window.__probe.off) return o.apply(this, a); busy = true; before?.(this, a); const k = key(this, a); if (owed && owed !== k) { const t = performance.now(); wait(this); add(owed, performance.now() - t); by[owed].n--; } const t = performance.now(), r = o.apply(this, a); if (f === 'linkProgram') this.getProgramParameter(a[0], this.LINK_STATUS); if (due(k)) { wait(this); owed = ''; } else owed = k; add(k, performance.now() - t); busy = false; return r; }; };
  const ss = P.shaderSource; P.shaderSource = function (s, t) { src.set(s, t); return ss.call(this, s, t); };
  const at = P.attachShader; P.attachShader = function (p, s) { const t = src.get(s) ?? '', n = t.match(/#define SHADER_NAME (\w*)/)?.[1] || 'own:' + [...t.matchAll(/\b(u[A-Z]\w*)\b/g)].slice(0, 5).map(m => m[1]).join('+'); name.set(p, `${name.get(p)?.split(' ')[0] ?? n} ${((name.get(p)?.split(' ')[1] | 0) + t.length)}`); return at.call(this, p, s); };
  const up = P.useProgram; P.useProgram = function (p) { cur = p; return up.call(this, p); };
  const draw = () => { const first = !drawn.has(cur); drawn.add(cur); return `${first ? 'first draw' : 'draw'} ${name.get(cur)}`; };
  wrap('linkProgram', (g, a) => 'link ' + name.get(a[0]));
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) wrap(f, draw);
  for (const f of ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexSubImage2D', 'generateMipmap', 'bufferData', 'bufferSubData', 'clear', 'blitFramebuffer', 'renderbufferStorageMultisample']) wrap(f, () => f);
  window.__probe = { by, off: false, sum() { const l = Object.entries(by).sort((a, b) => b[1].ms - a[1].ms), all = l.reduce((s, [, e]) => s + e.ms, 0), n = l.reduce((s, [, e]) => s + e.n, 0); this.off = true; const c = window.__game?.stage.view.r.getContext(), t = performance.now(); if (c) for (let i = 0; i < 20; i++) wait(c); return [`all ${all | 0} ms in ${n} calls; asking alone costs ${((performance.now() - t) / 20).toFixed(1)} ms each`, ...l.slice(0, 24).map(([k, e]) => `${e.ms | 0} ms  ${k}  x${e.n}, longest ${e.max | 0}`)].join('\n'); } };
})();
