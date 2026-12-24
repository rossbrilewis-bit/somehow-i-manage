// Draws up a route from a list of sections: a stretch of climbing, a jump between holds, a ledge to run along, a fixed rope.
import { Rnd, Wall, type Gap, type Hold, type Kind } from './wall';
import { DEG, clamp, lerp } from '../move/dmath';

export type Mix = Partial<Record<Kind, number>>;
export type Item = { k: 'gap'; at: number; w: number } | { k: 'bar'; at: number } | { k: 'block'; at: number; h?: number; w?: number } | { k: 'log'; at: number };
export type Sec =
  | { t: 'climb'; h: number; /** degrees past upright */ lean?: number; /** drift sideways */ dx?: number; /** how far each hand moves */ gap?: number; mix?: Mix; /** spare holds beside the line */ spare?: number; /** first holds need a jump off the ground */ hop?: boolean }
  | { t: 'leap'; up: number; dx?: number; lean?: number }
  | { t: 'ledge'; d: number; /** how far along it the climbing starts again */ run: number; items?: Item[] }
  | { t: 'rope'; h: number };
export type Safety = 'lead' | 'top' | 'none';
export interface Plan { seed: number; w: number; rough: number; secs: Sec[]; safety: Safety; /** the wall goes on down, into the sea */ low?: number; startX?: number; /** a bell to ring instead of a summit to stand on */ bell?: boolean; /** no lumps: a built wall */ flat?: boolean; endless?: boolean }
export const EASY: Mix = { jug: 5, edge: 2 }, MID: Mix = { jug: 2, edge: 4, sloper: 1 }, HARD: Mix = { jug: 1, edge: 3, crimp: 3, sloper: 1 }, SMALL: Mix = { edge: 2, crimp: 5 }, ROUND: Mix = { jug: 1, sloper: 4, edge: 1 }, ROTTEN: Mix = { loose: 4, edge: 1 };
const R: Record<Kind, [number, number]> = { jug: [0.13, 0.19], edge: [0.1, 0.15], crimp: [0.06, 0.09], sloper: [0.16, 0.22], loose: [0.11, 0.15], lip: [0.2, 0.2], bell: [0.12, 0.12] };

export function build(p: Plan): Wall {
  const r = new Rnd(p.seed), w = new Wall(-p.w / 2, p.w / 2, p.seed, p.flat ? 0 : p.rough), S = p.secs; w.low = p.low ?? 0;
  // ---- the profile first: heights, lean, and a step back at every ledge
  let y = 0, z = 0; if (p.low) { w.spans.push({ y0: p.low, y1: 0, z0: 1.2, z1: 2.6 }); w.ledges.push({ y: 0, back: 0, lip: 2.6, gaps: [] }); }
  const at: number[] = []; let lean = 0;
  for (const s of S) { at.push(y); if (s.t === 'ledge') { w.ledges.push({ y, back: z - s.d, lip: z, gaps: (s.items ?? []).filter(i => i.k === 'gap') as unknown as Gap[] }); z -= s.d; continue; } const h = s.t === 'leap' ? s.up : s.h; lean = s.t === 'rope' ? 0 : s.lean ?? lean; const z1 = z + (Math.sin(lean * DEG) / Math.cos(lean * DEG)) * h; w.spans.push({ y0: y, y1: y + h, z0: z, z1 }); y += h; z = z1; }
  w.top = y; w.ledges.push({ y, back: z - 4, lip: z, gaps: [] }); w.spans.push({ y0: y, y1: y + 0.01, z0: z - 4, z1: z - 4 }, { y0: y + 0.01, y1: y + (p.bell ? 3 : 7), z0: z - 4, z1: z - (p.bell ? 4 : 6.5) });
  if (p.bell) { w.ledges.pop(); w.spans.splice(-2, 2, { y0: y, y1: y + 3, z0: z, z1: z }); }

  // ---- then walk up it, putting things in
  let x = p.startX ?? 0, k = 0, order = 0, li = p.low ? 1 : 0; const lim = Math.max(0.3, p.w / 2 - 3.2); w.start = { x, z: p.low ? 1.6 : 2.6 };
  // ledges know their gaps before the rock is shaped, so work out where the line goes along each
  { let cx = x, q = li; w.line = [[0, cx]]; S.forEach((s, j) => { if (s.t === 'climb') cx = clamp(cx + (s.dx ?? 0), -lim, lim); else if (s.t === 'leap') cx = clamp(cx + (s.dx ?? 0), -lim, lim); else if (s.t === 'ledge') { const l = w.ledges[q++], dir = Math.sign(s.run) || 1; l.gaps = (s.items ?? []).filter(i => i.k === 'gap').map(i => { const g = i as { at: number; w: number }, a = cx + dir * g.at, b = a + dir * g.w; return { a: Math.min(a, b), b: Math.max(a, b) }; }); w.line.push([at[j] + 0.01, clamp(cx + s.run, -lim - 1.5, lim + 1.5)]); cx = clamp(cx + s.run, -lim - 1.5, lim + 1.5); } if (s.t !== 'ledge') w.line.push([at[j] + (s.t === 'leap' ? s.up : s.h), cx]); }); }
  w.shape(y + 7);
  const rnd = (a: number, b: number) => r.range(a, b), pick = (m: Mix): Kind => { const e = Object.entries(m) as [Kind, number][], t = e.reduce((q, i) => q + i[1], 0); let v = r.next() * t; for (const [kk, n] of e) { v -= n; if (v <= 0) return kk; } return e[0][0]; };
  const put = (hx: number, hy: number, kind: Kind, o: number, far = false) => w.hold(clamp(hx, w.x0 + 1, w.x1 - 1), hy, kind, rnd(...R[kind]), o, r, far); let side = 1, last: Hold[] = [], lastBolt = 0; const bolt = (bx: number, by: number) => { if (p.safety === 'lead') { w.bolts.push({ x: bx, y: by, z: w.z(bx, by) + 0.03 }); lastBolt = by; } };
  // ledge floors
  const floors = (l: { y: number; back: number; lip: number; gaps: Gap[] }) => { let a = w.x0 - 1; for (const g of [...l.gaps].sort((q, e) => q.a - e.a).concat({ a: w.x1 + 1, b: 0 })) { if (g.a > a) w.boxes.push({ x: (a + g.a) / 2, y: l.y - 0.35, z: (l.back - 1.5 + l.lip) / 2, w: g.a - a, h: 0.35, d: l.lip - l.back + 1.5, look: 'ledge' }); a = g.b; } for (let lx = w.x0 + 1; lx < w.x1 - 1; lx += 0.42) if (l.y > 0 && !l.gaps.some(g => lx > g.a - 0.15 && lx < g.b + 0.15)) w.holds.push({ i: w.holds.length, x: lx, y: l.y, z: l.lip + 0.02, nx: 0, ny: 0.7, nz: 0.7, kind: 'lip', r: 0.2, o: -1, seed: 0 }); };
  if (!p.low) w.boxes.push({ x: 0, y: -1, z: 20, w: 120, h: 1, d: 60, look: 'ground' }); for (const l of w.ledges) floors(l);
  for (let n = 0; n < S.length; n++) {
    const s = S[n], y0 = at[n], next = S[n + 1];
    if (s.t === 'climb') {
      const y1 = y0 + s.h, gap = s.gap ?? 0.7, m = s.mix ?? EASY, fresh = !last.length, ends = !next || next.t === 'ledge', x1 = clamp(x + (s.dx ?? 0), -lim, lim), xs = x; let hy = fresh ? y0 + (s.hop ? 2.55 : 1.65) : Math.max(...last.map(h => h.y)) + gap * 0.5; const sx = (q: number) => lerp(xs, x1, clamp((q - y0) / s.h, 0, 1));
      const stop = ends ? (p.bell && !next ? y1 - 0.75 : y1 - 0.5) : y1 - 0.1, two: Hold[] = []; if (fresh) lastBolt = y0;
      while (hy < stop) { const h = put(sx(hy) + side * rnd(0.14, 0.27), hy, (fresh && two.length < 2) || (next?.t === 'leap' && hy + gap * 0.5 * 2 >= stop) ? 'jug' : pick(m), order++); two.push(h); if (r.next() < (s.spare ?? 0.45)) { const far = side * rnd(0.75, 1.3); put(h.x + far * (r.next() < 0.7 ? 1 : -1), hy + rnd(-0.3, 0.35), pick(m), -1); } if (r.next() < 0.5) put(sx(hy) - side * rnd(0.35, 0.7), hy - rnd(0.1, 0.4), r.next() < 0.5 ? 'edge' : 'crimp', -1); if (hy - lastBolt > 2.5) bolt(h.x - side * 0.42, hy + 0.1); side = -side; hy += gap * 0.5 * rnd(0.86, 1.14); }
      last = two.slice(-2); x = x1; if (ends && !(p.bell && !next)) last = [];
    } else if (s.t === 'leap') {
      const hi = last.reduce((a, b) => (b.y > a.y ? b : a), last[0]) ?? { x, y: y0 }, tx = clamp(hi.x + (s.dx ?? 0), -lim, lim), ty = hi.y + s.up, a = put(tx, ty, 'jug', order++, true); a.r = 0.2; const b = put(tx + side * 0.42, ty + 0.12, 'jug', order++); last = [a, b]; side = -side; x = clamp(x + (s.dx ?? 0), -lim, lim); if (ty - lastBolt > 1.6) bolt(tx - side * 0.5, ty + 0.35);
    } else if (s.t === 'ledge') {
      const l = w.ledges[li++], dir = Math.sign(s.run) || 1, mid = (zq: number) => (l.back + l.lip) / 2 + zq; last = []; order++; bolt(x + dir * 0.5, l.y + 2.3);
      for (const i of s.items ?? []) { const ix = x + dir * i.at; if (i.k === 'bar') { const by = l.y + 2.42; w.pipes.push({ a: [ix, by, l.back - 0.4], b: [ix, by, l.lip + 0.25], r: 0.032 }); w.things.push({ k: 'bar', x: ix, y: by, z: l.back, w: 0.06, h: 0.06, d: l.lip + 0.25 - l.back }); } else if (i.k === 'block') { const h = i.h ?? 0.9, bw = i.w ?? 0.7; w.boxes.push({ x: ix, y: l.y, z: mid(-0.1), w: bw, h, d: l.lip - l.back + 0.1, look: 'block' }); w.things.push({ k: 'block', x: ix, y: l.y, z: mid(-0.1), w: bw, h, d: l.lip - l.back + 0.1 }); } else if (i.k === 'log') { w.pipes.push({ a: [ix, l.y + 1.02, l.back - 0.3], b: [ix, l.y + 1.02, l.lip + 0.3], r: 0.1 }); w.things.push({ k: 'log', x: ix, y: l.y + 1.02, z: l.back - 0.3, w: 0.2, h: 0.2, d: l.lip - l.back + 0.6 }); } }
      x = clamp(x + s.run, -lim - 1.5, lim + 1.5); if (Math.abs(s.run) > 3) bolt(x - dir * 0.6, l.y + 2.3); lastBolt = l.y;
    } else { // a fixed rope hanging clear of the rock
      let out = -99; for (let q = y0; q < y0 + s.h; q += 0.3) out = Math.max(out, w.z(x, q)); const rz = out + 0.42, foot = last.length ? y0 - 0.2 : y0 + 0.4; w.pipes.push({ a: [x, foot, rz], b: [x, y0 + s.h + 1.1, rz], r: 0.02 }); w.things.push({ k: 'rope', x, y: foot, z: rz, w: 0.04, h: y0 + s.h + 1.1 - foot, d: 0.04 }); order++; if (next && next.t !== 'ledge') { const a = put(x - 0.3, y0 + s.h - 0.1, 'jug', order++), b = put(x + 0.3, y0 + s.h + 0.15, 'jug', order++); last = [a, b]; } else last = []; for (let q = y0 + 2.4; q < y0 + s.h; q += 2.6) bolt(x + 0.5, q);
    }
  }
  if (p.bell) { const hy = w.top; const b = put(x, hy, 'bell', order++); b.z += 0.12; }
  w.index(); return w;
}
