// What happens after the ball is hit: who gets to it, where they throw it, who is out and who scores.
// The whole play is worked out at the moment of contact and then acted out, so every phone sees the same thing.
import { ballAt, DT, fly, type Flight } from './flight';
import { clamp, Rnd, sat } from './num';
import { bag, spot, type Park, type Post } from './parks';
import type { Hit } from './swing';
export interface Leg { /** the base this runner began on: 0 is the batter */ from: number; /** where they finish: 4 is home */ to: number; /** when they set off, and when they get there */ t0: number; t1: number; out: boolean; /** when they were put out */ at: number }
export interface Toss { t0: number; t1: number; from: [number, number, number]; to: [number, number, number]; /** who throws, and who catches */ by: number; get: number; base: number }
export type How = 'foul' | 'foulout' | 'homer' | 'fly' | 'line' | 'pop' | 'ground' | 'double play' | 'single' | 'double' | 'triple' | 'infield' | 'error' | 'home out';
export interface Play { hit: Hit; how: How; /** the fielder who gets the ball, and when and where */ man: number; t: number; x: number; y: number; z: number; legs: Leg[]; tosses: Toss[]; outs: number; runs: number; /** who is on base afterwards */ bases: [boolean, boolean, boolean]; /** bases the batter earned with the bat */ total: number; dist: number; /** seconds the whole thing takes */ dur: number; dive: boolean }
export interface Side { /** 0 to 1: how good the fielders are */ glove: number; /** metres a second the runners do, the batter first */ legs: number }
export const runSpeed = (speed: number, p: Park) => (5.7 + 0.2 * speed) * (0.62 + 0.38 * Math.sqrt(p.base / 27.4));
const TAP: [number, number, number] = [0, 0, 0];

export function field(park: Park, hit: Hit, bases: readonly boolean[], outs: number, side: Side, flight: Flight = fly(park, hit)): Play {
  const r = new Rnd(hit.seed + 77), F = flight, g = side.glove, size = Math.sqrt(park.base / 27.4), sp = side.legs, o = { x: 0, y: 0, z: 0 }, stay = (): Leg[] => [1, 2, 3].filter(b => bases[b - 1]).map(b => ({ from: b, to: b, t0: 0, t1: 0, out: false, at: 0 }));
  const done = (how: How, man: number, t: number, legs: Leg[], tosses: Toss[], total: number, dive = false): Play => {
    ballAt(F, t, o); const nb: [boolean, boolean, boolean] = [false, false, false]; let n = 0, runs = 0, end = t + 0.5; for (const l of legs) { if (l.out) n++; else if (l.to >= 4) runs++; else if (l.to > 0) nb[l.to - 1] = true; if (l.to !== l.from) end = Math.max(end, l.t1); } for (const s of tosses) end = Math.max(end, s.t1 + 0.35);
    return { hit, how, man, t, x: o.x, y: o.y, z: o.z, legs, tosses, outs: n, runs, bases: nb, total, dist: F.dist, dur: end, dive };
  };
  const batterOut = (at: number): Leg => ({ from: 0, to: 0, t0: 0.4, t1: at, out: true, at });
  if (F.gone && F.fair) { const legs = [0, 1, 2, 3].filter(b => b === 0 || bases[b - 1]).map(b => ({ from: b, to: 4, t0: b ? 0.9 : 0.6, t1: F.gone + 2.2, out: false, at: 0 })); const p = done('homer', -1, F.land, legs, [], 4); p.dur = Math.max(F.land, F.gone + 1.2) + 1.6; return p; }
  // who gets there first
  const quick = (5.9 + 1.8 * g) * (0.45 + 0.55 * size), men = park.men.map(m => spot(park, m)); let man = -1, T = 1e9, gap = 0; const hot = sat((hit.ev - 26) / 22);
  for (let i = 0; i < men.length; i++) {
    const m = park.men[i], react = m === 'P' ? 0.5 + 0.25 * hot : m === 'C' ? 0.7 : /F$/.test(m) ? 0.45 - 0.15 * g : 0.36 - 0.14 * g + 0.12 * hot, lim = m === 'P' || m === 'C' ? 0.7 : 1;
    for (let k = 6; k < F.n; k++) { const t = k * DT; if (t >= T) break; if (F.p[k * 3 + 1] > 2.45) continue; if (m === 'C' && (t < 1.2 || (F.fair && Math.hypot(F.p[k * 3], F.p[k * 3 + 2]) > 7))) continue; const d = Math.max(0, Math.hypot(F.p[k * 3] - men[i][0], F.p[k * 3 + 2] - men[i][1]) - (/F$/.test(m) ? 1.1 : 1.35)), need = react + d / (quick * lim); if (need <= t) { if (t < T) { T = t; man = i; gap = d / Math.max(0.01, quick * lim * (t - react)); } break; } }
  }
  if (man < 0) { man = 0; T = F.n * DT - 0.1; }
  const air = T < F.land && !F.wall, stretch = air && gap > 0.86; let caught = air && r.next() < (gap > 0.93 ? 0.55 + 0.35 * g : gap > 0.8 ? 0.82 + 0.15 * g : 0.965 + 0.034 * g);
  if (!F.fair) { if (F.gone && F.gone < T) caught = false; if (caught) { const p = done('foulout', man, T, [batterOut(T), ...stay()], [], 0, stretch); return p; } const p = done('foul', caught ? man : -1, Math.min(F.gone || F.land, 2.2), stay(), [], 0); p.dur = Math.min(2.1, Math.max(1, F.gone || F.land)); return p; }
  ballAt(F, T, o); const X = o.x, Y = Math.max(0.4, Math.min(2.1, o.y)), Z = o.z, far = Math.hypot(X, Z), outfield = far > park.base * 1.75, hand = outfield ? 0.95 : 0.62, arm = (21 + 11 * g) * (0.45 + 0.55 * size);
  const cover = (b: number) => { const [bx, bz] = bag(park, b); let best = -1, d = 1e9; for (let i = 0; i < men.length; i++) { if (i === man && men.length > 1) continue; if (b % 4 === 0 && park.men[i] === 'C') return i; const q = Math.hypot(men[i][0] - bx, men[i][1] - bz) + (park.men[i] === 'P' ? 5 : 0); if (q < d) { d = q; best = i; } } return best; };
  const throwTo = (b: number, x = X, z = Z, wait = hand, t = T) => { const [bx, bz] = bag(park, b), d = Math.hypot(x - bx, z - bz); return d < 5 ? t + Math.min(wait, 0.15) + d / quick : t + wait + d / arm; };
  const toss = (b: number, t1: number, x = X, y = Y, z = Z, by = man, t = T, wait = hand): Toss => { const [bx, bz] = bag(park, b), d = Math.hypot(x - bx, z - bz), get = d < 5 ? by : cover(b); return { t0: d < 5 ? t : t + wait, t1, from: [x, y, z], to: [bx, d < 5 ? 1 : 1.35, bz], by, get, base: b }; };
  const go = (k: number, to: number) => (k ? 0.12 : 0.55) + ((to - k) * park.base) / (sp * (to - k > 1 ? 1.06 : 1)) + (to - k > 1 ? 0.12 * (to - k - 1) : 0), leg = (k: number, to: number): Leg => ({ from: k, to, t0: k ? 0.12 : 0.55, t1: go(k, to), out: false, at: 0 }), on = [1, 2, 3].filter(b => bases[b - 1]);
  if (caught) { // runners may go once it is caught
    const how: How = hit.la < 14 ? 'line' : hit.la > 58 && !outfield ? 'pop' : 'fly', legs: Leg[] = [batterOut(T)]; let block = 5; const tosses: Toss[] = [];
    for (const b of [...on].reverse()) { let to = b; if (outs < 2 && outfield && b + 1 < block) { const run = T + 0.15 + park.base / sp, th = throwTo(b + 1); if (th > run + (b === 3 ? 0.05 : 0.3)) to = b + 1; } legs.push(to === b ? { from: b, to, t0: 0, t1: 0, out: false, at: 0 } : { from: b, to, t0: T + 0.08, t1: T + 0.15 + park.base / sp, out: false, at: 0 }); if (to > b && !tosses.length) tosses.push(toss(to, throwTo(to))); block = to; } return done(how, man, T, legs, tosses, 0, stretch);
  }
  // who has to run
  let forced = 1; while (forced < 4 && bases[forced - 1]) forced++; // runners below this number are pushed along
  const must = (k: number) => k < forced, wobble = !outfield && !air && r.next() < 0.05 - 0.035 * g, hold = wobble ? 1.3 : 0; if (!outfield && !air) {
    const can = [0, ...on].filter(must).map(k => ({ k, b: k + 1, spare: go(k, k + 1) - throwTo(k + 1) - hold })).filter(q => q.spare > 0);
    if (can.length) {
      can.sort((a, b) => b.spare - a.spare); const lead = outs === 2 ? can[0] : (can.find(q => q.b === 4 && q.spare > 0.15) ?? can.find(q => q.b === 2 && q.spare > 0.1) ?? can.find(q => q.b === 3 && q.spare > 0.2) ?? can[0]), t1 = throwTo(lead.b) + hold, tosses = [toss(lead.b, t1)], legs: Leg[] = []; let two = false;
      if (outs < 2 && lead.k > 0) { const [bx, bz] = bag(park, lead.b), t2 = throwTo(1, bx, bz, 0.55, t1), get = tosses[0].get; if (t2 < go(0, 1) - 0.02) { two = true; tosses.push(toss(1, t2, bx, 1.4, bz, get, t1, 0.55)); } }
      const third = outs + (two ? 2 : 1) >= 3; for (const k of [0, ...on]) { const l = leg(k, k + 1); if (k === lead.k) { l.out = true; l.at = t1; } else if (k === 0 && two) { l.out = true; l.at = tosses[1].t1; } else if (!must(k)) { const run = k < 3 ? X > 0 || !on.includes(k + 1) : throwTo(4) > go(3, 4) + 0.1; if (!run || third) { l.to = k; l.t1 = 0; l.t0 = 0; } } if (third && !l.out && l.to >= 4) { l.to = 3; } legs.push(l); }
      // nobody shares a base
      legs.sort((a, b) => b.from - a.from); let block = 5; for (const l of legs) { if (l.out) continue; if (l.to >= block && l.to < 4) l.to = Math.max(l.from, block - 1); if (l.to < 4) block = l.to; } const p = done(two ? 'double play' : 'ground', man, T, legs, tosses, 0); if (third) p.runs = 0; return p;
    }
  }
  // a hit: how far does everybody get?
  let nBat = 1; for (const n of [2, 3]) if (throwTo(n) > go(0, n) + (n === 3 ? 0.1 : 0.1) && nBat === n - 1) nBat = n; if (!outfield) nBat = 1; nBat = Math.min(nBat, 3);
  const legs: Leg[] = []; let block = 9, out = false, aim = 0, best = 9; const tosses: Toss[] = [];
  for (const k of [...on].reverse()) {
    let to = must(k) || nBat >= k ? Math.max(k, Math.min(4, Math.max(nBat + 1, k + (must(k) ? 1 : 0)))) : k; const cap = block >= 4 ? 4 : block - 1;
    for (let b = Math.max(to, k + 1); b <= Math.min(4, k + 3); b++) { const spare = throwTo(b) + hold - go(k, b); if (b === 4 && k === 2 && outfield ? spare > (outs === 2 ? -0.45 : -0.12) : spare > 0.2) to = Math.max(to, b); else if (b > to) break; }
    if (!outfield && !must(k)) to = k; to = clamp(to, k, Math.max(k, cap)); const l = to === k ? { from: k, to, t0: 0, t1: 0, out: false, at: 0 } : leg(k, to), spare = to > k ? throwTo(to) + hold - go(k, to) : 9; if (to === 4 && spare < 0 && !out && !must(k)) { out = true; l.out = true; l.at = throwTo(4) + hold; tosses.push(toss(4, l.at)); } else if (to > k && spare < best) { best = spare; aim = to; } legs.push(l); if (!l.out && to < 4) block = to;
  }
  if (nBat >= block) nBat = Math.max(1, block - 1); const b = leg(0, nBat); legs.push(b); if (!tosses.length) { const to = aim === 4 ? 4 : Math.min(3, nBat + 1); tosses.push(toss(to, throwTo(to) + hold)); }
  const p = done(wobble ? 'error' : out ? 'home out' : nBat === 1 ? (outfield ? 'single' : 'infield') : nBat === 2 ? 'double' : 'triple', man, T, legs, tosses, wobble ? 0 : nBat); if (out && outs === 2) { p.runs = legs.filter(l => !l.out && l.to === 4 && l.t1 < tosses[0].t1).length; } return p;
}
void TAP;
export const isHit = (h: How) => h === 'single' || h === 'infield' || h === 'double' || h === 'triple' || h === 'homer' || h === 'home out';
export const isOut = (h: How) => h === 'fly' || h === 'line' || h === 'pop' || h === 'ground' || h === 'double play' || h === 'foulout';
export type { Post };
