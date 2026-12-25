// Relics come from chests. They are kept for ever, and finding one again makes it stronger.
export type Stat = 'income' | 'tap' | 'crit' | 'fever' | 'offline' | 'cap' | 'atk' | 'hp' | 'speed' | 'wall' | 'troop' | 'loot' | 'boss' | 'ult' | 'cost' | 'gem' | 'xp' | `line${number}`;
export interface Relic { id: string; name: string; rare: 0 | 1 | 2 | 3; stat: Stat; per: number; icon: string; say: string }
const r = (id: string, name: string, rare: 0 | 1 | 2 | 3, stat: Stat, per: number, icon: string, say: string): Relic => ({ id, name, rare, stat, per, icon, say });
export const RARE = ['Common', 'Rare', 'Epic', 'Legendary'] as const;
export const RELICS: Relic[] = [
  r('ember', 'First Ember', 3, 'income', 0.5, 'flame', 'Still warm.'),
  r('seed', 'Golden Seed', 0, 'line0', 0.4, 'leaf', 'Farms love it.'),
  r('horn', 'Drinking Horn', 0, 'line1', 0.4, 'horn', 'Never quite empty.'),
  r('pick', 'Old Pick', 0, 'line2', 0.4, 'pick', 'It remembers where the gold was.'),
  r('anvil', 'Pocket Anvil', 1, 'line3', 0.5, 'anvil', 'Very deep pockets.'),
  r('scales', 'Honest Scales', 1, 'line4', 0.5, 'scales', 'Mostly honest.'),
  r('wheel', 'First Wheel', 1, 'line5', 0.5, 'wheel', 'Slightly oval.'),
  r('scroll', 'Lost Scroll', 1, 'line6', 0.5, 'scroll', 'Overdue by 2,000 years.'),
  r('coin', 'Lucky Coin', 0, 'loot', 0.12, 'coin', 'Heads you win.'),
  r('hand', 'Stone Hand', 0, 'tap', 0.2, 'hand', 'Tap, tap, tap.'),
  r('eye', 'Falcon Eye', 1, 'crit', 0.02, 'eye', 'Finds the soft spot.'),
  r('drum', 'War Drum', 1, 'fever', 0.12, 'drum', 'Fever lasts longer.'),
  r('moon', 'Moon Jar', 0, 'offline', 0.1, 'moon', 'Collects the night shift.'),
  r('jar', 'Bottomless Jar', 1, 'cap', 0.15, 'jar', 'Stores hold more hours.'),
  r('fang', 'Sabre Fang', 0, 'atk', 0.08, 'fang', 'The cat does not need it now.'),
  r('shield', 'Bronze Shield', 0, 'hp', 0.1, 'shield', 'Dented in all the right places.'),
  r('brick', 'Perfect Brick', 0, 'wall', 0.12, 'brick', 'Every wall wants one.'),
  r('banner', 'Battle Banner', 1, 'troop', 0.15, 'banner', 'Troops stand taller.'),
  r('feather', 'Phoenix Feather', 2, 'speed', 0.04, 'feather', 'Shoot faster.'),
  r('crown', 'Giant\'s Crown', 2, 'boss', 0.15, 'crown', 'Bosses feel it.'),
  r('bottle', 'Storm in a Bottle', 2, 'ult', 0.12, 'bottle', 'Handle with care.'),
  r('ruler', 'Builder\'s Rule', 2, 'cost', 0.03, 'ruler', 'Measure once. Pay less.'),
  r('mirror', 'Star Mirror', 2, 'xp', 0.08, 'mirror', 'Learn quicker in battle.'),
  r('heart', 'Titan Heart', 3, 'atk', 0.25, 'heart', 'It still beats.'),
  r('hour', 'Sand of Ages', 3, 'income', 0.6, 'hour', 'Time is money.'),
  r('gem', 'Dragon\'s Egg', 3, 'gem', 0.1, 'egg', 'Do not sit on it.'),
];
export const relic = (id: string) => RELICS.find(x => x.id === id)!;
export const relicMax = (x: Relic) => (x.stat === 'cost' || x.stat === 'crit' || x.stat === 'speed' ? 10 : 50);
/** copies needed to go from this level to the next */
export const copies = (level: number) => (level < 1 ? 1 : Math.min(20, 1 + Math.floor(level * 0.7)));
/** what a stat's number means, in words */
export const statWords = (s: Stat, v: number, line: (i: number) => string) => {
  const p = `+${Math.round(v * 100)}%`;
  if (s.startsWith('line')) return `${p} ${line(+s.slice(4))} income`;
  return ({ income: `${p} all income`, tap: `${p} tap value`, crit: `${p} lucky tap and hit chance`, fever: `${p} fever time`, offline: `${p} income while away`, cap: `${p} store hours`, atk: `${p} hero damage`, hp: `${p} hero health`, speed: `${p} attack speed`, wall: `${p} wall strength`, troop: `${p} troop and tower damage`, loot: `${p} battle coins`, boss: `${p} damage to bosses`, ult: `${p} big attack damage`, cost: `-${Math.round(v * 100)}% building costs`, gem: `${p} gems`, xp: `${p} battle experience` } as Record<string, string>)[s];
};
