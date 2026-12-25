// What a player is good at, what a racket is good at, and what the two mean at the table.
import { lerp, sat } from '../move/dmath';
export const SKILLS = ['fore', 'back', 'power', 'spin', 'control', 'serve', 'feet', 'reflex'] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Record<Skill, number>;
export const SKILL_NAMES: Record<Skill, [string, string]> = {
  fore: ['Forehand', 'How clean your forehand is'], back: ['Backhand', 'How clean your backhand is'], power: ['Power', 'How hard you can hit'], spin: ['Spin', 'How much spin you put on'],
  control: ['Control', 'How close it lands to where you aimed'], serve: ['Serve', 'Heavier, tidier serves'], feet: ['Footwork', 'How fast you move'], reflex: ['Reflexes', 'How early or late you can swing'],
};
export const even = (n: number): Skills => Object.fromEntries(SKILLS.map(s => [s, n])) as Skills;
export const rating = (s: Skills) => SKILLS.reduce((a, k) => a + s[k], 0) / SKILLS.length;

/** Everything about a racket runs from 1 to 10. */
export interface Feel { speed: number; spin: number; control: number }
export interface Blade { id: string; name: string; price: number; speed: number; control: number; /** how far off centre still feels good */ sweet: number; line: string; wood: string; grip: string }
export interface Rubber extends Feel { id: string; name: string; price: number; line: string; col: string; /** pimples out: takes the sting out of their spin */ pips?: boolean }
export interface Shoes { id: string; name: string; price: number; feet: number; line: string; col: string }
export const BLADES: Blade[] = [
  { id: 'hall', name: 'Hall Loaner', price: 0, speed: 3, control: 5, sweet: 4, line: 'From the box by the door.', wood: '#c9a36a', grip: '#7a4a2a' },
  { id: 'allw', name: 'Allwood 5', price: 90, speed: 4, control: 7, sweet: 6, line: 'Five plies, all wood, very forgiving.', wood: '#d8b67c', grip: '#2f6d57' },
  { id: 'lime', name: 'Limba Drive', price: 240, speed: 6, control: 6, sweet: 6, line: 'A quicker all-rounder.', wood: '#caa055', grip: '#1f4f9a' },
  { id: 'wall', name: 'Bulwark', price: 420, speed: 3, control: 9, sweet: 9, line: 'Big, slow and hard to miss with. For defenders.', wood: '#b98d5a', grip: '#222831' },
  { id: 'arcb', name: 'Arc Carbon', price: 950, speed: 8, control: 6, sweet: 7, line: 'Two sheets of woven carbon under the skin.', wood: '#c79552', grip: '#c0392b' },
  { id: 'hino', name: 'Hinoki One', price: 1700, speed: 8, control: 8, sweet: 5, line: 'A single slab of cypress. Soft hands required.', wood: '#e3bf87', grip: '#8a5a2b' },
  { id: 'zeph', name: 'Zephyr ZX', price: 3400, speed: 10, control: 6, sweet: 7, line: 'Silly fast.', wood: '#8f6f4a', grip: '#15171d' },
  { id: 'mast', name: "Maker's No. 7", price: 7500, speed: 9, control: 9, sweet: 9, line: 'Made for you, by hand, in six weeks.', wood: '#a9743c', grip: '#f0b41c' },
];
export const RUBBERS: Rubber[] = [
  { id: 'dead', name: 'Club Red', price: 0, speed: 3, spin: 2, control: 5, line: 'Shiny from years of thumbs.', col: '#b5302a' },
  { id: 'tack', name: 'Tack 40', price: 60, speed: 4, spin: 6, control: 6, line: 'Sticky and slow. Good for learning spin.', col: '#c8202c' },
  { id: 'spri', name: 'Springbok', price: 150, speed: 6, spin: 6, control: 6, line: 'Lively in every direction.', col: '#d3222a' },
  { id: 'pips', name: 'Hedgehog Long', price: 260, speed: 3, spin: 3, control: 8, pips: true, line: 'Long pimples. Their spin hardly bothers you.', col: '#27428f' },
  { id: 'hurr', name: 'Whirlwind 3', price: 480, speed: 6, spin: 9, control: 6, line: 'Grips the ball like tape.', col: '#d11f2f' },
  { id: 'shor', name: 'Flatline Short', price: 520, speed: 9, spin: 3, control: 7, pips: true, line: 'Short pimples. Hits straight through spin.', col: '#157a52' },
  { id: 'tens', name: 'Tensor 05', price: 1300, speed: 8, spin: 8, control: 7, line: 'What half the tour uses.', col: '#d8262c' },
  { id: 'viol', name: 'Violet Hour', price: 2600, speed: 8, spin: 10, control: 7, line: 'The spin is not reasonable.', col: '#6a35b8' },
  { id: 'rose', name: 'Rosewater H', price: 5200, speed: 10, spin: 9, control: 8, line: 'Fast, grippy and somehow calm.', col: '#e0508f' },
];
export const SHOES: Shoes[] = [
  { id: 'old', name: 'Old Trainers', price: 0, feet: 0, line: 'They squeak.', col: '#d9d9d9' }, { id: 'gum', name: 'Gumsole Court', price: 130, feet: 1, line: 'They grip.', col: '#f2f2f2' },
  { id: 'side', name: 'Sidestep Pro', price: 780, feet: 2, line: 'Made for going sideways.', col: '#2f7bff' }, { id: 'fly', name: 'Hover Elite', price: 2900, feet: 3, line: 'You hardly touch the floor.', col: '#ff5a2a' },
];
export const blade = (id: string) => BLADES.find(b => b.id === id) ?? BLADES[0], rubber = (id: string) => RUBBERS.find(b => b.id === id) ?? RUBBERS[0], shoes = (id: string) => SHOES.find(b => b.id === id) ?? SHOES[0];
/** A racket: a blade, a rubber for each side, and how far each has been tuned (0 to 3). */
export interface Racket { blade: string; fh: string; bh: string; tune?: [number, number, number]; name?: string }
export const side = (r: Racket, back: boolean): Feel & { sweet: number; pips: boolean } => { const b = blade(r.blade), q = rubber(back ? r.bh : r.fh), t = r.tune ?? [0, 0, 0], u = t[0] * 0.5, w = t[back ? 2 : 1] * 0.5, c = (v: number) => Math.min(11, v); return { speed: c(b.speed * 0.5 + q.speed * 0.5 + (u + w) * 0.5), spin: c(q.spin + w), control: c(b.control * 0.55 + q.control * 0.45 + (u + w) * 0.5), sweet: c(b.sweet + u), pips: !!q.pips }; };
/** the four bars shown for a racket */
export const bars = (r: Racket): [string, number][] => { const f = side(r, false), b = side(r, true); return [['Speed', (f.speed + b.speed) / 2], ['Spin', (f.spin + b.spin) / 2], ['Control', (f.control + b.control) / 2], ['Sweet spot', f.sweet]]; };
/** ready-made rackets for quick and WiFi matches */
export const RACKETS: (Racket & { id: string; name: string; line: string })[] = [
  { id: 'round', name: 'All-rounder', line: 'Does everything. Start here.', blade: 'lime', fh: 'tens', bh: 'spri' }, { id: 'loop', name: 'Looper', line: 'Heavy topspin from both sides.', blade: 'arcb', fh: 'viol', bh: 'hurr' },
  { id: 'hit', name: 'Hitter', line: 'Flat, fast and early. Short pimples.', blade: 'zeph', fh: 'shor', bh: 'shor' }, { id: 'wall', name: 'The Wall', line: 'Everything comes back. Long pimples on the backhand.', blade: 'wall', fh: 'hurr', bh: 'pips' },
  { id: 'soft', name: 'Soft Hands', line: 'Lands exactly where you put it.', blade: 'hino', fh: 'tack', bh: 'tack' }, { id: 'pro', name: 'Tour Issue', line: 'The best of everything.', blade: 'mast', fh: 'rose', bh: 'rose' },
];
export const racket = (id: string) => RACKETS.find(r => r.id === id) ?? RACKETS[0];

/** One side of the racket in one player's hand. */
export interface Wing { drive: number; smash: number; spin: number; /** spread of the shot, in radians */ err: number; /** share of the incoming spin that gets through */ bite: number; sweet: number }
export interface Tune { wing: [Wing, Wing]; run: number; push: number; /** how long a swing waits for the ball */ early: number; reach: number; hand: number; /** how much a fast ball rushes them */ jam: number; serveErr: number; serveSpin: number }
export function tune(s: Skills, r: Racket, feet = 0): Tune {
  const u = (n: number) => sat((n - 1) / 9), wing = (back: boolean): Wing => { const f = side(r, back), stroke = back ? s.back : s.fore, P = u(s.power) * 0.6 + u(f.speed) * 0.4, W = u(s.spin) * 0.55 + u(f.spin) * 0.45, C = u(s.control) * 0.42 + u(stroke) * 0.33 + u(f.control) * 0.25; return { drive: lerp(7.6, 17, P), smash: lerp(10.5, 21, P), spin: lerp(110, 430, W), err: lerp(0.043, 0.0215, C), bite: (f.pips ? 0.35 : 1) * lerp(1.1, 0.7, C), sweet: lerp(0.085, 0.13, u(f.sweet)) }; };
  const k = (n: Skill, a: number, b: number) => lerp(a, b, u(s[n])); return { wing: [wing(false), wing(true)], run: k('feet', 1.75, 2.9) + feet * 0.12, push: k('feet', 11, 21) + feet * 0.8, early: k('reflex', 0.12, 0.2), reach: k('reflex', 0.17, 0.23), hand: k('reflex', 13, 24), jam: k('reflex', 1.25, 0.6), serveErr: k('serve', 0.022, 0.007), serveSpin: k('serve', 0.65, 1.15) };
}
