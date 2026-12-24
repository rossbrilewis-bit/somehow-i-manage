// Works out bot routes for each course by trying the moves for real. vite-node tools/nav.ts [course...]
import { writeFileSync } from 'fs'; import { COURSES } from '../src/courses'; import { World, type Hit } from '../src/move/world'; import { Mover, NO_INPUT, S, newBody, speedOf } from '../src/move/body'; import { evenSkills, tune } from '../src/move/tuning'; import { Nav, type NavData } from '../src/play/nav';
const want = process.argv.slice(2), G = 0.4, hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
for (const c of COURSES) {
  if (want.length && !want.includes(c.id)) continue; const t0 = Date.now(), w = new World(c.boxes, c.pipes), d: NavData = { x: [], y: [], z: [], w: [], m: [] }, nx = Math.floor(c.w / G), nz = Math.floor(c.d / G), cell: number[][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * G, z = (j - (nz - 1) / 2) * G, here: number[] = []; let y = 4.5; for (let k = 0; k < 6; k++) { const f = w.floor(x, z, y, 6, hit, 0.05); if (f < -0.5) break; if (w.room(x, f, z, 1.7, 0.25) && Math.abs(x) < c.w / 2 - 0.25 && Math.abs(z) < c.d / 2 - 0.25) { here.push(d.x.length); d.x.push(+x.toFixed(3)); d.y.push(+f.toFixed(3)); d.z.push(+z.toFixed(3)); } y = f - 0.12; } cell[i * nz + j] = here; }
  const walk = (a: number, b: number) => Math.abs(d.y[a] - d.y[b]) <= 0.4 && Nav.clear(w, d.x[a], d.y[a], d.z[a], d.x[b], d.z[b]);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const q = i + a < nx && j + b >= 0 && j + b < nz ? cell[(i + a) * nz + j + b] : []; for (const m of cell[i * nz + j]) for (const k of q) if (walk(m, k)) d.w.push(m, k); }
  const base = new Nav(d), tun = tune(evenSkills(5)), D = new Float32Array(base.n), V = new Int32Array(base.n), full: number[] = []; let tried = 0;
  for (let a = 0; a < base.n; a++) {
    base.flood(a, D, V, null, 3); const best = new Map<number, number[]>();
    for (let q = 0; q < 16; q++) {
      const yaw = (q * Math.PI) / 8, sx = Math.sin(yaw), sz = Math.cos(yaw); let open = true; if (Nav.clear(w, d.x[a], d.y[a], d.z[a], d.x[a] + sx * 1.9, d.z[a] + sz * 1.9)) continue; // nothing there to get past
      void open; const run = Nav.clear(w, d.x[a], d.y[a], d.z[a], d.x[a] - sx * 0.7, d.z[a] - sz * 0.7);
      for (const how of [1, 2, 3, 4]) for (const v of run ? [5.2] : [2.2]) {
        tried++; const b = newBody(0, d.x[a], d.y[a], d.z[a], yaw); b.vx = sx * v; b.vz = sz * v; const ms: string[] = []; let done = 0; const m = new Mover(w, tun, e => ms.push(e.k)); let bad = false, moved = false;
        for (let n = 1; n < 170; n++) { m.step(b, { ...NO_INPUT, x: sx, z: sz, jump: how === 1 && n < 14, slide: how === 2 && n < 26, grab: how === 3 && n < 12 }, 1 / 60); if (ms.includes('bump')) { bad = true; break; } if (b.s !== S.Run) moved = true; if (moved && b.s === S.Run && b.on && b.rise <= 0 && speedOf(b) > 1.2) { done = n; break; } if (n > 40 && !moved) break; }
        if (!done || bad) continue; const to = base.near(b.x, b.y, b.z); if (to < 0 || to === a || Math.hypot(d.x[to] - b.x, d.z[to] - b.z) > 0.45 || Math.abs(d.y[to] - b.y) > 0.3) continue; const dist = Math.hypot(b.x - d.x[a], b.z - d.z[a]), t = done / 60 + (how === 3 ? 0.1 : 0.05); if (dist < 0.5) continue;
        if (D[to] < t * 1.35 + 0.15) continue; const o = best.get(to); if (!o || o[4] > t * 1000) best.set(to, [a, to, Math.round(yaw * 100), how, Math.round(t * 1000)]);
      }
    }
    for (const v of best.values()) full.push(...v);
  }
  d.m = full; const nav = new Nav(d), A = new Float32Array(nav.n), s = c.spawn[0]; nav.flood(nav.near(s[0], 0, s[1]), A, V, null, 30); const lost = [...A].filter(q => q > 1e8).length, how = [0, 0, 0, 0, 0]; for (let i = 3; i < full.length; i += 5) how[full[i]]++;
  writeFileSync(new URL(`../public/a/nav/${c.id}.json`, import.meta.url), JSON.stringify(d)); console.log(c.id, 'places', nav.n, 'unreachable', lost, 'moves jump/slide/grab/drop', how.slice(1).join('/'), 'tried', tried, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
