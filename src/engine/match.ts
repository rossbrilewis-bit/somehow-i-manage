// Minute-by-minute match engine. Used for every match in the world (quietly for AI games,
// with commentary for the user's games) so stats, ratings, fatigue and injuries are consistent.
import { A, Fixture, H, Player, Pos, Tactic } from './types';
import { FORMATIONS, ratingAt, Slot, abilityAt } from './positions';
import { chance, gauss, rand, rint, weightedPick, pick } from './rng';
import { clamp, shortName, W } from './util';
import { condFactor } from './team';
import { buildScene, sceneKind, type Actor, type Scene } from './chance';

export interface TeamIn {
  club: number; xi: number[]; bench: number[]; tactic: Tactic; fam: number; chem: number;
  ai: boolean; pens?: number; fk?: number; corners?: number; isNat?: string; name: string; short: string; col: [string, string];
}
export type EvKind = 'goal' | 'chance' | 'save' | 'miss' | 'yellow' | 'red' | 'inj' | 'sub' | 'info' | 'pen' | 'whistle' | 'tactic' | 'corner' | 'foul';
export interface MEvent { min: string; side: 0 | 1 | -1; kind: EvKind; text: string; pid?: number; big?: boolean }

export interface MPlayer {
  p: Player; id: number; side: 0 | 1; slot: number; pos: Pos; x: number; y: number;
  base: number; eff: number; cond: number; startCond: number; form: number;
  rating: number; gls: number; ast: number; sh: number; sot: number; kp: number; tk: number; fo: number; sv: number; yc: number; rc: boolean;
  mins: number; onAt: number; offAt: number; on: boolean; injured?: { name: string; days: number }; xg: number; started: boolean;
}
export interface MStats { poss: number; shots: number; sot: number; xg: number; corners: number; fouls: number; yc: number; rc: number; bigCh: number; offs: number }
interface TState {
  t: TeamIn; on: MPlayer[]; all: MPlayer[]; bench: number[]; subs: number; windows: number; maxSubs: number; slots: Slot[];
  att: number; mid: number; def: number; gk: number; pace: number; defPace: number; aerA: number; aerD: number; wide: number; lon: number; agg: number;
  st: MStats; possTicks: number; lastSubMin: number;
}

const XG_SCALE = 0.8;
const BASE_XG: Record<string, number> = { through: 0.24, cross: 0.085, cutback: 0.2, long: 0.035, setpiece: 0.075, scramble: 0.12, counter: 0.26, dfk: 0.065, pen: 0.76 };

// Reference sums so that units ≈ average rating for a typical shape
const W_DEF = (y: number) => clamp((62 - y) / 40, 0, 1.1);
const W_ATT = (y: number, x: number) => clamp((y - 30) / 50, 0, 1.1) + (x < 25 || x > 75 ? 0.05 : 0);
const W_MID = (y: number) => Math.max(0, 1 - Math.abs(y - 50) / 30);
let REF = { def: 1, mid: 1, att: 1 };
(() => {
  let d = 0, m = 0, a = 0, n = 0;
  for (const name of ['4-4-2', '4-3-3', '4-2-3-1', '4-1-4-1', '3-5-2', '4-4-2 Diamond', '5-3-2']) {
    const f = FORMATIONS[name];
    for (const s of f) { if (s.pos === 'GK') continue; d += W_DEF(s.y); m += W_MID(s.y); a += W_ATT(s.y, s.x); }
    n++;
  }
  REF = { def: d / n, mid: m / n, att: a / n };
})();

const INJURIES: [string, number, number, number][] = [
  ['Knock', 2, 6, 30], ['Bruised ankle', 5, 12, 15], ['Hamstring strain', 14, 35, 15], ['Calf strain', 10, 28, 10], ['Groin strain', 10, 24, 8],
  ['Twisted knee', 7, 21, 6], ['Ankle ligament damage', 21, 60, 6], ['Concussion', 7, 14, 3], ['Broken foot', 42, 84, 2], ['Knee ligament strain', 35, 70, 2],
  ['Torn ACL', 180, 280, 1.5], ['Broken leg', 120, 200, 0.5], ['Ruptured Achilles', 180, 300, 0.5], ['Thigh strain', 7, 18, 8], ['Back spasms', 3, 10, 6],
];
/** medical: the club's medical facilities, 1-10. */
export function rollInjury(medical = 5): { name: string; days: number } {
  const t = weightedPick(INJURIES, i => i[3]);
  const days = Math.round(rint(t[1], t[2]) * (1.1 - medical * 0.03));
  return { name: t[0], days: Math.max(1, days) };
}

const at = (mp: MPlayer, k: keyof typeof A) => mp.p.a[A[k]];

/** A playable attacking moment handed to the user (see chance.ts). */
export interface PendingMoment { side: 0 | 1; type: string; minute: number; ids: number[]; ratio: number; poss: number }
export interface MomentResult {
  kind: 'goal' | 'saved' | 'wide' | 'over' | 'post' | 'blocked' | 'lost' | 'auto';
  shooter?: number; assister?: number; xg?: number; header?: boolean; passes?: number;
  why?: 'cut' | 'tackled' | 'wild' | 'misplaced' | 'time';
}

export interface MatchOpts { needWinner?: boolean; firstLeg?: [number, number]; neutral?: boolean; importance?: number; verbose?: boolean; maxSubs?: number; userSide?: -1 | 0 | 1; autoSubsUser?: boolean }

export class Match {
  fx: Fixture; T: [TState, TState]; events: MEvent[] = []; score: [number, number] = [0, 0];
  phase = 1; pm = 0; extra = 0; stoppage: number[]; done = false; halfBreak = false;
  opts: MatchOpts; et = false; pens?: [number, number]; momentum: number[] = [];
  scorers: [number, number, number][] = [];
  /** Playable moments for one side: minutes from which the next natural attack is handed over. */
  moments?: { side: 0 | 1; due: number[]; total: number; played: number; goals: number; debt?: number };
  pending?: PendingMoment;
  constructor(fx: Fixture, h: TeamIn, a: TeamIn, opts: MatchOpts = {}) {
    this.fx = fx; this.opts = opts;
    this.T = [this.mkTeam(h, 0), this.mkTeam(a, 1)];
    this.stoppage = [rint(1, 4), rint(2, 6), rint(0, 2), rint(1, 3)];
    this.recalc(0); this.recalc(1);
  }
  get minute(): number { return (this.phase === 1 ? 0 : this.phase === 2 ? 45 : this.phase === 3 ? 90 : 105) + this.pm; }
  get clock(): string {
    const base = this.phase === 1 ? 45 : this.phase === 2 ? 90 : this.phase === 3 ? 105 : 120;
    const m = this.minute;
    return m > base ? `${base}+${m - base}` : `${m}`;
  }
  private mkTeam(t: TeamIn, side: 0 | 1): TState {
    const slots = FORMATIONS[t.tactic.formation] ?? FORMATIONS['4-4-2'];
    const ts: TState = {
      t, on: [], all: [], bench: t.bench.slice(), subs: 0, windows: 0, maxSubs: this.opts.maxSubs ?? 5, slots,
      att: 0, mid: 0, def: 0, gk: 0, pace: 0, defPace: 0, aerA: 0, aerD: 0, wide: 0, lon: 0, agg: 0,
      st: { poss: 50, shots: 0, sot: 0, xg: 0, corners: 0, fouls: 0, yc: 0, rc: 0, bigCh: 0, offs: 0 }, possTicks: 0, lastSubMin: -10,
    };
    t.xi.forEach((id, i) => {
      const p = W.g.players[id];
      if (!p) return;
      const mp = this.mkPlayer(p, side, i, slots[i], 0);
      mp.started = true;
      ts.on.push(mp); ts.all.push(mp);
    });
    return ts;
  }
  private mkPlayer(p: Player, side: 0 | 1, slot: number, s: Slot, minute: number): MPlayer {
    const cons = p.h[H.consistency] / 99;
    let form = 1 + gauss(0, 0.035 + 0.045 * (1 - cons));
    const imp = this.opts.importance ?? 0.3;
    if (imp > 0.6) form += (p.h[H.bigMatch] - 50) / 1000 * (imp * 1.6) + (p.h[H.pressure] - 50) / 2000;
    const morale = 0.94 + 0.12 * (p.morale / 100);
    form *= morale * (0.93 + 0.07 * (p.sharp / 100));
    if (p.loan || p.joined > W.g.day - 30) form *= 0.98 + 0.02 * (p.h[H.adaptability] / 99);
    const mp: MPlayer = {
      p, id: p.id, side, slot, pos: s.pos, x: s.x, y: s.y, base: ratingAt(p, s.pos), eff: 0, cond: p.cond, startCond: p.cond, form,
      rating: 6.0, gls: 0, ast: 0, sh: 0, sot: 0, kp: 0, tk: 0, fo: 0, sv: 0, yc: 0, rc: false, mins: 0, onAt: minute, offAt: -1, on: true, xg: 0, started: false,
    };
    return mp;
  }

  /** Recompute team units from the players on the pitch. */
  recalc(side: 0 | 1) {
    const ts = this.T[side];
    const t = ts.t.tactic;
    const teamMult = (0.94 + 0.06 * (ts.t.fam / 100)) * (0.95 + 0.06 * (ts.t.chem / 100));
    let def = 0, mid = 0, att = 0, sd = 0, sm = 0, sa = 0, gk = 0, pace = 0, pw = 0, dpace = 0, dw = 0, aerA = 0, aw = 0, aerD = 0, adw = 0, wide = 0, lon = 0, agg = 0, n = 0;
    for (const mp of ts.on) {
      const r = mp.base * condFactor(mp.cond) * mp.form * teamMult;
      mp.eff = r;
      agg += at(mp, 'agg'); n++;
      if (mp.pos === 'GK') { gk = r; continue; }
      const wd = W_DEF(mp.y), wm = W_MID(mp.y), wa = W_ATT(mp.y, mp.x);
      def += wd * r; mid += wm * r; att += wa * r; sd += wd; sm += wm; sa += wa;
      const sp = (at(mp, 'pac') + at(mp, 'acc')) / 2 * condFactor(mp.cond);
      pace += sp * wa; pw += wa; dpace += sp * wd; dw += wd;
      const air = (at(mp, 'hea') + at(mp, 'jum') + at(mp, 'str')) / 3;
      aerA += air * wa; aw += wa; aerD += air * wd; adw += wd;
      if (mp.x < 25 || mp.x > 75) wide += (at(mp, 'cro') + at(mp, 'dri')) / 2 * (wa + 0.3);
      lon += at(mp, 'lon') * wm;
    }
    if (!ts.on.some(m => m.pos === 'GK')) gk = 25;
    const m = t.mentality - 2;
    // weighted average quality x a gentle "numbers in that line" factor
    const unit = (sum: number, w: number, ref: number) => (w > 0 ? sum / w : 30) * Math.pow(Math.max(0.2, w) / ref, 0.35);
    ts.def = unit(def, sd, REF.def) * (1 - m * 0.035) * (1 + (t.line - 1) * 0.01);
    ts.mid = unit(mid, sm, REF.mid) * (1 + (t.press - 1) * 0.02) * (1 + (1 - t.passing) * 0.015);
    ts.att = unit(att, sa, REF.att) * (1 + m * 0.04) * (1 + (t.passing - 1) * 0.01);
    if (!this.opts.neutral && side === 0) { ts.mid *= 1.035; ts.att *= 1.03; }
    ts.gk = gk; ts.pace = pw ? pace / pw : 60; ts.defPace = dw ? dpace / dw : 60;
    ts.aerA = aw ? aerA / aw : 60; ts.aerD = adw ? aerD / adw : 60; ts.wide = wide; ts.lon = lon; ts.agg = n ? agg / n : 50;
  }

  private ev(side: 0 | 1 | -1, kind: EvKind, text: string, pid?: number, big?: boolean) {
    if (this.opts.verbose || kind === 'goal' || kind === 'red' || kind === 'inj' || kind === 'sub') this.events.push({ min: this.clock, side, kind, text, pid, big });
  }

  /** Advance one minute. Returns false when the match is over. */
  step(): boolean {
    if (this.done) return false;
    if (this.pending) this.resolveMoment({ kind: 'auto' });   // skipped or fast-forwarded: play it out normally
    this.halfBreak = false;
    this.pm++;
    const len = this.phase <= 2 ? 45 : 15;
    if (this.pm > len + this.stoppage[this.phase - 1]) return this.endPhase();
    if (this.pm === len + 1 && this.stoppage[this.phase - 1] > 0 && this.opts.verbose) this.ev(-1, 'info', `${this.stoppage[this.phase - 1]} minute${this.stoppage[this.phase - 1] > 1 ? 's' : ''} of added time.`);
    if (this.minute === 1 && this.phase === 1) this.ev(-1, 'whistle', 'Kick-off!');
    this.tick();
    return !this.done;
  }

  private endPhase(): boolean {
    this.pm = 0;
    const [h, a] = this.score;
    if (this.phase === 1) {
      this.phase = 2; this.halfBreak = true;
      this.ev(-1, 'whistle', `Half-time: ${this.T[0].t.short} ${h}-${a} ${this.T[1].t.short}`);
      for (const ts of this.T) for (const mp of ts.on) mp.cond = Math.min(100, mp.cond + 3);
      for (const s of [0, 1] as const) if (this.isAI(s)) this.aiTalk(s, true);
      return true;
    }
    if (this.phase === 2 || this.phase === 4) {
      if (this.phase === 2 && this.opts.needWinner && this.tied()) {
        this.phase = 3; this.et = true; this.halfBreak = true;
        for (const ts of this.T) ts.maxSubs += 1;
        this.ev(-1, 'whistle', 'Full-time — level, so we go to extra time.');
        return true;
      }
      if (this.phase === 4 && this.tied()) this.shootout();
      return this.finish();
    }
    if (this.phase === 3) { this.phase = 4; this.halfBreak = true; this.ev(-1, 'whistle', 'End of the first period of extra time.'); return true; }
    return true;
  }
  private tied(): boolean {
    const [h, a] = this.score;
    if (this.opts.firstLeg) {
      // firstLeg given from this fixture's home perspective: [homeGoalsInLeg1, awayGoalsInLeg1]
      return h + this.opts.firstLeg[0] === a + this.opts.firstLeg[1];
    }
    return h === a;
  }
  private finish(): boolean {
    this.done = true;
    const [h, a] = this.score;
    this.ev(-1, 'whistle', `Full-time: ${this.T[0].t.name} ${h}-${a} ${this.T[1].t.name}${this.pens ? ` (${this.pens[0]}-${this.pens[1]} on penalties)` : ''}`);
    return false;
  }
  isAI(side: 0 | 1): boolean { return this.T[side].t.ai || (this.opts.userSide === side && !!this.opts.autoSubsUser); }

  private tick() {
    const m = this.minute;
    const [T0, T1] = this.T;
    // possession
    let k0 = Math.pow(T0.mid, 4), k1 = Math.pow(T1.mid, 4);
    const tilt = (s: TState) => (1 - s.t.tactic.passing) * 0.03 + (s.t.tactic.counter ? -0.04 : 0);
    let p0 = k0 / (k0 + k1) + tilt(T0) - tilt(T1);
    p0 = clamp(p0, 0.22, 0.78);
    T0.possTicks += p0; T1.possTicks += 1 - p0;
    const mins = this.minutesPlayed();
    T0.st.poss = Math.round(T0.possTicks / mins * 100); T1.st.poss = 100 - T0.st.poss;
    this.momentum.push(p0);
    if (this.momentum.length > 12) this.momentum.shift();
    // fatigue
    for (const ts of this.T) {
      const t = ts.t.tactic;
      const inten = 1 + 0.08 * t.press + 0.05 * (t.tempo - 1) + (t.mentality - 2) * 0.03;
      for (const mp of ts.on) {
        const sta = at(mp, 'sta');
        const drop = (0.42 - sta * 0.003) * inten * (mp.pos === 'GK' ? 0.25 : 1) * (this.phase >= 3 ? 1.2 : 1);
        mp.cond = Math.max(15, mp.cond - drop);
        mp.mins++;
      }
    }
    if (m % 5 === 0) { this.recalc(0); this.recalc(1); }
    // game state
    const diff = this.score[0] - this.score[1];
    for (const s of [0, 1] as const) {
      const me = this.T[s], op = this.T[1 - s];
      const poss = s === 0 ? p0 : 1 - p0;
      const ratio = me.att / Math.max(20, op.def);
      let rate = 0.1 * Math.pow(poss / 0.5, 0.6) * Math.pow(ratio, 2.0) * (0.92 + 0.08 * me.t.tactic.tempo);
      const myDiff = s === 0 ? diff : -diff;
      if (m > 70 && myDiff < 0) rate *= 1.2;
      if (myDiff > 0 && me.t.tactic.timeWaste) rate *= 0.9;
      if (myDiff > 0 && op.t.tactic.timeWaste) rate *= 0.95;
      if (me.t.tactic.counter && poss < 0.47) rate *= 1.12;
      if (me.on.length < 11) rate *= 0.85; if (op.on.length < 11) rate *= 1.15;
      rate = clamp(rate, 0.01, 0.45);
      // a promised moment that no natural chance has picked up: make the chance happen
      const M = this.moments;
      if (M && M.side === s && !this.pending && M.due.length && (m >= M.due[0] + 8 || m >= 88) && this.offerMoment(s, ratio, poss, true)) { M.debt = (M.debt ?? 0) + 1; continue; }
      if (rand() < rate) {
        // a forced moment already used up this chance (it was brought forward), so skip it
        if (M && M.side === s && M.debt) { M.debt--; continue; }
        if (!this.offerMoment(s, ratio, poss)) this.shot(s, ratio, poss);
      }
      else if (rand() < 0.0014 * ratio * 2 * poss) this.penalty(s);
      else if (rand() < 0.05 * poss * ratio) { me.st.corners++; if (this.opts.verbose && chance(0.25)) this.ev(s, 'corner', `Corner to ${me.t.short}.`); }
      // fouls by s's opponents while s attacks
      const fr = 0.12 * (op.agg / 60) * (1 + 0.15 * (op.t.tactic.press - 1)) * Math.sqrt(poss * 2);
      if (rand() < fr) this.foul((1 - s) as 0 | 1);
      // defensive actions → ratings
      if (rand() < 0.35) {
        const d = weightedPick(op.on, x => W_DEF(x.y) * (at(x, 'tck') + at(x, 'ant') + at(x, 'pos')) / 3 + 1);
        if (d) { d.tk++; d.rating += 0.035 * (d.eff / 70); }
      }
      if (rand() < 0.2) {
        const c = weightedPick(me.on, x => W_MID(x.y) * (at(x, 'pas') + at(x, 'vis') + at(x, 'dec')) / 3 + 1);
        if (c) c.rating += 0.03 * (c.eff / 70);
      }
    }
    // injuries
    for (const ts of this.T) for (const mp of ts.on.slice()) {
      const r = 0.000065 * (0.5 + mp.p.h[H.injuryProne] / 66) * (mp.cond < 60 ? 1.8 : 1) * (mp.cond < 45 ? 1.5 : 1);
      if (rand() < r) this.injure(mp);
    }
    // AI substitutions / adjustments
    for (const s of [0, 1] as const) if (this.isAI(s)) this.aiManage(s);
  }
  minutesPlayed(): number { return Math.max(1, this.T[0].possTicks + this.T[1].possTicks); }

  private pickShooter(ts: TState, type: string): MPlayer | undefined {
    const on = ts.on.filter(p => p.pos !== 'GK');
    if (!on.length) return undefined;
    return weightedPick(on, mp => {
      const y = mp.y, cen = Math.abs(mp.x - 50) < 25;
      switch (type) {
        case 'through': case 'counter': return Math.pow(W_ATT(y, mp.x), 2) * (at(mp, 'otb') + at(mp, 'acc') + at(mp, 'fin')) / 3 + 0.5;
        case 'cross': case 'setpiece': return (type === 'setpiece' ? (y < 30 ? 2.5 : W_ATT(y, mp.x) + 0.6) : (cen ? 1.4 : 0.35) * W_ATT(y, mp.x)) * Math.pow((at(mp, 'hea') + at(mp, 'jum')) / 120, 2) + 0.05;
        case 'long': return (W_MID(y) + W_ATT(y, mp.x) * 0.6) * Math.pow(at(mp, 'lon') / 60, 3) + 0.05;
        case 'cutback': return (cen ? 1.2 : 0.4) * W_ATT(y, mp.x) * at(mp, 'otb') / 60 + 0.1;
        default: return W_ATT(y, mp.x) + 0.3;
      }
    });
  }
  private pickAssister(ts: TState, shooter: MPlayer, type: string): MPlayer | undefined {
    const on = ts.on.filter(p => p !== shooter);
    if (!on.length) return undefined;
    return weightedPick(on, mp => {
      const wide = mp.x < 25 || mp.x > 75;
      switch (type) {
        case 'cross': return (wide ? 2 : 0.3) * Math.pow(at(mp, 'cro') / 60, 2);
        case 'setpiece': return mp.id === (ts.t.corners ?? -1) ? 6 : Math.pow(at(mp, 'set') / 70, 3) * 0.6;
        case 'cutback': return (wide ? 1.6 : 0.5) * at(mp, 'dri') / 60;
        default: return (W_MID(mp.y) + W_ATT(mp.y, mp.x) * 0.8 + 0.1) * Math.pow((at(mp, 'pas') + at(mp, 'vis')) / 130, 2);
      }
    });
  }

  private shotType(s: 0 | 1, poss: number): string {
    const me = this.T[s], op = this.T[1 - s];
    const t = me.t.tactic;
    const paceEdge = clamp((me.pace - op.defPace) / 20, -0.6, 0.8);
    const lineRisk = op.t.tactic.line - 1;
    const types: [string, number][] = [
      ['through', 0.22 * (1 + paceEdge * 0.6) * (1 + lineRisk * 0.25 * (1 + paceEdge))],
      ['cross', 0.2 * (0.6 + 0.25 * t.width) * (0.8 + me.wide / 400)],
      ['cutback', 0.12 * (0.8 + 0.15 * t.width)],
      ['long', 0.18 * (0.6 + me.lon / 350)],
      ['setpiece', 0.14],
      ['scramble', 0.08],
      ['counter', 0.06 * (t.counter ? 2.2 : 1) * (poss < 0.45 ? 1.5 : 0.7) * (1 + paceEdge)],
      ['dfk', 0.02],
    ];
    return weightedPick(types, x => x[1])[0];
  }

  private shot(s: 0 | 1, ratio: number, poss: number, forced?: string) {
    const me = this.T[s], op = this.T[1 - s];
    const type = forced ?? this.shotType(s, poss);
    const shooter = type === 'dfk' ? (me.on.find(x => x.id === me.t.fk) ?? this.pickShooter(me, 'long')) : this.pickShooter(me, type);
    if (!shooter) return;
    let xg = BASE_XG[type] * XG_SCALE * Math.pow(clamp(ratio, 0.4, 2.2), 0.5);
    if (type === 'cross' || type === 'setpiece') xg *= Math.pow(clamp(me.aerA / Math.max(30, op.aerD), 0.6, 1.6), 0.8);
    xg *= 0.7 + rand() * 0.6;
    xg = clamp(xg, 0.01, 0.7);
    const head = type === 'cross' || type === 'setpiece';
    const skill = head ? at(shooter, 'hea') * 0.6 + at(shooter, 'jum') * 0.2 + at(shooter, 'str') * 0.2
      : type === 'long' ? at(shooter, 'lon') * 0.7 + at(shooter, 'tec') * 0.3
        : type === 'dfk' ? at(shooter, 'set') * 0.7 + at(shooter, 'tec') * 0.3
          : at(shooter, 'fin') * 0.6 + at(shooter, 'cmp') * 0.25 + at(shooter, 'tec') * 0.15;
    const sk = Math.pow(skill * condFactor(shooter.cond) * shooter.form / 70, 1.5);
    const gkMult = Math.pow(70 / Math.max(20, op.gk), 1.2);
    const pGoal = clamp(xg * sk * gkMult, 0.005, 0.9);
    const pOn = clamp(0.27 + (skill - 60) / 300 + xg * 0.3, 0.15, 0.8);
    me.st.shots++; me.st.xg += xg; shooter.sh++; shooter.xg += xg;
    const big = xg > 0.19;
    if (big) me.st.bigCh++;
    const assister = ['through', 'cross', 'cutback', 'setpiece', 'counter'].includes(type) || (type === 'scramble' && chance(0.4)) ? this.pickAssister(me, shooter, type) : undefined;
    const gk = op.on.find(x => x.pos === 'GK');
    if (rand() < pGoal) {
      me.st.sot++; shooter.sot++;
      this.goal(s, shooter, assister, type, gk);
      return;
    }
    const onT = rand() < (pOn - pGoal) / (1 - pGoal);
    if (assister) { assister.kp++; assister.rating += 0.12; }
    if (onT) {
      me.st.sot++; shooter.sot++; shooter.rating += 0.08;
      if (gk) { gk.sv++; gk.rating += 0.16 + (xg > 0.2 ? 0.15 : 0); }
      if (chance(0.3)) me.st.corners++;
      if (this.opts.verbose) this.ev(s, 'save', this.txtSave(shooter, gk, type, big), shooter.id, big);
    } else {
      shooter.rating -= big ? 0.25 : 0.03;
      if (this.opts.verbose && (big || chance(0.5))) this.ev(s, big ? 'chance' : 'miss', this.txtMiss(shooter, type, big), shooter.id, big);
      if (chance(0.15)) me.st.corners++;
    }
  }

  private goal(s: 0 | 1, shooter: MPlayer, assister: MPlayer | undefined, type: string, gk?: MPlayer, pen = false) {
    const me = this.T[s], op = this.T[1 - s];
    this.score[s]++;
    shooter.gls++; shooter.rating += pen ? 0.7 : 1.0;
    if (assister && !pen) { assister.ast++; assister.rating += 0.6; }
    if (gk) gk.rating -= 0.35;
    for (const d of op.on) if (d.pos !== 'GK' && W_DEF(d.y) > 0.5) d.rating -= 0.12;
    if (chance(0.12)) { const culprit = pick(op.on.filter(d => d.pos !== 'GK' && W_DEF(d.y) > 0.3)); if (culprit) culprit.rating -= 0.5; }
    this.scorers.push([shooter.id, this.minute, s]);
    const sc = `${this.score[0]}-${this.score[1]}`;
    this.ev(s, 'goal', `GOAL! ${me.t.short} ${sc}. ${this.txtGoal(shooter, assister, type, pen)}`, shooter.id, true);
    // goals change the shape of a game
    if (op.t.ai) { /* handled in aiManage */ }
    void me;
  }

  private penalty(s: 0 | 1) {
    const me = this.T[s], op = this.T[1 - s];
    const taker = me.on.find(x => x.id === me.t.pens) ?? me.on.slice().sort((a, b) => (at(b, 'fin') + at(b, 'cmp')) - (at(a, 'fin') + at(a, 'cmp')))[0];
    if (!taker) return;
    const fouler = weightedPick(op.on.filter(x => x.pos !== 'GK'), x => W_DEF(x.y) + 0.1);
    if (fouler) { fouler.rating -= 0.3; fouler.fo++; if (chance(0.3)) this.card(fouler, false, true); }
    const gk = op.on.find(x => x.pos === 'GK');
    me.st.shots++; me.st.xg += 0.76; taker.sh++; taker.xg += 0.76;
    this.ev(s, 'pen', `Penalty to ${me.t.short}! ${fouler ? shortName(fouler.p) + ' brings the attacker down.' : ''} ${shortName(taker.p)} steps up...`, taker.id, true);
    const sk = (at(taker, 'fin') * 0.5 + at(taker, 'cmp') * 0.5) / 70;
    const pG = clamp(0.76 * Math.pow(sk, 0.6) * Math.pow(70 / Math.max(30, op.gk), 0.4), 0.55, 0.92);
    if (rand() < pG) { me.st.sot++; taker.sot++; this.goal(s, taker, undefined, 'pen', gk, true); }
    else if (chance(0.6)) { me.st.sot++; if (gk) { gk.sv++; gk.rating += 0.6; } taker.rating -= 0.5; this.ev(s, 'save', `SAVED! ${gk ? shortName(gk.p) : 'The keeper'} guesses right and keeps out ${shortName(taker.p)}'s penalty.`, taker.id, true); }
    else { taker.rating -= 0.6; this.ev(s, 'miss', `${shortName(taker.p)} blazes the penalty over the bar!`, taker.id, true); }
  }

  private foul(s: 0 | 1) {
    const ts = this.T[s];
    const f = weightedPick(ts.on, x => (at(x, 'agg') / 60) * (1.3 - at(x, 'tck') / 150) * (x.pos === 'GK' ? 0.05 : 1));
    if (!f) return;
    ts.st.fouls++; f.fo++; f.rating -= 0.04;
    const temper = f.p.h[H.temperament] / 99;
    const pY = 0.15 * (at(f, 'agg') / 60) * (1.25 - temper * 0.5) * (f.yc ? 0.45 : 1);
    if (rand() < 0.0022 * (1.3 - temper)) this.card(f, true);
    else if (rand() < pY) this.card(f, false);
  }
  private card(mp: MPlayer, straightRed: boolean, quiet = false) {
    const ts = this.T[mp.side];
    if (!mp.on) return;
    if (!straightRed) {
      mp.yc++; ts.st.yc++; mp.rating -= 0.3;
      if (mp.yc >= 2) { this.sendOff(mp, `Second yellow! ${shortName(mp.p)} is off.`); return; }
      if (!quiet) this.ev(mp.side, 'yellow', `Yellow card: ${shortName(mp.p)} (${ts.t.short}).`, mp.id);
    } else this.sendOff(mp, `RED CARD! ${shortName(mp.p)} sees straight red for a reckless challenge.`);
  }
  private sendOff(mp: MPlayer, text: string) {
    const ts = this.T[mp.side];
    mp.rc = true; ts.st.rc++; mp.rating -= 1.5; mp.on = false; mp.offAt = this.minute;
    ts.on = ts.on.filter(x => x !== mp);
    this.ev(mp.side, 'red', text, mp.id, true);
    if (mp.pos === 'GK' && ts.bench.length && ts.subs < ts.maxSubs) {
      // bring on reserve keeper for an outfielder
      const gkId = ts.bench.find(id => W.g.players[id]?.best === 'GK');
      const out = ts.on.slice().sort((a, b) => a.eff - b.eff).find(x => x.pos !== 'GK');
      if (gkId && out) this.doSub(mp.side, out.id, gkId, mp.slot);
    }
    this.recalc(mp.side);
  }
  private injure(mp: MPlayer) {
    const ts = this.T[mp.side];
    const med = W.g.clubs[ts.t.club]?.fac.medical ?? 5;
    const inj = rollInjury(med);
    mp.injured = inj;
    mp.rating -= 0.1;
    const minor = inj.days <= 6 && chance(0.6);
    this.ev(mp.side, 'inj', minor ? `${shortName(mp.p)} took a knock but carries on.` : `${shortName(mp.p)} is injured (${inj.name}) and needs treatment.`, mp.id, !minor);
    if (minor) { mp.cond -= 5; return; }
    if (this.isAI(mp.side) || this.opts.userSide !== mp.side) {
      const repl = this.bestBenchFor(mp.side, mp.pos);
      if (repl !== undefined && ts.subs < ts.maxSubs) this.doSub(mp.side, mp.id, repl);
      else { mp.on = false; mp.offAt = this.minute; ts.on = ts.on.filter(x => x !== mp); this.recalc(mp.side); }
    } else {
      // user decides; player is a passenger until replaced
      mp.base *= 0.6; this.recalc(mp.side);
    }
  }

  bestBenchFor(side: 0 | 1, pos: Pos): number | undefined {
    const ts = this.T[side];
    let best: number | undefined, bv = -1;
    for (const id of ts.bench) {
      const p = W.g.players[id];
      if (!p || p.inj) continue;
      const v = ratingAt(p, pos) * condFactor(p.cond);
      if (v > bv) { bv = v; best = id; }
    }
    return best;
  }

  /** Make a substitution. Returns error text or ''. */
  doSub(side: 0 | 1, outId: number, inId: number, slotOverride?: number): string {
    const ts = this.T[side];
    if (ts.subs >= ts.maxSubs) return 'No substitutions left.';
    const outP = ts.on.find(x => x.id === outId);
    if (!outP && slotOverride === undefined) return 'That player is not on the pitch.';
    if (!ts.bench.includes(inId)) return 'That player is not on the bench.';
    const inP = W.g.players[inId];
    if (!inP) return 'Unknown player.';
    if (this.minute - ts.lastSubMin > 1 && !this.halfBreak) ts.windows++;
    ts.lastSubMin = this.minute;
    const slot = outP ? outP.slot : slotOverride!;
    const s = ts.slots[slot];
    if (outP) { outP.on = false; outP.offAt = this.minute; ts.on = ts.on.filter(x => x !== outP); }
    const mp = this.mkPlayer(inP, side, slot, s, this.minute);
    ts.on.push(mp); ts.all.push(mp);
    ts.bench = ts.bench.filter(id => id !== inId);
    ts.subs++;
    this.ev(side, 'sub', `Substitution (${ts.t.short}): ${shortName(inP)} replaces ${outP ? shortName(outP.p) : 'the dismissed player'}.`, inId);
    this.recalc(side);
    return '';
  }

  /** Change tactic mid-match (user or AI). Formation changes re-assign players to the new shape. */
  setTactic(side: 0 | 1, tac: Tactic) {
    const ts = this.T[side];
    const changedShape = tac.formation !== ts.t.tactic.formation;
    ts.t.tactic = { ...tac };
    if (changedShape) {
      ts.slots = FORMATIONS[tac.formation];
      const players = ts.on.map(m => m.p);
      const used = new Set<number>();
      const assign: number[] = [];
      // regret-free greedy: GK first then by best fit
      const order = ts.slots.map((s, i) => i).sort((a, b) => (ts.slots[a].pos === 'GK' ? -1 : 0) - (ts.slots[b].pos === 'GK' ? -1 : 0));
      for (const si of order) {
        let best = -1, bv = -1;
        for (const p of players) { if (used.has(p.id)) continue; const v = ratingAt(p, ts.slots[si].pos); if (v > bv) { bv = v; best = p.id; } }
        if (best >= 0) { used.add(best); assign[si] = best; }
      }
      for (let si = 0; si < ts.slots.length; si++) {
        const id = assign[si]; if (id === undefined) continue;
        const mp = ts.on.find(m => m.id === id)!;
        mp.slot = si; mp.pos = ts.slots[si].pos; mp.x = ts.slots[si].x; mp.y = ts.slots[si].y; mp.base = ratingAt(mp.p, mp.pos);
      }
      ts.t.fam = Math.min(ts.t.fam, W.g.clubs[ts.t.club]?.fam[tac.formation] ?? 40);
    }
    this.ev(side, 'tactic', `${ts.t.short} change their approach: ${['very defensive', 'defensive', 'balanced', 'attacking', 'very attacking'][tac.mentality]}${changedShape ? ', switching to ' + tac.formation : ''}.`);
    this.recalc(side);
  }

  /** Move an on-pitch player into another slot (swap). */
  swapSlots(side: 0 | 1, idA: number, idB: number) {
    const ts = this.T[side];
    const a = ts.on.find(m => m.id === idA), b = ts.on.find(m => m.id === idB);
    if (!a || !b) return;
    const sa = a.slot; a.slot = b.slot; b.slot = sa;
    for (const mp of [a, b]) { const s = ts.slots[mp.slot]; mp.pos = s.pos; mp.x = s.x; mp.y = s.y; mp.base = ratingAt(mp.p, s.pos); }
    this.recalc(side);
  }

  private aiTalk(side: 0 | 1, ht: boolean) {
    const ts = this.T[side];
    const myDiff = side === 0 ? this.score[0] - this.score[1] : this.score[1] - this.score[0];
    const t = { ...ts.t.tactic };
    if (ht && myDiff < 0 && t.mentality < 4) { t.mentality++; this.setTactic(side, t); }
  }
  private aiManage(side: 0 | 1) {
    const ts = this.T[side];
    const m = this.minute;
    const myDiff = side === 0 ? this.score[0] - this.score[1] : this.score[1] - this.score[0];
    // late game mentality
    if (m === 70 || m === 80) {
      const t = { ...ts.t.tactic };
      if (myDiff < 0 && t.mentality < 4) { t.mentality++; this.setTactic(side, t); }
      else if (myDiff > 0 && m === 80 && t.mentality > 1) { t.mentality--; t.timeWaste = true; this.setTactic(side, t); }
    }
    // substitution windows
    const window = (m === 58 || m === 68 || m === 78 || m === 86 || (this.phase === 3 && this.pm === 1));
    if (!window || ts.subs >= ts.maxSubs || !ts.bench.length) return;
    const n = m >= 78 ? 2 : 2;
    let made = 0;
    const cands = ts.on.filter(x => x.pos !== 'GK').map(x => ({ x, need: (x.cond < 68 ? (70 - x.cond) : 0) + (x.rating < 6.0 ? (6.0 - x.rating) * 10 : 0) + (x.yc && x.p.a[A.agg] > 65 ? 4 : 0) + (x.injured ? 30 : 0) }))
      .filter(c => c.need > 2 || (m >= 60 && myDiff < 0 && W_DEF(c.x.y) > 0.6 && c.x.slot !== 0))
      .sort((a, b) => b.need - a.need);
    for (const c of cands) {
      if (made >= n || ts.subs >= ts.maxSubs) break;
      let pos = c.x.pos;
      if (m >= 65 && myDiff < 0 && W_DEF(c.x.y) > 0.6) pos = 'ST';
      const repl = this.bestBenchFor(side, pos);
      if (repl === undefined) break;
      const rp = W.g.players[repl];
      if (ratingAt(rp, c.x.pos) * condFactor(rp.cond) < c.x.eff * 0.85 && c.need < 15 && pos === c.x.pos) continue;
      this.doSub(side, c.x.id, repl);
      made++;
    }
  }

  private shootout() {
    const pens: [number, number] = [0, 0];
    const order = this.T.map(ts => ts.on.slice().sort((a, b) => (at(b, 'fin') + at(b, 'cmp') + at(b, 'pas') * 0.3) - (at(a, 'fin') + at(a, 'cmp') + at(a, 'pas') * 0.3)));
    const gks = this.T.map(ts => ts.on.find(x => x.pos === 'GK'));
    this.ev(-1, 'whistle', 'Penalty shoot-out!');
    for (let r = 0; r < 30; r++) {
      for (const s of [0, 1] as const) {
        const list = order[s]; if (!list.length) continue;
        const tk = list[r % list.length];
        const gk = gks[1 - s];
        const p = clamp(0.75 * Math.pow((at(tk, 'fin') * 0.4 + at(tk, 'cmp') * 0.6) / 70, 0.5) * Math.pow(70 / (gk ? at(gk, 'ref') * 0.6 + at(gk, 'one') * 0.4 : 30), 0.3), 0.5, 0.93);
        const scored = rand() < p;
        if (scored) pens[s]++;
        if (this.opts.verbose) this.ev(s, scored ? 'goal' : 'miss', `${shortName(tk.p)} ${scored ? 'scores' : 'misses'}. (${pens[0]}-${pens[1]})`, tk.id);
      }
      if (r >= 4 && pens[0] !== pens[1]) break;
      if (r < 4) {
        const left = 4 - r;
        if (pens[0] > pens[1] + left || pens[1] > pens[0] + left) break;
      }
    }
    this.pens = pens;
  }

  // ---------- playable attacking moments ----------
  /** Give `side` n playable moments, spread across the match. */
  planMoments(side: 0 | 1, n: number) {
    const due: number[] = [];
    for (let i = 0; i < n; i++) due.push(Math.round(6 + 82 * (i + 0.15 + rand() * 0.7) / Math.max(1, n)));
    this.moments = { side, due, total: n, played: 0, goals: 0 };
  }
  /** Turn one of `side`'s natural attacks into a moment for the user to play. */
  private offerMoment(s: 0 | 1, ratio: number, poss: number, force = false): boolean {
    const M = this.moments;
    if (!M || M.side !== s || this.pending || !M.due.length || this.minute < M.due[0]) return false;
    let type = this.shotType(s, poss);
    if (type === 'setpiece' || type === 'dfk') {
      if (!force) { this.shot(s, ratio, poss, type); return true; }   // set pieces stay automatic
      type = 'through';
    }
    const me = this.T[s];
    const runner = this.pickShooter(me, type);
    if (!runner) return false;
    const carrier = this.pickAssister(me, runner, type === 'long' ? 'through' : type);
    if (!carrier) return false;
    const rest = me.on.filter(x => x !== runner && x !== carrier && x.pos !== 'GK');
    const third = rest.length ? weightedPick(rest, x => W_ATT(x.y, x.x) + 0.15) : undefined;
    if (!third) return false;
    M.due.shift();
    this.pending = { side: s, type, minute: this.minute, ids: [carrier.id, runner.id, third.id], ratio, poss };
    return true;
  }
  /** The scene for the pending moment. */
  momentScene(rnd: () => number): Scene | undefined {
    const P = this.pending;
    if (!P) return undefined;
    const me = this.T[P.side], op = this.T[1 - P.side];
    const actors: Actor[] = P.ids.map(id => me.all.find(x => x.id === id)!).filter(Boolean).map(mp => {
      const cf = condFactor(mp.cond);
      const v = (k: keyof typeof A) => Math.round(at(mp, k) * cf);
      return { id: mp.id, name: shortName(mp.p), x: 0, y: 0, fin: v('fin'), pas: v('pas'), cmp: v('cmp'), tec: v('tec'), hea: v('hea'), pace: Math.round((v('acc') + v('pac')) / 2), lon: v('lon'), str: v('str'), fir: v('fir'), dri: v('dri') };
    });
    if (actors.length < 3) return undefined;
    return buildScene(sceneKind(P.type), actors, op.gk, op.def, me.att, P.type === 'counter', rnd);
  }
  /** Feed the result of a played moment back into the match. */
  resolveMoment(r: MomentResult) {
    const P = this.pending;
    if (!P) return;
    this.pending = undefined;
    const M = this.moments;
    if (M) M.played++;
    if (r.kind === 'auto') { this.shot(P.side, P.ratio, P.poss, P.type); return; }
    const me = this.T[P.side], op = this.T[1 - P.side];
    const find = (id?: number) => id === undefined ? undefined : me.on.find(x => x.id === id);
    const sh = find(r.shooter), as = r.assister !== r.shooter ? find(r.assister) : undefined;
    if (r.kind === 'lost' || !sh) {
      const c = find(r.assister) ?? find(P.ids[0]);
      if (c) c.rating -= 0.05;
      const n = c ? shortName(c.p) : me.t.short;
      const txt = r.why === 'cut' ? `${n}'s pass is cut out. The chance is gone.` : r.why === 'tackled' ? `${n} is closed down and loses the ball.`
        : r.why === 'time' ? `${me.t.short} take too long and ${op.t.short} get men back.` : `${n} gives the ball away.`;
      if (this.opts.verbose) this.ev(P.side, 'chance', txt, c?.id);
      return;
    }
    const xg = clamp(r.xg ?? 0.1, 0.01, 0.7);
    const big = xg > 0.19;
    me.st.shots++; me.st.xg += xg; sh.sh++; sh.xg += xg;
    if (big) me.st.bigCh++;
    const style = r.header ? 'cross' : P.type === 'long' && !r.passes ? 'long' : (r.passes ?? 0) > 0 ? (P.type === 'cutback' ? 'cutback' : P.type === 'counter' ? 'counter' : 'through') : 'scramble';
    const gk = op.on.find(x => x.pos === 'GK');
    if (r.kind === 'goal') { me.st.sot++; sh.sot++; if (M) M.goals++; this.goal(P.side, sh, as, style, gk); return; }
    if (as) { as.kp++; as.rating += 0.12; }
    const n = shortName(sh.p);
    if (r.kind === 'saved') {
      me.st.sot++; sh.sot++; sh.rating += 0.08;
      if (gk) { gk.sv++; gk.rating += 0.16 + (big ? 0.15 : 0); }
      if (chance(0.3)) me.st.corners++;
      if (this.opts.verbose) this.ev(P.side, 'save', this.txtSave(sh, gk, style, big), sh.id, big);
      return;
    }
    sh.rating -= big ? 0.25 : 0.03;
    const txt = r.kind === 'post' ? `${n} hits the post!` : r.kind === 'blocked' ? `${n}'s shot is blocked.` : r.kind === 'over' ? (r.header ? `${n} heads over.` : `${n} blazes it over the bar.`) : (r.header ? `${n} heads wide.` : `${n} drags it wide.`);
    if (this.opts.verbose) this.ev(P.side, big ? 'chance' : 'miss', txt, sh.id, big);
    if (chance(r.kind === 'blocked' ? 0.4 : 0.15)) me.st.corners++;
  }

  /** Give up any remaining moments: the one on screen (if any) is played out automatically. */
  skipMoments() {
    if (this.pending) this.resolveMoment({ kind: 'auto' });
    if (this.moments) this.moments.due = [];
  }

  runToEnd() { let g = 0; while (!this.done && g++ < 400) this.step(); }

  winnerSide(): 0 | 1 | -1 {
    if (this.pens) return this.pens[0] > this.pens[1] ? 0 : 1;
    const [h, a] = this.score;
    if (this.opts.firstLeg) {
      const th = h + this.opts.firstLeg[0], ta = a + this.opts.firstLeg[1];
      return th > ta ? 0 : th < ta ? 1 : -1;
    }
    return h > a ? 0 : h < a ? 1 : -1;
  }

  finalRatings() {
    const [h, a] = this.score;
    for (const s of [0, 1] as const) {
      const ts = this.T[s];
      const gd = s === 0 ? h - a : a - h;
      const conceded = s === 0 ? a : h;
      for (const mp of ts.all) {
        if (mp.mins < 1 && !mp.started) continue;
        let r = mp.rating + (gd > 0 ? 0.25 : gd < 0 ? -0.2 : 0) + (mp.form - 1) * 10;
        if (conceded === 0 && (mp.pos === 'GK' || W_DEF(mp.y) > 0.6) && mp.mins >= 60) r += 0.5;
        if (mp.mins < 25) r = 6 + (r - 6) * 0.6;
        mp.rating = clamp(Math.round(r * 10) / 10, 3, 10);
      }
    }
  }
  motm(): MPlayer | undefined {
    let best: MPlayer | undefined;
    for (const ts of this.T) for (const mp of ts.all) if (mp.mins >= 30 && (!best || mp.rating > best.rating)) best = mp;
    return best;
  }

  // ---------- commentary ----------
  private txtGoal(sh: MPlayer, as: MPlayer | undefined, type: string, pen: boolean): string {
    const n = shortName(sh.p), an = as ? shortName(as.p) : '';
    if (pen) return `${n} sends the keeper the wrong way from the spot.`;
    const T: Record<string, string[]> = {
      through: [`${an} threads it through and ${n} finishes coolly.`, `${n} runs onto ${an}'s pass and slots it past the keeper.`, `A slide-rule ball from ${an}, ${n} makes no mistake.`],
      cross: [`${an} whips in a cross and ${n} heads home!`, `${n} rises highest to meet ${an}'s delivery.`, `Superb cross from ${an}, a towering header from ${n}.`],
      cutback: [`${an} pulls it back and ${n} sweeps it in.`, `${an} gets to the byline, cuts it back, ${n} scores.`],
      long: [`${n} lets fly from 25 yards — what a strike!`, `${n} curls one into the top corner from distance!`, `A thunderbolt from ${n}!`],
      setpiece: [`${an}'s corner is bulleted in by ${n}.`, `Chaos from the set piece and ${n} heads it in.`, `${n} attacks ${an}'s free kick delivery and nods home.`],
      scramble: [`${n} pokes it home after a goalmouth scramble.`, `It falls kindly for ${n}, who tucks it away.`],
      counter: [`A lightning counter-attack, ${an} feeds ${n} who finishes!`, `${n} breaks clear on the counter and buries it.`],
      dfk: [`${n} curls the free kick over the wall and in!`, `Unstoppable free kick from ${n}!`],
    };
    let txt = pick(T[type] ?? T.scramble);
    if (!as) txt = txt.replace(/^[^.!,]*?(,|and) /, '').replace(`${an}'s `, '').replace(`${an} `, '');
    return txt;
  }
  private txtSave(sh: MPlayer, gk: MPlayer | undefined, type: string, big: boolean): string {
    const n = shortName(sh.p), k = gk ? shortName(gk.p) : 'the keeper';
    if (big) return pick([`Huge chance! ${n} is denied by a brilliant save from ${k}.`, `${k} spreads himself and blocks ${n}'s effort from close range!`, `What a stop by ${k} to keep out ${n}!`]);
    if (type === 'long') return pick([`${n} tries his luck from range — ${k} holds on.`, `A long-range effort from ${n} is tipped over by ${k}.`]);
    if (type === 'cross' || type === 'setpiece') return `${n} gets his head to it but ${k} gathers.`;
    return pick([`${n} forces a save from ${k}.`, `${k} saves comfortably from ${n}.`, `Shot from ${n}, straight at ${k}.`]);
  }
  private txtMiss(sh: MPlayer, type: string, big: boolean): string {
    const n = shortName(sh.p);
    if (big) return pick([`Massive chance! ${n} somehow puts it wide with only the keeper to beat.`, `${n} should score but skies it over!`, `${n} hits the post!`]);
    if (type === 'long') return pick([`${n} shoots from distance, well over.`, `Ambitious from ${n}, it sails wide.`]);
    if (type === 'cross' || type === 'setpiece') return `${n} heads over from the cross.`;
    return pick([`${n} drags his shot wide.`, `${n}'s effort is blocked.`, `${n} fires over.`]);
  }
}

/** Overall ability at GK (for UI and penalties). */
export const gkAbility = (p: Player) => abilityAt(p.a, 'GK');
