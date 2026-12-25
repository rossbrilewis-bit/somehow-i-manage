import * as T from 'three'; import { MeshBVH } from 'three-mesh-bvh';
export interface Ladder { x: number; z: number; y0: number; y1: number; fx: number; fz: number }
export interface Hit { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; face: number }
const ray = new T.Ray(), box = new T.Box3(), seg = new T.Line3(), a1 = new T.Vector3(), a2 = new T.Vector3();
/** Static collision for one map. */
export class Phys {
  bvh: MeshBVH;
  constructor(col: Float32Array, public ladders: Ladder[], public bounds: number[], public kill = -1e9) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(col, 3)); this.bvh = new MeshBVH(g, { maxLeafSize: 6 } as any); }
  /** First surface along a unit direction, or null. */
  cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): Hit | null {
    ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); const h = this.bvh.raycastFirst(ray, T.DoubleSide, 0, max) as any; if (!h || h.distance > max) return null;
    const n = h.face.normal, s = n.x * dx + n.y * dy + n.z * dz > 0 ? -1 : 1; return { t: h.distance, x: h.point.x, y: h.point.y, z: h.point.z, nx: n.x * s, ny: n.y * s, nz: n.z * s, face: h.faceIndex };
  }
  /** Is the straight line between two points open? */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz); return d < .02 || !this.cast(ax, ay, az, dx / d, dy / d, dz / d, d - .01); }
  private leaf: { d: Int32Array; o: Float32Array; b: Uint8Array } | null = null;
  /** Foliage grid: x, z, then height. */
  leaves(f: ArrayBuffer | null) { this.leaf = f && f.byteLength > 28 ? { d: new Int32Array(f, 0, 3), o: new Float32Array(f, 12, 4), b: new Uint8Array(f, 28) } : null; }
  /** Metres of leaves along a line. */
  leafy(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const q = this.leaf; if (!q) return 0; const [nx, nz, ny] = q.d, [ox, oz, oy, c] = q.o, d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / .35); let k = 0; for (let i = 2; i < n; i++) { const t = i / n, x = Math.floor((ax + (bx - ax) * t - ox) / c), z = Math.floor((az + (bz - az) * t - oz) / c), y = Math.floor((ay + (by - ay) * t - oy) / c); if (x < 0 || z < 0 || y < 0 || x >= nx || z >= nz || y >= ny) continue; const j = x + nx * (z + nz * y); if (q.b[j >> 3] >> (j & 7) & 1) k++; } return k * d / n;
  }
  /** Open to the eye: no wall, and not much foliage. */
  view(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { return this.leafy(ax, ay, az, bx, by, bz) < .8 && this.clear(ax, ay, az, bx, by, bz); }
  /** Highest floor under a point, or -Infinity. */
  floor(x: number, y: number, z: number, max = 60) { const h = this.cast(x, y, z, 0, -1, 0, max); return h ? h.y : -Infinity; }
  sun(p: { x: number; y: number; z: number }, d: T.Vector3) { return this.cast(p.x, p.y, p.z, d.x, d.y, d.z, 160) ? 0 : 1; }
  /** Push an upright capsule out of the walls. Returns true if it touched anything. */
  push(p: T.Vector3, y0: number, y1: number, r: number, out: T.Vector3) {
    seg.start.set(p.x, p.y + y0 + r, p.z); seg.end.set(p.x, p.y + Math.max(y1 - r, y0 + r + .001), p.z); const sx = seg.start.x, sy = seg.start.y, sz = seg.start.z; let hit = false;
    box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.min.addScalar(-r); box.max.addScalar(r);
    this.bvh.shapecast({ intersectsBounds: (b: T.Box3) => b.intersectsBox(box), intersectsTriangle: (tri: any) => { const d = tri.closestPointToSegment(seg, a1, a2); if (d < r) { const dir = a2.sub(a1); if (d < 1e-6) return false; dir.normalize().multiplyScalar(r - d); seg.start.add(dir); seg.end.add(dir); box.min.add(dir); box.max.add(dir); hit = true; } return false; } } as any);
    out.set(seg.start.x - sx, seg.start.y - sy, seg.start.z - sz); return hit;
  }
  /** Can someone stand here? Returns the floor height or -Infinity. */
  stand(x: number, y: number, z: number, tol = .45) { const f = this.floor(x, y + tol + .1, z, tol * 2 + .2); if (f < -1e8 || this.cast(x, f + .1, z, 0, 1, 0, 1.6)) return -Infinity; for (let q = 0; q < 8; q++) { const t = q * Math.PI / 4; for (const e of [.55, 1.35]) if (this.cast(x, f + e, z, Math.cos(t), 0, Math.sin(t), .24)) return -Infinity; } return f; }
  private spots = new Map<Ladder, { top: number[] | null; foot: number[] | null }>();
  /** Where you step off a ladder at each end (over a parapet if there is one). */
  ends(l: Ladder) { let e = this.spots.get(l); if (!e) { const find = (y: number, s: number, a: number[]) => { for (const d of a) for (const w of [0, .25, -.25, .5, -.5]) { const x = l.x + l.fx * d * s - l.fz * w, z = l.z + l.fz * d * s + l.fx * w, f = this.stand(x, y, z); if (f > -1e8) return [x, f, z]; } return null; }; e = { top: find(l.y1, 1, [.55, .75, .95, 1.15, 1.35, 1.6]), foot: find(l.y0, -1, [.35, .5, .7, .9]) }; this.spots.set(l, e); } return e; }
  /** A ladder within reach, going up or down. */
  ladderAt(x: number, y: number, z: number, reach = .75): Ladder | null { let best: Ladder | null = null, bd = reach; for (const l of this.ladders) { if (y < l.y0 - .5 || y > l.y1 + .45) continue; const top = y > l.y1 - .3, px = top ? l.x + l.fx * .35 : l.x - l.fx * .2, pz = top ? l.z + l.fz * .35 : l.z - l.fz * .2, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = l; } } return best; }
}
