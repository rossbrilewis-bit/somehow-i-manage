import * as THREE from 'three';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s0: number; s1: number; g: number; floor: number; rot: number }
/** Fixed pool of low-poly puffs and shards drawn with a single instanced call. */
class Pool {
  mesh: THREE.InstancedMesh; p: P[]; private i = 0; private o = new THREE.Object3D(); private c = new THREE.Color();
  constructor(scene: THREE.Scene, public n: number, mat: THREE.Material, geo: THREE.BufferGeometry) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 1, life: 0, s0: 0, s1: 0, g: 0, floor: -1e9, rot: 0 })); for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, this.c.set('#fff')); this.o.scale.setScalar(0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); } this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, g: number, col: string, floor = -1e9) { const q = this.p[this.i]; Object.assign(q, { x, y, z, vx, vy, vz, t: 0, life, s0, s1, g, floor, rot: Math.random() * 6 }); this.mesh.setColorAt(this.i, this.c.set(col)); this.mesh.instanceColor!.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  step(dt: number, cam?: THREE.Vector3) {
    let live = 0;
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.t >= q.life) { if (q.s1 !== -1) { this.o.scale.setScalar(0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); q.s1 = -1; live++; } continue; } live++;
      q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.floor) { q.y = q.floor; q.vy *= -0.4; q.vx *= 0.7; q.vz *= 0.7; }
      const f = Math.min(1, q.t / q.life), s = (q.s0 + (q.s1 - q.s0) * Math.sqrt(f)) * (f > 0.6 ? (1 - f) / 0.4 : 1) * (cam ? Math.min(1, Math.max(0, (Math.hypot(q.x - cam.x, q.y - cam.y, q.z - cam.z) - 2.5) / 8)) : 1); this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.rot, q.rot * 2 + q.t * 2, 0); this.o.scale.setScalar(Math.max(0, s)); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); if (q.t >= q.life) q.s1 = 0; }
    this.mesh.visible = live > 0; if (live) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const MAXSKID = 900;
export class Fx {
  smoke: Pool; hard: Pool; private pos: Float32Array; private attr: THREE.BufferAttribute; private si = 0; skids: THREE.Mesh; private lastS = new Map<string, [number, number, number, number, number, number]>();
  constructor(scene: THREE.Scene) {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    this.smoke = new Pool(scene, 170, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), ico); this.smoke.mesh.renderOrder = 5;
    this.hard = new Pool(scene, 190, new THREE.MeshBasicMaterial({}), new THREE.OctahedronGeometry(1, 0));
    this.pos = new Float32Array(MAXSKID * 18); const g = new THREE.BufferGeometry(); this.attr = new THREE.BufferAttribute(this.pos, 3); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.attr);
    this.skids = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#141214', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.skids.frustumCulled = false; this.skids.renderOrder = 1; scene.add(this.skids);
  }
  skid(key: string, x: number, y: number, z: number, nx: number, nz: number, w: number) {
    const l = this.lastS.get(key), a = x - nx * w, b = z - nz * w, c = x + nx * w, d = z + nz * w; y += 0.035;
    if (l && Math.hypot(l[0] - a, l[2] - b) < 0.9) return; if (l && Math.hypot(l[0] - a, l[2] - b) < 5) { this.pos.set([l[0], l[1], l[2], a, y, b, c, y, d, l[0], l[1], l[2], c, y, d, l[3], l[4], l[5]], this.si * 18); this.attr.addUpdateRange(this.si * 18, 18); this.attr.needsUpdate = true; this.si = (this.si + 1) % MAXSKID; }
    this.lastS.set(key, [a, y, b, c, y, d]);
  }
  lift(key: string) { this.lastS.delete(key); }
  sparks(x: number, y: number, z: number, n: number, vx = 0, vz = 0) { for (let i = 0; i < n; i++) this.hard.add(x, y, z, vx * 0.5 + (Math.random() - 0.5) * 12, 2 + Math.random() * 6, vz * 0.5 + (Math.random() - 0.5) * 12, 0.3 + Math.random() * 0.4, 0.09, 0.03, 18, ['#ffd84a', '#fff3b0', '#ff9a2a'][i % 3], y - 0.6); }
  debris(x: number, y: number, z: number, n: number, col: string, vx = 0, vz = 0) { for (let i = 0; i < n; i++) this.hard.add(x, y, z, vx * 0.6 + (Math.random() - 0.5) * 10, 3 + Math.random() * 7, vz * 0.6 + (Math.random() - 0.5) * 10, 0.9 + Math.random() * 0.8, 0.16 + Math.random() * 0.16, 0.1, 20, i % 3 ? col : '#33343c', y - 0.6); }
  puff(x: number, y: number, z: number, col: string, s = 1, vx = 0, vz = 0) { this.smoke.add(x, y, z, vx * 0.25 + (Math.random() - 0.5) * 2, 0.8 + Math.random() * 1.4, vz * 0.25 + (Math.random() - 0.5) * 2, 0.7 + Math.random() * 0.5, 0.35 * s, 1.7 * s, 0, col); }
  boom(x: number, y: number, z: number, r: number) {
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, u = Math.random(), s = r * (0.7 + Math.random() * 0.8); this.hard.add(x, y + 0.6, z, Math.cos(a) * s * u, 2 + Math.random() * s, Math.sin(a) * s * u, 0.35 + Math.random() * 0.35, r * 0.1, r * 0.27, -4, ['#fff3b0', '#ffc02a', '#ff7a1a', '#e8330f'][i % 4]); }
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28; this.smoke.add(x + Math.cos(a) * r * 0.3, y + 1, z + Math.sin(a) * r * 0.3, Math.cos(a) * r * 0.4, 3 + Math.random() * 4, Math.sin(a) * r * 0.4, 1.1 + Math.random() * 0.6, r * 0.16, r * 0.42, -1, ['#3a3438', '#5a5054', '#2a2428'][i % 3]); }
  }
  step(dt: number, cam: THREE.Vector3) { this.smoke.step(dt, cam); this.hard.step(dt); }
}
