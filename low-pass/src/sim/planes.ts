// The hangar: ten planes that never existed, from a glider to a record breaker, what makes each one different, and the parts you can buy.
import { clamp } from './num';
export type Part = 'engine' | 'burner' | 'wings' | 'frame' | 'guns' | 'missiles';
export const PARTS: { id: Part; name: string; does: string }[] = [
  { id: 'engine', name: 'Engine', does: 'Higher top speed' }, { id: 'burner', name: 'Burner', does: 'Bigger tank, more push' }, { id: 'wings', name: 'Wings', does: 'Tighter turns' },
  { id: 'frame', name: 'Airframe', does: 'Takes more hits and scrapes' }, { id: 'guns', name: 'Guns', does: 'More damage, cooler barrels' }, { id: 'missiles', name: 'Rockets', does: 'Faster lock, carries more' }];
export const MAX = 5;
export type Fit = Record<Part, number>;
export const stock = (n = 0): Fit => ({ engine: n, burner: n, wings: n, frame: n, guns: n, missiles: n });
/** What sort of plane it is. You work your way up, a chapter of the story for each. `k` is how fast that sort is next to a fighter, `show` turns metres a second into the number on the dial. */
export const CLASSES: { name: string; short: string; k: number; show: number }[] = [
  { name: 'Glider', short: 'Glider', k: 0.62, show: 2 }, { name: 'Propeller racer', short: 'Racer', k: 0.74, show: 3.4 }, { name: 'Warbird', short: 'Warbird', k: 0.85, show: 3.8 },
  { name: 'Trainer jet', short: 'Trainer', k: 0.94, show: 6.4 }, { name: 'Fighter', short: 'Fighter', k: 1, show: 7.2 }, { name: 'Prototype', short: 'Prototype', k: 1.03, show: 7.6 }];
/** 0 to 10 for each: speed, burner, turning, toughness, firepower. `price` 0 is handed to you by the story. */
export interface Plane { id: string; name: string; maker: string; blurb: string; price: number; cls: number; spd: number; brn: number; trn: number; tuf: number; gun: number }
export const PLANES: Plane[] = [
  { id: 'thistle', name: 'Thistle', maker: 'Skarn Gliding Club', blurb: 'No engine. Dive for speed, spend it on the climb, and save the little booster for when it counts.', price: 0, cls: 0, spd: 3, brn: 3, trn: 6, tuf: 4, gun: 3 },
  { id: 'magpie', name: 'Magpie', maker: 'Pellerin', blurb: 'A stubby stunt racer, all propeller. Turns on a coin and shakes your teeth.', price: 0, cls: 1, spd: 4, brn: 4, trn: 7, tuf: 3.6, gun: 3.4 },
  { id: 'badger', name: 'Badger', maker: 'Teague Heavy', blurb: 'An old warbird with a huge engine. Takes a beating and gives one back.', price: 0, cls: 2, spd: 4.6, brn: 4.6, trn: 5, tuf: 7.4, gun: 6 },
  { id: 'finch', name: 'Finch', maker: 'Halloran', blurb: 'An old trainer with a new engine. Your first jet. Forgiving.', price: 0, cls: 3, spd: 3.6, brn: 3.8, trn: 5.6, tuf: 5, gun: 4 },
  { id: 'gannet', name: 'Gannet', maker: 'Ostrava Marine', blurb: 'Built for the deck of a ship. Tough, twin tails, big tank.', price: 9000, cls: 3, spd: 4.6, brn: 6, trn: 4.6, tuf: 7.5, gun: 5.4 },
  { id: 'swift', name: 'Swift', maker: 'Halloran', blurb: 'A proper fighter. Small, tailless, and nothing turns tighter for its size.', price: 0, cls: 4, spd: 5, brn: 4.6, trn: 7.2, tuf: 3.8, gun: 4.8 },
  { id: 'bullock', name: 'Bullock', maker: 'Teague Heavy', blurb: 'Two huge engines and a lot of gun. Corners like a bus.', price: 24000, cls: 4, spd: 6.6, brn: 6.4, trn: 3.6, tuf: 9, gun: 8.2 },
  { id: 'heron', name: 'Heron', maker: 'Lind & Sato', blurb: 'Wings swept the wrong way, on purpose.', price: 34000, cls: 4, spd: 6.4, brn: 5.8, trn: 8.6, tuf: 5.4, gun: 6.2 },
  { id: 'manta', name: 'Manta', maker: 'Ostrava Marine', blurb: 'One flat wing. Hard to see, harder to hold a lock on.', price: 0, cls: 5, spd: 7.4, brn: 7, trn: 6.8, tuf: 6.6, gun: 7.6 },
  { id: 'needle', name: 'Needle', maker: 'Quill Aerodynamics', blurb: 'A record breaker with a seat in it. There is only one.', price: 0, cls: 5, spd: 9.4, brn: 9, trn: 6.6, tuf: 4.8, gun: 7 },
];
export const plane = (id: string) => PLANES.find(p => p.id === id) ?? PLANES[0];
/** What the flight model uses. Metres, seconds, radians. */
export interface Kit { top: number; acc: number; push: number; tank: number; turn: number; hp: number; dmg: number; heat: number; lock: number; load: number; track: number; /** no engine: height is speed and speed is height */ glide: boolean; cls: number }
export function kit(id: string, f: Fit): Kit {
  const p = plane(id), v = (b: number, part: Part) => clamp(b + f[part] * 0.62, 0, 13);
  const spd = v(p.spd, 'engine'), brn = v(p.brn, 'burner'), trn = v(p.trn, 'wings'), tuf = v(p.tuf, 'frame'), gun = v(p.gun, 'guns');
  const k = CLASSES[p.cls].k; /* slower planes turn slower too, so a hard corner needs the brake in all of them */
  return { cls: p.cls, glide: p.cls === 0, top: k * (178 + spd * 5.6), acc: k * (26 + spd * 1.6), push: 1.3 + brn * 0.012, tank: 70 + brn * 7, turn: k ** 1.1 * (0.69 + trn * 0.036), hp: 44 + tuf * 5.6, dmg: 2.3 + gun * 0.17, heat: 0.34 - gun * 0.012, lock: 1.5 - f.missiles * 0.14 - p.gun * 0.03, load: 2 + Math.floor((f.missiles + 1) / 2) + (p.gun > 7 ? 1 : 0), track: 1.25 + f.missiles * 0.06 };
}
/** bars for the hangar, 0 to 1 */
export const bars = (id: string, f: Fit) => { const p = plane(id), v = (b: number, part: Part) => clamp((b + f[part] * 0.62) / 12.5, 0, 1); return { Speed: clamp((kit(id, f).top - 80) / 180, 0, 1), Burner: v(p.brn, 'burner'), Turning: v(p.trn, 'wings'), Toughness: v(p.tuf, 'frame'), Guns: v(p.gun, 'guns') }; };
/** how good a plane is next to others of its sort, 0 to 100, for matching rivals to you */
export const worth = (id: string, f: Fit) => { const p = plane(id); return Math.round(((p.spd * 1.5 + p.brn + p.trn * 1.2 + p.tuf * 0.6 + p.gun * 0.7) / 5 + (f.engine * 1.5 + f.burner + f.wings * 1.2 + f.frame * 0.6 + f.guns * 0.7) * 0.124) * 8); };
/** the price of the next level of a part: more for each better sort of plane */
export const partPrice = (id: string, level: number) => Math.round((([260, 420, 640, 950, 1400, 2100][plane(id).cls] + plane(id).price * 0.012) * (1 + level * 0.9)) / 20) * 20;
/** what a part is called: a glider has no engine to tune */
export const partName = (id: string, part: Part): { name: string; does: string } => { const c = plane(id).cls, q = PARTS.find(p => p.id === part)!; if (c === 0) { const g: Partial<Record<Part, [string, string]>> = { engine: ['Polish', 'Slips through the air, higher top speed'], burner: ['Booster', 'Bigger bottle, more push'], guns: ['Paint guns', 'More paint, cooler barrels'], missiles: ['Fireworks', 'Faster lock, carries more'] }, o = g[part]; if (o) return { name: o[0], does: o[1] }; } if (part === 'burner' && c < 3) return { name: 'Boost', does: q.does }; return q; };
export const PAINTS: { id: string; name: string; a: string; b: string; c: string; style: number }[] = [
  { id: 'signal', name: 'Signal', a: '#eef0ea', b: '#ff5a1f', c: '#14202e', style: 0 }, { id: 'tern', name: 'Tern', a: '#dfe6ea', b: '#1d6fb8', c: '#f2c230', style: 1 }, { id: 'moss', name: 'Moss', a: '#55663f', b: '#2f3b2a', c: '#d9d2b0', style: 2 }, { id: 'ink', name: 'Ink', a: '#232a35', b: '#0e131b', c: '#36d1b7', style: 0 },
  { id: 'brick', name: 'Brick', a: '#a32c22', b: '#f3e9d6', c: '#1d1a1c', style: 1 }, { id: 'sand', name: 'Sand', a: '#c9ad7c', b: '#8d6a45', c: '#3a2c24', style: 2 }, { id: 'plum', name: 'Plum', a: '#4b2a63', b: '#f4a13b', c: '#f6efe4', style: 3 }, { id: 'glacier', name: 'Glacier', a: '#a9cfdc', b: '#f7fafb', c: '#20506b', style: 2 },
  { id: 'wasp', name: 'Wasp', a: '#f2b90f', b: '#17181a', c: '#f7f3e6', style: 3 }, { id: 'rose', name: 'Rose', a: '#f0c4c8', b: '#c02d58', c: '#2b1a27', style: 1 }];
export const paint = (id: string) => PAINTS.find(p => p.id === id) ?? PAINTS[0];
