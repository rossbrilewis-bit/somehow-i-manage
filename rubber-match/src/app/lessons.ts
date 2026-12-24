// The first few minutes. Each step has one thing to do, checked by what happens in the hall.
import { Bout, type Ev, type Man } from '../play/bout';
export interface Step { title: string; text: string; keys?: string; done: string; /** what the thrower across the line does: seconds between throws, how fast, and where */ feed?: [number, number, 'at' | 'high']; armed?: boolean; on?: (e: Ev, m: Man) => boolean; hold?: (m: Man, d: { moved: number; turned: number }) => boolean; times?: number }
export const STEPS: Step[] = [
  { title: 'Look and move', text: 'Your left thumb runs. Drag anywhere on the right to look around.', keys: 'WASD to run. Click once, then the mouse looks.', done: 'You can run one way and look another.', hold: (_m, d) => d.moved > 5 && d.turned > 1.2 },
  { title: 'Pick one up', text: 'Run over a ball with empty hands.', done: 'That is all it takes.', on: (e, m) => e.k === 'pick' && e.who === m.id },
  { title: 'Throw', text: 'Hold Throw to fill the bar. Let go while it is green. Hit one of the three.', keys: 'Hold the left mouse button.', done: 'Hit below the head and before it bounces, and they are out.', armed: true, on: (e, m) => e.k === 'hit' && e.by === m.id && !e.a },
  { title: 'Run into it', text: 'Now keep running forward as you let go. The ring shrinks and the ball flies harder.', done: 'Forward is power and aim. Backing off costs you both.', armed: true, on: (e, m) => e.k === 'throw' && e.who === m.id && Bout.runup(m) > 0.55 },
  { title: 'Catch', text: 'Face the thrower with empty hands. Press Catch as the ring closes on the ball.', keys: 'Right mouse button, or E.', done: 'A catch puts the thrower out and brings a teammate back.', feed: [2.7, 11.5, 'at'], on: (e, m) => e.k === 'catch' && e.who === m.id },
  { title: 'Dodge', text: 'Push the stick sideways and tap Dodge. Get out of the way twice.', keys: 'A or D with Shift.', done: 'It needs a moment before you can do it again.', feed: [2.5, 13.5, 'at'], times: 2, on: (e, m) => e.k === 'near' && e.who === m.id },
  { title: 'Duck', text: 'With the stick still, hold Dodge to duck under a high one.', keys: 'Hold Shift.', done: 'Jump does the same for the low ones.', feed: [2.5, 13, 'high'], on: (e, m) => e.k === 'near' && e.who === m.id && m.b.h < 1.5 },
  { title: 'Block', text: 'Holding a ball, Catch turns into Block. Hold it up as the throw arrives.', done: 'Hard throws can knock the ball out of your hands.', armed: true, feed: [2.6, 12, 'at'], on: (e, m) => e.k === 'block' && e.who === m.id },
];
