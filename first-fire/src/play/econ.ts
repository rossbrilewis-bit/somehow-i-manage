// The whole economy: what things cost, what they earn, and what it takes to reach the next age. No graphics, no clock of its own.
import { AGES, LINES, NAGE, NLINE, lineName, worldOf } from './ages';
import { RELICS, copies, relic, relicMax, type Stat } from './relics';
import type { State } from './state';

/** first cost and first income of each building */
export const BASE = [ // found by test/tune.ts, so that every building goes on earning a fair share
  { cost: 12, earn: 1 }, { cost: 180, earn: 3 }, { cost: 2400, earn: 14 },
  { cost: 1.2e5, earn: 55 }, { cost: 6e5, earn: 86 },
  { cost: 2.4e7, earn: 700 },
  { cost: 3e9, earn: 3900 },
  { cost: 3.6e11, earn: 2.3e4 },
  { cost: 4.3e13, earn: 1.5e5 },
  { cost: 5.3e15, earn: 1.1e6 },
  { cost: 6.2e17, earn: 9.2e6 },
];
export const GROW = 1.15;
export const MARKS = [10, ...Array.from({ length: 24 }, (_, i) => 25 * (i + 1))];
export const markOf = (lv: number) => MARKS.filter(m => lv >= m).length;
export const nextMark = (lv: number) => MARKS.find(m => m > lv) ?? null;
/** how grand a building looks */
export const tierOf = (lv: number) => (lv >= 100 ? 4 : lv >= 50 ? 3 : lv >= 25 ? 2 : lv >= 10 ? 1 : 0);
export const open = (s: State, i: number) => LINES[i].from <= s.age;

// ------------------------------------------------------------------ bonuses
export const LEGACY = [
  { id: 'wisdom', name: 'Old Wisdom', say: 'All income', per: 0.6, max: 50, icon: 'coin' },
  { id: 'might', name: 'War Stories', say: 'Hero, troop and tower damage', per: 0.25, max: 50, icon: 'sword' },
  { id: 'touch', name: 'Midas Touch', say: 'Tap value', per: 0.6, max: 50, icon: 'hand' },
  { id: 'patience', name: 'Patience', say: 'Store hours, and income while away', per: 0.1, max: 20, icon: 'moon' },
  { id: 'fortune', name: 'Spoils of War', say: 'Battle coins', per: 0.25, max: 50, icon: 'chest' },
  { id: 'plans', name: 'Blueprints', say: 'Building costs', per: -0.03, max: 15, icon: 'hammer' },
  { id: 'settle', name: 'Settlers', say: 'Buildings start at level', per: 5, max: 10, icon: 'house' },
] as const;
export type LegacyId = (typeof LEGACY)[number]['id'];
export const legacyCost = (lv: number) => 1 + Math.floor(lv * 0.8);
const leg = (s: State, id: LegacyId) => (s.spent[id] ?? 0) * LEGACY.find(l => l.id === id)!.per;
export function stat(s: State, k: Stat) { let v = 0; for (const r of RELICS) if (r.stat === k) v += (s.relics[r.id]?.lv ?? 0) * r.per; return v; }

/** a new age lifts everything that came before it */
export const BOOST = [1, 2, 5, 32, 360, 7000, 1.6e5, 4.5e6, 1.5e7]; // found by test/tune.ts
export const ageBoost = (age: number) => BOOST[age];
export const WONDER = 1.5;
export const boosted = (s: State, now = Date.now()) => (now < s.boost.until ? s.boost.by : 1);
/** applies to every coin a building makes */
export const global = (s: State) => ageBoost(s.age) * Math.pow(WONDER, s.wonders) * (1 + stat(s, 'income')) * (1 + leg(s, 'wisdom')) * worldOf(s.world).income;
export const lineEarn = (s: State, i: number, lv = s.lv[i]) => (lv < 1 ? 0 : BASE[i].earn * lv * Math.pow(2, markOf(lv)) * (1 + stat(s, `line${i}` as Stat)) * global(s));
export const perSec = (s: State) => { let t = 0; for (let i = 0; i < NLINE; i++) t += lineEarn(s, i); return t; };

// ------------------------------------------------------------------ buildings
export const discount = (s: State) => Math.max(0.25, (1 - stat(s, 'cost')) * (1 + leg(s, 'plans')));
export const cost = (s: State, i: number, n = 1, lv = s.lv[i]) => BASE[i].cost * Math.pow(GROW, lv) * ((Math.pow(GROW, n) - 1) / (GROW - 1)) * discount(s);
/** how many levels the coins in hand will buy */
export const canBuy = (s: State, i: number) => Math.max(0, Math.floor(Math.log1p((s.coins * (GROW - 1)) / (BASE[i].cost * Math.pow(GROW, s.lv[i]) * discount(s))) / Math.log(GROW) + 1e-9));
export type Bulk = 1 | 10 | 'next' | 'max';
export const bulkOf = (s: State, i: number, b: Bulk) => (b === 'max' ? Math.max(1, canBuy(s, i)) : b === 'next' ? (nextMark(s.lv[i]) ?? s.lv[i] + 1) - s.lv[i] : b);
export function pay(s: State, c: number) { if (!(s.coins >= c * (1 - 1e-12))) return false; s.coins = Math.max(0, s.coins - c); return true; }
export function build(s: State, i: number, n: number) { if (!open(s, i) || n < 1 || !pay(s, cost(s, i, n))) return false; s.lv[i] += n; s.stats.built += n; return true; }
export function gain(s: State, c: number) { if (!(c > 0) || !isFinite(c)) return 0; s.coins += c; s.run += c; s.stats.earned += c; return c; }

// ------------------------------------------------------------------ tapping
export const TAPS = [
  { id: 'hand', name: 'Strong Hands', say: 'Coins per tap', max: 999, base: 20, grow: 1.18 },
  { id: 'share', name: 'Foreman', say: 'Each tap adds a slice of your income', max: 25, base: 400, grow: 2.35 },
  { id: 'luck', name: 'Lucky Strike', say: 'Chance of a lucky tap, worth x8', max: 25, base: 250, grow: 2.2 },
  { id: 'fever', name: 'Fever', say: 'Longer, hotter tap fever', max: 20, base: 900, grow: 2.8 },
  { id: 'help', name: 'Helpers', say: 'Townsfolk who tap for you', max: 20, base: 2500, grow: 3.1 },
] as const;
export type TapId = (typeof TAPS)[number]['id'];
const T = (id: TapId) => TAPS.find(t => t.id === id)!;
export const tapCost = (s: State, id: TapId) => T(id).base * Math.pow(T(id).grow, s.tap[id] - (id === 'hand' ? 1 : 0));
export const tapUp = (s: State, id: TapId) => s.tap[id] < T(id).max && pay(s, tapCost(s, id)) && !!++s.tap[id];
export const shareOf = (lv: number) => 0.01 + lv * 0.004;
export const luckOf = (s: State) => 0.03 + s.tap.luck * 0.012 + stat(s, 'crit');
export const feverTime = (s: State) => (8 + s.tap.fever * 0.4) * (1 + stat(s, 'fever'));
export const feverBy = (s: State) => 3 + s.tap.fever * 0.15;
export const tapValue = (s: State) => (s.tap.hand * Math.pow(2, Math.floor(s.tap.hand / 25)) * ageBoost(s.age) + perSec(s) * shareOf(s.tap.share)) * (1 + stat(s, 'tap')) * (1 + leg(s, 'touch')) * worldOf(s.world).tap;

// ------------------------------------------------------------------ away from the game
export const STORE_MAX = 10;
export const storeCost = (s: State) => 600 * Math.pow(9, s.store);
export const storeHours = (s: State) => (2 + s.store * 0.8) * (1 + stat(s, 'cap') + leg(s, 'patience')) * worldOf(s.world).store;
export const awayRate = (s: State) => Math.min(1.5, (0.4 + s.store * 0.04) * (1 + stat(s, 'offline') + leg(s, 'patience')));
/** Fill each building's store for the time spent away. A clock set backwards earns nothing and costs nothing. */
export function away(s: State, now: number) {
  const gone = Math.max(0, (now - s.last) / 1000), cap = storeHours(s) * 3600, counted = Math.min(gone, cap); s.last = now; let made = 0;
  if (gone >= 20) for (let i = 0; i < NLINE; i++) { const full = lineEarn(s, i) * awayRate(s), room = Math.max(0, full * cap - s.due[i]), got = Math.min(room, full * counted); s.due[i] += got; made += got; }
  return { gone, counted, made, full: gone >= cap };
}
export function collect(s: State, i: number) { const d = s.due[i]; s.due[i] = 0; return gain(s, d); }

// ------------------------------------------------------------------ the army
export const ARMY = [
  { id: 'weapon', say: 'Hero damage', base: 90, grow: 1.3 },
  { id: 'suit', say: 'Hero health', base: 90, grow: 1.3 },
  { id: 'wall', say: 'Wall strength', base: 120, grow: 1.3 },
  { id: 'troop', say: 'Troops who fight beside you', base: 2500, grow: 1.31 },
  { id: 'tower', say: 'Towers on the wall', base: 12000, grow: 1.31 },
] as const;
export type ArmyId = (typeof ARMY)[number]['id'];
export const armyCost = (s: State, id: ArmyId, lv = s.army[id]) => { const a = ARMY.find(x => x.id === id)!; return a.base * Math.pow(a.grow, lv - (id === 'troop' || id === 'tower' ? 0 : 1)); };
export const armyUp = (s: State, id: ArmyId) => pay(s, armyCost(s, id)) && !!++s.army[id];
const UP = 1.12;
export interface Force { atk: number; hp: number; wall: number; troops: number; troopAtk: number; troopHp: number; towers: number; towerAtk: number; speed: number; crit: number; boss: number; ult: number; loot: number; xp: number }
export function force(s: State): Force {
  const m = 1 + leg(s, 'might'), g = (b: number, lv: number) => b * Math.pow(UP, lv), t = m * (1 + stat(s, 'troop')), n = s.army.troop, w = s.army.tower;
  return { atk: g(10, s.army.weapon - 1) * m * (1 + stat(s, 'atk')), hp: g(100, s.army.suit - 1) * (1 + stat(s, 'hp')), wall: g(300, s.army.wall - 1) * (1 + stat(s, 'wall')),
    troops: n < 1 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4, troopAtk: g(5, n - 1) * t, troopHp: g(60, n - 1) * t, towers: w < 1 ? 0 : w < 15 ? 1 : 2, towerAtk: g(6, w - 1) * t,
    speed: 1 + stat(s, 'speed'), crit: 0.05 + stat(s, 'crit'), boss: 1 + stat(s, 'boss'), ult: 1 + stat(s, 'ult'), loot: (1 + stat(s, 'loot')) * (1 + leg(s, 'fortune')) * worldOf(s.world).loot, xp: 1 + stat(s, 'xp') };
}
/** one number for how strong you are, and what a stage asks for */
export const power = (s: State) => { const f = force(s); return Math.round(10 * Math.pow(f.atk / 10, 0.6) * Math.pow(f.hp / 100, 0.2) * Math.pow(f.wall / 300, 0.2) * (1 + f.troops * 0.03 + f.towers * 0.04)); };
export const STAGE = 1.52;
/** how tough raiders are at a stage (0 is the first) */
export const foeScale = (stage: number, world: number) => Math.pow(STAGE, stage) * Math.pow(1.9, world) * worldOf(world).foe;
export const asks = (stage: number, world: number) => Math.round(10 * foeScale(stage, world) * (stage % 5 === 4 ? 1.12 : 1));
export const stageAge = (stage: number) => Math.min(NAGE - 1, Math.floor(stage / 5));
export const stageName = (stage: number) => `${stageAge(stage) + 1}-${(stage % 5) + 1}`;
/** coins for clearing a stage. A win is always worth several minutes of income, so fighting never stops paying. */
export const purse = (s: State, stage: number) => Math.max(70 * Math.pow(2.05, stage) * worldOf(s.world).income, perSec(s) * 400 * Math.pow(0.85, Math.max(0, s.stage - stage))) * force(s).loot;
export const firstGems = (stage: number) => (stage % 5 === 4 ? 60 : 15);

// ------------------------------------------------------------------ the next age
export const NEED = [10, 20, 25, 30, 40, 50, 60, 70, 80];
export const HALL = [1e6, 2e8, 2.5e10, 3e12, 3.6e14, 4.4e16, 5.2e18, 6.2e20, 2.4e23];
export const hallCost = (s: State) => HALL[s.age];
export const wonderCost = (s: State) => HALL[Math.min(NAGE - 1, s.wonders)] * 0.3;
export const canWonder = (s: State) => s.wonders <= s.age && s.wonders < NAGE;
export const wonderUp = (s: State) => canWonder(s) && pay(s, wonderCost(s)) && !!++s.wonders;
export interface Need { text: string; have: number; want: number; done: boolean; go: 'build' | 'fight' | 'coins' | 'wonder'; line?: number }
export function needs(s: State): Need[] {
  const out: Need[] = [], want = NEED[s.age]; let low = -1; const mine = LINES.map((_, i) => i).filter(i => open(s, i)), ok = mine.filter(i => s.lv[i] >= want).length; for (const i of mine) if (s.lv[i] < want && (low < 0 || s.lv[i] < s.lv[low])) low = i;
  out.push({ text: `Every building at level ${want}`, have: ok, want: mine.length, done: ok >= mine.length, go: 'build', line: low < 0 ? undefined : low });
  out.push({ text: `Build the ${AGES[s.age].wonder}`, have: Math.min(1, Math.max(0, s.wonders - s.age)), want: 1, done: s.wonders > s.age, go: 'wonder' });
  const st = (s.age + 1) * 5; out.push({ text: `Win battle ${stageName(st - 1)}`, have: Math.min(5, Math.max(0, s.stage - s.age * 5)), want: 5, done: s.stage >= st, go: 'fight' });
  out.push({ text: 'Save the coins', have: s.coins, want: hallCost(s), done: s.coins >= hallCost(s), go: 'coins' }); return out;
}
export const ready = (s: State) => needs(s).every(n => n.done);
export const last = (s: State) => s.age === NAGE - 1;
export function ageUp(s: State) { if (last(s) || !ready(s) || !pay(s, hallCost(s))) return false; s.age++; for (let i = 0; i < NLINE; i++) if (LINES[i].from === s.age && s.lv[i] < 1) s.lv[i] = 0; return true; }
/** stars waiting if the Ark leaves now */
export const arkStars = (s: State) => 12 + s.world * 4 + Math.max(0, Math.floor(Math.log10(Math.max(1, s.run / 1e18)) * 4));
export function launch(s: State) {
  if (!last(s) || !ready(s)) return 0; const n = arkStars(s); s.stars += n; s.stats.arks++; s.world++; const lv = Math.round(leg(s, 'settle'));
  s.coins = 0; s.run = 0; s.age = 0; s.wonders = 0; s.stage = 0; s.store = Math.min(s.store, 4); s.tap = { hand: 1, luck: 0, fever: 0, help: 0, share: 0 }; s.army = { weapon: 1, suit: 1, wall: 1, troop: 0, tower: 0 }; s.due = Array(NLINE).fill(0); s.lv = s.lv.map((_, i) => (LINES[i].from === 0 ? lv : 0)); s.boost = { until: 0, by: 1 }; return n;
}
export const learn = (s: State, id: LegacyId) => { const l = LEGACY.find(x => x.id === id)!, lv = s.spent[id] ?? 0, c = legacyCost(lv); if (lv >= l.max || s.stars < c) return false; s.stars -= c; s.spent[id] = lv + 1; return true; };

// ------------------------------------------------------------------ chests
export const CHEST = 60;
const ODDS = [0.62, 0.27, 0.09, 0.02];
export function openChest(s: State, rnd: () => number, floor = 0): { id: string; fresh: boolean; up: boolean } {
  let r = rnd(), k = 0; while (k < 3 && r >= ODDS[k]) r -= ODDS[k++]; k = Math.max(k, floor); s.stats.chests++;
  const any = RELICS.filter(x => x.rare === k && (s.relics[x.id]?.lv ?? 0) < relicMax(x)), from = any.length ? any : RELICS.filter(x => (s.relics[x.id]?.lv ?? 0) < relicMax(x)), x = (from.length ? from : RELICS)[Math.floor(rnd() * (from.length || RELICS.length))];
  const had = (s.relics[x.id] ??= { lv: 0, n: 0 }), isNew = had.lv === 0; had.n++; let up = false; while (had.lv < relicMax(relic(x.id)) && had.n >= copies(had.lv)) { had.n -= copies(had.lv); had.lv++; up = true; } return { id: x.id, fresh: isNew, up };
}
export const gems = (s: State, n: number) => { const g = Math.round(n * (1 + stat(s, 'gem'))); s.gems += g; return g; };
export const nameOf = (s: State, i: number) => lineName(i, s.age);

// ------------------------------------------------------------------ writing numbers
const SUF = ['', 'K', 'M', 'B', 'T']; const AA = 'abcdefghijklmnopqrstuvwxyz';
export function fmt(n: number): string {
  if (!isFinite(n)) return '0'; if (n < 0) return '-' + fmt(-n); if (n < 1000) return n < 10 && n % 1 > 0.05 ? n.toFixed(1) : String(Math.floor(n + 1e-9)); let k = Math.floor(Math.log10(n) / 3 + 1e-9), v = n / Math.pow(1000, k); if (v >= 999.5) { v /= 1000; k++; }
  const t = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2); return t + (SUF[k] ?? AA[Math.floor((k - 5) / 26)] + AA[(k - 5) % 26]);
}
export const span = (sec: number) => { sec = Math.max(0, Math.round(sec)); const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${sec % 60}s` : `${sec}s`; };
