// The sport itself. One chase is one runner, one chaser and a clock; everything here is plain numbers so two phones agree on it.
import { Mover, NO_INPUT, S, copyBody, newBody, speedOf, type Body, type Input, type Told } from '../move/body';
import { DEG, angleBetween, headingOf, len } from '../move/dmath';
import type { Tuning } from '../move/tuning';
import type { Hit, World } from '../move/world';
import type { Course } from '../courses';
export const TICK = 1 / 60, CHASE = 20 * 60, READY = 150, AFTER = 170;
export enum P { Ready, Go, Tagged, Safe }
const hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
/** How far the chaser's hand gets, given what the body is doing. 0 = no hand free. */
function hand(c: Body, reach: number) {
  switch (c.s) { case S.Dash: return reach + 0.24; case S.Run: return reach + (c.rest > 0 ? -0.08 : 0); case S.Air: return reach + 0.04; case S.Slide: return reach - 0.12; case S.Cut: return reach - 0.06; case S.Spin: return reach; case S.Bar: case S.Pole: case S.Hang: return reach - 0.14; case S.Vault: return c.t > c.T * 0.6 ? reach - 0.12 : 0; default: return 0; }
}
export function touches(w: World, c: Body, r: Body, reach: number): boolean {
  let far = hand(c, reach); if (!far || r.s === S.Out) return false; const dx = r.x - c.x, dz = r.z - c.z, d = len(dx, dz), top = r.y + r.h - 0.08, low = r.y + 0.12;
  if (r.h < 0.8) far -= 0.14; if (d > far) return false; if (d > 0.35 && Math.abs(angleBetween(c.yaw, headingOf(dx, dz))) > 1.9) return false;
  const up = c.y + (c.on ? 2.15 : 2.05), down = c.y + (c.s === S.Slide ? 0.1 : c.s === S.Run || c.s === S.Dash || c.s === S.Cut ? 0.35 : 0.5); if (low > up || top < down) return false;
  if (d < 0.3) return true; const at = Math.min(top - 0.15, Math.max(low + 0.2, c.y + 1.25)), from = c.y + Math.min(1.35, c.h * 0.76); const vy = at - from, l = Math.sqrt(d * d + vy * vy); return !w.ray(c.x, from, c.z, dx / l, vy / l, dz / l, l - 0.1, hit);
}
/** Whole state of a chase, small enough to save every tick and rewind. */
export interface ChaseState { p: P; n: number; b: [Body, Body]; /** nearest the chaser has been, ticks within reach of a lunge, moves the runner has strung together */ near: number; close: number; since: number }
export const NOPE: [Input, Input] = [NO_INPUT, NO_INPUT];
export class Chase {
  s: ChaseState; movers: [Mover, Mover]; private live = true;
  /** chaser is body index 0 or 1; bodies keep their player's index through a match */
  constructor(public world: World, public course: Course, public tun: [Tuning, Tuning], public chaser: 0 | 1, public tell: (e: Told) => void = () => {}, public ticks = CHASE) {
    const f = (e: Told) => { if (this.live) this.tell(e); }; this.movers = [new Mover(world, tun[0], f), new Mover(world, tun[1], f)]; const at = (i: number) => { const q = course.spawn[i === chaser ? 0 : 1], b = newBody(i, q[0], 0, q[1], q[2] * DEG); b.y = Math.max(0, world.floor(b.x, b.z, 0.5, 1, hit)); return b; };
    this.s = { p: P.Ready, n: 0, b: [at(0), at(1)], near: 99, close: 0, since: 0 };
  }
  step(i: [Input, Input], quiet = false) {
    const s = this.s; s.n++; this.live = !quiet; if (s.p === P.Ready) { if (s.n >= READY) { s.p = P.Go; s.n = 0; } this.movers[0].step(s.b[0], NO_INPUT, TICK); this.movers[1].step(s.b[1], NO_INPUT, TICK); return; }
    if (s.p !== P.Go) { for (const k of [0, 1] as const) this.movers[k].step(s.b[k], NO_INPUT, TICK); return; }
    this.movers[0].step(s.b[0], i[0], TICK); this.movers[1].step(s.b[1], i[1], TICK); const c = s.b[this.chaser], r = s.b[1 - this.chaser], d = Math.sqrt((c.x - r.x) ** 2 + (c.y - r.y) ** 2 + (c.z - r.z) ** 2); s.near = Math.min(s.near, d); if (d < 1.9) s.close++;
    if (touches(this.world, c, r, this.tun[this.chaser].tagReach)) { s.p = P.Tagged; s.since = s.n; s.n = 0; this.end(); } else if (s.n >= this.ticks) { s.p = P.Safe; s.since = this.ticks; s.n = 0; this.end(); }
  }
  private end() { for (const b of this.s.b) if (b.s !== S.Vault && b.s !== S.Climb && b.s !== S.Roll) { b.s = S.Out; b.t = 0; } }
  save(to?: ChaseState): ChaseState { const s = this.s; if (!to) return { ...s, b: [{ ...s.b[0] }, { ...s.b[1] }] }; const { b } = to; copyBody(b[0], s.b[0]); copyBody(b[1], s.b[1]); Object.assign(to, s, { b }); return to; }
  load(f: ChaseState) { const { b } = this.s; copyBody(b[0], f.b[0]); copyBody(b[1], f.b[1]); Object.assign(this.s, f, { b }); }
  get left() { return this.s.p === P.Go ? Math.max(0, (this.ticks - this.s.n) / 60) : this.s.p === P.Ready ? this.ticks / 60 : Math.max(0, (this.ticks - this.s.since) / 60); }
}
export { speedOf };
