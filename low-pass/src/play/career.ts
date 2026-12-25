// The career: five leagues of events, prize money, medals, planes and parts. No graphics.
import { place } from '../sim/courses';
import type { Entry } from '../sim/flyer';
import { Dice, clamp } from '../sim/num';
import { MAX, PAINTS, PARTS, PLANES, kit, partPrice, plane, stock, worth, type Fit, type Part } from '../sim/planes';
import type { Mode, Rules, Sim } from '../sim/sim';
export interface Event { id: string; mode: Mode; place: string; rev?: boolean; laps?: number; goal?: number; /** others in the air */ n?: number; name: string; line: string; pay: number; /** gold, silver, bronze: a place, a time or a score */ medals: [number, number, number]; ace?: number }
export interface League { name: string; need: number; wits: number; /** how good the others' planes are */ gear: number; events: Event[] }
export interface Ace { name: string; plane: string; paint: string; line: string; lost: string }
export const ACES: Ace[] = [
  { name: 'Tilly Marsh', plane: 'finch', paint: 'rose', line: 'I taught half this league to fly. Do try to keep up.', lost: 'Well flown. Somebody taught you properly.' },
  { name: 'Bram Okoro', plane: 'gannet', paint: 'tern', line: 'Twenty years off carriers. You blink, you swim.', lost: 'Ha! Buy me a drink and tell me how you did that.' },
  { name: 'Inez Falk', plane: 'swift', paint: 'wasp', line: 'You turn like a barge. I have watched the tapes.', lost: 'Again. Next week. Same place.' },
  { name: 'Otto Venn', plane: 'heron', paint: 'glacier', line: 'I designed that wing. I know what it can do.', lost: 'Interesting. I will need to go back to the drawing board.' },
  { name: 'Sable Quill', plane: 'needle', paint: 'ink', line: 'Nobody has beaten me since I bought this thing.', lost: 'Keep the trophy. I am keeping the plane.' }];
const TOP3: [number, number, number] = [1, 2, 3];
export const LEAGUES: League[] = [
  { name: 'Barnstormers', need: 0, wits: 0.16, gear: 0, events: [
    { id: '1a', mode: 'race', place: 'fjord', laps: 1, n: 5, name: 'First Light', line: 'One lap of the fjord. Stay low, and grab rockets from the boxes.', pay: 1500, medals: TOP3 },
    { id: '1b', mode: 'gates', place: 'salt', goal: 22, name: 'Hoops', line: 'Fly the rings. Each one buys you more time.', pay: 1300, medals: [16, 7, 0.01] },
    { id: '1c', mode: 'dog', place: 'gulch', goal: 3, n: 3, name: 'Red Dust', line: 'Your first dogfight. Three kills wins it.', pay: 1700, medals: TOP3 },
    { id: '1d', mode: 'race', place: 'salt', laps: 1, n: 7, name: 'Flat Out', line: 'Turbines, tow lines and top speed.', pay: 1800, medals: TOP3 },
    { id: '1e', mode: 'low', place: 'gulch', name: 'Under the Wire', line: 'One lap below the radar. Climb too high and they see you.', pay: 1700, medals: [92, 102, 130] },
    { id: '1x', mode: 'duel', place: 'fjord', goal: 2, n: 1, ace: 0, name: 'Tilly Marsh', line: 'First to two.', pay: 3500, medals: [1, 1, 1] }] },
  { name: 'Coastal Cup', need: 8, wits: 0.36, gear: 1, events: [
    { id: '2a', mode: 'race', place: 'port', laps: 2, n: 7, name: 'City Lights', line: 'Two laps through the towers at dusk.', pay: 2800, medals: TOP3 },
    { id: '2b', mode: 'armed', place: 'gulch', rev: true, laps: 2, n: 7, name: 'Hot Canyon', line: 'Heavier guns, more boxes, and somebody always behind you.', pay: 3000, medals: TOP3 },
    { id: '2c', mode: 'strike', place: 'ember', goal: 7, name: 'Blackout', line: 'Seven radar sites. Fly low and they cannot fire.', pay: 2900, medals: [85, 45, 0.01] },
    { id: '2d', mode: 'knock', place: 'fjord', laps: 9, n: 6, name: 'Last One Out', line: 'Every few seconds, last place goes home.', pay: 3200, medals: TOP3 },
    { id: '2e', mode: 'team', place: 'salt', goal: 10, n: 5, name: 'Three a Side', line: 'You and two wingmen. First team to ten.', pay: 3100, medals: [1, 1, 1] },
    { id: '2x', mode: 'duel', place: 'port', goal: 3, n: 1, ace: 1, name: 'Bram Okoro', line: 'First to three, over the harbour.', pay: 6000, medals: [1, 1, 1] }] },
  { name: 'High Country', need: 18, wits: 0.54, gear: 2, events: [
    { id: '3a', mode: 'race', place: 'snow', laps: 2, n: 7, name: 'Thin Air', line: 'Over the pass and through the rail tunnel.', pay: 4600, medals: TOP3 },
    { id: '3b', mode: 'chase', place: 'gulch', laps: 2, n: 1, name: 'The Courier', line: 'Bring it down before it finishes two laps.', pay: 4800, medals: [60, 100, 200] },
    { id: '3c', mode: 'gates', place: 'snow', rev: true, goal: 26, name: 'Needlework', line: 'Tight rings, thin valley.', pay: 4400, medals: [20, 11, 0.01] },
    { id: '3d', mode: 'dog', place: 'ember', goal: 6, n: 6, name: 'Over the Crater', line: 'Everyone for themselves above the volcano.', pay: 5000, medals: TOP3 },
    { id: '3e', mode: 'armed', place: 'salt', laps: 2, n: 7, name: 'Salt and Powder', line: 'Nowhere to hide out here.', pay: 5000, medals: TOP3 },
    { id: '3x', mode: 'race', place: 'gulch', laps: 2, n: 1, ace: 2, name: 'Inez Falk', line: 'Two laps. Just the two of you.', pay: 10000, medals: [1, 1, 1] }] },
  { name: 'Firebrand Series', need: 29, wits: 0.74, gear: 3.2, events: [
    { id: '4a', mode: 'race', place: 'ember', laps: 3, n: 7, name: 'Ring of Fire', line: 'Three laps round a live volcano.', pay: 7200, medals: TOP3 },
    { id: '4b', mode: 'low', place: 'port', rev: true, name: 'Street Level', line: 'Through the whole city without showing up on radar.', pay: 6800, medals: [76, 84, 110] },
    { id: '4c', mode: 'knock', place: 'snow', laps: 9, n: 7, name: 'Avalanche', line: 'Last place goes, again and again.', pay: 7400, medals: TOP3 },
    { id: '4d', mode: 'team', place: 'fjord', goal: 16, n: 7, name: 'Four on Four', line: 'First team to sixteen.', pay: 7400, medals: [1, 1, 1] },
    { id: '4e', mode: 'strike', place: 'snow', goal: 10, name: 'Mountain Guns', line: 'Ten sites, dug in among the peaks.', pay: 7200, medals: [90, 50, 0.01] },
    { id: '4x', mode: 'duel', place: 'snow', goal: 4, n: 1, ace: 3, name: 'Otto Venn', line: 'First to four, above the peaks.', pay: 16000, medals: [1, 1, 1] }] },
  { name: 'The Low Pass', need: 40, wits: 0.93, gear: 4.6, events: [
    { id: '5a', mode: 'race', place: 'port', rev: true, laps: 3, n: 7, name: 'Rush Hour', line: 'The city, backwards, three times.', pay: 11000, medals: TOP3 },
    { id: '5b', mode: 'armed', place: 'ember', rev: true, laps: 3, n: 7, name: 'Scorched', line: 'Three armed laps past the lava.', pay: 11500, medals: TOP3 },
    { id: '5c', mode: 'chase', place: 'port', laps: 2, n: 1, name: 'Midnight Runner', line: 'Faster than the last one, and in the streets.', pay: 11000, medals: [70, 110, 200] },
    { id: '5d', mode: 'dog', place: 'fjord', goal: 9, n: 7, name: 'Feeding Frenzy', line: 'Eight aces, one winner.', pay: 12000, medals: TOP3 },
    { id: '5e', mode: 'gates', place: 'gulch', goal: 30, name: 'Eye of the Needle', line: 'Thirty rings, no room, no mercy.', pay: 11000, medals: [24, 13, 0.01] },
    { id: '5x', mode: 'race', place: 'snow', rev: true, laps: 3, n: 1, ace: 4, name: 'Sable Quill', line: 'Three laps for the title.', pay: 40000, medals: [1, 1, 1] }] }];
export interface Career { cash: number; plane: string; own: Record<string, { fit: Fit; paint: string }>; medals: Record<string, number>; best: Record<string, number>; flown: number; kills: number; paints: string[]; num: number; tried: Record<string, number> }
export const fresh = (): Career => ({ cash: 1200, plane: 'finch', own: { finch: { fit: stock(), paint: 'signal' } }, medals: {}, best: {}, flown: 0, kills: 0, paints: ['signal', 'moss', 'tern', 'sand'], num: 27, tried: {} });
/** 3 for gold, 2 silver, 1 bronze */
export const stars = (c: Career) => Object.values(c.medals).reduce((a, b) => a + b, 0);
export const allEvents = LEAGUES.flatMap(l => l.events), find = (id: string) => allEvents.find(e => e.id === id)!;
export const leagueOf = (id: string) => LEAGUES.findIndex(l => l.events.some(e => e.id === id));
export const unlocked = (c: Career, i: number) => i === 0 || (stars(c) >= LEAGUES[i].need && (c.medals[LEAGUES[i - 1].events[5].id] ?? 0) > 0);
/** the ace waits until you have a medal in four of the league's five events */
export const aceReady = (c: Career, i: number) => LEAGUES[i].events.slice(0, 5).filter(e => c.medals[e.id]).length >= 4;
export const open = (c: Career, e: Event) => { const i = leagueOf(e.id); return unlocked(c, i) && (e.ace === undefined || aceReady(c, i)); };
export const mine = (c: Career, name: string): Entry => ({ name, plane: c.plane, paint: c.own[c.plane].paint, fit: { ...c.own[c.plane].fit }, wits: 1, team: 0, phone: 0 });
const NAMES = ['Ada Rook', 'Milo Trent', 'Pia Lund', 'Dex Hale', 'Joss Wren', 'Kit Adeyemi', 'Rui Castro', 'Nell Frost', 'Hana Mori', 'Gus Tolland', 'Vera Moss', 'Cal Brandt', 'Suri Nair', 'Finn Oakes', 'Lena Voss', 'Theo Marr', 'Zuri Bako', 'Ivo Petrov'];
/** pilots for an empty sky: `gear` 0 to 5 decides what they fly */
export function field(n: number, wits: number, gear: number, seed: number, avoid = 'signal'): Entry[] { const d = new Dice(seed * 77 + 5), names = d.mix([...NAMES]), paints = d.mix(PAINTS.filter(p => p.id !== avoid)), can = PLANES.filter(p => p.tier <= gear + 0.8 && p.tier >= gear - 2.4); return Array.from({ length: n }, (_, i) => { const p = d.pick(can), t = n > 1 ? i / (n - 1) : 0.5, fit = stock(), lv = clamp(gear * 0.8 - p.tier * 0.55 + d.in(0, 0.8), 0, MAX); for (const q of PARTS) fit[q.id] = clamp(Math.round(lv + d.in(-0.6, 0.6)), 0, MAX); return { name: names[i % names.length], plane: p.id, paint: paints[i % paints.length].id, fit, wits: clamp(wits + (0.5 - t) * 0.24, 0, 1), team: 0 }; }); }
export const limit = (mode: Mode, goal: number): number => (mode === 'gates' ? 112 - goal * 2 : mode === 'strike' ? 70 + goal * 19 : mode === 'dog' || mode === 'team' ? 150 + goal * 8 : mode === 'duel' ? 210 : 0);
export function setup(c: Career, e: Event, name: string): { men: Entry[]; rules: Rules } {
  const i = leagueOf(e.id), L = LEAGUES[i], me = mine(c, name), seed = Math.floor(place(e.place).seed * 13 + i * 101 + (c.tried[e.id] ?? 0) * 7 + e.id.charCodeAt(1)); let men: Entry[] = [me]; const gap = clamp((worth(me.plane, me.fit) - 26 - L.gear * 9) / 60, -0.12, 0.1), ease = -Math.min(0.12, (c.tried[e.id] ?? 0) * 0.025); // they are a little kinder each time you try again
  if (e.ace !== undefined) { const a = ACES[e.ace], f = stock(Math.min(MAX, i)); men.push({ name: a.name, plane: a.plane, paint: a.paint, fit: f, wits: clamp(L.wits + 0.12 + ease, 0, 1), team: 1, ace: true }); } else if (e.n) men.push(...field(e.n, clamp(L.wits + gap * 0.5 + ease, 0.02, 1), L.gear, seed, me.paint)); if (e.mode === 'team') men.forEach((m, k) => (m.team = k ? +(k > (men.length - 2) / 2) : 0)); if (e.mode === 'chase') men[1].name = e.place === 'port' ? 'Runner' : 'Courier';
  men = men.map(m => ({ ...m })); return { men, rules: { mode: e.mode, laps: e.laps ?? 1, goal: e.goal ?? 0, clock: limit(e.mode, e.goal ?? 0), seed } };
}
export interface Result { won: boolean; medal: number; /** what the medal was judged on */ mark: number; place: number; time: number; cash: number; best: boolean; kills: number; unlock: string[]; line?: string }
/** 3, 2, 1 or 0 for how an event went */
export function judge(e: Event, S: Sim): { medal: number; mark: number } {
  const f = S.men[0], [g, s, b] = e.medals, low = (v: number) => (v <= g ? 3 : v <= s ? 2 : v <= b ? 1 : 0), high = (v: number) => (v >= g ? 3 : v >= s ? 2 : v >= b ? 1 : 0);
  switch (e.mode) { case 'race': case 'armed': case 'knock': case 'dog': case 'duel': { const p = e.mode !== 'dog' && e.mode !== 'duel' && !f.done && e.mode !== 'knock' ? 99 : f.place; if (e.ace !== undefined) { const won = e.mode === 'duel' ? f.kills > S.men[1].kills : p === 1; return { medal: won ? 3 : 0, mark: p }; } return { medal: f.kills || e.mode !== 'dog' ? low(p) : 0, mark: p }; } case 'team': return { medal: S.score[0] > S.score[1] ? (S.men.slice(1).every(m => m.team !== 0 || m.kills <= f.kills) ? 3 : 2) : S.score[0] >= (e.goal ?? 10) * 0.7 ? 1 : 0, mark: S.score[0] }; case 'gates': case 'strike': return S.won ? { medal: Math.max(1, high(S.clock)), mark: S.clock } : { medal: 0, mark: 0 }; case 'low': case 'chase': return S.won ? { medal: Math.max(1, low(S.time)), mark: S.time } : { medal: 0, mark: 0 }; }
}
/** write the result into the career */
export function finish(c: Career, e: Event, S: Sim): Result {
  const { medal, mark } = judge(e, S), f = S.men[0], had = c.medals[e.id] ?? 0, wasOpen = LEAGUES.map((_, i) => unlocked(c, i)), share = [0.12, 0.45, 0.7, 1][medal], again = had >= medal && had > 0 ? 0.4 : 1, cash = Math.round((e.pay * share * again + f.kills * 40) / 10) * 10, unlock: string[] = []; c.cash += cash; c.flown++; c.kills += e.mode === 'gates' ? 0 : f.kills; c.tried[e.id] = medal ? 0 : (c.tried[e.id] ?? 0) + 1; if (medal > had) c.medals[e.id] = medal; if (f.best > 0) { const k = e.place + (e.rev ? '-r' : ''); if (!c.best[k] || f.best < c.best[k]) c.best[k] = f.best; }
  LEAGUES.forEach((l, i) => { if (!wasOpen[i] && unlocked(c, i)) unlock.push(`${l.name} is open`); }); const i = leagueOf(e.id); if (medal && !had && e.ace === undefined && aceReady(c, i) && LEAGUES[i].events.slice(0, 5).filter(q => c.medals[q.id]).length === 4) unlock.push(`${ACES[i].name} will see you now`); if (e.ace !== undefined && medal && !had) { const p = ACES[e.ace].paint; if (!c.paints.includes(p)) { c.paints.push(p); unlock.push(`New paint: ${PAINTS.find(q => q.id === p)!.name}`); } }
  return { won: medal === 3 || (e.mode === 'gates' || e.mode === 'strike' || e.mode === 'low' || e.mode === 'chase' ? medal > 0 : false), medal, mark, place: f.place, time: f.done || S.time, cash, best: medal > had, kills: f.kills, unlock, line: e.ace !== undefined && medal ? ACES[e.ace].lost : undefined };
}
// ---------------------------------------------------------------- the hangar
/** planes go on sale as leagues open */
export const forSale = (c: Career, id: string) => { const p = plane(id); return p.tier <= 1 || unlocked(c, Math.min(4, p.tier - 1)); };
export function buyPlane(c: Career, id: string) { const p = plane(id); if (c.own[id] || !forSale(c, id) || c.cash < p.price) return false; c.cash -= p.price; c.own[id] = { fit: stock(), paint: c.own[c.plane].paint }; c.plane = id; return true; }
export function buyPart(c: Career, part: Part) { const o = c.own[c.plane], n = o.fit[part], q = partPrice(c.plane, n); if (n >= MAX || c.cash < q) return false; c.cash -= q; o.fit[part]++; return true; }
export const PAINT_PRICE = 1500;
export function buyPaint(c: Career, id: string) { if (!c.paints.includes(id)) { if (c.cash < PAINT_PRICE) return false; c.cash -= PAINT_PRICE; c.paints.push(id); } c.own[c.plane].paint = id; return true; }
export { kit };
