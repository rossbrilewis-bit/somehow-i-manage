import * as THREE from 'three';

const cache = new Map<string, THREE.Color>();
export const C = (hex: string) => { let c = cache.get(hex); if (!c) cache.set(hex, (c = new THREE.Color(hex))); return c; };
export interface Light { dir: THREE.Vector3; sun: THREE.Color; amb: THREE.Color }
type V = [number, number, number];

/** Collects flat-shaded, vertex-coloured triangles. World geometry bakes its lighting in, so the GPU has almost nothing to do. */
export class Geo {
  pos: number[] = []; col: number[] = []; uv: number[] = [];
  private m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private t = new THREE.Vector3();
  constructor(public light: Light | null = null) {}
  push(x = 0, y = 0, z = 0, yaw = 0, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s))); return this; }
  mul(m: THREE.Matrix4) { this.stack.push(this.m.clone()); this.m.multiply(m); return this; }
  pop() { this.m = this.stack.pop()!; return this; }
  tri(a: V, b: V, c: V, hex: string | THREE.Color, k = 1, glow = false) {
    const P = [a, b, c].map(v => { this.t.set(v[0], v[1], v[2]).applyMatrix4(this.m); return [this.t.x, this.t.y, this.t.z] as V; });
    const col = typeof hex === 'string' ? C(hex) : hex; let r = col.r * k, g = col.g * k, bl = col.b * k;
    if (this.light && !glow) {
      const [p, q, s] = P, ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const L = this.light, d = Math.max(0, nx * L.dir.x + ny * L.dir.y + nz * L.dir.z), up = 0.72 + 0.28 * ny;
      r *= L.amb.r * up + L.sun.r * d; g *= L.amb.g * up + L.sun.g * d; bl *= L.amb.b * up + L.sun.b * d;
    }
    for (const p of P) { this.pos.push(p[0], p[1], p[2]); this.col.push(r, g, bl); }
  }
  quad(a: V, b: V, c: V, d: V, hex: string | THREE.Color, k = 1, glow = false) { this.tri(a, b, c, hex, k, glow); this.tri(a, c, d, hex, k, glow); }
  /** Box centred on x/z, sitting on y. Per-face colours: top, sides. */
  box(x: number, y: number, z: number, w: number, h: number, l: number, side: string, top = side, glow = false) {
    const a = x - w / 2, b = x + w / 2, c = z - l / 2, d = z + l / 2, e = y + h;
    this.quad([a, e, d], [b, e, d], [b, e, c], [a, e, c], top, 1, glow);
    this.quad([a, y, d], [b, y, d], [b, e, d], [a, e, d], side, 1, glow); this.quad([b, y, c], [a, y, c], [a, e, c], [b, e, c], side, 1, glow);
    this.quad([b, y, d], [b, y, c], [b, e, c], [b, e, d], side, 1, glow); this.quad([a, y, c], [a, y, d], [a, e, d], [a, e, c], side, 1, glow);
    this.quad([a, y, c], [b, y, c], [b, y, d], [a, y, d], side, 0.7, glow);
  }
  /** Loft through cross-sections [z, half width bottom, y bottom, half width top, y top]. Colours may vary per segment. */
  loft(s: [number, number, number, number, number][], side: string | string[], top: string | string[] = side, x = 0) {
    const pick = (c: string | string[], i: number) => (Array.isArray(c) ? c[Math.min(i, c.length - 1)] : c);
    const R = (q: typeof s[0]): V[] => [[x - q[1], q[2], q[0]], [x + q[1], q[2], q[0]], [x + q[3], q[4], q[0]], [x - q[3], q[4], q[0]]];
    for (let i = 0; i < s.length - 1; i++) { const A = R(s[i]), B = R(s[i + 1]), sc = pick(side, i), tc = pick(top, i); // z increases
      this.quad(A[3], B[3], B[2], A[2], tc); this.quad(A[1], A[2], B[2], B[1], sc); this.quad(A[0], B[0], B[3], A[3], sc); this.quad(A[0], A[1], B[1], B[0], sc, 0.6); }
    const F = R(s[s.length - 1]), K = R(s[0]); this.quad(F[0], F[1], F[2], F[3], pick(side, s.length)); this.quad(K[1], K[0], K[3], K[2], pick(side, 0));
  }
  cone(x: number, y: number, z: number, r: number, h: number, n: number, hex: string, r1 = 0, twist = 0) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + twist, b = ((i + 1) / n) * 6.2832 + twist; const p: V = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], q: V = [x + Math.cos(b) * r, y, z + Math.sin(b) * r];
      if (r1 <= 0) this.tri(p, [x, y + h, z], q, hex); else { const u: V = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1], v: V = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1]; this.quad(p, u, v, q, hex); this.tri(u, [x, y + h, z], v, hex); } }
  }
  /** Cylinder lying along x. */
  wheel(x: number, y: number, z: number, r: number, w: number, n: number, tread: string, side: string, rim: string) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, y0 = y + Math.sin(a) * r, z0 = z + Math.cos(a) * r, y1 = y + Math.sin(b) * r, z1 = z + Math.cos(b) * r;
      this.quad([x - w / 2, y0, z0], [x + w / 2, y0, z0], [x + w / 2, y1, z1], [x - w / 2, y1, z1], tread);
      for (const s of [-1, 1]) { const X = x + s * w / 2, k = 0.55, m: V = [X, y + Math.sin(a) * r * k, z + Math.cos(a) * r * k], q: V = [X, y + Math.sin(b) * r * k, z + Math.cos(b) * r * k], o: V = [X, y0, z0], p: V = [X, y1, z1], c: V = [X - s * 0.03, y, z], rc = i % 3 === 0 ? rim : '#23232a';
        if (s > 0) { this.quad(m, q, p, o, side); this.tri(c, q, m, rc); } else { this.quad(m, o, p, q, side); this.tri(c, m, q, rc); } } }
  }
  build(normals = !this.light) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    if (normals) g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
