// Turns a choice in a menu into a game to play.
import type { GameCfg } from '../app/game';
import type { Pick, Setup, Start } from '../net/room';
import { flat, bat } from '../sim/gear';
import type { Man, Team } from '../sim/match';
import { KINDS, PACES, type PaceId } from '../sim/pitch';
import { PARKS, type ParkId } from '../sim/parks';
import { job, mySide, you, type Career, type Event } from './career';
import { alike, CLUBS, LEVELS, manOf, squad } from './people';
export const HARD: [string, string, number, number][] = [['Easy', 'They miss a lot', -1.6, -0.2], ['Fair', 'About your size', 0, 0], ['Hard', 'They punish mistakes', 1.6, 0.16], ['Unfair', 'You were warned', 3, 0.3]];
const rnd = () => 1 + Math.floor(Math.random() * 1e9), lvOf = (p: string) => Math.max(0, PARKS.findIndex(q => q.id === p));
export function careerGame(c: Career, e: Event, pace: PaceId): GameCfg { const j = job(c, e, pace), w = LEVELS[e.lv].wits; return { kind: 'career', m: j.cfg, side: j.side, phone: 0, title: e.name, sub: e.ask, wits: [w, w], event: e }; }
const quickly = (c: Career, park: string, level: number): { lv: number; mine: Team; them: Team } => { const lv = lvOf(park), n = LEVELS[lv].n + HARD[level][2], mine = mySide({ ...c, skills: up(c, LEVELS[lv].n) }, lv), them = squad(CLUBS[lv][rnd() % 3], lv, rnd(), n - LEVELS[lv].n); if (alike(them.kit, mine.kit)) them.kit = them.kit === 'chalk' ? 'coal' : 'chalk'; return { lv, mine, them }; };
/** outside the career nobody is worse than the league they are playing in */
const up = (c: Career, n: number) => { const s = { ...c.skills }; for (const k of Object.keys(s) as (keyof typeof s)[]) s[k] = Math.max(s[k], Math.round(n)); return s; };
export function quickGame(c: Career, o: { park: string; innings: number; level: number; pace: PaceId; bat: string }): GameCfg { const { mine, them, lv } = quickly({ ...c, bat: o.bat }, o.park, o.level), w = Math.min(1, Math.max(0.05, LEVELS[lv].wits + HARD[o.level][3])); all(mine, 0); return { kind: 'quick', m: { park: o.park as ParkId, teams: [them, mine], innings: o.innings, pace: PACES[o.pace], seed: rnd() }, side: 1, phone: 0, title: PARKS[lv].name, sub: `${o.innings} ${o.innings === 1 ? 'inning' : 'innings'} against ${them.name}`, wits: [w, w] }; }
const all = (t: Team, id: number) => { t.phones = t.men.map(() => id); };
export function derbyGame(c: Career, o: { park: string; balls: number; level: number; pace: PaceId; bat: string }, cage = false): GameCfg {
  const { mine, them, lv } = quickly({ ...c, bat: o.bat }, o.park, 1), seed = rnd(); easy(them); all(mine, 0); let hr = 0; const share = [0.16, 0.27, 0.4, 0.55][o.level]; for (let i = 0, x = seed % 9973 + 7; i < o.balls; i++) { x = (x * 48271) % 2147483647; if (x / 2147483647 < share) hr++; } return { kind: cage ? 'cage' : 'derby', m: { park: o.park as ParkId, teams: [them, mine], innings: 1, pace: PACES[o.pace], seed, derby: cage ? 9999 : o.balls, lively: !cage, from: { inning: 1, half: 1, outs: 0, bases: [false, false, false], score: [0, 0] } }, side: 1, phone: 0, title: cage ? 'Batting practice' : 'Home run showdown', sub: cage ? 'As many pitches as you like' : `${o.balls} pitches at ${PARKS[lv].name}`, wits: [0.5, 0.5], rival: cage ? undefined : { name: ['Nell', 'Gus', 'Ivo', 'Quist'][o.level], hr: Math.max(1, hr) } };
}
/** a pitcher who wants it to be hit */
const easy = (t: Team) => { const a = t.men[t.ace]; a.arm = { ...a.arm, arm: a.arm.arm * 0.75, kinds: ['fast', 'fast', 'change'] }; };
export function lesson(c: Career): GameCfg { const g = derbyGame(c, { park: 'yard', balls: 60, level: 0, pace: 'easy', bat: 'ash' }, true); for (const t of g.m.teams) for (const m of t.men) m.arm = { ...m.arm, arm: 0, control: 10, kinds: ['fast'] }; g.m.pace = 2.1; return { ...g, kind: 'lesson', title: 'First swings', sub: 'Quarry Lane, about teatime' }; }
/** what this player takes into a WiFi room */
export const pickOf = (c: Career, name: string, team: number): Pick => ({ name, look: c.look, num: c.num, left: c.left, bat: c.bat, skills: c.skills, kinds: c.pitches, team });
/** the host's plan for a WiFi game, sent whole to every phone */
export function wifiGame(all_: (Pick & { id: number })[], s: Setup): Omit<Start, 't'> {
  const lv = lvOf(s.park), seed = rnd(), names = all_.map(a => ({ id: a.id, name: a.name })), five = (a: Pick): Man => { const k = s.fair ? flat(5) : a.skills, m = manOf(a.name, a.look, a.num, k, s.fair ? 'maple' : a.bat, s.fair ? KINDS.filter(q => q.id !== 'knuckle').slice(0, 5).map(q => q.id) : a.kinds, a.left); return m; };
  const side = (t: 0 | 1): Team => { const p = all_.filter(a => a.team === t), T = squad({ name: t ? 'Home side' : 'Visitors', short: t ? 'HOME' : 'AWAY', kit: t ? 'moss' : 'gold' }, Math.max(2, lv), seed % 9000 + t, s.level - 2); if (!p.length) { T.name = 'Computer'; T.short = 'CPU'; return T; } if (p.length === 1) { T.name = p[0].name; T.short = p[0].name.slice(0, 5).toUpperCase(); } const men = T.men.map((m, i) => (i < p.length ? five(p[i]) : { ...m, hit: { ...five(p[i % p.length]).hit, left: m.hit.left } })); return { ...T, men, ace: 0, aces: p.map((_, i) => i), phones: men.map((_, i) => p[i % p.length].id), glove: 0.5 }; };
  if (s.mode === 'derby') { const T = squad(CLUBS[lv][1], lv, seed % 9000), mine = side(1); easy(T); if (alike(T.kit, mine.kit)) T.kit = 'chalk'; T.phones = undefined; mine.phones = mine.men.map(() => 0); mine.aces = undefined; return { mode: 'derby', names, wits: 0.5, m: { park: s.park, teams: [T, mine], innings: 1, pace: PACES[s.pace], seed, derby: s.balls, lively: true, from: { inning: 1, half: 1, outs: 0, bases: [false, false, false], score: [0, 0] } } }; }
  return { mode: 'duel', names, wits: [0.2, 0.35, 0.5, 0.75][s.level] ?? 0.5, m: { park: s.park, teams: [side(0), side(1)], innings: s.innings, pace: PACES[s.pace], seed } };
}
/** and what each phone makes of it. In a showdown everybody sees themselves at the plate */
export function wifiCfg(s: Start, id: number, me: Pick, fairPlay: boolean): GameCfg {
  const m = structuredClone(s.m); if (s.mode === 'derby') { const B = m.teams[1]; B.men[0] = { ...B.men[0], ...manOf(me.name, me.look, me.num, fairPlay ? flat(5) : me.skills, fairPlay ? 'maple' : me.bat, ['fast'], me.left) }; } const mine = m.teams[0].phones?.includes(id) ? 0 : 1; return { kind: s.mode === 'derby' ? 'wifiderby' : 'wifi', m, side: s.mode === 'derby' ? 1 : mine, phone: id, title: s.mode === 'derby' ? 'Home run showdown' : 'Pitch v hit', sub: s.mode === 'derby' ? `${m.derby} pitches each` : `${m.teams[0].name} against ${m.teams[1].name}`, wits: [s.wits, s.wits], names: s.mode === 'derby' ? s.names : s.names };
}
void bat; void you;
