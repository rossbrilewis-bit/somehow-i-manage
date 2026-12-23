export type Cls = 'sniper' | 'dmr' | 'ar' | 'smg' | 'lmg' | 'shotgun' | 'pistol';
/** dmg is head / chest / limb at close range; far = [start m, end m, fraction left]; spread in radians (hip, aimed); kick in radians */
export interface Weapon { id: string; name: string; cls: Cls; dmg: [number, number, number]; far: [number, number, number]; rpm: number; mag: number; reload: number; auto: boolean; vel: number; spread: [number, number]; kick: [number, number]; ads: number; move: number; pellets?: number; zoom: number[]; bolt: number; price: number; blurb: string }
const W = (id: string, name: string, cls: Cls, o: Partial<Weapon>): Weapon => ({ id, name, cls, dmg: [200, 120, 72], far: [400, 900, .8], rpm: 45, mag: 5, reload: 2.8, auto: false, vel: 820, spread: [.05, .0004], kick: [.045, .012], ads: .34, move: .94, zoom: [4, 8], bolt: 1.05, price: 0, blurb: '', ...o });
/** Every sniper kills with a head or an unarmoured chest hit: that is the rule of the game. Tiers differ in speed, magazine, zoom, flight and steadiness. */
export const WEAPONS: Record<string, Weapon> = Object.fromEntries([
  W('mosin', 'Volkov 91', 'sniper', { mag: 5, reload: 3.4, bolt: 1.35, vel: 760, ads: .42, spread: [.06, .0009], kick: [.055, .015], zoom: [4, 10], price: 0, blurb: 'An old army rifle, honest and slow.' }),
  W('ranger', 'Ranger M24', 'sniper', { mag: 5, reload: 2.9, bolt: 1.15, vel: 800, ads: .37, spread: [.055, .0006], zoom: [5, 16], price: 9000, blurb: 'Free-floated barrel and a proper scope.' }),
  W('vanguard', 'Vanguard SR', 'dmr', { dmg: [200, 105, 58], mag: 10, reload: 2.5, bolt: 0, rpm: 170, vel: 790, ads: .32, spread: [.05, .0011], kick: [.034, .012], zoom: [4, 14], price: 24000, blurb: 'Semi-automatic. The second shot is always ready.' }),
  W('arctic', 'Arctic .338', 'sniper', { mag: 5, reload: 2.7, bolt: 1.05, vel: 915, ads: .36, spread: [.055, .00035], zoom: [6, 20], price: 48000, blurb: 'Flat, fast and steady past half a kilometre.' }),
  W('sable', 'Sable XR', 'sniper', { mag: 7, reload: 2.4, bolt: .85, vel: 960, ads: .31, spread: [.05, .00025], zoom: [7, 24], price: 85000, blurb: 'Match chassis, short bolt throw, long memory.' }),
  W('goliath', 'Goliath .50', 'sniper', { dmg: [400, 260, 130], mag: 10, reload: 3.6, bolt: 0, rpm: 70, vel: 880, ads: .48, move: .84, spread: [.08, .0005], kick: [.075, .02], zoom: [7, 26], price: 140000, blurb: 'Goes through engines. Goes through armour.' }),
].map(w => [w.id, w]));
export const SNIPERS = Object.keys(WEAPONS);
export const G0 = 9.81;
export const falloff = (w: Weapon, d: number) => d <= w.far[0] ? 1 : d >= w.far[1] ? w.far[2] : 1 - (1 - w.far[2]) * (d - w.far[0]) / (w.far[1] - w.far[0]);
