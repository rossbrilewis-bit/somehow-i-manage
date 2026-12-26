// Shapes for buildings and stands, gathered by surface so a whole ballpark is a handful of drawings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { model } from './mat';
export type V = [number, number, number];
const col = new THREE.Color();
/** Quads and boxes with sizes in metres, so photographed surfaces keep their scale. */
export class Shape {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = [];
  /** corners anticlockwise seen from the front */
  quad(a: V, b: V, c: V, d: V, color = '#ffffff', k = 1, k2 = k, uv?: [number, number, number, number]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, w = Math.hypot(...e1), h = Math.hypot(...e2); col.set(color); const [u0, v0, u1, v1] = uv ?? [0, 0, w, h], U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], P = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.u.push(U[i][0], U[i][1]); const q = i < 2 ? k : k2; this.c.push(col.r * q, col.g * q, col.b * q); } return this;
  }
  /** a box standing on y, turned by r */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color = '#ffffff', r = 0, k = 1) {
    const c = Math.cos(r), s = Math.sin(r), P = (a: number, b: number, e: number): V => [x + (a * w * c) / 2 + (e * d * s) / 2, y + b * h, z - (a * w * s) / 2 + (e * d * c) / 2]; const f = (a: V, b: V, e: V, g: V, q = 1) => this.quad(a, b, e, g, color, k * q);
    f(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1)); f(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1)); f(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1)); f(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1)); f(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)); if (y > 0.3) f(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), 0.6); return this;
  }
  tube(a: V, b: V, r: number, color = '#ffffff', sides = 6, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), x = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), y = d.clone().cross(x), at = (o: THREE.Vector3, i: number, q: number): V => { const t = (i / sides) * Math.PI * 2, c = Math.cos(t) * q, s = Math.sin(t) * q; return [o.x + x.x * c + y.x * s, o.y + x.y * c + y.y * s, o.z + x.z * c + y.z * s]; }; for (let i = 0; i < sides; i++) this.quad(at(A, i, r), at(A, i + 1, r), at(B, i + 1, r2), at(B, i, r2), color); return this; }
  get geo() { const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); return g; }
}
export class Yard {
  group = new THREE.Group(); private by = new Map<THREE.Material, Shape>(); private jobs: Promise<unknown>[] = []; own: { dispose(): void }[] = [];
  on(m: THREE.Material) { let s = this.by.get(m); if (!s) this.by.set(m, (s = new Shape())); return s; }
  /** a scanned model standing here and there: x, z, turned by, height, size */
  put(name: string, spots: [number, number, number?, number?, number?][], tint?: string) { this.jobs.push(model(name).then(M => { for (const q of M.parts) { const m = new THREE.InstancedMesh(q.geo, tint ? Object.assign((q.mat as THREE.MeshStandardMaterial).clone(), { color: new THREE.Color(tint) }) : q.mat, spots.length), X = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0); spots.forEach((s, i) => { S.setScalar(s[4] ?? 1); X.compose(new THREE.Vector3(s[0], (s[3] ?? 0) - M.min.y * (s[4] ?? 1), s[1]), Q.setFromAxisAngle(U, s[2] ?? 0), S); m.setMatrixAt(i, X); }); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); } })); }
  add(o: THREE.Object3D) { this.group.add(o); return o; }
  shade = false; async done(shade = this.shade) { await Promise.all(this.jobs); for (const [m, s] of this.by) { if (!s.p.length) continue; const q = new THREE.Mesh(s.geo, m); q.receiveShadow = true; q.castShadow = shade && !m.transparent; q.matrixAutoUpdate = false; this.group.add(q); this.own.push(q.geometry); } this.by.clear(); }
}
export { mergeGeometries };
/** a picture drawn here */
export function pic(w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
