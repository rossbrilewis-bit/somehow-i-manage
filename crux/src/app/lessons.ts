// The practice wall teaches one thing at a time, each passed by doing it, on the way up.
import { H, type Climb, type Climber, type Press, type Said } from '../climb/climber';
import { S } from '../move/body';
export interface Lesson { title: string; text: string; keys?: string; done: string; /** which ledge this is taught from, as height and x, and how high is too high for it */ at?: [number, number]; max?: number; hold?: (c: Climb, i: Press, cl: Climber) => boolean; secs?: number; on?: (e: Said, c: Climb, cl: Climber) => boolean }
let last = -1, turns = 0;
export const LESSONS: Lesson[] = [
  { title: 'Get on the wall', text: 'Walk up to the rock with the left stick. Push the <b class="rc">right stick</b> up to raise that hand, and <b>let go</b> to grip.', keys: 'Walk up with <b>W</b>. The arrow keys move your <b class="rc">right hand</b>. Hold <b>Up</b>, then let go to grip.', done: 'You are climbing.', hold: c => c.b.s === S.Rock },
  { title: 'Hand over hand', text: 'Each stick is a hand. Push the <b class="lc">left stick</b> up and let go when its ring turns bright. Then the <b class="rc">right</b>. Then left again. One at a time!', keys: '<b class="lc">W A S D</b> move your left hand, the <b class="rc">arrows</b> your right. Hold, and let go when the ring turns bright. One hand at a time!', done: 'That is most of climbing.', on: e => { if (e.k !== 'hold' && e.k !== 'catch') return false; turns = e.hand !== last ? turns + 1 : 1; last = e.hand; return turns >= 4; } },
  { title: 'Reach where you like', at: [5.5, -3.2], max: 12, text: 'The further you push, the further the hand goes. Push a stick <b>sideways</b> and let go over a hold.', done: 'Let go over bare rock and that hand is left with nothing.', on: (e, c, cl) => e.k === 'hold' && e.hold >= 0 && Math.abs(cl.wall.holds[e.hold].x - c.b.x) > 0.42 },
  { title: 'Watch your arms', at: [5.5, -3.2], max: 12, text: 'The ring round each stick fills as that arm tires. When it is full, you slip. <b>Let go of both sticks</b> to hold on and rest.', done: 'Big holds tire you least. One hand tires you most.', hold: c => c.b.s === S.Rock && c.hands.every(h => h.s === H.On) && c.idle > 0.4, secs: 1.4 },
  { title: 'Over the edge', at: [5.5, -3.2], max: 12.4, text: 'Climb to the ledge, grip its edge, then push up again.', done: 'On a ledge you can run about.', on: e => e.k === 'climb', },
  { title: 'Jump for it', text: 'Climb the next wall. When the next hold is too far, <b>hold Jump</b> to wind up and let go to leap. In the air, push a stick at the hold and <b>let go to grip</b>.', keys: 'Climb the next wall. When the next hold is too far, hold <b>Space</b> to wind up and let go to leap. In the air, hold <b class="rc">Up</b>, then let go to grip.', done: 'The longer you wind up, the further you fly.', at: [5.5, -3.2], max: 8.4, on: (e, c) => (e.k === 'catch' || e.k === 'hold') && c.n - leapt < 90 },
  { title: 'Fall off', text: 'Get a few metres up the wall and push <b>both sticks</b> at once. With no hand on the rock, you fall. The rope will hold you.', done: 'Moving your only hand does the same. Always keep one on.', at: [5.5, -3.2], max: 10.5, on: e => e.k === 'rope' },
  { title: 'Get back on', text: 'Push the sticks up to climb the rope, then let go next to a hold to grip it.', done: 'Falling costs you time, nothing else. Over the sea it is a swim.', hold: c => c.b.s === S.Rock || !!c.b.on },
  { title: 'Mind the gap', text: 'Carry on to the next ledge. Run along it and press <b>Jump</b> before the gap.', done: 'If you come up short, push up and let go to grab the edge.', at: [13.4, -1.4], max: 14, hold: c => c.b.y > 12.5 && c.b.x > 4.2 && !!c.b.on },
  { title: 'Finish it', text: 'Climb the last wall and stand on top.', done: 'That is everything.', hold: c => c.topped },
];
let leapt = -999;
export const heard = (e: Said, c: Climb) => { if (e.k === 'leap') leapt = c.n; };
export const begin = () => { last = -1; turns = 0; leapt = -999; };
