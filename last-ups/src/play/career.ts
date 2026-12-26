// The climb: six leagues, from the backyard to the final. What each event asks for, what it pays, and the story round it.
import { bat, BATS, type SkillId, type Skills } from '../sim/gear';
import { KINDS, type PaceId, PACES, type PitchId } from '../sim/pitch';
import { PARKS } from '../sim/parks';
import type { Cfg, Man, News, State, Team } from '../sim/match';
import { alike, CLUBS, LEVELS, manOf, squad, type Club } from './people';
export type Goal =
  | { k: 'walkoff'; /** runs behind when it starts */ down: number; bases: [boolean, boolean, boolean]; outs: number }
  | { k: 'bases'; batters: number; need: [number, number, number] }
  | { k: 'drive'; /** hit it into the lit part of the field */ balls: number; need: [number, number, number]; zones: [number, number][] }
  | { k: 'derby'; balls: number; rival: string; hers: number }
  | { k: 'hold'; lead: number; bases: [boolean, boolean, boolean]; outs: number }
  | { k: 'ks'; batters: number; need: [number, number, number] }
  | { k: 'game'; innings: number }
  | { k: 'boss'; /** runs needed before three outs */ down: number; bases: [boolean, boolean, boolean]; outs: number };
export interface Event { id: string; lv: number; name: string; ask: string; say: Say[]; goal: Goal; club: number; /** how much better than usual the others are */ more: number; pay: number; boss?: Boss; /** pitches they lean on */ kinds?: PitchId[] }
export interface Say { who: string; text: string }
export interface Boss { name: string; look: string; num: number; line: string }
export interface Chapter { name: string; intro: Say[]; events: Event[]; /** said when the boss is beaten */ out: Say[]; prize: string }
/** the people in the story: name, body, a word about them */
export const CAST: Record<string, { name: string; look: string; role: string }> = {
  nell: { name: 'Nell Okafor', look: 'juno', role: 'Your neighbour. Keeps score, keeps everything.' }, gus: { name: 'Gus Tamati', look: 'kai', role: 'Coach. Drives the bus.' },
  ivo: { name: 'Ivo Brandt', look: 'axel', role: 'Pitcher. Always one league ahead.' }, del: { name: 'Del Marsh', look: 'leo', role: 'Groundsman at Tanner Park.' }, ana: { name: 'Ana Reyes', look: 'mia', role: 'Radio. Never misses a game.' }, you: { name: 'You', look: '', role: '' },
};
const s = (who: string, text: string): Say => ({ who, text }), N: [boolean, boolean, boolean] = [false, false, false], on = (a: 0 | 1, b: 0 | 1, c: 0 | 1): [boolean, boolean, boolean] => [!!a, !!b, !!c];
const LEFT: [number, number][] = [[-45, -12]], RIGHT: [number, number][] = [[12, 45]], MIDDLE: [number, number][] = [[-14, 14]], GAPS: [number, number][] = [[-30, -8], [8, 30]];
type E = Omit<Event, 'id' | 'lv'>;
const RAW: { name: string; prize: string; intro: Say[]; out: Say[]; events: E[] }[] = [
  { name: 'Quarry Lane', prize: 'ash', intro: [s('nell', 'The rule is simple. Over the fence is a home run. Through the kitchen window is you explaining it to my mum.'), s('you', 'Who is on their side?'), s('nell', 'Everybody who did not get picked for ours.')],
    events: [
      { name: 'Over the fence', ask: 'Six batters. Get on base as often as you can.', say: [s('nell', 'Just hit it. We will work out the rest later.')], goal: { k: 'bases', batters: 6, need: [2, 4, 7] }, club: 0, more: 0, pay: 60 },
      { name: 'Last ups', ask: 'One run behind, a runner on second. Win it.', say: [s('nell', 'It is nearly dark and we are losing. You are up last.')], goal: { k: 'walkoff', down: 1, bases: on(0, 1, 0), outs: 1 }, club: 1, more: 0, pay: 80 },
      { name: 'Strike three', ask: 'Your turn to pitch. Strike out as many as you can of six.', say: [s('nell', 'Hold, aim, let go. Same as hitting, only they get to be embarrassed.')], goal: { k: 'ks', batters: 6, need: [1, 2, 3] }, club: 0, more: -0.4, pay: 80 },
      { name: 'Mind the greenhouse', ask: 'Hit it to left, away from the glass.', say: [s('nell', 'The greenhouse is on the right. Hit it left. That means swing a touch early.')], goal: { k: 'drive', balls: 10, need: [2, 4, 6], zones: LEFT }, club: 1, more: 0, pay: 90 },
      { name: 'Lamp-post showdown', ask: 'Home run showdown: twelve pitches each.', say: [s('ivo', 'I will go first, so you know what one looks like.')], goal: { k: 'derby', balls: 12, rival: 'Ivo Brandt', hers: 0 }, club: 2, more: 0, pay: 110 },
      { name: 'Ivo', ask: 'Boss: two behind, two on. Beat Ivo before three outs.', say: [s('ivo', 'I am moving up to the school team on Monday. Try to make it interesting.'), s('nell', 'He throws hard and he throws the same thing twice. Watch for the third one.')], goal: { k: 'boss', down: 2, bases: on(1, 1, 0), outs: 0 }, club: 2, more: 0.6, pay: 200, boss: { name: 'Ivo Brandt', look: 'axel', num: 1, line: 'Fast, and proud of it.' }, kinds: ['fast', 'fast', 'change'] }],
    out: [s('gus', 'I coach at Hollis High. I came about the noise. You should come and make it on a proper field.'), s('nell', 'Take a real bat. That one still has the broom label on it.')] },
  { name: 'Hollis High', prize: 'tin', intro: [s('gus', 'Bus leaves at four. If you are late you are running behind it.'), s('gus', 'They throw a curve here. It looks like a gift until it is on your shoes.')],
    events: [
      { name: 'Tryout', ask: 'Seven batters. Earn as many bases as you can.', say: [s('gus', 'Show me contact first. Muscles can come later.')], goal: { k: 'bases', batters: 7, need: [2, 5, 8] }, club: 0, more: 0, pay: 130 },
      { name: 'Hold the line', ask: 'You are pitching. One run ahead, a runner on first. Get three outs.', say: [s('gus', 'Our pitcher has gone home with a nosebleed. You have an arm, have you not?')], goal: { k: 'hold', lead: 1, bases: on(1, 0, 0), outs: 0 }, club: 1, more: 0, pay: 150 },
      { name: 'The other way', ask: 'Hit it to right field. Let the ball get deep.', say: [s('gus', 'Anybody can pull it. Wait. Then wait a bit more.')], goal: { k: 'drive', balls: 10, need: [2, 4, 6], zones: RIGHT }, club: 0, more: 0, pay: 150 },
      { name: 'Rain coming', ask: 'Two behind, bases loaded, one out. Win it.', say: [s('ana', 'If this one goes to extra innings we will all need a boat.')], goal: { k: 'walkoff', down: 2, bases: on(1, 1, 1), outs: 1 }, club: 1, more: 0, pay: 170 },
      { name: 'One inning', ask: 'A whole game, one inning each way. Bat and pitch.', say: [s('gus', 'You bat, you pitch, you carry the bags.')], goal: { k: 'game', innings: 1 }, club: 2, more: 0, pay: 200 },
      { name: 'Marlow Tech', ask: 'Boss: two behind. Sato has not given up a run all year.', say: [s('gus', 'Sato. Curve, curve, curve. Then a curve.'), s('nell', 'I counted. It drops half a metre. Aim under where it starts.')], goal: { k: 'boss', down: 2, bases: on(0, 1, 0), outs: 0 }, club: 2, more: 0.7, pay: 380, boss: { name: 'Mika Sato', look: 'mia', num: 18, line: 'The best curve in the county.' }, kinds: ['curve', 'curve', 'fast', 'change'] }],
    out: [s('del', 'I look after Tanner Park. Regional side is one short. I told them about you, so do not make me look daft.'), s('ivo', 'You took your time.')] },
  { name: 'Three Rivers', prize: 'hick', intro: [s('del', 'I cut that grass with scissors at the edges. Please do not dig holes in it.'), s('ana', 'Good evening from Tanner Park, where the new name on the card is spelt wrong. We will fix it if it matters.')],
    events: [
      { name: 'Spelt wrong', ask: 'Eight batters. Make them learn the name.', say: [s('ana', 'I am told it is two words. We shall see.')], goal: { k: 'bases', batters: 8, need: [3, 6, 9] }, club: 0, more: 0, pay: 230 },
      { name: 'Seven up', ask: 'Pitch to seven. Strike out as many as you can.', say: [s('del', 'The slider moves better at the far end. Something about the river.')], goal: { k: 'ks', batters: 7, need: [1, 2, 3] }, club: 1, more: 0, pay: 260 },
      { name: 'County showdown', ask: 'Home run showdown: twelve pitches each.', say: [s('ivo', 'Same as the lamp-post. Longer walk to get the ball back.')], goal: { k: 'derby', balls: 12, rival: 'Ivo Brandt', hers: 0 }, club: 2, more: 0, pay: 300 },
      { name: 'Find the gaps', ask: 'Hit it between the outfielders.', say: [s('gus', 'There are three of them and a lot of grass.')], goal: { k: 'drive', balls: 10, need: [2, 4, 6], zones: GAPS }, club: 0, more: 0, pay: 260 },
      { name: 'Two innings', ask: 'A whole game, two innings each way.', say: [s('ana', 'Pike River have won nine in a row. I have a cake on a bet about ten.')], goal: { k: 'game', innings: 2 }, club: 1, more: 0, pay: 380 },
      { name: 'The foundry', ask: 'Boss: two behind, one out. Mercer throws sinkers.', say: [s('del', 'Mercer. Everything he throws ends up in the dirt, and so does everybody who swings at it.'), s('gus', 'Get under it. Lift.')], goal: { k: 'boss', down: 2, bases: on(1, 1, 0), outs: 1 }, club: 2, more: 0.8, pay: 700, boss: { name: 'Cole Mercer', look: 'dre', num: 44, line: 'Sinkers, and a stare.' }, kinds: ['sink', 'sink', 'slide', 'change'] }],
    out: [s('ana', 'Two words, spelt correctly, and a round of applause from me personally.'), s('gus', 'The nationals rang. I said you were busy. Then I rang them back.')] },
  { name: 'Port Ellison', prize: 'comp', intro: [s('gus', 'Look at the wall in right. Seven and a half metres. Built to stop balls landing on ships.'), s('nell', 'I took the train down. I have a new notebook.')],
    events: [
      { name: 'Sea air', ask: 'Eight batters against national pitching.', say: [s('nell', 'Breathe. It is still sixty centimetres of plate.')], goal: { k: 'bases', batters: 8, need: [3, 6, 9] }, club: 0, more: 0, pay: 420 },
      { name: 'Over the wall', ask: 'Two behind, two on, one out. Win it.', say: [s('ana', 'Two behind. The ferries have stopped to watch.')], goal: { k: 'walkoff', down: 2, bases: on(1, 1, 0), outs: 1 }, club: 1, more: -0.3, pay: 480 },
      { name: 'Rail strike', ask: 'You are pitching. Two runs ahead, runners on first and third, one out.', say: [s('gus', 'A ground ball ends this. Keep it low.')], goal: { k: 'hold', lead: 2, bases: on(1, 0, 1), outs: 1 }, club: 1, more: 0, pay: 500 },
      { name: 'Harbour showdown', ask: 'Home run showdown: fifteen pitches each.', say: [s('ivo', 'I have hit two into the water today. Warming up.')], goal: { k: 'derby', balls: 15, rival: 'Ivo Brandt', hers: 0 }, club: 2, more: 0, pay: 560 },
      { name: 'Two innings', ask: 'A whole game, two innings each way.', say: [s('nell', 'Page forty. No pressure, but I am running out of pencil.')], goal: { k: 'game', innings: 2 }, club: 0, more: 0, pay: 650 },
      { name: 'Cobalt Bay', ask: 'Boss: two behind. Lindgren cuts the ball at the last moment.', say: [s('gus', 'Lindgren. It looks straight. It is not. Everybody finds out on the way back to the bench.')], goal: { k: 'boss', down: 2, bases: on(0, 1, 1), outs: 1 }, club: 2, more: 0.7, pay: 1200, boss: { name: 'Theo Lindgren', look: 'theo', num: 27, line: 'The late cutter.' }, kinds: ['cut', 'cut', 'fast', 'curve'] }],
    out: [s('ivo', 'They have signed us both. Same team. Try to keep up.'), s('gus', 'This is where I get off the bus. You drive from here.')] },
  { name: 'The Capital', prize: 'birch', intro: [s('ana', 'Forty thousand people, and I have told all of them how to spell it.'), s('ivo', 'Do not look up at the third deck. Everybody looks up.')],
    events: [
      { name: 'You looked up', ask: 'Nine batters in front of a full house.', say: [s('ivo', 'You looked up.')], goal: { k: 'bases', batters: 9, need: [4, 7, 10] }, club: 0, more: 0, pay: 700 },
      { name: 'Full count', ask: 'Pitch to nine. Strike out as many as you can.', say: [s('gus', 'I am only on the phone. Change speeds. Goodbye.')], goal: { k: 'ks', batters: 9, need: [1, 2, 3] }, club: 1, more: -0.8, pay: 760 },
      { name: 'Straight up the middle', ask: 'Hit it back where it came from.', say: [s('nell', 'On time, every time. That is all the middle is.')], goal: { k: 'drive', balls: 12, need: [3, 5, 7], zones: MIDDLE }, club: 0, more: 0, pay: 760 },
      { name: 'Capital showdown', ask: 'Home run showdown: fifteen pitches each.', say: [s('ivo', 'Loser carries the bags to the final.')], goal: { k: 'derby', balls: 15, rival: 'Ivo Brandt', hers: 0 }, club: 2, more: 0, pay: 860 },
      { name: 'Two innings', ask: 'A whole game, two innings each way.', say: [s('ana', 'Win this and there is one stop left on the line.')], goal: { k: 'game', innings: 2 }, club: 1, more: 0, pay: 1000 },
      { name: 'Meridian', ask: 'Boss: two behind, one out. Vance has three pitches that look like one.', say: [s('ivo', 'Vance taught me. She did not teach me everything.'), s('nell', 'The splitter is the one that starts at your belt. Let it go.')], goal: { k: 'boss', down: 2, bases: on(1, 1, 0), outs: 1 }, club: 2, more: 0.6, pay: 2000, boss: { name: 'Isla Vance', look: 'isla', num: 9, line: 'You will not know until it is too late.' }, kinds: ['fast', 'split', 'split', 'cut', 'curve'] }],
    out: [s('ana', 'One game left. I have run out of adjectives.'), s('gus', 'I found my old bus pass. See you at the Lantern.')] },
  { name: 'The Lantern', prize: 'crown', intro: [s('nell', 'Sixty thousand people. I counted the seats twice.'), s('del', 'I asked to do the grass. They said yes. Mind the edges.'), s('gus', 'Same game as the lane. Hold, aim, let go.')],
    events: [
      { name: 'Under the lights', ask: 'Nine batters. The whole world is watching.', say: [s('ana', 'Good evening, everywhere.')], goal: { k: 'bases', batters: 9, need: [4, 7, 10] }, club: 0, more: 0, pay: 1200 },
      { name: 'One run', ask: 'You are pitching. One ahead, two on, one out.', say: [s('ivo', 'I would do it myself, but you would only complain.')], goal: { k: 'hold', lead: 1, bases: on(1, 1, 0), outs: 1 }, club: 1, more: -2.2, pay: 1300 },
      { name: 'Final showdown', ask: 'Home run showdown: fifteen pitches each.', say: [s('ivo', 'Lamp-post rules.')], goal: { k: 'derby', balls: 15, rival: 'Ivo Brandt', hers: 0 }, club: 2, more: 0, pay: 1500 },
      { name: 'Down to the last', ask: 'Three behind, bases loaded, one out. Win it.', say: [s('ana', 'I have stopped sitting down.')], goal: { k: 'walkoff', down: 3, bases: on(1, 1, 1), outs: 1 }, club: 1, more: -0.4, pay: 1500 },
      { name: 'The semi-final', ask: 'A whole game, three innings each way.', say: [s('gus', 'Nine outs. You have done it in the rain with a broom.')], goal: { k: 'game', innings: 3 }, club: 1, more: 0, pay: 2200 },
      { name: 'Last ups', ask: 'The final: two behind, two on. Zane Quist has never lost.', say: [s('nell', 'Quist throws a knuckleball. There is nothing in the notebook about it. Nobody has ever hit it.'), s('you', 'It is nearly dark and we are losing.'), s('nell', 'And you are up last.')], goal: { k: 'boss', down: 2, bases: on(1, 1, 0), outs: 0 }, club: 2, more: 0.9, pay: 5000, boss: { name: 'Zane Quist', look: 'zane', num: 0, line: 'Nobody has ever hit it.' }, kinds: ['knuckle', 'fast', 'knuckle', 'slide', 'split'] }],
    out: [s('ana', 'I said I had run out of adjectives. It turns out there was one left, and it is loud.'), s('ivo', 'Best of three?'), s('nell', 'My mum says you still owe her a window.')] },
];
export const CHAPTERS: Chapter[] = RAW.map((c, lv) => ({ name: c.name, intro: c.intro, out: c.out, prize: c.prize, events: c.events.map((e, i) => ({ ...e, id: `${lv}${i}`, lv })) }));
export const EVENTS = CHAPTERS.flatMap(c => c.events);
export const event = (id: string) => EVENTS.find(e => e.id === id)!;
export interface Career { rev: number; name: string; look: string; num: number; left: boolean; kit: string; money: number; points: number; skills: Skills; bats: string[]; bat: string; pitches: PitchId[]; /** stars for each event */ stars: Record<string, number>; seen: string[]; stats: { hr: number; hits: number; ks: number; far: number; wins: number; played: number } }
export const REV = 1;
export const newCareer = (): Career => ({ rev: REV, name: 'Rookie', look: 'finn', num: 7, left: false, kit: 'moss', money: 0, points: 2, skills: { power: 1, contact: 1, eye: 1, speed: 1, arm: 1, control: 1, movement: 1, stamina: 1 }, bats: ['broom'], bat: 'broom', pitches: ['fast', 'change'], stars: {}, seen: [], stats: { hr: 0, hits: 0, ks: 0, far: 0, wins: 0, played: 0 } });
export const mend = (c: Partial<Career> | undefined): Career => { const n = newCareer(); return c && c.rev === REV ? { ...n, ...c, skills: { ...n.skills, ...c.skills }, stats: { ...n.stats, ...c.stats } } : n; };
export const isOpen = (c: Career, e: Event) => { const L = CHAPTERS[e.lv].events, i = L.indexOf(e); if (e.lv && !c.stars[CHAPTERS[e.lv - 1].events[5].id]) return false; return e.boss ? L.slice(0, 5).filter(q => c.stars[q.id]).length >= 4 : i < 2 || L.slice(0, i).filter(q => c.stars[q.id]).length >= i - 1; };
export const reached = (c: Career) => { let n = 0; while (n < 5 && c.stars[CHAPTERS[n].events[5].id]) n++; return n; };
export const kitNow = (c: Career, lv: number) => (lv === 0 ? 'tar' : c.kit);
export const MAXS = 10;
/** what the next step in a skill costs, in points */
export const costOf = (v: number) => (v < 4 ? 1 : v < 7 ? 2 : 3);
export const LESSONS: Record<PitchId, number> = { fast: 0, change: 0, curve: 250, slide: 500, sink: 600, cut: 1100, split: 1600, knuckle: 2500 };
export const KIND_IDS = KINDS.map(k => k.id);
export const you = (c: Career): Man => manOf(c.name, c.look, c.num, c.skills, c.bat, c.pitches, c.left);
/** your side: everybody bats as well as you do, because you are the one holding the bat */
export function mySide(c: Career, lv: number, n = 9): Team { const me = you(c), S = squad({ name: 'You', short: 'YOU', kit: kitNow(c, lv) }, lv, 4021 + lv); const men = S.men.slice(0, n).map((m, i) => (i === 0 ? me : { ...m, hit: { ...me.hit, left: m.hit.left } })); return { ...S, name: c.name, short: c.name.slice(0, 4).toUpperCase(), men, ace: 0, glove: Math.min(1, 0.2 + LEVELS[lv].n * 0.08) }; }
export interface Job { cfg: Cfg; /** the side you are on */ side: 0 | 1; event: Event }
/** The game for an event. You are always the home side, so you bat last. */
export function job(c: Career, e: Event, pace: PaceId, seed = 1 + Math.floor(Math.random() * 1e9)): Job {
  const g = e.goal, lv = e.lv, club: Club = CLUBS[lv][e.club], mine = mySide(c, lv), them = squad(club, lv, 900 + lv * 31 + e.club * 7, e.more); if (alike(them.kit, mine.kit)) them.kit = them.kit === 'chalk' ? 'coal' : 'chalk'; const ace = them.men[them.ace];
  if (e.boss) { ace.name = e.boss.name; ace.look = e.boss.look; ace.num = e.boss.num; } if (e.kinds) ace.arm = { ...ace.arm, kinds: e.kinds }; for (let i = 0; i < 8; i++) if (them.men[i].look === ace.look) them.men[i].look = ace.look === 'finn' ? 'kai' : 'finn';
  const cfg: Cfg = { park: PARKS[lv].id, teams: [them, mine], innings: 9, pace: PACES[pace], seed }, last = (down: number, bases: [boolean, boolean, boolean], outs: number) => { cfg.from = { inning: 9, half: 1, outs, bases, score: [down + 3, 3] }; cfg.one = true; };
  switch (g.k) {
    case 'walkoff': case 'boss': last(g.down, g.bases, g.outs); break;
    case 'bases': cfg.from = { inning: 1, half: 1, outs: 0, bases: N, score: [0, 0] }; cfg.batters = g.batters; cfg.innings = 99; break;
    case 'drive': case 'derby': cfg.from = { inning: 1, half: 1, outs: 0, bases: N, score: [0, 0] }; cfg.derby = g.balls; cfg.lively = g.k === 'derby'; ace.arm = { ...ace.arm, arm: ace.arm.arm * 0.75, kinds: ['fast', 'fast', 'change'] }; break;
    case 'hold': cfg.from = { inning: 9, half: 0, outs: g.outs, bases: g.bases, score: [3, 3 + g.lead] }; cfg.one = true; break;
    case 'ks': cfg.from = { inning: 1, half: 0, outs: 0, bases: N, score: [0, 0] }; cfg.batters = g.batters; cfg.innings = 99; break;
    case 'game': cfg.innings = g.innings; break;
  } /* every man on your side is on your thumb, at the plate and on the mound. Without this the computer plays the whole career by itself */ mine.phones = mine.men.map(() => 0); return { cfg, side: 1, event: e };
}
/** Counts towards what the event asks for. */
export class Tally {
  n = 0; hr = 0; hits = 0; ks = 0; far = 0; streak = 0; constructor(public goal: Goal | null, public side: 0 | 1) {}
  take(news: News, play: { how: string; total: number; dist: number; spray: number; fair: boolean } | null) {
    const mine = news.bat === this.side; if (mine && play) { if (play.how === 'homer') { this.hr++; this.streak++; this.far = Math.max(this.far, play.dist); } else this.streak = 0; if (play.total) this.hits++; } else if (mine && news.call !== 'ball') this.streak = 0; if (!mine && news.k) this.ks++;
    const g = this.goal; if (!g) return 0; const was = this.n; if (g.k === 'bases' && mine) this.n += play?.total ?? 0; else if (g.k === 'bases') void 0; if (g.k === 'bases' && mine && news.walk) this.n++; if (g.k === 'ks' && !mine && news.k) this.n++; if (g.k === 'derby' && play?.how === 'homer') this.n++;
    if (g.k === 'drive' && play && play.fair && play.dist > 12 && g.zones.some(z => play.spray >= z[0] && play.spray <= z[1])) this.n++; return this.n - was;
  }
}
/** stars for what was done, 0 to 3 */
export function stars(g: Goal, t: Tally, s: State, me: 0 | 1, rival = 0): number {
  const by = s.score[me] - s.score[1 - me], three = (v: number, n: [number, number, number]) => n.filter(q => v >= q).length;
  switch (g.k) {
    case 'walkoff': case 'boss': return by <= 0 ? 0 : s.outs <= g.outs ? 3 : s.outs === g.outs + 1 ? 2 : 1; case 'bases': case 'ks': case 'drive': return three(t.n, g.need);
    case 'derby': return t.n > rival + 2 ? 3 : t.n > rival ? 2 : t.n === rival && t.n > 0 ? 1 : 0; case 'hold': return by <= 0 ? 0 : by >= g.lead ? 3 : 2; case 'game': return by <= 0 ? 0 : by >= 4 ? 3 : by >= 2 ? 2 : 1;
  }
}
/** nothing more can change the answer, so stop */
export const settled = (g: Goal, s: State, me: 0 | 1) => (g.k === 'walkoff' || g.k === 'boss') && s.score[me] > s.score[1 - me];
/** Ivo is always about as good as somebody who has kept up */
export function rivalScore(lv: number, balls: number, seed: number) { const a = [0.2, 0.2, 0.24, 0.26, 0.3, 0.33][lv]; let n = 0, x = (seed % 9973) + 7; for (let i = 0; i < balls; i++) { x = (x * 48271) % 2147483647; if (x / 2147483647 < a) n++; } return Math.max(2, Math.min(Math.ceil(balls * a) + 1, n)); }
export interface Paid { money: number; points: number; stars: number; was: number; /** the first time this was won */ first: boolean; /** a league finished */ up: Chapter | null; bat: string }
export function pay(c: Career, e: Event, n: number, t: Tally): Paid {
  const was = c.stars[e.id] ?? 0, better = Math.max(0, n - was), first = !was && n > 0, money = n ? Math.round((e.pay * (first ? 1 : 0.35) + e.pay * 0.22 * better + t.hr * 4 * (e.lv + 1)) / 5) * 5 : Math.round((e.pay * 0.12) / 5) * 5, points = (first ? 2 : 0) + better + (first && e.boss ? 2 : 0) + (n && !first && !better ? 0 : 0); c.money += money; c.points += points; if (n > was) c.stars[e.id] = n;
  const S = c.stats; S.hr += t.hr; S.hits += t.hits; S.ks += t.ks; S.far = Math.max(S.far, Math.round(t.far)); S.played++; if (n) S.wins++; let up: Chapter | null = null, b = ''; if (first && e.boss) { up = CHAPTERS[e.lv]; b = up.prize; if (!c.bats.includes(b)) c.bats.push(b); if (bat(b).price >= bat(c.bat).price) c.bat = b; } return { money, points, stars: n, was, first, up, bat: b };
}
export const buySkill = (c: Career, k: SkillId) => { const v = c.skills[k]; if (v >= MAXS || c.points < costOf(v)) return false; c.points -= costOf(v); c.skills[k] = v + 1; return true; };
export const total = (c: Career) => Object.values(c.stars).reduce((a, b) => a + b, 0);
export { BATS };
