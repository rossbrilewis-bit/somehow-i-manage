// Who plays: ten named players to pick from, and the clubs they line up for.
import type { Kit } from '../gfx/athlete';
import type { Entry } from './bout';
import { SKILLS, even, type Skill, type Skills } from './skills';
export interface Star { id: string; name: string; kind: string; line: string; skills: Skills }
const sk = (arm: number, aim: number, release: number, hands: number, reach: number, dodge: number, speed: number, agility: number): Skills => ({ arm, aim, release, hands, reach, dodge, speed, agility });
export const STARS: Star[] = [
  { id: 'leo', name: 'Leo Marsh', kind: 'All-rounder', line: 'Good at everything, bad at nothing.', skills: sk(7, 7, 7, 7, 7, 7, 7, 7) },
  { id: 'finn', name: 'Finn Doyle', kind: 'Cannon', line: 'You hear it before you see it.', skills: sk(10, 6, 5, 6, 8, 5, 6, 6) },
  { id: 'dre', name: 'Dre Okafor', kind: 'Catcher', line: 'Throw it there and you are the one out.', skills: sk(6, 6, 6, 10, 9, 6, 5, 7) },
  { id: 'mia', name: 'Mia Costa', kind: 'Sniper', line: 'Picks a shoelace and hits it.', skills: sk(6, 10, 7, 7, 6, 7, 6, 7) },
  { id: 'kai', name: 'Kai Tamati', kind: 'Dodger', line: 'Last one standing, most nights.', skills: sk(5, 6, 7, 6, 6, 10, 8, 9) },
  { id: 'axel', name: 'Axel Brandt', kind: 'Power', line: 'Big arm, big reach, slow feet.', skills: sk(9, 7, 6, 7, 10, 4, 5, 5) },
  { id: 'zane', name: 'Zane Whitlock', kind: 'Quick arm', line: 'Gone before your hands are up.', skills: sk(7, 7, 10, 6, 6, 7, 7, 6) },
  { id: 'theo', name: 'Theo Lindgren', kind: 'Runner', line: 'First to every loose ball.', skills: sk(6, 6, 7, 6, 7, 7, 10, 8) },
  { id: 'juno', name: 'Juno Park', kind: 'Dodger', line: 'Moves like the floor is hot.', skills: sk(6, 7, 7, 6, 5, 9, 8, 10) },
  { id: 'isla', name: 'Isla Novak', kind: 'Catcher', line: 'Reads the throw, takes the catch.', skills: sk(6, 7, 6, 9, 8, 7, 6, 7) },
];
export const star = (id: string) => STARS.find(s => s.id === id) ?? STARS[0];
export const LEVELS = [{ name: 'Club', n: 4, wits: 0.15 }, { name: 'Pro', n: 6, wits: 0.45 }, { name: 'Elite', n: 7.6, wits: 0.72 }, { name: 'World class', n: 9, wits: 1 }];

export interface Club { id: string; name: string; short: string; home: Omit<Kit, 'name' | 'num'>; away: Omit<Kit, 'name' | 'num'> }
const kit = (shirt: string, legs: string, trim: string, style: number, shoes = '#f2f2f2') => ({ shirt, legs, trim, style, shoes });
export const CLUBS: Club[] = [
  { id: 'iron', name: 'Ironworks', short: 'IRON', home: kit('#d9481f', '#1b1d22', '#ffffff', 1), away: kit('#f1ede4', '#d9481f', '#1b1d22', 1) },
  { id: 'north', name: 'Northside', short: 'NORTH', home: kit('#1c3f94', '#1c3f94', '#ffffff', 2), away: kit('#f4c430', '#1c2540', '#1c2540', 2) },
  { id: 'pies', name: 'Magpies', short: 'PIES', home: kit('#f2f2f2', '#16181d', '#16181d', 3), away: kit('#17a398', '#16181d', '#ffffff', 0) },
  { id: 'kites', name: 'Kites', short: 'KITES', home: kit('#f5c21b', '#1f5fd0', '#1f5fd0', 6), away: kit('#1f5fd0', '#1f5fd0', '#f5c21b', 6) },
  { id: 'viper', name: 'Vipers', short: 'VIPER', home: kit('#1f8f4e', '#14281c', '#d7f25a', 5), away: kit('#d7f25a', '#14281c', '#14281c', 5) },
  { id: 'comet', name: 'Comets', short: 'COMET', home: kit('#5b2fb3', '#201438', '#ff9d2e', 2), away: kit('#ff9d2e', '#201438', '#201438', 2) },
  { id: 'harb', name: 'Harbour', short: 'HARB', home: kit('#138f9e', '#0e2f3a', '#ffffff', 4), away: kit('#ffffff', '#138f9e', '#138f9e', 4) },
  { id: 'saint', name: 'Saints', short: 'SAINT', home: kit('#c4202f', '#ffffff', '#ffffff', 0), away: kit('#22252c', '#c4202f', '#ff5a68', 0) },
  { id: 'crown', name: 'Crown City', short: 'CROWN', home: kit('#1a1b20', '#1a1b20', '#f0b41c', 1), away: kit('#f0b41c', '#1a1b20', '#1a1b20', 1) },
  { id: 'pink', name: 'Flamingos', short: 'FLAM', home: kit('#ff5fa2', '#2a1b2c', '#ffffff', 6), away: kit('#3ad0c0', '#2a1b2c', '#2a1b2c', 6) },
];
export const club = (id: string) => CLUBS.find(c => c.id === id) ?? CLUBS[0];
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const apart = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot((x[0] - y[0]) * 0.6, (x[1] - y[1]) * 0.9, (x[2] - y[2]) * 0.5); };
/** The two kits, with the second side changing if they look alike. */
export const kits = (a: Club, b: Club) => { const A = a.home; return [A, apart(A.shirt, b.home.shirt) > 85 && a.id !== b.id ? b.home : b.away] as const; };

export class Rnd { constructor(public s: number) { this.s = Math.max(1, Math.floor(Math.abs(s)) % 2147483646); } next() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; } int(n: number) { return Math.floor(this.next() * n); } pick<T>(a: readonly T[]) { return a[this.int(a.length)]; } shuffle<T>(a: T[]) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const k = this.int(i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; } }
const FIRST = 'Sam Alex Remi Noor Tane Aroha Luca Ines Omar Yuki Priya Nico Eli Zoe Marek Ana Hemi Skye Ravi Lena Jonah Mele Otis Freya Tomas Wren Kofi Niko Dani Ari'.split(' '), LAST = 'Walker Reyes Novak Hughes Moreau Haddad Sato Patel Vega Kowalski Silva Rangi Nakoa Iyer Fischer Fonoti Barnes Holm Petrov Finch Mensah Ivers Quinn Sol Baker Cruz Duarte Ellis Ford Grant Hart Imai Jones Kerr Lowe Mori'.split(' ');
export const ROLES: [string, Partial<Skills>][] = [['Cannon', { arm: 2, reach: 1, dodge: -1, aim: -1 }], ['Sniper', { aim: 2, release: 1, arm: -1, speed: -1 }], ['Catcher', { hands: 2, reach: 1, speed: -1, arm: -1 }], ['Dodger', { dodge: 2, agility: 1, arm: -1, reach: -1 }], ['Runner', { speed: 2, agility: 1, aim: -1, hands: -1 }], ['All-rounder', {}], ['Quick arm', { release: 2, arm: 1, hands: -1, reach: -1 }]];
export interface Player { name: string; look: string; num: number; role: string; skills: Skills }
export const shaped = (n: number, role: string, r: Rnd): Skills => { const d = ROLES.find(x => x[0] === role)?.[1] ?? {}; return Object.fromEntries(SKILLS.map(k => [k, Math.max(1, Math.min(10, Math.round(n + (d[k] ?? 0) + (r.next() - 0.5) * 1.2)))])) as Skills; };
export function player(n: number, r: Rnd, used: Set<string>, look: string, role = r.pick(ROLES)[0]): Player { let name = '', last = ''; do { last = r.pick(LAST); name = `${r.pick(FIRST)} ${last}`; } while (used.has(last)); used.add(last); let num = 0; do num = 1 + r.int(98); while (used.has('#' + num)); used.add('#' + num); return { name, look, num, role, skills: shaped(n, role, r) }; }
/** A squad of `size` around this strength, always the same for the same club, level and seed. */
export function squad(n: number, seed: number, size: number, notLooks: string[] = [], used = new Set<string>()): Player[] { const r = new Rnd(seed), looks = [...r.shuffle(STARS.map(s => s.id).filter(i => !notLooks.includes(i))), ...r.shuffle(notLooks)], roles = r.shuffle(ROLES.map(x => x[0])); return Array.from({ length: size }, (_, i) => player(n, r, used, looks[i % looks.length], roles[i % roles.length])); }
export const entry = (p: Player, wits: number): Entry => ({ name: p.name, num: p.num, look: p.look, skills: p.skills, wits });
export const TENS = even(9);
export const last = (n: string) => n.trim().split(' ').pop() || n;
/** What a player is best known for. */
export const known = (s: Skills): string => { let best: Skill = 'arm'; for (const k of SKILLS) if (s[k] > s[best]) best = k; return best; };
export const hash = (t: string) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2147480000 + 1; };
