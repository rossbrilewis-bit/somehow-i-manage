import { clamp, lerp, range, rng, wrap, type Rng } from './util';
import { STEP, Track } from './track';
import { Car, collide, noInput, stepCar, zoneOf, type Hit, type Input, type Livery, type Mods, type Spec, type Surface } from './car';
import type { Ev, Sim } from './sim'; import { glide } from './remote';

export interface Entrant { name: string; livery: Livery; mods: Mods; /** 0..1 how quick the driver is */ skill: number; aggr: number; player?: boolean; id?: string; /** WiFi: driven on another phone, by a person */ remote?: boolean; human?: boolean }
export interface RaceOpts {
  track: Track; spec: Spec; grid: Entrant[]; laps: number; seed: number;
  /** 0 easy .. 1 hard */ difficulty: number;
  mode: 'race' | 'quali' | 'trial' | 'attract'; damage: number; banger?: boolean; /** WiFi race: the room decides when it is over */ net?: boolean;
}
interface Mind { e: Entrant; pace: number; off: number; offT: number; wob: number; boostT: number; slow: number }

export class RaceSim implements Sim {
  kind = 'race' as const;
  cars: Car[] = []; player!: Car; time = 0; ev: Ev[] = []; over = false;
  minds: Mind[] = []; order: Car[] = []; countdown = 4; started = false; overT = 0;
  prof: Float32Array; ideal: number; track: Track; r: Rng;
  private hits: Hit[] = []; private lastPlace = 0; private revT = 0; private surf: Surface = { grip: 1, drag: 0, top: 1 };
  private nearT = 0; wrongT = 0; private lastCount = 5; private jump = false;
  overtakes = 0; contacts = 0; bestStreak = 0;
  constructor(public o: RaceOpts) {
    this.track = o.track; this.r = rng(o.seed);
    const p = o.track.profile(o.spec); this.prof = p.v; this.ideal = p.lap;
    o.grid.forEach((e, i) => {
      const c = new Car(o.spec, e.livery, e.name); c.mods = { ...e.mods }; c.isPlayer = !!e.player; c.remote = !!e.remote; c.human = !!e.human;
      const rolling = o.mode === 'quali' || o.mode === 'trial';
      const gap = o.spec.halfL * 2 + 3.2, s = rolling ? -160 : -(10 + i * gap), q = o.track.at(s, rolling ? 0 : (i % 2 ? 1 : -1) * o.track.hw * 0.36);
      c.place3(q.x, q.y, q.z, q.yaw); o.track.locate(c.x, c.z, -1, c.loc); c.prog = s; c.lap = 0;
      if (rolling) { const v = o.spec.vmax * 0.7; c.vx = Math.sin(q.yaw) * v; c.vz = Math.cos(q.yaw) * v; }
      this.cars.push(c); if (e.player) this.player = c;
      this.minds.push({ e, pace: 1, off: 0, offT: 0, wob: this.r() * 9, boostT: range(this.r, 6, 20), slow: 0 });
    });
    this.player ??= this.cars[0]; this.order = this.cars.slice();
    if (o.mode === 'quali' || o.mode === 'trial') { this.countdown = 0; this.started = true; }
    if (o.mode === 'attract') { this.countdown = 0; this.started = true; }
    this.rank(); this.lastPlace = this.player.place;
  }
  get totalLaps() { return this.o.laps; }
  /** AI cornering and straight-line pace as a fraction of the ideal profile. */
  private paceOf(m: Mind, c: Car) {
    const d = this.o.difficulty, spread = lerp(0.12, 0.07, d);
    let p = lerp(0.845, 0.965, d) + (m.e.skill - 0.5) * spread;
    if (this.o.mode === 'race' && !c.isPlayer) { // light elastic so races stay close
      let gap = c.prog - this.player.prog; if (this.o.net) for (const h of this.cars) if (h.human && Math.abs(c.prog - h.prog) < Math.abs(gap)) gap = c.prog - h.prog;
      p -= clamp(gap / 400, -1, 1) * lerp(0.05, 0.022, d);
    }
    return p + Math.sin(this.time * 0.35 + m.wob) * 0.008;
  }
  private think(c: Car, m: Mind, inp: Input, dt: number) {
    const t = this.track, L = c.loc, v = Math.max(2, c.vf), n = t.n, room = t.hw - c.spec.halfW - 0.4;
    m.pace = this.paceOf(m, c);
    // Traffic: look for the closest car ahead in our path, pick the roomier side.
    m.offT -= dt; let slowFor = 99;
    for (const o of this.cars) if (o !== c) {
      let ds = o.prog - c.prog; if (ds > t.len / 2) ds %= t.len; if (ds < -4 || ds > 12 + v * 0.9) continue;
      const lat = o.loc.d - L.d, close = v - o.vf, wide = c.spec.halfW + o.spec.halfW + 0.7;
      if (Math.abs(ds) < c.spec.halfL * 2 + 0.6 && Math.abs(lat) < wide + 0.6 && m.e.aggr < 0.75) { m.off += clamp(-Math.sign(lat || 1) * dt * 5, -1, 1); m.offT = Math.max(m.offT, 0.4); }
      else if (ds > 2 && Math.abs(lat) < wide && close > -1) {
        if (m.offT <= 0) { const side = o.loc.d > 0 ? -1 : 1; m.off = clamp(o.loc.d + side * (wide + 1), -room, room) - this.lineAt(L.i + 6); m.offT = 1.2 + this.r(); }
        if (ds < c.spec.halfL * 2 + 2.5 && m.e.aggr < 0.9 && !this.o.banger) slowFor = Math.min(slowFor, o.vf + 2.5);
      }
    }
    if (m.offT <= 0) m.off *= 1 - Math.min(1, dt * 1.2);
    const look = 7 + v * 0.42, li = L.i + Math.round(look / STEP);
    const d = clamp(this.lineAt(li) + m.off + Math.sin(this.time * 0.8 + m.wob) * 0.4, -room, room);
    const j = ((li % n) + n) % n, tx = t.x[j] - t.tz[j] * d, tz = t.z[j] + t.tx[j] * d;
    const want = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw);
    inp.steer = clamp(-want * 3.4 + c.yawRate * 0.12, -1, 1);
    let vt = 1e9; for (let q = 0; q <= 3; q++) vt = Math.min(vt, this.prof[(L.i + q) % n]);
    // Driver pace, minus a penalty when badly off line
    vt = vt * m.pace * Math.sqrt(c.mods.grip); if (vt > c.spec.vmax * 0.9 * m.pace) vt = c.spec.vmax * lerp(0.93, 1, m.pace) * 1.1;
    vt = Math.min(vt, slowFor); if (Math.abs(want) > 0.5) vt = Math.min(vt, 16);
    if (m.slow > 0) { m.slow -= dt; vt *= 0.8; }
    inp.gas = v < vt ? 1 : 0; inp.brake = v > vt + 1.2 ? clamp((v - vt) / 5, 0.25, 1) : 0;
    m.boostT -= dt; inp.boost = m.boostT < 0 && c.nerve > 0.1 && Math.abs(want) < 0.08; if (m.boostT < -2) m.boostT = range(this.r, 8, 24);
    // Reverse out if pinned
    if (c.stuckT > 1.4) { inp.gas = 0; inp.brake = 1; inp.steer *= -1; }
  }
  private lineAt(i: number) { const n = this.track.n; return this.track.line[((i % n) + n) % n]; }
  private ai = noInput();

  step(inp: Input, dt: number) {
    if (this.countdown > 0) {
      this.countdown -= dt; const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n <= 3) { this.lastCount = n; this.ev.push({ t: 'count', n }); }
      if (inp.gas > 0.1) this.revT += dt; else this.revT = 0;
      this.player.gas = inp.gas; // rev on the line
      if (this.countdown > 0) return;
      this.started = true;
      // Perfect start: press the gas during the last second, not before.
      if (this.revT > 0.05 && this.revT < 1) { this.player.nerve = Math.min(1, this.player.nerve + 0.35); this.jump = true; this.ev.push({ t: 'nerve', text: 'Perfect start' }); }
    }
    this.time += dt;
    const t = this.track, racing = this.o.mode !== 'attract';
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i], m = this.minds[i]; let use = inp; if (c.remote) { this.follow(c, dt); continue; }
      if (!c.isPlayer || c.finished || !racing) { use = this.ai; this.think(c, m, use, dt); if (c.finished) { use.gas *= 0.7; use.boost = false; } }
      if (c.out) { use = noInput(); }
      if (c.isPlayer && this.jump && this.time < 1.6) c.nerve = Math.max(c.nerve, 0.4);
      const ad = Math.abs(c.loc.d), off = ad > t.hw + 0.4, dirt = t.def.dirt;
      this.surf.grip = off ? 0.62 : dirt ? 0.8 : 1; this.surf.drag = off ? 3 : 0; this.surf.top = off ? 0.55 : 1;
      const launch = this.time < 2.5 ? c.mods.launch : 1, p = c.mods.power; c.mods.power *= launch;
      stepCar(c, use, dt, this.surf); c.mods.power = p;
      if (dirt && c.speed > 14 && Math.abs(c.steer) > 0.5) c.skid = Math.max(c.skid, 0.5);
      this.track3(c, dt);
    }
    collide(this.cars, this.hits);
    for (const h of this.hits) this.onHit(h);
    this.drafts(dt); this.rank();
    if (racing && this.started) this.playerStuff(dt);
  }
  /** A car driven on another phone: place it on the road, and notice when it is wrecked. */
  private follow(c: Car, dt: number) {
    glide(c, dt); const L = this.track.locate(c.x, c.z, c.loc.i, c.loc); c.y = L.y; c.pitch = -Math.atan(L.slope) * Math.cos(wrap(c.yaw - Math.atan2(L.tx, L.tz))); const s = c.ghost?.last; if (!s) return;
    if (s.hp < c.hp - 0.015) this.ev.push({ t: 'hit', x: c.x + Math.sin(c.yaw) * c.spec.halfL, y: c.y + 0.6, z: c.z + Math.cos(c.yaw) * c.spec.halfL, f: 6, a: c }); c.hp = s.hp;
    if (s.out && !c.out) { c.out = true; this.ev.push({ t: 'wreck', car: c }); }
  }
  private track3(c: Car, dt: number) {
    const t = this.track, prev = c.loc.s, L = t.locate(c.x, c.z, c.loc.i, c.loc), w = t.wall - c.spec.halfW;
    if (Math.abs(L.d) > w) {
      const sg = Math.sign(L.d), nx = -L.tz * sg, nz = L.tx * sg, over = Math.abs(L.d) - w;
      c.x -= nx * over; c.z -= nz * over; L.d = w * sg;
      const vn = c.vx * nx + c.vz * nz;
      if (vn > 0) {
        const v0 = c.speed, sharp = clamp(vn / (v0 + 1), 0, 1);
        c.vx -= nx * vn * 1.3; c.vz -= nz * vn * 1.3;
        const keep = 1 - 0.55 * sharp * clamp((vn - 1) / 6, 0, 1) - (v0 > 8 ? 0.3 * dt : 0); c.vx *= keep; c.vz *= keep;
        const face = Math.atan2(L.tx, L.tz), dy = wrap(face - c.yaw);
        if (Math.abs(dy) < 1.9) { c.yawRate += dy * Math.min(1, vn / 14) * 3.4; c.yaw += dy * Math.min(1, dt * 3); } c.driftDir = 0;
        if (vn > 2.5) {
          this.ev.push({ t: 'hit', x: c.x + nx * c.spec.halfW, y: c.y + 0.5, z: c.z + nz * c.spec.halfW, f: vn, a: c });
          if (vn > 7) { this.hurt(c, (vn - 6) * 0.009, zoneOf(c, c.x + nx, c.z + nz)); if (vn > 16) c.daze = 0.9; }
        }
      }
    }
    c.y = L.y; c.pitch = -Math.atan(L.slope) * Math.cos(wrap(c.yaw - Math.atan2(L.tx, L.tz)));
    let ds = L.s - prev; if (ds > t.len / 2) ds -= t.len; if (ds < -t.len / 2) ds += t.len;
    c.prog += ds;
    if (this.started && !c.finished) {
      c.lapT += dt;
      if (c.prog >= (c.lap + 1) * t.len || (c.lap === 0 && c.laps.length === 0 && c.prog >= 0 && c.prog - ds < 0)) {
        if (c.prog < t.len * 0.5) c.lapT = 0; // crossed the line for the first time
        else {
          c.lap++; const best = c.lapT < c.best; c.best = Math.min(c.best, c.lapT); c.laps.push(c.lapT);
          if (c.isPlayer) this.ev.push({ t: 'lap', car: c, time: c.lapT, best: best && c.laps.length > 1 });
          c.lapT = 0;
          if (c.lap >= this.o.laps && this.o.mode !== 'attract') this.finish(c);
          else if (c.isPlayer && c.lap === this.o.laps - 1 && this.o.laps > 1) this.ev.push({ t: 'msg', text: 'Final lap' });
        }
      }
    }
    // Unstick
    if (this.started && !c.finished && c.speed < 5 && !c.out) c.stuckT += dt; else if (c.speed > 7) c.stuckT = 0;
    const wrong = Math.cos(wrap(c.yaw - Math.atan2(L.tx, L.tz))) < -0.3;
    if (c.isPlayer) this.wrongT = wrong && c.speed > 3 ? this.wrongT + dt : 0;
    if (c.isPlayer && this.started && !c.finished && !c.out && c.stuckT > 2.2 && c.gas + c.brake > 0) { this.reset(c); this.ev.push({ t: 'msg', text: 'Back on track' }); }
    if (!c.isPlayer && (c.stuckT > 3.5 || (wrong && c.speed < 8 && c.stuckT > 1))) this.reset(c);
  }
  reset(c: Car) { const q = this.track.at(c.loc.s, clamp(c.loc.d, -3, 3)); c.place3(q.x, q.y, q.z, q.yaw); c.vx = Math.sin(q.yaw) * 8; c.vz = Math.cos(q.yaw) * 8; c.stuckT = 0; c.daze = 0; }
  private finish(c: Car) {
    c.finished = this.time;
    if (c.isPlayer) { this.ev.push({ t: 'done' }); }
  }
  private hurt(c: Car, amt: number, zone: number) {
    if (c.remote) return; amt *= this.o.damage / (c.spec.tough * c.mods.tough); if (!amt) return;
    c.zones[zone] = Math.max(0, c.zones[zone] - amt * 2); c.hp = Math.max(this.o.banger ? 0 : 0.15, c.hp - amt);
    c.mods.top = Math.min(c.mods.top, 0.9 + 0.12 * Math.min(1, c.hp + 0.2)); // a battered car loses a little speed, never the race
    if (this.o.banger && c.hp <= 0 && !c.out) { c.out = true; this.ev.push({ t: 'wreck', car: c }); if (c.isPlayer) { this.ev.push({ t: 'msg', text: 'Wrecked', tone: 'bad' }, { t: 'done' }); c.finished = this.time + 999; } }
  }
  private onHit(h: Hit) {
    this.ev.push({ t: 'hit', x: h.x, y: h.a.y + 0.5, z: h.z, f: h.rel * 0.7, a: h.a, b: h.b });
    if (h.rel > 4) { const d = (h.rel - 3) * (this.o.banger ? 0.012 : 0.009); this.hurt(h.a, d, zoneOf(h.a, h.x, h.z)); this.hurt(h.b, d, zoneOf(h.b, h.x, h.z)); }
    const p = this.player; if ((h.a !== p && h.b !== p) || p.hitCd > 0 || h.rel < 1.2 || p.finished) return;
    p.hitCd = 0.8; this.contacts++; const o = h.a === p ? h.b : h.a, mine = h.a === p ? h.va : h.vb;
    if (this.o.banger && h.rel > 5 && mine > h.rel * 0.4) { const pts = Math.round(h.rel * 5); p.score += pts; p.hits++; this.ev.push({ t: 'score', pts, text: 'Big hit' }); }
    p.nerve = Math.min(1, p.nerve + 0.07 * p.mods.nerve); this.ev.push({ t: 'nerve', text: 'Rubbin\u2019' });
    const mi = this.minds[this.cars.indexOf(o)]; if (h.rel > 5 && mi) mi.slow = 0.7;
  }
  private drafts(dt: number) {
    for (const c of this.cars) {
      let best = 0; const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      if (c.vf > c.spec.vmax * 0.4) for (const o of this.cars) if (o !== c) {
        const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k; if (f < 4 || f > 32) continue;
        const l = Math.abs(-dx * k + dz * s); if (l < 2.2) best = Math.max(best, 1 - f / 40);
      }
      c.draft += (best - c.draft) * Math.min(1, dt * 3);
      c.nerve = Math.min(1, c.nerve + dt * (0.012 + c.draft * 0.09) * c.mods.nerve);
    }
  }
  private rank() {
    this.order.sort((a, b) => (a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : Number(a.out) - Number(b.out) || b.prog - a.prog));
    this.order.forEach((c, i) => (c.place = i + 1));
  }
  private playerStuff(dt: number) {
    const p = this.player;
    if (p.finished) { this.overT += dt; if (this.overT > 3.2 && !this.o.net) this.over = true; return; }
    if (p.place < this.lastPlace && this.time > 4) { this.overtakes += this.lastPlace - p.place; p.nerve = Math.min(1, p.nerve + 0.14 * p.mods.nerve); this.ev.push({ t: 'pass' }, { t: 'nerve', text: 'Overtake' }); }
    this.lastPlace = p.place;
    // Door to door
    let near = false;
    if (p.vf > p.spec.vmax * 0.35) for (const o of this.cars) if (o !== p) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < p.spec.halfL * 2 + 0.4) near = true; }
    if (near) { this.nearT += dt; p.nerve = Math.min(1, p.nerve + dt * 0.08 * p.mods.nerve); if (this.nearT > 1.6) { this.nearT = 0; this.ev.push({ t: 'nerve', text: 'Door to door' }); } } else this.nearT = 0;
    // Clean-air dive under braking next to a rival counts through the same meter: rewards late braking.
    if (this.o.mode === 'quali' && p.lap >= 1) p.finished ||= this.time;
  }
  /** Classification, with a projected time for anyone still running. */
  results() {
    const T = this.track.len * this.o.laps, end = this.time;
    return this.order.map(c => {
      const e = this.o.grid[this.cars.indexOf(c)];
      const time = c.out ? Infinity : c.finished ? c.finished : end + Math.max(0.05, T - c.prog) / (T / Math.max(this.ideal * this.o.laps * 1.12, 1));
      return { car: c, e, time, best: c.best, out: c.out };
    }).sort((a, b) => (a.time === b.time ? b.car.prog - a.car.prog : a.time - b.time));
  }
}
