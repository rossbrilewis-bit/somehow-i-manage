// The lesson: one thing at a time, against a coach who feeds the ball by hand.
import type { Ev, Feed, Man, Shot } from '../play/match';
import { HL } from '../venues';
export interface Ctx { moved: number; hand: number; hits: number }
export interface Target { x: number; z: number; r: number; hit?: boolean }
export interface Step { title: string; text: string; keys?: string; done: string; times?: number; /** the coach feeds this */ feed?: (n: number) => Partial<Feed>; serve?: boolean; targets?: (n: number) => Target[]; /** told of each ball of yours that lands on the far side */ land?: (s: Shot, e: Ev, t: Target[]) => boolean; hold?: (c: Ctx, m: Man) => boolean; /** what to say about one that did not count */ miss?: string }
const on = (e: Ev, t: Target[]) => { const q = t.find(q => !q.hit && Math.hypot(q.x - e.x, q.z - e.z) < q.r + 0.03); if (q) q.hit = true; return !!q; };
export const STEPS: Step[] = [
  { title: 'Move', text: 'Your left thumb walks. Go side to side, and back from the table.', keys: 'W A S D', done: 'Small steps. Get there before the ball does.', hold: c => c.moved > 3 },
  { title: 'Your racket', text: 'Your right thumb is your hand. Hold it anywhere on the right and slide: the racket goes exactly where it goes.', keys: 'I J K L', done: 'Left of you is backhand, right is forehand.', hold: c => c.hand > 1.6 },
  { title: 'Hit it', text: 'Pull your right thumb <b>down</b>, then sweep it <b>up through the ball</b> as the ring closes. A tap does nothing. Longer and quicker hits harder.', keys: 'Up arrow', done: 'That is a drive. The ball dips because of the topspin.', times: 3, feed: () => ({ v: 4.6, top: 10 }), land: s => s.sy > 0, miss: 'Pull back, then sweep up as the ring turns green' },
  { title: 'Aim it', text: 'The ball goes the way you sweep. Up and left, or up and right. Hit the yellow circles.', keys: 'Two arrows together', done: 'Away from where they are standing is usually best.', times: 2, feed: () => ({ v: 4.6, top: 10 }), targets: () => [{ x: 0.42, z: HL - 0.45, r: 0.27 }, { x: -0.42, z: HL - 0.45, r: 0.27 }], land: (_, e, t) => on(e, t), miss: 'Sweep toward the circle' },
  { title: 'Backspin', text: 'A <b class="blue">blue</b> ball has backspin and drops off your racket. Start <b>above</b> it and sweep <b>down</b> to push it back.', keys: 'Down arrow', done: 'You can also lift it with a big swing up. A soft one goes in the net.', times: 2, feed: () => ({ v: 4.1, top: -240, tz: -0.8 }), land: s => s.sy < 0, miss: 'Start above the ball and cut down through it' },
  { title: 'Smash', text: 'When it sits up high, pull back and swing up as hard as you can.', keys: 'Up arrow', done: 'Nobody gets those back.', times: 2, feed: () => ({ v: 4.4, top: 0, clear: 0.62, tz: -0.98 }), land: s => s.kind === 'smash', miss: 'Harder, and while it is above the net' },
  { title: 'Serve', text: 'Touch the right side to throw the ball up, and keep your thumb down. Pull back, then sweep through the ball as it drops. Up is fast, down is backspin, sideways curls.', keys: 'Space, then an arrow', done: 'It has to bounce on your side first. The game sees to that.', times: 2, serve: true, land: s => s.kind === 'serve', miss: 'Touch, pull back, and sweep as it drops' },
];
/** practice in the career: fifteen balls */
export interface Drill { id: string; name: string; line: string; what: string; balls: number; feed?: (n: number, r: () => number) => Partial<Feed>; serve?: boolean; targets?: (n: number) => Target[]; score: (s: Shot, e: Ev, t: Target[]) => number }
const spots = (n: number): Target[] => { const a = [[0.45, 0.42], [-0.45, 0.42], [0, 0.35], [0.5, 0.85], [-0.5, 0.85]][(n * 7) % 5]; return [{ x: a[0], z: HL - a[1], r: 0.24 }]; };
export const DRILLS: Drill[] = [
  { id: 'aim', name: 'Target practice', line: 'Hit the circle wherever it moves', what: 'circles hit', balls: 15, feed: (_, r) => ({ v: 4.8 + r() * 1.4, top: 10 + r() * 50, tx: (r() - 0.5) * 1.1 }), targets: spots, score: (_, e, t) => +on(e, t) },
  { id: 'spin', name: 'Reading spin', line: 'Orange or blue: get every one of them back', what: 'returned', balls: 15, feed: (_, r) => (r() < 0.5 ? { v: 4.1, top: -180 - r() * 90, tz: -0.8, tx: (r() - 0.5) * 1 } : { v: 6 + r() * 1.5, top: 90 + r() * 90, tz: -1, tx: (r() - 0.5) * 1 }), score: () => 1 },
  { id: 'serve', name: 'Serving', line: 'Drop your serve in the circle', what: 'circles hit', balls: 12, serve: true, targets: n => [{ x: n % 2 ? 0.4 : -0.4, z: n % 3 ? HL - 0.4 : 0.5, r: 0.3 }], score: (_, e, t) => +on(e, t) },
];
