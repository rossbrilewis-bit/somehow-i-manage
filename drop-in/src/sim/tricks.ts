// What a flick does in each sport, and what the result is called.
// A flick either starts a part spinning (touch again to catch it) or a grab (touch again to let go).
import type { Sport } from './course';
export type Dir = 'l' | 'r' | 'u' | 'd';
/** what turns: bars and frame on a bike; on a skateboard everything is the board itself */
export type Axis = 'bars' | 'whip' | 'roll' | 'yaw' | 'pitch';
export interface Spin { k: 'spin'; name: string; pts: number; /** whole steps to turn on each axis */ ax: [Axis, number][]; tip: string }
export interface Pose { k: 'pose'; name: string; pts: number; /** how the board or skis are held; see gfx */ id: string; tip: string }
export type Trick = Spin | Pose;
/** size of one step on an axis, in turns */
export const STEP: Record<Axis, number> = { bars: 1, whip: 1, roll: 1, yaw: 0.5, pitch: 1 };
/** steps a second */
export const RATE: Record<Axis, number> = { bars: 1.75, whip: 1.45, roll: 1.9, yaw: 2.6, pitch: 1.6 };
const spin = (name: string, pts: number, ax: [Axis, number][], tip: string): Spin => ({ k: 'spin', name, pts, ax, tip }), pose = (name: string, pts: number, id: string, tip: string): Pose => ({ k: 'pose', name, pts, id, tip });
/** first letter: which finger (f is the front one), second: which way it was flicked */
export const BOOK: Record<Sport, Record<string, Trick>> = {
  bmx: {
    fr: spin('Barspin', 250, [['bars', 1]], 'The bars spin right round'), fl: spin('Opposite barspin', 260, [['bars', -1]], 'The bars spin the other way'),
    fu: pose('Toboggan', 320, 'toboggan', 'Nose up, bars turned across'), fd: pose('Turndown', 340, 'turndown', 'Bars down past your knee, back end up'),
    br: spin('Tailwhip', 420, [['whip', 1]], 'The bike goes round, the bars stay put'), bl: spin('Opposite tailwhip', 440, [['whip', -1]], 'Round the other way'),
    bu: pose('Superman', 480, 'superman', 'Push the bike right out in front'), bd: spin('Bikeflip', 620, [['roll', 1]], 'The whole bike rolls over'),
  },
  skate: {
    fr: spin('Shuvit', 150, [['yaw', 1]], 'The board turns half way round'), fl: spin('Frontside shuvit', 160, [['yaw', -1]], 'Half way round the other way'),
    fu: spin('360 flip', 650, [['roll', 1], ['yaw', 2]], 'A kickflip and a full turn together'), fd: spin('Hardflip', 520, [['roll', 1], ['yaw', -1]], 'A kickflip with a frontside shuvit'),
    bl: spin('Kickflip', 300, [['roll', 1]], 'The board rolls over once'), br: spin('Heelflip', 310, [['roll', -1]], 'Rolls the other way, off the heel'),
    bu: spin('Laser flip', 700, [['roll', -1], ['yaw', -2]], 'A heelflip and a full turn'), bd: spin('Impossible', 480, [['pitch', 1]], 'The board loops end over end'),
  },
  snow: {
    fl: pose('Mute', 260, 'mute', 'Front hand, toe edge'), fr: pose('Indy', 250, 'indy', 'Back hand between your feet'), fu: pose('Nose grab', 320, 'nose', 'Hold the front tip'), fd: pose('Japan', 400, 'japan', 'Mute with the board pulled up behind'),
    bl: pose('Melon', 270, 'melon', 'Front hand, heel edge'), br: pose('Stalefish', 340, 'stale', 'Back hand behind the knee, heel edge'), bu: pose('Method', 420, 'method', 'The board kicked up behind you'), bd: pose('Tail grab', 320, 'tail', 'Hold the back tip'),
  },
  ski: {
    fl: pose('Mute', 280, 'mute', 'Skis crossed, hand across'), fr: pose('Safety', 240, 'safety', 'Hold the outside edge'), fu: pose('Iron cross', 380, 'cross', 'Skis crossed, tails up behind'), fd: pose('Japan', 420, 'japan', 'Reach round behind the knee'),
    bl: pose('Daffy', 300, 'daffy', 'One ski forward, one back'), br: pose('Spread eagle', 220, 'spread', 'Skis as wide as they go'), bu: pose('Backscratcher', 340, 'scratch', 'Tips down, tails to your back'), bd: pose('Tail grab', 360, 'tail', 'Hold the back of the ski'),
  },
};
const N = ['', '', 'Double ', 'Triple ', 'Quad '], many = (n: number, s: string) => (n > 4 ? `${n}x ` + s : N[n] + (n > 1 ? s.toLowerCase() : s));
export interface Part { name: string; pts: number }
/** what the parts that turned add up to. t: whole steps on each axis */
export function parts(sport: Sport, t: Record<Axis, number>): Part[] {
  const o: Part[] = [], up = (n: number) => Math.pow(Math.abs(n), 1.25);
  if (sport === 'bmx') { if (t.bars) o.push({ name: many(Math.abs(t.bars), t.bars > 0 ? 'Barspin' : 'Opposite barspin'), pts: 250 * up(t.bars) }); if (t.whip) o.push({ name: many(Math.abs(t.whip), t.whip > 0 ? 'Tailwhip' : 'Opposite tailwhip'), pts: 420 * up(t.whip) }); if (t.roll) o.push({ name: many(Math.abs(t.roll), 'Bikeflip'), pts: 620 * up(t.roll) }); return o; }
  const { roll: r, yaw: y, pitch: p } = t; if (!r && !y && !p) return o; const a = Math.abs(r), key = `${r},${y}`;
  const NAMED: Record<string, [string, number]> = { '1,0': ['Kickflip', 300], '-1,0': ['Heelflip', 310], '1,1': ['Varial kickflip', 480], '-1,-1': ['Varial heelflip', 490], '1,2': ['360 flip', 650], '-1,-2': ['Laser flip', 700], '1,-1': ['Hardflip', 520], '-1,1': ['Inward heelflip', 540], '1,-2': ['360 hardflip', 760], '-1,2': ['360 inward heelflip', 780], '1,3': ['540 flip', 900], '1,4': ['720 flip', 1200], '2,2': ['Double 360 flip', 1150] };
  if (NAMED[key]) o.push({ name: NAMED[key][0], pts: NAMED[key][1] }); else { if (a) o.push({ name: many(a, r > 0 ? 'Kickflip' : 'Heelflip'), pts: 300 * up(a) }); if (y) { const n = Math.abs(y); o.push({ name: (n > 1 ? n * 180 + ' ' : '') + (y > 0 ? 'Shuvit' : 'Frontside shuvit').replace(/^S/, n > 1 ? 's' : 'S'), pts: 150 * up(n) }); } }
  if (p) o.push({ name: many(Math.abs(p), 'Impossible'), pts: 480 * up(p) }); return o;
}
/** flips and spins of the whole thing. half: half turns, flip: whole flips (+ is back), lean: whether it was held off to one side */
export function airName(sport: Sport, half: number, flip: number, lean: boolean): Part | null {
  const h = Math.abs(half), f = Math.abs(flip), deg = h * 180; if (!h && !f) return null; const pts = Math.round(110 * Math.pow(h, 1.55) + 650 * Math.pow(f, 1.5) + (h && f ? 220 * h : 0) + (lean ? 150 * Math.max(1, h) : 0)), snow = sport === 'snow' || sport === 'ski', dbl = many(f, ''), W = (s: string) => (f > 1 ? dbl + s.toLowerCase() : s);
  if (!f) return { name: lean ? (h >= 2 ? `Cork ${deg}` : `Tweaked ${deg}`) : `${deg}`, pts };
  if (!h) return { name: W(flip > 0 ? 'Backflip' : 'Frontflip'), pts };
  if (snow) return { name: `${W(flip > 0 ? 'Rodeo' : 'Misty')} ${deg + 180 * 0}`, pts }; if (sport === 'bmx' && h === 1) return { name: W(flip > 0 ? 'Flair' : 'Front flair'), pts }; return { name: `${W(flip > 0 ? 'Backflip' : 'Frontflip')} ${deg}`, pts };
}
/** a few famous pairs with names of their own */
export const PAIRS: Partial<Record<Sport, [string[], string, number][]>> = {
  bmx: [[['360', 'Barspin'], 'Truck driver', 250], [['Backflip', 'Tailwhip'], 'Flipwhip', 400], [['Backflip', 'Barspin'], 'Backflip barspin', 250], [['Frontflip', 'Tailwhip'], 'Front flipwhip', 600], [['Flair', 'Tailwhip'], 'Flairwhip', 700], [['Backflip', 'Superman'], 'Flip superman', 350], [['Barspin', 'Tailwhip'], 'Whip to bar', 250]],
  skate: [[['180', 'Kickflip'], 'Backside flip', 150], [['360', 'Kickflip'], 'Gazelle flip', 500], [['360', 'Shuvit'], 'Bigspin', 200], [['180', '360 shuvit'], 'Bigspin', 200], [['180', '360 flip'], 'Bigspin flip', 300]],
  snow: [[['Backflip', 'Method'], 'Suitcase', 300], [['Backflip', 'Mute'], 'Crail flip', 200]], ski: [[['Backflip', 'Iron cross'], 'Lincoln cross', 300], [['Backflip', 'Spread eagle'], 'Zudnik', 250]],
};
/** what a grind is called, from how the board sits and which fingers are on */
export function grindName(sport: Sport, across: boolean, f: boolean, b: boolean) {
  if (sport === 'bmx') return f && !b ? 'Toothpick' : b && !f ? 'Icepick' : 'Double peg'; if (across) return f && !b ? 'Noseslide' : b && !f ? 'Tailslide' : 'Boardslide';
  if (sport === 'skate') return f && !b ? 'Nosegrind' : b && !f ? '5-0' : '50-50'; return f && !b ? 'Nose press' : b && !f ? 'Tail press' : '50-50';
}
