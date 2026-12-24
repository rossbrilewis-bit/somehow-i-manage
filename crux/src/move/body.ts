// One athlete's body. step() takes the stick and four buttons and moves it by one tick.
// The state is a flat bag of numbers so it can be copied, rewound and sent over the air. No graphics, no game rules.
import { DEG, PI, TAU, angleBetween, atan2, clamp, cos, headingOf, len, lerp, sat, sin, smooth, toward, wrap } from './dmath';
import type { Tuning } from './tuning';
import type { Hit, Pipe, World } from './world';

/** x,z: where the stick points in the world, length 0 to 1. Buttons are true while held. */
export interface Input { x: number; z: number; jump: boolean; slide: boolean; grab: boolean; dash: boolean }
export const NO_INPUT: Input = { x: 0, z: 0, jump: false, slide: false, grab: false, dash: false };

export enum S { Run, Cut, Dash, Slide, Air, Vault, Climb, Hang, Bar, Spin, Pole, Wall, Roll, Under, Land, Out, /** the climbing states, run by climb/climber.ts: hands on rock, flying between holds, hanging on the rope */ Rock, Leap, Rope }
export type Move = 'step' | 'cut' | 'dash' | 'slide' | 'rise' | 'jump' | 'land' | 'roll' | 'vault' | 'climb' | 'grab' | 'swing' | 'launch' | 'spin' | 'kick' | 'bump' | 'drop' | 'grabturn' | 'hold' | 'catch' | 'slip' | 'none' | 'leap' | 'clip' | 'rope' | 'crack' | 'break' | 'bell' | 'splash' | 'top';
export interface Told { k: Move; v: number; x: number; y: number; z: number; who: number }

export const RADIUS = 0.26, TALL = 1.78, DUCK = 1.08, LOW = 0.62, HANG = 2.04, STEP = 0.32, BAR_L = 1.12;

export interface Body {
  s: S; t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number;
  on: number; nx: number; ny: number; nz: number; h: number; floor: number;
  /** remembered presses, so a button pressed a touch early still counts */ jb: number; sb: number; gb: number; db: number; pj: number; ps: number; pg: number; pd: number;
  coy: number; cool: number; cutCool: number; rise: number; drive: number; rest: number; slideCool: number; let: number; /** a jump pressed early, waiting for the right step */ wait: number;
  /** stride position: 0 left foot lands, 0.5 right foot lands */ ph: number; foot: number;
  /** the current move: hand or pivot point a, start b, end c, direction d, how long T, speeds v0 v1, which side, which object, variant */
  ax: number; ay: number; az: number; bx: number; by: number; bz: number; cx: number; cy: number; cz: number; dx: number; dz: number; T: number; v0: number; v1: number; side: number; box: number; pipe: number; kind: number; p: number; q: number; r: number;
  who: number; n: number;
}
export const newBody = (who: number, x: number, y: number, z: number, yaw: number): Body => ({
  s: S.Run, t: 0, x, y, z, vx: 0, vy: 0, vz: 0, yaw, on: 1, nx: 0, ny: 1, nz: 0, h: TALL, floor: y, jb: 0, sb: 0, gb: 0, db: 0, pj: 0, ps: 0, pg: 0, pd: 0,
  coy: 0, cool: 0, cutCool: 0, rise: 0, drive: 0, rest: 0, slideCool: 0, let: 0, wait: 0, ph: 0, foot: 1, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, cx: 0, cy: 0, cz: 0, dx: 0, dz: 1, T: 0, v0: 0, v1: 0, side: 1, box: -1, pipe: -1, kind: 0, p: 0, q: 0, r: 0, who, n: 0,
});
export const copyBody = (to: Body, from: Body) => Object.assign(to, from);
export const speedOf = (b: Body) => len(b.vx, b.vz);

const EARLY = 0.16, hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 }, hit2: Hit = { ...hit };
/** Small stick movements walk, wider ones run. */
export const stickSpeed = (m: number, t: Tuning) => (m < 0.1 ? 0 : m < 0.5 ? lerp(0.7, t.walk, (m - 0.1) / 0.4) : lerp(t.walk, t.top, smooth((m - 0.5) / 0.38)));

/** Something in the way, and what could be done about it. */
export interface Ahead { d: number; h: number; depth: number; far: number; box: number; pipe: number; nx: number; nz: number; grip: boolean; x: number; z: number }

export class Mover {
  /** stick this tick */ private wx = 0; private wz = 0; private m = 0; private wa = 0;
  constructor(public world: World, public tun: Tuning, public tell: (e: Told) => void = () => {}) {}

  step(b: Body, i: Input, dt: number) {
    const T = this.tun; b.n++; b.t += dt; let m = len(i.x, i.z); if (m > 1) { i = { ...i, x: i.x / m, z: i.z / m }; m = 1; }
    this.m = m < 0.1 ? 0 : m; if (this.m) { this.wx = i.x / m; this.wz = i.z / m; this.wa = headingOf(this.wx, this.wz); } else { this.wx = sin(b.yaw); this.wz = cos(b.yaw); this.wa = b.yaw; }
    const down = (now: boolean, was: number) => now && !was;
    b.jb = down(i.jump, b.pj) ? EARLY : Math.max(0, b.jb - dt); b.sb = down(i.slide, b.ps) ? EARLY : Math.max(0, b.sb - dt); b.gb = down(i.grab, b.pg) ? 0.3 : Math.max(0, b.gb - dt); b.db = down(i.dash, b.pd) ? EARLY : Math.max(0, b.db - dt);
    const letGo = !i.grab && b.pg; b.pj = +i.jump; b.ps = +i.slide; b.pg = +i.grab; b.pd = +i.dash;
    for (const k of ['cool', 'cutCool', 'rise', 'drive', 'rest', 'slideCool', 'let', 'wait'] as const) b[k] = Math.max(0, b[k] - dt);
    b.coy = b.on ? 0.09 : Math.max(0, b.coy - dt);
    switch (b.s) {
      case S.Run: this.run(b, i, dt, T); break; case S.Cut: this.cut(b, i, dt, T); break; case S.Dash: this.dash(b, i, dt, T); break; case S.Slide: this.slide(b, i, dt, T); break;
      case S.Air: this.air(b, i, dt, T); break; case S.Vault: this.vault(b, dt); break; case S.Climb: this.climb(b, dt); break; case S.Hang: this.hang(b, i, dt, T); break;
      case S.Bar: this.bar(b, i, dt, T, !!letGo); break; case S.Spin: this.spin(b, i, dt, T); break; case S.Pole: this.pole(b, i, dt, T); break; case S.Wall: this.wall(b, dt, T); break;
      case S.Roll: this.roll(b, i, dt); break; case S.Under: this.under(b, dt); break; case S.Land: this.land(b, i, dt, T); break; case S.Out: this.out(b, dt); break;
    }
    b.yaw = wrap(b.yaw); b.floor = b.on ? b.y : Math.max(-20, this.world.floor(b.x, b.z, b.y + 0.4, 12, hit2));
  }

  /** What each button would do right now, for showing on the controls. Changes nothing. */
  peek(b: Body, i: Input): { jump: string; slide: string; grab: string } {
    const o = { jump: '', slide: '', grab: '' }, w = this.world, sp = speedOf(b), m = len(i.x, i.z); if (b.s === S.Hang) return { jump: 'up', slide: 'drop', grab: '' }; if (b.s === S.Bar) return { jump: 'let go', slide: 'drop', grab: 'hold' }; if (b.s === S.Pole) return { jump: 'leap', slide: 'drop', grab: 'hold' }; if (b.s === S.Spin) return { jump: 'jump', slide: '', grab: 'hold' };
    if (b.s !== S.Run && b.s !== S.Air && b.s !== S.Dash && b.s !== S.Cut) return o; const a = sp > 1.5 ? headingOf(b.vx, b.vz) : m > 0.1 ? headingOf(i.x, i.z) : b.yaw, dx = sin(a), dz = cos(a), far = 1.1 + sp * 0.32;
    const e = b.on ? this.ahead(b, dx, dz, far) : null; if (e && -(e.nx * dx + e.nz * dz) > 0.3) { if (e.h <= 1.36) { o.jump = e.depth > 1.5 || (e.pipe < 0 && e.depth > 0.7 && speedOf(b) < 2.4) ? 'step up' : 'vault'; if (e.pipe >= 0 && e.h > 0.75) o.slide = 'under'; } else if (e.grip && e.h <= 3.15) o.jump = o.grab = 'climb'; }
    for (const p of w.poles) { const x = p.ax - b.x, z = p.az - b.z, d = len(x, z), y0 = Math.min(p.ay, p.ay + p.uy * p.len); if (y0 > b.y + 0.9 || y0 + p.len < b.y + 1.5 || d > this.tun.grabReach + sp * 0.12 || (sp > 2.4 && x * dx + z * dz < -0.2)) continue; o.grab = sp > 2.6 ? 'spin' : 'climb'; }
    if (!o.grab) for (const p of w.bars) { const h = p.ay - b.y; if (h < 1.25 || h > 2.95) continue; const t = this.meet(b, p, dx, dz); if (t < 0 || t > far) continue; o.grab = h > 1.9 ? 'swing' : 'under'; if (h <= 1.9) o.slide = 'under'; }
    return o;
  }

  private go(b: Body, s: S, keepT = 0) { b.s = s; b.t = keepT; }
  private say(b: Body, k: Move, v = 0) { this.tell({ k, v, x: b.x, y: b.y, z: b.z, who: b.who }); }
  private face(b: Body, to: number, rate: number, dt: number) { b.yaw += clamp(angleBetween(b.yaw, to), -rate * dt, rate * dt); }

  // ------------------------------------------------------------------ on the floor
  private run(b: Body, i: Input, dt: number, T: Tuning) {
    if (!b.on) { this.go(b, S.Air); this.air(b, i, dt, T); return; }
    let sp = speedOf(b);
    if (this.floorMoves(b, i, T, sp)) return;
    const duck = i.slide || !this.world.room(b.x, b.y, b.z, TALL - 0.06), h = duck ? DUCK : TALL; b.h = toward(b.h, h, dt * 7);
    const up = clamp((b.nx * b.vx + b.nz * b.vz) / Math.max(sp, 0.5), -0.7, 0.7), hill = 1 + up * 0.45; // running uphill is slower, downhill faster
    if (b.wait > 0 && sp > 1) { this.wx = b.vx / sp; this.wz = b.vz / sp; this.wa = headingOf(b.vx, b.vz); }
    let want = stickSpeed(this.m, T) * Math.min(1.12, hill); if (duck) want = Math.min(want, 3.1);
    const weary = b.rest > 0 ? 0.45 : 1, push = T.push * (b.drive > 0 ? T.drive : 1) * weary * (b.rise > 0 ? 0.6 : 1);
    if (sp < 2.6 || !this.m) { // slow enough to step any way at once
      const tx = this.m ? this.wx * want : 0, tz = this.m ? this.wz * want : 0, dx = tx - b.vx, dz = tz - b.vz, d = len(dx, dz), a = (this.m ? push * 1.15 : sp > 2.6 ? T.brake : T.brake * 0.9) * dt, k = d > a ? a / d : 1; b.vx += dx * k; b.vz += dz * k;
    } else {
      const va = headingOf(b.vx, b.vz), off = angleBetween(va, this.wa), need = Math.abs(off), room = 0.72 + Math.max(0, 4.4 - sp) * 0.3;
      if (need > room && b.cutCool <= 0 && b.rise <= 0.05) { this.startCut(b, T, sp, need, off > 0 ? 1 : -1); return; }
      const turn = Math.min(need, (T.corner * weary) / Math.max(sp, 1.5) * dt), na = va + (off > 0 ? turn : -turn); sp -= turn * sp * 0.16; // leaning into a bend costs a little
      if (need > 1.2) sp = Math.max(1.5, sp - T.brake * 0.8 * dt); else if (sp < want) sp = Math.min(want, sp + push * Math.max(0.05, 1 - (sp / Math.max(want, T.top * 0.98)) * (sp / Math.max(want, T.top * 0.98))) * dt + 0.25 * dt); else sp = Math.max(want, sp - (want < sp - 1.5 ? T.brake * 0.75 : 3.2) * dt);
      b.vx = sin(na) * sp; b.vz = cos(na) * sp;
    }
    sp = speedOf(b); const aim = this.m ? (sp > 1.2 ? headingOf(b.vx, b.vz) + clamp(angleBetween(headingOf(b.vx, b.vz), this.wa), -0.5, 0.5) : this.wa) : b.yaw;
    this.face(b, aim, sp > 3 ? 11 : 13, dt); this.stride(b, sp, dt); this.travel(b, dt, h, true);
  }
  /** Buttons that work from any running position. */
  private floorMoves(b: Body, i: Input, T: Tuning, sp: number): boolean {
    if (b.db > 0 && b.cool <= 0) { this.startDash(b, T, sp); return true; }
    if (b.jb > 0 && this.jump(b, i, T, sp)) return true;
    if ((b.gb > 0 || i.grab) && b.let <= 0 && this.grab(b, i, T, sp)) return true;
    if (b.sb > 0 && b.slideCool <= 0 && sp > 2.8) { this.startSlide(b, T, sp); return true; }
    return false;
  }
  private stride(b: Body, sp: number, dt: number) {
    if (sp < 0.15) return; const was = b.ph, cycle = strideLen(sp); b.ph = (b.ph + (sp / cycle) * dt) % 1;
    if (b.ph < was) { b.foot = 1; this.say(b, 'step', sp); } else if (was < 0.5 && b.ph >= 0.5) { b.foot = -1; this.say(b, 'step', sp); }
  }

  /** Plant the outside foot and drive off it the new way. How much speed survives depends on how sharp the change is. */
  private startCut(b: Body, T: Tuning, sp: number, need: number, side: number) {
    const u = need / PI, held = b.pg && this.handy(b); let keep = u < 0.5 ? lerp(1, 0.64, (u * 2) * (u * 2)) : lerp(0.64, 0.2, (u - 0.5) * 2); keep = Math.min(0.96, keep * T.cutKeep); let time = lerp(0.075, 0.2, u) * T.cutTime;
    if (held) { keep = Math.min(0.92, keep * 1.2 + 0.24); time *= 0.85; this.say(b, 'grabturn', sp); } // a hand on something solid does part of the braking
    this.go(b, S.Cut); b.T = time; b.v0 = sp; b.v1 = Math.max(1.1, sp * keep); b.bx = b.vx; b.bz = b.vz; b.side = side; b.p = need; b.q = b.yaw; b.kind = held ? 1 : 0; b.dx = this.wx; b.dz = this.wz; this.say(b, 'cut', sp * u);
  }
  private cut(b: Body, i: Input, dt: number, T: Tuning) {
    const u = sat(b.t / b.T);
    if (b.jb > 0 && u > 0.35 && this.jump(b, i, T, speedOf(b))) return; if (b.db > 0 && b.cool <= 0) { this.startDash(b, T, speedOf(b)); return; }
    if ((b.gb > 0 || i.grab) && b.let <= 0 && this.grab(b, i, T, b.v0)) return;
    if (this.m && u < 0.75) { // the push can still be aimed
      const a = headingOf(b.dx, b.dz), na = a + clamp(angleBetween(a, this.wa), -9 * dt, 9 * dt); b.dx = sin(na); b.dz = cos(na);
    }
    const k = u; b.vx = lerp(b.bx, b.dx * b.v1, k); b.vz = lerp(b.bz, b.dz * b.v1, k); this.face(b, headingOf(b.dx, b.dz), lerp(5, 22, u) * (b.p > 2 ? 1.1 : 0.9), dt); b.h = toward(b.h, TALL, dt * 7);
    this.travel(b, dt, b.h, true);
    if (!b.on) { this.go(b, S.Air); return; }
    if (b.t >= b.T) { this.go(b, S.Run); b.cutCool = 0.1; b.drive = 0.28; b.ph = b.side > 0 ? 0.02 : 0.52; } // the free leg steps out first
  }

  /** Is there anything within reach at waist to head height to pull on? */
  private handy(b: Body) { const w = this.world; return w.ball(b.x, b.y + 1.05, b.z, 0.62, hit2) || w.ball(b.x, b.y + 1.55, b.z, 0.55, hit2); }

  // ------------------------------------------------------------------ dash
  private startDash(b: Body, T: Tuning, sp: number) {
    const a = this.m ? this.wa : sp > 1 ? headingOf(b.vx, b.vz) : b.yaw, off = Math.abs(angleBetween(sp > 1.5 ? headingOf(b.vx, b.vz) : b.yaw, a));
    const top = off < 0.8 ? Math.max(T.dashTop, Math.min(sp + 2.3, T.dashTop + 1.5)) : off < 2.2 ? T.dashTop * 0.86 : T.dashTop * 0.74;
    this.go(b, S.Dash); b.db = 0; b.dx = sin(a); b.dz = cos(a); b.bx = b.vx; b.bz = b.vz; b.v0 = sp; b.v1 = Math.max(top, sp * 0.96 * (off < 0.8 ? 1 : 0)); b.T = off < 0.8 ? 0.28 : 0.24; b.kind = off < 0.8 ? 0 : off < 2.2 ? 1 : 2; b.side = angleBetween(sp > 1.5 ? headingOf(b.vx, b.vz) : b.yaw, a) >= 0 ? 1 : -1; b.p = off; b.cool = T.dashCool; this.say(b, 'dash', b.v1);
  }
  private dash(b: Body, i: Input, dt: number, T: Tuning) {
    const up = b.kind === 0 ? 0.07 : b.kind === 1 ? 0.09 : 0.12, u = sat(b.t / up), k = u * (2 - u), fade = b.t > 0.15 ? 1 - (b.t - 0.15) * 0.7 : 1; b.vx = lerp(b.bx, b.dx * b.v1, k) * fade; b.vz = lerp(b.bz, b.dz * b.v1, k) * fade;
    if (this.m && b.t > up) { const a = headingOf(b.dx, b.dz), na = a + clamp(angleBetween(a, this.wa), -2.2 * dt, 2.2 * dt); b.dx = sin(na); b.dz = cos(na); }
    this.face(b, headingOf(b.dx, b.dz), b.kind === 1 ? 7 : 18, dt); b.h = toward(b.h, TALL, dt * 7); this.travel(b, dt, b.h, true); this.stride(b, speedOf(b) * 0.8, dt);
    if (!b.on) { this.go(b, S.Air); return; }
    if (b.t > up) { if (b.jb > 0 && this.jump(b, i, T, speedOf(b))) return; if ((b.gb > 0 || i.grab) && b.let <= 0 && this.grab(b, i, T, speedOf(b))) return; if (b.sb > 0) { this.startSlide(b, T, speedOf(b)); return; } }
    if (b.t >= b.T) { this.go(b, S.Run); b.rest = T.dashRest; }
  }

  // ------------------------------------------------------------------ slide
  private startSlide(b: Body, T: Tuning, sp: number) {
    const va = headingOf(b.vx, b.vz), a = va + (this.m ? clamp(angleBetween(va, this.wa), -0.6, 0.6) : 0), v = Math.min(sp * T.slideBoost, T.top * 1.15); // the stick aims it as they drop in
    this.go(b, S.Slide); b.sb = 0; b.v0 = v; b.dx = sin(a); b.dz = cos(a); b.vx = b.dx * v; b.vz = b.dz * v; b.side = b.foot; b.kind = 0; b.T = 0; this.say(b, 'slide', v);
  }
  private slide(b: Body, i: Input, dt: number, T: Tuning) {
    let sp = speedOf(b), a = headingOf(b.dx, b.dz); const back = this.m > 0.5 && Math.abs(angleBetween(a, this.wa)) > 1.75, free = this.world.room(b.x, b.y, b.z, DUCK, 0.2), down = (b.nx * b.dx + b.nz * b.dz) * 9;
    b.h = toward(b.h, LOW, dt * 9); sp = Math.max(0, sp - (T.slideDrag * (back ? 3.2 : 1) - down) * dt); if (!free) sp = Math.max(sp, 1.8); // never stuck under a bar
    if (this.m && !back) a += clamp(angleBetween(a, this.wa), -1.3 * dt, 1.3 * dt); b.dx = sin(a); b.dz = cos(a); b.vx = b.dx * sp; b.vz = b.dz * sp; this.face(b, a, 10, dt); this.travel(b, dt, LOW, true); sp = speedOf(b);
    if (!b.on) { b.h = DUCK; this.go(b, S.Air); return; }
    if (free && b.t > 0.16) {
      if (b.jb > 0) { b.h = DUCK; if (this.jump(b, i, T, sp)) return; }
      if ((b.gb > 0 || (i.grab && b.t > 0.2)) && b.let <= 0 && this.grab(b, i, T, sp)) return;
    }
    if (free && ((b.t > 0.4 && !i.slide) || b.t > 0.95 || sp < 2.3)) {
      this.go(b, S.Run); b.slideCool = 0.2; b.rise = T.riseTime; b.cutCool = back ? 0 : 0.05; this.say(b, 'rise', sp);
      if (back) { this.startCut(b, T, Math.max(sp, 2.6), Math.abs(angleBetween(a, this.wa)), angleBetween(a, this.wa) > 0 ? 1 : -1); b.v1 = Math.max(b.v1, 2.6); } // pop up and come back out the way they went in
    }
  }

  // ------------------------------------------------------------------ jumping
  /** Decides what a jump means here: over it, up it, off the wall, or just up. True once something started. */
  private jump(b: Body, i: Input, T: Tuning, sp: number): boolean {
    const va = sp > 1 ? headingOf(b.vx, b.vz) : this.wa, off = this.m ? angleBetween(va, this.wa) : 0, w = this.world;
    // off a wall: beside or in front of one, with the stick pointing away from it
    if (this.m > 0.4 && sp > 2) for (const a of [va, va + 0.9, va - 0.9, va + 1.57, va - 1.57]) if (w.ray(b.x, b.y + 1, b.z, sin(a), 0, cos(a), RADIUS + 0.5 + (a === va ? sp * 0.05 : 0), hit) && Math.abs(hit.ny) < 0.3 && w.boxes[hit.box].y1 > b.y + 1.45 && this.wx * hit.nx + this.wz * hit.nz > 0.25) { this.startWall(b, hit.nx, hit.nz, sp); return true; }
    if (this.m > 0.4 && sp > 3.5 && w.ray(b.x, b.y + 1, b.z, sin(va), 0, cos(va), 0.9 + sp * 0.24, hit) && Math.abs(hit.ny) < 0.3 && w.boxes[hit.box].y1 > b.y + 1.45 && this.wx * hit.nx + this.wz * hit.nz > 0.35) { b.jb = 0.06; b.wait = 0.05; return false; }
    const dir = sp > 2 ? va + clamp(off, -0.6, 0.6) : this.wa, look = 0.8 + sp * 0.3, o = this.ahead(b, sin(dir), cos(dir), look) || (Math.abs(off) > 0.6 && this.m ? this.ahead(b, this.wx, this.wz, 1) : null);
    if (o && this.overcome(b, o, T, sp, dir)) return true;
    if (o && o.h < 3.15 && o.d > 0.7 && sp > 2 && o.grip && -(o.nx * sin(dir) + o.nz * cos(dir)) > 0.5) { b.jb = 0.06; b.wait = 0.05; return false; } // pressed a little early: keep going until the right step
    this.leap(b, T, sp, va, off); return true;
  }
  private leap(b: Body, T: Tuning, sp: number, va: number, off: number) {
    b.jb = 0; b.coy = 0; b.on = 0; let { vx, vz } = b;
    if (this.m) { // the take-off foot pushes toward the stick, but it cannot undo a full sprint
      const ps = stickSpeed(this.m, T), side = T.jumpSide * this.m, tx = this.wx * Math.max(sp, Math.min(ps, 3.4)), tz = this.wz * Math.max(sp, Math.min(ps, 3.4)), dx = tx - vx, dz = tz - vz, d = len(dx, dz), k = d > side ? side / d : 1; vx += dx * k; vz += dz * k;
    }
    b.vx = vx; b.vz = vz; b.vy = T.jumpV * (Math.abs(off) > 1.5 ? 0.92 : 1) * (b.h < TALL - 0.3 ? 0.9 : 1); b.side = b.foot; b.kind = sp > 3 ? 1 : 0; b.v0 = b.vy; b.ay = b.y; this.go(b, S.Air); b.h = TALL; this.say(b, 'jump', sp);
  }

  /** What is in front, in this direction: the nearest thing taller than a step, how high, how deep, and the floor behind it. */
  private ahead(b: Body, dx: number, dz: number, far: number, low = 0.42): Ahead | null {
    const w = this.world; let best: Ahead | null = null, d = far + RADIUS;
    for (const h of [0.45, 0.75, 1.05, 1.4, 1.9, 2.5]) if (w.ray(b.x, b.y + h, b.z, dx, 0, dz, d, hit) && Math.abs(hit.ny) < 0.35 && hit.d < d - 0.02) { d = hit.d; best = { d, h: 0, depth: 0, far: 0, box: hit.box, pipe: -1, nx: hit.nx, nz: hit.nz, grip: w.boxes[hit.box].grip, x: b.x + dx * d, z: b.z + dz * d }; }
    if (best) { // walk along the top to find how high and deep it is
      const l = len(best.nx, best.nz) || 1; best.nx /= l; best.nz /= l; const px = best.x + dx * 0.12, pz = best.z + dz * 0.12, top = w.floor(px, pz, b.y + 3.6, 3.6, hit, 0.02); best.h = Math.max(top, best.box >= 0 ? w.boxes[best.box].top : top) - b.y; let q = 0.12;
      if (best.h > 3.4) best.far = -99; else { while (q < 2 && w.floor(best.x + dx * (q + 0.15), best.z + dz * (q + 0.15), b.y + best.h + 0.3, 4, hit, 0.02) > b.y + best.h - 0.3) q += 0.15; best.depth = q; best.far = w.floor(best.x + dx * (q + 0.55), best.z + dz * (q + 0.55), b.y + best.h + 0.3, 6, hit) - b.y; }
    }
    for (const p of w.bars) { // low rails
      const h = p.ay - b.y; if (h < low || h > 1.36) continue; const e = this.meet(b, p, dx, dz); if (e < 0.02 || e > (best && best.h > low ? best.d - 0.05 : far + RADIUS)) continue;
      const s = Math.sign(p.uz * dx - p.ux * dz) || 1; best = { d: e, h: h + p.r, depth: 0.05, far: w.floor(b.x + dx * (e + 0.7), b.z + dz * (e + 0.7), b.y + h, 6, hit) - b.y, box: -1, pipe: p.i, nx: -p.uz * s, nz: p.ux * s, grip: true, x: b.x + dx * e, z: b.z + dz * e };
    }
    return best && best.h > low ? best : null;
  }
  /** Distance along a direction to where it crosses a bar seen from above, or -1. */
  private meet(b: Body, p: Pipe, dx: number, dz: number) {
    const c = dx * p.uz - dz * p.ux; if (Math.abs(c) < 0.25) return -1; const ox = p.ax - b.x, oz = p.az - b.z, t = (ox * p.uz - oz * p.ux) / c, s = (ox * dz - oz * dx) / c; return s < 0.05 || s > p.len - 0.05 ? -1 : t;
  }
  private overcome(b: Body, o: Ahead, T: Tuning, sp: number, dir: number): boolean {
    const w = this.world, dx = sin(dir), dz = cos(dir), square = -(o.nx * dx + o.nz * dz), top = b.y + o.h;
    if (o.h <= 1.36 && square > 0.3) {
      const start = 0.42 + sp * 0.1; if (o.d > start + RADIUS * 0.4) return false;
      const on = o.depth > 1.5 || (o.pipe < 0 && o.depth > 0.7 && sp < 2.4) || !w.room(b.x + dx * (o.d + o.depth + 0.5), Math.max(top - 0.35, b.y + o.far), b.z + dz * (o.d + o.depth + 0.5), 1.1, 0.22, o.box, o.pipe), v = Math.max(sp * T.vaultKeep, T.vaultMin);
      if (on && (o.pipe >= 0 || !w.room(o.x + dx * 0.5, top + 0.02, o.z + dz * 0.5, 1.3, 0.2))) return false;
      if (!on && !w.room(o.x + dx * o.depth * 0.5, top + 0.08, o.z + dz * o.depth * 0.5, 0.85, 0.2, o.box, o.pipe)) return false;
      const span = on ? o.d + 0.5 : o.d + o.depth + 0.42 + sp * 0.045; this.go(b, S.Vault); b.jb = 0; b.on = 0; b.bx = b.x; b.by = b.y; b.bz = b.z; b.dx = dx; b.dz = dz; b.kind = on ? 1 : o.pipe >= 0 ? 2 : 0; b.v0 = v; b.v1 = on ? Math.min(v, 5) : v; b.T = span / (on ? Math.max(3.2, v * 0.8) : v); b.p = (o.d + (on ? 0 : o.depth * 0.5)) / span; b.q = on ? top : b.y + o.h - 0.56; b.r = span;
      b.cx = b.x + dx * span; b.cz = b.z + dz * span; const land = on ? top : b.y + o.far; b.cy = on ? top : land < b.y - 0.35 ? Math.max(b.y - 0.1, top - 0.9) : land; b.ax = o.x + dx * Math.min(0.3, o.depth * 0.5); b.ay = top; b.az = o.z + dz * Math.min(0.3, o.depth * 0.5); b.box = o.box; b.pipe = o.pipe;
      const lean = this.m ? angleBetween(dir, this.wa) : 0; b.side = Math.abs(lean) > 0.12 ? (lean > 0 ? 1 : -1) : b.foot; this.say(b, 'vault', v); return true;
    }
    if (o.grip && o.pipe < 0 && o.h <= 2.35 && square > 0.55) { if (o.d > 0.62 + sp * 0.07) return false; return this.startClimb(b, o, T, sp); }
    if (o.grip && o.pipe < 0 && o.h <= 3.15 && square > 0.7 && sp > 1) { if (o.d > 0.7 + sp * 0.07) return false; this.startHang(b, o.x, top, o.z, o.nx, o.nz, 0.3, o.box); return true; } // run up it and catch the edge
    return false;
  }

  private air(b: Body, i: Input, dt: number, T: Tuning) {
    const w = this.world; b.on = 0; b.h = toward(b.h, TALL, dt * 5); if (b.vy > 1.2 && !i.jump && b.v0 > 0 && b.t < 0.25 && b.t > 0.05) b.vy -= 9 * dt; // a tap is a hop
    b.vy = Math.max(-14, b.vy - T.g * dt);
    if (this.m) { const a = 2.6 * this.m * dt, sp = speedOf(b), nx = b.vx + this.wx * a, nz = b.vz + this.wz * a, ns = len(nx, nz), cap = Math.max(sp, 2.6), k = ns > cap ? cap / ns : 1; b.vx = nx * k; b.vz = nz * k; }
    if (this.m || speedOf(b) > 1) this.face(b, speedOf(b) > 1.5 ? headingOf(b.vx, b.vz) : this.wa, b.kind === 1 ? 10 : 6, dt);
    if (b.coy > 0 && b.jb > 0) { this.leap(b, T, speedOf(b), headingOf(b.vx, b.vz), 0); return; }
    if ((b.gb > 0 || i.grab) && b.let <= 0 && this.airGrab(b, T)) return;
    if (b.jb > 0 && b.t > 0.1) for (let k = 0; k < 8; k++) { const a = b.yaw + (k * TAU) / 8; if (w.ray(b.x, b.y + 0.8, b.z, sin(a), 0, cos(a), RADIUS + 0.38, hit) && Math.abs(hit.ny) < 0.3 && w.boxes[hit.box].y1 > b.y + 1.1) { this.startWall(b, hit.nx, hit.nz, speedOf(b)); return; } }
    const fall = -b.vy, sp0 = speedOf(b), vx = b.vx, vz = b.vz; this.travel(b, dt, b.h - 0.1, false);
    if (b.on) { this.touchdown(b, T, fall, sp0, i); return; }
    // clipped the edge of something with the stick still pushing at it: catch it and carry on up
    if (this.m > 0.4 && b.vy < 2.4 && sp0 > speedOf(b) + 0.4 && hit.box >= 0) {
      const l = len(vx, vz) || 1, o = this.ahead(b, vx / l, vz / l, 0.45, 0.12); if (o && o.grip && o.pipe < 0 && o.h < 1.5 && -(o.nx * this.wx + o.nz * this.wz) > 0.4) this.startClimb(b, o, T, sp0);
    }
  }
  private touchdown(b: Body, T: Tuning, fall: number, sp: number, i: Input) {
    b.vy = 0; b.q = fall; this.say(b, 'land', fall); b.ph = b.foot > 0 ? 0.52 : 0.02; b.kind = 0;
    if (b.sb > 0 || (i.slide && sp > 3)) { if (sp > 2.4) { if (fall > 2 && b.sb > 0) this.startRoll(b, sp); else this.startSlide(b, T, sp); return; } }
    if (fall > 5.6 && sp > 2.4 && this.m > 0.3) { this.startRoll(b, sp); return; }
    if (fall > 5.2 || (fall > 3.9 && sp < 1.5 && !this.m)) { this.go(b, S.Land); b.T = lerp(0.12, 0.34, sat((fall - 4) / 4)); b.vx *= 0.35; b.vz *= 0.35; return; }
    b.vx *= 0.95; b.vz *= 0.95; this.go(b, S.Run); b.cutCool = 0.03;
  }
  private land(b: Body, i: Input, dt: number, T: Tuning) { const k = Math.max(0, 1 - 9 * dt); b.vx *= k; b.vz *= k; b.h = toward(b.h, DUCK, dt * 6); this.travel(b, dt, DUCK, true); if (b.t > b.T * 0.6 && b.db > 0 && b.cool <= 0) { this.startDash(b, T, speedOf(b)); return; } if (b.t >= b.T) { this.go(b, S.Run); b.drive = 0.2; } }
  private startRoll(b: Body, sp: number) { const a = headingOf(b.vx, b.vz) + (this.m ? clamp(angleBetween(headingOf(b.vx, b.vz), this.wa), -0.7, 0.7) : 0); this.go(b, S.Roll); b.sb = 0; b.T = 0.5; b.v0 = Math.max(3.4, sp * 0.94); b.dx = sin(a); b.dz = cos(a); this.say(b, 'roll', sp); }
  private roll(b: Body, i: Input, dt: number) {
    const a = headingOf(b.dx, b.dz), na = a + (this.m ? clamp(angleBetween(a, this.wa), -1.8 * dt, 1.8 * dt) : 0), v = b.v0 * lerp(1, 0.86, sat(b.t / b.T)); b.dx = sin(na); b.dz = cos(na); b.vx = b.dx * v; b.vz = b.dz * v; this.face(b, na, 14, dt); b.h = b.t < b.T * 0.75 ? LOW + 0.1 : DUCK; this.travel(b, dt, b.h, true);
    if (!b.on) { this.go(b, S.Air); return; } if (b.t >= b.T) { this.go(b, S.Run); b.drive = 0.22; b.ph = 0.02; }
  }

  // ------------------------------------------------------------------ over and up
  private vault(b: Body, dt: number) {
    const u = sat(b.t / b.T), k = u, ox = b.x, oz = b.z, x = lerp(b.bx, b.cx, k), z = lerp(b.bz, b.cz, k), p = clamp(b.p, 0.15, 0.85), peak = Math.max(b.q, Math.max(b.by, b.cy) + 0.1), oy = b.y; b.x = x; b.z = z;
    if (b.kind === 1) b.y = b.by + (b.cy - b.by) * smooth(sat(u / 0.82)); else if (u < p) { const q = 1 - u / p; b.y = b.by + (peak - b.by) * (1 - q * q); } else { const q = (u - p) / (1 - p); b.y = peak + (b.cy - peak) * q * q; }
    b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt; b.vy = (b.y - oy) / dt; b.h = 1.2; this.face(b, headingOf(b.dx, b.dz), 14, dt);
    if (u >= 1) { // away in the direction of the stick, within what the landing foot can turn
      const a = headingOf(b.dx, b.dz), na = a + (this.m ? clamp(angleBetween(a, this.wa), -0.6, 0.6) : 0); b.vx = sin(na) * b.v1; b.vz = cos(na) * b.v1; const f = this.world.floor(b.x, b.z, b.y + 0.35, 0.75, hit); b.let = 0.05;
      if (f > -1e8) { b.y = f; b.vy = 0; b.on = 1; this.go(b, S.Run); b.ph = 0.02; b.cutCool = 0.04; this.say(b, 'land', 2.2); } else { b.vy = -1.2; b.v0 = 0; b.ay = b.y; this.go(b, S.Air); }
    }
  }
  startClimb(b: Body, o: Ahead, T: Tuning, sp: number): boolean {
    const top = b.y + o.h, ix = -o.nx, iz = -o.nz, x = o.x + ix * 0.4, z = o.z + iz * 0.4; if (!this.world.room(x, top + 0.02, z, DUCK, 0.2)) return false;
    this.go(b, S.Climb); b.jb = b.gb = 0; b.on = 0; b.bx = b.x; b.by = b.y; b.bz = b.z; b.ax = o.x; b.ay = top; b.az = o.z; b.cx = x; b.cy = top; b.cz = z; b.dx = ix; b.dz = iz; b.box = o.box; b.v0 = sp; b.T = T.climbTime * lerp(0.36, 0.9, sat((o.h - 0.3) / 1.9)) * (sp > 4 ? 0.88 : 1); b.kind = o.h > 1.75 ? 1 : 0; b.p = o.h; this.say(b, 'climb', o.h); return true;
  }
  private climb(b: Body, dt: number) {
    const u = sat(b.t / b.T), ox = b.x, oy = b.y, oz = b.z, up = smooth(sat(u / 0.8)), over = smooth(sat((u - 0.42) / 0.58)), near = smooth(sat(u / 0.3)), fx = b.ax - b.dx * 0.34, fz = b.az - b.dz * 0.34, sx = lerp(b.bx, fx, near), sz = lerp(b.bz, fz, near);
    b.x = lerp(sx, b.cx, over); b.z = lerp(sz, b.cz, over); b.y = lerp(b.by, b.cy, up); b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt; b.h = DUCK; this.face(b, headingOf(b.dx, b.dz), 12, dt);
    if (u >= 1) { const into = this.m ? 2.2 + 1.8 * sat(b.v0 / 7) : 0.6; b.vx = (this.m ? this.wx : b.dx) * into; b.vz = (this.m ? this.wz : b.dz) * into; b.vy = 0; b.y = b.cy; b.on = 1; b.drive = 0.25; b.ph = 0.02; this.go(b, S.Run); }
  }
  private startHang(b: Body, x: number, top: number, z: number, nx: number, nz: number, time: number, box: number) {
    this.go(b, S.Hang); b.jb = b.gb = 0; b.on = 0; b.bx = b.x; b.by = b.y; b.bz = b.z; b.ax = x; b.ay = top; b.az = z; b.dx = -nx; b.dz = -nz; b.T = time; b.box = box; b.v0 = speedOf(b); b.q = this.m && this.wx * -nx + this.wz * -nz > 0.5 ? 1 : 0; this.say(b, 'grab', b.v0);
  }
  private hang(b: Body, i: Input, dt: number, T: Tuning) {
    const w = this.world, u = smooth(b.t / b.T), hx = b.ax - b.dx * 0.3, hz = b.az - b.dz * 0.3, hy = b.ay - HANG; b.x = lerp(b.bx, hx, u); b.y = lerp(b.by, hy, u); b.z = lerp(b.bz, hz, u); b.vx = b.vy = b.vz = 0; b.h = TALL; this.face(b, headingOf(b.dx, b.dz), 16, dt); if (u < 1) return;
    const into = this.m ? this.wx * b.dx + this.wz * b.dz : 0, side = this.m ? this.wx * b.dz - this.wz * b.dx : 0;
    if (b.sb > 0) { b.sb = 0; b.let = 0.3; b.v0 = 0; this.go(b, S.Air); this.say(b, 'drop'); return; }
    if (b.jb > 0 && into < -0.2) { b.jb = 0; b.let = 0.3; b.vx = this.wx * 3.6; b.vz = this.wz * 3.6; b.vy = 2.9; b.v0 = 0; b.kind = 1; b.ay = b.y; this.go(b, S.Air); this.say(b, 'launch', 3.6); return; }
    if ((b.jb > 0 || into > 0.55) && b.t > b.T + 0.04) {
      const o: Ahead = { d: 0, h: b.ay - b.y, depth: 1, far: 0, box: b.box, pipe: -1, nx: -b.dx, nz: -b.dz, grip: true, x: b.ax, z: b.az }; if (this.startClimb(b, o, T, b.v0)) { b.kind = 2; return; } b.jb = 0;
    }
    if (Math.abs(side) > 0.4) { // shuffle along the edge
      const s = Math.sign(side) * T.climbSpeed * 0.55 * dt, nx = b.ax + b.dz * s, nz = b.az - b.dx * s, f = w.floor(nx + b.dx * 0.12, nz + b.dz * 0.12, b.ay + 0.25, 0.5, hit, 0.02);
      if (Math.abs(f - b.ay) < 0.06 && w.room(nx - b.dx * 0.32, b.y + 0.1, nz - b.dz * 0.32, 1.5, 0.2)) { b.ax = nx; b.az = nz; b.x += b.dz * s; b.z -= b.dx * s; b.p += Math.abs(s); b.vx = (b.dz * s) / dt; b.vz = (-b.dx * s) / dt; }
    }
  }

  // ------------------------------------------------------------------ hands
  /** Grab while on the floor: whip round a pole, climb it, catch a bar overhead, duck under one, or pull up a ledge. The stick decides. */
  private grab(b: Body, i: Input, T: Tuning, sp: number): boolean {
    const w = this.world, va = sp > 1 ? headingOf(b.vx, b.vz) : this.wa, fx = sin(va), fz = cos(va);
    let best: Pipe | null = null, bs = 1e9; const px = b.x + b.vx * 0.05, pz = b.z + b.vz * 0.05;
    for (const p of w.poles) {
      const y0 = Math.min(p.ay, p.ay + p.uy * p.len), y1 = y0 + p.len; if (y0 > b.y + 0.9 || y1 < b.y + 1.5) continue; const dx = p.ax - px, dz = p.az - pz, d = len(dx, dz); if (d > T.grabReach) continue;
      if (sp > 2.4 && dx * fx + dz * fz < -0.35) continue; const s = d - (this.m ? (dx * this.wx + dz * this.wz) * 0.3 : 0); if (s < bs) { bs = s; best = p; }
    }
    if (best) {
      const dx = best.ax - b.x, dz = best.az - b.z, d = len(dx, dz) || 1, atIt = this.m ? (dx * this.wx + dz * this.wz) / d : 0;
      if (sp < 3 && (this.m < 0.1 || atIt > 0.75 || d < 0.75)) { this.startPole(b, best); return true; }
      if (sp >= 2) { const cross = fx * dz - fz * dx, off = angleBetween(va, this.wa), side = Math.abs(cross) > 0.12 ? (cross > 0 ? -1 : 1) : off >= 0 ? 1 : -1; this.startSpin(b, best, side, sp, T); return true; }
    }
    for (const p of w.bars) {
      const h = p.ay - b.y; if (h < 1.25 || h > 2.95) continue; const dirx = this.m ? this.wx : fx, dirz = this.m ? this.wz : fz, e = this.meet(b, p, dirx, dirz); if (e < -0.3 || e > 0.75 + sp * 0.1) continue;
      if (h > 1.9) { if (!this.clearBelow(p, b, dirx, dirz, e)) continue; this.startBar(b, p, b.x + dirx * e, b.z + dirz * e, 0.14 + Math.max(0, h - 2.3) * 0.16); return true; }
      if (sp > 2.2 && e > 0.1 && w.room(b.x + dirx * (e + 0.8), b.y, b.z + dirz * (e + 0.8), DUCK, 0.2)) { this.go(b, S.Under); b.gb = 0; b.on = 0; b.pipe = p.i; b.bx = b.x; b.by = b.y; b.bz = b.z; b.dx = dirx; b.dz = dirz; const span = e + 0.95, v = Math.max(sp * 0.97, 4.4); b.T = span / v; b.v0 = v; b.p = e / span; b.cx = b.x + dirx * span; b.cz = b.z + dirz * span; const f = w.floor(b.cx, b.cz, b.y + 0.6, 1.6, hit); b.cy = f > -1e8 ? f : b.y; b.ax = b.x + dirx * e; b.ay = p.ay; b.az = b.z + dirz * e; this.say(b, 'swing', v); return true; }
    }
    const o = this.ahead(b, this.m ? this.wx : fx, this.m ? this.wz : fz, 0.55 + sp * 0.1, 1.3);
    if (o && o.pipe < 0 && o.grip && o.h > 1.3 && o.h <= 3.0 && -(o.nx * (this.m ? this.wx : fx) + o.nz * (this.m ? this.wz : fz)) > 0.55) {
      if (o.h <= 2.2 && (this.m > 0.4 || o.h < HANG)) return this.startClimb(b, o, T, sp); this.startHang(b, o.x, b.y + o.h, o.z, o.nx, o.nz, 0.2 + Math.max(0, o.h - 2.2) * 0.18, o.box); return true;
    }
    return false;
  }
  private clearBelow(p: Pipe, b: Body, dx: number, dz: number, e: number) { return this.world.room(b.x + dx * e, p.ay - 1.9, b.z + dz * e, 1.6, 0.2, -1, p.i); }
  /** bars and poles in reach, then ledges unless told not to */
  airGrab(b: Body, T: Tuning, ledges = true): boolean {
    const w = this.world; let bp: Pipe | null = null, bd = 0.75;
    for (const p of w.bars) { const h = p.ay - b.y; if (h < 1.25 || h > 2.5) continue; const t = clamp((b.x - p.ax) * p.ux + (b.z - p.az) * p.uz, 0.1, p.len - 0.1), dx = p.ax + p.ux * t - b.x, dz = p.az + p.uz * t - b.z, d = len(dx, dz); if (d < bd && (d < 0.35 || dx * b.vx + dz * b.vz > -0.2)) { bd = d; bp = p; } }
    if (bp) { const t = clamp((b.x - bp.ax) * bp.ux + (b.z - bp.az) * bp.uz, 0.1, bp.len - 0.1); this.startBar(b, bp, bp.ax + bp.ux * t, bp.az + bp.uz * t, 0.08); return true; }
    for (const p of w.poles) { const y0 = Math.min(p.ay, p.ay + p.uy * p.len), y1 = y0 + p.len; if (y0 > b.y + 1 || y1 < b.y + 1.5) continue; if (len(p.ax - b.x, p.az - b.z) < T.grabReach * 0.85) { this.startPole(b, p); return true; } }
    if (!ledges) return false; const a = this.m ? this.wa : speedOf(b) > 1 ? headingOf(b.vx, b.vz) : b.yaw, o = this.ahead(b, sin(a), cos(a), 0.5, 0.3);
    if (o && o.pipe < 0 && o.grip && o.h < 2.45) { if (o.h < 1.75) return this.startClimb(b, o, T, speedOf(b)); this.startHang(b, o.x, b.y + o.h, o.z, o.nx, o.nz, 0.12, o.box); return true; }
    return false;
  }

  /** Hand on the pole, body leaning out, feet running round it. Lets go by itself once they face where the stick points. */
  private startSpin(b: Body, p: Pipe, side: number, sp: number, T: Tuning) {
    this.go(b, S.Spin); b.gb = 0; b.pipe = p.i; b.ax = p.ax; b.az = p.az; b.ay = b.y + 1.35; b.side = side; const dx = b.x - p.ax, dz = b.z - p.az; b.p = headingOf(dx, dz); b.r = Math.max(0.35, len(dx, dz)); b.q = 0; b.v0 = Math.max(sp, 3.2); b.v1 = Math.min(b.v0, Math.sqrt(T.spinPull * 0.62)); b.kind = 0; b.bx = headingOf(b.vx, b.vz); b.cx = len(b.vx, b.vz); this.say(b, 'spin', sp);
  }
  private spin(b: Body, i: Input, dt: number, T: Tuning) {
    // b.p is the angle out from the pole; going round to the right (side 1) turns the heading the same way
    b.r = toward(b.r, 0.62, dt * 3.2); const ease = sat(b.t / 0.1), v = lerp(b.cx, b.v1, ease) * (b.q > 4.5 ? 0.9 : 1), w = v / Math.max(b.r, 0.5); b.p += b.side * w * dt; b.q += w * dt;
    const ox = b.x, oz = b.z, tx = b.ax + sin(b.p) * b.r, tz = b.az + cos(b.p) * b.r; b.vx = (tx - ox) / dt; b.vz = (tz - oz) / dt; const s = speedOf(b); if (s > 9) { b.vx *= 9 / s; b.vz *= 9 / s; }
    const head = b.p + (b.side * PI) / 2, off = this.m ? angleBetween(head, this.wa) : 9; if (this.m && Math.abs(angleBetween(b.bx, this.wa)) > 0.45) b.kind = 1; // they have asked to turn
    b.h = TALL; this.face(b, head, 20, dt); this.travel(b, dt, TALL, true, -1, b.pipe); this.stride(b, v, dt); const stuck = len(b.x - ox, b.z - oz) < v * dt * 0.3 && b.t > 0.1;
    const there = b.kind === 1 && b.side * off < w * dt * 1.2 && b.side * off > -1.2, tired = b.q > TAU * 1.6, gone = !i.grab && b.t > 0.12 && (b.kind === 0 || !this.m);
    if (b.jb > 0 && b.t > 0.08) { this.leaveSpin(b, T, head); this.leap(b, T, speedOf(b), head, 0); return; }
    if (there || tired || gone || stuck || !b.on) this.leaveSpin(b, T, there ? this.wa : head);
  }
  private leaveSpin(b: Body, T: Tuning, a: number) { const v = Math.max(b.v1, b.v0 * T.spinKeep); b.vx = sin(a) * v; b.vz = cos(a) * v; b.let = 0.3; b.drive = 0.25; b.cutCool = 0.05; b.yaw = a; this.go(b, b.on ? S.Run : S.Air); b.v0 = 0; this.say(b, 'launch', v); }

  private startPole(b: Body, p: Pipe) { this.go(b, S.Pole); b.jb = b.gb = 0; b.on = 0; b.pipe = p.i; b.ax = p.ax; b.az = p.az; const dx = b.x - p.ax, dz = b.z - p.az, l = len(dx, dz); b.p = l > 0.02 ? headingOf(dx, dz) : b.yaw + PI; b.r = Math.max(l, 0.1); b.q = 0; b.vy = Math.max(b.vy, 0); this.say(b, 'grab', speedOf(b)); }
  private pole(b: Body, i: Input, dt: number, T: Tuning) {
    const w = this.world, p = w.pipes[b.pipe], y0 = Math.min(p.ay, p.ay + p.uy * p.len), top = y0 + p.len; b.r = toward(b.r, 0.3, dt * 4); const ix = -sin(b.p), iz = -cos(b.p), into = this.m ? (this.wx * ix + this.wz * iz) * this.m : 0, side = this.m ? (this.wx * iz - this.wz * ix) * this.m : 0;
    if (b.jb > 0) { b.jb = 0; b.let = 0.35; const away = into > 0.4 ? 0 : 1, a = this.m ? this.wa : b.p; b.vx = sin(a) * lerp(1.5, 4.2, away); b.vz = cos(a) * lerp(1.5, 4.2, away); b.vy = lerp(3.4, 3, away); b.v0 = 0; b.kind = 1; b.ay = b.y; this.go(b, S.Air); this.say(b, 'launch', 4); return; }
    if (b.sb > 0) { b.sb = 0; b.let = 0.4; b.v0 = 0; b.vx = b.vz = 0; this.go(b, S.Air); this.say(b, 'drop'); return; }
    if (into > 0.35 && b.t > 0.12) { // a platform next to the pole: step across to it
      const save = { x: b.x, z: b.z }, o = this.ahead(b, ix, iz, 0.95, 0.25); b.x = save.x; b.z = save.z; if (o && o.pipe < 0 && o.grip && o.h < 1.7 && o.h > 0.25 && this.startClimb(b, o, T, 2)) return;
    }
    const vy = into > 0.2 ? T.climbSpeed * into : into < -0.3 ? -3.6 * -into : 0; b.q += vy * dt; b.p -= side * 2.4 * dt * (Math.abs(side) > 0.45 ? 1 : 0); let y = b.y + vy * dt; const f = w.floor(b.x, b.z, b.y + 0.4, 2, hit); y = Math.min(y, top - 1.75 < y0 ? y0 : top - 1.75);
    if (y <= f + 0.01) { y = f; if (into < 0.2 && b.t > 0.2) { b.y = f; b.on = 1; b.let = 0.3; b.vx = b.vz = b.vy = 0; this.go(b, S.Run); return; } }
    const nx = b.ax + sin(b.p) * b.r, nz = b.az + cos(b.p) * b.r; b.vy = (y - b.y) / dt; b.vx = b.vz = 0; if (w.room(nx, y + 0.1, nz, 1.5, 0.18, -1, b.pipe)) { b.x = nx; b.z = nz; b.y = y; } else if (w.room(b.x, y + 0.1, b.z, 1.5, 0.18, -1, b.pipe)) b.y = y; b.h = TALL; this.face(b, b.p + PI, 14, dt);
  }

  /** Hanging from a bar as a real pendulum. b.p is the angle, b.q how fast. Tap grab to swing through, hold to stay on. */
  private startBar(b: Body, p: Pipe, x: number, z: number, time: number) {
    const sp = speedOf(b); this.go(b, S.Bar); b.jb = b.gb = 0; b.on = 0; b.pipe = p.i; b.ax = x; b.ay = p.ay; b.az = z; let nx = p.uz, nz = -p.ux; const l = len(nx, nz); nx /= l; nz /= l; const vn = sp > 0.8 ? b.vx * nx + b.vz * nz : this.wx * nx + this.wz * nz; if (vn < 0) { nx = -nx; nz = -nz; } // forward is the way they came in
    b.dx = nx; b.dz = nz; const off = (b.x - x) * nx + (b.z - z) * nz; b.p = clamp((off + Math.abs(vn) * time * (sp > 0.8 ? 1 : 0)) / BAR_L, -0.45, 0.45); b.q = clamp((b.vx * nx + b.vz * nz) / BAR_L * 0.94, -4.2, 4.6); b.bx = b.x; b.by = b.y; b.bz = b.z; b.T = time; b.r = 0; b.kind = 0; b.v0 = sp; this.say(b, 'grab', sp);
  }
  private bar(b: Body, i: Input, dt: number, T: Tuning, letGo: boolean) {
    const w = this.world, p = w.pipes[b.pipe], along = this.m ? (this.wx * p.ux + this.wz * p.uz) * this.m : 0, push = this.m ? (this.wx * b.dx + this.wz * b.dz) * this.m : 0;
    if (letGo || (!i.grab && b.t < 0.05)) b.kind = b.t < 0.28 || b.kind ? 1 : 2; // 1 tapped, 2 let go
    if (b.t > b.T) {
      const acc = -(T.g / BAR_L) * sin(b.p) - b.q * 0.12 + push * T.pump * (push * b.q > -0.5 || Math.abs(b.p) < 0.5 ? 1 : 0.4); b.q = clamp(b.q + acc * dt, -6, 6); const np = clamp(b.p + b.q * dt, -1.75, 1.75), s = clamp((b.ax - p.ax) * p.ux + (b.az - p.az) * p.uz + along * 1.1 * dt, 0.25, Math.max(0.25, p.len - 0.25)); b.ax = p.ax + p.ux * s; b.az = p.az + p.uz * s;
      const hx = b.ax + b.dx * sin(np) * 1.5, hy = b.ay - cos(np) * 1.5, hz = b.az + b.dz * sin(np) * 1.5; if (w.ball(hx, hy, hz, 0.16, hit, -1, b.pipe) && (hit.nx * b.dx + hit.nz * b.dz) * b.q < 0) b.q *= -0.25; else { b.p = clamp(np, -1.4, 1.4); if (b.p !== np) b.q = 0; }
    }
    const u = smooth(b.t / b.T), x = b.ax + b.dx * sin(b.p) * BAR_L, y = b.ay - cos(b.p) * BAR_L - 0.93, z = b.az + b.dz * sin(b.p) * BAR_L, ox = b.x, oy = b.y, oz = b.z; b.x = lerp(b.bx, x, u); b.y = lerp(b.by, y, u); b.z = lerp(b.bz, z, u); b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt; b.h = TALL; this.face(b, headingOf(b.dx, b.dz), 14, dt);
    if (u < 1) return; const flow = b.kind === 1 && b.v0 > 2 && ((b.p > 0.62 && b.q > 0) || (b.t > 0.35 && b.q <= 0 && b.p > 0.2)), jump = b.jb > 0;
    if (b.sb > 0) { b.sb = 0; b.let = 0.35; b.v0 = 0; b.vy = Math.min(b.vy, 0); this.go(b, S.Air); this.say(b, 'drop'); return; }
    if (flow || jump || b.kind === 2) {
      const v = b.q * BAR_L * 1.06; b.vx = b.dx * v * cos(b.p); b.vz = b.dz * v * cos(b.p); b.vy = v * sin(b.p) + 0.5; if (jump) { b.vy += 1.3; if (this.m) { b.vx += this.wx * 1.3; b.vz += this.wz * 1.3; } } else if (this.m) { b.vx += this.wx * 0.6; b.vz += this.wz * 0.6; }
      b.jb = 0; b.let = 0.3; b.v0 = 0; b.ay = b.y; b.kind = 1; this.go(b, S.Air); this.say(b, 'launch', speedOf(b));
    } else if (b.kind === 1 && b.v0 <= 2) b.kind = 3; // a tap from standing just hangs on
    else if (b.kind === 3 && b.gb > 0) { b.gb = 0; b.kind = 2; }
  }
  private under(b: Body, dt: number) {
    const u = sat(b.t / b.T), ox = b.x, oy = b.y, oz = b.z, p = b.p, lift = u < p ? smooth(u / p) : 1 - smooth((u - p) / (1 - p)); b.x = lerp(b.bx, b.cx, u); b.z = lerp(b.bz, b.cz, u); b.y = lerp(b.by, b.cy, u) + lift * Math.min(0.22, Math.max(0, b.ay - b.by - 1.25)); b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt; b.h = DUCK; this.face(b, headingOf(b.dx, b.dz), 14, dt);
    if (u >= 1) { const a = headingOf(b.dx, b.dz), na = a + (this.m ? clamp(angleBetween(a, this.wa), -0.5, 0.5) : 0); b.vx = sin(na) * b.v0; b.vz = cos(na) * b.v0; b.vy = 0; b.let = 0.25; b.y = b.cy; b.on = 1; b.ph = 0.02; this.go(b, S.Run); }
  }

  /** One foot on the wall and off again, toward the stick. */
  private startWall(b: Body, nx: number, nz: number, sp: number) { this.go(b, S.Wall); b.jb = 0; b.coy = 0; b.dx = nx; b.dz = nz; b.v0 = sp; b.bx = b.vx; b.bz = b.vz; b.T = 0.1; b.on = 0; b.ax = b.x - nx * (RADIUS + 0.2); b.az = b.z - nz * (RADIUS + 0.2); b.ay = b.y + 0.75; b.side = b.vx * nz - b.vz * nx >= 0 ? 1 : -1; this.say(b, 'kick', sp); }
  private wall(b: Body, dt: number, T: Tuning) {
    const u = sat(b.t / b.T), along = b.bx * b.dz - b.bz * b.dx, tx = b.dz * along, tz = -b.dx * along; b.vx = tx * lerp(1, 0.8, u) - b.dx * lerp(1.2, 0, u); b.vz = tz * lerp(1, 0.8, u) - b.dz * lerp(1.2, 0, u); b.vy = 2.2; this.travel(b, dt, DUCK, false); b.on = 0;
    if (u < 1) return; const out = 3 + T.jumpSide * 0.35; let vx = tx * 0.75 + b.dx * out, vz = tz * 0.75 + b.dz * out; if (this.m) { const s = len(vx, vz), a = headingOf(vx, vz), na = a + clamp(angleBetween(a, this.wa), -0.9, 0.9), v = Math.max(s, 4.2); vx = sin(na) * v; vz = cos(na) * v; if (vx * b.dx + vz * b.dz < 1) { vx += b.dx * 1.5; vz += b.dz * 1.5; } }
    b.vx = vx; b.vz = vz; b.vy = T.jumpV * 0.94; b.v0 = 0; b.kind = 1; b.ay = b.y; b.let = 0.1; this.go(b, S.Air); this.say(b, 'launch', len(vx, vz));
  }
  private out(b: Body, dt: number) { const k = Math.max(0, 1 - 5 * dt); b.vx *= k; b.vz *= k; if (!b.on) b.vy = Math.max(-14, b.vy - this.tun.g * dt); b.h = toward(b.h, TALL, dt * 3); if (speedOf(b) > 0.4) this.stride(b, speedOf(b), dt); this.travel(b, dt, 1.4, !!b.on); if (b.on) b.vy = 0; }

  // ------------------------------------------------------------------ moving through the world
  /** Moves the body, slides along what it meets and keeps the feet on the floor. */
  travel(b: Body, dt: number, h: number, ground: boolean, skipBox = -1, skipPipe = -1) {
    const w = this.world, sp = len(b.vx, b.vz), n = sp * dt > 0.09 || Math.abs(b.vy) * dt > 0.12 ? 2 : 1, d = dt / n; let bump = 0;
    for (let k = 0; k < n; k++) {
      b.x += b.vx * d; b.z += b.vz * d; if (!ground) b.y += b.vy * d;
      const lowest = ground ? STEP + RADIUS : RADIUS + 0.02;
      for (let it = 0; it < 3; it++) {
        let any = false; for (let c = Math.min(lowest, h - RADIUS); ; c += 0.42) {
          const last = c >= h - RADIUS, y = b.y + (last ? h - RADIUS : c);
          if (w.ball(b.x, y, b.z, RADIUS, hit2, skipBox, skipPipe)) {
            const pipe = hit2.pipe >= 0, give = pipe ? Math.max(0, hit2.d - 0.1) : hit2.d; if (give > 0) { // a shoulder slips past a thin pole
              any = true; let { nx, ny, nz } = hit2; if (ground && !(ny > 0.6)) { const l = len(nx, nz); if (l > 0.05) { nx /= l; nz /= l; ny = 0; } } if (!ground || ny === 0) { b.x += nx * give; b.z += nz * give; if (!ground) b.y += ny * give; const vn = b.vx * nx + b.vz * nz + (ground ? 0 : b.vy * ny); if (vn < 0) { if (Math.abs(ny) < 0.5) bump = Math.max(bump, -vn); if (!ground && ny > 0.6) { /* the floor check below lands them */ } else { b.vx -= nx * vn; b.vz -= nz * vn; if (!ground) b.vy -= ny * vn; } } hit.box = hit2.box; hit.nx = nx; hit.nz = nz; }
            }
          }
          if (last) break;
        }
        if (!any) break;
      }
      const f = w.floor(b.x, b.z, b.y + (ground ? STEP + 0.02 : 0.3), ground ? STEP + 0.34 : 0.32, hit2);
      if (ground) { if (f > -1e8) { const dy = f - b.y; b.y += clamp(dy, -9 * d, 7 * d); if (Math.abs(f - b.y) < 0.004) b.y = f; b.on = 1; b.nx = hit2.nx; b.ny = hit2.ny; b.nz = hit2.nz; } else { b.on = 0; b.vy = 0; b.v0 = 0; b.kind = 0; b.ay = b.y; } }
      else if (b.vy <= 0.05 && f > -1e8 && b.y <= f + 0.01) { b.y = f; b.on = 1; b.nx = hit2.nx; b.ny = hit2.ny; b.nz = hit2.nz; }
      if ((ground && !b.on) || (!ground && b.on)) break;
    }
    if (bump > 3.2) this.say(b, 'bump', bump);
  }
}
/** Metres covered by two steps at a given speed, from sprint studies: strides open up first, then the legs turn over faster. */
export const strideLen = (sp: number) => (sp < 2 ? lerp(0.75, 1.55, sp / 2) : sp < 5 ? lerp(1.55, 2.9, (sp - 2) / 3) : lerp(2.9, 3.75, Math.min(1, (sp - 5) / 3)));
export { DEG };
