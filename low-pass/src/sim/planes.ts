// The hangar: seven planes that never existed, what makes each one different, and the parts you can buy.
import { clamp } from './num';
export type Part = 'engine' | 'burner' | 'wings' | 'frame' | 'guns' | 'missiles';
export const PARTS: { id: Part; name: string; does: string }[] = [
  { id: 'engine', name: 'Engine', does: 'Higher top speed' }, { id: 'burner', name: 'Burner', does: 'Bigger tank, more push' }, { id: 'wings', name: 'Wings', does: 'Tighter turns' },
  { id: 'frame', name: 'Airframe', does: 'Takes more hits and scrapes' }, { id: 'guns', name: 'Guns', does: 'More damage, cooler barrels' }, { id: 'missiles', name: 'Missiles', does: 'Faster lock, carries more' }];
export const MAX = 5;
export type Fit = Record<Part, number>;
export const stock = (n = 0): Fit => ({ engine: n, burner: n, wings: n, frame: n, guns: n, missiles: n });
/** 0 to 10 for each: speed, burner, turning, toughness, firepower */
export interface Plane { id: string; name: string; maker: string; blurb: string; price: number; tier: number; spd: number; brn: number; trn: number; tuf: number; gun: number; prize?: boolean }
export const PLANES: Plane[] = [
  { id: 'finch', name: 'Finch', maker: 'Halloran', blurb: 'An old trainer with a new engine. Forgiving.', price: 0, tier: 0, spd: 3.4, brn: 3.5, trn: 5, tuf: 5, gun: 3.5 },
  { id: 'gannet', name: 'Gannet', maker: 'Ostrava Marine', blurb: 'Built for the deck of a ship. Tough, twin tails, big tank.', price: 9000, tier: 1, spd: 4.2, brn: 6, trn: 4, tuf: 7.5, gun: 5 },
  { id: 'swift', name: 'Swift', maker: 'Halloran', blurb: 'Small, tailless and light. Nothing turns tighter for the money.', price: 16000, tier: 1, spd: 5, brn: 4.4, trn: 7.4, tuf: 3.5, gun: 4.4 },
  { id: 'bullock', name: 'Bullock', maker: 'Teague Heavy', blurb: 'Two huge engines and a lot of gun. Corners like a bus.', price: 30000, tier: 2, spd: 6.6, brn: 6.4, trn: 3.6, tuf: 9, gun: 8.2 },
  { id: 'heron', name: 'Heron', maker: 'Lind & Sato', blurb: 'Wings swept the wrong way, on purpose.', price: 44000, tier: 3, spd: 6.8, brn: 6, trn: 8.6, tuf: 5.4, gun: 6.2 },
  { id: 'manta', name: 'Manta', maker: 'Ostrava Marine', blurb: 'One flat wing. Hard to see, harder to hold a lock on.', price: 64000, tier: 4, spd: 7.8, brn: 7.4, trn: 6.8, tuf: 6.6, gun: 8 },
  { id: 'needle', name: 'Needle', maker: 'Lind & Sato', blurb: 'A record breaker with a seat in it.', price: 90000, tier: 5, spd: 9.4, brn: 9, trn: 6, tuf: 4.4, gun: 6 },
];
export const plane = (id: string) => PLANES.find(p => p.id === id) ?? PLANES[0];
/** What the flight model uses. Metres, seconds, radians. */
export interface Kit { top: number; acc: number; push: number; tank: number; turn: number; hp: number; dmg: number; heat: number; lock: number; load: number; track: number }
export function kit(id: string, f: Fit): Kit {
  const p = plane(id), v = (b: number, part: Part) => clamp(b + f[part] * 0.62, 0, 13);
  const spd = v(p.spd, 'engine'), brn = v(p.brn, 'burner'), trn = v(p.trn, 'wings'), tuf = v(p.tuf, 'frame'), gun = v(p.gun, 'guns');
  return { top: 178 + spd * 5.6, acc: 26 + spd * 1.6, push: 1.3 + brn * 0.012, tank: 70 + brn * 7, turn: 0.78 + trn * 0.036, hp: 80 + tuf * 9, dmg: 2.3 + gun * 0.17, heat: 0.34 - gun * 0.012, lock: 1.5 - f.missiles * 0.14 - p.gun * 0.03, load: 2 + Math.floor((f.missiles + 1) / 2) + (p.gun > 7 ? 1 : 0), track: 1.25 + f.missiles * 0.06 };
}
/** bars for the hangar, 0 to 1 */
export const bars = (id: string, f: Fit) => { const p = plane(id), v = (b: number, part: Part) => clamp((b + f[part] * 0.62) / 12.5, 0, 1); return { Speed: v(p.spd, 'engine'), Burner: v(p.brn, 'burner'), Turning: v(p.trn, 'wings'), Toughness: v(p.tuf, 'frame'), Guns: v(p.gun, 'guns') }; };
/** how good a plane is overall, 0 to 100, for matching rivals to you */
export const worth = (id: string, f: Fit) => { const p = plane(id); return Math.round(((p.spd * 1.5 + p.brn + p.trn * 1.2 + p.tuf * 0.6 + p.gun * 0.7) / 5 + (f.engine * 1.5 + f.burner + f.wings * 1.2 + f.frame * 0.6 + f.guns * 0.7) * 0.124) * 8); };
/** the price of the next level of a part */
export const partPrice = (id: string, level: number) => Math.round((500 + plane(id).price * 0.05) * (1 + level * 0.9) / 50) * 50;
export const PAINTS: { id: string; name: string; a: string; b: string; c: string; style: number }[] = [
  { id: 'signal', name: 'Signal', a: '#eef0ea', b: '#ff5a1f', c: '#14202e', style: 0 }, { id: 'tern', name: 'Tern', a: '#dfe6ea', b: '#1d6fb8', c: '#f2c230', style: 1 }, { id: 'moss', name: 'Moss', a: '#55663f', b: '#2f3b2a', c: '#d9d2b0', style: 2 }, { id: 'ink', name: 'Ink', a: '#232a35', b: '#0e131b', c: '#36d1b7', style: 0 },
  { id: 'brick', name: 'Brick', a: '#a32c22', b: '#f3e9d6', c: '#1d1a1c', style: 1 }, { id: 'sand', name: 'Sand', a: '#c9ad7c', b: '#8d6a45', c: '#3a2c24', style: 2 }, { id: 'plum', name: 'Plum', a: '#4b2a63', b: '#f4a13b', c: '#f6efe4', style: 3 }, { id: 'glacier', name: 'Glacier', a: '#a9cfdc', b: '#f7fafb', c: '#20506b', style: 2 },
  { id: 'wasp', name: 'Wasp', a: '#f2b90f', b: '#17181a', c: '#f7f3e6', style: 3 }, { id: 'rose', name: 'Rose', a: '#f0c4c8', b: '#c02d58', c: '#2b1a27', style: 1 }];
export const paint = (id: string) => PAINTS.find(p => p.id === id) ?? PAINTS[0];
