import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { Club, Staff, StaffRole, Finances } from '../../engine/types';
import { W, money, squad, seasonLabel, fmtDate, clubName, age, MENTALITY } from '../../engine/util';
import { leagueDef, estRevenue, STAFF_ROLES } from '../../engine/world';
import { clubStaff, staffBill, staffPool, hireStaff, fireStaff, facilityUpgradeCost, facilityUpgradeDays, startFacilityUpgrade, expansionCost, startExpansion, FAC_NAMES, MARKETING, marketingCost, adjustBudgets } from '../../engine/club';
import { wageBill } from '../../engine/transfers';
import { clubInterests, objectiveProgress, leaguePos } from '../../engine/manager';
import { askBoard } from '../../engine/actions';
import { clubStrength } from '../../engine/team';
import { attendanceFor } from '../../engine/matchday';
import { nextFixture } from '../../engine/comps';
import { FOCUS_NAMES } from '../../engine/player';
import { flag, nationName } from '../../data/nations';
import { nav, refresh, toast } from '../store';
import { Card, Tabs, Bar, Crest, Ovr, PlayerRow, Empty, Seg, Stepper, moneyStep, condColor, Sheet } from '../components';

export function ClubScreen({ tab0 }: { tab0?: string }) {
  const g = W.g;
  const [t, setT] = useState(tab0 === 'board' ? 'Board' : tab0 ?? 'Board');
  if (g.userClub < 0) return <div class="main"><Empty t="You are not managing a club." /></div>;
  const c = g.clubs[g.userClub];
  return <div class="main">
    <Tabs tabs={['Board', 'Finances', 'Stadium', 'Facilities', 'Staff', 'Commercial', 'History']} on={t} set={setT} />
    {t === 'Board' && <Board c={c} />}
    {t === 'Finances' && <FinancesTab c={c} />}
    {t === 'Stadium' && <Stadium c={c} />}
    {t === 'Facilities' && <Facilities c={c} />}
    {t === 'Staff' && <StaffTab c={c} />}
    {t === 'Commercial' && <Commercial c={c} />}
    {t === 'History' && <ClubHistory c={c} />}
  </div>;
}

function Board({ c }: { c: Club }) {
  const g = W.g, m = g.manager;
  return <>
    <Card title="Club vision"><div class="flex wrap" style={{ gap: '6px' }}>{clubInterests(c).map(i => <span class="tag b">{i}</span>)}</div>
      <div class="muted small mt">The board judge you on the objectives below. Confidence also reacts to individual results relative to expectations.</div></Card>
    <Card title="Objectives" flush>{m.objectives.map(o => { const p = objectiveProgress(o); return <div class="row"><span>{p.met === true ? '✅' : p.met === false ? '❌' : p.behind ? '⚠️' : '⏳'}</span><div class="grow"><div class="nm" style={{ whiteSpace: 'normal' }}>{o.text}</div><div class="sub">{o.importance} · {p.text}</div></div></div>; })}</Card>
    <Card title="Confidence">
      {[['Board', m.confBoard], ['Supporters', m.confFans], ['Players', m.confPlayers]].map(([l, v]) => <div class="mb"><div class="flex between small"><span>{l}</span><b>{Math.round(v as number)}</b></div><Bar v={v as number} /></div>)}
    </Card>
    <Card title="Requests">
      <div class="btns"><button class="btn" onClick={() => { toast(askBoard('transfer')); refresh(); }}>Ask for more transfer funds</button><button class="btn" onClick={() => { toast(askBoard('wages')); refresh(); }}>Ask for a bigger wage budget</button></div>
      <div class="muted small mt">The board will only listen once a month, and only if they are happy with you and the club is in the black.</div>
    </Card>
  </>;
}

const INC: [keyof Finances, string][] = [['tv', 'TV & league'], ['gate', 'Matchday'], ['merch', 'Merchandise'], ['spons', 'Sponsorship'], ['prize', 'Prize money'], ['transIn', 'Player sales'], ['other', 'Other / owner']];
const EXP: [keyof Finances, string][] = [['wages', 'Player wages'], ['staff', 'Staff wages'], ['transOut', 'Transfers'], ['facilities', 'Facilities'], ['stadium', 'Stadium'], ['youth', 'Youth academy'], ['scouting', 'Scouting'], ['marketing', 'Marketing']];

function FinancesTab({ c }: { c: Club }) {
  const g = W.g;
  const wb = wageBill(c.id), sb = staffBill(c.id);
  const f = c.fin;
  const inc = INC.reduce((s, [k]) => s + Math.max(0, f[k]), 0);
  const exp = EXP.reduce((s, [k]) => s + f[k], 0) + Math.max(0, -f.other);
  const [shift, setShift] = useState(0);
  return <>
    <Card title="Overview"><div class="kv">
      <span>Bank balance</span><span class={c.bal < 0 ? 'bad' : ''}>{money(c.bal)}</span>
      <span>Transfer budget</span><span>{money(c.tBudget)}</span>
      <span>Wage budget</span><span>{money(c.wBudget)}/wk</span>
      <span>Player wages</span><span class={wb > c.wBudget ? 'bad' : ''}>{money(wb)}/wk</span>
      <span>Staff wages</span><span>{money(sb)}/wk</span>
      <span>Projected revenue</span><span>{money(estRevenue(c))}/yr</span>
    </div></Card>
    <BudgetSlider c={c} wb={wb} shift={shift} setShift={setShift} />
    <div class="wide2">
      <Card title={`Income ${seasonLabel(g.season)}`}>{INC.map(([k, l]) => <div class="flex between small" style={{ padding: '3px 0' }}><span class="muted">{l}</span><b>{money(Math.max(0, f[k]))}</b></div>)}<hr /><div class="flex between"><b>Total</b><b class="good">{money(inc)}</b></div></Card>
      <Card title="Expenditure">{EXP.map(([k, l]) => <div class="flex between small" style={{ padding: '3px 0' }}><span class="muted">{l}</span><b>{money(f[k])}</b></div>)}{f.other < 0 && <div class="flex between small"><span class="muted">Operating costs</span><b>{money(-f.other)}</b></div>}<hr /><div class="flex between"><b>Total</b><b class="bad">{money(exp)}</b></div></Card>
    </div>
    {c.finHist.length > 0 && <Card title="Previous seasons" flush><table class="t"><thead><tr><th>Season</th><th class="n">Income</th><th class="n">Spend</th><th class="n">Balance</th></tr></thead><tbody>{c.finHist.slice().reverse().map(h => <tr><td>{seasonLabel(h.season)}</td><td class="n">{money(h.inc)}</td><td class="n">{money(h.exp)}</td><td class="n">{money(h.bal)}</td></tr>)}</tbody></table></Card>}
  </>;
}

function Stadium({ c }: { c: Club }) {
  const g = W.g;
  const f = nextFixture(c.id);
  const homeF = f && f.h === c.id ? f : undefined;
  const [seats, setSeats] = useState(Math.round(Math.max(1000, c.cap * 0.1) / 500) * 500);
  const lg = leagueDef(c.league);
  const ref = 8 + Math.pow((lg?.rep ?? 50) / 100, 2.5) * 45 + Math.pow(c.rep / 100, 3) * 25;
  const setTicket = (v: number) => { c.ticket = Math.max(3, Math.round(v)); refresh(); };
  const homeLeague = Object.values(g.fixtures).filter(x => x.h === c.id && x.played && x.att && g.comps[x.comp]?.kind === 'league');
  const avg = homeLeague.length ? homeLeague.reduce((s, x) => s + x.att!, 0) / homeLeague.length : 0;
  return <>
    <Card title={c.stadium}><div class="kv">
      <span>Capacity</span><span>{c.cap.toLocaleString()}</span>
      <span>Supporter base</span><span>{c.fans.toLocaleString()}</span>
      <span>Average league crowd</span><span>{avg ? `${Math.round(avg).toLocaleString()} (${Math.round(avg / c.cap * 100)}%)` : '—'}</span>
      <span>Fan mood</span><span>{Math.round(c.fanMood)}/100</span>
    </div></Card>
    <Card title="Ticket prices">
      <div class="flex between"><span>Matchday ticket</span><b>{money(c.ticket)}</b></div>
      <input type="range" min={3} max={Math.round(ref * 3)} value={c.ticket} onInput={e => setTicket(+(e.target as HTMLInputElement).value)} />
      <div class="muted small">League-typical price ≈ {money(ref)}. Higher prices earn more per head but shrink crowds and annoy supporters.</div>
      {homeF && <div class="small mt">Next home game ({clubName(homeF.a)}): expected crowd <b>{attendanceFor(homeF).toLocaleString()}</b> → about {money(attendanceFor(homeF) * c.ticket)}</div>}
    </Card>
    <Card title="Expand the stadium">
      {c.build?.kind === 'expand' ? <div>🏗 Adding {c.build.seats?.toLocaleString()} seats — complete {fmtDate(c.build.done)}.</div> : <>
        <label class="f"><span>Extra seats: {seats.toLocaleString()}</span><input type="range" min={500} max={Math.max(5000, Math.round(c.cap * 0.6 / 500) * 500)} step={500} value={seats} onInput={e => setSeats(+(e.target as HTMLInputElement).value)} /></label>
        <div class="kv small mb"><span>Cost</span><span>{money(expansionCost(c, seats))}</span><span>Build time</span><span>~{Math.round((150 + seats / 40) / 30)} months</span></div>
        <button class="btn block" disabled={!!c.build} onClick={() => { const e = startExpansion(c, seats); toast(e || 'Construction has begun!'); refresh(); }}>Start construction</button>
        {c.build && <div class="muted small mt">Other building work is in progress.</div>}
      </>}
    </Card>
  </>;
}

function Facilities({ c }: { c: Club }) {
  const keys = Object.keys(FAC_NAMES) as (keyof Club['fac'])[];
  const desc: Record<string, string> = { train: 'Faster player development for the whole squad.', youth: 'Better quality youth intakes and faster academy development.', recruit: 'Bigger intakes and more foreign talent in the academy.', medical: 'Fewer and shorter injuries.' };
  return <>
    {c.build && <Card><div>🏗 {c.build.kind === 'expand' ? `Stadium expansion (+${c.build.seats} seats)` : `Upgrading ${FAC_NAMES[c.build.what as keyof Club['fac']]}`} — complete {fmtDate(c.build.done)}</div></Card>}
    {keys.map(k => <Card title={FAC_NAMES[k]} right={<b>{c.fac[k]}/10</b>}>
      <Bar v={c.fac[k]} max={10} />
      <div class="muted small mt">{desc[k]}</div>
      <div class="flex between mt"><span class="small">Upgrade: {money(facilityUpgradeCost(c, k))} · {Math.round(facilityUpgradeDays(c, k) / 30)} months</span>
        <button class="btn sm" disabled={!!c.build || c.fac[k] >= 10} onClick={() => { if (!confirm(`Spend ${money(facilityUpgradeCost(c, k))} upgrading ${FAC_NAMES[k].toLowerCase()}?`)) return; const e = startFacilityUpgrade(c, k); toast(e || 'Work has started'); refresh(); }}>Upgrade</button></div>
    </Card>)}
  </>;
}

const ROLE_KEYS: Record<StaffRole, [keyof Staff, string][]> = {
  ASS: [['tac', 'Tactics'], ['mot', 'Motivation'], ['coa', 'Coaching']], COA: [['coa', 'Coaching'], ['tac', 'Tactics'], ['mot', 'Motivation']], GKC: [['coa', 'GK coaching']],
  FIT: [['phy', 'Fitness']], SCO: [['jA', 'Judging ability'], ['jP', 'Judging potential']], PHY: [['phy', 'Physiotherapy']], YTH: [['yth', 'Youth coaching'], ['jP', 'Judging potential']], ANA: [['tac', 'Analysis'], ['jA', 'Judging ability']],
};
function StaffTab({ c }: { c: Club }) {
  const staff = clubStaff(c.id).slice().sort((a, b) => a.role.localeCompare(b.role));
  const [hire, setHire] = useState<StaffRole | ''>('');
  const row = (s: Staff, act: preact.ComponentChildren) => <div class="row">
    <div class="grow"><div class="nm">{flag(s.nat)} {s.name}</div><div class="sub">{STAFF_ROLES[s.role]} · {s.age} · {money(s.wage)}/wk · {ROLE_KEYS[s.role].map(([k, l]) => `${l} ${s[k]}`).join(' · ')}</div></div>
    <Ovr v={Math.max(...ROLE_KEYS[s.role].map(([k]) => s[k] as number))} />{act}
  </div>;
  return <>
    <Card title={`Staff (${staff.length}/22) · ${money(staffBill(c.id))}/wk`} flush>
      {staff.map(s => row(s, <button class="btn sm bad" onClick={() => { if (confirm(`Dismiss ${s.name}? Compensation is due on the remaining contract.`)) { const cost = fireStaff(s); toast(`Dismissed. Compensation ${money(cost)}.`); refresh(); } }}>✕</button>))}
    </Card>
    <Card title="Hire staff"><div class="flex wrap" style={{ gap: '6px' }}>{(Object.keys(STAFF_ROLES) as StaffRole[]).map(r => <button class="btn sm" onClick={() => setHire(r)}>{STAFF_ROLES[r]}</button>)}</div>
      <div class="muted small mt">Coaches speed up development, scouts reveal attributes and potential, the youth head improves intakes, physios and fitness coaches cut injuries and speed recovery, analysts sharpen opposition reports.</div></Card>
    {hire && <Sheet title={`Available: ${STAFF_ROLES[hire]}`} onClose={() => setHire('')}>
      <div class="card flush">{staffPool(hire).slice(0, 40).map(s => row(s, <button class="btn sm pri" onClick={() => { const e = hireStaff(c, s); toast(e || `${s.name} has joined.`); refresh(); }}>Hire</button>))}{!staffPool(hire).length && <Empty t="Nobody available right now." />}</div>
    </Sheet>}
  </>;
}

function Commercial({ c }: { c: Club }) {
  return <>
    <Card title="Sponsorship"><div class="kv">
      <span>Shirt sponsor</span><span>{c.sponsor.name}</span><span>Value</span><span>{money(c.sponsor.value)}/yr until {c.sponsor.until}</span>
      <span>Kit supplier</span><span>{c.kitDeal.name}</span><span>Value</span><span>{money(c.kitDeal.value)}/yr until {c.kitDeal.until}</span>
    </div><div class="muted small mt">Deals renew automatically based on club reputation and marketing reach.</div></Card>
    <Card title="Marketing campaign">
      {MARKETING.map((l, i) => <button class={`pick${c.marketing === i ? ' on' : ''}`} onClick={() => { c.marketing = i; refresh(); }}><b>{l}</b><small>{i ? `${money(marketingCost({ ...c, marketing: i }))}/month · grows the fan base, merchandise and future sponsorship` : 'No marketing spend.'}</small></button>)}
    </Card>
  </>;
}

function ClubHistory({ c }: { c: Club }) {
  return <>
    <Card title={`Trophies (${c.trophies.length})`} flush>{c.trophies.slice().reverse().map(t => <div class="row"><span class="icbox gold"><Icon n="trophy" size={18} /></span><div class="grow nm">{t.comp}</div><span class="muted">{seasonLabel(t.season)}</span></div>)}{!c.trophies.length && <Empty t="No trophies won since the game began." />}</Card>
    <Card title="League finishes" flush>{c.history.slice().reverse().map(h => <div class="row"><span class="muted">{seasonLabel(h.season)}</span><div class="grow">{leagueDef(h.league)?.name ?? h.league}</div><b>{h.pos}</b></div>)}{!c.history.length && <Empty t="History builds up as seasons finish." />}</Card>
  </>;
}

// ---------- any club (read-only) ----------
export function ClubInfo({ id }: { id: number }) {
  const g = W.g;
  const c = g.clubs[id];
  const [t, setT] = useState('Squad');
  if (!c) return <div class="main"><Empty t="Club not found." /></div>;
  const ps = squad(id).filter(p => !p.youth).sort((a, b) => b.ovr - a.ovr);
  const pos = c.league ? leaguePos(id) : 0;
  return <div class="main">
    <div class="card flex"><Crest c={c} lg /><div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: '17px' }}>{c.name}</div><div class="muted small">{flag(c.nation)} {c.isNat ? 'National team' : `${leagueDef(c.league)?.name ?? 'Domestic football'}${pos ? ` · ${pos}th` : ''}`}</div><div class="muted small">Manager: {c.mgr.name}</div></div><Ovr v={Math.round(clubStrength(id))} /></div>
    <Tabs tabs={['Squad', 'Info']} on={t} set={setT} />
    {t === 'Squad' && <Card flush>{ps.map(p => <PlayerRow p={p} />)}</Card>}
    {t === 'Info' && <Card><div class="kv">
      <span>Reputation</span><span>{Math.round(c.rep)}</span><span>Stadium</span><span>{c.stadium} ({c.cap.toLocaleString()})</span>
      <span>Formation</span><span>{c.tactic.formation}</span><span>Approach</span><span>{c.tactic.style ?? MENTALITY[c.tactic.mentality]}</span>
      {!c.isNat && <><span>Balance</span><span>{money(c.bal)}</span><span>Trophies</span><span>{c.trophies.length}</span></>}
    </div></Card>}
  </div>;
}

// ---------- training ----------
const TEAM_FOCUS = ['Balanced', 'Fitness', 'Tactical', 'Attacking', 'Defending', 'Technical'];
export function Training() {
  const g = W.g;
  if (g.userClub < 0) return <div class="main"><Empty t="No club." /></div>;
  const ps = squad(g.userClub).filter(p => !p.loan || p.loan.from !== g.userClub).sort((a, b) => a.cond - b.cond);
  return <div class="main">
    <Card title="Team training">
      <label class="f"><span>Intensity</span><Seg opts={[{ v: 0, l: 'Light' }, { v: 1, l: 'Normal' }, { v: 2, l: 'Intense' }]} on={g.training.intensity} set={v => { g.training.intensity = v; refresh(); }} /></label>
      <div class="muted small mb">{['Faster recovery and fewer training injuries, but slower development.', 'A sensible balance.', 'Quicker development but players recover more slowly and pick up more knocks.'][g.training.intensity]}</div>
      <label class="f"><span>Team focus</span><select value={g.training.focus} onChange={e => { g.training.focus = (e.target as HTMLSelectElement).value; refresh(); }}>{TEAM_FOCUS.map(f => <option>{f}</option>)}</select></label>
      <div class="muted small">"Tactical" makes the squad learn your formation and style much faster.</div>
    </Card>
    <Card title="Fitness & individual focus" flush>
      {ps.map(p => <PlayerRow p={p} sub={<><span style={{ color: condColor(p.cond) }}>{Math.round(p.cond)}%</span> · sharp {Math.round(p.sharp)}% · {p.jaded > 60 ? <b class="bad">jaded</b> : p.jaded > 35 ? 'tiring' : 'fresh'}{p.focus ? ` · focus: ${p.focus}` : ''}{p.posTrain ? ` · learning ${p.posTrain}` : ''}</>} right={<select style={{ width: '110px', padding: '5px 6px', fontSize: '12px' }} value={p.focus ?? ''} onClick={e => e.stopPropagation()} onChange={e => { p.focus = (e.target as HTMLSelectElement).value || undefined; refresh(); }}><option value="">No focus</option>{FOCUS_NAMES.map(f => <option>{f}</option>)}</select>} />)}
    </Card>
  </div>;
}
export { age };

/** Slide money between the transfer budget and the weekly wage budget (£1 a week = £52 of transfer budget). */
function BudgetSlider({ c, wb, shift, setShift }: { c: Club; wb: number; shift: number; setShift: (v: number) => void }) {
  const min = -Math.max(0, c.wBudget - wb);          // can't cut the wage budget below what you already pay
  const max = Math.floor(c.tBudget / 52);            // can't spend more transfer budget than you have
  const span = max - min;
  const step = span > 200000 ? 1000 : span > 40000 ? 500 : span > 8000 ? 100 : 10;
  const snap = (raw: number) => raw >= max ? max : raw <= min ? min : Math.max(min, Math.min(max, Math.round(raw / step) * step));
  const v = snap(shift);
  const t2 = c.tBudget - v * 52, w2 = c.wBudget + v;
  const room = w2 - wb;
  // the bar shows each budget as a share of the total spending power for one season (wages over 52 weeks)
  const tShare = t2 / Math.max(1, t2 + w2 * 52) * 100;
  return <Card title="Transfer ↔ wage budget">
    <div class="flex between small"><span class="muted"><i class="kitdot" style={{ background: 'var(--acc)' }} /> Transfer budget</span><span class="muted">Wage budget <i class="kitdot" style={{ background: '#7ab8ff' }} /></span></div>
    <div class="flex between"><b class="big2">{money(t2)}</b><b class="big2">{money(w2)}<span class="muted small">/wk</span></b></div>
    <div class="splitbar mt"><i style={{ width: tShare + '%' }} /></div>
    <div class="flex" style={{ gap: '8px', alignItems: 'center' }}>
      <button class="btn sm fine" disabled={snap(v - step) === v} onClick={() => setShift(snap(v - step))} aria-label="Fine-tune toward transfers">−</button>
      <input class="budget-range grow" type="range" min={min} max={max} step={1} value={v} disabled={span <= 0}
        onInput={e => setShift(snap(+(e.target as HTMLInputElement).value))} aria-label="Move money between transfer and wage budget" />
      <button class="btn sm fine" disabled={snap(v + step) === v} onClick={() => setShift(snap(v + step))} aria-label="Fine-tune toward wages">+</button>
    </div>
    <div class="flex between tiny muted"><span>◀ more for transfers</span><span>more for wages ▶</span></div>
    <div class="small mt">{v === 0 ? <span class="muted">Slide to move money between the two budgets.</span>
      : v > 0 ? <>Moving <b>{money(v * 52)}</b> of transfer budget into wages (<b>+{money(v)}/wk</b>).</>
      : <>Moving <b>{money(-v)}/wk</b> of wage budget into transfers (<b>+{money(-v * 52)}</b>).</>}</div>
    <div class={`small ${room < c.wBudget * 0.03 ? 'warn' : 'muted'}`}>Room for new wages after this: {money(Math.max(0, room))}/wk (you pay {money(wb)}/wk now).</div>
    <div class="btns mt">
      <button class="btn pri" style={{ flex: 1 }} disabled={!v} onClick={() => { if (adjustBudgets(c, v)) { toast('Budgets updated'); setShift(0); } else toast('Not possible'); refresh(); }}>Apply</button>
      <button class="btn" disabled={!v} onClick={() => setShift(0)}>Reset</button>
    </div>
    <div class="tiny muted mt">Use − and + to fine-tune in steps of {money(step)}/wk ({money(step * 52)} of transfer budget). £1 a week of wages costs £52 of transfer budget over a season. You can't cut the wage budget below what you already pay your squad.</div>
  </Card>;
}
