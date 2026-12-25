// Collects shapes by surface and by stretch of the course, so far-off stretches can be switched off, and joins each lot into one mesh.
import * as THREE from 'three';
import { ink } from './build';
import { model, type Mat } from './mat';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Course } from '../sim/course';
export const CH = 60;
interface Inst { m: THREE.Matrix4; c?: THREE.Color }
export class Bag {
  group = new THREE.Group(); private g = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; ch: number; shadow: boolean }>(); private insts = new Map<string, Inst[]>(); chunks: THREE.Group[] = []; private wants = new Set<string>(); private all = new Set<THREE.Material>(); private made: { dispose(): void }[] = [];
  constructor(public c: Course) {}
  chunkOf(s: number) { return Math.max(0, Math.min(Math.floor((s + 60) / CH), Math.floor((this.c.len + 170) / CH))); }
  /** a solid in world space that belongs to the stretch at s */
  add(mat: THREE.Material, s: number, ...geos: THREE.BufferGeometry[]) { const ch = this.chunkOf(s), k = mat.uuid + ch; let e = this.g.get(k); if (!e) this.g.set(k, (e = { mat, geos: [], ch, shadow: !mat.userData.flat })); for (const q of geos) e.geos.push(q.attributes.color ? q : ink(q)); }
  /** one more copy of a scanned model */
  put(name: string, s: number, u: number, o: { y?: number; r?: number; k?: number | [number, number, number]; tilt?: number; c?: string | THREE.Color; abs?: number } = {}) { const w = this.c.world(s, u), y = o.abs ?? this.y(s, u) + (o.y ?? 0), k = o.k ?? 1, m = new THREE.Matrix4().compose(new THREE.Vector3(w.x, y, w.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt ?? 0, -w.t + (o.r ?? 0), 0, 'YXZ')), Array.isArray(k) ? new THREE.Vector3(...k) : new THREE.Vector3(k, k, k)); this.drop(name, s, m, o.c); }
  drop(name: string, s: number, m: THREE.Matrix4, c?: string | THREE.Color) { this.wants.add(name); const k = name + '|' + this.chunkOf(s); let l = this.insts.get(k); if (!l) this.insts.set(k, (l = [])); l.push({ m, c: c ? new THREE.Color(c) : undefined }); }
  /** the ground beside the course; places set this */
  y: (s: number, u: number) => number = (s, u) => this.c.y(s, u);
  /** override: a shared surface for some models (rock tinted to match the place) */
  skin = new Map<string, THREE.Material>();
  /** a flat, camera-facing or fixed picture: added by places directly */
  extra(o: THREE.Object3D, s?: number) { (s === undefined ? this.group : this.chunk(this.chunkOf(s))).add(o); }
  chunk(i: number) { while (this.chunks.length <= i) { const g = new THREE.Group(); this.chunks.push(g); this.group.add(g); } return this.chunks[i]; }
  async done() {
    const M = new Map((await Promise.all([...this.wants].map(async n => [n, await model(n)] as const)))); for (const e of this.g.values()) { const geo = e.geos.length === 1 ? e.geos[0] : mergeGeometries(e.geos.map(ink1), false); const o = new THREE.Mesh(geo, e.mat); o.castShadow = e.shadow; o.receiveShadow = true; o.matrixAutoUpdate = false; this.chunk(e.ch).add(o); this.all.add(e.mat); this.made.push(geo); } this.g.clear();
    for (const [k, l] of this.insts) { const [n, ch] = k.split('|'), md = M.get(n)!; for (const p of md.parts) { const o = new THREE.InstancedMesh(p.geo, this.skin.get(n) ?? p.mat, l.length); o.name = n; l.forEach((q, i) => { o.setMatrixAt(i, q.m); if (q.c) o.setColorAt(i, q.c); }); if (this.skin.has(n) && !p.geo.attributes.color) ink(p.geo); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.computeBoundingSphere(); this.chunk(+ch).add(o); this.made.push(o); } } this.insts.clear();
  }
  /** only what is near enough to see */
  see(s: number, ahead: number, behind = 45) { const a = this.chunkOf(s - behind), b = this.chunkOf(s + ahead); this.chunks.forEach((g, i) => (g.visible = i >= a && i <= b)); }
  dispose() { for (const m of this.made) m.dispose(); for (const m of this.all) m.dispose(); this.group.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh && q.userData.own) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } }); }
}
const ink1 = (g: THREE.BufferGeometry) => { if (!g.index || !g.attributes.color || !g.attributes.uv) ink(g); return g; };
void (0 as unknown as Mat);
