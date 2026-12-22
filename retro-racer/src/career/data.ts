import type { SpecId } from '../sim/car';
import { hash, rng } from '../sim/util';

export type Route = 'f1' | 'drift' | 'derby';
export interface Division { id: string; name: string; short: string; spec: SpecId; age: number; rounds: number; laps: number; teams: number; perTeam: number; wage: number; tracks: string[]; blurb: string }
export const ROUTES: Record<Route, { name: string; tag: string; blurb: string; skills: [string, string][]; divs: Division[] }> = {
  f1: {
    name: 'Road to F1', tag: 'Karts to Formula 1', blurb: 'Start at eight years old in a borrowed kart. Win seats, climb seven divisions, take the world title.',
    skills: [['Cornering', 'More grip in every corner'], ['Braking', 'Stop later and harder'], ['Starts', 'Better launch and acceleration'], ['Racecraft', 'Nerve meter fills faster'], ['Fitness', 'Shrug off contact and tire less']],
    divs: [
      { id: 'kart', name: 'Club Karts', short: 'Karts', spec: 'kart', age: 8, rounds: 4, laps: 3, teams: 6, perTeam: 2, wage: 40, tracks: ['kart1', 'kart3', 'kart4', 'kart1-r', 'kart3-r'], blurb: 'Cold mornings, two-stroke smoke and parents shouting over the fence.' },
      { id: 'ekart', name: 'National E-Karts', short: 'E-Karts', spec: 'ekart', age: 12, rounds: 4, laps: 3, teams: 6, perTeam: 2, wage: 150, tracks: ['kart2', 'kart4', 'kart2-r', 'kart3', 'kart1'], blurb: 'Silent, brutal torque. Everyone here was the fastest kid at home.' },
      { id: 'f4', name: 'Formula 4', short: 'F4', spec: 'f4', age: 15, rounds: 5, laps: 3, teams: 8, perTeam: 2, wage: 1200, tracks: ['pine', 'autumn', 'coast', 'metro', 'pine-r', 'snow'], blurb: 'First wings, first slicks, first real contract.' },
      { id: 'fr', name: 'Formula Regional', short: 'Regional', spec: 'fr', age: 17, rounds: 5, laps: 3, teams: 8, perTeam: 2, wage: 4500, tracks: ['mesa', 'snow', 'sakura', 'autumn-r', 'coast', 'metro-r'], blurb: 'Living out of a suitcase, racing on circuits you used to have as posters.' },
      { id: 'f3', name: 'Formula 3', short: 'F3', spec: 'f3', age: 18, rounds: 5, laps: 4, teams: 9, perTeam: 2, wage: 16000, tracks: ['neon', 'pine-r', 'mesa-r', 'coast', 'sakura', 'snow-r'], blurb: 'The F1 teams have people in the paddock now. They write things down.' },
      { id: 'f2', name: 'Formula 2', short: 'F2', spec: 'f2', age: 20, rounds: 6, laps: 4, teams: 10, perTeam: 2, wage: 75000, tracks: ['metro', 'neon-r', 'autumn', 'coast-r', 'sakura-r', 'pine', 'mesa'], blurb: 'One step away. Most careers end exactly here.' },
      { id: 'f1', name: 'Formula 1', short: 'F1', spec: 'f1', age: 21, rounds: 8, laps: 4, teams: 10, perTeam: 2, wage: 900000, tracks: ['coast', 'mesa', 'neon', 'pine', 'metro', 'snow', 'autumn', 'sakura', 'pine-r', 'neon-r'], blurb: 'Twenty seats in the world. One of them is yours.' },
    ],
  },
  drift: {
    name: 'Drift car', tag: 'Skid pans to the Masters', blurb: 'Judged on angle, speed and nerve. Slide your way from drift karts to the World Drift Masters.',
    skills: [['Angle', 'More front-end grip at big angles'], ['Car control', 'Sharper brakes and handbrake'], ['Throttle', 'More drive out of a slide'], ['Showmanship', 'Judges score you higher'], ['Fitness', 'Shrug off contact and tire less']],
    divs: [
      { id: 'dkart', name: 'Drift Karts', short: 'Drift Karts', spec: 'dkart', age: 10, rounds: 4, laps: 1, teams: 8, perTeam: 2, wage: 40, tracks: ['kart2', 'kart1', 'kart3', 'kart4', 'kart2-r'], blurb: 'Plastic rear tyres and a wet skid pan. Best summer ever.' },
      { id: 'dstreet', name: 'Car Park Nights', short: 'Car Parks', spec: 'dstreet', age: 17, rounds: 4, laps: 1, teams: 8, perTeam: 2, wage: 600, tracks: ['drift1', 'drift3', 'drift1-r', 'drift2'], blurb: 'Tired coupes, borrowed floodlights, a trophy made from a piston.' },
      { id: 'dclub', name: 'Club Drift Cup', short: 'Club Cup', spec: 'dclub', age: 18, rounds: 5, laps: 1, teams: 8, perTeam: 2, wage: 3000, tracks: ['drift3', 'drift2', 'drift1', 'drift4', 'drift3-r'], blurb: 'Proper judges with proper clipboards.' },
      { id: 'dproam', name: 'Pro-Am Drift', short: 'Pro-Am', spec: 'dpro', age: 20, rounds: 5, laps: 1, teams: 8, perTeam: 2, wage: 14000, tracks: ['drift2', 'drift4', 'drift1-r', 'drift3', 'drift2-r'], blurb: 'Day jobs and sponsors in the same garage.' },
      { id: 'dpro', name: 'Pro Drift League', short: 'Pro League', spec: 'dpro', age: 22, rounds: 5, laps: 1, teams: 8, perTeam: 2, wage: 80000, tracks: ['drift4', 'drift3', 'drift2', 'drift1', 'drift4-r'], blurb: 'Tandem battles, full grandstands, television.' },
      { id: 'dmax', name: 'World Drift Masters', short: 'Masters', spec: 'dmax', age: 24, rounds: 6, laps: 1, teams: 8, perTeam: 2, wage: 450000, tracks: ['drift2', 'drift4', 'drift1', 'drift3-r', 'drift2-r', 'drift4-r'], blurb: 'Sixteen of the best on Earth, door to door and sideways.' },
    ],
  },
  derby: {
    name: 'Demolition derby', tag: 'Mini bangers to World Wreck', blurb: 'Pit fights and dirt-oval banger races. Last car moving wins. The crowd remembers who hit hardest.',
    skills: [['Ramming', 'Better grip to line up a hit'], ['Escape', 'Brake and back out faster'], ['Muscle', 'More shove off the line'], ['Crowd work', 'Nerve meter fills faster'], ['Toughness', 'Take less damage']],
    divs: [
      { id: 'bmini', name: 'Mini Bangers', short: 'Minis', spec: 'bmini', age: 11, rounds: 4, laps: 4, teams: 5, perTeam: 2, wage: 40, tracks: ['@fair', 'oval', '@fair', 'peanut'], blurb: 'Lawnmower engines, foam bumpers, bragging rights at school.' },
      { id: 'bjunior', name: 'Junior Bangers', short: 'Juniors', spec: 'bjunior', age: 14, rounds: 4, laps: 5, teams: 5, perTeam: 2, wage: 200, tracks: ['oval', '@fair', 'peanut', '@scrap'], blurb: 'Real cars now. Real dents.' },
      { id: 'bfair', name: 'County Fair Derby', short: 'County', spec: 'bbanger', age: 17, rounds: 5, laps: 5, teams: 6, perTeam: 2, wage: 1500, tracks: ['@fair', 'peanut', '@scrap', 'oval-r', '@fair'], blurb: 'Between the prize marrows and the tractor pull.' },
      { id: 'bregion', name: 'Regional Smash Series', short: 'Regional', spec: 'bbanger', age: 19, rounds: 5, laps: 6, teams: 6, perTeam: 2, wage: 9000, tracks: ['@scrap', 'oval', '@ice', 'peanut-r', '@dome'], blurb: 'Teams with welders. Teams with grudges.' },
      { id: 'bnat', name: 'National Full Contact', short: 'National', spec: 'bpro', age: 21, rounds: 5, laps: 6, teams: 6, perTeam: 2, wage: 60000, tracks: ['@dome', 'oval-r', '@scrap', 'peanut', '@ice'], blurb: 'Prime time. Pyrotechnics. Insurance forms.' },
      { id: 'bworld', name: 'World Wreck Championship', short: 'World Wreck', spec: 'bpro', age: 24, rounds: 6, laps: 6, teams: 6, perTeam: 2, wage: 350000, tracks: ['@dome', 'peanut-r', '@ice', '@scrap', 'oval', '@dome'], blurb: 'Eighty thousand people chanting for metal.' },
    ],
  },
};
export const DIFFS = [{ name: 'Rookie', d: 0.12, note: 'Forgiving rivals. Learn the ropes.' }, { name: 'Pro', d: 0.42, note: 'A fair fight.' }, { name: 'Ace', d: 0.72, note: 'You will need to brake late.' }, { name: 'Legend', d: 1, note: 'No mercy at all.' }];

/** name, main, trim, accent, character (power, grip, brakes/toughness bias) */
type TeamSeed = [string, string, string, string, [number, number, number], string];
const T: Record<Route, TeamSeed[]> = {
  f1: [
    ['Scuderia Volpe', '#d8161c', '#f3dcae', '#ffd21f', [8, 2, -2], 'Loud engine, louder boss.'], ['Halcyon Racing', '#0f8f86', '#d9dde2', '#101418', [2, 6, 3], 'Clinical. Wins on paper, then on track.'], ['Meridian GP', '#1c2f7a', '#ffd21f', '#e0231c', [1, 9, 0], 'Best aero department in the paddock.'],
    ['Papaya Works', '#ff7a12', '#1b1d22', '#38c6ff', [3, 3, 3], 'Great car most years, great kit every year.'], ['Northgate Motorsport', '#0d5c3a', '#e9e4d4', '#d7ff3f', [0, 2, 6], 'Old money and iron brakes.'], ['Alpine Bleu', '#1f6be0', '#ff8fc6', '#ffffff', [-3, 5, 2], 'Quick in the hills, moody everywhere else.'],
    ['Kestrel Grand Prix', '#f1f3f6', '#d8161c', '#1c2f7a', [0, 0, 4], 'Giant killers on half the budget.'], ['Black Lotus', '#14161c', '#e8b730', '#ffffff', [5, -3, 0], 'Fast in a straight line. Then there is a corner.'], ['Tigre Azul', '#13206b', '#ffffff', '#ff3b30', [-2, 3, 0], 'Where young drivers get noticed.'], ['Privateer 27', '#8b929e', '#13a35c', '#ffffff', [-4, -2, 2], 'Twelve people and a van. Brave people, though.'],
  ],
  drift: [
    ['Sidewinder Garage', '#e0231c', '#17171c', '#ffd21f', [6, 0, 0], 'Turbo first, questions later.'], ['Midnight Touge', '#2a1a6a', '#f4f4f8', '#ff3fa0', [0, 7, 2], 'Mountain-road purists.'], ['Smoke & Mirrors', '#f4f4f8', '#7a7f8c', '#14c8d8', [2, 2, 2], 'All-rounders with a film crew.'], ['Oni Works', '#ff6a12', '#17171c', '#ffffff', [7, -3, 0], 'Nine hundred horsepower. Allegedly.'],
    ['Kanji Kustoms', '#14a058', '#f4f4f8', '#ffd21f', [-2, 4, 3], 'Tidy cars, tidy lines.'], ['Tyre Fire Racing', '#ffd21f', '#17171c', '#e0231c', [3, -1, 1], 'Sponsored by a tyre shop. It shows.'], ['Low Road Crew', '#7a3fd0', '#ffffff', '#ffb12a', [-3, 1, 4], 'Friends since school.'], ['Shopping Trolley FC', '#8b929e', '#ff8fc6', '#ffffff', [-4, -1, 1], 'The joke name stuck. The car mostly holds together.'],
  ],
  derby: [
    ['Iron Rhinos', '#5a616e', '#ffd21f', '#e0231c', [4, -2, 8], 'Will not be moved.'], ['Dynamite Dolls', '#ff3f9a', '#17171c', '#ffd21f', [5, 5, -2], 'Fast hands, no fear.'], ['Scrapheap Saints', '#f4f1ea', '#1f7ad8', '#ffb12a', [0, 2, 4], 'Everything welded twice.'], ['Rust Never Sleeps', '#b5541c', '#f4f1ea', '#2fd06a', [2, 0, 2], 'Lifers. Every one of them.'], ['Hell\u2019s Mechanics', '#17171c', '#e0231c', '#ffffff', [7, -3, 0], 'More engine than sense.'], ['The Backfields', '#3f8f3c', '#ffe28a', '#ffffff', [-3, 0, 1], 'Farm lads with a farm budget.'],
  ],
};
const LOW: Record<Route, [string, string, string][]> = {
  f1: [['Redhill Juniors', 'Bright Spark', 'Falcon Kart Club'], ['Trackside Academy', 'Volt Racing', 'Apex Cadets'], ['Carlin Road', 'Prima Strada', 'Arden Lane']],
  drift: [['Skidpan Kids', 'Wet Weather Club', 'Little Oni'], ['Level 5', 'After Hours', 'Basement Boost'], ['Clip Point', 'Third Gear', 'Counter Culture']],
  derby: [['Pocket Rockets', 'Mud Puppies', 'Tin Lids'], ['Crumple Zone', 'Bump Start', 'The Dented'], ['Hay Bale Heroes', 'Pig Iron', 'Barn Finds']],
};
export interface Team { id: string; name: string; a: string; b: string; c: string; tier: number; budget: number; power: number; grip: number; brake: number; note: string }
/** Teams for a division: feeder series mix local outfits with junior squads of the big names. */
export function makeTeams(route: Route, div: number, seed: number): Team[] {
  const D = ROUTES[route].divs[div], n = ROUTES[route].divs.length, r = rng(seed + div * 977 + hash(route)), top = div === n - 1, base = T[route];
  const list: TeamSeed[] = []; const low = LOW[route][div] ?? null;
  if (low) low.forEach((nm, i) => list.push([nm, ['#e0231c', '#1f7ad8', '#ffd21f'][i], ['#ffffff', '#ffd21f', '#17171c'][i], ['#17171c', '#ffffff', '#1f7ad8'][i], [Math.round(r() * 8 - 4), Math.round(r() * 8 - 4), Math.round(r() * 8 - 4)], ['Friendly, a bit chaotic.', 'Keen parents, keener stopwatch.', 'Always first in the queue for the burger van.'][i]]));
  const order = base.map((t, i) => ({ t, k: i + (top ? r() * 1.6 : r() * 5) })).sort((a, b) => a.k - b.k).map(q => q.t);
  for (const t of order) if (list.length < D.teams) list.push(top ? t : [t[0] + (div < 2 ? ' Juniors' : div < n - 1 && route === 'f1' ? ' Academy' : ''), t[1], t[2], t[3], t[4], t[5]]);
  const ranked = low ? list.map((t, i) => ({ t, k: i < 3 ? 2.2 + i * 1.6 + r() * 2 : r() * 6 })).sort((a, b) => a.k - b.k).map(q => q.t) : list;
  return ranked.slice(0, D.teams).map((t, i) => { const q = 1 - i / Math.max(1, D.teams - 1), s = 56 + q * 30, v = (b: number) => Math.round(Math.max(40, Math.min(97, s + b + (r() - 0.5) * 6))); return { id: `${D.id}-${i}`, name: t[0], a: t[1], b: t[2], c: t[3], tier: i, budget: Math.round((20 + q * 80) + r() * 6), power: v(t[4][0]), grip: v(t[4][1]), brake: v(t[4][2]), note: t[5] }; });
}
const FIRST = 'Luca Mia Oskar Yuki Rafael Ingrid Kwame Sofia Mateo Freya Hiro Lena Tariq Noa Bruno Elsa Diego Priya Anton Zara Felix Amara Jonas Ximena Callum Hana Viktor Leila Marco Astrid Kofi Greta Ravi Nina Tomas Imani Emil Carmen Ivo Saoirse'.split(' ');
const LAST = 'Moretti Lindqvist Tanaka Duarte Okafor Novak Beaumont Silva Kessler Haddad Virtanen Costa Mbeki Larsen Fontaine Park Romano Petrov Adeyemi Sorensen Nakamura Vidal Brandt Rossi Eriksen Castillo Walsh Iyer Dubois Marlowe Keane Zhang Aguilar Holt Santoro Bergman Osei Laurent Fischer Quinn'.split(' ');
export const driverName = (r: () => number) => `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export interface Perk { id: string; name: string; note: string; price: number }
export const PERKS: Perk[] = [
  { id: 'gym', name: 'Gym membership', note: 'Training costs a quarter less energy', price: 400 }, { id: 'sim', name: 'Home simulator', note: 'Training gains up 25%', price: 2500 },
  { id: 'physio', name: 'Personal physio', note: '+12 energy before every round', price: 12000 }, { id: 'agent', name: 'Manager', note: 'Wages up 25%, teams notice you sooner', price: 30000 },
  { id: 'media', name: 'Media trainer', note: 'Reputation gains up 20%', price: 60000 }, { id: 'coach', name: 'Former champion as coach', note: 'Training gains up another 25%', price: 180000 },
  { id: 'home', name: 'A house for the family', note: 'They earned it. Bad results hurt your reputation half as much', price: 600000 }, { id: 'jet', name: 'Private jet', note: 'One extra action before every round', price: 4000000 },
];
export const money = (n: number) => (n < 0 ? '-' : '') + '$' + (Math.abs(n) >= 1e6 ? (Math.abs(n) / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : Math.abs(n) >= 1e4 ? Math.round(Math.abs(n) / 1000) + 'k' : Math.round(Math.abs(n)).toLocaleString('en-GB'));
