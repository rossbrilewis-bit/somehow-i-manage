// The cast, the teams and how strong each league is.
import { bat, flat, type Skills } from '../sim/gear';
import { Rnd } from '../sim/num';
import type { Man, Team } from '../sim/match';
import type { PitchId } from '../sim/pitch';
export interface Kit { id: string; name: string; shirt: string; legs: string; trim: string; cap: string; style: number }
export const KITS: Kit[] = [
  { id: 'tar', name: 'Quarry Lane', shirt: '#d8d2c4', legs: '#5a6472', trim: '#c4482c', cap: '#c4482c', style: 0 },
  { id: 'moss', name: 'Moss', shirt: '#1f6b45', legs: '#e9e4d6', trim: '#f0c23c', cap: '#14452e', style: 7 },
  { id: 'ink', name: 'Ink', shirt: '#1b2a4a', legs: '#dfe2e6', trim: '#f4f1e8', cap: '#1b2a4a', style: 8 },
  { id: 'rust', name: 'Rust', shirt: '#b34a22', legs: '#efe8da', trim: '#2a1a14', cap: '#2a1a14', style: 7 },
  { id: 'plum', name: 'Plum', shirt: '#5a2b63', legs: '#e6e0ea', trim: '#ffc96b', cap: '#3c1c43', style: 8 },
  { id: 'teal', name: 'Teal', shirt: '#0f7a7d', legs: '#f0eee6', trim: '#ffffff', cap: '#0a5254', style: 7 },
  { id: 'coal', name: 'Coal', shirt: '#24262b', legs: '#c9ccd1', trim: '#e2502e', cap: '#24262b', style: 8 },
  { id: 'gold', name: 'Old Gold', shirt: '#d9a22b', legs: '#f3efe4', trim: '#1d2430', cap: '#1d2430', style: 7 },
  { id: 'chalk', name: 'Chalk stripe', shirt: '#f1ede2', legs: '#f1ede2', trim: '#24508f', cap: '#24508f', style: 9 },
  { id: 'ember', name: 'Lantern red', shirt: '#a61e2b', legs: '#f4efe6', trim: '#f6d27a', cap: '#6d111b', style: 8 },
];
export const kitBy = (id: string) => KITS.find(k => k.id === id) ?? KITS[0];
/** the bodies to choose from */
export const LOOKS = ['axel', 'finn', 'dre', 'isla', 'kai', 'leo', 'juno', 'theo', 'mia', 'zane'] as const;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** two shirts that could be mistaken for each other */
export const alike = (a: string, b: string) => { const x = rgb(kitBy(a).shirt), y = rgb(kitBy(b).shirt); return Math.hypot((x[0] - y[0]) * 0.6, (x[1] - y[1]) * 0.9, (x[2] - y[2]) * 0.5) < 60; };
export interface Club { name: string; short: string; kit: string }
/** clubs to meet in each league, in order of strength */
export const CLUBS: Club[][] = [
  [{ name: 'Number 12', short: 'NO12', kit: 'teal' }, { name: 'The Paper Round', short: 'PAPR', kit: 'coal' }, { name: 'Canal Street', short: 'CANL', kit: 'gold' }],
  [{ name: 'Eastgate High', short: 'EAST', kit: 'plum' }, { name: 'St Brannock', short: 'BRAN', kit: 'ink' }, { name: 'Marlow Tech', short: 'MARL', kit: 'rust' }],
  [{ name: 'Dunmore Millers', short: 'DUNM', kit: 'gold' }, { name: 'Pike River', short: 'PIKE', kit: 'teal' }, { name: 'Ashby Foundry', short: 'ASHB', kit: 'coal' }],
  [{ name: 'Port Ellison Gulls', short: 'GULL', kit: 'chalk' }, { name: 'Northern Rail', short: 'RAIL', kit: 'rust' }, { name: 'Cobalt Bay', short: 'COBL', kit: 'ink' }],
  [{ name: 'Capital Clocks', short: 'CLKS', kit: 'plum' }, { name: 'Westfall Kestrels', short: 'KEST', kit: 'gold' }, { name: 'Meridian Athletic', short: 'MERI', kit: 'ink' }],
  [{ name: 'Santa Brisa', short: 'BRIS', kit: 'teal' }, { name: 'Hokuto Northern', short: 'HOKU', kit: 'chalk' }, { name: 'The Lanterns', short: 'LANT', kit: 'ember' }],
];
/** how good people are in each league, 0 to 10, and how clever, 0 to 1 */
export const LEVELS = [{ n: 0.6, wits: 0.12 }, { n: 2.2, wits: 0.3 }, { n: 4, wits: 0.46 }, { n: 5.8, wits: 0.6 }, { n: 7.5, wits: 0.74 }, { n: 9, wits: 0.88 }];
const SUR = 'Abara Bright Calloway Dunne Echols Farrow Grant Hale Ito Jessop Kerrigan Lund Mercer Nakata Osei Pell Quist Reyes Sato Tully Umar Vance Whitlow Yates Zeller Marsh Novak Okafor Lindgren Tamati'.split(' ');
export const REPERTOIRE: PitchId[][] = [['fast', 'change'], ['fast', 'change', 'curve'], ['fast', 'slide', 'change'], ['fast', 'sink', 'slide', 'change'], ['fast', 'cut', 'curve', 'split'], ['fast', 'slide', 'split', 'knuckle', 'sink']];
/** somebody made up on the spot, about as good as n */
export function somebody(r: Rnd, n: number, lv: number, i: number): Man { const v = (k: number) => Math.max(0, Math.min(10, n + (r.next() - 0.5) * 2 + k)), lean = r.next(); return { name: SUR[r.int(SUR.length)], look: LOOKS[(i * 3 + r.int(3)) % LOOKS.length], num: 1 + r.int(60), hit: { power: v(lean > 0.6 ? 1.2 : -0.5), contact: v(lean < 0.4 ? 1.2 : -0.3), eye: v(0), speed: v(lean < 0.3 ? 1.5 : 0), bat: bat(['ash', 'tin', 'maple', 'maple', 'birch', 'birch'][lv] ?? 'ash'), left: r.next() < 0.3 }, arm: { arm: v(0.3), control: v(0), movement: v(0), stamina: v(1), kinds: REPERTOIRE[lv] } }; }
export function squad(club: Club, lv: number, seed: number, more = 0): Team { const r = new Rnd(seed), L = LEVELS[lv], men = Array.from({ length: 9 }, (_, i) => somebody(r, L.n + more, lv, i)); return { name: club.name, short: club.short, kit: club.kit, men, ace: 8, glove: Math.min(1, 0.12 + L.n * 0.085) }; }
export const manOf = (name: string, look: string, num: number, s: Skills, batId: string, kinds: PitchId[], left = false): Man => ({ name, look, num, hit: { power: s.power, contact: s.contact, eye: s.eye, speed: s.speed, bat: bat(batId), left }, arm: { arm: s.arm, control: s.control, movement: s.movement, stamina: s.stamina, kinds, left } });
export const fair = (n = 6) => flat(n);
