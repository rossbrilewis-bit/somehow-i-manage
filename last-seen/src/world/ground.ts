// The shape of the land and where the roads run. Everything else (pictures, driving, traffic, police, map) asks here.
// The city is laid out on a straight grid ("plan"), then bent gently by `bend`, so that roads curve.
export const LA = 232, LB = 262, AA = 17, AB = 15;
/** plan to world */
export const bend = (x: number, z: number): [number, number] => { const X = x + AA * Math.sin(z / LA); return [X, z + AB * Math.sin(X / LB)]; };
/** world to plan */
export const unbend = (X: number, Z: number): [number, number] => { const z = Z - AB * Math.sin(X / LB); return [X - AA * Math.sin(z / LA), z]; };
/** how far things that stand straight in the plan are turned in the world */
export const turn = (x: number, z: number): number => { const X = x + AA * Math.sin(z / LA); return (AA / LA * Math.cos(z / LA) - AB / LB * Math.cos(X / LB)) / 2; };

export type Kind = 'boulevard' | 'avenue' | 'street';
export interface Road { id: number; /** 0 runs along x, 1 along z */ ax: 0 | 1; at: number; a: number; b: number; lanes: 1 | 2; median: number; /** middle to kerb */ half: number; walk: number; name: string; kind: Kind; /** width of the parking strip */ park: number }
export const LANE = 3.5, KERB = 0.14, SEA = 0, RIVER: [number, number] = [-58, 8], EDGE = { x0: -722, x1: 624, z0: -624, z1: 634 }, SHORE = 700;
const mk = (id: number, ax: 0 | 1, at: number, a: number, b: number, kind: Kind, name: string, park = 2.3): Road => { const lanes = kind === 'street' ? 1 : 2, median = kind === 'boulevard' ? 5 : 0; return { id, ax, at, a, b, kind, name, lanes, median, park, walk: kind === 'street' ? 3 : 4, half: lanes * LANE + median / 2 + park + (kind === 'street' ? 0.3 : 0.5) }; };
const VX = [-700, -560, -410, -250, -104, 54, 190, 330, 460, 600], HZ = [-600, -460, -320, -190, -50, 90, 220, 360, 490, 610];
export const V: Road[] = ([['avenue', 'Harbour Way'], ['street', 'Tern St'], ['boulevard', 'Palmetto Blvd'], ['street', 'Cypress St'], ['avenue', 'West Bank'], ['avenue', 'East Bank'], ['avenue', 'Meridian Ave'], ['boulevard', 'Calder Ave'], ['street', 'Coral St'], ['avenue', 'Ocean Drive']] as [Kind, string][]).map(([k, n], i) => mk(i, 1, VX[i], HZ[0], HZ[9], k, n));
export const H: Road[] = ([['avenue', 'North Shore'], ['street', 'Heron St'], ['avenue', 'Mangrove Ave'], ['street', 'Sable St'], ['boulevard', 'Laguna Ln'], ['street', 'Pelican St'], ['avenue', 'Market St'], ['street', 'Anchor St'], ['avenue', 'Dockside Rd'], ['avenue', 'South Shore']] as [Kind, string][]).map(([k, n], i) => mk(10 + i, 0, HZ[i], VX[0], VX[9], k, n));
export const ROADS = [...V, ...H];
/** which pieces of a road are missing: [road, from crossing, to crossing] */
const GAPS: [number, number, number][] = [[11, 4, 5], [13, 4, 5], [15, 4, 5], [17, 4, 5], /* parks, yards and big plots */ [11, 7, 8], [13, 0, 1], [15, 6, 7], [17, 0, 1], [17, 8, 9], [1, 8, 9], [3, 1, 2], [8, 3, 4], [6, 7, 8], [15, 2, 3]];
const open = (r: Road, k: number) => !GAPS.some(g => g[0] === r.id && k >= g[1] && k < g[2]);
/** is there road here? `t` is the place along it */
export const runs = (r: Road, t: number) => { const L = r.ax ? HZ : VX; if (t < L[0] - r.half || t > L[9] + r.half) return false; let k = 0; while (k < 8 && t > L[k + 1]) k++; if (t < L[0] || t > L[9]) return true; if (open(r, k)) return true; const c = r.ax ? H : V; return (t < L[k] + c[k].half && k > 0 && open(r, k - 1)) || (t > L[k + 1] - c[k + 1].half && k < 8 && open(r, k + 1)); };

/** A crossing and the pieces of road between crossings. */
export interface Node { id: number; i: number; j: number; x: number; z: number; v: Road; h: Road; /** which ways lead out: east, south, west, north */ arms: [number, number, number, number]; lights: boolean }
export interface Edge { id: number; road: Road; a: number; b: number; len: number; bridge: boolean }
export const NODES: Node[] = [], EDGES: Edge[] = [];
for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) NODES.push({ id: j * 10 + i, i, j, x: VX[i], z: HZ[j], v: V[i], h: H[j], arms: [-1, -1, -1, -1], lights: false });
for (const r of ROADS) for (let k = 0; k < 9; k++) if (open(r, k)) { const [a, b] = r.ax ? [k * 10 + r.id, (k + 1) * 10 + r.id] : [(r.id - 10) * 10 + k, (r.id - 10) * 10 + k + 1], e = { id: EDGES.length, road: r, a, b, len: r.ax ? HZ[k + 1] - HZ[k] : VX[k + 1] - VX[k], bridge: !r.ax && k === 4 }; EDGES.push(e); NODES[a].arms[r.ax ? 1 : 0] = e.id; NODES[b].arms[r.ax ? 3 : 2] = e.id; }
for (const n of NODES) { const c = n.arms.filter(a => a >= 0).length, big = +(n.v.kind !== 'street') + +(n.h.kind !== 'street'); n.lights = c >= 3 && (big === 2 || n.v.kind === 'boulevard' || n.h.kind === 'boulevard' || (c === 4 && big === 1 && (n.i + n.j) % 2 === 0)); }

// ---- height
const rise = (x: number, z: number) => 3.1 + 1.5 * Math.sin(x / 171 + 0.6) * Math.cos(z / 207) + 0.7 * Math.sin((x + z) / 119);
const ss = (a: number, b: number, t: number) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
/** the bridge's rise over the river */
export const HUMP: [number, number] = [-90, 40];
const hump = (x: number) => (x <= HUMP[0] || x >= HUMP[1] ? 0 : 4.6 * Math.sin(Math.PI * (x - HUMP[0]) / (HUMP[1] - HUMP[0])) ** 2);
/** land without kerbs */
export const land = (x: number, z: number) => rise(x, z);
export const deck = (x: number, z: number) => rise(x, z) + hump(x);
export const ROAD = 0, WALK = 1, GRASS = 2, SAND = 3, WATER = 4, YARD = 5, MEDIAN = 6;
export interface Spot { y: number; on: number; /** road being driven on, if any */ road: Road | null }
const near = (L: number[], v: number) => { let b = 0; for (let i = 1; i < 10; i++) if (Math.abs(L[i] - v) < Math.abs(L[b] - v)) b = i; return b; };
const TURN = 34;
/** where the grass strip in the middle of a boulevard lies: it stops short of crossings and is narrow beside the turning lane */
export function median(r: Road, t: number): [number, number] | null {
  if (!r.median || !runs(r, t)) return null; const L = r.ax ? HZ : VX, C = r.ax ? H : V, k = near(L, t); let d = Math.abs(t - L[k]) - C[k].half; if (!crosses(r, k)) d = 99;
  if (d < 5) return null; const s = t < L[k] ? 1 : -1; /* the lane for turning left is cut out of the strip, on the side of the traffic that drives up to the crossing */ if (d > TURN + 14 || !crosses(r, k)) return [-r.median / 2, r.median / 2]; const cut = d < TURN ? 3.4 : 3.4 * (1 - ss(TURN, TURN + 14, d));
  return s * (r.ax ? -1 : 1) > 0 ? [-r.median / 2, r.median / 2 - cut] : [-r.median / 2 + cut, r.median / 2];
}
/** does another road really meet this one at crossing k? */
export const crosses = (r: Road, k: number) => { const n = r.ax ? NODES[k * 10 + r.id] : NODES[(r.id - 10) * 10 + k]; return r.ax ? n.arms[0] >= 0 || n.arms[2] >= 0 : n.arms[1] >= 0 || n.arms[3] >= 0; };
/** What is at this place in the plan? */
export function spot(x: number, z: number, out: Spot): Spot {
  const i = near(VX, x), j = near(HZ, z), v = V[i], h = H[j]; let dv = runs(v, z) ? Math.abs(x - v.at) - v.half : 1e3, dh = runs(h, x) ? Math.abs(z - h.at) - h.half : 1e3; const base = rise(x, z); out.road = null;
  const r = 5; if (dv > 0 && dh > 0 && dv < r && dh < r && Math.hypot(r - dv, r - dh) > r) { out.y = base; out.on = ROAD; out.road = dv < dh ? v : h; return out; }
  if (dh < 1e3 && x > HUMP[0] && x < HUMP[1] && dh < h.walk && dv > 0) { out.y = base + hump(x) + (dh < 0 ? 0 : KERB); out.on = dh < 0 ? ROAD : WALK; out.road = h; if (dh < 0) { const m = median(h, x); if (m && z - h.at > m[0] && z - h.at < m[1]) { out.y += KERB; out.on = MEDIAN; } } return out; }
  if (dv < 0 || dh < 0) { const R = dv < 0 && (dh >= 0 || dv < dh) ? v : h, inside = dv < 0 && dh < 0, t = R.ax ? z : x, o = R.ax ? x - R.at : z - R.at, m = inside ? null : median(R, t); out.road = R; if (m && o > m[0] && o < m[1]) { out.y = base + KERB; out.on = MEDIAN; return out; } out.y = base; out.on = ROAD; return out; }
  if (x > RIVER[0] - 1 && x < RIVER[1] + 1 && dh > h.walk) { const e = Math.min(x - RIVER[0], RIVER[1] - x); if (e > 0) { out.y = -3.2; out.on = WATER; return out; } }
  if (x > 614) { const t = x - 614; if (t > 6) { out.y = base + (-3.5 - base) * ss(8, 150, t); out.on = out.y < -0.25 ? WATER : SAND; return out; } }
  else if (x < EDGE.x0 || z < EDGE.z0 || z > EDGE.z1) { out.y = -3.5; out.on = WATER; return out; }
  if (dv < v.walk || dh < h.walk) { out.y = base + KERB; out.on = WALK; return out; }
  out.y = base + KERB; out.on = YARD; return out;
}
const S: Spot = { y: 0, on: 0, road: null };
/** height of the ground at a place in the world */
export const heightAt = (X: number, Z: number) => { const [x, z] = unbend(X, Z); return spot(x, z, S).y; };
export { VX, HZ };
