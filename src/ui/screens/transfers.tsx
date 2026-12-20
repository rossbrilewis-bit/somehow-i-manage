import { useState } from 'preact/hooks';
import { Player, POSITIONS } from '../../engine/types';
import { W, age, money, clubName, fmtDate, shortName, squad, loanedOut, fullName } from '../../engine/util';
import { playerValue } from '../../engine/player';
import { askingPrice } from '../../engine/transfers';
import { seasonPlan } from '../../engine/calendar';
import { windowOpen } from '../../engine/actions';
import { assignRegion, scoutDays, ovrView, knowledge } from '../../engine/scouting';
import { POS_GROUP } from '../../engine/positions';
import { NATIONS, flag, nationName } from '../../data/nations';
import { LEAGUES } from '../../data/leagues';
import { nav, refresh, toast } from '../store';
import { Card, Tabs, PlayerRow, Empty, Seg, POvr } from '../components';

export function Transfers({ tab0 }: { tab0?: string }) {
  const g = W.g;
  const [t, setT] = useState(tab0 ?? 'Search');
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

interface Filt { name: string; pos: string; maxAge: number; minOvr: number; maxVal: number; nat: string; league: string; only: 'all' | 'free' | 'listed' | 'loan' }
const DEF: Filt = { name: '', pos: '', maxAge: 40, minOvr: 50, maxVal: 0, nat: '', league: '', only: 'all' };
let lastFilt: Filt = { ...DEF };
let lastRes: number[] = [];

function Search() {
  const g = W.g;
  const [f, setF] = useState<Filt>(lastFilt);
  const [res, setRes] = useState<number[]>(lastRes);
  const [sort, setSort] = useState<'ovr' | 'val' | 'age'>('ovr');
  const upd = (p: Partial<Filt>) => setF({ ...f, ...p });
  const run = () => {
    const nm = f.name.trim().toLowerCase();
    const out: Player[] = [];
    for (const k in g.players) {
      const p = g.players[k];
      if (p.club === g.userClub || p.retiring) continue;
      const cl = p.club >= 0 ? g.clubs[p.club] : undefined;
      if (cl?.isNat) continue;
      if (f.only === 'free' && p.club !== -1) continue;
      if (f.only === 'listed' && !p.listed) continue;
      if (f.only === 'loan' && !p.loanListed) continue;
      if (nm && !(`${p.fn} ${p.ln}`.toLowerCase().includes(nm))) continue;
      if (age(p) > f.maxAge) continue;
      if (p.ovr < f.minOvr && !nm) continue;
      if (f.pos && !(f.pos.length <= 3 && POSITIONS.includes(f.pos as any) ? (p.pos[f.pos as keyof typeof p.pos] ?? 0) >= 80 : POS_GROUP[p.best] === f.pos)) continue;
      if (f.nat && p.nat !== f.nat) continue;
      if (f.league && cl?.league !== f.league) continue;
      if (f.maxVal && playerValue(p, g.day) > f.maxVal) continue;
      out.push(p);
    }
    out.sort((a, b) => b.ovr - a.ovr);
    const ids = out.slice(0, 150).map(p => p.id);
    lastFilt = f; lastRes = ids;
    setRes(ids);
  };
  let list = res.map(id => g.players[id]).filter(Boolean);
  if (sort === 'val') list = list.slice().sort((a, b) => playerValue(a, g.day) - playerValue(b, g.day));
  if (sort === 'age') list = list.slice().sort((a, b) => b.dob - a.dob);
  return <>
    <Card>
      <input type="text" placeholder="Player name" value={f.name} onInput={e => upd({ name: (e.target as HTMLInputElement).value })} />
      <div class="grid2 mt">
        <select value={f.pos} onChange={e => upd({ pos: (e.target as HTMLSelectElement).value })}><option value="">Any position</option><option value="GK">Goalkeepers</option><option value="DEF">Defenders</option><option value="MID">Midfielders</option><option value="ATT">Attackers</option>{POSITIONS.map(p => <option value={p}>{p}</option>)}</select>
        <select value={f.only} onChange={e => upd({ only: (e.target as HTMLSelectElement).value as any })}><option value="all">All players</option><option value="free">Free agents</option><option value="listed">Transfer listed</option><option value="loan">Available for loan</option></select>
        <select value={f.nat} onChange={e => upd({ nat: (e.target as HTMLSelectElement).value })}><option value="">Any nationality</option>{NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(n => <option value={n.code}>{flag(n.code)} {n.name}</option>)}</select>
        <select value={f.league} onChange={e => upd({ league: (e.target as HTMLSelectElement).value })}><option value="">Any league</option>{LEAGUES.map(l => <option value={l.id}>{nationName(l.nation)} — {l.name}</option>)}</select>
      </div>
      <label class="f mt"><span>Max age: {f.maxAge}</span><input type="range" min={16} max={40} value={f.maxAge} onInput={e => upd({ maxAge: +(e.target as HTMLInputElement).value })} /></label>
      <label class="f"><span>Min overall (approx.): {f.minOvr}</span><input type="range" min={30} max={90} value={f.minOvr} onInput={e => upd({ minOvr: +(e.target as HTMLInputElement).value })} /></label>
      <label class="f"><span>Max value: {f.maxVal ? money(f.maxVal) : 'any'}</span><input type="range" min={0} max={30} value={valIdx(f.maxVal)} onInput={e => upd({ maxVal: VALS[+(e.target as HTMLInputElement).value] })} /></label>
      <div class="btns"><button class="btn pri" style={{ flex: 1 }} onClick={run}>Search</button><button class="btn" onClick={() => setF({ ...DEF })}>Reset</button></div>
    </Card>
    {res.length > 0 && <div class="mb"><Seg opts={[{ v: 'ovr', l: 'Best' }, { v: 'val', l: 'Cheapest' }, { v: 'age', l: 'Youngest' }]} on={sort} set={setSort} /></div>}
    <Card flush>{list.map(p => <PlayerRow p={p} showClub sub={<>{age(p)} · {p.club >= 0 ? clubName(p.club) : 'Free agent'} · {knowledge(p.id) >= 55 ? money(playerValue(p, g.day)) : '?'}</>} />)}{!list.length && <Empty t="Set filters and search." />}</Card>
  </>;
}
const VALS = [0, ...Array.from({ length: 30 }, (_, i) => Math.round(Math.pow(10, 5 + i * 3.4 / 29) / 1e4) * 1e4)];
const valIdx = (v: number) => (v ? VALS.findIndex(x => x >= v) : 0);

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
