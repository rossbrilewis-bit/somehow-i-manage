import { clamp, pick, range, rng, wrap, type Rng } from './util';
import { Car, collide, noInput, stepCar, zoneOf, type Hit, type Input, type Spec, type Surface } from './car';
import type { Entrant } from './race';
import type { Ev, Sim } from './sim'; import { glide } from './remote';

export interface ArenaDef { id: string; name: string; place: string; /** radius, and half the straight length of the capsule */ r: number; l: number; theme: 'dirt' | 'stadium' | 'scrap' | 'ice'; grip: number; posts?: [number, number, number][] }
export const ARENAS: ArenaDef[] = [
  { id: 'fair', name: 'County Fairground', place: 'Mud, hay bales, no mercy', r: 40, l: 0, theme: 'dirt', grip: 0.85 },
  { id: 'dome', name: 'Thunder Bowl', place: 'Big stadium floor', r: 42, l: 26, theme: 'stadium', grip: 1 },
  { id: 'scrap', name: 'Scrapyard Pit', place: 'Watch the pillars', r: 48, l: 8, theme: 'scrap', grip: 0.92, posts: [[-18, 0, 3], [18, 0, 3], [0, 24, 2.5], [0, -24, 2.5]] },
  { id: 'ice', name: 'Frozen Lake', place: 'Nobody can stop', r: 52, l: 14, theme: 'ice', grip: 0.5 },
];
interface Mind { target: Car | null; tT: number; rev: number; wob: number; idle: number }

export class DerbySim implements Sim {
  kind = 'derby' as const; cars: Car[] = []; player: Car; time = 0; ev: Ev[] = []; over = false; countdown = 3; limit = 180;
  outOrder: Car[] = []; idleT = 0; private minds: Mind[] = []; private hits: Hit[] = []; private r: Rng; private lastCount = 9; private endT = 0; private surf: Surface; ended = false;
  lastHitter = new Map<Car, Car>();
  constructor(public o: { arena: ArenaDef; spec: Spec; grid: Entrant[]; seed: number; difficulty: number; net?: boolean }) {
    this.r = rng(o.seed); const n = o.grid.length; this.surf = { grip: o.arena.grip, drag: 0, top: 1 };
    o.grid.forEach((e, i) => {
      const c = new Car(o.spec, e.livery, e.name); c.mods = { ...e.mods }; c.isPlayer = !!e.player; c.remote = !!e.remote; c.human = !!e.human; const a = (i / n) * Math.PI * 2 + 0.2, R = o.arena.r - 6;
      const x = Math.sin(a) * R, z = Math.cos(a) * R + Math.sign(Math.cos(a)) * o.arena.l; c.place3(x, 0, z, Math.atan2(-x, -z)); this.cars.push(c);
      this.minds.push({ target: null, tT: 0, rev: 0, wob: this.r() * 9, idle: 0 });
    });
    this.player = this.cars.find(c => c.isPlayer) ?? this.cars[0];
  }
  get alive() { return this.cars.filter(c => !c.out).length; }
  private think(c: Car, m: Mind, inp: Input, dt: number) {
    m.tT -= dt; const d = this.o.difficulty;
    if (!m.target || m.target.out || m.tT <= 0) {
      let best: Car | null = null, bs = -1e9;
      for (const o of this.cars) if (o !== c && !o.out) { const ds = Math.hypot(o.x - c.x, o.z - c.z); const sc = -ds * 0.5 + (1 - o.hp) * 14 * d + this.r() * 26 + (o.isPlayer || o.human ? 2.4 + 5 * d : 0) + (ds < 12 ? -6 : 0); if (sc > bs) { bs = sc; best = o; } }
      m.target = best; m.tT = range(this.r, 3, 7);
    }
    const t = m.target; if (!t) { inp.gas = inp.brake = inp.steer = 0; return; }
    const ds = Math.hypot(t.x - c.x, t.z - c.z), lead = clamp(ds / Math.max(10, c.speed), 0, 1.2) * (0.35 + 0.6 * d);
    let ax = t.x + t.vx * lead, az = t.z + t.vz * lead;
    for (const p of this.o.arena.posts ?? []) { const px = p[0] - c.x, pz = p[1] - c.z, dd = Math.hypot(px, pz); if (dd < 16 && Math.abs(wrap(Math.atan2(px, pz) - c.yaw)) < 0.6) { ax += pz * 0.8; az -= px * 0.8; } }
    const want = wrap(Math.atan2(ax - c.x, az - c.z) - c.yaw);
    if (m.rev > 0) { m.rev -= dt; inp.gas = 0; inp.brake = 1; inp.steer = clamp(want * 2, -1, 1) * (Math.abs(want) > 2.4 ? -1 : 1); if (Math.abs(want) < 0.4 && c.vf < -3 && ds > 9) m.rev = 0; return; }
    inp.steer = clamp(-want * 2.6, -1, 1); inp.brake = 0; inp.gas = Math.abs(want) > 1.3 && c.speed > 9 ? 0.2 : 1; inp.boost = ds < 26 && Math.abs(want) < 0.15 && c.nerve > 0.3;
    if (Math.abs(want) > 2.2 && ds < 22) m.rev = 1.1; // target is behind: reverse into it
    c.stuckT = c.speed < 2.5 ? c.stuckT + dt : 0; if (c.stuckT > 0.55) { m.rev = range(this.r, 0.7, 1.5); c.stuckT = 0; }
  }
  private ai = noInput();
  step(inp: Input, dt: number) {
    if (this.countdown > 0) { this.countdown -= dt; const n = Math.ceil(this.countdown); if (n !== this.lastCount) { this.lastCount = n; this.ev.push({ t: 'count', n }); } this.player.gas = inp.gas; if (this.countdown > 0) return; }
    this.time += dt;
    const A = this.o.arena;
    this.cars.forEach((c, i) => {
      if (c.remote) { this.follow(c, dt); return; }
      let use = inp; if (!c.isPlayer) { use = this.ai; use.boost = false; use.hand = false; if (c.out) use = noInput(); else this.think(c, this.minds[i], use, dt); } else if (c.out) use = noInput();
      c.mods.top = c.out ? 0.3 : 0.75 + 0.25 * Math.min(1, c.hp * 1.6);
      stepCar(c, use, dt, this.surf); if (A.theme !== 'stadium' && c.speed > 8 && Math.abs(c.steer) > 0.6) c.skid = Math.max(c.skid, 0.4);
      // Walls: a capsule. Posts: circles.
      const zc = clamp(c.z, -A.l, A.l), dx = c.x, dz = c.z - zc, d = Math.hypot(dx, dz), lim = A.r - c.spec.halfW * 1.3;
      if (d > lim) this.bump(c, dx / d, dz / d, d - lim);
      for (const p of A.posts ?? []) { const qx = c.x - p[0], qz = c.z - p[1], q = Math.hypot(qx, qz), R = p[2] + c.spec.halfW * 1.2; if (q < R) this.bump(c, -qx / q, -qz / q, R - q); }
      c.nerve = Math.min(1, c.nerve + dt * 0.02);
    });
    collide(this.cars, this.hits); for (const h of this.hits) this.crash(h);
    if (this.ended) { this.endT += dt; if (this.endT > 3 && !this.o.net) this.over = true; return; }
    const p = this.player; this.idleT += dt;
    if (this.idleT > 12 && !p.out) { if (this.idleT - dt <= 12) this.ev.push({ t: 'msg', text: 'Hit somebody', sub: 'Hiding costs you health', tone: 'bad' }); this.damage(p, dt * 0.02, 0, null); }
    if ((p.out && !this.o.net) || this.alive <= 1 || this.time > this.limit) { this.ended = true; this.ev.push({ t: 'done' }); }
  }
  private bump(c: Car, nx: number, nz: number, ov: number) {
    c.x -= nx * ov; c.z -= nz * ov; const vn = c.vx * nx + c.vz * nz; if (vn <= 0) return;
    c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35;
    if (vn > 3) { this.ev.push({ t: 'hit', x: c.x + nx, y: 0.6, z: c.z + nz, f: vn, a: c }); if (vn > 9) this.damage(c, (vn - 8) * 0.004, zoneOf(c, c.x + nx, c.z + nz), null); }
  }
  private crash(h: Hit) {
    this.ev.push({ t: 'hit', x: h.x, y: 0.7, z: h.z, f: h.rel, a: h.a, b: h.b }); if (h.rel < 3.5) return;
    for (const [c, o, mine] of [[h.a, h.b, h.va], [h.b, h.a, h.vb]] as const) {
      const zone = zoneOf(c, h.x, h.z), share = clamp(mine / h.rel, 0, 1); // the one doing the hitting takes less
      const dmg = (h.rel - 3) * 0.0088 * [0.9, 0.4, 1.45, 1.45][zone] * (1.15 - 0.75 * share) * (o.spec.mass / c.spec.mass) * (c.isPlayer ? 0.5 + 0.35 * this.o.difficulty : 1);
      if (c.out || c.remote) continue;
      if (c.hitCd <= 0 || dmg > 0.12) { c.hitCd = 0.25; this.damage(c, dmg, zone, o); }
      if (share > 0.4 && !o.out && h.rel > 5) { const pts = Math.round(h.rel * 6); c.score += pts; c.hits++; c.nerve = Math.min(1, c.nerve + 0.1 * c.mods.nerve); if (c.isPlayer) { this.idleT = 0; this.ev.push({ t: 'score', pts, text: h.rel > 22 ? 'Monster hit' : h.rel > 13 ? 'Big hit' : 'Hit' }); } }
      if (c.isPlayer || o.isPlayer) this.idleT = Math.min(this.idleT, 5);
    }
  }
  private damage(c: Car, amt: number, zone: number, by: Car | null) {
    if (c.out) return; amt /= c.spec.tough * c.mods.tough; c.hp -= amt; c.zones[zone] = Math.max(0, c.zones[zone] - amt * 2.2); if (by) { this.lastHitter.set(c, by); c.by = this.cars.indexOf(by); }
    if (c.hp <= 0) { c.hp = 0; this.wreck(c, this.lastHitter.get(c)); }
  }
  private follow(c: Car, dt: number) {
    glide(c, dt); const s = c.ghost?.last; if (!s) return;
    if (s.hp < c.hp - 0.01) { let z = 0; for (let i = 1; i < 4; i++) if (s.zones[i] < s.zones[z]) z = i; const a = c.yaw + [0, Math.PI, Math.PI / 2, -Math.PI / 2][z]; this.ev.push({ t: 'hit', x: c.x + Math.sin(a) * c.spec.halfL * (z > 1 ? 0.5 : 1), y: 0.7, z: c.z + Math.cos(a) * c.spec.halfL * (z > 1 ? 0.5 : 1), f: 5 + (c.hp - s.hp) * 60, a: c }); } c.hp = s.hp;
    if (s.out && !c.out) this.wreck(c, this.cars[s.by]);
  }
  private wreck(c: Car, k?: Car) {
    {
      c.out = true; this.outOrder.push(c);
      this.ev.push({ t: 'wreck', car: c }, { t: 'boom', x: c.x, y: 1, z: c.z, r: 4 });
      if (k && !k.out && !k.remote) { k.wrecks++; k.score += 250; if (k.isPlayer) this.ev.push({ t: 'msg', text: 'Wrecked ' + c.name, sub: '+250', tone: 'good' }); }
      if (c.isPlayer) this.ev.push({ t: 'msg', text: 'You are out', tone: 'bad' });
    }
  }
  /** Survivors rank by health; the rest by how long they lasted. */
  results() {
    const live = this.cars.filter(c => !c.out).sort((a, b) => b.hp - a.hp), all = [...live, ...this.outOrder.slice().reverse()];
    return all.map((c, i) => { c.place = i + 1; return { car: c, e: this.o.grid[this.cars.indexOf(c)], time: 0, best: 0, out: c.out }; });
  }
}
export const _pick = pick;
