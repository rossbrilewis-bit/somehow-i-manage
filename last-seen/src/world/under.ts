// What lies under the streets and out on the water: road tunnels, two old stations, a car park, and the landing stages for boats.
// Everything is laid out in the plan, like the city, as rectangles; where they touch, they are open to each other.
import { rampAt } from './ramps'; import { land, deck, spot, unbend, KERB, HUMP, RIVER, H, ROAD, WALK, WATER, type Spot } from './ground';
export interface Hall { /** steps, for people on foot and for the brave */ stair?: boolean; x0: number; z0: number; x1: number; z1: number; /** a slope: which way it runs, where it comes up and where it is down */ up?: { ax: 0 | 1; mouth: number; foot: number }; name?: string }
export const DEEP = 6.2, HIGH = 4.6, OPEN = 5.3, WIDE = 4.6;
const run = (ax: 0 | 1, at: number, a: number, b: number): Hall => (ax ? { x0: at - WIDE, x1: at + WIDE, z0: Math.min(a, b), z1: Math.max(a, b) } : { x0: Math.min(a, b), x1: Math.max(a, b), z0: at - WIDE, z1: at + WIDE }), slope = (ax: 0 | 1, at: number, mouth: number, foot: number): Hall => ({ ...run(ax, at, mouth, foot), up: { ax, mouth, foot } });
export const MAIN = 20;
export const HALLS: Hall[] = [
  run(0, MAIN, -588, 392), slope(0, MAIN, -632, -588), slope(0, MAIN, 436, 392),
  run(1, -180, -374, 128), slope(1, -180, -418, -374), slope(1, -180, 172, 128),
  run(1, 372, -345, MAIN), slope(1, 372, -389, -345),
  run(1, 260, MAIN, 506), slope(1, 260, 550, 506),
  { x0: -196, x1: -164, z0: 6, z1: 34, name: 'Cypress station' }, { x0: 243, x1: 277, z0: 6, z1: 34, name: 'Meridian station' }, { x0: 364, x1: 428, z0: -146, z1: -98, name: 'Galleria car park' }, { x0: -384, x1: -360, z0: 24, z1: 46, name: 'the pump room' },
  { x0: -194.5, x1: -189.5, z0: -7.5, z1: 6, up: { ax: 1, mouth: -7.5, foot: 6 }, stair: true }, { x0: 268, x1: 273, z0: 34, z1: 47.5, up: { ax: 1, mouth: 47.5, foot: 34 }, stair: true }, { x0: 380, x1: 385, z0: -98, z1: -84.5, up: { ax: 1, mouth: -84.5, foot: -98 }, stair: true },
];
/** where you drive in: the plan place of the mouth and which way is in */
export const MOUTHS = HALLS.filter(h => h.up).map(h => { const { ax, mouth, foot } = h.up!, m = ax ? (h.x0 + h.x1) / 2 : (h.z0 + h.z1) / 2, s = Math.sign(foot - mouth); return { x: ax ? m : mouth, z: ax ? mouth : m, r: ax ? (s > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2, ax, s, hall: h }; });
/** cleared and paved so that cars can get from the street to a mouth */
export const DRIVES = [[-686, 12, -632, 28], [436, 12, 452, 28], [-188, -451, -172, -418], [-188, 172, -172, 207], [345, -406, 380, -389], [252, 550, 268, 597], [-195.5, -11, -188.5, -7.5], [267, 47.5, 274, 51], [379, -84.5, 386, -81]].map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 }));
const ss = (a: number, b: number, t: number) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
/** how far down a slope has got, 0 to 1, eased at both ends */
const ease = (t: number) => t - Math.sin(t * Math.PI * 2) / (Math.PI * 2) * 0.35;
export interface Below { y: number; /** the roof, or null where it is open to the sky */ roof: number | null; hall: Hall }
const B: Below = { y: 0, roof: null, hall: HALLS[0] };
const floorAt = (x: number, z: number, h: Hall) => { const g = land(x, z); if (h.up) { const p = h.up.ax ? z : x; return g - DEEP * ease(Math.min(1, Math.max(0, (p - h.up.mouth) / (h.up.foot - h.up.mouth)))); } /* under the river it has to go deeper */ const k = Math.abs(z - MAIN) < WIDE + 0.1 ? ss(-128, -70, x) - ss(20, 78, x) : 0; return (g - DEEP) * (1 - k) - 8.7 * k; };
/** what is under this place in the plan, if anything. The same object is handed back every time */
export function below(x: number, z: number, pad = 0): Below | null {
  let f: Hall | null = null; for (const h of HALLS) if (x >= h.x0 - pad && x <= h.x1 + pad && z >= h.z0 - pad && z <= h.z1 + pad) { if (!h.up) { f = h; break; } f = h; } if (!f) return null;
  B.hall = f; B.y = floorAt(x, z, f); B.roof = land(x, z) - B.y < OPEN && f.up ? null : B.y + HIGH; return B;
}
/** where along a slope the roof begins */
export const roofFrom = (h: Hall) => { const { mouth, foot } = h.up!; let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (DEEP * ease(m) < OPEN) a = m; else b = m; } return mouth + (foot - mouth) * a; };

/** A deck over the water, level or sloping: height at its low and high end along x (0) or z (1). */
export interface Deck { x0: number; z0: number; x1: number; z1: number; ax: 0 | 1; ya: number; yb: number; float?: boolean }
export const DECKS: Deck[] = [];
/** where a boat lies: plan place and heading */
export const BERTHS: { x: number; z: number; r: number }[] = [];
const LOW = 0.16; {
  const g = (x: number, z: number) => land(x, z) + KERB;
  /* on the river: up over the wall, down a gangway, onto a raft */ const river = (z: number, s: 1 | -1) => { const w = s > 0 ? RIVER[0] : RIVER[1], X = (a: number, b: number) => (s > 0 ? { x0: w + a, x1: w + b } : { x0: w - b, x1: w - a }), end = (a: number, b: number) => (s > 0 ? { ya: a, yb: b } : { ya: b, yb: a }), top = g(w, z) + 0.72; DECKS.push({ ...X(-3, 0), z0: z - 1.3, z1: z + 1.3, ax: 0, ...end(g(w - s * 3, z), top) }, { ...X(0, 13), z0: z - 1.3, z1: z + 1.3, ax: 0, ...end(top, LOW) }, { ...X(13, 16.4), z0: z - 13, z1: z + 13, ax: 0, ya: LOW, yb: LOW, float: true }); for (const o of [-8, 0, 8]) BERTHS.push({ x: w + s * 18.6, z: z + o, r: 0 }); };
  river(-255, 1); river(155, 1); river(-120, -1); river(290, -1);
  /* on the open sea: west and south */ const west = (z: number) => { const top = g(-722, z) + 0.9; DECKS.push({ x0: -725 + 6, x1: -722 + 6, z0: z - 1.5, z1: z + 1.5, ax: 0, ya: g(-719, z), yb: g(-716, z) }); DECKS.pop(); DECKS.push({ x0: -722.6, x1: -719, z0: z - 1.5, z1: z + 1.5, ax: 0, ya: top, yb: g(-719, z) }, { x0: -738, x1: -722.6, z0: z - 1.5, z1: z + 1.5, ax: 0, ya: LOW, yb: top }, { x0: -742, x1: -738, z0: z - 13, z1: z + 13, ax: 0, ya: LOW, yb: LOW, float: true }); for (const o of [-8, 8]) BERTHS.push({ x: -744.2, z: z + o, r: 0 }); };
  west(330); west(-250);
  const south = (x: number) => { const top = g(x, 634) + 0.9; DECKS.push({ x0: x - 1.5, x1: x + 1.5, z0: 631, z1: 634.6, ax: 1, ya: g(x, 631), yb: top }, { x0: x - 1.5, x1: x + 1.5, z0: 634.6, z1: 650, ax: 1, ya: top, yb: LOW }, { x0: x - 13, x1: x + 13, z0: 650, z1: 654, ax: 1, ya: LOW, yb: LOW, float: true }); for (const o of [-8, 8]) BERTHS.push({ x: x + o, z: 656.2, r: Math.PI / 2 }); }; south(330);
  /* the wooden pier on the beach */ DECKS.push({ x0: 640, x1: 700, z0: 18, z1: 22, ax: 0, ya: spot(640, 20, { y: 0, on: 0, road: null }).y + 0.1, yb: 1.1 }, { x0: 700, x1: 742, z0: 18, z1: 22, ax: 0, ya: 1.1, yb: 0.6 }, { x0: 742, x1: 750, z0: 12, z1: 28, ax: 0, ya: 0.6, yb: LOW }); for (const o of [-5, 5]) BERTHS.push({ x: 752.4, z: 20 + o, r: 0 });
}
const deckAt = (x: number, z: number): number | null => { if (x > -62 && x < 12 ? false : x > -719 && x < 640 && z < 631) return null; for (const d of DECKS) if (x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) { const t = d.ax ? (z - d.z0) / (d.z1 - d.z0) : (x - d.x0) / (d.x1 - d.x0); return d.ya + (d.yb - d.ya) * t; } return null; };
/** Places for a helicopter to stand, marked with an H */
export const PADS: { x: number; z: number; r: number }[] = [{ x: -640, z: 555, r: 0 }, { x: 130, z: 262, r: 0.4 }, { x: 394, z: -500, r: 0 }, { x: -20 + 640, z: -280, r: 0 }].map(p => (p.x > 610 ? { ...p, x: 632 } : p));

/** What somebody at height `y` stands on or drives on. Without a height: the street. */
export function spotAt(x: number, z: number, y: number, out: Spot): Spot {
  spot(x, z, out); const b = below(x, z); if (b && (b.roof === null || y < land(x, z) - 2.4)) { out.y = b.y; out.on = ROAD; out.road = null; return out; }
  if (x > RIVER[0] && x < RIVER[1] && out.on !== WATER && y < out.y - 2.6) { out.y = -3.2; out.on = WATER; out.road = null; }
  const d = deckAt(x, z); if (d !== null && y > d - 1.3) { out.y = d; out.on = WALK; out.road = null; } const R = rampAt(x, z); if (R && R.y > out.y && y > R.y - 0.7) { out.y = R.y; out.on = R.r.k === 'dirt' ? 5 : ROAD; out.road = null; } return out;
}
/** under a roof, out of sight of the sky? */
export const covered = (X: number, Y: number, Z: number) => { const [x, z] = unbend(X, Z), b = below(x, z); return !!b && b.roof !== null && Y < land(x, z) - 2; };
/** the ground is open here, so nothing may stand on it */
export const pit = (x: number, z: number, pad = 0) => HALLS.some(h => { if (!h.up) return false; const e = roofFrom(h), [a, b] = [Math.min(h.up.mouth, e), Math.max(h.up.mouth, e)]; return h.up.ax ? x > h.x0 - pad && x < h.x1 + pad && z > a - pad && z < b + pad : z > h.z0 - pad && z < h.z1 + pad && x > a - pad && x < b + pad; });
/** the open part of a slope */
export const pitOf = (h: Hall) => { const e = roofFrom(h), a = Math.min(h.up!.mouth, e), b = Math.max(h.up!.mouth, e); return h.up!.ax ? { x0: h.x0, x1: h.x1, z0: a, z1: b } : { x0: a, x1: b, z0: h.z0, z1: h.z1 }; };

/** The walls: every side of the halls that does not open into another. `nx, nz` point inwards. */
export interface Side { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number; hall: Hall }
export const SIDES: Side[] = (() => {
  const X = [...new Set(HALLS.flatMap(h => [h.x0, h.x1]))].sort((a, b) => a - b), Z = [...new Set(HALLS.flatMap(h => [h.z0, h.z1]))].sort((a, b) => a - b), inn = (i: number, j: number) => { if (i < 0 || j < 0 || i > X.length - 2 || j > Z.length - 2) return null; const x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2; return HALLS.find(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) ?? null; }, S: Side[] = [];
  const add = (s: Side) => { const p = S.find(q => q.nx === s.nx && q.nz === s.nz && q.hall === s.hall && (s.nx ? q.x0 === s.x0 && q.z1 === s.z0 : q.z0 === s.z0 && q.x1 === s.x0)); if (p) { p.x1 = s.x1; p.z1 = s.z1; } else S.push(s); };
  /* the mouth of a slope is where you come in */ const mouth = (h: Hall, ax: 0 | 1, at: number) => !!h.up && h.up.ax === ax && Math.abs(h.up.mouth - at) < 0.01;
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const h = inn(i, j); if (!h) continue; if (!inn(i - 1, j) && !mouth(h, 0, X[i])) add({ x0: X[i], x1: X[i], z0: Z[j], z1: Z[j + 1], nx: 1, nz: 0, hall: h }); if (!inn(i + 1, j) && !mouth(h, 0, X[i + 1])) add({ x0: X[i + 1], x1: X[i + 1], z0: Z[j], z1: Z[j + 1], nx: -1, nz: 0, hall: h }); if (!inn(i, j - 1) && !mouth(h, 1, Z[j])) add({ x0: X[i], x1: X[i + 1], z0: Z[j], z1: Z[j], nx: 0, nz: 1, hall: h }); if (!inn(i, j + 1) && !mouth(h, 1, Z[j + 1])) add({ x0: X[i], x1: X[i + 1], z0: Z[j + 1], z1: Z[j + 1], nx: 0, nz: -1, hall: h }); }
  return S;
})();
/** pillars in the big halls */
export const PILLARS: [number, number][] = HALLS.filter(h => h.name && h.x1 - h.x0 > 30).flatMap(h => { const o: [number, number][] = [], nx = Math.round((h.x1 - h.x0) / 9), nz = Math.round((h.z1 - h.z0) / 9); for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) { const x = h.x0 + (h.x1 - h.x0) * i / nx, z = h.z0 + (h.z1 - h.z0) * j / nz; if (HALLS.some(q => !q.name && x > q.x0 - 1.2 && x < q.x1 + 1.2 && z > q.z0 - 1.2 && z < q.z1 + 1.2) || /* nor at the foot of the stairs */ HALLS.some(q => q.stair && x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 12 && z < q.z1 + 12)) continue; o.push([x, z]); } return o; });
/** lamps under the roof, a dozen metres apart */
export const LAMPS: [number, number][] = (() => { const o: [number, number][] = [], put = (x: number, z: number) => { if (o.every(p => Math.hypot(p[0] - x, p[1] - z) > 6)) o.push([x, z]); }; for (const h of HALLS) { if (h.name) { for (let x = h.x0 + 5; x < h.x1 - 2; x += 9) for (let z = h.z0 + 4; z < h.z1 - 2; z += 9) put(x, z); continue; } const ax = h.x1 - h.x0 < h.z1 - h.z0, m = ax ? (h.x0 + h.x1) / 2 : (h.z0 + h.z1) / 2; let a = ax ? h.z0 : h.x0, b = ax ? h.z1 : h.x1; if (h.up) { const e = roofFrom(h); if (h.up.foot > h.up.mouth) a = e + 1.5; else b = e - 1.5; } for (let t = a + 5; t < b; t += 13) put(ax ? m : t, ax ? t : m); } return o; })();
export { HUMP, H, deck };
