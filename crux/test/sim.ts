import { build, type Plan } from '../src/climb/build';
import { Climber, newClimb, packPress, unpackPress, type Climb, type Press, type Said } from '../src/climb/climber';
import { RockWorld } from '../src/climb/wall';
import { Mover, S } from '../src/move/body';
import { evenSkills, tune } from '../src/move/tuning';
import { Bot, type Nerve } from '../src/play/bot';
export const DT = 1 / 60;
export function setup(plan: Plan, water?: number) { const wall = build(plan), world = new RockWorld(wall), said: Said[] = [], cl = new Climber(world, wall, new Mover(world, tune(evenSkills(7)), e => said.push({ ...e, hand: -1, hold: -1 })), plan.safety, water, e => said.push(e)); return { wall, world, cl, c: newClimb(wall), said }; }
export function climb(plan: Plan, o: { water?: number; secs?: number; nerve?: Nerve; until?: (c: Climb) => boolean; log?: boolean; pack?: boolean } = {}) {
  const k = setup(plan, o.water), bot = new Bot(k.cl, o.nerve), { c, cl, said } = k; let t = 0; const trail: string[] = [], seen = () => { const n = said.splice(0); if (o.log) for (const e of n) if (!['step', 'reach', 'hold'].includes(e.k)) trail.push(`${t.toFixed(2)} ${e.k} ${e.v.toFixed(2)} x${e.x.toFixed(2)} y${e.y.toFixed(2)} z${e.z.toFixed(2)}`); return n; }; const count: Record<string, number> = {};
  for (; t < (o.secs ?? 300); t += DT) { const i: Press = o.pack === false ? bot.think(c, DT) : unpackPress(packPress(bot.think(c, DT))); cl.step(c, i, DT); for (const e of seen()) count[e.k] = (count[e.k] ?? 0) + 1; if (c.b.s === S.Out && c.b.t > 0.6) cl.again(c); if (!isFinite(c.b.x + c.b.y + c.b.z + c.b.vx + c.b.vy)) throw new Error('not a number'); if (c.topped || o.until?.(c)) break; }
  return { ...k, t, trail, count, bot };
}
