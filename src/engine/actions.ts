// User-initiated actions: bids, contracts, loans, squad admin. Thin wrappers that enforce the rules.
import { ContractOffer, Player, TransferOffer } from './types';
import { respondToBid, negotiateContract, minStatusAt, moveTransfer, moveLoan, endLoan, releasePlayer, canAffordWage, wageBill, wageDemand, askingPrice, interest } from './transfers';
import { isTransferWindow, seasonPlan } from './calendar';
import { seasonOfDay, playerValue } from './player';
import { W, touch, shortName, money, age, clubName, fmtDate, isUserClub } from './util';
import { assignStatuses } from './world';

export function windowOpen(): boolean { return isTransferWindow(W.g.day, W.g.season); }
/** Today is the last day of a transfer window (and the manager has a club to do deals for). */
export function isDeadlineDay(): boolean {
  const g = W.g, p = seasonPlan(g.season);
  return g.userClub >= 0 && (g.day === p.summerClose || g.day === p.winterClose);
}

export interface BidOpts { loan?: boolean; wagePct?: number; sellOn?: number; instalments?: number }
export interface BidOutcome { ok: boolean; status: 'accepted' | 'rejected' | 'countered' | 'error'; text: string; counter?: number; offer?: TransferOffer }

/** Place a bid (or loan request) for a player at another club. */
export function userBid(pid: number, fee: number, o: BidOpts = {}): BidOutcome {
  const g = W.g, p = g.players[pid];
  if (g.userClub < 0) return { ok: false, status: 'error', text: 'You are not managing a club.' };
  const me = g.clubs[g.userClub];
  if (!p || p.club < 0) return { ok: false, status: 'error', text: 'That player is a free agent — offer him a contract instead.' };
  if (isUserClub(p.club)) return { ok: false, status: 'error', text: 'He already plays for you.' };
  if (p.loan) return { ok: false, status: 'error', text: `${shortName(p)} is on loan at ${clubName(p.club)} and cannot be signed right now.` };
  if (g.clubs[p.club].isNat) return { ok: false, status: 'error', text: 'Not possible.' };
  if (!windowOpen()) return { ok: false, status: 'error', text: 'The transfer window is closed. You can still sign free agents.' };
  const upfront = o.instalments ? fee / (o.instalments + 1) : fee;
  if (!o.loan && upfront > me.tBudget) return { ok: false, status: 'error', text: `That is more than your transfer budget (${money(me.tBudget)}).` };
  let offer = g.offers.find(x => x.byUser && x.player === pid && (x.status === 'pending' || x.status === 'countered'));
  if (!offer) {
    offer = { id: g.nextId++, player: pid, from: g.userClub, to: p.club, fee: o.loan ? 0 : fee, loan: o.loan, loanWagePct: o.wagePct, sellOn: o.sellOn, instalments: o.instalments, status: 'pending', day: g.day, rounds: 0, byUser: true, window: g.day + 14 };
    g.offers.push(offer);
  } else {
    offer.fee = o.loan ? 0 : fee; offer.loanWagePct = o.wagePct; offer.sellOn = o.sellOn; offer.instalments = o.instalments; offer.rounds++;
  }
  const r = respondToBid(offer);
  if (r.status === 'accepted') {
    if (o.loan) {
      const w = p.wage * (o.wagePct ?? 100) / 100;
      if (!canAffordWage(g.userClub, w)) { offer.status = 'rejected'; return { ok: false, status: 'error', text: `His share of wages (${money(w)}/wk) would break your wage budget.` }; }
      moveLoan(p, g.userClub, o.wagePct ?? 100);
      offer.status = 'done';
      return { ok: true, status: 'accepted', text: `${shortName(p)} joins on loan until the end of the season.`, offer };
    }
    offer.status = 'agreed';
    return { ok: true, status: 'accepted', text: r.text + ' Now agree personal terms.', offer };
  }
  offer.status = r.status === 'countered' ? 'countered' : 'rejected';
  offer.counterFee = r.counter;
  return { ok: false, status: r.status, text: r.text, counter: r.counter, offer };
}

/** Agreed fee awaiting personal terms? */
export function agreedOffer(pid: number): TransferOffer | undefined {
  return W.g.offers.find(o => o.byUser && o.player === pid && o.status === 'agreed');
}

/** counted: this attempt used up one round of talks. ended: talks are over (deal done or broken down). */
export interface TermsOutcome { ok: boolean; text: string; demand?: ContractOffer; done?: boolean; counted?: boolean; ended?: boolean }

/** Offer contract terms to a transfer target, a free agent or one of your own players (renewal). */
/** Offers made so far in the current contract talks, per player (reset when talks end). */
const talkRounds = new Map<number, number>();
export function talkRound(pid: number): number { return talkRounds.get(pid) ?? 0; }
export function offerTerms(pid: number, c: ContractOffer): TermsOutcome {
  const g = W.g, p = g.players[pid];
  const uc = g.userClub;
  if (uc < 0 || !p) return { ok: false, text: 'Not possible.' };
  const own = p.club === uc && !p.loan;
  const agreed = agreedOffer(pid);
  if (!own && !agreed && p.club !== -1) return { ok: false, text: 'Agree a fee with his club first.' };
  const extra = own ? c.wage - p.wage : c.wage;
  if (extra > 0 && !canAffordWage(uc, extra, wageBill(uc))) return { ok: false, text: `That would take you over your wage budget (${money(g.clubs[uc].wBudget)}/wk; currently ${money(wageBill(uc))}/wk).` };
  if (own && age(p) < 17 && c.years > 3) return { ok: false, text: 'Players under 17 can sign for at most 3 years.' };
  if (p.talks && p.talks.club === uc && g.day < p.talks.until) return { ok: false, text: `${shortName(p)} isn't ready to talk again until ${fmtDate(p.talks.until)}.`, ended: true };
  const round = talkRound(pid);
  const r = negotiateContract(p, uc, c, round);
  if (!r.accepted) {
    if (r.ended) talkRounds.delete(pid); else talkRounds.set(pid, round + 1);
    return { ok: false, text: r.text, demand: r.demand, counted: true, ended: r.ended };
  }
  talkRounds.delete(pid);
  p.talks = undefined;
  if (own) {
    p.wage = c.wage; p.until = seasonOfDay(g.day) + c.years; p.status = c.status; p.rc = c.rc; p.morale = Math.min(100, p.morale + 8); p.wantsAway = false;
    if (p.youth && age(p) >= 17 && c.status <= 4) p.youth = false;
    touch();
    return { ok: true, text: `${shortName(p)} has signed a new ${c.years}-year contract worth ${money(c.wage)} a week.`, done: true };
  }
  const fee = agreed?.fee ?? 0;
  if (fee > 0 && agreed?.instalments) {
    // pay the remainder over the following seasons (simplified: booked against the balance now, budget only the first part)
    moveTransfer(p, uc, fee, c, agreed.sellOn ?? 0);
    g.clubs[uc].tBudget += fee - fee / (agreed.instalments + 1);
  } else moveTransfer(p, uc, fee, c, agreed?.sellOn ?? 0);
  if (c.bonus) { g.clubs[uc].bal -= c.bonus; g.clubs[uc].fin.other -= c.bonus; }
  if (agreed) agreed.status = 'done';
  assignStatuses(uc);
  return { ok: true, text: `${shortName(p)} has signed for ${g.clubs[uc].name}${fee ? ' for ' + money(fee) : ' on a free transfer'}!`, done: true };
}

/** Suggested opening contract offer. */
export function suggestTerms(p: Player): ContractOffer {
  const uc = W.g.userClub;
  const ag = age(p);
  const status = p.club === uc ? p.status : 2;
  const wage = wageDemand(p, uc, Math.min(status, 4));
  return { wage: Math.round(wage * 0.85 / 50) * 50, years: ag >= 33 ? 1 : ag >= 30 ? 2 : ag <= 21 ? 5 : 4, status: Math.min(status, minStatusAt(p, uc)), bonus: Math.round(wage * 2 / 100) * 100 };
}

export function recallLoan(pid: number): string {
  const p = W.g.players[pid];
  if (!p?.loan || p.loan.from !== W.g.userClub) return 'Not on loan from you.';
  if (W.g.day - p.joined < 30) return 'Loans can only be cut short after a month.';
  endLoan(p, true);
  return `${shortName(p)} has been recalled.`;
}

export function toggleListed(pid: number) { const p = W.g.players[pid]; p.listed = !p.listed; if (p.listed) p.loanListed = false; p.morale = Math.max(0, p.morale - (p.listed && p.status <= 2 ? 10 : 0)); }
export function toggleLoanListed(pid: number) { const p = W.g.players[pid]; p.loanListed = !p.loanListed; if (p.loanListed) p.listed = false; }
/** Bulk listing for several of the user's players at once. Returns a summary line. */
export function setListing(ids: number[], mode: 'transfer' | 'loan' | 'none'): string {
  let n = 0;
  for (const id of ids) {
    const p = W.g.players[id];
    if (!p || !isUserClub(p.club) || p.loan || p.school) continue;
    const was = p.listed;
    p.listed = mode === 'transfer'; p.loanListed = mode === 'loan';
    if (p.listed && !was && p.status <= 2) p.morale = Math.max(0, p.morale - 10);
    n++;
  }
  touch();
  const who = n === 1 ? '1 player' : `${n} players`;
  return mode === 'transfer' ? `${who} added to the transfer list.` : mode === 'loan' ? `${who} made available for loan.` : `${who} taken off the lists.`;
}
export function release(pid: number): string {
  const p = W.g.players[pid];
  const cost = releasePlayer(p);
  return `${shortName(p)} has been released. Severance: ${money(cost)}.`;
}
export function promoteYouth(pid: number) { const p = W.g.players[pid]; if (!p || p.school) return; p.youth = false; p.status = Math.min(p.status, 5); touch(); }
export function demoteYouth(pid: number) { const p = W.g.players[pid]; if (age(p) <= 19) { p.youth = true; p.status = 6; touch(); } }

/** Quick summary shown on a player page for a would-be signing. */
export function signingOutlook(p: Player) {
  const uc = W.g.userClub;
  const it = interest(p, uc);
  // -8 < score: keen; -22 < score <= -8: will listen, but only for a higher wage; below that he won't talk
  const why = it.ok ? 'Interested' : it.score > -22 ? `Reluctant (${it.why.toLowerCase()}): he would want a higher wage` : `Won't talk: ${it.why.toLowerCase()}`;
  return { ask: p.club >= 0 ? askingPrice(p, uc) : 0, value: playerValue(p, W.g.day), wage: wageDemand(p, uc, 2), interested: it.ok, refuses: it.score <= -22, why };
}

/** Ask the board for more money (once a month). */
export function askBoard(kind: 'transfer' | 'wages'): string {
  const g = W.g, c = g.clubs[g.userClub], m = g.manager;
  const last = (g as any).lastBoardAsk ?? -999;
  if (g.day - last < 30) return 'The board will not discuss finances again so soon.';
  (g as any).lastBoardAsk = g.day;
  const ok = m.confBoard > 65 && c.bal > 0;
  if (!ok) { m.confBoard = Math.max(0, m.confBoard - 2); return 'The board turned down your request. Results and finances must improve first.'; }
  if (kind === 'transfer') { const add = Math.round(Math.max(c.bal * 0.1, 1e5) / 1e5) * 1e5; c.tBudget += add; return `The board found an extra ${money(add)} for transfers.`; }
  const add = Math.round(c.wBudget * 0.06 / 100) * 100; c.wBudget += add; return `The board raised the wage budget by ${money(add)} a week.`;
}
