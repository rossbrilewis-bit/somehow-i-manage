import * as THREE from 'three';
import { Geo } from './geo';
import type { CarModel, Livery } from '../sim/car';

export interface WheelSpec { x: number; z: number; r: number; w: number; front: boolean }
const W = (fx: number, fz: number, fr: number, fw: number, rx = fx, rz = -fz, rr = fr, rw = fw): WheelSpec[] => [{ x: -fx, z: fz, r: fr, w: fw, front: true }, { x: fx, z: fz, r: fr, w: fw, front: true }, { x: -rx, z: rz, r: rr, w: rw, front: false }, { x: rx, z: rz, r: rr, w: rw, front: false }];
export const WHEELS: Record<CarModel, WheelSpec[]> = {
  formula: W(0.88, 1.55, 0.37, 0.36, 0.9, -1.55, 0.42, 0.5), kart: W(0.6, 0.62, 0.17, 0.17, 0.62, -0.6, 0.19, 0.24), ekart: W(0.6, 0.62, 0.17, 0.17, 0.62, -0.6, 0.19, 0.24),
  coupe: W(0.84, 1.3, 0.34, 0.24, 0.86, -1.25, 0.35, 0.28), banger: W(0.86, 1.4, 0.36, 0.22, 0.86, -1.4, 0.36, 0.22), muscle: W(0.88, 1.38, 0.36, 0.26, 0.9, -1.35, 0.42, 0.36), monster: W(1.2, 1.45, 0.86, 0.66, 1.2, -1.45, 0.86, 0.66),
};
const DK = '#17171c', GL = '#1d3550', MET = '#6d6f78', SK = '#e9b48c';

const helmet = (g: Geo, x: number, y: number, z: number, col: string) => { g.loft([[z - 0.15, 0.09, y, 0.07, y + 0.22], [z - 0.04, 0.15, y - 0.02, 0.11, y + 0.29], [z + 0.09, 0.14, y - 0.02, 0.1, y + 0.27], [z + 0.17, 0.09, y, 0.07, y + 0.17]], [col, col, DK], col, x); };
/** Race number as tiny blocks on a flat panel (3x5 pixel digits). */
const DIG = ['757', '262', '717', '717', '571', '747', '757', '711', '757', '757'].map((_, i) => [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 1, 1], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]][i]);
function number(g: Geo, n: number, cx: number, cy: number, cz: number, px: number, col: string, plane: 'top' | 'left' | 'right') {
  const s = String(n % 100), w = s.length * 4 - 1;
  [...s].forEach((ch, di) => DIG[+ch].forEach((row, ry) => { for (let b = 0; b < 3; b++) if (row & (4 >> b)) { const u = (di * 4 + b - w / 2) * px, v = (2.5 - ry) * px;
    if (plane === 'top') g.quad([cx - u - px, cy, cz + v - px], [cx - u - px, cy, cz + v], [cx - u, cy, cz + v], [cx - u, cy, cz + v - px], col);
    else { const k = plane === 'left' ? 1 : -1; const a: [number, number, number] = [cx, cy + v - px, cz - k * u], b2: [number, number, number] = [cx, cy + v - px, cz - k * (u + px)], c: [number, number, number] = [cx, cy + v, cz - k * (u + px)], d: [number, number, number] = [cx, cy + v, cz - k * u]; g.quad(a, b2, c, d, col); } } }));
}

export function carGeo(model: CarModel, L: Livery, light: { on?: boolean } = {}) {
  const g = new Geo(null), { a, b, c } = L; void light;
  if (model === 'formula') {
    g.box(0, 0.09, -0.15, 1.5, 0.05, 3, '#24242a');                                                             // floor
    g.loft([[-1.95, 0.2, 0.18, 0.12, 0.5], [-1.2, 0.34, 0.14, 0.2, 0.72], [-0.35, 0.42, 0.12, 0.24, 0.78], [0.35, 0.38, 0.12, 0.28, 0.62], [1.2, 0.27, 0.14, 0.2, 0.52], [2.1, 0.15, 0.17, 0.1, 0.36], [2.45, 0.08, 0.18, 0.05, 0.27]], [a, a, a, a, b, a], [a, a, a, b, b, a]);
    for (const s of [-1, 1]) { g.loft([[-1.35, 0.13, 0.13, 0.08, 0.34], [-0.5, 0.29, 0.12, 0.24, 0.55], [0.42, 0.31, 0.13, 0.27, 0.56], [0.55, 0.27, 0.16, 0.24, 0.5]], [a, b, a], [b, a, a], s * 0.5); g.box(s * 0.5, 0.2, 0.56, 0.42, 0.28, 0.03, DK); }
    g.loft([[-1.6, 0.03, 0.55, 0.02, 0.62], [-0.9, 0.09, 0.62, 0.05, 0.9], [-0.42, 0.13, 0.66, 0.1, 1.06], [-0.28, 0.12, 0.72, 0.1, 1.04]], [a, b, b], [a, c, b]);
    g.box(0, 0.8, -0.27, 0.16, 0.18, 0.03, DK);                                                                   // airbox
    g.box(0, 0.6, 0.12, 0.44, 0.06, 0.62, DK); helmet(g, 0, 0.66, 0.0, c);
    for (const s of [-1, 1]) g.loft([[-0.28, 0.03, 0.72, 0.03, 0.9], [0.3, 0.03, 0.72, 0.03, 0.8]], DK, DK, s * 0.27);
    g.box(0, 0.76, 0.5, 0.06, 0.04, 0.45, DK);
    g.box(0, 0.13, 2.38, 1.86, 0.05, 0.42, b); g.box(0, 0.22, 2.24, 1.7, 0.04, 0.22, a);                             // front wing
    for (const s of [-1, 1]) { g.box(s * 0.92, 0.1, 2.34, 0.04, 0.26, 0.56, a); g.box(s * 0.16, 0.17, 2.3, 0.04, 0.14, 0.2, DK); }
    g.box(0, 0.98, -2.12, 1.52, 0.05, 0.42, b); g.box(0, 0.76, -2.06, 1.46, 0.04, 0.3, b);                          // rear wing
    for (const s of [-1, 1]) { g.loft([[-2.36, 0.025, 0.28, 0.025, 1.1], [-1.82, 0.025, 0.42, 0.025, 1.1]], [a], [a], s * 0.78); g.box(s * 0.16, 0.34, -2.0, 0.05, 0.62, 0.12, DK); }
    g.box(0, 0.16, -2.0, 0.9, 0.22, 0.3, DK); g.box(0, 0.4, -2.17, 0.12, 0.1, 0.03, '#ff2a1a', '#ff2a1a');
    for (const s of [-1, 1]) { g.box(s * 0.2, 0.26, -2.16, 0.12, 0.1, 0.1, '#c9a86a'); for (const z of [1.55, -1.5]) { g.box(s * 0.52, 0.42, z + 0.1, 0.62, 0.035, 0.07, MET); g.box(s * 0.52, 0.24, z - 0.12, 0.62, 0.035, 0.07, MET); } g.box(s * 0.5, 0.68, 0.42, 0.18, 0.1, 0.05, a); }
    number(g, L.num, 0, 0.475, 1.55, 0.05, '#ffffff', 'top');
  } else if (model === 'kart' || model === 'ekart') {
    g.box(0, 0.1, 0, 0.7, 0.05, 1.5, MET); g.box(0, 0.09, 0.02, 0.6, 0.07, 1.1, '#2b2b31');
    g.loft([[0.45, 0.24, 0.16, 0.16, 0.42], [0.72, 0.4, 0.13, 0.26, 0.38], [0.98, 0.42, 0.12, 0.34, 0.24]], a, [b, a]);
    for (const s of [-1, 1]) g.loft([[-0.4, 0.1, 0.12, 0.07, 0.3], [0.36, 0.12, 0.12, 0.08, 0.32]], a, b, s * 0.52);
    g.loft([[-0.95, 0.5, 0.13, 0.42, 0.28], [-0.82, 0.52, 0.13, 0.46, 0.3]], a);
    g.loft([[-0.42, 0.2, 0.18, 0.2, 0.68], [-0.32, 0.22, 0.16, 0.2, 0.66]], DK); g.box(0, 0.16, -0.15, 0.42, 0.06, 0.4, DK);
    if (model === 'ekart') { g.box(-0.42, 0.16, -0.28, 0.26, 0.24, 0.46, '#1b1f2a', c); g.box(0.42, 0.16, -0.28, 0.26, 0.24, 0.46, '#1b1f2a', c); g.box(0, 0.3, -0.62, 0.5, 0.05, 0.1, '#36f3ff', '#36f3ff'); }
    else { g.box(0.36, 0.16, -0.36, 0.28, 0.26, 0.34, MET, '#3b3b42'); g.box(0.36, 0.42, -0.36, 0.14, 0.1, 0.14, '#c33'); }
    g.loft([[-0.32, 0.17, 0.24, 0.2, 0.7], [-0.08, 0.17, 0.24, 0.16, 0.64]], b, c);                                     // driver
    for (const s of [-1, 1]) { g.loft([[-0.12, 0.05, 0.52, 0.05, 0.63], [0.26, 0.04, 0.45, 0.04, 0.53]], b, b, s * 0.17); g.loft([[-0.12, 0.08, 0.2, 0.08, 0.36], [0.42, 0.06, 0.16, 0.05, 0.28]], '#26262d', '#26262d', s * 0.13); }
    g.box(0, 0.44, 0.28, 0.32, 0.04, 0.05, DK); helmet(g, 0, 0.72, -0.16, a); g.box(0, 0.62, -0.18, 0.14, 0.12, 0.14, SK);
    number(g, L.num, 0, 0.43, 0.6, 0.045, '#fff', 'top');
  } else if (model === 'coupe' || model === 'muscle' || model === 'banger') {
    const lo = model === 'coupe', ban = model === 'banger', roof = ban ? 1.42 : lo ? 1.22 : 1.26, bh = ban ? 0.9 : lo ? 0.74 : 0.82, y0 = lo ? 0.16 : 0.26, w = lo ? 0.88 : 0.95;
    g.loft([[-2.15, w * 0.92, y0 + 0.12, w * 0.86, bh - 0.02], [-1.7, w, y0, w * 0.95, bh + 0.02], [-0.8, w, y0, w * 0.95, bh], [0.7, w, y0, w * 0.94, bh - 0.02], [1.7, w, y0, w * 0.9, bh - 0.1], [2.15, w * 0.9, y0 + 0.08, w * 0.78, bh - 0.2]], [a, a, b, a, a], [a, a, a, b, b]);
    g.loft([[-1.35, w * 0.86, bh - 0.02, w * 0.72, bh + 0.02], [-0.85, w * 0.86, bh - 0.02, w * 0.68, roof], [0.2, w * 0.88, bh - 0.02, w * 0.68, roof], [0.95, w * 0.88, bh - 0.05, w * 0.72, bh - 0.02]], ban ? '#0f1013' : GL, [ban ? '#0f1013' : GL, a, ban ? '#0f1013' : GL]);
    for (const s of [-1, 1]) { g.loft([[-0.42, 0.015, bh - 0.02, 0.015, roof - 0.02], [-0.3, 0.015, bh - 0.02, 0.015, roof - 0.02]], a, a, s * w * 0.79); g.box(s * w * 0.62, bh - 0.32, 2.13, 0.32, 0.14, 0.05, '#fff6cf', '#fff6cf'); g.box(s * w * 0.62, bh - 0.26, -2.16, 0.36, 0.13, 0.04, '#ff2a1a', '#ff2a1a'); }
    g.box(0, y0 + 0.02, 2.14, w * 1.5, 0.16, 0.1, ban ? MET : DK); g.box(0, y0 + 0.06, -2.17, w * 1.5, 0.16, 0.08, ban ? MET : DK);
    if (lo) { g.box(0, bh + 0.34, -2.0, 1.66, 0.04, 0.34, c); for (const s of [-1, 1]) { g.box(s * 0.55, bh, -1.96, 0.05, 0.36, 0.16, DK); g.box(s * 0.82, bh + 0.26, -2.0, 0.03, 0.2, 0.4, c); g.box(s * (w + 0.02), y0 - 0.02, 0, 0.06, 0.1, 2.0, c); } g.box(0, y0 - 0.05, 2.12, 1.7, 0.05, 0.3, c); }
    if (model === 'muscle') { g.loft([[0.95, 0.24, bh - 0.05, 0.18, bh + 0.12], [1.55, 0.26, bh - 0.1, 0.2, bh + 0.08]], DK, c); g.box(0, bh, -2.0, 1.7, 0.18, 0.12, a, b); for (const s of [-1, 1]) { g.box(s * 0.3, bh + 0.001, -1.7, 0.18, 0.03, 0.7, c); g.box(s * 0.3, roof, -0.33, 0.18, 0.012, 1.0, c); for (let i = 0; i < 3; i++) g.box(s * (w + 0.03), 0.3, 0.95 - i * 0.22, 0.08, 0.1, 0.1, MET); } }
    if (ban) { for (const s of [-1, 1]) { g.box(s * 0.58, bh, 0.62, 0.05, roof - bh + 0.04, 0.05, MET); g.box(s * (w + 0.01), 0.45, -0.1, 0.05, 0.12, 2.4, MET); } g.box(0, bh - 0.02, 1.35, 0.5, 0.2, 0.5, MET, DK); for (let i = 0; i < 2; i++) g.box(-0.13 + i * 0.26, bh + 0.15, 1.35, 0.1, 0.34, 0.1, '#8c5a32'); g.box(0, roof, -0.32, 0.9, 0.34, 0.05, c); }
    number(g, L.num, w * 0.99, bh - 0.22, -0.02, 0.085, '#fff', 'right'); number(g, L.num, -w * 0.99, bh - 0.22, -0.02, 0.085, '#fff', 'left'); number(g, L.num, 0, roof + 0.012, -0.33, 0.1, ban ? '#fff' : c, 'top');
  } else {
    g.box(0, 1.0, 0, 1.2, 0.16, 3.6, DK); for (const s of [-1, 1]) for (const z of [1.45, -1.45]) { g.box(s * 0.62, 0.8, z, 1.0, 0.12, 0.14, MET); g.box(s * 0.5, 0.9, z, 0.1, 0.6, 0.1, c); }
    g.loft([[-2.3, 0.95, 1.3, 0.95, 1.9], [-0.6, 1.0, 1.25, 0.98, 1.95], [0.9, 1.0, 1.25, 0.95, 1.92], [2.3, 0.95, 1.32, 0.85, 1.72]], [a, b, a], [DK, a, b]);
    g.loft([[-0.75, 0.92, 1.92, 0.78, 2.6], [0.25, 0.94, 1.92, 0.76, 2.6], [0.95, 0.94, 1.9, 0.8, 1.94]], GL, [a, GL]);
    for (const s of [-1, 1]) { g.box(s * 0.7, 1.45, 2.3, 0.34, 0.2, 0.05, '#fff6cf', '#fff6cf'); g.box(s * 0.7, 1.6, -2.32, 0.34, 0.18, 0.04, '#ff2a1a', '#ff2a1a'); g.box(s * 0.35, 2.6, -0.45, 0.2, 0.14, 0.1, '#fff6cf'); }
    number(g, L.num, 1.0, 1.75, 0.1, 0.1, '#fff', 'right'); number(g, L.num, -1.0, 1.75, 0.1, 0.1, '#fff', 'left');
  }
  return g.build(true);
}
export const wheelGeo = () => { const g = new Geo(null); g.wheel(0, 0, 0, 1, 1, 12, '#1a1a1e', '#26262c', '#c8c8d2'); return g.build(true); };

/** Flat silhouette for the ground shadow: convex hull of the car seen from above. */
export function shadowGeo(geo: THREE.BufferGeometry, wheels: WheelSpec[]) {
  const p = geo.getAttribute('position'), pts: [number, number][] = []; for (let i = 0; i < p.count; i += 1) pts.push([p.getX(i), p.getZ(i)]);
  for (const w of wheels) for (const a of [-1, 1]) for (const b of [-1, 1]) pts.push([w.x + a * w.w * 0.5, w.z + b * w.r]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l: [number, number][]) => { const h: [number, number][] = []; for (const q of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const H = [...half(pts), ...half(pts.reverse())], v: number[] = []; for (let i = 1; i < H.length - 1; i++) for (const q of [H[0], H[i + 1], H[i]]) v.push(q[0], 0, q[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeBoundingSphere(); return g;
}
