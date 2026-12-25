// The camera, the sun and the renderer, and where the bike or board sits in the world.
import * as THREE from 'three';
import { G, type Sport } from '../sim/course';
import type { Ride } from '../sim/ride';
import type { Gear } from './gear';
import type { Stage } from './garage';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2)), PI = Math.PI;
const F = new THREE.Vector3(), Rt = new THREE.Vector3(), U = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), T = new THREE.Vector3();
const LAST = new WeakMap<Gear, { q: THREE.Quaternion; off: THREE.Quaternion; how: string; s: number; k: number }>();
/** everything needed to draw one rider's machine at one moment; also what a ghost is made of */
export function seat(g: Gear, r: Ride, dt = 0) {
  const c = r.c, w = c.world(r.s, r.u), h = w.t + r.psi, up = g.root;
  if (r.inPipe && r.mode === 'air') { /* off a half-pipe wall: up nose first, half a turn along the way, and down nose first */ const sd = Math.sign(r.u) || 1, v0 = Math.sqrt(Math.max(0.01, r.vy * r.vy + 2 * G * Math.max(0, r.y - r.y0))), k = clamp(0.5 - (0.5 * r.vy) / v0, 0, 1), a = lerp(0.2, PI - 0.2, k * k * (3 - 2 * k)), ct = Math.cos(w.t), st = Math.sin(w.t); F.set(st * Math.sin(a), Math.cos(a), -ct * Math.sin(a)); U.set(-sd * ct, 0.12, -sd * st).normalize(); }
  else { const cp = Math.cos(r.pitch); F.set(Math.sin(h) * cp, Math.sin(r.pitch), -Math.cos(h) * cp); Rt.set(Math.cos(h), Math.tan(clamp(r.roll, -1.45, 1.45)), Math.sin(h)); U.crossVectors(Rt, F).normalize(); }
  Rt.crossVectors(F, U).normalize(); U.crossVectors(Rt, F).normalize(); M.makeBasis(Rt, U, F.negate()); up.quaternion.setFromRotationMatrix(M);
  // changing from one way of standing to another (up a wall and off it, on to a rail) starts from where it was, and the difference melts away
  const how = (r.inPipe && r.mode === 'air' ? 'p' : '') + r.mode, L = (LAST.get(g) ?? (LAST.set(g, { q: up.quaternion.clone(), off: new THREE.Quaternion(), how, s: r.s, k: 0 }), LAST.get(g)!)); if (Math.abs(r.s - L.s) > 1.5 || !dt) { L.k = 0; L.how = how; } if (how !== L.how) { L.off.copy(up.quaternion).invert().premultiply(L.q); L.k = 1; L.how = how; } if (L.k > 0) { L.k = Math.max(0, L.k - dt / 0.3); const e = L.k * L.k * (3 - 2 * L.k); up.quaternion.premultiply(Q.identity().slerp(L.off, e)); } L.q.copy(up.quaternion); L.s = r.s;
  Q.setFromEuler(E.set(0, 0, -r.lean)); const mid = (r.airW ?? (r.mode === 'air' ? 1 : 0)) * g.mid; Q.multiply(new THREE.Quaternion().setFromEuler(E.set(r.flip, 0, 0))); Q.multiply(new THREE.Quaternion().setFromEuler(E.set(0, -r.spin + r.revA, 0)));
  // turn about its middle, not its wheels
  T.set(0, mid, 0).applyQuaternion(up.quaternion); up.position.set(w.x, r.y - Math.max(0, r.squash) * 0.03, w.z).add(T); up.quaternion.multiply(Q); T.set(0, -mid, 0).applyQuaternion(up.quaternion); up.position.add(T);
}
/** how each machine is framed: how far back, how high, how far ahead we look, and how much pulls back in the air */
const FRAME: Record<Sport, { back: number; up: number; aim: number; ay: number; air: number }> = { bmx: { back: 2.05, up: 2.12, aim: 2.1, ay: 0.3, air: 0.8 }, skate: { back: 1.35, up: 1.42, aim: 2.0, ay: 0.2, air: 0.7 }, snow: { back: 1.95, up: 1.95, aim: 2.7, ay: 0.2, air: 1.1 }, ski: { back: 2.05, up: 2.0, aim: 2.8, ay: 0.25, air: 1.1 } };
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(74, 0.46, 0.08, 1500); sun = new THREE.DirectionalLight(0xffffff, 3); fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 0); world: Stage | null = null; scale = 0; eco = false; shake = 0; private w = 0; private h = 0; private n = 0;
  private yaw = 0; private y = 0; private u = 0; private far = 0; private kick = 0; private roll = 0; private first = true; private pos = new THREE.Vector3(); private look = new THREE.Vector3(); private t = 0; /** looking round it, for menus */ orbit: { a: number; h: number; d: number; ty: number } | null = null;
  constructor(public canvas: HTMLCanvasElement, public fine = true) { const R = (this.R = new THREE.WebGLRenderer({ canvas, antialias: fine, powerPreference: 'high-performance' })); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.setClearColor(0x0b0d12); const s = this.sun, z = fine ? 2048 : 1024; s.castShadow = true; s.shadow.mapSize.set(z, z); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 2; this.scene.add(s, s.target); }
  size(w: number, h: number, dpr: number) { if (w === this.w && h === this.h && dpr === this.scale) return; this.w = w; this.h = h; this.scale = dpr; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; /* keep a wide screen from seeing too little */ this.cam.updateProjectionMatrix(); }
  use(w: Stage) { this.drop(); this.world = w; this.scene.add(w.group); this.scene.environment = w.env; this.scene.environmentIntensity = w.air.amb; this.scene.fog = new THREE.FogExp2(new THREE.Color(w.air.fog[0]), w.air.fog[1]); this.sun.color.set(w.air.sun[0]); this.sun.intensity = w.air.sun[1]; this.R.toneMappingExposure = w.air.exposure; this.first = true; }
  drop() { if (!this.world) return; this.scene.remove(this.world.group); this.world.dispose(); this.world = null; }
  /** shadows around one spot, stepped so that they do not shimmer */
  shade(x: number, y: number, z: number, ahead = 0, yaw = 0, r = 15) { const s = this.sun, d = this.world?.sunDir ?? T.set(0.3, 0.8, 0.2), g = (2 * r) / s.shadow.mapSize.x * 8; const q = (v: number) => Math.round(v / g) * g, X = q(x + Math.sin(yaw) * ahead), Z = q(z - Math.cos(yaw) * ahead), Y = q(y); s.target.position.set(X, Y, Z); s.position.set(X + d.x * 60, Y + d.y * 60, Z + d.z * 60); const c = s.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 130; c.updateProjectionMatrix(); } }
  cut() { this.first = true; }
  follow(r: Ride, dt: number) {
    this.t += dt; const f = FRAME[r.sport], c = r.c, w = c.world(r.s, r.u), air = r.mode === 'air' || r.mode === 'bail', hop = clamp(r.y - c.y(r.s, r.u), 0, 6), k = (v: number) => (this.first ? 1 : 1 - Math.exp(-dt * v)); const pipe = c.pipeAt(r.s);
    const ahead = c.head(r.s + 7), want = lerp(w.t, ahead, 0.35) + (pipe ? r.psi * 0.22 : r.psi * 0.55); this.yaw = this.first ? want : this.yaw + wrap(want - this.yaw) * k(air ? 2.5 : 6); this.far = lerp(this.far, air ? clamp(0.25 + hop * 0.3, 0, 1) * f.air : r.mode === 'grind' ? 0.35 : clamp((r.v - 8) / 14, 0, 1) * 0.35, k(air ? 3.2 : 4));
    const back = f.back + this.far, up = f.up + this.far * 0.55 + (pipe ? 0.5 : 0), sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), x = w.x - sx * back, z = w.z + cz * back; const s = r.s - back * Math.cos(this.yaw - w.t), uu = clamp(r.u - back * Math.sin(this.yaw - w.t), -c.half - 1, c.half + 1), gr = c.y(Math.max(0, s), uu); const wy = lerp(r.y, Math.max(gr, r.y - 1.4), 0.25); this.y = this.first ? wy : lerp(this.y, wy, k(air ? 9 : 12)); const y = Math.max(this.y + up, gr + 0.75);
    this.pos.set(x, y, z); const sl = r.mode === 'ground' ? r.pitch : -0.1; this.look.set(w.x + sx * f.aim, this.y + f.ay + f.aim * Math.tan(clamp(sl * 0.6, -0.4, 0.3)), w.z - cz * f.aim); this.shake = Math.max(0, this.shake - dt * 3.2); const j = this.shake * this.shake * 0.07; this.pos.x += Math.sin(this.t * 61) * j; this.pos.y += Math.sin(this.t * 73) * j; this.cam.position.copy(this.pos); this.roll = lerp(this.roll, clamp(-r.lean * 0.12 - r.psi * 0.05, -0.12, 0.12), k(4)); this.cam.up.set(Math.sin(-this.roll) * cz, Math.cos(this.roll), Math.sin(-this.roll) * sx); this.cam.lookAt(this.look); const fv = 74 + clamp((r.v - 8) / 14, 0, 1) * 9 + this.kick; if (this.first) this.cam.fov = fv - 0.1; if (Math.abs(fv - this.cam.fov) > 0.05) { this.cam.fov = lerp(this.cam.fov, fv, k(3)); this.cam.updateProjectionMatrix(); }
    this.shade(w.x, r.y, w.z, 8, this.yaw, 15); this.first = false;
  }
  /** a slow look round, for menus */
  round(x: number, y: number, z: number, o: { a: number; h: number; d: number; ty: number; f?: number; side?: number }) { const fov = o.f ?? 46; this.cam.position.set(x + Math.sin(o.a) * o.d, y + o.h, z + Math.cos(o.a) * o.d); this.cam.up.set(0, 1, 0); this.cam.lookAt(x, y + o.ty, z); if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); } this.first = true; }
  draw() { if ((this.fine && !this.eco) || ++this.n % 2 === 0) this.R.shadowMap.needsUpdate = true; this.R.render(this.scene, this.cam); }
}
