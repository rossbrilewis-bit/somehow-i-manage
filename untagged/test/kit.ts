// Drives a body with scripted sticks and buttons, for tests and for the film strips.
import { Mover, NO_INPUT, S, newBody, speedOf, type Body, type Input, type Told } from '../src/move/body';
import { evenSkills, tune, type Skills } from '../src/move/tuning';
import { World, type BoxDef, type PipeDef } from '../src/move/world';
import { headingOf, wrap } from '../src/move/dmath';
export const DT = 1 / 60, GROUND: BoxDef = { x: 0, y: -1, z: 0, w: 80, h: 1, d: 80 };
export type Script = (t: number, b: Body) => Partial<Input>;
export interface Frame { t: number; b: Body; ev: Told[] }
export function play(boxes: BoxDef[], pipes: PipeDef[], script: Script, secs: number, o: { skills?: Skills; z?: number; x?: number; y?: number; yaw?: number } = {}) {
  const w = new World([GROUND, ...boxes], pipes); let ev: Told[] = []; const m = new Mover(w, tune(o.skills || evenSkills(6)), e => ev.push(e)), b = newBody(0, o.x || 0, o.y || 0, o.z || 0, o.yaw || 0), out: Frame[] = [];
  for (let n = 0; n < secs * 60; n++) { ev = []; m.step(b, { ...NO_INPUT, ...script(n * DT, b) }, DT); out.push({ t: (n + 1) * DT, b: { ...b }, ev }); if (!isFinite(b.x + b.y + b.z + b.vx)) throw new Error('not a number at ' + n * DT); }
  return out;
}
export const told = (f: Frame[]) => f.flatMap(x => x.ev.filter(e => e.k !== 'step').map(e => `${x.t.toFixed(2)} ${e.k} ${e.v.toFixed(1)}`));
export const trace = (f: Frame[], every = 6, from = 1.2) => f.filter((q, i) => q.t > from && i % every === 0).map(({ t, b }) => `${t.toFixed(2)} ${S[b.s].padEnd(5)} x${b.x.toFixed(2)} y${b.y.toFixed(2)} z${b.z.toFixed(2)} v${speedOf(b).toFixed(1)} vy${b.vy.toFixed(1)} yaw${((b.yaw * 180) / Math.PI).toFixed(0)}`).join('\n');
export { S, speedOf, headingOf, wrap, evenSkills };
