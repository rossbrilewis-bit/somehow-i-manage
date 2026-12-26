// A game of baseball, one pitch at a time. No graphics, no browser: the picture, the thumbs, the computer players and the other phones all talk to this.
import { field, isHit, runSpeed, type How, type Play } from './field';
import { Rnd } from './num';
import { park, type Park, type ParkId } from './parks';
import { inZone, throwIt, tiredAt, type Arm, type Pitch, type PitchId } from './pitch';
import { LEAD, strike, type Hit, type Hitter, type Swing } from './swing';
export interface Man { name: string; look: string; num: number; hit: Hitter; arm: Arm }
export interface Team { name: string; short: string; kit: string; men: Man[]; /** the pitcher, as a place in men */ ace: number; /** several pitchers take an inning each */ aces?: number[]; /** WiFi: whose thumb each man is on. Missing or -1 is the computer */ phones?: number[]; /** 0 to 1 */ glove: number }
export interface Cfg { park: ParkId; teams: [Team, Team]; innings: number; /** seconds multiplier */ pace: number; seed: number; /** start in the middle of things */ from?: { inning: number; half: 0 | 1; outs: number; bases: [boolean, boolean, boolean]; score: [number, number] }; /** only this half is played, and it ends the game */ one?: boolean; /** home run showdown: this many pitches, nobody runs */ derby?: number; /** a livelier ball, for showdowns */ lively?: boolean; /** stop after this many batters */ batters?: number }
export interface State { inning: number; half: 0 | 1; outs: number; balls: number; strikes: number; bases: [boolean, boolean, boolean]; score: [number, number]; /** who bats next on each side */ up: [number, number]; /** pitches thrown by each side */ thrown: [number, number]; /** runs in each inning */ line: [number[], number[]]; hits: [number, number]; n: number; batters: number; over: boolean; winner: -1 | 0 | 1 }
export type Call = 'ball' | 'strike' | 'whiff' | 'foul' | 'play';
/** Everything one pitch came to. This is what goes over the air. */
export interface Result { n: number; call: Call; swing: Swing | null; play: Play | null }
/** what the score was changed by, for signs and sounds */
export interface News { call: Call; walk: boolean; k: boolean; /** struck out without swinging */ look: boolean; how: How | ''; runs: number; outs: number; side: boolean; /** it ended because ten runs were in */ full?: boolean; over: boolean; bat: 0 | 1 }
export const begin = (c: Cfg): State => { const f = c.from; return { inning: f?.inning ?? 1, half: f?.half ?? 0, outs: f?.outs ?? 0, balls: 0, strikes: 0, bases: [...(f?.bases ?? [false, false, false])] as State['bases'], score: [...(f?.score ?? [0, 0])] as [number, number], up: [0, 0], thrown: [0, 0], line: [[], []], hits: [0, 0], n: 0, batters: 0, over: false, winner: -1 }; };
/** Work out what a swing (or none) at a pitch comes to. */
export function judge(c: Cfg, s: State, p: Pitch, sw: Swing | null): Result {
  const P = park(c.park), bat = c.teams[s.half], who = batter(c, s), seed = (p.seed * 31 + p.n * 977 + (sw ? Math.round(sw.x * 1000) * 7 + Math.round(sw.e * 10000) : 0)) >>> 0; if (!sw) return { n: p.n, call: inZone(p.x, p.y) ? 'strike' : 'ball', swing: null, play: null };
  const h = strike(who.hit, p, sw, (seed % 2147480000) + 1); if (h && c.lively) h.ev *= 1.07; if (!h) return { n: p.n, call: 'whiff', swing: sw, play: null }; void bat; const play = field(P, tidy(h), c.derby ? [false, false, false] : s.bases, c.derby ? 0 : s.outs, { glove: c.teams[1 - s.half].glove, legs: runSpeed(who.hit.speed, P) }); return { n: p.n, call: play.how === 'foul' ? 'foul' : 'play', swing: sw, play };
}
const tidy = (h: Hit): Hit => ({ ev: +h.ev.toFixed(3), la: +h.la.toFixed(3), spray: +h.spray.toFixed(3), q: +h.q.toFixed(3), seed: h.seed });
export const batter = (c: Cfg, s: State) => c.teams[s.half].men[s.up[s.half] % c.teams[s.half].men.length];
/** where the pitcher is in men */
export const aceOf = (t: Team, inning: number) => (t.aces?.length ? t.aces[(inning - 1) % t.aces.length] : t.ace) % t.men.length;
export const pitcher = (c: Cfg, s: State) => { const t = c.teams[1 - s.half]; return t.men[aceOf(t, s.inning)]; };
/** the phone that bats, and the one that pitches, or -1 */
export const seats = (c: Cfg, s: State): [number, number] => { const b = c.teams[s.half], p = c.teams[1 - s.half]; return [b.phones?.[s.up[s.half] % b.men.length] ?? -1, p.phones?.[aceOf(p, s.inning)] ?? -1]; };
export const tired = (c: Cfg, s: State) => (c.derby ? 0 : tiredAt(s.thrown[1 - s.half], pitcher(c, s).arm.stamina));
/** Put a result on the scoreboard. */
export const FULL = 10;
export function score(c: Cfg, s: State, r: Result): News {
  const b = s.half, news: News = { call: r.call, walk: false, k: false, look: false, how: r.play?.how ?? '', runs: 0, outs: 0, side: false, over: false, bat: b }; s.n = r.n; s.thrown[1 - b]++;
  if (c.derby) { if (r.play?.how === 'homer') { s.score[b]++; s.hits[b]++; news.runs = 1; } if (s.n >= c.derby) { s.over = true; news.over = true; } return news; }
  const add = (n: number) => { if (!n) return; news.runs += n; s.score[b] += n; const l = s.line[b]; while (l.length < s.inning) l.push(0); l[s.inning - 1] += n; }, next = () => { s.up[b]++; s.balls = s.strikes = 0; s.batters++; };
  switch (r.call) {
    case 'ball': if (++s.balls >= 4) { news.walk = true; const [x, y, z] = s.bases; if (x && y && z) add(1); s.bases = [true, x || y, (x && y) || z]; next(); } break;
    case 'strike': case 'whiff': if (++s.strikes >= 3) { news.k = true; news.look = r.call === 'strike'; news.outs = 1; next(); } break;
    case 'foul': if (s.strikes < 2) s.strikes++; break;
    case 'play': { const p = r.play!; news.outs = p.outs; add(p.runs); s.bases = [...p.bases]; if (isHit(p.how)) s.hits[b]++; next(); break; }
  }
  s.outs += news.outs; /* two good players could bat all day: ten runs and the sides swap */ const full = s.outs < 3 && !c.one && !c.batters && (s.line[b][s.inning - 1] ?? 0) >= FULL; const last = s.inning >= c.innings, won = b === 1 && last && s.score[1] > s.score[0];
  if (won || (c.batters && s.batters >= c.batters)) { s.over = news.over = true; } else if (s.outs >= 3 || full) { news.full = full;
    const l = s.line[b]; while (l.length < s.inning) l.push(0); news.side = true; s.outs = 0; s.bases = [false, false, false]; s.balls = s.strikes = 0;
    if (c.one) s.over = news.over = true; else if (b === 0) { s.half = 1; if (last && s.score[1] > s.score[0]) s.over = news.over = true; } else if (last && s.score[0] !== s.score[1]) s.over = news.over = true; else { s.half = 0; s.inning++; if (s.inning > c.innings + 5) s.over = news.over = true; }
  }
  if (s.over) s.winner = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1; return news;
}
export interface Order { id: PitchId; x: number; y: number; q: number }
export const make = (c: Cfg, s: State, o: Order, salt = 0): Pitch => { const r = new Rnd(c.seed + (s.n + 1) * 7919 + salt), P = park(c.park); return throwIt(pitcher(c, s).arm, o.id, o.x, o.y, o.q, tired(c, s), P, c.pace, s.n + 1, Math.floor(r.next() * 2e9) + 1); };

export type Phase = 'set' | 'wind' | 'fly' | 'wait' | 'call' | 'play' | 'after' | 'over';
/** seconds from the start of the wind-up to the ball leaving the hand */
export const WIND = 1.15;
export interface Hooks { /** the ball is on its way */ onPitch?: (p: Pitch) => void; onSwing?: (s: Swing) => void; /** the bat has met the ball, or the ball the glove */ onResult?: (r: Result, late: number) => void; onNews?: (n: News, before: State) => void; onPhase?: (p: Phase) => void }
/** Runs a game against the clock. Somebody else decides who throws and who swings, by calling pitch(), swing() and result(). */
export class Match {
  s: State; phase: Phase = 'set'; t = 0; pitchNow: Pitch | null = null; sw: { s: Swing; at: number } | null = null; res: Result | null = null; news: News | null = null; /** the score before the last play */ was: State; hooks: Hooks = {}; /** this phone works out what the swing comes to */ mine = true; /** hurry through a play that is already decided */ hurry = false; private shown = false;
  constructor(public c: Cfg) { this.s = begin(c); this.was = structuredClone(this.s); }
  get park(): Park { return park(this.c.park); }
  get batter() { return batter(this.c, this.s); }
  get pitcher() { return pitcher(this.c, this.s); }
  private to(p: Phase) { this.phase = p; this.t = 0; this.hooks.onPhase?.(p); }
  /** ready for somebody to throw */
  get open() { return this.phase === 'set' && this.t > 0.35; }
  pitch(p: Pitch, delay = 0) { if (this.phase !== 'set' || p.n !== this.s.n + 1) return false; this.pitchNow = p; this.sw = null; this.res = null; this.shown = false; this.to('wind'); this.t = -delay; this.hooks.onPitch?.(p); return true; }
  /** seconds until the ball is at the plate */
  get eta() { const p = this.pitchNow; return !p ? 99 : this.phase === 'wind' ? WIND - this.t + p.T : this.phase === 'fly' ? p.T - this.t : -9; }
  /** the thumb has let go. Before the ball is thrown it means nothing */
  swing(x: number, y: number, big: boolean, e?: number) { if (this.phase !== 'fly' || this.sw || !this.pitchNow) return false; const s: Swing = { e: +(e ?? this.t + LEAD - this.pitchNow.T).toFixed(4), x: +x.toFixed(4), y: +y.toFixed(4), big }; this.sw = { s, at: this.t }; this.hooks.onSwing?.(s); return true; }
  /** what this pitch came to, decided here or on another phone */
  result(r: Result) { if (r.n !== this.s.n + 1 || this.res) return false; this.res = r; if (r.swing && !this.sw) { this.sw = { s: r.swing, at: this.t }; this.hooks.onSwing?.(r.swing); } return true; }
  step(dt: number) {
    if (this.phase === 'over') return; this.t += dt; const p = this.pitchNow;
    switch (this.phase) {
      case 'wind': if (this.t >= WIND) { const o = this.t - WIND; this.to('fly'); this.t = o; } break;
      case 'fly': {
        const T = p!.T; if (this.mine && !this.res) { if (this.sw && this.t >= Math.max(T - 0.02, this.sw.at + 0.02)) this.result(judge(this.c, this.s, p!, this.sw.s)); else if (!this.sw && this.t >= T + 0.13) this.result(judge(this.c, this.s, p!, null)); }
        if (this.t >= T && this.res) { if (this.res.call === 'play' || this.res.call === 'foul') { if (this.sw && this.t < this.sw.at + LEAD * 0.75) break; this.to('play'); } else this.to('call'); this.hooks.onResult?.(this.res, 0); } break;
      }
      case 'play': { const d = this.res!.play!.dur * (this.c.derby ? 0.8 : 1); if (this.t >= d || (this.hurry && this.t > 0.6)) this.book(); break; }
      case 'call': if (this.t >= 0.45) this.book(); break;
      case 'after': { const n = this.news!, w = this.c.derby ? 0.35 : n.side || n.over ? 2.2 : n.call === 'play' || n.k || n.walk ? 1.35 : 0.75; if (this.t >= w || (this.hurry && this.t > 0.25)) { this.hurry = false; this.to(this.s.over ? 'over' : 'set'); } break; }
    }
  }
  private book() { if (this.shown) return; this.shown = true; this.was = structuredClone(this.s); this.news = score(this.c, this.s, this.res!); this.hooks.onNews?.(this.news, this.was); this.to('after'); }
  /** take the scoreboard from the host */
  sync(s: State) { this.s = structuredClone(s); if (s.over && this.phase === 'set') this.to('over'); }
}
