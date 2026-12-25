// One place, dressed round one course: sky, sun, land, buildings, trees and people.
import * as THREE from 'three';
import type { Course } from '../sim/course';
import { Bag } from './bag';
import { dome, envOf, skyInfo } from './mat';
import { Crowd } from './pictures';
import { PLACES, type PlaceId } from './places';
import { drawTrack, sheet } from './track';
export interface Air { sky: string; /** colour and strength of the sun */ sun: [string, number]; /** override where the sun is: degrees right of the start, and height */ at?: [number, number]; amb: number; exposure: number; /** darken the picture of the sky */ dim?: number; fog: [string, number]; far: number }
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export class World {
  group = new THREE.Group(); bag: Bag; crowd = new Crowd(); env!: THREE.Texture; air!: Air; sunDir = new THREE.Vector3(); sky!: THREE.Mesh; rnd: () => number; moving: ((t: number, dt: number, s: number) => void)[] = []; lamps: THREE.Object3D[] = []; private t = 0; private bendMax: Float32Array; snow = false;
  constructor(public R: THREE.WebGLRenderer, public c: Course, public id: PlaceId, public fine: boolean) { this.bag = new Bag(c); this.group.add(this.bag.group); let n = 17 + Math.round(c.len * 13) + id.length * 101; this.rnd = () => ((n = (n * 48271) % 2147483647) / 2147483647); const N = Math.ceil(c.len / 5) + 1; this.bendMax = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 0; for (let q = -6; q <= 6; q++) { const k = c.bend(clamp((i + q) * 5, 0, c.len)); if (Math.abs(k) > Math.abs(m)) m = k; } this.bendMax[i] = m; } }
  static async load(R: THREE.WebGLRenderer, c: Course, id: PlaceId, fine = true) { const w = new World(R, c, id, fine), P = PLACES[id]; w.air = P.air; w.snow = !!P.snow; const [env, sky, info] = await Promise.all([envOf(R, P.air.sky), dome(P.air.sky), skyInfo()]); w.env = env; w.sky = sky; if (P.air.dim) ((sky.material as THREE.MeshBasicMaterial).color).setRGB(P.air.dim * 0.55, P.air.dim * 0.72, P.air.dim * 1.35); w.group.add(sky); const [az, el] = P.air.at ?? [info[P.air.sky].az, info[P.air.sky].elev], a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; w.sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); const S = await P.dress(w); drawTrack(w.bag, S); await w.bag.done(); return w; }
  R_(a: number, b: number) { return a + this.rnd() * (b - a); }
  /** on the inside of a bend there is less room: squeeze distances so the land does not fold over itself */
  out(s: number, d: number, side: number) { const k = this.bendMax[clamp(Math.round(s / 5), 0, this.bendMax.length - 1)]; if (k * side < 1 / 500) return d; const r = Math.max(6, 0.72 / Math.abs(k) - this.c.half); return r * (1 - Math.exp(-d / r)); }
  /** height of the edge of the course */
  edge(s: number, side: number) { return this.c.base(s) + this.c.cross(s, side * this.c.half); }
  private high: (s: number, d: number, side: number) => number = () => 0;
  /** where a thing d metres beyond the edge goes */
  spot(s: number, side: number, d: number, k = 1) { const q = this.out(s, d, side), w = this.c.world(s, side * (this.c.half + q)); return { s, x: w.x, z: w.z, y: this.edge(s, side) + this.high(s, d, side), k }; }
  /** land either side. f: height above the edge, d metres out */
  land(mat: THREE.Material | ((side: number) => THREE.Material), f: (s: number, d: number, side: number) => number, o: { cols?: number[]; step?: number; shade?: (s: number, d: number, side: number) => number; jag?: (s: number, d: number, side: number) => number; tint?: string } = {}) {
    this.high = f; const c = this.c, cols = o.cols ?? [0, 0.8, 2, 4, 7, 11, 16, 22, 30, 40, 52, 66, 84], step = o.step ?? 3; this.bag.y = (s, u) => (Math.abs(u) <= c.half ? c.y(s, u) : this.edge(s, Math.sign(u)) + f(s, Math.abs(u) - c.half, Math.sign(u)));
    for (const side of [-1, 1]) for (let a = -60; a < c.len + 110; a += 60) { const n = Math.round(60 / step), st = 60 / n; this.bag.add(typeof mat === 'function' ? mat(side) : mat, a + 1, sheet(n, cols.length - 1, (i, j) => { const s = a + i * st, d = cols[j], jg = o.jag && j > 1 ? o.jag(s, d, side) : 0, w = c.world(s + jg * 0.6, side * (c.half + this.out(s, d + jg, side))); return { x: w.x, y: this.edge(s, side) + (j ? f(s, d, side) : 0), z: w.z, u: d + side * 100, v: s, c: o.shade?.(s, d, side) ?? 1 }; }, side < 0, o.tint ? new THREE.Color(o.tint) : undefined)); }
  }
  /** put a scanned model d metres beyond the edge */
  put(name: string, s: number, side: number, d: number, o: Parameters<Bag['put']>[3] = {}) { const p = this.spot(s, side, d), t = this.c.head(s), k = o.k ?? 1, m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + (o.y ?? 0), p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt ?? 0, -t + (o.r ?? 0), 0, 'YXZ')), Array.isArray(k) ? new THREE.Vector3(...k) : new THREE.Vector3(k, k, k)); this.bag.drop(name, s, m, o.c); }
  /** put a shape made at the origin (x right, -z along the course) d metres beyond the edge */
  set(mat: THREE.Material, g: THREE.BufferGeometry, s: number, side: number, d: number, y = 0, r = 0) { const p = this.spot(s, side, d); g.rotateY(-this.c.head(s) + r); g.translate(p.x, p.y + y, p.z); this.bag.add(mat, s, g); }
  /** the same, for something standing on or over the course */
  over(mat: THREE.Material, g: THREE.BufferGeometry, s: number, u = 0, y = 0, r = 0) { const w = this.c.world(s, u); g.rotateY(-this.c.head(s) + r); g.translate(w.x, this.c.base(s) + this.c.cross(s, u) + y, w.z); this.bag.add(mat, s, g); }
  tick(dt: number, s: number, cam: THREE.Vector3) { this.t += dt; this.crowd.tick(dt); this.sky.position.copy(cam); this.sky.position.y -= 30; this.bag.see(s, this.air.far); for (const f of this.moving) f(this.t, dt, s); }
  dispose() { this.bag.dispose(); this.sky.geometry.dispose(); (this.sky.material as THREE.Material).dispose(); this.group.removeFromParent(); }
}
