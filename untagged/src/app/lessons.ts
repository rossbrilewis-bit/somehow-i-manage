// Ten moves in the training hall, one at a time, each passed by doing it.
import { S, speedOf, type Body, type Input, type Told } from '../move/body';
export interface Lesson { title: string; text: string; done: string; at?: [number, number, number]; hold?: (b: Body, i: Input) => boolean; secs?: number; on?: (e: Told, b: Body) => boolean; out?: (b: Body) => boolean }
const m = (i: Input) => Math.hypot(i.x, i.z);
export const LESSONS: Lesson[] = [
  { title: 'Walk, then run', text: 'Push the stick a little to walk. Push it right out to run.', done: 'The further you push, the faster you go.', hold: b => speedOf(b) > 5.2, secs: 0.8 },
  { title: 'Change direction', text: 'At full speed, flick the stick the opposite way.', done: 'You plant a foot and drive off it. The sharper the turn, the more speed it costs.', on: e => e.k === 'cut' && e.v > 2.2 },
  { title: 'Dash', text: 'Press <b>Dash</b> with the stick pointing somewhere. Sideways it is a dodge, forwards it is a lunge.', done: 'It needs a moment to come back. The ring shows when.', on: e => e.k === 'dash' },
  { title: 'Vault', text: 'Run at the boxes and tap <b>Jump</b> a stride before each one.', done: 'Keep the stick pushed and you keep your speed.', at: [-10.6, -7.4, 0], on: e => e.k === 'vault' },
  { title: 'Slide', text: 'Run at the rail and hold <b>Slide</b> to go under it.', done: 'Hold it to stay down, let go to pop up.', at: [-6.8, 6.8, 180], on: (e, b) => e.k === 'rise' && b.z < 5 },
  { title: 'Spin a pole', text: 'Run past a pole holding <b>Grab</b>, and point the stick where you want to come out.', done: 'That is the fastest way there is to turn round.', at: [-2.2, -7.2, 0], on: e => e.k === 'launch' },
  { title: 'Climb a pole', text: 'Walk up to a pole and press <b>Grab</b> with the stick pushed towards it. Then push up.', done: 'Push away and jump to leap off.', at: [-2.2, -7.2, 0], hold: (b, i) => b.s === S.Pole && m(i) > 0.4, secs: 0.6 },
  { title: 'Swing', text: 'Run under the high bar and press <b>Grab</b>. Let go as you swing forward.', done: 'Push the stick in time with the swing to go higher.', at: [2.2, -7.2, 0], on: e => e.k === 'launch' && e.v > 2 },
  { title: 'Climb a wall', text: 'Run at the tall block with the stick pushed and press <b>Jump</b>.', done: 'If you only catch the edge, keep pushing to pull yourself up.', at: [6.4, -7.6, 0], on: e => e.k === 'climb' && e.v > 0.8 },
  { title: 'Kick off a wall', text: 'Run beside a wall, turn the stick away from it and press <b>Jump</b>.', done: 'Off one wall, over someone\'s head, and gone.', at: [10.4, -7.2, 0], on: e => e.k === 'kick' },
];
