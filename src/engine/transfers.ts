// Transfers, loans, contracts and the AI transfer market.
import { Club, ContractOffer, Player, TransferOffer } from './types';
import { H } from './types';
import { playerValue, marketWage, seasonOfDay } from './player';
import { isTransferWindow } from './calendar';
import { leagueDef, assignStatuses } from './world';
import { clamp, squad, W, touch, shortName, fullName, clubName, money, age, loanedOut, relocate, STATUS, isUserClub } from './util';
import { rand, chance, rint, pick, shuffle, gauss } from './rng';
import { clubStrength } from './team';
import { ratingAt } from './positions';

const diffMult = () => [0.85, 1, 1.15, 1.3][W.g.settings.difficulty];

export function msg(subject: string, body: string, from = 'Director of Football', extra: Partial<import('./types').Message> = {}) {
  const g = W.g;
  g.inbox.unshift({ id: g.nextId++, day: g.day, from, subject, body, kind: 'info', ...extra });
  if (g.inbox.length > 300) g.inbox.length = 300;
}
export function news(text: string, kind = 'transfer') {
  W.g.news.unshift({ day: W.g.day, text, kind });
  if (W.g.news.length > 250) W.g.news.length = 250;
}

export function yearsLeft(p: Player): number { return p.until - seasonOfDay(W.g.day) - 1; }

/** What the selling club wants. */
export function askingPrice(p: Player, buyer?: number): number {
  const v = playerValue(p, W.g.day);
  const sf = [2.0, 1.6, 1.35, 1.15, 1.0, 1.3, 1.0][p.status] ?? 1;
  const yl = yearsLeft(p);
  const cf = yl <= 0 ? 0.6 : yl === 1 ? 0.9 : yl >= 4 ? 1.15 : 1;
  let ask = v * sf * cf;
  if (p.listed) ask *= 0.8;
  const seller = W.g.clubs[p.club];
  if (seller?.wealthy) ask *= 1.2;
  if (buyer === W.g.userClub) ask *= diffMult();
  if (p.rc && p.rc < ask) ask = p.rc;
  return Math.max(10000, Math.round(ask / 50000) * 50000);
}

/** Typical weekly wage at a club for a player of a given overall. */
export function clubWageLevel(clubId: number, ovr: number): number {
  const ps = squad(clubId).filter(p => !p.youth && p.wage > 0);
  if (!ps.length) return 500;
  const top = ps.reduce((a, b) => (b.wage > a.wage ? b : a));
  const near = ps.filter(p => Math.abs(p.ovr - ovr) <= 3);
  const est = top.wage * Math.exp(0.16 * (ovr - top.ovr));
  if (near.length >= 2) { const med = near.map(p => p.wage).sort((a, b) => a - b)[Math.floor(near.length / 2)]; return (med + est) / 2; }
  return est;
}

/** Wage a player will ask from a club. */
export function wageDemand(p: Player, clubId: number, status = 2): number {
  const mkt = marketWage(p, W.g.day);
  const roleF = 1 + (2 - status) * 0.08;
  // what this club pays players of his level, but never far beyond what the market pays him
  const level = Math.min(clubWageLevel(clubId, p.ovr), mkt * 1.25) * roleF;
  const cur = p.club >= 0 ? p.wage : mkt * 0.35;
  const amb = 0.9 + (p.h[H.ambition] / 99) * 0.25;
  let d = Math.max(cur * 1.1, level) * amb;
  if (p.club < 0) d = Math.min(d, mkt * roleF * amb);   // a free agent can't hold out for more than the market pays
  if (p.club === clubId) d = Math.max(cur * (1.05 + Math.max(0, p.ovr - 70) * 0.004), level * 0.95);
  if (clubId === W.g.userClub) d *= diffMult();
  const rep = W.g.manager.rep;
  if (clubId === W.g.userClub) d *= 1.05 - rep / 1000;
  return Math.max(150, d > 10000 ? Math.round(d / 500) * 500 : Math.round(d / 50) * 50);
}

/** Does the player want to join? Returns score (>0 = yes) and reason. */
export function interest(p: Player, clubId: number): { ok: boolean; why: string; score: number } {
  const to = W.g.clubs[clubId], from = W.g.clubs[p.club];
  const ag = age(p);
  let s = 0;
  const repGap = to.rep - (from ? from.rep : p.rep - 10);
  s += repGap * 0.6 * (0.5 + p.h[H.ambition] / 99);
  s += (W.g.manager.rep - 50) * (clubId === W.g.userClub ? 0.25 : 0);
  if (from && from.id !== clubId) s -= (p.h[H.loyalty] / 99) * 8 * (p.status <= 1 ? 1.5 : 1);
  // playing time
  const sq = squad(clubId).filter(x => x.best === p.best || ratingAt(x, p.best) > p.ovr - 3);
  const better = sq.filter(x => x.ovr > p.ovr + 2).length;
  s -= better * 3 * (ag < 30 ? 1 : 0.6);
  // a player stuck on the bench values a club where he would start
  if (from && from.id !== clubId && better <= 1 && p.status >= 3) s += p.status >= 4 ? 10 : 6;
  if (p.wantsAway) s += 10;
  // a player his club is happy to sell, or who isn't playing, is far more open to a move
  if (from && from.id !== clubId) { if (p.listed) s += 12; else if (p.status === 4) s += 5; }
  if (to.virtual) s -= 30;
  const lg = leagueDef(to.league), lgFrom = from ? leagueDef(from.league) : undefined;
  if (lg && lgFrom) s += (lg.rep - lgFrom.rep) * 0.3;
  if (to.nation !== p.nat && p.h[H.adaptability] < 30) s -= 6;
  if (to.nation === p.nat && from && from.nation !== p.nat && ag >= 30) s += 5;
  if (p.club < 0) s += 18;
  if (to.wealthy) s += 6;
  const ok = s > -8;
  const why = ok ? 'Interested' : repGap < -10 ? `Sees ${to.name} as a step down` : better >= 2 ? 'Worried about playing time' : 'Not interested in a move right now';
  return { ok, why, score: s };
}

export function canAffordWage(clubId: number, wage: number, cur = wageBill(clubId)): boolean {
  const c = W.g.clubs[clubId];
  return cur + wage <= c.wBudget * 1.02;
}
export function wageBill(clubId: number): number {
  let t = 0;
  for (const p of squad(clubId)) t += p.loan && p.loan.from !== clubId ? p.wage * (p.loan.wagePct / 100) : p.wage;
  // loaned-out players still partially paid
  for (const p of loanedOut(clubId)) t += p.wage * (1 - p.loan!.wagePct / 100);
  return t;
}

// ---------- executing deals ----------
export function moveTransfer(p: Player, toId: number, fee: number, contract: ContractOffer, sellOn = 0) {
  const g = W.g;
  const fromId = p.club;
  const from = g.clubs[fromId], to = g.clubs[toId];
  if (from) { from.bal += fee; from.fin.transIn += fee; if (fromId !== g.userClub) from.tBudget += fee * 0.6; }
  to.bal -= fee; to.fin.transOut += fee;
  if (toId === g.userClub) to.tBudget -= fee; else to.tBudget = Math.max(0, to.tBudget - fee);
  if (fromId === g.userClub && from) from.tBudget += fee * boardSaleShare();
  p.club = toId; p.wage = contract.wage; p.until = seasonOfDay(g.day) + contract.years; p.status = contract.status; p.rc = contract.rc;
  p.joined = g.day; p.listed = false; p.loanListed = false; p.loan = undefined; p.wantsAway = false; p.promise = undefined; p.youth = false;
  p.morale = clamp(p.morale + 10, 0, 100);
  p.value = playerValue(p, g.day);
  if (sellOn && from) (p as any).sellOn = { club: fromId, pct: sellOn };
  const so = (p as any).sellOn;
  if (so && so.club !== fromId && fee > 0) { const c = g.clubs[so.club]; const amt = fee * so.pct / 100; c.bal += amt; c.fin.transIn += amt; if (from) from.bal -= amt; (p as any).sellOn = undefined; }
  g.transferLog.unshift({ day: g.day, player: p.id, from: fromId, to: toId, fee });
  if (g.transferLog.length > 600) g.transferLog.length = 600;
  if (fromId >= 0) removeFromLineup(fromId, p.id);
  relocate(p, fromId);
  assignStatuses(toId); if (fromId >= 0) assignStatuses(fromId);
  const big = fee >= 20e6 || toId === g.userClub || fromId === g.userClub || p.rep > 70;
  if (big) news(`${fullName(p)} joins ${to.name} from ${fromId >= 0 ? clubName(fromId) : 'free agency'}${fee ? ' for ' + money(fee) : ' on a free'}.`);
}
export const boardSaleShare = () => [1, 0.8, 0.6, 0.5][W.g.settings.difficulty];

export function moveLoan(p: Player, toId: number, wagePct: number, fee = 0, untilSeason = seasonOfDay(W.g.day) + 1) {
  const g = W.g;
  const fromId = p.club;
  if (fee) { g.clubs[toId].bal -= fee; g.clubs[toId].fin.transOut += fee; g.clubs[fromId].bal += fee; g.clubs[fromId].fin.transIn += fee; if (toId === g.userClub) g.clubs[toId].tBudget -= fee; }
  p.loan = { from: fromId, until: untilSeason, wagePct, prevOvr: p.ovr, apps: 0 };
  p.club = toId; p.joined = g.day; p.loanListed = false; p.listed = false;
  p.prog.push([g.day, p.ovr]);
  removeFromLineup(fromId, p.id);
  relocate(p, fromId);
  g.transferLog.unshift({ day: g.day, player: p.id, from: fromId, to: toId, fee, loan: true });
  if (toId === g.userClub || fromId === g.userClub) news(`${fullName(p)} joins ${clubName(toId)} on loan from ${clubName(fromId)}.`);
}
export function endLoan(p: Player, early = false) {
  if (!p.loan) return;
  const from = p.loan.from, at = p.club;
  removeFromLineup(at, p.id);
  p.club = from;
  if (W.g.userClub === from) msg(`${shortName(p)} returns from loan`, `${fullName(p)} is back from ${clubName(at)}${early ? ' (recalled)' : ''}. Loan record: ${p.loan.apps} appearances; overall ${p.loan.prevOvr} → ${p.ovr}.`, 'Loans Manager', { kind: 'loan', ref: p.id });
  p.loan = undefined; p.joined = W.g.day - 400;
  touch();
}
export function removeFromLineup(clubId: number, pid: number) {
  const c = W.g.clubs[clubId];
  if (!c) return;
  if (c.lineup) c.lineup = c.lineup.map(id => (id === pid ? -1 : id));
  if (c.subs) c.subs = c.subs.filter(id => id !== pid);
  if (c.pens === pid) c.pens = undefined; if (c.fk === pid) c.fk = undefined; if (c.corners === pid) c.corners = undefined; if (c.captain === pid) c.captain = undefined;
}
export function releasePlayer(p: Player, mutual = false): number {
  const c = W.g.clubs[p.club];
  const weeks = Math.max(0, (p.until - seasonOfDay(W.g.day)) * 52 - 26);
  const cost = Math.round(p.wage * weeks * (mutual ? 0.5 : 1));
  c.bal -= cost; c.fin.other -= cost;
  removeFromLineup(p.club, p.id);
  p.club = -1; p.wage = 0; p.until = 0; p.loan = undefined; p.listed = false; p.youth = false; p.joined = W.g.day;
  touch();
  return cost;
}

// ---------- user bids ----------
export interface BidResult { status: 'accepted' | 'rejected' | 'countered'; text: string; counter?: number }
export function respondToBid(o: TransferOffer): BidResult {
  const p = W.g.players[o.player];
  const seller = W.g.clubs[p.club];
  if (o.loan) {
    const ok = p.status >= 3 || (age(p) <= 22 && p.status >= 2) || p.loanListed;
    if (!ok) return { status: 'rejected', text: `${seller.name} see ${shortName(p)} as too important to loan out.` };
    const minPct = p.loanListed ? 40 : 70;
    if ((o.loanWagePct ?? 0) < minPct) return { status: 'countered', text: `${seller.name} want you to cover at least ${minPct}% of his wages.`, counter: minPct };
    return { status: 'accepted', text: `${seller.name} have agreed to loan ${shortName(p)}.` };
  }
  const ask = askingPrice(p, o.from);
  const eff = o.fee * (1 - (o.instalments ? 0.04 * o.instalments : 0)) + (o.sellOn ? playerValue(p, W.g.day) * o.sellOn / 100 * 0.3 : 0);
  if (p.status === 0 && W.g.clubs[o.from].rep < seller.rep - 5 && !p.wantsAway && !p.rc) return { status: 'rejected', text: `${seller.name} have no intention of selling their star player to a smaller club.` };
  if (p.rc && o.fee >= p.rc) return { status: 'accepted', text: `Your bid meets the release clause.` };
  if (eff >= ask) return { status: 'accepted', text: `${seller.name} have accepted your offer of ${money(o.fee)}.` };
  const counter = Math.round(Math.max(ask * (1 - o.rounds * 0.03), o.fee * 1.05) / 50000) * 50000;
  if (eff >= ask * 0.75 && o.rounds < 4) return { status: 'countered', text: `${seller.name} would accept ${money(counter)}.`, counter };
  if (o.rounds >= 4) return { status: 'rejected', text: `${seller.name} are tired of negotiating and have ended talks.` };
  return { status: 'rejected', text: `${seller.name} consider the offer far too low. They value him at around ${money(ask)}.` };
}

export interface ContractResult { accepted: boolean; text: string; demand?: ContractOffer; ended?: boolean }
export const MAX_TALK_ROUNDS = 4;
/** Worst squad role a player will accept at a club (0 = key player … 4 = rotation). */
export function minStatusAt(p: Player, clubId: number): number {
  const avg = clubAvg(clubId);
  const s = p.ovr >= avg + 4 ? 1 : p.ovr >= avg ? 2 : p.ovr >= avg - 5 ? 3 : 4;
  return s >= 3 && age(p) <= 20 ? 6 : s;   // youngsters who aren't yet first-teamers accept prospect status
}
/**
 * One round of contract talks. A player asks for a wage that fits the role he is offered; meeting his
 * stated demand always gets a deal. He walks away after MAX_TALK_ROUNDS offers that fall short.
 */
export function negotiateContract(p: Player, clubId: number, c: ContractOffer, round = 0): ContractResult {
  const own = p.club === clubId;
  const ag = age(p);
  const wantYears = ag >= 33 ? 1 : ag >= 30 ? 2 : ag <= 21 ? 5 : 4;
  let premium = 1;
  if (!own) {
    const int = interest(p, clubId);
    if (int.score <= -22) return { accepted: false, text: `${shortName(p)} isn't willing to talk: ${int.why.toLowerCase()}.`, ended: true };
    // a reluctant player can be persuaded with money; a keen one takes a little less
    premium = int.ok ? 1 - Math.min(0.08, Math.max(0, int.score) / 300) : 1.1 + (-8 - int.score) * 0.02;
  }
  const maxStatus = minStatusAt(p, clubId);
  const reqStatus = Math.min(c.status, maxStatus);
  const want = wageDemand(p, clubId, reqStatus) * premium;
  const roundW = (w: number) => w > 10000 ? Math.round(w / 500) * 500 : Math.round(w / 50) * 50;
  const demand: ContractOffer = { wage: roundW(want), years: wantYears, status: reqStatus, bonus: roundW(want * 2), rc: c.rc };
  let score = c.wage / want;
  score += Math.min(0.06, (c.bonus || 0) / want / 40);                 // signing-on fee: up to +6%
  score += Math.abs(c.years - wantYears) <= 1 ? 0.02 : -0.05 * (Math.abs(c.years - wantYears) - 1);
  if (c.status > maxStatus) score -= 0.12 * (c.status - maxStatus);   // promised too small a role
  if (c.rc) score += c.rc > playerValue(p, W.g.day) * 2 ? 0.01 : 0.05;
  const metDemand = c.wage >= demand.wage && c.status <= reqStatus && Math.abs(c.years - wantYears) <= 1;
  if (metDemand || score >= 0.97) return { accepted: true, text: `${shortName(p)} is happy with the terms.` };
  if (round >= MAX_TALK_ROUNDS - 1) {
    p.talks = { club: clubId, until: W.g.day + 30 };
    return { accepted: false, text: `${shortName(p)}'s agent has walked away. He won't talk to you again for a month.`, ended: true };
  }
  const short = c.wage < demand.wage ? `${money(demand.wage)} a week` : 'better terms';
  const role = c.status > maxStatus ? ` and a bigger role (${STATUS[reqStatus].toLowerCase()})` : '';
  const yrs = Math.abs(c.years - wantYears) > 1 ? ` over ${wantYears} year${wantYears > 1 ? 's' : ''}` : '';
  return { accepted: false, text: `${shortName(p)}'s agent wants ${short}${role}${yrs}. ${MAX_TALK_ROUNDS - 1 - round} more offer${MAX_TALK_ROUNDS - 1 - round === 1 ? '' : 's'} before he walks away.`, demand };
}
function clubAvg(clubId: number): number {
  const ps = squad(clubId).slice().sort((a, b) => b.ovr - a.ovr).slice(0, 14);
  return ps.reduce((s, p) => s + p.ovr, 0) / Math.max(1, ps.length);
}

// ---------- AI market ----------
const GROUP = (p: string) => p === 'GK' ? 'GK' : ['DC'].includes(p) ? 'CB' : ['DR', 'DL', 'WBR', 'WBL'].includes(p) ? 'FB' : ['DM', 'MC'].includes(p) ? 'CM' : ['MR', 'ML', 'AMR', 'AML'].includes(p) ? 'W' : p === 'AMC' ? 'AM' : 'ST';
const NEED: Record<string, number> = { GK: 2, CB: 4, FB: 4, CM: 5, W: 4, AM: 1, ST: 3 };

function weakestGroup(clubId: number): { grp: string; ovr: number } {
  const ps = squad(clubId).filter(p => !p.youth && !(p.inj && p.inj.days > 100));
  const by: Record<string, number[]> = {};
  for (const p of ps) (by[GROUP(p.best)] ??= []).push(p.ovr);
  let worst = { grp: 'CM', ovr: 999, score: 999 };
  for (const [grp, need] of Object.entries(NEED)) {
    const list = (by[grp] ?? []).sort((a, b) => b - a);
    const starters = list.slice(0, Math.ceil(need / 2));
    const depth = list.length - need;
    const avg = starters.length ? starters.reduce((s, x) => s + x, 0) / starters.length : 0;
    const score = avg + Math.min(0, depth) * 6;
    if (score < worst.score) worst = { grp, ovr: starters.length ? starters[starters.length - 1] : 0, score };
  }
  return worst;
}

let marketSample: number[] = [];
function sampleMarket(): Player[] {
  const ids = Object.keys(W.g.players);
  marketSample = [];
  for (let i = 0; i < 1500; i++) marketSample.push(+ids[Math.floor(rand() * ids.length)]);
  return marketSample.map(id => W.g.players[id]).filter(Boolean);
}

/** Weekly AI market activity. */
export function aiMarketWeek() {
  const g = W.g;
  if (!isTransferWindow(g.day, g.season)) return;
  const pool = sampleMarket();
  const clubs = g.clubs.filter(c => !c.isNat && !c.virtual && c.id !== g.userClub && c.league);
  shuffle(clubs);
  const active = clubs.slice(0, Math.ceil(clubs.length * 0.25));
  for (const c of active) { aiTryBuy(c, pool); if (c.tBudget > 30e6 && chance(0.5)) aiTryBuy(c, pool); }
  // loans of surplus youngsters
  for (const c of clubs.slice(0, Math.ceil(clubs.length * 0.1))) aiLoanOut(c);
  // free agents for short squads
  const free = Object.values(g.players).filter(p => p.club === -1 && !p.retiring);
  for (const c of clubs) if (squad(c.id).filter(p => !p.youth).length < 19) aiSignFree(c, free);
}

function aiTryBuy(c: Club, pool: Player[]) {
  const g = W.g;
  const need = weakestGroup(c.id);
  const level = clubStrength(c.id);
  const minOvr = Math.max(need.ovr + 2, level - 6);
  const bill = wageBill(c.id);
  let best: Player | undefined, bestScore = 0;
  for (const p of pool) {
    if (p.club === c.id || p.retiring || p.loan || GROUP(p.best) !== need.grp) continue;
    if (p.ovr < minOvr || p.ovr > level + 12) continue;
    const ag = age(p);
    if (ag > 31 && c.rep > 60) continue;
    if (p.club >= 0 && g.clubs[p.club].isNat) continue;
    const fee = p.club < 0 ? 0 : askingPrice(p, c.id);
    if (fee > c.tBudget || fee > c.bal + c.tBudget * 0.5) continue;
    const wage = wageDemand(p, c.id, 2);
    if (!canAffordWage(c.id, wage, bill)) continue;
    const sc = (p.ovr - need.ovr) / Math.log10(fee + 1e5) + (ag < 25 ? 1 : 0) + rand();
    if (sc > bestScore) { bestScore = sc; best = p; }
  }
  if (!best) return;
  const p = best;
  if (!interest(p, c.id).ok) return;
  const fee = p.club < 0 ? 0 : askingPrice(p, c.id);
  if (isUserClub(p.club)) { aiBidForUser(c, p, Math.round(fee * rfl(0.75, 1.0) / 50000) * 50000); return; }
  const ag = age(p);
  moveTransfer(p, c.id, fee, { wage: wageDemand(p, c.id, 2), years: ag > 30 ? 2 : rint(3, 5), status: 2, bonus: 0 });
}
const rfl = (a: number, b: number) => a + rand() * (b - a);

export function aiBidForUser(buyer: Club, p: Player, fee: number, loan = false) {
  const g = W.g;
  if (g.offers.some(o => o.player === p.id && o.from === buyer.id && o.status === 'pending')) return;
  const o: TransferOffer = { id: g.nextId++, player: p.id, from: buyer.id, to: g.userClub, fee: loan ? 0 : fee, loan, loanWagePct: loan ? rint(50, 100) : undefined, status: 'pending', day: g.day, rounds: 0, byUser: false, window: g.day + 7 };
  g.offers.push(o);
  msg(loan ? `Loan offer for ${shortName(p)}` : `Offer for ${shortName(p)}`, loan
    ? `${buyer.name} would like to take ${fullName(p)} on loan until the end of the season, paying ${o.loanWagePct}% of his wages.`
    : `${buyer.name} have made an offer of ${money(fee)} for ${fullName(p)} (valued at ${money(playerValue(p, g.day))}).`, 'Director of Football', { kind: 'offer', ref: o.id, action: 'offer' });
}

/** User responds to an incoming offer. */
export function userRespond(o: TransferOffer, accept: boolean, counter?: number): string {
  const g = W.g;
  const p = g.players[o.player], buyer = g.clubs[o.from];
  if (!p || !isUserClub(p.club)) { o.status = 'withdrawn'; return 'Offer no longer valid.'; }
  if (counter && !accept) {
    o.rounds++;
    if (counter <= o.fee * 1.25 || (counter <= askingPrice(p, o.from) * 1.1 && chance(0.6))) {
      o.fee = counter; accept = true;
    } else { o.status = 'rejected'; return `${buyer.name} won't go that high and have pulled out.`; }
  }
  if (!accept) { o.status = 'rejected'; p.morale = clamp(p.morale - (p.h[H.ambition] > 70 && buyer.rep > g.clubs[g.userClub].rep ? 12 : 0), 0, 100); if (p.h[H.ambition] > 75 && buyer.rep > g.clubs[g.userClub].rep + 8) p.wantsAway = true; return `You rejected ${buyer.name}'s offer.`; }
  if (!interest(p, buyer.id).ok && !o.loan) { o.status = 'collapsed'; return `${shortName(p)} has turned down a move to ${buyer.name}.`; }
  if (o.loan) { moveLoan(p, buyer.id, o.loanWagePct ?? 75); o.status = 'done'; return `${shortName(p)} joins ${buyer.name} on loan.`; }
  moveTransfer(p, buyer.id, o.fee, { wage: wageDemand(p, buyer.id, 2), years: rint(3, 5), status: 2, bonus: 0 });
  o.status = 'done';
  return `${shortName(p)} has been sold to ${buyer.name} for ${money(o.fee)}.`;
}

function aiLoanOut(c: Club) {
  const g = W.g;
  if (c.rep < 55) return;
  const kids = squad(c.id).filter(p => !p.loan && age(p) <= 21 && p.status >= 4 && p.ovr >= 45 && p.ovr < clubStrength(c.id) - 6 && !p.youth);
  for (const p of kids.slice(0, 2)) {
    if (!chance(0.35)) continue;
    const targets = g.clubs.filter(t => !t.isNat && !t.virtual && t.league && t.id !== c.id && t.id !== g.userClub && Math.abs(clubStrengthApprox(t) - p.ovr - 3) < 5);
    if (!targets.length) continue;
    moveLoan(p, pick(targets).id, rint(50, 100));
  }
}
const clubStrengthApprox = (c: Club) => 40 + c.rep * 0.47;

function aiSignFree(c: Club, free: Player[]) {
  const need = weakestGroup(c.id);
  const lvl = clubStrengthApprox(c);
  let best: Player | undefined;
  for (const p of free) {
    if (p.club !== -1 || p.retiring || GROUP(p.best) !== need.grp) continue;
    if (p.ovr < lvl - 12 || p.ovr > lvl + 6) continue;
    if (!best || p.ovr > best.ovr) best = p;
  }
  if (best) moveTransfer(best, c.id, 0, { wage: Math.max(200, Math.round(clubWageLevel(c.id, best.ovr) * 0.8 / 50) * 50), years: rint(1, 2), status: 3, bonus: 0 });
}

/** Offers past their deadline lapse, and their inbox messages stop asking for an answer. */
function expireOffers() {
  const g = W.g;
  // expire stale offers
  for (const o of g.offers) if (o.status === 'pending' && g.day > o.window) o.status = 'withdrawn';
  g.offers = g.offers.filter(o => g.day - o.day < 60);
  // inbox actions that can no longer be taken stop asking for one
  for (const m of g.inbox) {
    if (!m.action || m.done) continue;
    if (m.action === 'offer' && g.offers.find(o => o.id === m.ref)?.status !== 'pending') m.done = true;
    else if (m.action === 'job' && g.day - m.day > 21) m.done = true;
  }
}

/** AI interest in the user's listed players, and occasional unsolicited bids. */
export function aiInterestInUser() {
  const g = W.g;
  expireOffers();
  if (g.userClub < 0 || !isTransferWindow(g.day, g.season)) return;
  for (const p of squad(g.userClub)) {
    if (p.loan) continue;
    const listed = p.listed, loanL = p.loanListed;
    const pBid = listed ? 0.35 : loanL ? 0.3 : p.status <= 1 ? 0.03 : 0.012;
    if (!chance(pBid)) continue;
    const buyers = g.clubs.filter(c => !c.isNat && !c.virtual && c.league && c.id !== g.userClub && (loanL ? clubStrengthApprox(c) >= p.ovr - 8 && clubStrengthApprox(c) <= p.ovr + 4 : c.tBudget >= playerValue(p, g.day) * 0.7 && clubStrengthApprox(c) <= p.ovr + 6 && clubStrengthApprox(c) >= p.ovr - 10));
    if (!buyers.length) continue;
    // clubs sound the player out first: most bids come from clubs he'd consider (a few still fall through)
    const keen = shuffle(buyers).slice(0, 14).filter(c => loanL || interest(p, c.id).score > -4);
    const b = keen.length ? (chance(0.1) ? pick(buyers) : pick(keen)) : chance(0.15) ? pick(buyers) : undefined;
    if (!b) continue;
    if (loanL) aiBidForUser(b, p, 0, true);
    else aiBidForUser(b, p, Math.round(playerValue(p, g.day) * rfl(listed ? 0.6 : 0.85, listed ? 1.0 : 1.3) / 50000) * 50000);
  }
}

/** AI contract renewals & releases at clubs (called monthly). */
export function aiContracts() {
  const g = W.g, season = seasonOfDay(g.day);
  for (const k in g.players) {
    const p = g.players[k];
    if (p.club < 0 || isUserClub(p.club) || p.loan) continue;
    const c = g.clubs[p.club];
    if (c.isNat) continue;
    if (p.until <= season + 1 && !p.retiring) {
      const ag = age(p);
      const keep = (p.status <= 3 && ag < 33) || (p.pa - p.ovr > 8 && ag < 23);
      if (keep && chance(0.25)) { p.until = season + 1 + (ag > 30 ? 1 : rint(2, 4)); p.wage = Math.round(Math.max(p.wage, wageDemand(p, p.club, p.status) * 0.95) / 50) * 50; }
    }
  }
  // user's expiring contracts reminder (January)
  const d = new Date(Date.UTC(2026, 6, 1) + g.day * 86400000);
  if (g.userClub >= 0 && d.getUTCMonth() === 0) {
    const exp = squad(g.userClub).filter(p => !p.loan && p.until <= season + 1);
    if (exp.length) msg('Expiring contracts', `${exp.length} player${exp.length > 1 ? 's are' : ' is'} out of contract this summer: ${exp.slice(0, 8).map(shortName).join(', ')}${exp.length > 8 ? '…' : ''}. From now they can agree pre-contracts with other clubs.`, 'Director of Football', { kind: 'contract' });
  }
}

/** Free agents asking to join (user) or being culled. */
export function freeAgentUpkeep() {
  const g = W.g;
  for (const k in g.players) {
    const p = g.players[k];
    if (p.club !== -1) continue;
    const ag = age(p);
    const idle = g.day - p.joined;
    if ((ag >= 33 && chance(0.1)) || ag >= 36 || (p.ovr < 45 && chance(0.12)) || (idle > 150 && chance(ag <= 21 && p.pa >= 70 ? 0.05 : 0.25))) { delete g.players[k]; continue; }
    p.cond = Math.min(100, p.cond + 1); p.sharp = Math.max(10, p.sharp - 1);
  }
  touch();
}

export function exportSellOn(p: Player) { return (p as any).sellOn as { club: number; pct: number } | undefined; }
export { gauss };
