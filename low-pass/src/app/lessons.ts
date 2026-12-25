// The first flight, one thing at a time.
import type { Ev } from '../sim/sim';
import type { Flyer } from '../sim/flyer';
export interface Tally { t: number; left: number; right: number; up: number; down: number; low: number; burn: number; brake: number }
export interface Step { title: string; text: string; done: string; hold?: (f: Flyer, s: Tally) => boolean; on?: (e: Ev, me: Flyer) => boolean; /** put a slow plane ahead of you */ drone?: boolean; /** and keep firing at you */ shot?: boolean }
export const STEPS: Step[] = [
  { title: 'Steer', text: 'Put your left thumb anywhere on the left side. Bank left, then right.', done: 'That is steering.', hold: (_, s) => s.left > 0.6 && s.right > 0.6 },
  { title: 'Climb and dive', text: 'Now up, then down. The plane helps you over the ground, but it cannot save you from everything.', done: 'Good.', hold: (_, s) => s.up > 0.5 && s.down > 0.5 },
  { title: 'Fly low', text: 'The burner charges faster the lower you go. Stay under 48 metres and watch the bar fill.', done: 'Low is fast. That is the whole trick.', hold: (_, s) => s.low > 3.2 },
  { title: 'Light the burner', text: 'Hold Burner. It is much faster, but you turn wider.', done: 'Remember to save some for the straights.', hold: (_, s) => s.burn > 1.6 },
  { title: 'Brake into a corner', text: 'Hold Brake and steer. The plane turns far tighter.', done: 'Brake, turn, burn.', hold: (_, s) => s.brake > 0.9 },
  { title: 'Roll', text: 'Steer to one side and tap Roll. It slips you sideways and shakes off a missile that is close.', done: 'In a dogfight, pull up as you tap it and you flip right round.', on: (e, me) => e.k === 'roll' && e.who === me.id },
  { title: 'Guns', text: 'There is a plane ahead. Put the cross on it and hold Guns. Aim at the small circle, where it is going to be.', done: 'Down it goes.', drone: true, on: (e, me) => e.k === 'down' && e.who !== me.id },
  { title: 'Missile', text: 'Keep the next one near the middle until it says LOCKED, then tap Missile.', done: 'Straight in.', drone: true, on: (e, me) => (e.k === 'down' && e.who !== me.id) || (e.k === 'boom' && e.by === me.id && e.a === 1) },
  { title: 'Flares', text: 'Now somebody is shooting at you. When you see MISSILE, tap Flares.', done: 'You are ready.', shot: true, on: (e, me) => (e.k === 'flare' || e.k === 'dodge') && e.who === me.id }];
