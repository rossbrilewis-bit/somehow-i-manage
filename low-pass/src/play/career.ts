// The career: a story in six chapters. Each chapter is one sort of plane, five events and a boss; beat the boss and you are handed the next sort. No graphics.
import { place } from '../sim/courses';
import type { Entry } from '../sim/flyer';
import { Dice, clamp } from '../sim/num';
import { CLASSES, MAX, PAINTS, PARTS, PLANES, kit, partPrice, plane, stock, worth, type Fit, type Part } from '../sim/planes';
import type { Boss, Mode, Rules, Sim } from '../sim/sim';
/** `laps` may be part of a lap: a dash from the start to somewhere along the course */
export interface Event { id: string; mode: Mode; place: string; rev?: boolean; laps?: number; goal?: number; /** others in the air */ n?: number; name: string; line: string; pay: number; /** gold, silver, bronze: a place, a time or a score */ medals: [number, number, number]; boss?: Foe }
/** who says it, and what */
export type Say = [string, string];
export interface Foe extends Boss { name: string; plane: string; paint: string; /** before the fight */ dare: Say[]; /** after you win: the promotion */ lost: Say[] }
export interface Chapter { name: string; where: string; cls: number; wits: number; /** how many times the others have been to the workshop, 0 to 5 */ gear: number; intro: Say[]; events: Event[] }
const TOP3: [number, number, number] = [1, 2, 3], WIN: [number, number, number] = [1, 1, 1];
/** the people, and the colour they fly in */
export const CAST: Record<string, { role: string; paint: string }> = { 'Tilly Marsh': { role: 'Runs the gliding club', paint: 'rose' }, 'Dot Pellerin': { role: 'Stunt flyer', paint: 'wasp' }, 'Bram Okoro': { role: 'Harbour Patrol', paint: 'tern' }, 'Inez Falk': { role: 'Head of the jet school', paint: 'plum' }, 'Otto Venn': { role: 'Builds fighters', paint: 'glacier' }, 'Sable Quill': { role: 'Champion, nine years running', paint: 'ink' } };
export const CHAPTERS: Chapter[] = [
  { name: 'No Engine', where: 'Skarn Gliding Club', cls: 0, wits: 0.12, gear: 0.3, intro: [
    ['Tilly Marsh', 'So you want number 27. That was my sister’s number. She flew it all the way to the Low Pass, the last race of the year, and lost it there to Sable Quill.'],
    ['Tilly Marsh', 'Nobody has beaten Quill in nine years. And everyone who ever got close started right here, in a glider, with no engine to hide behind.'],
    ['Tilly Marsh', 'Dive for speed. Spend it on the climb. Win a few, fix up the Thistle, and then come and beat me. Do that and I will find you something with a propeller.']], events: [
    { id: '1a', mode: 'race', place: 'fjord', laps: 0.4, n: 5, name: 'First Light', line: 'A short dash up the falls and down to the sea. Dive to go faster.', pay: 700, medals: TOP3 },
    { id: '1b', mode: 'gates', place: 'salt', laps: 0.5, goal: 13, name: 'Hoops', line: 'Fly the rings, high ones and low ones. Each buys you more time.', pay: 650, medals: [24, 12, 0.01] },
    { id: '1c', mode: 'dog', place: 'gulch', goal: 3, n: 3, name: 'Paint Day', line: 'The club straps on paint guns and fireworks. First to three.', pay: 800, medals: TOP3 },
    { id: '1d', mode: 'race', place: 'ember', laps: 0.45, n: 5, name: 'Black Sand', line: 'Up the lava steps, then all the way down again.', pay: 800, medals: TOP3 },
    { id: '1e', mode: 'low', place: 'gulch', laps: 0.5, name: 'Under the Wire', line: 'Half the canyon below the radar. Up and over the wall is allowed.', pay: 750, medals: [72, 80, 110] },
    { id: '1x', mode: 'boss', place: 'fjord', name: 'Tilly Marsh', line: 'She taught half the coast to fly.', pay: 1600, medals: WIN, boss: { name: 'Tilly Marsh', plane: 'thistle', paint: 'rose', hp: 4, lives: 3, stages: [{ say: 'Let us see it, then', volley: 1, rage: 0.2 }, { say: 'Faster now. Mind the fireworks', volley: 2, rage: 0.5 }],
      dare: [['Tilly Marsh', 'Paint guns and fireworks, you and me, over the fjord. When a firework comes after you, wait for it. Roll as it arrives, not before.']],
      lost: [['Tilly Marsh', 'Well flown. My sister would have liked you.'], ['Tilly Marsh', 'There is a stunt team down the coast, and the woman who runs it owes me. Go and see Dot Pellerin. Her planes have engines. Try not to scream.']] } }] },
  { name: 'The Flying Circus', where: 'Port Vesper', cls: 1, wits: 0.28, gear: 0.9, intro: [
    ['Dot Pellerin', 'Tilly’s kid! Good. That is a Magpie. It is mostly propeller and it wants to go sideways. Let it.'],
    ['Dot Pellerin', 'You have power now, so you will fly too fast into everything. Learn the brake. The pilots who win are the ones who slow down first.']], events: [
    { id: '2a', mode: 'race', place: 'port', laps: 1, n: 6, name: 'Matinee', line: 'Round the city. Over one block, under the next.', pay: 1150, medals: TOP3 },
    { id: '2b', mode: 'gates', place: 'ember', laps: 1, goal: 22, name: 'Through the Smoke', line: 'Rings up the lava steps and down the cliffs.', pay: 1100, medals: [19, 9, 0.01] },
    { id: '2c', mode: 'knock', place: 'salt', laps: 9, n: 5, name: 'Last One Out', line: 'Every few seconds, last place goes home.', pay: 1250, medals: TOP3 },
    { id: '2d', mode: 'team', place: 'gulch', goal: 10, n: 5, name: 'Three a Side', line: 'You and two of the circus. First team to ten.', pay: 1250, medals: WIN },
    { id: '2e', mode: 'chase', place: 'fjord', laps: 1, n: 1, name: 'Stop That Plane', line: 'Somebody has stolen the takings. Bring them down before they get round the fjord.', pay: 1300, medals: [40, 70, 200] },
    { id: '2x', mode: 'boss', place: 'port', name: 'Dot Pellerin', line: 'And the whole circus with her.', pay: 2600, medals: WIN, boss: { name: 'Dot Pellerin', plane: 'magpie', paint: 'wasp', hp: 5, lives: 3, stages: [{ say: 'Ladies and gentlemen!', volley: 1, rage: 0.3 }, { say: 'Bring on the circus!', volley: 1, mates: 2, rage: 0.4 }, { say: 'And now the finale!', volley: 3, rage: 0.7 }],
      dare: [['Dot Pellerin', 'Sold out tonight! They have all come to see the kid from the gliding club get chased round the harbour.'], ['Dot Pellerin', 'I do not work alone, darling. Nobody in a circus does.']],
      lost: [['Dot Pellerin', 'Ha! They loved it. They loved YOU, which is annoying.'], ['Dot Pellerin', 'You need something that can take a hit. The Harbour Patrol has old warbirds, and Bram Okoro is short of pilots. Tell him I said please.']] } }] },
  { name: 'Old Iron', where: 'The Harbour Patrol', cls: 2, wits: 0.42, gear: 1.4, intro: [
    ['Bram Okoro', 'The Badger is older than both of us. Big engine, real guns, thick skin. Not as thick as you will want it to be.'],
    ['Bram Okoro', 'Smugglers have put radar on the islands, and somebody is paying them. Fly for me, and we will find out who.']], events: [
    { id: '3a', mode: 'armed', place: 'fjord', rev: true, laps: 1, n: 6, name: 'Patrol Race', line: 'The Patrol settles arguments with one lap and live rounds.', pay: 1800, medals: TOP3 },
    { id: '3b', mode: 'strike', place: 'ember', goal: 5, name: 'Blackout', line: 'Five radar sites. Fly low and they cannot fire.', pay: 1800, medals: [120, 65, 0.01] },
    { id: '3c', mode: 'race', place: 'snow', laps: 1, n: 7, name: 'Thin Air', line: 'Over the pass, off the glacier, through the rail tunnel.', pay: 1900, medals: TOP3 },
    { id: '3d', mode: 'low', place: 'port', rev: true, laps: 1, name: 'Street Level', line: 'Follow the smugglers home without showing up on their radar.', pay: 1850, medals: [97, 108, 150] },
    { id: '3e', mode: 'dog', place: 'salt', goal: 5, n: 5, name: 'Salt and Powder', line: 'Their pilots have found you. Five kills.', pay: 2000, medals: TOP3 },
    { id: '3x', mode: 'boss', place: 'ember', name: 'Bram Okoro', line: 'Twenty years off carriers.', pay: 4000, medals: WIN, boss: { name: 'Bram Okoro', plane: 'badger', paint: 'tern', hp: 5, lives: 3, stages: [{ say: 'Guns first. Properly', volley: 1, rage: 0.4 }, { say: 'Armour closed. You will need rockets', volley: 2, armour: true, rage: 0.45 }, { say: 'Right. No more teaching', volley: 3, rage: 0.75 }],
      dare: [['Bram Okoro', 'The money came from Quill Aerodynamics. Sable Quill wants every small airfield on this coast shut, Tilly’s first.'], ['Bram Okoro', 'So you are going to the Low Pass, and you are going to win it. But I only send people who can beat me.']],
      lost: [['Bram Okoro', 'Buy me a drink and tell me how you did that.'], ['Bram Okoro', 'You are ready for jets. Inez Falk runs the school in the mountains. She will be rude to you. It means she is paying attention.']] } }] },
  { name: 'Jet School', where: 'Whitecap', cls: 3, wits: 0.52, gear: 1.6, intro: [
    ['Inez Falk', 'You fly that Finch as if it had a propeller. It is a jet. Everything arrives sooner than you think, corners most of all.'],
    ['Inez Falk', 'Most of my students go home in the first month. I have already filled in your form. I am only missing the date.']], events: [
    { id: '4a', mode: 'race', place: 'salt', rev: true, laps: 1, n: 7, name: 'Flat Out', line: 'Turbines, tow lines, top speed. And then the brakes.', pay: 2700, medals: TOP3 },
    { id: '4b', mode: 'gates', place: 'snow', rev: true, laps: 1, goal: 24, name: 'Needlework', line: 'Tight rings, thin valley, long drops.', pay: 2600, medals: [24, 12, 0.01] },
    { id: '4c', mode: 'armed', place: 'gulch', rev: true, laps: 2, n: 7, name: 'Hot Canyon', line: 'Heavier guns, more boxes, somebody always behind you.', pay: 2900, medals: TOP3 },
    { id: '4d', mode: 'knock', place: 'fjord', laps: 9, n: 7, name: 'Expelled', line: 'Last place packs a bag. Again and again.', pay: 2900, medals: TOP3 },
    { id: '4e', mode: 'dog', place: 'ember', goal: 6, n: 6, name: 'Over the Crater', line: 'Everyone for themselves above the volcano.', pay: 2900, medals: TOP3 },
    { id: '4x', mode: 'boss', place: 'snow', name: 'Inez Falk', line: 'The final exam.', pay: 6000, medals: WIN, boss: { name: 'Inez Falk', plane: 'gannet', paint: 'plum', hp: 5.4, lives: 4, stages: [{ say: 'Begin', volley: 2, rage: 0.5 }, { say: 'Sloppy. Again, with company', volley: 2, mates: 2, rage: 0.5 }, { say: 'Four in a row. Roll late', volley: 4, rage: 0.8 }],
      dare: [['Inez Falk', 'The exam is simple. I fire rockets at you until you stop panicking.'], ['Inez Falk', 'Too early is a fail. Too late is a crater.']],
      lost: [['Inez Falk', 'Pass. Do not smile, you were ragged in the second part.'], ['Inez Falk', 'I have torn up your form. Otto Venn builds real fighters and he needs somebody to fly the Swift. Go on, before I say something kind.']] } }] },
  { name: 'Firebrand', where: 'Venn’s workshop', cls: 4, wits: 0.6, gear: 2, intro: [
    ['Otto Venn', 'I drew the Needle for Sable Quill. Then I was asked to leave. So I drew the Swift, which is what the Needle should have been.'],
    ['Otto Venn', 'Win the Firebrand Series and you are invited to the Low Pass. Quill will try to stop you well before that. I would.']], events: [
    { id: '5a', mode: 'race', place: 'ember', laps: 2, n: 7, name: 'Ring of Fire', line: 'Two laps round a live volcano.', pay: 4200, medals: TOP3 },
    { id: '5b', mode: 'strike', place: 'snow', goal: 4, name: 'Mountain Guns', line: 'Quill has put guns on the pass. Four sites, dug in among the peaks.', pay: 4200, medals: [115, 65, 0.01] },
    { id: '5c', mode: 'chase', place: 'port', laps: 1, n: 1, name: 'Midnight Runner', line: 'A Quill courier has Otto’s drawings. Do not let it leave the city.', pay: 4300, medals: [45, 80, 200] },
    { id: '5d', mode: 'team', place: 'fjord', goal: 16, n: 7, name: 'Four on Four', line: 'Dot, Bram and Inez are with you. First team to sixteen.', pay: 4400, medals: WIN },
    { id: '5e', mode: 'armed', place: 'port', rev: true, laps: 2, n: 7, name: 'Rush Hour', line: 'The city, backwards, with rockets.', pay: 4500, medals: TOP3 },
    { id: '5x', mode: 'boss', place: 'gulch', name: 'Otto Venn', line: 'He knows what every part of your plane can do.', pay: 9000, medals: WIN, boss: { name: 'Otto Venn', plane: 'heron', paint: 'glacier', hp: 5.6, lives: 4, stages: [{ say: 'A small experiment', volley: 2, rage: 0.6 }, { say: 'The armour is new. Rockets, please', volley: 2, armour: true, rage: 0.6 }, { say: 'My assistants would like a turn', volley: 2, mates: 3, rage: 0.6 }, { say: 'Now without the safety limits', volley: 4, rage: 0.9 }],
      dare: [['Otto Venn', 'I have one Manta. I will not give it to somebody who is going to break it.'], ['Otto Venn', 'So. A test, to destruction. Preferably mine.']],
      lost: [['Otto Venn', 'Interesting. I will need to go back to the drawing board.'], ['Otto Venn', 'The Manta is yours. One flat wing, very hard to lock on to. It has never been raced. Quill does not know it exists.']] } }] },
  { name: 'The Low Pass', where: 'The last races of the year', cls: 5, wits: 0.78, gear: 2.6, intro: [
    ['Sable Quill', 'Number 27. I remember that number. She was quick as well.'],
    ['Sable Quill', 'I have bought the ground your little club stands on. The papers go through the morning after the race. Do enjoy it.'],
    ['Tilly Marsh', 'Do not listen to that. You have got this far on your own wings. We are all here. Go and get my sister’s number back.']], events: [
    { id: '6a', mode: 'race', place: 'port', rev: true, laps: 2, n: 7, name: 'Qualifying', line: 'Two laps of the city against the best there are.', pay: 6500, medals: TOP3 },
    { id: '6b', mode: 'gates', place: 'gulch', laps: 1, goal: 28, name: 'Eye of the Needle', line: 'Twenty-eight rings, no room, no mercy.', pay: 6400, medals: [10, 4, 0.01] },
    { id: '6c', mode: 'dog', place: 'fjord', goal: 8, n: 7, name: 'Feeding Frenzy', line: 'Seven of Quill’s pilots. They have been told to stop you.', pay: 6800, medals: TOP3 },
    { id: '6d', mode: 'low', place: 'snow', laps: 1, name: 'Below the Peaks', line: 'Quill’s guns are waiting on the pass. Go under them.', pay: 6600, medals: [77, 86, 120] },
    { id: '6e', mode: 'armed', place: 'snow', rev: true, laps: 2, n: 7, name: 'The Low Pass', line: 'The race itself. Two laps, everything allowed.', pay: 7500, medals: TOP3 },
    { id: '6x', mode: 'boss', place: 'salt', name: 'Sable Quill', line: 'She does not lose. She has not had to learn how.', pay: 30000, medals: WIN, boss: { name: 'Sable Quill', plane: 'needle', paint: 'ink', hp: 5.8, lives: 4, stages: [{ say: 'Nine years. Shall we make it ten?', volley: 2, rage: 0.7 }, { say: 'Get this person out of my sky', volley: 2, mates: 3, rage: 0.7 }, { say: 'Armour. Let us see you scratch it', volley: 3, armour: true, rage: 0.75 }, { say: 'That number is MINE', volley: 5, rage: 1 }],
      dare: [['Sable Quill', 'They are saying the race was close. I do not do close.'], ['Sable Quill', 'Out on the salt, then. No rules, nobody to hide behind. Bring the number.']],
      lost: [['Sable Quill', 'Take the plane. I do not want to look at it.'], ['Tilly Marsh', 'She signed the club back over. She would not look at me, but she signed it.'], ['Tilly Marsh', 'Number 27, Low Pass champion. There is a kid at the gate asking whether we have a spare glider. I told them to talk to you.']] } }] }];
/** `seen`: bits of the story already told. `bank`: money from before the story, paid out with your first jet. `pick`: the plane you like best of each sort. */
export interface Career { rev: number; cash: number; plane: string; own: Record<string, { fit: Fit; paint: string }>; medals: Record<string, number>; best: Record<string, number>; flown: number; kills: number; paints: string[]; num: number; tried: Record<string, number>; seen: string[]; bank: number; pick: Record<number, string> }
export const REV = 2;
export const fresh = (): Career => ({ rev: REV, cash: 300, plane: 'thistle', own: { thistle: { fit: stock(), paint: 'signal' } }, medals: {}, best: {}, flown: 0, kills: 0, paints: ['signal', 'moss', 'tern', 'sand'], num: 27, tried: {}, seen: [], bank: 0, pick: { 0: 'thistle' } });
/** A career from before there was a story starts it from the beginning. The planes, their parts and the paint are kept; the money waits until the first jet, or it would buy everything a glider can have. */
export function renew(old: any): Career { const c = fresh(); if (!old || typeof old !== 'object') return c; if (old.rev === REV) return { ...c, ...old }; for (const [id, o] of Object.entries(old.own ?? {}) as [string, any][]) if (PLANES.some(p => p.id === id)) c.own[id] = { fit: { ...stock(), ...o.fit }, paint: o.paint ?? 'signal' }; c.paints = [...new Set([...c.paints, ...(old.paints ?? [])])]; c.bank = Math.max(0, Math.round(old.cash ?? 0) - 1200); c.flown = old.flown ?? 0; c.kills = old.kills ?? 0; c.num = old.num ?? 27; return c; }
/** 3 for gold, 2 silver, 1 bronze */
export const stars = (c: Career) => Object.values(c.medals).reduce((a, b) => a + b, 0);
export const allEvents = CHAPTERS.flatMap(l => l.events);
export const chapterOf = (id: string) => CHAPTERS.findIndex(l => l.events.some(e => e.id === id));
export const beaten = (c: Career, i: number) => (c.medals[CHAPTERS[i].events[5].id] ?? 0) > 0;
export const unlocked = (c: Career, i: number) => i === 0 || beaten(c, i - 1);
/** the chapter you are in: the last one that is open */
export const chapter = (c: Career) => { let i = 0; while (i < CHAPTERS.length - 1 && unlocked(c, i + 1)) i++; return i; };
/** the boss waits until you have a medal in four of the chapter's five events */
export const bossReady = (c: Career, i: number) => CHAPTERS[i].events.slice(0, 5).filter(e => c.medals[e.id]).length >= 4;
export const open = (c: Career, e: Event) => { const i = chapterOf(e.id); return unlocked(c, i) && (!e.boss || bossReady(c, i)); };
/** what you fly in a chapter: always that chapter's sort of plane, the one you picked last or the best you have */
export const ride = (c: Career, cls: number): string => { const has = PLANES.filter(p => p.cls === cls && c.own[p.id]), p = has.find(q => q.id === c.pick[cls]) ?? has.sort((a, b) => worth(b.id, c.own[b.id].fit) - worth(a.id, c.own[a.id].fit))[0]; return p?.id ?? c.plane; };
export const choose = (c: Career, id: string) => { if (!c.own[id]) return; c.plane = id; c.pick = { ...c.pick, [plane(id).cls]: id }; };
export const mine = (c: Career, name: string, id = c.plane): Entry => ({ name, plane: id, paint: c.own[id].paint, fit: { ...c.own[id].fit }, wits: 1, team: 0, phone: 0 });
const NAMES = ['Ada Rook', 'Milo Trent', 'Pia Lund', 'Dex Hale', 'Joss Wren', 'Kit Adeyemi', 'Rui Castro', 'Nell Frost', 'Hana Mori', 'Gus Tolland', 'Vera Moss', 'Cal Brandt', 'Suri Nair', 'Finn Oakes', 'Lena Voss', 'Theo Marr', 'Zuri Bako', 'Ivo Petrov'];
/** pilots for an empty sky, all in the same sort of plane */
export function field(n: number, wits: number, cls: number, gear: number, seed: number, avoid = 'signal'): Entry[] { const d = new Dice(seed * 77 + 5), names = d.mix([...NAMES]), paints = d.mix(PAINTS.filter(p => p.id !== avoid)), can = PLANES.filter(p => p.cls === Math.min(cls, 4)); if (cls > 4) gear += 0.8; /* there is one Manta and one Needle: everyone else at the top flies a fighter with everything on it */ return Array.from({ length: n }, (_, i) => { const p = d.pick(can), t = n > 1 ? i / (n - 1) : 0.5, fit = stock(), lv = clamp(gear + d.in(-0.5, 0.5), 0, MAX); for (const q of PARTS) fit[q.id] = clamp(Math.round(lv + d.in(-0.6, 0.6)), 0, MAX); return { name: names[i % names.length], plane: p.id, paint: paints[i % paints.length].id, fit, wits: clamp(wits + (0.5 - t) * 0.24, 0, 1), team: 0 }; }); }
/** Seconds on the clock. `top` is how fast the plane flies: a glider needs longer to get round the same rings. */
export const limit = (mode: Mode, goal: number, o: { place: string; laps: number; top: number }): number => { const slow = clamp(206 / o.top, 0.85, 1.7); switch (mode) { case 'gates': return Math.round((place(o.place).len * o.laps) / (o.top * 0.93) - goal * 2 + 20); case 'strike': return Math.round((70 + goal * 19 + (o.place === 'snow' ? 40 : 0)) * slow); case 'dog': case 'team': return Math.round((150 + goal * 8) * slow); case 'duel': return Math.round(210 * slow); case 'boss': return Math.round(300 * slow); default: return 0; } };
export function setup(c: Career, e: Event, name: string): { men: Entry[]; rules: Rules } {
  const i = chapterOf(e.id), L = CHAPTERS[i], me = mine(c, name, ride(c, L.cls)), tried = c.tried[e.id] ?? 0, seed = Math.floor(place(e.place).seed * 13 + i * 101 + tried * 7 + e.id.charCodeAt(1)); let men: Entry[] = [me]; const mean = Object.values(me.fit).reduce((a, b) => a + b, 0) / 6, gap = clamp((mean - L.gear) * 0.05, -0.1, 0.1), ease = -Math.min(0.12, tried * 0.03); // they are a little kinder each time you try again
  if (e.boss) { const B = e.boss; men.push({ name: B.name, plane: B.plane, paint: B.paint, fit: stock(Math.min(MAX, Math.round(L.gear))), wits: clamp(L.wits + 0.12 + ease, 0, 1), team: 1, ace: true }); men.push(...field(Math.max(0, ...B.stages.map(s => s.mates ?? 0)), clamp(L.wits * 0.7 + ease, 0, 1), L.cls, L.gear * 0.4, seed, me.paint).map(m => ({ ...m, team: 1 }))); }
  else if (e.n) men.push(...field(e.n, clamp(L.wits + gap + ease, 0.02, 1), L.cls, L.gear, seed, me.paint)); if (e.mode === 'team') { men.forEach((m, k) => (m.team = k ? +(k > (men.length - 2) / 2) : 0)); if (i === 4) ['Dot Pellerin', 'Bram Okoro', 'Inez Falk'].forEach((n, k) => { men[k + 1].name = n; men[k + 1].paint = CAST[n].paint; }); } if (e.mode === 'chase') men[1].name = i === 1 ? 'Thief' : 'Courier';
  men = men.map(m => ({ ...m })); return { men, rules: { mode: e.mode, laps: e.laps ?? 1, goal: e.goal ?? 0, clock: limit(e.mode, e.goal ?? 0, { place: e.place, laps: e.laps ?? 1, top: kit(me.plane, stock()).top }), seed, ...(e.boss ? { boss: { hp: e.boss.hp * (1 - Math.min(0.25, tried * 0.05)), stages: e.boss.stages, lives: e.boss.lives } } : {}) } };
}
/** a new sort of plane, handed over after a boss */
export interface Promotion { cls: number; plane: string; bank: number }
export interface Result { won: boolean; medal: number; /** what the medal was judged on */ mark: number; place: number; time: number; cash: number; best: boolean; kills: number; unlock: string[]; /** the boss is beaten for the first time */ scene?: Say[]; up?: Promotion }
/** 3, 2, 1 or 0 for how an event went */
export function judge(e: Event, S: Sim): { medal: number; mark: number } {
  const f = S.men[0], [g, s, b] = e.medals, low = (v: number) => (v <= g ? 3 : v <= s ? 2 : v <= b ? 1 : 0), high = (v: number) => (v >= g ? 3 : v >= s ? 2 : v >= b ? 1 : 0);
  switch (e.mode) { case 'race': case 'armed': case 'knock': case 'dog': case 'duel': { const p = e.mode !== 'dog' && e.mode !== 'duel' && !f.done && e.mode !== 'knock' ? 99 : f.place; return { medal: f.kills || e.mode !== 'dog' ? low(p) : 0, mark: p }; } case 'team': return { medal: S.score[0] > S.score[1] ? (S.men.slice(1).every(m => m.team !== 0 || m.kills <= f.kills) ? 3 : 2) : S.score[0] >= (e.goal ?? 10) * 0.7 ? 1 : 0, mark: S.score[0] }; case 'gates': case 'strike': return S.won ? { medal: Math.max(1, high(S.clock)), mark: S.clock } : { medal: 0, mark: 0 }; case 'low': case 'chase': return S.won ? { medal: Math.max(1, low(S.time)), mark: S.time } : { medal: 0, mark: 0 }; case 'boss': return { medal: S.won ? 3 : 0, mark: S.time }; }
}
/** what beating a chapter's boss brings: the next sort of plane, or the last boss's own */
export const PROMO = ['magpie', 'badger', 'finch', 'swift', 'manta', 'needle'];
/** write the result into the career */
export function finish(c: Career, e: Event, S: Sim): Result {
  const { medal, mark } = judge(e, S), f = S.men[0], i = chapterOf(e.id), had = c.medals[e.id] ?? 0, share = [0.12, 0.45, 0.7, 1][medal], again = had >= medal && had > 0 ? 0.4 : 1, perKill = Math.round(e.pay / 60), cash = Math.round((e.pay * share * again + f.kills * perKill) / 10) * 10, unlock: string[] = []; c.cash += cash; c.flown++; c.kills += e.mode === 'gates' ? 0 : f.kills; c.tried[e.id] = medal ? 0 : (c.tried[e.id] ?? 0) + 1; if (medal > had) c.medals[e.id] = medal; if (f.best > 0) { const k = `${e.place}${e.rev ? '-r' : ''}-${CHAPTERS[i].cls}`; if (!c.best[k] || f.best < c.best[k]) c.best[k] = f.best; }
  let up: Promotion | undefined, scene: Say[] | undefined; if (medal && !had && !e.boss && bossReady(c, i) && CHAPTERS[i].events.slice(0, 5).filter(q => c.medals[q.id]).length === 4) unlock.push(`${CHAPTERS[i].events[5].boss!.name} is waiting for you`);
  if (e.boss && medal && !had) { const id = PROMO[i], cls = plane(id).cls; scene = e.boss.lost; c.own[id] ??= { fit: stock(), paint: c.own[ride(c, CHAPTERS[i].cls)].paint }; choose(c, id); up = { cls, plane: id, bank: 0 }; if (cls >= 3 && c.bank) { up.bank = c.bank; c.cash += c.bank; c.bank = 0; } const p = e.boss.paint; if (!c.paints.includes(p)) { c.paints.push(p); unlock.push(`New paint: ${PAINTS.find(q => q.id === p)!.name}`); } }
  return { won: medal === 3 || (['gates', 'strike', 'low', 'chase'].includes(e.mode) && medal > 0), medal, mark, place: f.place, time: f.done || S.time, cash, best: medal > had, kills: f.kills, unlock, scene, up };
}
// ---------------------------------------------------------------- the hangar
/** the sorts of plane you have been promoted to */
export const rank = (c: Career) => CHAPTERS[chapter(c)].cls;
/** Planes that cost money go on sale when you reach their sort. The rest are handed to you. */
export const forSale = (c: Career, id: string) => { const p = plane(id); return p.price > 0 && p.cls <= rank(c); };
export function buyPlane(c: Career, id: string) { const p = plane(id); if (c.own[id] || !forSale(c, id) || c.cash < p.price) return false; c.cash -= p.price; c.own[id] = { fit: stock(), paint: c.own[c.plane].paint }; choose(c, id); return true; }
export function buyPart(c: Career, part: Part) { const o = c.own[c.plane], n = o.fit[part], q = partPrice(c.plane, n); if (n >= MAX || c.cash < q) return false; c.cash -= q; o.fit[part]++; return true; }
/** what a tin of paint costs: pocket money for a glider pilot, more later */
export const paintPrice = (c: Career) => [200, 350, 500, 800, 1200, 1500][rank(c)];
export function buyPaint(c: Career, id: string) { if (!c.paints.includes(id)) { const q = paintPrice(c); if (c.cash < q) return false; c.cash -= q; c.paints.push(id); } c.own[c.plane].paint = id; return true; }
export { CLASSES, kit };
