import { BLK, BLUE, GRN, ORG, Plan, RED, TEAL, WHT, YEL, type Course } from './plan';
export type { Course, Trial, Gate } from './plan';
const make = (p: Plan, c: Omit<Course, 'w' | 'd' | 'boxes' | 'pipes' | 'trials' | 'signs'>): Course => ({ ...c, w: p.w, d: p.d, boxes: p.boxes, pipes: p.pipes, trials: p.trials, signs: p.signs });

/** Show court. A tall cage in the middle, everything else is there to be cut round, over or under. */
function quad() {
  const p = new Plan(14, 14).floor('court').edge();
  p.deck(0, 0, 2.6, 2.6, 2.05, 'ply', undefined, 1.15, RED).pipe([-1.23, 3.18, -1.23], [1.23, 3.18, -1.23], RED).pipe([-1.23, 3.18, 1.23], [1.23, 3.18, 1.23], RED);
  p.twice(q => {
    q.box(0, 3.4, 2.6, 0.95, 0.5, 'ply'); // vault box in front of the cage
    q.box(-3.9, 1.1, 0.5, 1.0, 2.4, 'ply', RED); q.box(-4.6, 4.7, 1.6, 1.15, 1.6, 'ply').ramp(-1.55, 4.75, 1.3, 2.25, 1.13, -90, 'ply');
    q.box(3.1, 1.9, 1.7, 2.35, 0.16, 'ply', BLK, { yaw: Math.PI / 4 }); q.window(4.4, 4.6, 2.8, 2.35, -35, 1.3);
    q.goal([-5.9, -1.4], [-5.9, 0.9], 2.5, RED); q.rail([-2.6, 6.0], [-0.4, 6.0], 0.98, RED); q.box(6.1, 2.75, 1.2, 0.6, 1.2, 'ply');
  });
  p.trial('quad-1', 'Lap of the Quad', [-6, 0, -6], 0, [[-5.9, 0, -0.3], [-4.6, 1.15, 4.7], [0, 0, 5], [4.4, 0.95, 4.6], [5.9, 0, 0.3], [4.6, 1.15, -4.7], [0, 0, -5], [-5.8, 0, -5.6]], [11.5, 13.5, 17], 'Up the ramp, then let the window vault carry your speed.');
  p.trial('quad-2', 'Cage Fight', [0, 0, -6.2], 0, [[0, 0, -2.3], [0, 2.05, 0], [0, 0, 2.6], [3.9, 0, -1.1], [0, 2.05, 0], [-3, 0, 0], [0, 0, -5.6]], [13, 16, 20], 'Jump at the deck edge and keep pushing: you go up without stopping.');
  return make(p, { id: 'quad', name: 'The Quad', blurb: 'The show court. Tall cage, tight gaps, loud crowd.', hall: 'arena', spawn: [[0, -6.1, 0], [0, 6.1, 180]], accent: '#e8452c', match: true });
}
/** Old factory floor. Longer runs, more height, a container to get over. */
function foundry() {
  const p = new Plan(18, 14).floor('concrete').edge(6);
  p.box(-1.2, 0.2, 6.06, 2.45, 2.44, 'container', 0x2f6b8f, { yaw: 0.16 }); p.box(3.6, 0.95, 1.2, 1.25, 1.2, 'crate').box(-5.4, -1.2, 1.2, 1.25, 1.2, 'crate');
  p.deck(7.4, 0, 2.2, 7.4, 2.2, 'grate', undefined, 0, YEL).pipe([6.33, 3.2, -3.6], [6.33, 3.2, -1.2], YEL).pipe([6.33, 2.2, -3.6], [6.33, 3.2, -3.6], YEL).pipe([6.33, 2.2, -1.2], [6.33, 3.2, -1.2], YEL); p.ramp(7.4, 6.85, 1.5, 3.1, 2.18, 180, 'grate'); // catwalk down one side
  p.box(7.4, -4.5, 1.2, 1.1, 1.2, 'crate');
  p.box(-7.3, 4.6, 2.2, 0.95, 1.1, 'pallet').box(-7.3, 2.9, 1.1, 0.6, 1.1, 'pallet').box(-3.2, 4.4, 1.1, 1.05, 1.1, 'pallet').box(0.6, 4.6, 2.4, 0.95, 0.5, 'barrier').box(3.6, 4.9, 0.5, 0.95, 2.2, 'barrier');
  p.box(1.4, -3.9, 2.4, 0.95, 0.5, 'barrier').box(4.2, -5, 1.1, 0.95, 1.1, 'pallet').box(-3.4, -4.6, 0.5, 0.95, 2.4, 'barrier').box(-7.4, -4.7, 1.2, 1.25, 1.2, 'crate').box(-6.2, -4.7, 1.2, 0.62, 1.2, 'crate');
  p.goal([-7.6, -1.6], [-5.6, 1.2], 2.5, YEL).goal([2.2, -1.9], [4.4, -1.9], 2.55, YEL).rail([-1.6, -5.6], [-1.6, -3.4], 1, YEL).rail([-5.6, 5.9], [-5.6, 3.7], 1, YEL).pole(4.9, 2.7, 3.6, YEL).pole(-0.7, -2.4, 3.6, YEL).pole(-4.4, 2.6, 3.6, YEL);
  p.trial('foundry-1', 'Night Shift', [-8, 0, -6], 0, [[-7.4, 1.25, -4.7], [-6.6, 0, -0.2], [-7.3, 0.95, 4.6], [-1.6, 2.45, 0.2], [3.6, 0, 3], [7.4, 2.2, 2], [7.4, 2.2, -2.8], [1.4, 0.3, -3.9], [-7.8, 0, -6]], [16, 19, 24], 'The crate by the container is a step up. Catwalk railings can be vaulted.');
  p.trial('foundry-2', 'Clocking Off', [8, 0, -6], -90, [[1.4, 0.3, -3.9], [-3.4, 0.3, -4.6], [-6.6, 0, -0.2], [-4.4, 0, 3.4], [0.6, 0.3, 4.6], [5, 0, 3.6], [3.3, 0, -1.9], [7.4, 0, -6.1]], [12.5, 15, 19], 'Stay low and quick: rails can be slid under, poles turn you round.');
  return make(p, { id: 'foundry', name: 'The Foundry', blurb: 'Old factory floor. Catwalk, container and long straights.', hall: 'warehouse', spawn: [[-8.2, -6.2, 45], [5.4, 6.1, 215]], accent: '#e6a91a', match: true });
}
/** Bright gymnastics hall: soft blocks, wide lines, lots of flow. */
function skylight() {
  const p = new Plan(16, 16).floor('gymfloor').edge(5);
  p.box(0, 0, 2.2, 1.2, 2.2, 'foam', TEAL).box(0, 0, 1.1, 2.1, 1.1, 'foam', WHT);
  p.twice(q => {
    q.box(-4.4, 0, 0.7, 1.0, 3, 'foam', ORG).box(-2.6, 4.1, 2.8, 0.9, 0.7, 'foam', WHT).box(2.2, 4.4, 1.3, 0.6, 1.3, 'foam', YEL).box(3.7, 4.4, 1.3, 1.2, 1.3, 'foam', ORG).box(5.2, 4.4, 1.3, 1.8, 1.3, 'foam', TEAL);
    q.ramp(-6.6, 3.4, 1.6, 2.4, 1.18, 0, 'foam', TEAL).box(-6.6, 6.7, 1.6, 1.2, 1.8, 'foam', TEAL); q.goal([-3.6, 6.9], [-1.4, 6.9], 2.5, WHT).goal([2.7, 1.4], [2.7, -0.9], 2.5, WHT); q.rail([0.4, 6.6], [2.6, 6.6], 0.98, WHT); q.pole(-2.2, 1.9, 3.4, WHT);
    q.box(6.9, 1.6, 0.35, 2.5, 2.2, 'foam', WHT);
  });
  p.trial('sky-1', 'Stepping Stones', [-7, 0, 0], 0, [[-6.6, 1.2, 6.7], [-2.5, 0, 6.9], [2.2, 0.6, 4.4], [3.7, 1.2, 4.4], [5.2, 1.8, 4.4], [6.6, 0, 0], [6.6, 1.2, -6.7], [2.5, 0, -6.9], [-2.2, 0.6, -4.4], [-5.2, 1.8, -4.4], [-6.8, 0, 0]], [16, 19, 24], 'Small jumps between blocks keep more speed than big ones.');
  p.trial('sky-2', 'Loop the Loop', [0, 0, -7], 0, [[-1.6, 0.4, -4.1], [2.7, 0, 0.2], [2.2, 0, 1.9], [0, 0, 5.4], [-2.7, 0, 0.2], [-2.2, 0, -2.4], [2.2, 0, -1.9], [0, 2.1, 0]], [13, 16, 20], 'Swing through both high bars and spin the poles.');
  return make(p, { id: 'skylight', name: 'Skylight', blurb: 'Bright gym hall. Soft blocks and big flowing lines.', hall: 'gym', spawn: [[-6.8, -7.2, 30], [6.8, 7.2, 210]], accent: '#1b9aa0', match: true });
}
/** Finals night. Dark hall, glowing edges, a maze of bars and walls. */
function neon() {
  const p = new Plan(14, 14).floor('gloss').edge();
  p.box(0, 0, 0.3, 2.4, 4.4, 'panel', BLK).box(0, 0, 4.4, 2.4, 0.3, 'panel', BLK); // cross of walls in the middle: always a corner to go round
  p.twice(q => {
    q.deck(-4.6, 4.6, 2.6, 2.6, 1.95, 'panel', BLK, 1.1, 0x20c8ff).box(-2.4, 5.2, 1.2, 1.0, 1.2, 'panel', BLK); q.box(3.6, 3.4, 2.4, 0.95, 0.5, 'panel', BLK).box(5.4, 5.6, 1.4, 0.6, 1.4, 'panel', BLK); q.goal([1.0, 5.2], [3.0, 5.2], 2.5, 0xff3d8a).rail([-5.9, 2.3], [-3.6, 2.3], 0.98, 0xff3d8a);
    q.window(4.9, 0.0, 2.6, 2.35, 90, 1.3, 0.95, 2.05, 'panel', BLK); q.pole(2.4, 1.4, 3.2, 0x20c8ff).pole(-1.5, 3.2, 3.2, 0x20c8ff);
  });
  p.trial('neon-1', 'Lights Out', [-6.4, 0, -4.1], 60, [[-3.6, 0.3, -3.4], [-4.6, 0, 2.3], [-4.6, 1.95, 4.6], [-2.4, 1.0, 5.2], [2, 0, 5.2], [4.9, 0.95, 0], [4.6, 1.95, -4.6], [2.4, 1.0, -5.2], [-2, 0, -5.2], [-6.1, 0, -4.1]], [14.5, 17.5, 22], 'From the high deck, drop to the box and straight on to the bar.');
  p.trial('neon-2', 'Cross Examination', [6.4, 0, 4.1], 240, [[3.6, 0.3, 3.4], [1.5, 0, 0.9], [2.4, 0, -1.4], [-1, 0, -1.5], [-1.5, 0, 1.5], [0, 2.4, 0], [1.5, 0, 1.5], [5.4, 0.6, 5.6]], [12, 15, 19], 'Poles whip you round the cross. The middle wall is a jump and a pull.');
  return make(p, { id: 'neon', name: 'Neon', blurb: 'Finals night. Walls, windows and nowhere to breathe.', hall: 'neon', spawn: [[-6.3, -3.8, 60], [6.3, 3.8, 240]], accent: '#20c8ff', match: true });
}
/** Big hall with a corner for every move. */
function training() {
  const p = new Plan(26, 16).floor('gymfloor').edge(5);
  for (const [i, h] of [0.6, 0.8, 0.95, 1.1, 1.25].entries()) p.box(-10.6, -5.5 + i * 2.6, 2.6, h, 0.5, 'ply', i % 2 ? BLUE : undefined); // vault lane
  for (let i = 0; i < 4; i++) p.rail([-8, -5.2 + i * 3], [-5.6, -5.2 + i * 3], 0.95, BLUE); // slide lane
  for (let i = 0; i < 6; i++) p.pole(-3 + (i % 2) * 1.7, -5.6 + i * 1.6, 3.2, BLUE); // pole slalom
  p.goal([1, -5.5], [3.4, -5.5], 2.45, BLUE).goal([1, -2.6], [3.4, -2.6], 2.45, BLUE).goal([1, 0.3], [3.4, 0.3], 2.45, BLUE); // swings
  p.box(6.4, -6.2, 2.2, 0.95, 1.8, 'ply').box(6.4, -3.6, 2.2, 1.45, 1.8, 'ply').box(6.4, -1, 2.2, 2.0, 1.8, 'ply', BLUE).box(6.4, 1.7, 2.2, 2.7, 1.8, 'ply'); // climbing blocks
  p.box(10.2, -4.4, 0.3, 3.4, 4, 'ply', BLUE, { noGrip: true }).box(12.2, -1, 0.3, 3.4, 4, 'ply', undefined, { noGrip: true }); // kick walls
  p.ramp(9.6, 3.2, 2, 2.6, 1.3, 90, 'ply').box(12.3, 3.2, 1.0, 1.32, 2, 'ply', BLUE).box(10.6, 6.6, 2.2, 0.95, 0.5, 'ply').rail([6.2, 5.6], [8.4, 5.6], 0.98, BLUE).box(3.6, 5.2, 1.2, 0.6, 1.2, 'ply').box(1.2, 5.2, 1.2, 0.9, 1.2, 'ply', BLUE).box(-1.4, 5.2, 1.2, 1.2, 1.2, 'ply').goal([-4.6, 4.4], [-4.6, 6.6], 2.5, BLUE);
  const S = (x: number, z: number, text: string, yaw = 180) => p.signs.push({ x, y: 2.9, z, yaw, w: 2.2, text }); S(-10.6, 7.85, 'VAULT'); S(-6.8, 7.85, 'SLIDE'); S(-2.2, 7.85, 'POLES'); S(2.2, 7.85, 'SWING'); S(6.4, 7.85, 'CLIMB'); S(11, 7.85, 'KICK');
  p.trial('train-1', 'First Steps', [-10.6, 0, -7.4], 0, [[-10.6, 0.3, -5.5], [-10.6, 0.3, -2.9], [-10.6, 0.3, -0.3], [-10.6, 0, 6.6], [-6.8, 0, 5], [-6.8, 0, 0.8], [-6.8, 0, -7]], [9.5, 12, 16], 'Hold the stick right out and tap jump a stride before each box.');
  p.trial('train-2', 'Slalom', [-2.2, 0, -7.4], 0, [[-1.4, 0, -4.6], [-3, 0, -3], [-1.4, 0, -1.4], [-3, 0, 0.2], [-1.4, 0, 1.8], [-2.6, 0, 3.2], [2.2, 0, 2], [2.2, 0, -4], [2.2, 0, -7]], [10.5, 13, 17], 'Hold grab as you pass a pole and push the stick where you want to come out.');
  p.trial('train-3', 'Upstairs', [6.4, 0, -7.6], 0, [[6.4, 0.95, -6.2], [6.4, 1.45, -3.6], [6.4, 2, -1], [6.4, 2.7, 1.7], [7.3, 0, 6.6], [3.6, 0.6, 5.2], [1.2, 0.9, 5.2], [-1.4, 1.2, 5.2], [-4.6, 0, 5.5]], [11.5, 14, 18.5], 'Keep the stick pushed at the wall and one jump takes you all the way up.');
  return make(p, { id: 'training', name: 'Training Hall', blurb: 'A lane for every move. Nobody is chasing you.', hall: 'training', spawn: [[0, -7.2, 0], [-2, -7.2, 0]], accent: '#1f5fb8', match: false });
}
/** One long run from end to end. */
function gauntlet() {
  const p = new Plan(9, 46).floor('court').edge(), Z = -23;
  p.box(0, Z + 6, 9, 0.95, 0.5, 'ply').rail([-4.4, Z + 9.5], [4.4, Z + 9.5], 0.92, RED).box(-2.6, Z + 12.5, 3.8, 2.4, 0.2, 'ply', BLK).box(2.6, Z + 14.5, 3.8, 2.4, 0.2, 'ply', BLK).box(0, Z + 18, 9, 1.8, 1.8, 'ply').box(-1.6, Z + 21.4, 1.4, 1.2, 1.4, 'ply', RED).box(1.4, Z + 23.2, 1.4, 1.2, 1.4, 'ply', RED);
  p.pipe([-4.4, 2.5, Z + 26.5], [4.4, 2.5, Z + 26.5], RED).pole(-4.4, Z + 26.5, 2.52, RED).pole(4.4, Z + 26.5, 2.52, RED).pipe([-4.4, 2.5, Z + 29.4], [4.4, 2.5, Z + 29.4], RED).pole(-4.4, Z + 29.4, 2.52, RED).pole(4.4, Z + 29.4, 2.52, RED);
  p.ramp(0, Z + 31.6, 3, 2.6, 1.35, 0, 'ply').box(0, Z + 35, 3, 1.35, 1.6, 'ply').box(0, Z + 38.4, 3, 1.35, 1.4, 'ply').box(-3, Z + 34, 2.9, 2.4, 0.2, 'ply', BLK).box(3, Z + 34, 2.9, 2.4, 0.2, 'ply', BLK).box(0, Z + 41.6, 9, 0.9, 0.4, 'ply', RED);
  p.trial('line-1', 'The Line', [0, 0, Z + 1], 0, [[0, 0.3, Z + 6], [0, 0, Z + 9.5], [2.2, 0, Z + 12.5], [-2.2, 0, Z + 14.6], [0, 1.8, Z + 18], [0, 0, Z + 23.4], [0, 0, Z + 28], [0, 1.35, Z + 35], [0, 0.3, Z + 41.6], [0, 0, Z + 44.6]], [10.5, 12.5, 16], 'One breath, end to end. Every stop costs you half a second.', 2.2);
  p.trial('line-2', 'The Line, Backwards', [0, 0, Z + 45], 180, [[0, 0.3, Z + 41.6], [0, 1.35, Z + 38.4], [0, 1.35, Z + 35], [0, 0, Z + 28], [0, 0, Z + 22.4], [0, 1.8, Z + 18], [-2.2, 0, Z + 14.6], [2.2, 0, Z + 12.5], [0, 0, Z + 9.5], [0, 0.3, Z + 6], [0, 0, Z + 1.4]], [11.5, 13.5, 17], 'The ramp is a drop this way round. Roll out of it.', 2.2);
  return make(p, { id: 'line', name: 'The Line', blurb: 'Forty-six metres, one direction, no excuses.', hall: 'arena', spawn: [[0, Z + 1, 0], [0, Z + 3, 0]], accent: '#e8452c', match: false });
}
export const COURSES: Course[] = [quad(), foundry(), skylight(), neon(), training(), gauntlet()];
export const courseById = (id: string) => COURSES.find(c => c.id === id) || COURSES[0];
void GRN;
