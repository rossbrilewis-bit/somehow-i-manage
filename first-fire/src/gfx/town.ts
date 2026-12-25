// The home screen: a small living town. Tap it, look around it, watch it grow.
import * as THREE from 'three';
import { NLINE, worldOf } from '../play/ages';
import { open, tierOf } from '../play/econ';
import type { State } from '../play/state';
import { ark, building, gate, hall, LOOK, plot, scatter, wallPart, wonder } from './build';
import { balloon, Bits, coinKit, D, Decals, Flock, Nums } from './fx';
import { Herd, U, Kit } from './kit';
import { ground, hex, light, specks, still, wipe } from './land';
import { citizen } from './people';
import type { View } from './view';

/** where each kind of building stands */
export const SLOT: [number, number][] = [[-3.9, 1.2], [3.9, 1.2], [-3.9, -2.6], [3.9, -2.6], [3.9, 5.0], [-3.9, 5.0], [0, -4.3], [-3.9, -6.4], [3.9, -6.4], [-3.9, -10.2], [3.9, -10.2]];
const HALL: [number, number] = [0, 0.2], WONDER: [number, number] = [0, -8.6], WALLZ = 8.6, FIT = 0.93; export const HOME = -1.5;
const NX = [-6.4, -2.14, 2.14, 6.4], NZ = [7.1, 3.1, -0.7, -4.5, -8.3, -12.2], VIEW_X = 6.1;
export type Hit = { k: 'line'; i: number; x: number; z: number } | { k: 'hall' | 'wonder' | 'visit' | 'ground'; x: number; z: number };
interface Thing { g: THREE.Group; key: string; x: number; z: number; h: number; r: number; hop: number; grow: number; spins: { o: THREE.Object3D; ax: 'x' | 'y' | 'z'; v: number }[]; smoke: [number, number, number][] }
interface Walker { a: number; b: number; k: number; sp: number; off: number; kind: number; walk: number; size: number; yaw: number }

export class Town {
  scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; age = -1; world = -1; private base = new THREE.Group(); private things = new Map<string, Thing>(); bits: Bits; nums: Nums; private low = new Decals(90); private high = new Decals(24, true); private coin: Flock; private fly: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }[] = []; private folk: Herd[] = []; private walkers: Walker[] = [];
  private bal: Flock; visit: { t: number; x: number; y: number; z: number; gone: number } | null = null; private waves: { x: number; z: number; t: number; c: number; r: number }[] = [];
  tx = 0; tz = HOME; zoom = 1; private sx = 0; private sz = HOME; private szm = 1; lift = 0; private slift = 0; private swoop = 0; private t = 0; private puffAt = 0; private wantFolk = 0; dirty = true; private follow = 0;
  constructor(private view: View) { this.cam = new THREE.PerspectiveCamera(30, 1, 1, 130); this.bits = new Bits(this.scene, 240); this.nums = new Nums(); this.coin = new Flock(coinKit(), 90); this.bal = new Flock(balloon(), 1, false); this.scene.add(this.low.mesh, this.high.mesh, this.nums.mesh, this.coin.mesh, this.bal.mesh, this.base); }

  /** the land itself changes only with the age and the world */
  private land(s: State) {
    wipe(this.base); this.base = new THREE.Group(); this.scene.add(this.base); for (const t of this.things.values()) wipe(t.g); this.things.clear(); this.folk.forEach(h => h.dispose()); const a = (this.age = s.age), L = LOOK[a]; this.world = s.world; U.night.value = L.night;
    light(this.base as unknown as THREE.Scene, a, { x: 9, z0: -15, z1: 10 }, this.view.fine ? 2048 : 1024); const b = this.base as any; this.scene.background = b.background; this.scene.fog = b.fog; delete b.background; delete b.fog;
    const street = a >= 5 && a < 8; this.base.add(ground(a, this.view.fine ? 1536 : 1024, 34, 44, -5, (x, rnd) => {
      specks(x, rnd, a, 900, 34, -26, 16, (px, z) => !(Math.abs(px) < 6.6 && z < 8 && z > -12.6 && a > 4)); x.lineCap = x.lineJoin = 'round'; const lane = (w: number, c: string, al = 1) => { x.globalAlpha = al; x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (const px of [-2.14, 2.14]) { x.moveTo(px, 7.2); x.lineTo(px, -12.2); } for (const z of NZ) { if (z > 3 || z < -12) { x.moveTo(-5.9, z); x.lineTo(5.9, z); } else for (const q of [-1, 1]) { x.moveTo(q * 5.9, z); x.lineTo(q * 2.14, z); } } x.moveTo(0, 7); x.lineTo(0, 17); x.stroke(); x.globalAlpha = 1; };
      if (a === 0) { for (const [w, c, al] of [[0.95, L.ground2, 0.7], [0.62, L.path, 1]] as const) { x.globalAlpha = al; x.strokeStyle = hex(c); x.lineWidth = w; x.beginPath(); x.moveTo(0, 17); x.quadraticCurveTo(0.5, 9, 0, 6); for (let i = 0; i < NLINE; i++) if (open(s, i)) { const [px, pz] = SLOT[i]; x.moveTo(0, 4.4); x.bezierCurveTo(px * 0.9, 4.6, px * 0.35, pz - 0.6, px, pz); } x.moveTo(1.2, 3.6); x.bezierCurveTo(3, 0, 1.4, -4, 0, WONDER[1]); x.stroke(); x.globalAlpha = 1; } } else {
      lane(street ? 0.98 : 1.02, hex(street ? 0x6f7680 : L.ground2), 0.7); lane(street ? 0.78 : 0.8, hex(a === 7 ? 0x7a68b8 : L.path)); } if (a >= 2) { x.save(); x.globalAlpha = 0.16; x.fillStyle = a === 7 ? '#16f0d0' : '#3a3024'; for (const px of [-2.14, 2.14]) for (let z = 7; z > -12; z -= 0.42) x.fillRect(px - 0.34 + (Math.round(z * 10) % 2 ? 0.1 : 0), z, 0.5, 0.05); x.restore(); }
      if (a === 6) { x.setLineDash([0.4, 0.35]); x.strokeStyle = '#fff'; x.lineWidth = 0.05; x.beginPath(); for (const px of [-2.14, 2.14]) { x.moveTo(px, 7.2); x.lineTo(px, -12); } x.stroke(); x.setLineDash([]); } x.fillStyle = hex(L.path); x.beginPath(); if (a > 1) x.roundRect(-1.7, 2.4, 3.4, 4.6, 0.3); else x.ellipse(0, 4.6, 1.9, 2.3, 0, 0, 7); x.fill(); x.strokeStyle = hex(a === 7 ? 0x16f0d0 : L.pad); x.globalAlpha = 0.6; x.lineWidth = 0.09; for (const r of [0.55, 1.0, 1.4]) { x.beginPath(); x.ellipse(0, 4.8, r, r, 0, 0, 7); x.stroke(); } x.globalAlpha = 1;
    }));
    const spots: [number, number, number][] = []; let q = 11 + a; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1, z = 7.4 - i * 0.62; spots.push([side * (7.3 + r() * 3.6), z + r(), 0.8 + r() * 0.8]); } for (let i = 0; i < 16; i++) spots.push([(r() - 0.5) * 15, 10.6 + r() * 4, 0.7 + r() * 0.5]); for (let i = 0; i < NLINE; i++) if (!open(s, i)) for (let j = 0; j < 5; j++) spots.push([SLOT[i][0] + Math.sin(j * 1.9 + i) * 0.95, SLOT[i][1] + Math.cos(j * 1.9 + i) * 0.9, 0.55 + r() * 0.35]); this.base.add(still(scatter(a, spots.filter(p => Math.abs(p[0]) > 1.2 || p[1] < 9), a)));
    const far = new Kit(); for (let i = 0; i < 12; i++) far.ball(-20 + i * 3.7, -0.6, -27 - (i % 3) * 4, 3.2 + (i % 4) * 0.9, L.hill, { sy: 0.55 + (i % 3) * 0.18, sx: 1.4, seg: 14 }); const fm = still(far, 0); fm.castShadow = false; this.base.add(fm);
    const wall = new Kit(); const pour = (k: Kit, x: number, z: number) => { for (let i = 0; i < k.p.length; i += 3) wall.p.push(k.p[i] + x, k.p[i + 1], k.p[i + 2] + z); wall.n.push(...k.n); wall.c.push(...k.c); wall.g.push(...k.g); wall.a.push(...k.a); }; for (let i = 0; i < 3; i++) for (const d of [-1, 1]) pour(wallPart(a), d * (2.12 + i * 2), WALLZ); pour(gate(a), 0, WALLZ); this.base.add(still(wall));
    for (let i = 0; i < Math.min(s.wonders, a); i++) { const m = still(wonder(i)), row = Math.floor(i / 4); m.scale.setScalar(0.92); m.position.set((i % 4) * 3.7 - 5.55, 0, -15.6 - row * 4.2); this.base.add(m); }
    this.folk = [0, 1, 2].map(v => { const f = citizen(a, v), h = new Herd(f.kit, 12, f.pose, f.hover, false); this.scene.add(h.mesh); return h; }); this.walkers.forEach(w => (w.walk = 0)); this.dirty = true;
  }
  private place(id: string, key: string, make: () => Kit, x: number, z: number, size: number, h: number, pop: boolean) {
    const old = this.things.get(id); if (old?.key === key) return; const k = make(), g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(size); g.add(still(k)); const spins = k.spins.map(p => { const o = still(p.kit, 0); o.castShadow = false; o.position.set(p.x, p.y, p.z); g.add(o); return { o, ax: p.axis, v: p.speed }; }); if (old) wipe(old.g); this.scene.add(g); this.things.set(id, { g, key, x, z, h, r: 1.45, hop: pop ? 1 : 0, grow: pop ? 0 : 1, spins, smoke: k.smoke.map(p => [p[0] * size, p[1] * size, p[2] * size]) }); this.dirty = true; if (pop) { this.bits.dust(x, z, 12, LOOK[this.age].path, 1.2); }
  }
  /** make the picture agree with the save. `pop` makes new things spring up. */
  sync(s: State, pop = false) {
    if (s.age !== this.age || s.world !== this.world) this.land(s); const a = s.age; this.place('hall', `${a}`, () => hall(a), HALL[0], HALL[1], 0.95, 3, pop);
    for (let i = 0; i < NLINE; i++) if (open(s, i)) { const t = tierOf(s.lv[i]), up = s.lv[i] > 0; this.place(`b${i}`, `${a}-${up ? t : 'plot'}`, () => (up ? building(i, a, t) : plot(a)), SLOT[i][0], SLOT[i][1], FIT, up ? 1.9 : 0.8, pop); }
    const w = s.wonders > a; this.place('wonder', `${a}-${w}`, () => (w ? wonder(a) : plot(a)), WONDER[0], WONDER[1], w ? 0.95 : 1.1, w ? 3 : 0.9, pop); if (a === 8 && s.wonders > 8 && s.stage >= 45) this.place('ark', 'ark', () => ark(), 0, 5.0, 0.75, 4, pop); else if (this.things.has('ark')) { wipe(this.things.get('ark')!.g); this.things.delete('ark'); }
    let n = 0; for (const l of s.lv) n += Math.min(5, l ? 1 + l / 22 : 0); this.wantFolk = Math.min(this.view.fine ? 26 : 14, 3 + Math.floor(n * 0.8)); while (this.walkers.length < this.wantFolk) { const i = this.walkers.length, a = Math.floor(Math.random() * 24); this.walkers.push({ a, b: this.next(a, -1), k: Math.random(), sp: 0.5 + Math.random() * 0.45, off: (Math.random() - 0.5) * 0.42, kind: i % 3, walk: 0, size: 0.58 + Math.random() * 0.08, yaw: 0 }); } this.walkers.length = Math.min(this.walkers.length, this.wantFolk);
  }
  private next(n: number, from: number) { const x = n % 4, z = Math.floor(n / 4), o: number[] = []; if (z > 0) o.push(n - 4); if (z < 5) o.push(n + 4); const mid = z < 2 || z === 5; if (x > 0 && (x !== 2 || mid)) o.push(n - 1); if (x < 3 && (x !== 1 || mid)) o.push(n + 1); const c = o.filter(q => q !== from); return (c.length ? c : o)[Math.floor(Math.random() * (c.length || o.length))]; }

  // ---------------------------------------------------------------- touch
  private ray = new THREE.Raycaster(); private v2 = new THREE.Vector2(); private bx = new THREE.Box3(); private v = new THREE.Vector3();
  hit(px: number, py: number): Hit {
    this.ray.setFromCamera(this.v2.set((px / this.view.w) * 2 - 1, 1 - (py / this.view.h) * 2), this.cam); const r = this.ray.ray; if (this.visit && !this.visit.gone) { this.v.set(this.visit.x, this.visit.y + 1.1, this.visit.z); if (r.distanceToPoint(this.v) < 1.5) return { k: 'visit', x: this.visit.x, z: this.visit.z }; }
    let best: Hit | null = null, bd = 1e9; for (const [id, t] of this.things) { this.bx.min.set(t.x - t.r, 0, t.z - t.r); this.bx.max.set(t.x + t.r, t.h, t.z + t.r); if (r.intersectBox(this.bx, this.v)) { const d = this.v.distanceTo(r.origin); if (d < bd) { bd = d; const x = this.v.x, z = this.v.z; best = id[0] === 'b' ? { k: 'line', i: +id.slice(1), x, z } : { k: id === 'wonder' ? 'wonder' : 'hall', x, z }; } } }
    if (best) return best; const k = -r.origin.y / r.direction.y; return { k: 'ground', x: r.origin.x + r.direction.x * k, z: r.origin.z + r.direction.z * k };
  }
  /** a tap: number, coins, a ring, and whatever was tapped jumps */
  tapped(h: Hit, text: string, lucky: boolean, hot: boolean, numbers: boolean) {
    const t = h.k === 'line' ? this.things.get(`b${h.i}`) : h.k === 'hall' ? this.things.get('hall') : h.k === 'wonder' ? this.things.get('wonder') : null, y = t ? Math.min(t.h, 1.7) : 0.4, x = h.x, z = h.z; if (t) t.hop = Math.max(t.hop, 0.55); if (numbers || lucky) this.nums.pop(text, x, y + 0.5, z + 0.3, lucky ? 0xff9a3c : hot ? 0xffe45a : 0xfff6d8, lucky ? 1.05 : 0.66, { T: lucky ? 1.1 : 0.8, up: lucky ? 2.3 : 1.9 }); const n = lucky ? 9 : hot ? 3 : 2; for (let i = 0; i < n; i++) this.spill(x, y, z, lucky ? 1.4 : 1); this.waves.push({ x, z: z + 0.1, t: 0, c: lucky ? 0xffb03c : 0xffffff, r: lucky ? 1.9 : 1.05 }); if (this.waves.length > 14) this.waves.shift(); if (lucky) this.bits.burst(x, y, z, 8, [0xffe45a, 0xffffff], { hot: true, v: 3, s: 0.1 });
  }
  private spill(x: number, y: number, z: number, k = 1) { if (this.fly.length > 70) this.fly.shift(); const a = Math.random() * 6.283, v = (1 + Math.random() * 1.6) * k; this.fly.push({ x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v * 0.7 + 0.5, vy: 4 + Math.random() * 2.5 * k, t: 0 }); }
  shower(i: number, n = 12) { const t = this.things.get(`b${i}`); if (!t) return; t.hop = 1; for (let j = 0; j < n; j++) this.spill(t.x, 1.4, t.z, 1.4); }
  /** a level bought: it jumps, and the camera leans over to look */
  cheer(id: string, big: boolean) { const t = this.things.get(id); if (!t) return; t.hop = 1; this.bits.dust(t.x, t.z, big ? 16 : 8, LOOK[this.age].path, 1.3); if (big) { this.bits.burst(t.x, 1.5, t.z, 26, [0xffe45a, 0xff6b4a, 0x5ad0ff, 0x8ae05a], { v: 4, up: 6, s: 0.13, T: 1.1 }); this.waves.push({ x: t.x, z: t.z, t: 0, c: 0xffe45a, r: 3 }); } }
  look(id: string | null) { const t = id && this.things.get(id); if (!t) return; this.tx = t.x * 0.55; this.tz = t.z + 0.2; this.follow = 1; }
  pan(dx: number, dy: number) { const k = (2 * VIEW_X) / this.view.w / this.zoom; this.tx -= dx * k; this.tz -= dy * k * 1.35; this.clamp(); this.sx = this.tx; this.sz = this.tz; }
  pinch(k: number) { this.zoom *= k; this.clamp(); }
  private clamp() { this.zoom = Math.min(2.1, Math.max(0.78, this.zoom)); const lx = Math.max(0.4, 6.5 - VIEW_X / this.zoom + 1.2); this.tx = Math.min(lx, Math.max(-lx, this.tx)); this.tz = Math.min(6, Math.max(-14, this.tz)); }
  /** a new age: the camera sweeps down from the sky while the town springs up */
  ceremony(s: State) { this.land(s); this.sync(s, true); let n = 0; for (const t of this.things.values()) t.grow = -0.25 - n++ * 0.13; this.swoop = 1; this.tx = 0; this.tz = HOME; this.zoom = 1; }
  spawnVisit() { this.visit = { t: 0, x: -9, y: 2.4, z: 1, gone: 0 }; }
  /** where something is on the glass, for arrows and flying coins */
  onGlass(x: number, y: number, z: number) { this.v.set(x, y, z).project(this.cam); return { x: (this.v.x * 0.5 + 0.5) * this.view.w, y: (0.5 - this.v.y * 0.5) * this.view.h }; }
  thing(id: string) { return this.things.get(id); }

  step(dt: number, s: State) {
    this.t += dt; U.time.value += dt; const ease = (k: number) => 1 - Math.exp(-dt * k); this.sx += (this.tx - this.sx) * ease(7); this.sz += (this.tz - this.sz) * ease(7); this.szm += (this.zoom - this.szm) * ease(10); this.slift += (this.lift - this.slift) * ease(9); this.swoop = Math.max(0, this.swoop - dt / 2.6);
    const v = this.view, c = this.cam, asp = v.w / v.h, e = this.swoop * this.swoop * (3 - 2 * this.swoop), wide = VIEW_X / this.szm / Math.max(0.42, Math.min(asp, 0.9)) , dist = wide / Math.tan((c.fov * Math.PI) / 360), pitch = 0.86 + e * 0.35, yaw = e * 1.5; c.aspect = asp; const D0 = dist * (1 + e * 0.9); c.position.set(this.sx + Math.sin(yaw) * Math.cos(pitch) * D0, Math.sin(pitch) * D0, this.sz + Math.cos(yaw) * Math.cos(pitch) * D0); c.lookAt(this.sx, 0.6, this.sz); c.setViewOffset(v.w, v.h, 0, this.slift * v.h, v.w, v.h);
    const fog = this.scene.fog as THREE.Fog; fog.near = D0 + 12; fog.far = D0 + 46;
    for (const t of this.things.values()) { if (t.grow < 1) { const was = t.grow; t.grow = Math.min(1, t.grow + dt * 2.6); if (was < 0 && t.grow >= 0) { t.hop = 1; this.bits.dust(t.x, t.z, 10, LOOK[this.age].path, 1.2); } if (t.grow >= 1) this.dirty = true; } t.hop = Math.max(0, t.hop - dt * 2.7); const b = t.hop > 0 ? Math.sin((1 - t.hop) * 11) * t.hop * t.hop * 0.16 : 0, g = t.grow <= 0 ? 0.001 : t.grow >= 1 ? 1 : 1 + Math.pow(1 - t.grow, 2) * -1 + Math.sin(t.grow * Math.PI) * 0.18, f = t.g.userData.f ?? (t.g.userData.f = t.g.scale.x); t.g.scale.set(f * g * (1 - b * 0.6), f * g * (1 + b), f * g * (1 - b * 0.6)); for (const p of t.spins) if (p.v) p.o.rotation[p.ax] += dt * p.v; }
    this.puffAt -= dt; if (this.puffAt <= 0) { this.puffAt = 0.34; for (const t of this.things.values()) if (t.grow >= 1) for (const p of t.smoke) if (Math.random() < 0.5) this.bits.smoke(t.x + p[0], p[1], t.z + p[2], s.age === 5 ? 0x9a948e : 0xf4efe6, 0.09); }
    this.low.start(); this.high.start(); this.low.time.value = this.high.time.value = this.t; this.folk.forEach(h => h.start());
    for (const w of this.walkers) { w.k += (dt * w.sp) / Math.max(0.5, this.len(w.a, w.b)); if (w.k >= 1) { const p = w.a; w.a = w.b; w.b = this.next(w.b, p); w.k = 0; } w.walk += dt * w.sp * 11; const [ax, az] = this.node(w.a), [bx, bz] = this.node(w.b), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, x = ax + dx * w.k + (dz / l) * w.off, z = az + dz * w.k - (dx / l) * w.off, want = Math.atan2(dx, dz); let d = want - w.yaw; d -= Math.round(d / 6.2832) * 6.2832; w.yaw += d * ease(9); this.folk[w.kind].put(x, 0, z, w.yaw, w.size, w.walk, 1); this.low.put(D.shadow, x + 0.08, z, 0.62, 0.5, 0, 0.9); } this.folk.forEach(h => h.end());
    this.coin.start(); let k = 0; for (const f of this.fly) { f.t += dt; if (f.t > 0.85) continue; f.vy -= 13 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < 0.12) { f.y = 0.12; f.vy *= -0.4; } this.coin.put(f.x, f.y, f.z, f.t * 13 + f.vx, f.t > 0.65 ? (0.85 - f.t) / 0.2 : 1); this.fly[k++] = f; } this.fly.length = k;
    for (let i = 0; i < NLINE; i++) if (s.due[i] > 0) { const t = this.things.get(`b${i}`); if (!t) continue; const y = t.h + 0.75 + Math.sin(this.t * 2.6 + i) * 0.13; this.coin.put(t.x, y, t.z + 0.2, this.t * 2 + i, 2.7); this.high.put(D.glow, t.x, t.z + 0.2, 2.4, 2.4, 0xffc84a, 0.45, 0, 0, y); } this.coin.end();
    let w = 0; for (const q of this.waves) { q.t += dt * 2.4; if (q.t < 1) { this.low.put(D.wave, q.x, q.z, q.r * 2, q.r * 2, q.c, 0.75, q.t, 0, 0.12); this.waves[w++] = q; } } this.waves.length = w;
    this.bal.start(); if (this.visit) { const q = this.visit; q.t += dt; if (q.gone) { q.gone += dt; q.y += dt * (2 + q.gone * 6); } else { q.x = -9 + q.t * 0.62; q.z = 1.5 + Math.sin(q.t * 0.35) * 2.2; q.y = 2.5 + Math.sin(q.t * 1.3) * 0.18; } this.bal.put(q.x, q.y, q.z, Math.sin(q.t * 0.5) * 0.4, 0.8, 0, Math.sin(q.t * 1.1) * 0.05); this.low.put(D.shadow, q.x + 0.5, q.z - 0.4, 1.8, 1.5, 0, 0.7); if (!q.gone) this.low.put(D.dash, q.x, q.z, 2.4, 2.4, 0xffe45a, 0.6); if (q.x > 9.5 || q.gone > 1.6) this.visit = null; } this.bal.end();
    this.low.end(); this.high.end(); this.bits.step(dt); this.nums.step(dt); if (this.dirty) { this.view.R.shadowMap.needsUpdate = true; if (![...this.things.values()].some(t => t.grow < 1)) this.dirty = false; }
  }
  private node(n: number): [number, number] { return [NX[n % 4], NZ[Math.floor(n / 4)]]; }
  private len(a: number, b: number) { const p = this.node(a), q = this.node(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); }
  draw() { this.view.draw(this.scene, this.cam); }
  worldName(s: State) { return worldOf(s.world).name; }
}
