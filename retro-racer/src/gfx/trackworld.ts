import * as THREE from 'three';
import { Geo } from './geo';
import { STEP, type Track } from '../sim/track';
import { clamp, noise2, rng, smooth } from '../sim/util';
import { THEMES, lightOf, type Theme } from './themes';
import { add, board, boardTex, building, crowd, instances, peaks, skyDome, treeGeo, windowsTex, worldMat } from './scenery';

export interface World { root: THREE.Group; sky: THREE.Mesh; theme: Theme; tick?: (t: number) => void; ground?: (x: number, z: number) => number }

export function buildTrackWorld(t: Track): World {
  const th = THEMES[t.def.theme], L = lightOf(th), root = new THREE.Group(), mat = worldMat(), n = t.n, hw = t.hw, wall = t.wall, dirt = !!t.def.dirt, r = rng(n);
  const CH = 60, chunks: Geo[] = Array.from({ length: Math.ceil(n / CH) }, () => new Geo(L)), at = (i: number) => chunks[Math.floor((((i % n) + n) % n) / CH)];
  const signs = new Geo(null);
  const P = (i: number, d: number, y = 0): [number, number, number] => { i = ((i % n) + n) % n; return [t.x[i] - t.tz[i] * d, t.y[i] + y, t.z[i] + t.tx[i] * d]; };
  const inTun = (i: number) => { const T = t.def.tunnel; if (!T) return false; const f = (((i % n) + n) % n) / n, a = t.reverse ? 1 - T[1] : T[0], b = t.reverse ? 1 - T[0] : T[1]; return f >= a && f <= b; };
  // Road cross-section: colours are chosen per cell, so markings cost no overdraw and never flicker.
  const big = hw >= 8, lw = big ? 0.28 : 0.18, dash = big ? hw / 3 : hw;
  const cols = big ? [-hw, -hw + 0.7, -hw + 1.25, -dash - lw / 2, -dash + lw / 2, dash - lw / 2, dash + lw / 2, hw - 1.05, hw - 0.7, hw] : [-hw, -hw + 0.35, -hw + 0.65, 0, hw - 0.65, hw - 0.35, hw];
  const skirt = clamp(minR(t) - wall - 6, 3, 16), rib = wall + 0.7 + skirt;
  for (let i = 0; i < n; i++) {
    const g = at(i), j = i + 1, base = th.road[(i * 7 + (i >> 3)) % th.road.length], dim = inTun(i) ? 0.5 : 1;
    const on = i % 5 < 2;
    for (let c = 0; c < cols.length - 1; c++) {
      let hex = base; if (!dirt) { if (big) { if (c === 1) hex = th.edge; else if (c === 7) hex = th.line; else if ((c === 3 || c === 5) && on) hex = th.line; } else if (c === 1 || c === 4) hex = th.line; }
      else hex = th.road[(i * 3 + c * 5) % th.road.length];
      g.quad(P(i, cols[c + 1]), P(j, cols[c + 1]), P(j, cols[c]), P(i, cols[c]), hex, dim);
    }
    for (const s of [-1, 1]) {
      const k = t.k[i] * s, curb = !dirt && Math.abs(t.k[i]) > 0.0065, cw = big ? 1.5 : 0.9, q = (a: number, b: number, ya: number, yb: number, hex: string, d = dim) => { if (s > 0) g.quad(P(i, b, yb), P(j, b, yb), P(j, a, ya), P(i, a, ya), hex, d); else g.quad(P(i, -a, ya), P(j, -a, ya), P(j, -b, yb), P(i, -b, yb), hex, d); };
      void k; const sh = th.shoulder[(i >> 1) % th.shoulder.length], e = curb ? hw + cw : hw;
      if (curb) q(hw, e, 0.0, 0.0, th.curb[(i >> 1) % 2]);
      q(e, wall, 0, 0.02, sh);
      const H = big ? 1.05 : 0.7, stripe = th.city && (i >> 1) % 2 === 0 ? th.wallTop : th.wall;
      q(wall, wall + 0.05, 0.02, H, stripe); q(wall + 0.05, wall + 0.65, H, H, th.wallTop); q(wall + 0.65, wall + 0.7, H, -0.4, th.wall);
      if (!inTun(i)) q(wall + 0.7, rib, -0.3, -1.1, th.grass[(i >> 1) % th.grass.length]);
    }
  }
  // Start line and grid slots
  { const g = at(0); const sq = 1; for (let a = 0; a < 2; a++) for (let d = -hw + 1; d < hw - 1; d += sq) { const i0 = t.at(-1 + a, d), i1 = t.at(a, d), i2 = t.at(a, d + sq), i3 = t.at(-1 + a, d + sq), c = (Math.round(d) + a) % 2 ? '#111114' : '#ffffff'; g.quad([i3.x, i3.y + 0.03, i3.z], [i2.x, i2.y + 0.03, i2.z], [i1.x, i1.y + 0.03, i1.z], [i0.x, i0.y + 0.03, i0.z], c); }
    // Gantry
    const q = t.at(0, 0), w = wall * 2 + 2.4; g.push(q.x, q.y, q.z, q.yaw); for (const s of [-1, 1]) g.box(s * (wall + 1.1), 0, 0, 0.9, 7.6, 0.9, '#2b2e38', '#44485a'); g.box(0, 6.2, 0, w, 1.9, 0.8, '#d8261c', '#ff5a48'); for (let i = 0; i < 24; i++) g.box(-w / 2 + (i + 0.5) * w / 24, 5.8, 0, w / 24, 0.4, 0.84, i % 2 ? '#fff' : '#111'); g.pop();
    signs.push(q.x, q.y, q.z, q.yaw + Math.PI); board(signs, 1, 8, 1.7, 6.3, 0.45); signs.pop();
    for (let s = 0; s < 2; s++) for (let i = 0; i < (big ? 3 : 1); i++) { const a = t.at(-36 - i * 34, (wall + 2.2) * (s ? 1 : -1)); if (t.def.theme === 'neon' && !big) continue; const G = at(a.i); G.push(a.x, a.y - 0.4, a.z, a.yaw + (s ? -Math.PI / 2 : Math.PI / 2)); G.push(0, 0, 0, Math.PI); G.pop(); crowd(G, 28, big ? 7 : 4, i * 3 + s); G.pop(); } }
  // Corner furniture: chevrons on the outside, braking boards on the way in, billboards elsewhere.
  let last = -99, bi = 0;
  for (let i = 0; i < n; i++) {
    const k = t.k[i], s = -Math.sign(k), R = 1 / Math.max(1e-6, Math.abs(k));
    if (R < (big ? 95 : 42) && i % 3 === 0 && !dirt && !inTun(i)) { const a = t.at(i * STEP, s * (wall + 0.35)), g = at(i); g.push(a.x, a.y, a.z, a.yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2)); // faces the track? local -z looks at road
      g.push(0, 0, 0, 0); g.box(0, big ? 1 : 0.7, 0, 2.6, 1.5, 0.12, '#d8261c'); const d = k > 0 ? 1 : -1; for (const o of [-0.55, 0.45]) { const v = (x: number, y: number): [number, number, number] => [(o + x) * d, (big ? 1 : 0.7) + y, 0.075]; const T: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]][] = [[v(-0.3, 0.12), v(0.05, 0.12), v(0.45, 0.75), v(0.1, 0.75)], [v(0.1, 0.75), v(0.45, 0.75), v(0.05, 1.38), v(-0.3, 1.38)]]; for (const q of T) { if (d > 0) g.quad(q[0], q[1], q[2], q[3], '#fff', 1, true); else g.quad(q[3], q[2], q[1], q[0], '#fff', 1, true); } } g.pop(); g.pop(); }
    if (big && !dirt && R < 95 && i - last > 45) { last = i; [100, 50].forEach((m, q) => { const a = t.at(i * STEP - m * 0.9 - 14, s * (wall - 1)), g = at(a.i); if (inTun(a.i)) return; g.push(a.x, a.y, a.z, a.yaw + Math.PI); g.box(0, 0, 0, 0.14, 2, 0.14, '#444'); g.box(0, 1.5, 0, 1.3, 1.5, 0.1, '#fff'); for (let b = 0; b <= 1 - q; b++) g.box(0, 1.75 + b * 0.5, 0.06, 0.95, 0.26, 0.06, '#d8261c'); g.pop(); }); }
    if (R > 260 && i % 26 === 13 && !inTun(i)) { const sd = r() < 0.5 ? -1 : 1, a = t.at(i * STEP, sd * (wall + 2)); const f = i / n; if (f > 0.94 || f < 0.03) continue; const g = at(i), y0 = a.y - 0.6, W = big ? 11 : 6, H = W / 4; g.push(a.x, y0, a.z, a.yaw + Math.PI + sd * 0.55); g.box(-W * 0.35, 0, -0.2, 0.3, 2.4, 0.3, '#4a4d58'); g.box(W * 0.35, 0, -0.2, 0.3, 2.4, 0.3, '#4a4d58'); g.box(0, 2.2, -0.2, W + 0.5, H + 0.5, 0.2, '#2b2e38'); g.pop(); signs.push(a.x, y0, a.z, a.yaw + Math.PI + sd * 0.55); board(signs, bi++, W, H, 2.45, -0.06); signs.pop(); }
  }
  // Lamps for the night circuit
  if (th.city === 'night') for (let i = 0; i < n; i += 9) { if (inTun(i)) continue; const s = (i / 9) % 2 ? 1 : -1, a = t.at(i * STEP, s * (wall + 0.4)), g = at(i); g.push(a.x, a.y, a.z, a.yaw); g.box(0, 0, 0, 0.18, 7.5, 0.18, '#59608a'); g.box(s * 1.5, 7.4, 0, 3, 0.16, 0.2, '#59608a'); g.box(s * 2.6, 7.2, 0, 1, 0.16, 0.36, i % 2 ? '#7ff3ff' : '#ff7fd0', undefined, true); g.pop(); }
  // Tunnel: an arched shell with strip lights
  const tun = new Set<number>(); for (let i = 0; i < n; i++) if (inTun(i)) tun.add(i);
  if (tun.size) { const arch: [number, number][] = [[wall + 0.3, 0], [wall + 0.3, 5], [wall * 0.72, 8.2], [0, 9.6], [-wall * 0.72, 8.2], [-wall - 0.3, 5], [-wall - 0.3, 0]];
    for (const i of tun) { const g = at(i); for (let q = 0; q < arch.length - 1; q++) { const a = arch[q], b = arch[q + 1]; g.quad(P(i, a[0], a[1]), P(i, b[0], b[1]), P(i + 1, b[0], b[1]), P(i + 1, a[0], a[1]), th.city ? '#5a5478' : '#8d7f74', (i >> 1) % 2 ? 0.8 : 0.7, true); g.quad(P(i + 1, a[0] * 1.09, a[1] + 1.2), P(i + 1, b[0] * 1.09, b[1] + 1.2), P(i, b[0] * 1.09, b[1] + 1.2), P(i, a[0] * 1.09, a[1] + 1.2), th.city ? '#443f66' : th.high[0]); }
      if (i % 4 === 0) for (const d of [-wall * 0.36, wall * 0.36]) g.quad(P(i, d + 0.4, 8.7), P(i, d - 0.4, 8.7), P(i + 1, d - 0.4, 8.7), P(i + 1, d + 0.4, 8.7), '#fff2b8', 1.2, true);
      const start = !tun.has((i + n - 1) % n), stop = !tun.has((i + 1) % n); if (start || stop) for (let q = 0; q < arch.length - 1; q++) { const a = arch[q], b = arch[q + 1], ii = stop ? i + 1 : i, o = 1.32, h = 3.4, v = [P(ii, a[0], a[1]), P(ii, b[0], b[1]), P(ii, b[0] * o, b[1] + (q === 5 ? 0 : h)), P(ii, a[0] * o, a[1] + (q === 0 ? 0 : h))] as [number, number, number][]; const hex = th.city ? '#7a6fb0' : '#a2352c'; if (start) g.quad(v[3], v[2], v[1], v[0], hex); else g.quad(v[0], v[1], v[2], v[3], hex); } } }
  // Overpass
  if (t.def.bridge !== undefined) { const f = t.reverse ? 1 - t.def.bridge : t.def.bridge, a = t.at(f * t.len, 0), g = at(a.i); g.push(a.x, a.y, a.z, a.yaw + 0.25); g.box(0, 8.4, 0, 130, 1.5, 10, '#d9c2a2', '#8a7f76'); g.box(0, 9.9, 4.8, 130, 1, 0.4, '#f1dec2'); g.box(0, 9.9, -4.8, 130, 1, 0.4, '#f1dec2'); for (const s of [-1, 1]) for (const m of [wall + 3, 52]) g.box(s * m, -6, 0, 2.4, 14.5, 5, '#c7ae8c'); g.pop(); signs.push(a.x, a.y, a.z, a.yaw + 0.25 + Math.PI); board(signs, 4, 14, 1.4, 8.5, 5.03); signs.pop(); }

  // Terrain
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, t.x[i]); x1 = Math.max(x1, t.x[i]); z0 = Math.min(z0, t.z[i]); z1 = Math.max(z1, t.z[i]); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, M = big ? 300 : 170, cell = big ? 15 : 9; x0 -= M; x1 += M; z0 -= M; z1 += M;
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), H = new Float32Array((nx + 1) * (nz + 1)), D = new Float32Array(H.length);
  const seaX = th.sea ? Math.min(...Array.from(t.x)) - wall - 26 : -1e9;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const X = x0 + i * cell, Z = z0 + j * cell; let bd = 1e12, y = 0; for (let q = 0; q < n; q += 2) { const d = (X - t.x[q]) ** 2 + (Z - t.z[q]) ** 2; if (d < bd) { bd = d; y = t.y[q]; } }
    const d = Math.sqrt(bd), e = d - rib, nn = noise2(X * 0.011, Z * 0.011, 3) * 0.62 + noise2(X * 0.03, Z * 0.03, 8) * 0.28 + noise2(X * 0.08, Z * 0.08, 2) * 0.1;
    let h = y - 1.6 - (d < rib + cell * 1.5 ? 1.2 : 0); const up = smooth(0, big ? 125 : 80, e - cell * 0.4); if (th.hill) h += up * (0.25 + nn * 1.05) * th.hill * (big ? 1 : 0.55); if (t.def.theme === 'mesa' && e > cell) { const q = Math.max(0, nn - 0.42) * 5; h = y - 1.6 + up * 7 + Math.min(1, q) * up * 58 * (big ? 1 : 0.5); }
    if (th.sea && X < seaX) h = -3 - smooth(0, 60, seaX - X) * 14; H[j * (nx + 1) + i] = h; D[j * (nx + 1) + i] = d;
  }
  const TC = 22, tg = new Map<string, Geo>();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, h = [H[a], H[a + 1], H[a + nx + 2], H[a + nx + 1]]; if (Math.min(D[a], D[a + 1], D[a + nx + 2], D[a + nx + 1]) < wall - cell) continue;
    const key = Math.floor(i / TC) + ',' + Math.floor(j / TC); let g = tg.get(key); if (!g) tg.set(key, (g = new Geo(L)));
    const X = x0 + i * cell, Z = z0 + j * cell, v: [number, number, number][] = [[X, h[0], Z], [X + cell, h[1], Z], [X + cell, h[2], Z + cell], [X, h[3], Z + cell]];
    const T = (p: number, q: number, s: number, sd: number) => { const hh = (h[p] + h[q] + h[s]) / 3, st = Math.max(h[p], h[q], h[s]) - Math.min(h[p], h[q], h[s]), f = noise2(i * 0.9 + sd, j * 0.9, 4); const pal = th.sea && hh < 0.5 && X < seaX + 20 ? th.shoulder : hh > th.hill * 0.36 || st > cell * 0.75 ? th.high : th.grass; g!.tri(v[p], v[q], v[s], pal[Math.floor(f * 0.999 * pal.length)], 0.94 + f * 0.12); };
    if ((i + j) % 2) { T(0, 3, 1, 0); T(1, 3, 2, 5); } else { T(0, 3, 2, 0); T(0, 2, 1, 5); }
  }
  tg.forEach(g => add(root, g, mat));
  const hAt = (X: number, Z: number) => { const u = clamp((X - x0) / cell, 0, nx - 0.01), v = clamp((Z - z0) / cell, 0, nz - 0.01), i = Math.floor(u), j = Math.floor(v), a = j * (nx + 1) + i, f = u - i, g = v - j; return { h: (H[a] * (1 - f) + H[a + 1] * f) * (1 - g) + (H[a + nx + 1] * (1 - f) + H[a + nx + 2] * f) * g, d: D[a] * (1 - f) * (1 - g) + D[a + 1] * f * (1 - g) + D[a + nx + 1] * (1 - f) * g + D[a + nx + 2] * f * g }; };
  const bridge = t.def.bridge !== undefined ? t.at((t.reverse ? 1 - t.def.bridge : t.def.bridge) * t.len, 0) : null;
  for (const T of th.trees) { const per: { x: number; y: number; z: number; s: number; a: number }[][] = T.c.map(() => []); let tries = 0; const N = big ? T.n : T.n * 0.45; for (let q = 0; q < N && tries < N * 30; ) { tries++; let X = x0 + 30 + r() * (x1 - x0 - 60), Z = z0 + 30 + r() * (z1 - z0 - 60); if (q % 5 < 2) { const e = t.at(r() * t.len, (r() < 0.5 ? -1 : 1) * (rib + 6 + r() * 34)); X = e.x; Z = e.z; } const p = hAt(X, Z); if (p.d < rib + 5 || p.d > (big ? 210 : 130) || p.h < 0.4 && th.sea || noise2(X * 0.02, Z * 0.02, 21) < 0.36) continue; if (bridge && Math.hypot(X - bridge.x, Z - bridge.z) < 75) continue; q++; per[Math.floor(r() * T.c.length)].push({ x: X, y: p.h - 0.7, z: Z, s: (T.k === 'round' ? 1.3 : T.k === 'rock' ? 1.6 : 1.55) * (0.75 + r() * 0.75), a: r() * 6.3 }); }
    per.forEach((l, i) => l.length && instances(root, treeGeo(T.k, T.c[i], L), mat, l)); }
  if (th.city) { const night = th.city === 'night', B = new Map<string, Geo>(), pal = night ? ['#b9b0ff', '#a8d0ff', '#f0b0ff', '#c8c4f0', '#a4ecff'] : ['#e8dcc8', '#cfd8e0', '#d9a98a', '#b8c7d6', '#efe7dc'], sp = big ? 38 : 30;
    for (let X = x0 + 20; X < x1 - 20; X += sp) for (let Z = z0 + 20; Z < z1 - 20; Z += sp) { const p = hAt(X, Z); const w = sp * (0.5 + r() * 0.26), l = sp * (0.5 + r() * 0.26); if (p.d < wall + 8 + Math.hypot(w, l) / 2 + (cell * 0.4) || p.d > 330 || r() < 0.12) continue; if (bridge && Math.hypot(X - bridge.x, Z - bridge.z) < 82) continue; const h = (12 + r() ** 2 * 70) * (p.d > 120 ? 1.35 : 0.8), k = Math.floor(X / 300) + ',' + Math.floor(Z / 300); let g = B.get(k); if (!g) B.set(k, (g = new Geo(night ? { dir: L.dir, amb: new THREE.Color('#ffffff').multiplyScalar(0.95), sun: new THREE.Color('#8fa0ff').multiplyScalar(0.7) } : L))); building(g, X, p.h - 2, Z, w, h, l, 0, pal[Math.floor(r() * pal.length)], night ? '#2b2850' : '#a8a39a'); }
    const bm = new THREE.MeshBasicMaterial({ vertexColors: true, map: windowsTex(night) }); B.forEach(g => add(root, g, bm)); }
  let tick: World['tick'];
  if (th.sea) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2600, 3400, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: th.sea })); s.position.set(seaX - 1296, -2.6, cz); root.add(s); }
  add(root, peaks(th, L, cx, cz, Math.max(x1 - x0, z1 - z0) * 0.72 + 120), mat);
  { const f = new THREE.Mesh(new THREE.CircleGeometry(2200, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: th.sea ? th.sea : th.grass[0] })); f.position.set(cx, th.sea ? -14 : -12, cz); f.material.color.multiplyScalar(0.8); root.add(f); }
  chunks.forEach(g => add(root, g, mat));
  if (signs.pos.length) add(root, signs, new THREE.MeshBasicMaterial({ vertexColors: true, map: boardTex() }));
  const sky = skyDome(th); root.add(sky); return { root, sky, theme: th, tick };
}
function minR(t: Track) { let m = 1e9; for (let i = 0; i < t.n; i++) m = Math.min(m, 1 / Math.max(1e-6, Math.abs(t.k[i]))); return m; }
