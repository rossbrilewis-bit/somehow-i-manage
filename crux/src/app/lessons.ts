// The practice wall teaches one thing at a time, each passed by doing it, on the way up.
import { H, type Climb, type Climber, type Press, type Said } from '../climb/climber';
import { S } from '../move/body';
export interface Lesson { title: string; text: string; keys?: string; done: string; /** which ledge this is taught from, as height and x, and how high is too high for it */ at?: [number, number]; max?: number; hold?: (c: Climb, i: Press, cl: Climber) => boolean; secs?: number; on?: (e: Said, c: Climb, cl: Climber) => boolean }
let last = -1, turns = 0;
export const LESSONS: Lesson[] = [
  { title: 'Get on the wall', text: 'Walk up to the rock with the stick. Then press <b class="lc">Left</b> or <b class="rc">Right</b> to grab the hold with the ring on it.', keys: 'Walk up with <b>W</b>. <b class="lc">J</b> or left mouse is your left hand, <b class="rc">K</b> or right mouse your right.', done: 'You are climbing.', hold: c => c.b.s === S.Rock },
  { title: 'Hand over hand', text: 'Keep the stick up and press <b class="lc">Left</b>, then <b class="rc">Right</b>, then <b class="lc">Left</b>. The rings show where each hand will go.', done: 'That is most of climbing.', on: e => { if (e.k !== 'hold' && e.k !== 'catch') return false; turns = e.hand !== last ? turns + 1 : 1; last = e.hand; return turns >= 4; } },
  { title: 'Reach where you like', at: [5.5, -3.2], max: 12, text: 'The hand goes where the stick points. Point it sideways and press a hand button.', done: 'Up, down, sideways, even across your own body.', on: (e, c, cl) => (e.k === 'hold' || e.k === 'reach') && e.hold >= 0 && Math.abs(cl.wall.holds[e.hold].x - c.b.x) > 0.42 },
  { title: 'Watch your arms', at: [5.5, -3.2], max: 12, text: 'The ring round each hand button fills as that arm tires. When it is full, you slip. Keep <b>both hands</b> on and stay still to rest.', done: 'Big holds tire you least. One hand tires you most.', hold: c => c.b.s === S.Rock && c.hands.every(h => h.s === H.On) && c.idle > 0.4, secs: 1.4 },
  { title: 'Over the edge', at: [5.5, -3.2], max: 12.4, text: 'Climb to the ledge, grab its edge, and push the stick up.', done: 'On a ledge you can run about.', on: e => e.k === 'climb', },
  { title: 'Jump for it', text: 'Climb the next wall. When the next hold is too far, <b>hold Jump</b> to wind up, point the stick at it and <b>let go of the button</b>. Hold a hand button in the air to catch.', done: 'The longer you wind up, the further you fly.', at: [5.5, -3.2], max: 8.4, on: (e, c) => (e.k === 'catch' || e.k === 'hold') && c.n - leapt < 90 },
  { title: 'Fall off', text: 'Get a few metres up the wall and press <b>Drop</b>. The rope will hold you.', done: 'Push up to climb the rope, swing with the stick, and grab the rock again.', at: [5.5, -3.2], max: 10.5, on: e => e.k === 'rope' },
  { title: 'Get back on', text: 'Push the stick up to pull yourself up the rope, then grab a hold.', done: 'Falling costs you time, nothing else. Over the sea it is a swim.', hold: c => c.b.s === S.Rock || !!c.b.on },
  { title: 'Mind the gap', text: 'Carry on to the next ledge. Run along it and press <b>Jump</b> before the gap.', done: 'If you come up short, hold a hand button to grab the edge.', at: [13.4, -1.4], max: 14, hold: c => c.b.y > 12.5 && c.b.x > 4.2 && !!c.b.on },
  { title: 'Finish it', text: 'Climb the last wall and stand on top.', done: 'That is everything.', hold: c => c.topped },
];
let leapt = -999;
export const heard = (e: Said, c: Climb) => { if (e.k === 'leap') leapt = c.n; };
export const begin = () => { last = -1; turns = 0; leapt = -999; };
