// Traits: small boosts you earn by doing the thing they help with. Each has two levels. What they do on court is in bout.ts; what earns them is here.
export type TraitId = 'heater' | 'freight' | 'steady' | 'sniper' | 'hothand' | 'sticky' | 'magnet' | 'rally' | 'ghost' | 'wall' | 'burst' | 'clutch' | 'supersub';
/** the traits somebody has switched on, at level 1 or 2 */
export type Traits = Partial<Record<TraitId, number>>;
/** the running totals that earn traits */
export interface Deeds { hits: number; catches: number; dodges: number; saves: number; blocks: number; perfect: number; runs: number; best: number; clean: number; deciders: number; bench: number; aimGold: number; catchGold: number; runGold: number }
export const noDeeds = (): Deeds => ({ hits: 0, catches: 0, dodges: 0, saves: 0, blocks: 0, perfect: 0, runs: 0, best: 0, clean: 0, deciders: 0, bench: 0, aimGold: 0, catchGold: 0, runGold: 0 });
export interface Trait { id: TraitId; name: string; kind: 'Throwing' | 'Hands' | 'Feet' | 'Heart'; /** what it does, at each level */ does: [string, string]; deed: keyof Deeds; need: [number, number]; /** how to earn it; # is the number */ how: string }
export const TRAITS: Trait[] = [
  { id: 'heater', name: 'Heater', kind: 'Throwing', does: ['A perfect release flies 5% faster', 'A perfect release flies 8% faster'], deed: 'perfect', need: [40, 250], how: 'Make # perfect releases' },
  { id: 'freight', name: 'Freight train', kind: 'Throwing', does: ['A full run-up adds 27% power, not 22%', 'A full run-up adds 31% power, not 22%'], deed: 'runs', need: [15, 80], how: 'Hit # opponents on the run' },
  { id: 'steady', name: 'Steady arm', kind: 'Throwing', does: ['Your arm shakes half as much when you hold a throw', 'Your arm never shakes, however long you hold'], deed: 'hits', need: [30, 120], how: 'Hit # opponents' },
  { id: 'sniper', name: 'Sniper', kind: 'Throwing', does: ['The ring is 20% smaller when you stand still', 'The ring is 32% smaller when you stand still'], deed: 'aimGold', need: [3, 12], how: 'Get three stars in Target practice, # times' },
  { id: 'hothand', name: 'Hot hand', kind: 'Throwing', does: ['After a hit, the ring is 30% smaller for 8 seconds', 'After a hit, the ring is 40% smaller for 12 seconds'], deed: 'best', need: [6, 9], how: 'Hit # opponents in one match' },
  { id: 'sticky', name: 'Sticky fingers', kind: 'Hands', does: ['Catches stay open 12% longer', 'Catches stay open 20% longer'], deed: 'catches', need: [10, 45], how: 'Make # catches' },
  { id: 'magnet', name: 'Magnet', kind: 'Hands', does: ['Pick balls up from 25% further away', 'Pick balls up from 45% further away'], deed: 'catchGold', need: [3, 12], how: 'Get three stars in Catching, # times' },
  { id: 'rally', name: 'Rally', kind: 'Hands', does: ['With five or more out, a catch brings back two', 'With three or more out, a catch brings back two'], deed: 'saves', need: [10, 40], how: 'Bring back # teammates' },
  { id: 'ghost', name: 'Ghost', kind: 'Feet', does: ['When a throw misses you, your next dodge is ready twice as fast', 'When a throw misses you, your next dodge is ready at once'], deed: 'dodges', need: [60, 250], how: 'Dodge # throws' },
  { id: 'wall', name: 'The wall', kind: 'Hands', does: ['Block from a wider angle, and hold on to hard ones', 'Block from the widest angle, and never slow down for it'], deed: 'blocks', need: [12, 50], how: 'Block # throws' },
  { id: 'burst', name: 'Off the line', kind: 'Feet', does: ['Run 10% faster for the first 5 seconds of a set', 'Run 16% faster for the first 5 seconds of a set'], deed: 'runGold', need: [3, 12], how: 'Get three stars in Ball run, # times' },
  { id: 'clutch', name: 'Last one standing', kind: 'Heart', does: ['With two or fewer of you left, throw harder and straighter', 'With three or fewer of you left, throw much harder and straighter'], deed: 'deciders', need: [3, 10], how: 'Win # matches that go to the last set' },
  { id: 'supersub', name: 'Super sub', kind: 'Heart', does: ['Throw harder and run faster in your first set off the bench', 'Even harder and faster in your first set off the bench'], deed: 'bench', need: [2, 5], how: 'Win # matches after starting on the bench' },
];
export const trait = (id: TraitId) => TRAITS.find(t => t.id === id)!;
/** 0 not yet, 1 or 2 */
export const earned = (t: Trait, d: Deeds) => (d[t.deed] >= t.need[1] ? 2 : d[t.deed] >= t.need[0] ? 1 : 0);
export const howTo = (t: Trait, lvl: number) => { const n = t.need[Math.min(1, lvl)]; return t.how.replace(', # times', n === 1 ? '' : `, ${n} times`).replace('#', String(n)); };
/** how many you can have switched on at once */
export const slots = (level: number) => (level >= 15 ? 4 : level >= 8 ? 3 : level >= 3 ? 2 : 1);
export const nextSlot = (level: number) => (level < 3 ? 3 : level < 8 ? 8 : level < 15 ? 15 : 0);
