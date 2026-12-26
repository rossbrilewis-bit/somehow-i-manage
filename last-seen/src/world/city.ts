// What stands on each block. Worked out once from a seed, the same on every phone.
import { rnd, pick, rng } from './rnd'; import { V, H, VX, HZ, NODES, EDGES, runs, median, RIVER, LANE, type Road, type Edge, HUMP, crosses } from './ground';
export type Style = 'shops' | 'box' | 'house' | 'old' | 'deco' | 'tower' | 'flats' | 'ware' | 'garage' | 'gas' | 'diner' | 'motel';
export type Zone = 'strip' | 'homes' | 'tower' | 'old' | 'deco' | 'flats' | 'port' | 'ware' | 'park' | 'bank' | 'plaza';
/** `q`: the way the front looks, in quarter turns: 0 south (+z), 1 east (+x), 2 north, 3 west */
export interface Build { id: number; x: number; z: number; w: number; d: number; q: number; h: number; floors: number; style: Style; seed: number; chunk: number; /** which sides touch a neighbour: left, right */ shut?: [boolean, boolean]; name?: string }
export interface Pad { x0: number; z0: number; x1: number; z1: number; m: 'grass' | 'lot' | 'slab' | 'drive' | 'gravel' | 'court' | 'water' | 'sand' }
export interface Prop { k: string; x: number; z: number; r: number; s: number; v: number; chunk: number; /** height above the ground */ y?: number }
export interface Block { id: number; x0: number; z0: number; x1: number; z1: number; zone: Zone; chunk: number; pads: Pad[] }
export interface Parked { x: number; z: number; r: number; v: number; chunk: number }
export interface Wire { x0: number; z0: number; x1: number; z1: number; chunk: number }
export interface Place { k: 'safe' | 'spray' | 'shop' | 'gas'; name: string; x: number; z: number; r: number }
const ZONES: Zone[][] = [ // rows north to south, columns west to east
  ['homes', 'homes', 'homes', 'homes', 'bank', 'flats', 'flats', 'park', 'deco'], ['homes', 'homes', 'park', 'park', 'bank', 'flats', 'old', 'park', 'deco'], ['park', 'homes', 'strip', 'strip', 'bank', 'tower', 'tower', 'flats', 'deco'],
  ['park', 'strip', 'strip', 'strip', 'bank', 'tower', 'tower', 'plaza', 'plaza'], ['ware', 'strip', 'strip', 'strip', 'bank', 'tower', 'tower', 'tower', 'deco'], ['ware', 'ware', 'strip', 'strip', 'bank', 'tower', 'tower', 'old', 'deco'],
  ['port', 'ware', 'strip', 'homes', 'bank', 'old', 'old', 'old', 'flats'], ['port', 'ware', 'homes', 'homes', 'bank', 'old', 'old', 'flats', 'flats'], ['port', 'port', 'homes', 'homes', 'bank', 'old', 'park', 'deco', 'deco']];
export interface City { blocks: Block[]; builds: Build[]; props: Prop[]; parked: Parked[]; wires: Wire[]; places: Place[] }
export const chunkOf = (i: number, j: number) => Math.min(8, Math.max(0, j)) * 9 + Math.min(8, Math.max(0, i));
const cellAt = (L: number[], t: number) => { let k = 0; while (k < 8 && t >= L[k + 1]) k++; return k; };
export const chunkAt = (x: number, z: number) => chunkOf(cellAt(VX, x), cellAt(HZ, z));
export function makeCity(): City {
  const c: City = { blocks: [], builds: [], props: [], parked: [], wires: [], places: [] }, done = new Set<number>(), gap = (r: Road, t: number) => !runs(r, t);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
    if (done.has(j * 9 + i)) continue; let i1 = i, j1 = j; const mx = (VX[i] + VX[i + 1]) / 2, mz = (HZ[j] + HZ[j + 1]) / 2; if (i < 8 && gap(V[i + 1], mz)) i1++; if (j < 8 && gap(H[j + 1], mx)) j1++;
    for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) done.add(b * 9 + a);
    const B: Block = { id: c.blocks.length, zone: ZONES[j][i], chunk: chunkOf(i, j), x0: V[i].at + V[i].half + V[i].walk, x1: V[i1 + 1].at - V[i1 + 1].half - V[i1 + 1].walk, z0: H[j].at + H[j].half + H[j].walk, z1: H[j1 + 1].at - H[j1 + 1].half - H[j1 + 1].walk, pads: [] };
    c.blocks.push(B); fill(c, B, rnd(1000 + B.id * 77));
  }
  street(c); c.builds.forEach((b, i) => { b.id = i; });
  /* three or four spray shops, well apart, and the police station */ const got: Build[] = []; for (const b of c.builds) if (b.style === 'shops' && b.floors === 1 && b.w > 13 && b.w < 26 && b.d > 11.5 && got.every(o => Math.hypot(o.x - b.x, o.z - b.z) > 235)) { b.style = 'garage'; b.name = 'spray'; b.h = 5.6; got.push(b); } const ps = c.builds.filter(b => b.style === 'box' && !b.name).sort((a, b) => Math.hypot(a.x - 60, a.z) - Math.hypot(b.x - 60, b.z))[0]; if (ps) ps.name = 'police'; for (const b of [...got, ps]) if (b) { const s = [[0, 1], [1, 0], [0, -1], [-1, 0]][b.q]; c.places.push({ k: b === ps ? 'shop' : 'spray', name: b === ps ? 'Police' : 'Quick Coat', x: b.x + s[0] * (b.d / 2 + 3), z: b.z + s[1] * (b.d / 2 + 3), r: b.q * Math.PI / 2 }); } return c;
}
const fill = (c: City, B: Block, r: () => number) => {
  const W = B.x1 - B.x0, D = B.z1 - B.z0, pad = (x0: number, z0: number, x1: number, z1: number, m: Pad['m']) => { if (x1 > x0 && z1 > z0) B.pads.push({ x0: Math.max(B.x0, x0), z0: Math.max(B.z0, z0), x1: Math.min(B.x1, x1), z1: Math.min(B.z1, z1), m }); };
  const prop = (k: string, x: number, z: number, rot = 0, s = 1, y?: number) => c.props.push({ k, x, z, r: rot, s, v: r(), chunk: chunkAt(x, z), y });
  const put = (style: Style, x: number, z: number, w: number, d: number, q: number, floors: number, fh: number, more: Partial<Build> = {}) => { const b: Build = { id: 0, x, z, w, d, q, floors, h: floors * fh, style, seed: Math.floor(r() * 1e9), chunk: chunkAt(x, z), ...more }; c.builds.push(b); return b; };
  /** the place `a` along and `b` in from the edge on side q (0 south … as Build.q) */
  const on = (q: number, a: number, b: number): [number, number] => (q === 0 ? [B.x0 + a, B.z1 - b] : q === 2 ? [B.x1 - a, B.z0 + b] : q === 1 ? [B.x1 - b, B.z1 - a] : [B.x0 + b, B.z0 + a]);
  const len = (q: number) => (q % 2 ? D : W), padOn = (q: number, a0: number, a1: number, b0: number, b1: number, m: Pad['m']) => { const p = on(q, a0, b0), s = on(q, a1, b1); pad(Math.min(p[0], s[0]), Math.min(p[1], s[1]), Math.max(p[0], s[0]), Math.max(p[1], s[1]), m); };
  const at = (k: string, q: number, a: number, b: number, rot = 0, s = 1, y?: number) => { const p = on(q, a, b); prop(k, p[0], p[1], q * Math.PI / 2 + rot, s, y); };
  const car = (q: number, a: number, b: number, rot = 0) => { const p = on(q, a, b); c.parked.push({ x: p[0], z: p[1], r: q * Math.PI / 2 + rot, v: r(), chunk: chunkAt(p[0], p[1]) }); };
  /** cuts a side into plots */
  const plots = (from: number, to: number, lo: number, hi: number) => { const L = to - from, n = Math.max(1, Math.round(L / rng(r, lo, hi))), cuts = [from]; for (let k = 1; k < n; k++) cuts.push(from + L * (k + (r() - 0.5) * 0.35) / n); cuts.push(to); return cuts.slice(1).map((e, k) => [cuts[k], e] as [number, number]); };
  const lot = (q: number, a0: number, a1: number, b0: number, b1: number, full = 0.6) => { padOn(q, a0, a1, b0, b1, 'lot'); const n = Math.floor((a1 - a0 - 2) / 2.8); for (let k = 0; k < n; k++) if (r() < full) car(q, a0 + 1 + (k + 0.5) * 2.8, b1 - 3, r() < 0.5 ? 0 : Math.PI); if (b1 - b0 > 16) for (let k = 0; k < n; k++) if (r() < full * 0.8) car(q, a0 + 1 + (k + 0.5) * 2.8, b0 + 3, r() < 0.5 ? 0 : Math.PI); };
  const row = (q: number, from: number, to: number) => {
    for (const [a, b] of plots(from, to, 20, 40)) {
      const w = b - a, m = (a + b) / 2, k = r();
      if (k < 0.5 || w < 20) { const d = rng(r, 13, 17), p = on(q, m, d / 2 + 1); put('shops', p[0], p[1], w - (r() < 0.4 ? 5 : 0.6), d, q, r() < 0.3 ? 2 : 1, 4.6); padOn(q, a, b, 0, d + 1, 'slab'); }
      else if (k < 0.82) { const d = rng(r, 13, 18), p = on(q, m, 18 + d / 2); put(r() < 0.3 && w > 26 ? 'box' : r() < 0.35 ? 'diner' : 'shops', p[0], p[1], w - 2, d, q, 1, 5); lot(q, a, b, 0, 18, 0.55); at('polesign', q, a + 2.5, 1.6, Math.PI / 2); for (let t = a + 6; t < b - 4; t += 9) if (r() < 0.6) at('palm', q, t, 1.2, r() * 6, rng(r, 0.8, 1.1)); }
      else { const p = on(q, m, 17); put('motel', p[0], p[1], w - 2, 9, q, 2, 3.2); lot(q, a, b, 0, 12, 0.6); at('polesign', q, a + 2.5, 1.6, Math.PI / 2); }
    }
  };
  switch (B.zone) {
    case 'strip': {
      pad(B.x0, B.z0, B.x1, B.z1, 'lot'); const deep = Math.min(36, D / 2 - 1); row(0, 0, W); row(2, 0, W); if (D > 2 * deep + 24) { row(1, deep, D - deep); row(3, deep, D - deep); }
      if (B.id % 3 === 0) { c.builds = c.builds.filter(b => !(b.x > B.x0 && b.x < B.x0 + 34 && b.z > B.z1 - 34 && b.z < B.z1)); c.parked = c.parked.filter(b => !(b.x > B.x0 && b.x < B.x0 + 34 && b.z > B.z1 - 36 && b.z < B.z1)); c.props = c.props.filter(b => !(b.x > B.x0 && b.x < B.x0 + 34 && b.z > B.z1 - 34 && b.z < B.z1)); put('gas', B.x0 + 16, B.z1 - 14, 15, 9, 0, 1, 5.2); put('shops', B.x0 + 16, B.z1 - 29, 18, 8, 0, 1, 4); }
      for (let k = 0; k < 7; k++) prop('dumpster', rng(r, B.x0 + 40, B.x1 - 8), (B.z0 + B.z1) / 2 + rng(r, -4, 4), r() * 6); break; }
    case 'homes': {
      pad(B.x0, B.z0, B.x1, B.z1, 'grass');
      pad(B.x0, B.z0 + D / 2 - 3, B.x1, B.z0 + D / 2 + 3, 'drive'); for (const q of [0, 2]) for (const [a, b] of plots(0, W, 17, 22)) {
        const m = (a + b) / 2, w = Math.min(12.5, b - a - 4.4), d = rng(r, 9, 12), left = r() < 0.5, p = on(q, m + (left ? 1.4 : -1.4), 6.5 + d / 2); put('house', p[0], p[1], w, d, q, r() < 0.28 ? 2 : 1, 3); const dr = left ? a + 0.5 : b - 3.5; padOn(q, dr, dr + 3, 0, 9 + d * 0.4, 'drive'); if (r() < 0.6) car(q, dr + 1.5, 5, r() < 0.5 ? 0 : Math.PI);
        padOn(q, m + (left ? 1 : -2.2), m + (left ? 2.2 : -1), 0, 6.5, 'slab'); if (r() < 0.75) at(r() < 0.45 ? 'palm' : 'tree', q, left ? b - 2.2 : a + 2.2, rng(r, 2, 4), r() * 6, rng(r, 0.7, 1.1)); if (r() < 0.6) at('tree', q, m + rng(r, -5, 5), 6.5 + d + rng(r, 5, 9), r() * 6, rng(r, 0.6, 1)); for (let k = 0; k < 4; k++) at('bush', q, m + rng(r, -w / 2, w / 2), 6, r() * 6, rng(r, 0.6, 1));
        at('mailbox', q, dr + (left ? 3.7 : -0.7), 0.5); const back = D / 2 - 3.6; for (let t = 0; t < (b - a) / 2.4 - 0.5; t++) at('fence', q, a + 1.2 + t * 2.4, back); if (r() < 0.5) at('pool', q, m, 6.5 + d + 6);
      } break; }
    case 'tower': { pad(B.x0, B.z0, B.x1, B.z1, 'slab');
      const two = D > 150 ? 3 : 2, nx = W > 118 ? 3 : 2; for (let a = 0; a < nx; a++) for (let b = 0; b < two; b++) { const cw = W / nx, cd = D / two, cx = B.x0 + (a + 0.5) * cw, cz = B.z0 + (b + 0.5) * cd; if (r() < 0.12) { pad(cx - cw / 2 + 1, cz - cd / 2 + 1, cx + cw / 2 - 1, cz + cd / 2 - 1, r() < 0.5 ? 'lot' : 'grass'); for (let k = 0; k < 6; k++) prop('tree', cx + rng(r, -cw * 0.35, cw * 0.35), cz + rng(r, -cd * 0.35, cd * 0.35), r() * 6, rng(r, 0.7, 1)); continue; } const w = Math.min(cw - 6, rng(r, 30, 46)), d = Math.min(cd - 6, rng(r, 26, 42)), q = b === 0 ? 2 : 0; put('tower', cx, b === 0 ? B.z0 + d / 2 + 2 : b === two - 1 ? B.z1 - d / 2 - 2 : cz, w, d, q, Math.round(rng(r, 9, 17) + (r() < 0.42 ? rng(r, 6, 20) : 0)), 3.7); }
      for (let k = 0; k < 14; k++) { const q = k % 4; at(r() < 0.5 ? 'planter' : 'bench', q, rng(r, 4, len(q) - 4), 1.2, 0); } break; }
    case 'old': { pad(B.x0, B.z0, B.x1, B.z1, 'lot'); const d = Math.min(18, D / 2 - 6);
      for (const q of [0, 2, 1, 3]) { const side = q % 2, L = plots(side ? d + 0.1 : 0, len(q) - (side ? d + 0.1 : 0), 11, 19), alley = side ? Math.floor(L.length / 2) : -1; L.forEach(([a, b], k) => { if (k === alley && L.length > 1) { at('dumpster', q, a + 1.6, 8, Math.PI / 2); return; } const f = r() < 0.15 ? 2 : Math.round(rng(r, 3, 5)), p = on(q, (a + b) / 2, d / 2); put('old', p[0], p[1], b - a, d, q, f, 3.7, { shut: [k > 0 && k - 1 !== alley, k < L.length - 1 && k + 1 !== alley] }); }); }
      const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2; for (let k = 0; k < 6; k++) if (r() < 0.8) c.parked.push({ x: cx - 12 + k * 4.6, z: cz, r: r() < 0.5 ? 0 : Math.PI, v: r(), chunk: chunkAt(cx, cz) }); for (let k = 0; k < 4; k++) prop('dumpster', cx + rng(r, -20, 20), B.z0 + d + 2, 0); break; }
    case 'deco': { pad(B.x0, B.z0, B.x1, B.z1, 'grass'); const d = Math.min(20, D / 2 - 7);
      for (const q of [1, 3]) for (const [a, b] of plots(0, D, 17, 27)) { const p = on(q, (a + b) / 2, 3 + d / 2); put('deco', p[0], p[1], b - a - 3, d, q, Math.round(rng(r, 3, q === 1 ? 7 : 5)), 3.4); padOn(q, a, b, 0, 3, 'slab'); at('palm', q, a + 1.2, 1.4, r() * 6, rng(r, 0.9, 1.2)); if (r() < 0.6) at('palm', q, (a + b) / 2 + 4, d + 9, r() * 6, rng(r, 0.8, 1.1)); }
      if (W > 75) { const m = (B.x0 + B.x1) / 2; pad(m - 9, B.z0 + 8, m + 9, B.z1 - 8, 'slab'); for (let z = B.z0 + 20; z < B.z1 - 16; z += 32) prop('pool', m, z, 0, 1.6); } break; }
    case 'flats': { pad(B.x0, B.z0, B.x1, B.z1, 'grass'); const d = Math.min(17, D / 2 - 8);
      for (const q of [0, 2]) for (const [a, b] of plots(0, W, 30, 48)) { const p = on(q, (a + b) / 2, 5 + d / 2); put('flats', p[0], p[1], b - a - 5, d, q, Math.round(rng(r, 4, 10)), 3.1); padOn(q, a, b, 0, 5, 'slab'); for (let t = a + 4; t < b; t += 8) at(r() < 0.4 ? 'palm' : 'tree', q, t, 2.2, r() * 6, rng(r, 0.65, 0.95)); }
      const m = (B.z0 + B.z1) / 2, hh = D / 2 - d - 7; if (hh > 6) { pad(B.x0 + 6, m - Math.min(9, hh), B.x1 - 6, m + Math.min(9, hh), 'lot'); for (let x = B.x0 + 9; x < B.x1 - 8; x += 2.9) for (const s of [-1, 1]) if (r() < 0.5) c.parked.push({ x, z: m + s * (Math.min(9, hh) - 3), r: s > 0 ? Math.PI : 0, v: r(), chunk: chunkAt(x, m) }); } break; }
    case 'ware': { pad(B.x0, B.z0, B.x1, B.z1, 'lot'); for (const q of [0, 2]) for (const [a, b] of plots(0, W, 32, 52)) { const d = rng(r, 20, Math.min(30, D / 2 - 12)), p = on(q, (a + b) / 2, 9 + d / 2); put('ware', p[0], p[1], b - a - 6, d, q, 1, rng(r, 7, 10)); lot(q, a, b, 0, 9, 0.3); if (r() < 0.5) at('container', q, a + 6, 9 + d + 5, Math.PI / 2 + rng(r, -0.1, 0.1)); at('dumpster', q, b - 4, 9 + d + 2, 0); }
      for (const q of [1, 3]) for (let t = 1.6; t < len(q) - 1; t += 3) if (Math.abs(t - len(q) / 2) > 7) at('chain', q, t, 0.4); break; }
    case 'port': { pad(B.x0, B.z0, B.x1, B.z1, 'gravel'); const nx = Math.floor((W - 30) / 14);
      for (let a = 0; a < nx; a++) for (let z = B.z0 + 14; z < B.z1 - 14; z += 2.62) { const g = Math.floor((z - B.z0) / 27); if ((z - B.z0) % 27 < 5 || (a + g) % 5 === 4) continue; const n = Math.floor(r() * 3.4); for (let k = 0; k < n; k++) prop('container', B.x0 + 16 + a * 14, z, Math.PI / 2, 1, k * 2.6); }
      put('ware', B.x1 - 17, (B.z0 + B.z1) / 2, Math.min(56, D - 30), 22, 3, 1, 9); if (B.x0 < -600) for (const z of [B.z0 + D * 0.3, B.z0 + D * 0.72]) prop('crane', B.x0 + 4, z, 0); for (const q of [0, 1, 2]) for (let t = 1.6; t < len(q) - 1; t += 3) if (Math.abs(t - len(q) / 2) > 9) at('chain', q, t, 0.4); break; }
    case 'park': { pad(B.x0, B.z0, B.x1, B.z1, 'grass'); const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2; pad(cx - 2, B.z0, cx + 2, B.z1, 'slab'); pad(B.x0, cz - 2, B.x1, cz + 2, 'slab'); pad(cx - 11, cz - 11, cx + 11, cz + 11, 'slab'); prop('fountain', cx, cz, 0); pad(B.x0 + 9, B.z0 + 9, B.x0 + 37, B.z0 + 24, 'court'); prop('hoop', B.x0 + 10, B.z0 + 16.5, Math.PI / 2); prop('hoop', B.x0 + 36, B.z0 + 16.5, -Math.PI / 2);
      for (let k = 0; k < W * D / 170; k++) { const x = rng(r, B.x0 + 3, B.x1 - 3), z = rng(r, B.z0 + 3, B.z1 - 3); if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4 || Math.hypot(x - cx, z - cz) < 16 || (x < B.x0 + 40 && z < B.z0 + 27)) continue; prop(r() < 0.25 ? 'palm' : r() < 0.25 ? 'bush' : 'tree', x, z, r() * 6, rng(r, 0.8, 1.35)); }
      for (let t = -1; t <= 1; t += 2) for (let k = 0; k < 5; k++) { prop('bench', cx + t * 2.7, B.z0 + 14 + k * (D - 28) / 4, t > 0 ? -Math.PI / 2 : Math.PI / 2); prop('bench', B.x0 + 44 + k * (W - 60) / 4, cz + t * 2.7, t > 0 ? Math.PI : 0); } break; }
    case 'plaza': { pad(B.x0, B.z0, B.x1, B.z1, 'slab'); const cz = (B.z0 + B.z1) / 2; put('box', B.x0 + W * 0.3, cz, Math.min(D - 14, 84), 44, 1, 2, 6, { name: 'CORAL GALLERIA' }); lot(1, 6, D - 6, 6, 50, 0.6); lot(1, 6, D - 6, 56, W * 0.7 - 30, 0.6); for (let z = B.z0 + 5; z < B.z1; z += 11) { prop('palm', B.x1 - 3, z, r() * 6, 1); prop('palm', B.x1 - 53, z, r() * 6, 0.9); } break; }
    case 'bank': { pad(B.x0, B.z0, B.x1, B.z1, 'grass'); for (const s of [0, 1]) { const x0 = s ? RIVER[1] : B.x0, x1 = s ? B.x1 : RIVER[0], e = s ? x0 : x1 - 5; pad(e, B.z0, e + 5, B.z1, 'slab'); for (let z = B.z0 + 8; z < B.z1 - 6; z += 12) { prop(r() < 0.4 ? 'palm' : 'tree', s ? x0 + 8 : x1 - 8, z + rng(r, -2, 2), r() * 6, rng(r, 0.7, 1.1)); if (r() < 0.5) prop('bench', s ? x0 + 4 : x1 - 4, z + 5, s ? -Math.PI / 2 : Math.PI / 2); }
        if (D > 150) for (const [a, b] of plots(24, D - 24, 24, 40)) if (r() < 0.6) put(r() < 0.5 ? 'deco' : 'shops', s ? B.x1 - 7 : B.x0 + 7, B.z0 + (a + b) / 2, b - a - 8, 12, s ? 1 : 3, Math.ceil(r() * 3), 3.6); }
      pad(RIVER[0], B.z0, RIVER[1], B.z1, 'water'); break; }
  }
};
/** the street furniture, parked cars, poles and wires along every road */
const street = (c: City) => {
  const r = rnd(4242), P = (k: string, R: Road, t: number, o: number, rot: number, s = 1) => { const [x, z] = R.ax ? [R.at + o, t] : [t, R.at + o]; c.props.push({ k, x, z, r: rot, s, v: r(), chunk: chunkAt(x, z) }); };
  /* a thing on side s (+1/-1) of a road looks at the road */ const face = (R: Road, s: number) => (R.ax ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : s > 0 ? Math.PI : 0);
  for (const e of EDGES) { const R = e.road, A = NODES[e.a], B = NODES[e.b], o0 = R.ax ? A.h : A.v, o1 = R.ax ? B.h : B.v, a = (R.ax ? A.z : A.x) + o0.half, b = (R.ax ? B.z : B.x) - o1.half, i = A.i, j = A.j;
    const zoneOf = (s: number): Zone => (R.ax ? ZONES[Math.min(8, j)][Math.min(8, Math.max(0, s > 0 ? i : i - 1))] : ZONES[Math.min(8, Math.max(0, s > 0 ? j : j - 1))][Math.min(8, i)]), z1 = zoneOf(1), wires = !e.bridge && (z1 === 'strip' || z1 === 'homes' || z1 === 'ware' || z1 === 'port') && !(R.ax && R.id >= 4);
    for (const s of [1, -1]) { const z = zoneOf(s), out = R.half + 0.75, sea = (R.id === 9 && s > 0) || (R.id === 0 && s < 0) || (R.id === 10 && s < 0) || (R.id === 19 && s > 0);
      let k = 0; for (let t = a + 12; t < b - 10; t += 30, k++) if ((k + (s > 0 ? 0 : 1)) % 2 === 0 || R.kind === 'boulevard' || e.bridge) P('lamp', R, t, s * out, face(R, s));
      if (!e.bridge) for (let t = a + 17; t < b - 12; t += 15 + r() * 6) { const q = r(); if (sea) { if (q < 0.7) P(R.id === 9 ? 'palm' : q < 0.4 ? 'palm' : 'bench', R, t, s * (out + 0.9), face(R, s), 0.9 + r() * 0.3); continue; } if (wires && s > 0) { if (q < 0.25) P('palm', R, t, s * (out + 0.7), r() * 6, 0.8); } else if (z === 'tower' || z === 'old' || z === 'plaza' || z === 'flats') { if (q < 0.62) P('tree', R, t, s * (out + 0.35), r() * 6, 0.55 + r() * 0.25); } else if (q < 0.5) P('palm', R, t, s * (out + 0.4), r() * 6, 0.85 + r() * 0.35); else if (z === 'homes' && q < 0.8) P('tree', R, t, s * (out + 0.4), r() * 6, 0.7 + r() * 0.3); }
      if (!e.bridge) { if (r() < 0.8) P('hydrant', R, a + 14 + r() * (b - a - 28), s * (R.half + 0.6), face(R, s)); for (let k = 0; k < 3; k++) { const q = r(); P(q < 0.35 ? 'bin' : q < 0.55 ? 'cabinet' : q < 0.75 ? 'news' : 'bin', R, a + 10 + r() * (b - a - 20), s * (R.half + R.walk - 0.6), face(R, s)); } if (R.kind !== 'street' && !sea && r() < 0.55) P('shelter', R, (a + b) / 2 + 8, s * (R.half + R.walk - 1.1), face(R, s)); if (z === 'strip' && r() < 0.26) P('billboard', R, a + (b - a) * (s > 0 ? 0.24 : 0.7), s * (R.half + R.walk + 3), R.ax ? (s > 0 ? Math.PI * 0.15 : -Math.PI * 0.15) : s > 0 ? Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5); }
      /* parked cars */ if (!e.bridge && !(R.id === 0 && s < 0)) for (let t = a + 16; t < b - 14; t += 6.4) if (r() < (z === 'strip' ? 0.16 : z === 'park' ? 0.25 : 0.42)) { const o = s * (R.half - 1.25), [x, zz] = R.ax ? [R.at + o, t] : [t, R.at + o]; c.parked.push({ x, z: zz, r: R.ax ? (s < 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2, v: r(), chunk: chunkAt(x, zz) }); } }
    if (R.median) for (let t = a + 6; t < b - 6; t += 8.5 + r() * 2.5) { const m = median(R, t); if (!m || e.bridge) continue; const w = m[1] - m[0]; if (w < 3) { if (w > 1 && r() < 0.2) P('keep', R, t, (m[0] + m[1]) / 2, 0); continue; } P(r() < 0.36 ? 'palm' : 'tree', R, t, r() * 0.8 - 0.4, r() * 6, 0.72 + r() * 0.42); if (r() < 0.8) P('bush', R, t + 3.5, r() - 0.5, r() * 6, 0.7 + r() * 0.4); }
    if (wires) { const o = R.half + R.walk - 0.5, n = Math.max(2, Math.round((b - a) / 36)); let last: [number, number] | null = null; for (let k = 0; k <= n; k++) { const t = a + 6 + (b - a - 12) * k / n; P('pole', R, t, o, face(R, 1)); const p: [number, number] = R.ax ? [R.at + o, t] : [t, R.at + o]; if (last) c.wires.push({ x0: last[0], z0: last[1], x1: p[0], z1: p[1], chunk: chunkAt(p[0], p[1]) }); last = p; } }
  }
  for (const n of NODES) { const v = n.v, h = n.h; for (let k = 0; k < 4; k++) { if (n.arms[k] < 0) continue; /* traffic that comes in along arm k is met on the far side of the crossing, on its right */ const R = k % 2 ? v : h, O = k % 2 ? h : v, inn = k === 0 ? -1 : k === 2 ? 1 : k === 1 ? -1 : 1; /* direction of travel along R */ const right = R.ax ? -inn : inn;
      const far = O.half + 1.1, side = right * (R.half + 1.1), rot = R.ax ? (inn > 0 ? Math.PI : 0) : inn > 0 ? -Math.PI / 2 : Math.PI / 2, base = R.ax ? n.z : n.x; if (n.lights) { P('signal', R, base + inn * far, side, rot, R.half); c.props[c.props.length - 1].v = n.id * 4 + k; } else if (R.kind === 'street' && n.arms.filter(a => a >= 0).length > 2) P('stop', R, base - inn * (O.half + 1.2), right * (R.half + 0.7), rot); } }
};
export { ZONES };
