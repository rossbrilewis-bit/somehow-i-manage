// Team selection: best XI for a formation, benches, formation choice, team strength summaries.
import { A, Player, Pos } from './types';
import { FORMATIONS, FORMATION_NAMES, ratingAt, Slot } from './positions';
import { squad, W, clamp, isUserClub } from './util';

export function available(p: Player): boolean {
  return !p.inj && p.ban <= 0 && !p.retiring;
}

export function condFactor(cond: number): number {
  return 1 - Math.max(0, 92 - cond) * 0.0055;
}

export interface Selection { xi: number[]; bench: number[] }

/**
 * Greedy "regret" assignment of players to formation slots.
 * rotate: weight condition so tired players are rested (AI and auto-pick).
 */
export function bestXI(players: Player[], formation: string, rotate = true, benchSize = 9, locked?: (number | undefined)[]): Selection {
  const slots: Slot[] = FORMATIONS[formation] ?? FORMATIONS['4-4-2'];
  const pool = players.filter(available);
  const posSet = Array.from(new Set(slots.map(s => s.pos)));
  const cache = new Map<number, Partial<Record<Pos, number>>>();
  const score = (p: Player, pos: Pos) => {
    let m = cache.get(p.id);
    if (!m) { m = {}; cache.set(p.id, m); }
    let v = m[pos];
    if (v === undefined) {
      v = ratingAt(p, pos);
      if (rotate) v *= condFactor(p.cond) * (p.cond < 72 ? 0.9 : 1) * (0.96 + 0.04 * p.sharp / 100);
      if (p.loan && p.loan.from === W.g.userClub && !isUserClub(p.club)) v *= 1; // loanee at another club plays normally
      m[pos] = v;
    }
    return v;
  };
  void posSet;
  const xi: number[] = new Array(slots.length).fill(-1);
  const used = new Set<number>();
  if (locked) locked.forEach((id, i) => { if (id !== undefined && id >= 0) { const p = pool.find(q => q.id === id); if (p) { xi[i] = id; used.add(id); } } });
  for (let iter = 0; iter < slots.length; iter++) {
    let bestSlot = -1, bestPid = -1, bestRegret = -Infinity;
    for (let si = 0; si < slots.length; si++) {
      if (xi[si] >= 0) continue;
      let b1 = -1, b1v = -1, b2v = -1;
      for (const p of pool) {
        if (used.has(p.id)) continue;
        const v = score(p, slots[si].pos);
        if (v > b1v) { b2v = b1v; b1v = v; b1 = p.id; } else if (v > b2v) b2v = v;
      }
      if (b1 < 0) continue;
      const regret = (b1v - Math.max(0, b2v)) + (slots[si].pos === 'GK' ? 100 : 0);
      if (regret > bestRegret) { bestRegret = regret; bestSlot = si; bestPid = b1; }
    }
    if (bestSlot < 0) break;
    xi[bestSlot] = bestPid; used.add(bestPid);
  }
  // bench: a GK + best remaining by overall, covering lines
  const rest = pool.filter(p => !used.has(p.id)).sort((a, b) => b.ovr * condFactor(b.cond) - a.ovr * condFactor(a.cond));
  const bench: number[] = [];
  const gk = rest.find(p => p.best === 'GK');
  if (gk) bench.push(gk.id);
  const groups: Record<string, number> = {};
  for (const p of rest) {
    if (bench.length >= benchSize) break;
    if (bench.includes(p.id)) continue;
    if (p.best === 'GK') continue;
    const grp = p.best === 'ST' || p.best.startsWith('AM') ? 'A' : p.best.startsWith('M') || p.best === 'DM' ? 'M' : 'D';
    if ((groups[grp] ?? 0) >= 4) continue;
    groups[grp] = (groups[grp] ?? 0) + 1;
    bench.push(p.id);
  }
  for (const p of rest) { if (bench.length >= benchSize) break; if (!bench.includes(p.id)) bench.push(p.id); }
  return { xi, bench };
}

/** Average effective rating of a selection (used for previews / AI decisions). */
export function xiStrength(xi: number[], formation: string): number {
  const slots = FORMATIONS[formation];
  let s = 0, n = 0;
  xi.forEach((id, i) => { const p = W.g.players[id]; if (p) { s += ratingAt(p, slots[i].pos); n++; } });
  return n ? s / 11 : 0;
}

export function chooseFormation(clubId: number, players = squad(clubId)): string {
  let best = '4-4-2', bv = -1;
  for (const f of FORMATION_NAMES) {
    const sel = bestXI(players, f, false, 0);
    let v = xiStrength(sel.xi, f);
    if (f === '4-2-3-1' || f === '4-3-3' || f === '4-4-2') v += 0.6; // common shapes are a little more likely
    if (v > bv) { bv = v; best = f; }
  }
  return best;
}

/** Quick strength rating 0-99 for a club (best XI in its formation). */
const strCache = new Map<number, [number, number, number]>();
export function clubStrength(clubId: number): number {
  const hit = strCache.get(clubId);
  const t = W.g.tick ?? 0;
  if (hit && hit[0] === W.g.day && hit[1] === t) return hit[2];
  const c = W.g.clubs[clubId];
  const ps = c.isNat ? nationSquad(c.isNat) : squad(clubId);
  const fm = c.isNat ? natFormation(c.isNat, ps) : c.tactic.formation;
  const sel = bestXI(ps, fm, false, 0);
  const v = xiStrength(sel.xi, fm);
  strCache.set(clubId, [W.g.day, t, v]);
  return v;
}

/** National team squad: best 26 available players of that nationality. */
export function nationPool(code: string): Player[] {
  const out: Player[] = [];
  const ps = W.g.players;
  for (const k in ps) { const p = ps[k]; if (p.nat === code && p.club >= 0 && !p.retiring && !p.school) out.push(p); }
  out.sort((a, b) => b.ovr - a.ovr);
  return out;
}
export function nationSquad(code: string): Player[] {
  const pool = nationPool(code).filter(p => !p.inj || p.inj.days < 5);
  // ensure positional balance: 3 GK, 9 DEF, 8 MID, 6 ATT
  const need: Record<string, number> = { GK: 3, D: 9, M: 8, A: 6 };
  const grp = (p: Player) => p.best === 'GK' ? 'GK' : ['DR', 'DL', 'DC', 'WBR', 'WBL'].includes(p.best) ? 'D' : ['DM', 'MC', 'MR', 'ML'].includes(p.best) ? 'M' : 'A';
  const out: Player[] = [];
  for (const p of pool) { const gq = grp(p); if (need[gq] > 0) { need[gq]--; out.push(p); } if (out.length >= 26) break; }
  for (const p of pool) { if (out.length >= 26) break; if (!out.includes(p)) out.push(p); }
  return out;
}

export function natFormation(code: string, sq: Player[]): string {
  const c = W.g.clubs.find(c => c.isNat === code);
  if (c && c.fam['_chosenAt'] && W.g.day - c.fam['_chosenAt'] < 300) return c.tactic.formation;
  const f = chooseFormation(-999, sq);
  if (c) { c.tactic.formation = f; c.fam['_chosenAt'] = Math.max(1, W.g.day); }
  return f;
}

export const attr = (p: Player, k: keyof typeof A) => p.a[A[k]];
export { clamp };
