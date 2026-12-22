import { approach, clamp, rng, wrap } from './util';
import { Car, SPECS, stdMods, stepCar, type Input, type Livery, type SpecId, type Surface } from './car';
import type { Ev, Sim } from './sim';

/** Solid block with a sloped (or flat) top. Local +z is the uphill/forward direction. */
export interface Pad { x: number; z: number; w: number; l: number; h0: number; h1: number; yaw: number; kind: 'road' | 'ramp' | 'box' | 'bus' | 'roof'; col?: number; twist?: number; move?: { ax: number; period: number; phase: number }; base?: number }
export interface Ring { x: number; y: number; z: number; r: number; yaw: number; fire: boolean; got?: boolean }
export interface Prop { x: number; y: number; z: number; kind: 'barrel' | 'mine' | 'crate' | 'pin' | 'cone' | 'sign'; gone?: boolean }
export interface Gate { x: number; y: number; z: number; w: number; yaw: number; finish?: boolean; got?: boolean }
export interface Loop { x: number; z: number; yaw: number; r: number; y: number; done?: boolean }
export interface Boost { x: number; z: number; y: number; w: number; yaw: number }
export type Goal = 'finish' | 'rings' | 'smash' | 'jump' | 'tricks' | 'target' | 'boom';
export interface Level {
  id: string; name: string; hint: string; cat: 'Big air' | 'Explosives' | 'Tricks' | 'Precision'; car: SpecId; theme: 'canyon' | 'sky' | 'snow' | 'city' | 'volcano';
  void: boolean; goal: Goal;
  /** how much of the goal is needed, and the values for one, two and three stars */
  need: number; stars: [number, number, number]; time: number;
  start: { x: number; z: number; yaw: number; y?: number; v?: number };
  pads: Pad[]; rings: Ring[]; props: Prop[]; gates: Gate[]; loops: Loop[]; boosts: Boost[];
  target?: { x: number; y: number; z: number; r: number };
  /** chase = wall of explosions; bomb = keep above this speed */
  chase?: { v: number; delay: number }; bomb?: { v: number };
  path: [number, number][];
}
interface Air { x0: number; z0: number; t: number; flip: number; roll: number; tw: number }
export const G = 22;

export class StuntSim implements Sim {
  kind = 'stunt' as const; cars: Car[]; player: Car; time = 0; ev: Ev[] = []; over = false; countdown = 2.4;
  won = false; lost = ''; count = 0; best = 0; points = 0; stars = 0; fuse = 3; chaseZ = -1e9; pads: Pad[]; private endT = 0; private lastCount = 9;
  air: Air | null = null; loop: { L: Loop; a: number; v: number } | null = null; private surf: Surface = { grip: 1, drag: 0, top: 1 }; private blow: { x: number; y: number; z: number; t: number }[] = [];
  gateIdx = 0; landed: number | null = null; private r = rng(7);
  constructor(public lv: Level, livery: Livery) {
    this.pads = lv.pads; lv.rings.forEach(r => (r.got = false)); lv.props.forEach(p => (p.gone = false)); lv.gates.forEach(g => (g.got = false)); lv.loops.forEach(l => (l.done = false));
    const c = (this.player = new Car(SPECS[lv.car], livery, 'You')); c.isPlayer = true; c.nerve = 0.6; c.mods = stdMods();
    const h = this.floor(lv.start.x, lv.start.z, 99).y; c.place3(lv.start.x, h, lv.start.z, lv.start.yaw); this.cars = [c];
    if (lv.chase) this.chaseZ = lv.start.z - 40;
  }
  padX(p: Pad) { return p.move ? Math.sin((this.time / p.move.period + p.move.phase) * Math.PI * 2) * p.move.ax : 0; }
  private local(p: Pad, x: number, z: number) { const ox = p.move ? this.padX(p) : 0, dx = x - p.x - ox * Math.cos(p.yaw), dz = z - p.z + ox * Math.sin(p.yaw), s = Math.sin(p.yaw), k = Math.cos(p.yaw); return { lx: dx * k - dz * s, lz: dx * s + dz * k }; }
  /** Highest surface at or just above the given height. */
  floor(x: number, z: number, y: number) {
    let best = this.lv.void ? -1e3 : 0, pad: Pad | null = null;
    for (const p of this.pads) { const { lx, lz } = this.local(p, x, z); if (Math.abs(lx) > p.w / 2 || Math.abs(lz) > p.l / 2) continue; const h = p.h0 + (p.h1 - p.h0) * (lz / p.l + 0.5); if (h <= y + 0.9 && h > best) { best = h; pad = p; } }
    return { y: best, pad };
  }
  private fail(why: string) { if (this.won || this.lost) return; this.lost = why; this.ev.push({ t: 'msg', text: why, tone: 'bad' }, { t: 'done' }); }
  private win() {
    if (this.won || this.lost) return; this.won = true; const lv = this.lv, s = lv.stars;
    const val = lv.goal === 'jump' ? this.best : lv.goal === 'tricks' ? this.points : lv.goal === 'target' ? this.landed ?? 99 : lv.goal === 'smash' || lv.goal === 'boom' || lv.goal === 'rings' || lv.goal === 'finish' ? this.time : 0;
    const more = lv.goal === 'jump' || lv.goal === 'tricks'; this.stars = 0; for (const q of s) if (more ? val >= q : val <= q) this.stars++; this.stars = Math.max(1, this.stars); this.ev.push({ t: 'msg', text: 'Level complete', tone: 'good' }, { t: 'done' });
  }
  private explode(x: number, y: number, z: number, r = 9) {
    this.ev.push({ t: 'boom', x, y, z, r }); const c = this.player, d = Math.hypot(c.x - x, c.z - z, c.y - y);
    if (d < r) { const f = 1 - d / r; const kick = this.lv.goal === 'boom' ? 0.35 : 1; c.vy += 9 * f * kick; c.air = true; this.air ??= { x0: c.x, z0: c.z, t: 0, flip: 0, roll: 0, tw: 0 }; c.vx += ((c.x - x) / (d + 0.5)) * 7 * f * kick; c.yawRate += (this.r() - 0.5) * 3 * f * kick; if (this.lv.goal !== 'boom') c.hp -= 0.5 * f; else c.hp -= 0.12 * f; if (c.hp <= 0) this.fail('Blown up'); }
    this.lv.props.forEach(p => { if (!p.gone && (p.kind === 'barrel' || p.kind === 'mine')) { const q = Math.hypot(p.x - x, p.z - z); if (q < r * 0.9) this.blow.push({ x: p.x, y: p.y, z: p.z, t: 0.12 + q * 0.03 }), (p.gone = true), this.tick(); } else if (!p.gone && Math.hypot(p.x - x, p.z - z) < r) this.knock(p, (p.x - x) * 2, (p.z - z) * 2); });
  }
  private tick() { if (this.lv.goal === 'smash' || this.lv.goal === 'boom') { this.count++; if (this.count >= this.lv.need) this.win(); } }
  private knock(p: Prop, vx: number, vz: number) { p.gone = true; this.ev.push({ t: 'smash', x: p.x, y: p.y + 0.6, z: p.z, vx, vz, kind: p.kind }); if (this.lv.goal === 'smash') this.tick();
    if (p.kind === 'pin') for (const q of this.lv.props) if (!q.gone && q.kind === 'pin') { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), v = Math.hypot(vx, vz); if (d < 2.6 && v > 8 && (dx * vx + dz * vz) / (d * v) > 0.3) this.knock(q, vx * 0.75 + dx * 4, vz * 0.75 + dz * 2); } }

  step(inp: Input, dt: number) {
    const c = this.player, lv = this.lv;
    if (this.countdown > 0) { this.countdown -= dt; const n = Math.ceil(this.countdown); if (n !== this.lastCount && n <= 3) { this.lastCount = n; this.ev.push({ t: 'count', n }); } c.gas = inp.gas; if (this.countdown > 0) return; const v = lv.start.v ?? 0; c.vx = Math.sin(c.yaw) * v; c.vz = Math.cos(c.yaw) * v; }
    const ended = this.won || !!this.lost; if (ended) { this.endT += dt; if (this.endT > 2.2) this.over = true; inp = { steer: 0, gas: 0, brake: this.won ? 0.5 : 0, hand: false, boost: false }; } else this.time += dt;
    const ox = c.x, oy = c.y, oz = c.z;
    if (this.loop) this.rideLoop(dt); else {
      const wasAir = c.air; stepCar(c, inp, dt, this.surf); this.walls(c);
      const f = this.floor(c.x, c.z, Math.max(c.y, oy)); const by = c.y + c.vy * dt - 0.5 * G * dt * dt;
      if (!wasAir) {
        if (f.y < c.y - 0.04 && f.y < by - 0.012) { // the ground drops away: airborne
          c.air = true; c.airT = 0; const from = this.floor(ox, oz, oy).pad; this.air = { x0: c.x, z0: c.z, t: 0, flip: 0, roll: 0, tw: from?.twist ?? 0 }; c.y = by; c.vy -= G * dt;
        } else { c.vy = clamp((f.y - c.y) / dt, -30, 26); c.y = f.y; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = 1.4; const a = this.floor(c.x + s * q, c.z + k * q, c.y + 1).y, b = this.floor(c.x - s * q, c.z - k * q, c.y + 1).y; const sl = Math.abs(a - b) < 4 ? Math.atan2(a - b, 2 * q) : 0; c.pitch += (-sl - c.pitch) * Math.min(1, dt * 14); c.roll *= 1 - Math.min(1, dt * 10); }
      } else this.fly(c, inp, dt, by, f.y);
      if (c.y < (lv.void ? -14 : -5)) this.fail('Lost it');
    }
    // Explosions queued by chain reactions
    for (let i = this.blow.length - 1; i >= 0; i--) { const b = this.blow[i]; b.t -= dt; if (b.t <= 0) { this.blow.splice(i, 1); this.explode(b.x, b.y, b.z); } }
    if (ended) return;
    c.nerve = Math.min(1, c.nerve + dt * 0.03);
    for (const b of lv.boosts) { const dx = c.x - b.x, dz = c.z - b.z; if (Math.abs(c.y - b.y) < 1.2 && Math.abs(dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw)) < b.w / 2 && Math.abs(dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) < 3) { const v = c.speed, add = 60 * dt; if (v < c.spec.vmax * 1.25) { c.vx += Math.sin(b.yaw) * add; c.vz += Math.cos(b.yaw) * add; } c.boosting = true; } }
    // Crossing tests for rings and gates
    const cross = (g: { x: number; z: number; yaw: number }) => { const s = Math.sin(g.yaw), k = Math.cos(g.yaw), a = (ox - g.x) * s + (oz - g.z) * k, b = (c.x - g.x) * s + (c.z - g.z) * k; return a * b <= 0 && a !== b ? Math.abs((c.x - g.x) * k - (c.z - g.z) * s) : -1; };
    for (const g of lv.rings) if (!g.got) { const l = cross(g); if (l >= 0 && Math.hypot(l, c.y + 0.6 - g.y) < g.r) { g.got = true; this.count++; c.nerve = Math.min(1, c.nerve + 0.2); this.ev.push({ t: 'score', pts: this.count, text: g.fire ? 'Ring of fire' : 'Ring' }); if (lv.goal === 'rings' && this.count >= lv.need && !lv.gates.length) this.win(); } }
    const g = lv.gates[this.gateIdx]; if (g) { const l = cross(g); if (l >= 0 && l < g.w / 2 + 1 && Math.abs(c.y - g.y) < 9) {
      if (!g.finish) { g.got = true; this.gateIdx++; this.ev.push({ t: 'score', pts: this.gateIdx, text: 'Checkpoint' }); }
      else if ((lv.goal === 'rings' && this.count < lv.need) || (lv.goal === 'tricks' && this.points < lv.need) || (lv.goal === 'jump' && this.best < lv.need)) this.fail(lv.goal === 'rings' ? 'Missed a ring' : lv.goal === 'jump' ? 'Not far enough' : 'Not enough style');
      else if (!c.air || c.y - g.y < 9) { g.got = true; this.win(); } } }
    for (const p of lv.props) if (!p.gone && Math.abs(p.y - c.y) < 1.8) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d > c.spec.halfL + 0.7) continue; const f = (p.x - c.x) * Math.sin(c.yaw) + (p.z - c.z) * Math.cos(c.yaw), l = -(p.x - c.x) * Math.cos(c.yaw) + (p.z - c.z) * Math.sin(c.yaw); if (Math.abs(f) > c.spec.halfL + 0.5 || Math.abs(l) > c.spec.halfW + 0.5) continue;
      if (p.kind === 'barrel' || p.kind === 'mine') { p.gone = true; this.explode(p.x, p.y, p.z, p.kind === 'mine' ? 7 : 9); if (p.kind === 'barrel') this.tick(); } else { this.knock(p, c.vx * 1.1 - Math.cos(c.yaw) * l * 4, c.vz * 1.1); c.vx *= 0.985; c.vz *= 0.985; } }
    for (const L of lv.loops) if (!L.done && !c.air) { const l = cross(L); if (l >= 0 && l < 5) { const need = Math.sqrt(5 * G * 0.72 * L.r); L.done = true; if (c.vf > need * 0.8) this.loop = { L, a: 0, v: c.vf }; else this.fail('Too slow for the loop'); } }
    if (lv.chase) { if (this.time > lv.chase.delay) { const prev = this.chaseZ; this.chaseZ += lv.chase.v * dt; if (Math.floor(prev / 9) !== Math.floor(this.chaseZ / 9)) { const w = (this.r() - 0.5) * 9; this.ev.push({ t: 'boom', x: this.pathX(this.chaseZ) + w, y: Math.max(0, this.floor(this.pathX(this.chaseZ), this.chaseZ, 60).y), z: this.chaseZ, r: 8 }); } if (this.chaseZ > c.z - 2) this.fail('Caught in the blast'); } }
    if (lv.bomb && this.time > 5) { if (c.speed < lv.bomb.v && !c.air) { this.fuse -= dt; if (this.fuse <= 0) { this.explode(c.x, c.y, c.z, 10); this.fail('The bomb went off'); } } else this.fuse = Math.min(3, this.fuse + dt * 0.5); }
    if (this.time > lv.time) this.fail('Out of time');
  }
  pathX(z: number) { const p = this.lv.path; let x = this.lv.start.x, pz = this.lv.start.z; for (const q of p) { if (z <= q[1]) return x + (q[0] - x) * clamp((z - pz) / (q[1] - pz || 1), 0, 1); x = q[0]; pz = q[1]; } return x; }
  private fly(c: Car, inp: Input, dt: number, by: number, ground: number) {
    const a = (this.air ??= { x0: c.x, z0: c.z, t: 0, flip: 0, roll: 0, tw: 0 }); a.t += dt; c.airT = a.t; c.vy -= G * dt; c.y = by;
    // Air control: brake pulls a backflip, brake + steer (or a twist ramp) barrel-rolls, steer alone nudges the nose.
    const trick = inp.brake > 0.3 && a.t > 0.12;
    if (trick && Math.abs(inp.steer) < 0.35) { a.flip += dt * 5.4; } else if (trick) a.roll += Math.sign(inp.steer) * dt * 6.2; else {
      const T = Math.PI * 2; a.flip = approach(a.flip, Math.round(a.flip / T) * T, dt * 5); if (a.tw) a.roll = approach(a.roll, a.tw * T, dt * 5.2); else a.roll = approach(a.roll, Math.round(a.roll / T) * T, dt * 5);
      c.yaw += clamp(-inp.steer, -1, 1) * dt * 0.5; const vv = c.speed, turn = -inp.steer * dt * 5; c.vx += Math.cos(c.yaw) * turn; c.vz -= Math.sin(c.yaw) * turn; const nv = c.speed || 1; c.vx *= vv / nv; c.vz *= vv / nv;
    }
    const nose = clamp(-Math.atan2(c.vy, Math.max(8, c.speed)) * 0.6, -0.6, 0.45);
    c.pitch = nose - a.flip; c.roll = a.roll; c.yawRate *= 1 - dt * 2;
    if (c.y <= ground) {
      const imp = -c.vy; c.y = ground; c.air = false; const T = Math.PI * 2, badF = Math.abs(wrap(a.flip)), badR = Math.abs(wrap(a.roll));
      const flips = Math.round(Math.abs(a.flip) / T), rolls = Math.round(Math.abs(a.roll) / T), dist = Math.hypot(c.x - a.x0, c.z - a.z0);
      this.ev.push({ t: 'land', f: imp }); c.vy = 0; c.roll = 0;
      if (badF > 1.15 || badR > 1.15) { c.hp = 0; this.explode(c.x, c.y, c.z, 6); this.fail('Landed on the roof'); }
      else {
        if (a.t > 0.55) { const pts = Math.round((dist * 6 + flips * 900 + rolls * 800) / 10) * 10; this.points += pts; const nm = [flips ? (flips > 1 ? flips + '\u00d7 ' : '') + 'Backflip' : '', rolls ? (rolls > 1 ? rolls + '\u00d7 ' : '') + 'Barrel roll' : ''].filter(Boolean).join(' + '); this.ev.push({ t: 'score', pts, text: nm || Math.round(dist) + ' m jump' }); }
        if (dist > this.best && a.t > 0.4) this.best = dist;
        if (imp > 24) { c.hp -= (imp - 24) * 0.02; c.vx *= 0.85; c.vz *= 0.85; }
        const t = this.lv.target; if (t && this.lv.goal === 'target' && this.landed === null && a.t > 0.6) { const d = Math.hypot(c.x - t.x, c.z - t.z); this.landed = d; if (d <= this.lv.need) this.win(); else this.fail(`Missed by ${Math.round(d - this.lv.need)} m`); }
      }
      this.air = null;
    }
  }
  private rideLoop(dt: number) {
    const q = this.loop!, c = this.player, L = q.L; c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
    q.v = Math.max(9, q.v - G * 0.72 * Math.sin(q.a) * dt); q.a += (q.v / L.r) * dt; const a = Math.min(q.a, Math.PI * 2), f = Math.sin(a) * L.r, side = (a / (Math.PI * 2)) * 4.2 - 2.1;
    c.x = L.x + Math.sin(L.yaw) * f - Math.cos(L.yaw) * side; c.z = L.z + Math.cos(L.yaw) * f + Math.sin(L.yaw) * side; c.y = L.y + (1 - Math.cos(a)) * L.r; c.yaw = L.yaw; c.pitch = -a; c.roll = 0; c.vx = Math.sin(L.yaw) * q.v; c.vz = Math.cos(L.yaw) * q.v; c.vy = 0; c.air = false;
    if (q.a >= Math.PI * 2) { c.pitch = 0; this.loop = null; this.points += 600; this.count += this.lv.goal === 'rings' ? 0 : 0; this.ev.push({ t: 'score', pts: 600, text: 'Loop the loop' }); }
  }
  /** Push out of the sides of anything too tall to drive onto. */
  private walls(c: Car) {
    for (const p of this.pads) {
      const { lx, lz } = this.local(p, c.x, c.z), hw = p.w / 2 + 0.9, hl = p.l / 2 + 1.2; if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;
      const top = p.h0 + (p.h1 - p.h0) * clamp(lz / p.l + 0.5, 0, 1); if (top <= c.y + 0.75 || c.y + 1.2 < (p.base ?? (p.kind === 'road' || p.kind === 'roof' ? Math.min(p.h0, p.h1) - 2 : -1e3))) continue;
      const ex = hw - Math.abs(lx), ez = hl - Math.abs(lz), s = Math.sin(p.yaw), k = Math.cos(p.yaw); let nx: number, nz: number, d: number;
      if (ex < ez) { const g = Math.sign(lx) || 1; nx = k * g; nz = -s * g; d = ex; } else { const g = Math.sign(lz) || 1; nx = s * g; nz = k * g; d = ez; }
      c.x += nx * d; c.z += nz * d; const vn = -(c.vx * nx + c.vz * nz); if (vn > 0) { c.vx += nx * vn * 1.3; c.vz += nz * vn * 1.3; if (vn > 3) { this.ev.push({ t: 'hit', x: c.x - nx, y: c.y + 0.6, z: c.z - nz, f: vn, a: c }); c.hp -= Math.max(0, vn - 9) * 0.02 / c.spec.tough; if (c.hp <= 0) this.fail('Wrecked'); } }
    }
  }
}
/** Follows the level's route by chasing a point just ahead on it. Used to prove every level can be finished. */
export function stuntBot(s: StuntSim, st: { i: number; flip?: boolean }, care = 1): Input {
  const c = s.player, P: [number, number][] = [[s.lv.start.x, s.lv.start.z], ...s.lv.path];
  const seg = (i: number) => { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 0.01; return { a, ux: dx / l, uz: dz / l, l }; };
  let g = seg(st.i), t = (c.x - g.a[0]) * g.ux + (c.z - g.a[1]) * g.uz;
  while (t > g.l && st.i < P.length - 2) { st.i++; g = seg(st.i); t = (c.x - g.a[0]) * g.ux + (c.z - g.a[1]) * g.uz; }
  const v = c.speed; let rem = Math.max(0, t) + 4 + v * 0.26, j = st.i, q = g; while (rem > q.l && j < P.length - 2) { rem -= q.l; q = seg(++j); }
  const want = wrap(Math.atan2(q.a[0] + q.ux * rem - c.x, q.a[1] + q.uz * rem - c.z) - c.yaw);
  let vt = 99, d = g.l - t, y = Math.atan2(g.ux, g.uz); for (let k = st.i + 1; k < P.length - 1 && d < 160; k++) { const n = seg(k), y1 = Math.atan2(n.ux, n.uz), a = Math.abs(wrap(y1 - y)); if (a > 0.12) vt = Math.min(vt, Math.sqrt((care * 11 / (a * a + 0.12) + 9 * care) ** 2 + 2 * 16 * Math.max(0, d - 8))); y = y1; d += n.l; }
  if (Math.abs(want) > 0.5) vt = Math.min(vt, 12);
  return { steer: clamp(-want * 3.6 + c.yawRate * 0.15, -1, 1), gas: v < vt ? 1 : 0, brake: c.air ? (st.flip && s.air && s.air.flip < 5.9 ? 1 : 0) : v > vt + 1.5 ? 0.8 : 0, hand: false, boost: v < vt && Math.abs(want) < 0.1 };
}
