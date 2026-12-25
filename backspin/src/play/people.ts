// Who plays: ten named players to pick from, the kits they wear, and the made-up field behind them.
import type { Kit } from '../gfx/athlete';
import type { Entry } from './match';
import { SKILLS, even, racket, type Racket, type Skill, type Skills } from './skills';
export interface Star { id: string; name: string; kind: string; line: string; skills: Skills; racket: string; style: Style; kit: Omit<Kit, 'name' | 'num'> }
/** how a computer player likes to win */
export type Style = 'allround' | 'attack' | 'loop' | 'defend' | 'touch';
export const STYLE_NAMES: Record<Style, string> = { allround: 'All-rounder', attack: 'Attacker', loop: 'Looper', defend: 'Defender', touch: 'Touch player' };
const sk = (fore: number, back: number, power: number, spin: number, control: number, serve: number, feet: number, reflex: number): Skills => ({ fore, back, power, spin, control, serve, feet, reflex });
const kit = (shirt: string, legs: string, trim: string, style: number, shoes = '#f2f2f2') => ({ shirt, legs, trim, style, shoes });
export const STARS: Star[] = [
  { id: 'leo', name: 'Leo Marsh', kind: 'All-rounder', line: 'Good at everything, bad at nothing.', skills: sk(7, 7, 7, 7, 7, 7, 7, 7), racket: 'round', style: 'allround', kit: kit('#d9481f', '#1b1d22', '#ffffff', 1) },
  { id: 'finn', name: 'Finn Doyle', kind: 'Forehand cannon', line: 'If it sits up, it is gone.', skills: sk(10, 5, 10, 6, 6, 6, 7, 7), racket: 'hit', style: 'attack', kit: kit('#1c3f94', '#141a2c', '#ffffff', 2) },
  { id: 'dre', name: 'Dre Okafor', kind: 'The wall', line: 'Hit it again. He will be there.', skills: sk(6, 8, 4, 6, 9, 5, 7, 10), racket: 'wall', style: 'defend', kit: kit('#1f8f4e', '#14281c', '#d7f25a', 5) },
  { id: 'mia', name: 'Mia Costa', kind: 'Touch', line: 'Drops it dead, then goes past you.', skills: sk(7, 7, 5, 7, 10, 8, 6, 7), racket: 'soft', style: 'touch', kit: kit('#f5c21b', '#1f5fd0', '#1f5fd0', 6) },
  { id: 'kai', name: 'Kai Tamati', kind: 'Runner', line: 'Nothing gets past those feet.', skills: sk(7, 6, 6, 6, 7, 5, 10, 9), racket: 'round', style: 'allround', kit: kit('#17a398', '#16181d', '#ffffff', 0) },
  { id: 'axel', name: 'Axel Brandt', kind: 'Looper', line: 'The ball dips like it fell off a shelf.', skills: sk(8, 7, 8, 10, 6, 6, 5, 6), racket: 'loop', style: 'loop', kit: kit('#1a1b20', '#1a1b20', '#f0b41c', 1) },
  { id: 'zane', name: 'Zane Whitlock', kind: 'Server', line: 'Good luck reading that toss.', skills: sk(7, 5, 7, 8, 6, 10, 6, 7), racket: 'loop', style: 'attack', kit: kit('#5b2fb3', '#201438', '#ff9d2e', 2) },
  { id: 'theo', name: 'Theo Lindgren', kind: 'Backhand', line: 'Flicks it past you from anywhere.', skills: sk(6, 10, 7, 8, 7, 6, 7, 8), racket: 'round', style: 'attack', kit: kit('#f2f2f2', '#16181d', '#16181d', 3) },
  { id: 'juno', name: 'Juno Park', kind: 'Counter-hitter', line: 'Takes it early, sends it back faster.', skills: sk(8, 8, 6, 5, 7, 6, 7, 9), racket: 'hit', style: 'attack', kit: kit('#ff5fa2', '#2a1b2c', '#ffffff', 6) },
  { id: 'isla', name: 'Isla Novak', kind: 'Chopper', line: 'Backspin from the back of the hall.', skills: sk(6, 8, 4, 9, 9, 6, 8, 6), racket: 'wall', style: 'defend', kit: kit('#c4202f', '#ffffff', '#ffffff', 0) },
];
export const star = (id: string) => STARS.find(s => s.id === id) ?? STARS[0];
export const LEVELS = [{ name: 'Club', n: 3, wits: 0 }, { name: 'County', n: 5, wits: 0.35 }, { name: 'Tour', n: 7, wits: 0.68 }, { name: 'World class', n: 9.2, wits: 1 }];
/** a named player at the strength of a level: still good at what they are good at */
export const scaled = (s: Skills, n: number): Skills => { const mean = SKILLS.reduce((a, k) => a + s[k], 0) / SKILLS.length; return Object.fromEntries(SKILLS.map(k => [k, Math.max(1, Math.min(10, Math.round(n + (s[k] - mean) * 0.8)))])) as Skills; };
export const TENS = even(8);

/** strips to choose from in the career */
export const KITS: { id: string; name: string; kit: Omit<Kit, 'name' | 'num'> }[] = [
  { id: 'ember', name: 'Ember', kit: kit('#d9481f', '#1b1d22', '#ffffff', 1) }, { id: 'navy', name: 'Navy', kit: kit('#1c3f94', '#1c2540', '#f4c430', 2) }, { id: 'moss', name: 'Moss', kit: kit('#1f8f4e', '#14281c', '#d7f25a', 5) }, { id: 'ink', name: 'Ink', kit: kit('#1a1b20', '#1a1b20', '#ff5fa2', 6) }, { id: 'sky', name: 'Sky', kit: kit('#3a9be0', '#0f2b46', '#ffffff', 4) }, { id: 'plum', name: 'Plum', kit: kit('#5b2fb3', '#201438', '#ff9d2e', 3) },
];
export const kitBy = (id: string) => (KITS.find(k => k.id === id) ?? KITS[0]).kit;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const apart = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot((x[0] - y[0]) * 0.6, (x[1] - y[1]) * 0.9, (x[2] - y[2]) * 0.5); };
/** the second player changes shirt if the two look alike */
export const clash = (a: Omit<Kit, 'name' | 'num'>, b: Omit<Kit, 'name' | 'num'>) => (apart(a.shirt, b.shirt) > 70 ? b : apart(a.shirt, b.trim) > 70 ? { ...b, shirt: b.trim, trim: b.shirt } : { ...b, shirt: '#f2f2f2', trim: '#16181d' });

export class Rnd {
  s: number; constructor(s: number) { this.s = Math.max(1, Math.floor(Math.abs(s)) % 2147483646); }
  next() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; } int(n: number) { return Math.floor(this.next() * n); } pick<T>(a: readonly T[]) { return a[this.int(a.length)]; }
  shuffle<T>(a: readonly T[]) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const k = this.int(i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; }
  /** a bell curve round 0 */ bell() { return Math.sqrt(-2 * Math.log(this.next() || 1e-9)) * Math.cos(Math.PI * 2 * this.next()); }
}
export const last = (n: string) => n.trim().split(' ').pop() || n;
export const hash = (t: string) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 2147480000) + 1; };
const LEAN: Record<Style, Partial<Skills>> = { allround: {}, attack: { fore: 1, power: 2, control: -1, back: -1 }, loop: { spin: 2, power: 1, feet: -1, reflex: -1 }, defend: { control: 1, reflex: 2, power: -2, back: 1 }, touch: { control: 2, serve: 1, power: -2 } };
export const shaped = (n: number, style: Style, r: Rnd): Skills => Object.fromEntries(SKILLS.map(k => [k, Math.max(1, Math.min(10, Math.round(n + (LEAN[style][k] ?? 0) + (r.next() - 0.5) * 1.4)))])) as Skills;
/** a sensible racket for somebody this good who plays this way */
export function racketFor(n: number, style: Style): Racket { const g = Math.max(0, Math.min(3, Math.floor((n - 2) / 2.2))), pick = <T,>(a: T[]) => a[g]; const B = { allround: ['hall', 'lime', 'arcb', 'mast'], attack: ['allw', 'lime', 'zeph', 'zeph'], loop: ['allw', 'lime', 'arcb', 'mast'], defend: ['allw', 'wall', 'wall', 'wall'], touch: ['allw', 'allw', 'hino', 'hino'] }, F = { allround: ['dead', 'spri', 'tens', 'rose'], attack: ['dead', 'spri', 'shor', 'rose'], loop: ['tack', 'hurr', 'hurr', 'viol'], defend: ['tack', 'tack', 'hurr', 'viol'], touch: ['tack', 'tack', 'tens', 'tens'] }, K = { allround: ['dead', 'spri', 'tens', 'rose'], attack: ['dead', 'spri', 'tens', 'rose'], loop: ['dead', 'spri', 'hurr', 'viol'], defend: ['dead', 'pips', 'pips', 'pips'], touch: ['tack', 'tack', 'tack', 'tens'] }; return { blade: pick(B[style]), fh: pick(F[style]), bh: pick(K[style]) }; }
/** an entry for a named star, for quick and WiFi matches */
export const entry = (id: string, o: Partial<Entry> = {}): Entry => { const s = star(id); return { name: s.name, look: s.id, skills: s.skills, racket: racket(s.racket), kit: s.kit, style: s.style, wits: 0.5, feet: 0, ...o }; };
/** computers make more of a mess of it the less they know */
export const mess = (wits: number) => 1.42 - 0.4 * wits;
/** What a player is best known for. */
export const known = (s: Skills): Skill => SKILLS.reduce((a, k) => (s[k] > s[a] ? k : a), 'fore' as Skill);
