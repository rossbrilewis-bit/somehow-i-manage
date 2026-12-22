import { useState } from 'preact/hooks';
import { Player, POSITIONS } from '../../engine/types';
import { W, age, money, clubName, fmtDate, shortName, squad, loanedOut, fullName, isUserClub } from '../../engine/util';
import { playerValue } from '../../engine/player';
import { askingPrice, yearsLeft, interest } from '../../engine/transfers';
import { seasonPlan } from '../../engine/calendar';
import { windowOpen } from '../../engine/actions';
import { assignRegion, scoutDays, ovrView, paView, knowledge } from '../../engine/scouting';
import { POS_GROUP } from '../../engine/positions';
import { NATIONS, flag, nationName } from '../../data/nations';
import { LEAGUES } from '../../data/leagues';
import { nav, refresh, toast } from '../store';
import { Card, Tabs, PlayerRow, Empty, Seg, POvr } from '../components';

export function Transfers({ tab0 }: { tab0?: string }) {
  const g = W.g;
  const [t, setTs] = useState(tab0 ?? lastTab);
  const setT = (v: string) => { lastTab = v; setTs(v); };
  const plan = seasonPlan(g.season), nxt = seasonPlan(g.season + 1);
  const open = windowOpen();
  const closeDay = g.day < plan.winterOpen ? plan.summerClose : g.day <= plan.winterClose ? plan.winterClose : nxt.summerClose;
  const openDay = g.day < plan.winterOpen ? plan.winterOpen : nxt.summerOpen;
  const c = g.userClub >= 0 ? g.clubs[g.userClub] : undefined;
  return <div class="main">
    <div class="card small flex between wrap">
      <span>{open ? <b class="good">Window open</b> : <b class="warn">Window closed</b>} · {open ? `closes ${fmtDate(closeDay)}` : `next opens ${fmtDate(openDay)}`}</span>
      {c && <span>Budget <b>{money(c.tBudget)}</b></span>}
    </div>
    <Tabs tabs={['Search', 'Shortlist', 'Offers', 'Loans', 'History']} on={t} set={setT} />
    {t === 'Search' && <Search />}
    {t === 'Shortlist' && <Card flush>{g.scouting.shortlist.map(id => g.players[id]).filter(Boolean).map(p => <PlayerRow p={p} showClub sub={<>{age(p)} yrs · {p.club >= 0 ? clubName(p.club) : 'Free agent'} · {knowledge(p.id) >= 55 ? money(p.club >= 0 ? askingPrice(p, g.userClub) : 0) : '?'}{g.scouting.reports[p.id] ? ` · grade ${g.scouting.reports[p.id].grade}` : ''}</>} />)}{!g.scouting.shortlist.length && <Empty t="Shortlist players from their profile." />}</Card>}
    {t === 'Offers' && <Offers />}
    {t === 'Loans' && <Loans />}
    {t === 'History' && <History />}
  </div>;
}

interface Filt {
  name: string; pos: string; nat: string; league: string; only: 'all' | 'free' | 'listed' | 'loan';
  minAge: number; maxAge: number; minOvr: number; maxOvr: number; minPot: number;
  minVal: number; maxVal: number; maxWage: number; contract: number; foot: '' | 'R' | 'L'; keen: boolean;
}
const DEF: Filt = { name: '', pos: '', nat: '', league: '', only: 'all', minAge: 15, maxAge: 40, minOvr: 50, maxOvr: 99, minPot: 0, minVal: 0, maxVal: 0, maxWage: 0, contract: -1, foot: '', keen: false };
let lastFilt: Filt = { ...DEF };
let lastRes: number[] = [];
let lastSearched = false;
let lastMore = false;
let lastTab = 'Search';
type SortKey = 'ovr' | 'pot' | 'val' | 'age' | 'con';
let lastSort: SortKey = 'ovr';
const potHi = (p: Player) => { const v = paView(p); return +(v.includes('-') ? v.split('-')[1] : v); };

function Search() {
  const g = W.g;
  const [f, setF] = useState<Filt>(lastFilt);
  const [res, setRes] = useState<number[]>(lastRes);
  const [sort, setSortS] = useState<SortKey>(lastSort);
  const [more, setMoreS] = useState(lastMore);
  const setMore = (v: boolean) => { lastMore = v; setMoreS(v); };
  const [searched, setSearched] = useState(lastSearched);
  const setSort = (k: SortKey) => { lastSort = k; setSortS(k); };
  const upd = (p: Partial<Filt>) => { const n = { ...f, ...p }; lastFilt = n; setF(n); };
  const run = () => {
    const nm = f.name.trim().toLowerCase();
    const out: Player[] = [];
    for (const k in g.players) {
      const p = g.players[k];
      if (isUserClub(p.club) || p.retiring) continue;
      const cl = p.club >= 0 ? g.clubs[p.club] : undefined;
      if (cl?.isNat) continue;
      if (f.only === 'free' && p.club !== -1) continue;
      if (f.only === 'listed' && !p.listed) continue;
      if (f.only === 'loan' && !p.loanListed) continue;
      if (nm && !(`${p.fn} ${p.ln}`.toLowerCase().includes(nm))) continue;
      const ag = age(p);
      if (ag < f.minAge || ag > f.maxAge) continue;
      if (!nm && (p.ovr < f.minOvr || p.ovr > f.maxOvr)) continue;
      if (f.pos && !(f.pos.length <= 3 && POSITIONS.includes(f.pos as any) ? (p.pos[f.pos as keyof typeof p.pos] ?? 0) >= 80 : POS_GROUP[p.best] === f.pos)) continue;
      if (f.nat && p.nat !== f.nat) continue;
      if (f.league && cl?.league !== f.league) continue;
      if (f.foot && p.foot !== f.foot && p.foot !== 'B') continue;
      if (f.contract >= 0 && p.club >= 0 && yearsLeft(p) > f.contract) continue;
      if (f.maxWage && p.club >= 0 && p.wage > f.maxWage) continue;
      if (f.minVal || f.maxVal) { const v = playerValue(p, g.day); if (v < f.minVal || (f.maxVal && v > f.maxVal)) continue; }
      if (f.minPot && potHi(p) < f.minPot) continue;
      out.push(p);
    }
    out.sort((a, b) => b.ovr - a.ovr);
    let list = out;
    if (f.keen && g.userClub >= 0) list = out.slice(0, 600).filter(p => interest(p, g.userClub).ok);
    const ids = list.slice(0, 200).map(p => p.id);
    lastFilt = f; lastRes = ids; lastSearched = true;
    setRes(ids); setSearched(true);
  };
  let list = res.map(id => g.players[id]).filter(Boolean);
  const by = (fn: (p: Player) => number) => list.slice().sort((a, b) => fn(a) - fn(b));
  if (sort === 'val') list = by(p => playerValue(p, g.day));
  if (sort === 'age') list = by(p => -p.dob);
  if (sort === 'pot') list = by(p => -potHi(p));
  if (sort === 'con') list = by(p => p.club < 0 ? -1 : yearsLeft(p));
  const range = (label: string, lo: number, hi: number, min: number, max: number, setLo: (v: number) => void, setHi: (v: number) => void) =>
    <div class="f"><span>{label}: {lo}–{hi}</span><div class="flex" style={{ gap: '10px' }}>
      <input type="range" min={min} max={max} value={lo} style={{ flex: 1 }} onInput={e => { const v = +(e.target as HTMLInputElement).value; setLo(Math.min(v, hi)); }} />
      <input type="range" min={min} max={max} value={hi} style={{ flex: 1 }} onInput={e => { const v = +(e.target as HTMLInputElement).value; setHi(Math.max(v, lo)); }} />
    </div></div>;
  const conLabel = (p: Player) => p.club < 0 ? 'free agent' : yearsLeft(p) <= 0 ? 'expires this summer' : `${yearsLeft(p)} yr${yearsLeft(p) > 1 ? 's' : ''} left`;
  return <>
    <Card>
      <input type="text" placeholder="Player name" value={f.name} onInput={e => upd({ name: (e.target as HTMLInputElement).value })} />
      <div class="grid2 mt">
        <select value={f.pos} onChange={e => upd({ pos: (e.target as HTMLSelectElement).value })}><option value="">Any position</option><option value="GK">Goalkeepers</option><option value="DEF">Defenders</option><option value="MID">Midfielders</option><option value="ATT">Attackers</option>{POSITIONS.map(p => <option value={p}>{p}</option>)}</select>
        <select value={f.only} onChange={e => upd({ only: (e.target as HTMLSelectElement).value as any })}><option value="all">All players</option><option value="free">Free agents</option><option value="listed">Transfer listed</option><option value="loan">Available for loan</option></select>
        <select value={f.contract} onChange={e => upd({ contract: +(e.target as HTMLSelectElement).value })}><option value={-1}>Any contract</option><option value={0}>Ends this season</option><option value={1}>≤ 1 year left</option><option value={2}>≤ 2 years left</option></select>
        <select value={f.league} onChange={e => upd({ league: (e.target as HTMLSelectElement).value })}><option value="">Any league</option>{LEAGUES.map(l => <option value={l.id}>{nationName(l.nation)} — {l.name}</option>)}</select>
      </div>
      {range('Age', f.minAge, f.maxAge, 15, 40, v => upd({ minAge: v }), v => upd({ maxAge: v }))}
      {range('Overall (approx.)', f.minOvr, f.maxOvr, 30, 99, v => upd({ minOvr: v }), v => upd({ maxOvr: v }))}
      <div class="f"><span>Value: {f.minVal ? money(f.minVal) : '£0'} – {f.maxVal ? money(f.maxVal) : 'any'}</span><div class="flex" style={{ gap: '10px' }}>
        <input type="range" min={0} max={30} value={valIdx(f.minVal)} style={{ flex: 1 }} onInput={e => { const v = VALS[+(e.target as HTMLInputElement).value]; upd({ minVal: f.maxVal && v > f.maxVal ? f.maxVal : v }); }} />
        <input type="range" min={0} max={30} value={f.maxVal ? valIdx(f.maxVal) : 30} style={{ flex: 1 }} onInput={e => { const i = +(e.target as HTMLInputElement).value; const v = i >= 30 ? 0 : VALS[i]; upd({ maxVal: v && v < f.minVal ? f.minVal : v }); }} />
      </div></div>
      <button class="btn sm mb" onClick={() => setMore(!more)}>{more ? 'Fewer filters ▲' : 'More filters ▼'}</button>
      {more && <>
        <label class="f"><span>Potential at least (as scouted): {f.minPot || 'any'}</span><input type="range" min={0} max={95} step={5} value={f.minPot} onInput={e => upd({ minPot: +(e.target as HTMLInputElement).value })} /></label>
        <label class="f"><span>Max wage: {f.maxWage ? money(f.maxWage) + '/wk' : 'any'}</span><input type="range" min={0} max={30} value={wageIdx(f.maxWage)} onInput={e => { const i = +(e.target as HTMLInputElement).value; upd({ maxWage: i >= 30 ? 0 : WAGES[i] }); }} /></label>
        <div class="grid2">
          <select value={f.nat} onChange={e => upd({ nat: (e.target as HTMLSelectElement).value })}><option value="">Any nationality</option>{NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(n => <option value={n.code}>{flag(n.code)} {n.name}</option>)}</select>
          <select value={f.foot} onChange={e => upd({ foot: (e.target as HTMLSelectElement).value as any })}><option value="">Either foot</option><option value="R">Right-footed</option><option value="L">Left-footed</option></select>
        </div>
        <label class="chk mt"><input type="checkbox" checked={f.keen} onChange={e => upd({ keen: (e.target as HTMLInputElement).checked })} /> Only players interested in joining you</label>
      </>}
      <div class="btns mt"><button class="btn pri" style={{ flex: 1 }} onClick={run}>Search</button><button class="btn" onClick={() => { lastFilt = { ...DEF }; setF({ ...DEF }); }}>Reset</button></div>
    </Card>
    {res.length > 0 && <div class="mb"><Seg opts={[{ v: 'ovr', l: 'Best' }, { v: 'pot', l: 'Potential' }, { v: 'val', l: 'Cheapest' }, { v: 'age', l: 'Youngest' }, { v: 'con', l: 'Contract' }]} on={sort} set={setSort} /></div>}
    {res.length > 0 && <div class="muted small mb">{res.length >= 200 ? 'Showing the best 200 matches: narrow the filters to see more.' : `${res.length} players found.`}</div>}
    <Card flush>{list.map(p => <PlayerRow p={p} showClub sub={<>{age(p)} · {p.club >= 0 ? clubName(p.club) : 'Free agent'} · {knowledge(p.id) >= 55 ? money(playerValue(p, g.day)) : '?'} · <span class={p.club >= 0 && yearsLeft(p) <= 0 ? 'bad' : p.club >= 0 && yearsLeft(p) === 1 ? 'warn' : ''}>{conLabel(p)}</span></>} />)}{!list.length && <Empty t={searched ? 'No players match. Try widening the filters.' : 'Set filters and search.'} />}</Card>
  </>;
}
const VALS = [0, ...Array.from({ length: 30 }, (_, i) => Math.round(Math.pow(10, 5 + i * 3.4 / 29) / 1e4) * 1e4)];
const valIdx = (v: number) => (v ? Math.max(0, VALS.findIndex(x => x >= v)) : 0);
const WAGES = Array.from({ length: 31 }, (_, i) => Math.round(Math.pow(10, 2.7 + i * 3 / 30) / 50) * 50);
const wageIdx = (v: number) => (v ? Math.max(0, WAGES.findIndex(x => x >= v)) : 30);

function Offers() {
  const g = W.g;
  const mine = g.offers.filter(o => o.byUser).slice().reverse();
  const inc = g.offers.filter(o => !o.byUser && o.to === g.userClub).slice().reverse();
  const st = (s: string) => <span class={`tag ${s === 'done' || s === 'agreed' || s === 'accepted' ? 'g' : s === 'pending' || s === 'countered' ? 'y' : 'r'}`}>{s.toUpperCase()}</span>;
  return <>
    <Card title="Your bids" flush>{mine.map(o => { const p = g.players[o.player]; return p ? <div class="row tap" onClick={() => nav('player', p.id)}><div class="grow"><div class="nm">{fullName(p)}</div><div class="sub">{clubName(o.to)} · {o.loan ? `loan (${o.loanWagePct}% wages)` : money(o.fee)}{o.counterFee ? ` · they want ${o.loan ? o.counterFee + '%' : money(o.counterFee)}` : ''}</div></div>{st(o.status)}</div> : null; })}{!mine.length && <Empty t="No bids yet." />}</Card>
    <Card title="Offers for your players" flush>{inc.map(o => { const p = g.players[o.player]; const m = g.inbox.find(x => x.action === 'offer' && x.ref === o.id); return p ? <div class="row tap" onClick={() => m ? nav('msg', m.id) : nav('player', p.id)}><div class="grow"><div class="nm">{fullName(p)}</div><div class="sub">{clubName(o.from)} · {o.loan ? 'loan' : money(o.fee)}</div></div>{st(o.status)}</div> : null; })}{!inc.length && <Empty t="No offers received." />}</Card>
  </>;
}

function Loans() {
  const g = W.g;
  if (g.userClub < 0) return <Empty t="No club." />;
  const out = loanedOut(g.userClub);
  const inn = squad(g.userClub).filter(p => p.loan && p.loan.from !== g.userClub);
  return <>
    <Card title="Out on loan — progress tracker" flush>{out.map(p => { const apps = p.st.apps + p.st.sub; const d = p.ovr - (p.loan?.prevOvr ?? p.ovr); return <PlayerRow p={p} right={<POvr p={p} />} sub={<>{clubName(p.club)} · {p.loan?.apps ?? 0} apps{apps ? ` · avg ${(p.st.rat / apps / 10).toFixed(2)}` : ''} · {p.st.gls}g · <b class={d > 0 ? 'good' : d < 0 ? 'bad' : ''}>{d > 0 ? '+' : ''}{d} OVR</b></>} />; })}{!out.length && <Empty t="No players out on loan. Mark players as available for loan from their contract tab." />}</Card>
    <Card title="Loaned in" flush>{inn.map(p => <PlayerRow p={p} sub={<>from {clubName(p.loan!.from)} · paying {p.loan!.wagePct}% wages</>} />)}{!inn.length && <Empty t="Nobody on loan at the club." />}</Card>
  </>;
}

function History() {
  const g = W.g;
  const mine = g.transferLog.filter(t => t.from === g.userClub || t.to === g.userClub);
  const big = g.transferLog.filter(t => !t.loan && t.fee > 0).slice(0, 300).sort((a, b) => b.fee - a.fee).slice(0, 25);
  const row = (t: typeof g.transferLog[number]) => { const p = g.players[t.player]; return <div class={`row${p ? ' tap' : ''}`} onClick={() => p && nav('player', t.player)}><div class="grow"><div class="nm">{p ? fullName(p) : 'Retired player'}</div><div class="sub">{clubName(t.from)} → {clubName(t.to)} · {fmtDate(t.day)}</div></div><b>{t.loan ? 'Loan' : t.fee ? money(t.fee) : 'Free'}</b></div>; };
  return <>
    <Card title="Your club" flush>{mine.slice(0, 60).map(row)}{!mine.length && <Empty t="No deals yet." />}</Card>
    <Card title="Biggest recent deals" flush>{big.map(row)}</Card>
  </>;
}

export function Scouting() {
  const g = W.g;
  const [nat, setNat] = useState(g.userClub >= 0 ? g.clubs[g.userClub].nation : 'BRA');
  const [maxAge, setMaxAge] = useState(21);
  const reps = Object.values(g.scouting.reports).filter(r => g.players[r.player]).sort((a, b) => a.grade.localeCompare(b.grade) || b.day - a.day);
  const [grade, setGrade] = useState('');
  return <div class="main">
    <Card title="Scouting network">
      <div class="muted small mb">A player report takes about {scoutDays()} days with your current scouts. Better scouts (Club › Staff) report faster and more accurately.</div>
      <div class="grid2"><select value={nat} onChange={e => setNat((e.target as HTMLSelectElement).value)}>{NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(n => <option value={n.code}>{flag(n.code)} {n.name}</option>)}</select>
        <select value={maxAge} onChange={e => setMaxAge(+(e.target as HTMLSelectElement).value)}>{[18, 19, 21, 23, 26, 30, 40].map(a => <option value={a}>{a === 40 ? 'Any age' : `Age ≤ ${a}`}</option>)}</select></div>
      <button class="btn block mt" onClick={() => { assignRegion(nat, maxAge); toast(`Scouts sent to ${nationName(nat)} for a month`); refresh(); }}>Send scouts on a 30-day trip</button>
    </Card>
    <Card title="In progress" flush>{g.scouting.assignments.map(a => <div class="row"><div class="grow"><div class="nm">{a.kind === 'player' ? (g.players[a.target as number] ? fullName(g.players[a.target as number]) : 'Unknown') : `Trip: ${nationName(String(a.target).split('|')[0])} (≤${String(a.target).split('|')[1]})`}</div><div class="sub">due {fmtDate(a.until)}</div></div></div>)}{!g.scouting.assignments.length && <Empty t="No active assignments." />}</Card>
    <Card title={`Reports (${reps.length})`} flush right={<select style={{ width: 'auto', padding: '4px 8px' }} value={grade} onChange={e => setGrade((e.target as HTMLSelectElement).value)}><option value="">All grades</option>{['A+', 'A', 'B', 'C', 'D', 'E'].map(x => <option>{x}</option>)}</select>}>
      {reps.filter(r => !grade || r.grade === grade).slice(0, 120).map(r => { const p = g.players[r.player]; return <PlayerRow p={p} showClub right={<span class="ovr" style={{ background: r.grade.startsWith('A') ? 'var(--acc)' : r.grade === 'B' ? '#d4e157' : r.grade === 'C' ? 'var(--warn)' : 'var(--bad)' }}>{r.grade}</span>} sub={<>{age(p)} · {p.club >= 0 ? clubName(p.club) : 'Free'} · now {r.ovrLo}-{r.ovrHi} · pot {r.paLo}-{r.paHi} · {r.fee ? money(r.fee) : 'free'}</>} />; })}
      {!reps.length && <Empty t="No reports yet. Scout players from their profile or send scouts abroad." />}
    </Card>
  </div>;
}
export { ovrView };
