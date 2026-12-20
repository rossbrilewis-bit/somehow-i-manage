import { useState } from 'preact/hooks';
import { A, ATTR_GROUPS, ATTRS, POSITIONS, Player, Pos, ContractOffer } from '../../engine/types';
import { W, age, squad, fullName, money, clubName, fmtDate, seasonLabel, STATUS, loanedOut } from '../../engine/util';
import { attrView, paView, stars, assignScout, knowledge } from '../../engine/scouting';
import { keyAttrs, ratingAt, familiarity, famLabel, TRAITS } from '../../engine/positions';
import { personality, shortPersonalityDesc, playerValue, FOCUS_NAMES } from '../../engine/player';
import { playerHappiness } from '../../engine/manager';
import { wageBill, yearsLeft } from '../../engine/transfers';
import { nationSquad } from '../../engine/team';
import { MAX_TALK_ROUNDS } from '../../engine/transfers';
import { Backups } from './home';
import { SchoolboyTab } from './youth';
import { SIGN_AGE } from '../../engine/youth';
import { talkRound, userBid, offerTerms, suggestTerms, agreedOffer, recallLoan, toggleListed, toggleLoanListed, release, promoteYouth, demoteYouth, signingOutlook, windowOpen } from '../../engine/actions';
import { nationName } from '../../data/nations';
import { nav, refresh, toast, back } from '../store';
import { Card, Tabs, PlayerRow, POvr, Ovr, PosChip, Flag, Crest, Bar, Sheet, Stepper, moneyStep, Seg, Stars, Sparkline, Empty, attrColor, condColor, moraleIcon } from '../components';

const POS_ORDER = (p: Pos) => POSITIONS.indexOf(p);
type SortKey = 'pos' | 'ovr' | 'age' | 'cond' | 'value' | 'wage';

export function Squad({ tab0 }: { tab0?: string }) {
  const g = W.g;
  const uc = g.userClub;
  const natC = g.manager.natJob !== undefined ? g.clubs[g.manager.natJob] : undefined;
  const tabs = ['First team', 'Academy', 'Out on loan', ...(natC ? ['National'] : [])];
  const [t, setT] = useState(tab0 && tabs.includes(tab0) ? tab0 : uc >= 0 ? 'First team' : tabs[tabs.length - 1]);
  const [sort, setSort] = useState<SortKey>('pos');
  if (uc < 0 && !natC) return <div class="main"><Empty t="You are not managing a team." /></div>;
  let list: Player[] = [];
  if (t === 'First team') list = squad(uc).filter(p => !p.youth);
  else if (t === 'Academy') list = squad(uc).filter(p => p.youth);
  else if (t === 'Out on loan') list = loanedOut(uc);
  else if (natC?.isNat) list = nationSquad(natC.isNat);
  const sorters: Record<SortKey, (a: Player, b: Player) => number> = {
    pos: (a, b) => POS_ORDER(a.best) - POS_ORDER(b.best) || b.ovr - a.ovr,
    ovr: (a, b) => b.ovr - a.ovr, age: (a, b) => a.dob - b.dob, cond: (a, b) => a.cond - b.cond,
    value: (a, b) => playerValue(b, g.day) - playerValue(a, g.day), wage: (a, b) => b.wage - a.wage,
  };
  list = list.slice().sort(sorters[sort]);
  const c = uc >= 0 ? g.clubs[uc] : undefined;
  const avgAge = list.length ? list.reduce((s, p) => s + age(p), 0) / list.length : 0;
  return <div class="main">
    <Tabs tabs={tabs} on={t} set={setT} />
    {c && t !== 'National' && <div class="card small"><div class="flex between wrap">
      <span>{list.length} players · avg age {avgAge.toFixed(1)}</span>
      <span>Wages <b class={wageBill(uc) > c.wBudget ? 'bad' : ''}>{money(wageBill(uc))}</b> / {money(c.wBudget)} pw</span>
    </div></div>}
    {t === 'Academy' && <button class="btn block mb" onClick={() => nav('youth')}>🌱 Open the youth centre (schoolboys, youth scouting)</button>}
    <div class="mb"><Seg opts={[{ v: 'pos', l: 'Pos' }, { v: 'ovr', l: 'OVR' }, { v: 'age', l: 'Age' }, { v: 'cond', l: 'Fitness' }, { v: 'value', l: 'Value' }, { v: 'wage', l: 'Wage' }] as { v: SortKey; l: string }[]} on={sort} set={setSort} /></div>
    <Card flush>
      {!list.length ? <Empty t={t === 'Academy' ? 'No academy players. The youth intake arrives each March.' : 'Nobody here.'} /> :
        list.map(p => <PlayerRow p={p} showClub={t === 'Out on loan' || t === 'National'}
          sub={t === 'Out on loan' && p.loan ? <>{clubName(p.club)} · {p.loan.apps} apps · {p.loan.prevOvr}→{p.ovr}</> : t === 'National' ? <>{age(p)} yrs · {clubName(p.club)} · {p.caps} caps</> : sort === 'value' ? <>{age(p)} yrs · {money(playerValue(p, g.day))}</> : sort === 'wage' ? <>{age(p)} yrs · {money(p.wage)}/wk · until {p.until}</> : undefined} />)}
    </Card>
  </div>;
}

// ---------------- player profile ----------------
export function PlayerView({ id }: { id: number }) {
  const g = W.g;
  const p = g.players[id];
  const [t, setT] = useState('Overview');
  const [sheet, setSheet] = useState<'' | 'bid' | 'loan' | 'terms'>('');
  if (!p) return <div class="main"><Empty t="This player has retired or left professional football." /></div>;
  const uc = g.userClub;
  const own = uc >= 0 && (p.club === uc && !p.loan || p.loan?.from === uc);
  const k = knowledge(p.id);
  const c = p.club >= 0 ? g.clubs[p.club] : undefined;
  const short = g.scouting.shortlist.includes(p.id);
  const rep = g.scouting.reports[p.id];
  const pv = paView(p);
  const paMid = pv.includes('-') ? (+pv.split('-')[0] + +pv.split('-')[1]) / 2 : +pv;
  return <div class="main">
    <div class="card">
      <div class="flex" style={{ alignItems: 'flex-start' }}>
        <POvr p={p} lg />
        <div style={{ flex: 1, minWidth: '0px' }}>
          <div style={{ fontWeight: 800, fontSize: '18px' }}>{fullName(p)}</div>
          <div class="muted small"><Flag n={p.nat} /> {nationName(p.nat)} · {age(p)} yrs · {p.ht} cm · {p.foot === 'B' ? 'Both feet' : p.foot === 'L' ? 'Left foot' : 'Right foot'}</div>
          <div class="flex wrap mt" style={{ gap: '4px' }}>{(Object.entries(p.pos) as [Pos, number][]).filter(([, f]) => f >= 60).sort((a, b) => b[1] - a[1]).map(([ps]) => <PosChip p={ps} />)}</div>
        </div>
        <div class="right"><div class="tiny muted">Potential</div><Stars v={stars(paMid)} /><div class="tiny muted">{k >= 60 || own ? pv : '?'}</div></div>
      </div>
      <div class="flex mt tap" onClick={() => c && nav('clubinfo', c.id)} style={{ cursor: c ? 'pointer' : undefined }}>
        <Crest c={c} /><div style={{ flex: 1 }}><b>{c ? c.name : 'Free agent'}</b>{p.loan && <span class="muted small"> (on loan from {clubName(p.loan.from)})</span>}<div class="muted small">{p.school ? `Youth centre · schoolboy (can sign at ${SIGN_AGE})` : p.club >= 0 ? <>{p.youth ? 'Academy · ' : ''}{STATUS[p.status]} · Contract to Jun {p.until}</> : 'Looking for a club'}</div></div>
        {p.inj && <span class="tag r">{p.inj.name} · {p.inj.days}d</span>}
      </div>
    </div>
    <Tabs tabs={own ? (p.school ? ['Overview', 'Attributes', 'Youth centre'] : ['Overview', 'Attributes', 'Stats', 'Development', 'Contract']) : ['Overview', 'Attributes', 'Stats', 'Scouting']} on={t} set={setT} />
    {t === 'Youth centre' && p.school && <SchoolboyTab p={p} />}
    {t === 'Overview' && <Overview p={p} own={own} />}
    {t === 'Attributes' && <Attributes p={p} />}
    {t === 'Stats' && <Stats p={p} />}
    {t === 'Development' && <Development p={p} />}
    {t === 'Contract' && <ContractTab p={p} onTerms={() => setSheet('terms')} />}
    {t === 'Scouting' && <Card title="Scout report">
      {rep ? <>
        <div class="flex mb"><span class="ovr lg" style={{ background: rep.grade.startsWith('A') ? 'var(--acc)' : rep.grade === 'B' ? '#d4e157' : rep.grade === 'C' ? 'var(--warn)' : 'var(--bad)' }}>{rep.grade}</span><div class="small">Current ability <b>{rep.ovrLo}-{rep.ovrHi}</b><br />Potential <b>{rep.paLo}-{rep.paHi}</b><br /><span class="muted">Report from {fmtDate(rep.day)}</span></div></div>
        {rep.notes.map(n => <div class="small">• {n}</div>)}
        <div class="kv mt"><span>Estimated fee</span><span>{rep.fee ? money(rep.fee) : 'Free'}</span><span>Wage demands</span><span>{money(rep.wage)}/wk</span></div>
      </> : <div class="muted">No report yet. Send a scout to learn his true ability and potential.</div>}
      <button class="btn block mt" onClick={() => { assignScout(p.id); toast('Scout assigned'); refresh(); }} disabled={g.scouting.assignments.some(a => a.target === p.id)}>{g.scouting.assignments.some(a => a.target === p.id) ? 'Scouting in progress…' : rep ? 'Update report' : 'Scout this player'}</button>
    </Card>}
    {!own && uc >= 0 && <Card title="Actions"><div class="btns">
      <button class="btn" onClick={() => { const s = g.scouting.shortlist; if (short) s.splice(s.indexOf(p.id), 1); else s.push(p.id); refresh(); }}>{short ? '★ Shortlisted' : '☆ Shortlist'}</button>
      {p.club >= 0 && !p.loan && !c?.isNat && <>
        <button class="btn pri" onClick={() => setSheet(agreedOffer(p.id) ? 'terms' : 'bid')}>{agreedOffer(p.id) ? 'Agree personal terms' : 'Make transfer offer'}</button>
        <button class="btn" onClick={() => setSheet('loan')}>Loan offer</button>
      </>}
      {p.club === -1 && <button class="btn pri" onClick={() => setSheet('terms')}>Offer contract</button>}
    </div></Card>}
    {sheet === 'bid' && <BidSheet p={p} loan={false} onClose={() => setSheet('')} onAgreed={() => setSheet('terms')} />}
    {sheet === 'loan' && <BidSheet p={p} loan onClose={() => setSheet('')} onAgreed={() => setSheet('')} />}
    {sheet === 'terms' && <TermsSheet p={p} onClose={() => setSheet('')} />}
  </div>;
}

function Overview({ p, own }: { p: Player; own: boolean }) {
  const g = W.g;
  const hap = own ? playerHappiness(p.id) : null;
  const allPos = POSITIONS.map(ps => ({ ps, r: Math.round(ratingAt(p, ps)), f: familiarity(p, ps) })).filter(x => x.ps !== 'GK' || p.best === 'GK').sort((a, b) => b.r - a.r).slice(0, 6);
  const known = knowledge(p.id) >= 55 || own;
  return <div class="wide2">
    <div>
      <Card title="Details"><div class="kv">
        <span>Value</span><span>{known ? money(playerValue(p, g.day)) : '?'}</span>
        <span>Wage</span><span>{p.club >= 0 ? (known ? money(p.wage) + '/wk' : '?') : '—'}</span>
        <span>Reputation</span><span>{p.rep >= 85 ? 'World class' : p.rep >= 70 ? 'Continental' : p.rep >= 50 ? 'National' : p.rep >= 30 ? 'Regional' : 'Local'}</span>
        <span>Personality</span><span>{known ? personality(p) : '?'}</span>
        <span>International</span><span>{p.caps} caps / {p.igls} goals</span>
        {own && <><span>Condition</span><span style={{ color: condColor(p.cond) }}>{Math.round(p.cond)}%</span>
          <span>Match sharpness</span><span>{Math.round(p.sharp)}%</span>
          <span>Fatigue (jaded)</span><span class={p.jaded > 60 ? 'bad' : ''}>{p.jaded > 60 ? 'Needs a rest' : p.jaded > 35 ? 'Some fatigue' : 'Fresh'}</span>
          <span>Morale</span><span>{moraleIcon(p.morale)} {Math.round(p.morale)}</span></>}
      </div></Card>
      {hap && <Card title="Happiness">{hap.factors.length ? hap.factors.map(([n, v]) => <div class="flex between small"><span>{n}</span><b class={v > 0 ? 'good' : v < 0 ? 'bad' : ''}>{v > 0 ? '+' : ''}{v}</b></div>) : <div class="muted small">Content.</div>}</Card>}
    </div>
    <div>
      <Card title="Position ratings">{allPos.map(x => <div class="flex small" style={{ padding: '3px 0' }}><PosChip p={x.ps} /><span style={{ flex: 1 }} class="muted">{famLabel(x.f)}</span><Ovr v={x.r} text={known ? String(x.r) : '?'} /></div>)}</Card>
      {known && <Card title="Traits & personality">
        <div class="flex wrap" style={{ gap: '5px' }}>{p.traits.map(t => <span class="tag b">{TRAITS[t]}</span>)}{!p.traits.length && <span class="muted small">No notable playing traits.</span>}</div>
        <div class="flex wrap mt" style={{ gap: '5px' }}>{shortPersonalityDesc(p).map(t => <span class="tag">{t}</span>)}</div>
      </Card>}
    </div>
  </div>;
}

function Attributes({ p }: { p: Player }) {
  const keys = new Set(keyAttrs(p.best));
  const groups = ATTR_GROUPS.filter(gr => p.best === 'GK' ? gr.name !== 'Technical' || true : gr.name !== 'Goalkeeping');
  return <div class="wide2">{groups.map(gr => <Card title={gr.name}>
    <div class="attrs">{gr.keys.map(k => { const i = A[k]; const v = attrView(p, i); return <div class={`attr${keys.has(k) ? ' key' : ''}`}><span>{ATTRS[i][1]}</span><b style={{ color: attrColor(v.exact ? v.lo : (v.lo + v.hi) / 2) }}>{v.exact ? v.lo : `${v.lo}-${v.hi}`}</b></div>; })}</div>
  </Card>)}<div class="muted small">Bold = key attributes for his best position ({p.best}). All attributes are out of 99.{knowledge(p.id) < 90 ? ' Ranges narrow as your scouts learn more about him.' : ''}</div></div>;
}

function Stats({ p }: { p: Player }) {
  const s = p.st;
  const apps = s.apps + s.sub;
  return <>
    <Card title={`This season (${seasonLabel(W.g.season)}, all competitions)`}><div class="grid3 center">
      <div><div class="big-num">{s.apps}<span class="small muted">{s.sub ? ` (${s.sub})` : ''}</span></div><div class="muted tiny">Apps</div></div>
      <div><div class="big-num">{s.gls}</div><div class="muted tiny">Goals</div></div>
      <div><div class="big-num">{s.ast}</div><div class="muted tiny">Assists</div></div>
      <div><div class="big-num">{apps ? (s.rat / apps / 10).toFixed(2) : '-'}</div><div class="muted tiny">Avg rating</div></div>
      <div><div class="big-num">{s.mom}</div><div class="muted tiny">Player of match</div></div>
      <div><div class="big-num">{s.yc}/{s.rc}</div><div class="muted tiny">Yellow/Red</div></div>
      {p.best === 'GK' || p.best.startsWith('D') ? <div><div class="big-num">{s.cs}</div><div class="muted tiny">Clean sheets</div></div> : null}
      <div><div class="big-num">{s.mins}</div><div class="muted tiny">Minutes</div></div>
    </div></Card>
    <Card title="Career" flush>
      {!p.hist.length ? <div class="row muted">No previous seasons recorded.</div> :
        <div class="scroll-x"><table class="t"><thead><tr><th>Season</th><th>Club</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Ast</th><th class="n">Rat</th></tr></thead>
          <tbody>{p.hist.slice().reverse().map(h => <tr><td>{seasonLabel(h[0])}</td><td class="nm">{clubName(h[1])}</td><td class="n">{h[2]}</td><td class="n">{h[3]}</td><td class="n">{h[4]}</td><td class="n">{h[5] ? (h[5] / 10).toFixed(2) : '-'}</td></tr>)}</tbody></table></div>}
    </Card>
  </>;
}

function Development({ p }: { p: Player }) {
  const g = W.g;
  const pts = p.prog.map(x => x[1]).concat([p.ovr]);
  const loanHere = p.loan && p.loan.from === g.userClub && p.club !== g.userClub;
  return <>
    {loanHere && p.loan && <Card title={`On loan at ${clubName(p.club)}`}><div class="kv">
      <span>Until</span><span>end of {seasonLabel(p.loan.until - 1)}</span>
      <span>Appearances</span><span>{p.loan.apps}</span>
      <span>Avg rating</span><span>{p.st.apps + p.st.sub ? (p.st.rat / (p.st.apps + p.st.sub) / 10).toFixed(2) : '-'}</span>
      <span>Overall when he left</span><span>{p.loan.prevOvr} → <b class={p.ovr > p.loan.prevOvr ? 'good' : p.ovr < p.loan.prevOvr ? 'bad' : ''}>{p.ovr}</b></span>
      <span>Wages you pay</span><span>{100 - p.loan.wagePct}%</span>
    </div><button class="btn mt" onClick={() => { toast(recallLoan(p.id)); refresh(); }}>Recall from loan</button></Card>}
    <Card title="Progress (overall)"><Sparkline pts={pts} />
      <div class="muted small">{p.prog.length ? `Since ${fmtDate(p.prog[0][0])}: ${p.prog[0][1]} → ${p.ovr}` : 'Monthly snapshots will appear here.'}</div></Card>
    {!loanHere && <Card title="Individual training">
      <label class="f"><span>Focus (boosts these attributes, slightly slows others)</span>
        <select value={p.focus ?? ''} onChange={e => { p.focus = (e.target as HTMLSelectElement).value || undefined; refresh(); }}><option value="">None — general development</option>{FOCUS_NAMES.map(f => <option>{f}</option>)}</select></label>
      <label class="f"><span>Learn a new position {p.posTrain ? `(currently ${famLabel(familiarity(p, p.posTrain))})` : ''}</span>
        <select value={p.posTrain ?? ''} onChange={e => { p.posTrain = ((e.target as HTMLSelectElement).value || undefined) as Pos | undefined; refresh(); }}><option value="">None</option>{POSITIONS.filter(ps => familiarity(p, ps) < 95).map(ps => <option value={ps}>{ps} — {famLabel(familiarity(p, ps))}</option>)}</select></label>
      <div class="muted small">Young, professional players with plenty of minutes, good coaches and good facilities develop fastest. Older players decline — especially physically — from around 30.</div>
    </Card>}
  </>;
}

function ContractTab({ p, onTerms }: { p: Player; onTerms: () => void }) {
  const g = W.g;
  const loanedOutNow = p.loan && p.club !== g.userClub;
  const yl = yearsLeft(p);
  return <>
    <Card title="Contract"><div class="kv">
      <span>Wage</span><span>{money(p.wage)}/wk</span>
      <span>Expires</span><span>30 Jun {p.until} ({yl <= 0 ? 'this summer' : yl + ' more season' + (yl > 1 ? 's' : '')})</span>
      <span>Squad status</span><span>{STATUS[p.status]}</span>
      <span>Release clause</span><span>{p.rc ? money(p.rc) : 'None'}</span>
      <span>Value</span><span>{money(playerValue(p, g.day))}</span>
    </div></Card>
    {!loanedOutNow && <Card title="Manage"><div class="btns">
      <button class="btn pri" onClick={onTerms}>Offer new contract</button>
      <button class="btn" onClick={() => { toggleListed(p.id); refresh(); }}>{p.listed ? 'Remove from transfer list' : 'Transfer list'}</button>
      <button class="btn" onClick={() => { toggleLoanListed(p.id); refresh(); }}>{p.loanListed ? 'Remove from loan list' : 'Make available for loan'}</button>
      {p.youth ? <button class="btn" onClick={() => { promoteYouth(p.id); refresh(); }}>Promote to first team</button> : age(p) <= 19 ? <button class="btn" onClick={() => { demoteYouth(p.id); refresh(); }}>Move to academy</button> : null}
      <button class="btn bad" onClick={() => { if (confirm(`Release ${fullName(p)}? You will pay his remaining contract (minus 6 months).`)) { toast(release(p.id)); back(); } }}>Release</button>
    </div>
      <div class="muted small mt">{windowOpen() ? 'The transfer window is open: listed players attract offers.' : 'The transfer window is closed. Listed players will attract offers when it reopens.'}</div>
    </Card>}
    {!loanedOutNow && <Backups p={p} />}
  </>;
}

// ---------------- negotiation sheets ----------------
function BidSheet({ p, loan, onClose, onAgreed }: { p: Player; loan: boolean; onClose: () => void; onAgreed: () => void }) {
  const g = W.g;
  const out = signingOutlook(p);
  const prev = g.offers.find(o => o.byUser && o.player === p.id && o.status === 'countered');
  const [fee, setFee] = useState(prev?.counterFee ?? Math.max(50000, Math.round(Math.min(out.value * 0.9, Math.max(out.value * 0.4, g.clubs[g.userClub].tBudget)) / 50000) * 50000));
  const [inst, setInst] = useState(0);
  const [sellOn, setSellOn] = useState(0);
  const [pct, setPct] = useState(prev?.counterFee && loan ? prev.counterFee : 75);
  const [res, setRes] = useState<{ t: string; cls: string } | null>(null);
  const c = g.clubs[g.userClub];
  const go = () => {
    const r = userBid(p.id, fee, loan ? { loan: true, wagePct: pct } : { instalments: inst || undefined, sellOn: sellOn || undefined });
    setRes({ t: r.text, cls: r.ok ? 'good' : r.status === 'countered' ? 'warn' : 'bad' });
    if (r.status === 'countered' && r.counter) { if (loan) setPct(r.counter); else setFee(r.counter); }
    if (r.ok) { refresh(); setTimeout(onAgreed, 900); }
  };
  return <Sheet title={loan ? `Loan offer: ${p.ln}` : `Transfer offer: ${p.ln}`} onClose={onClose}>
    <div class="kv small mb"><span>His club</span><span>{clubName(p.club)}</span><span>Estimated value</span><span>{money(out.value)}</span><span>Transfer budget</span><span>{money(c.tBudget)}</span><span>Interest in joining</span><span class={out.interested ? 'good' : out.refuses ? 'bad' : 'warn'}>{out.why}</span></div>
    {out.refuses && <div class="card small bad mb">He has told his agent he won't join you, so even if his club accepts he won't agree personal terms.</div>}
    {loan ? <>
      <label class="f"><span>Share of his wages you pay: {pct}% ({money(p.wage * pct / 100)}/wk)</span><input type="range" min={0} max={100} step={5} value={pct} onInput={e => setPct(+(e.target as HTMLInputElement).value)} /></label>
      <div class="muted small mb">Loan until the end of the season.</div>
    </> : <>
      <label class="f"><span>Fee</span><Stepper v={fee} set={setFee} step={moneyStep} min={0} fmt={v => money(v)} /></label>
      <label class="f"><span>Payment</span><Seg opts={[{ v: 0, l: 'Up front' }, { v: 1, l: '+1 yr' }, { v: 2, l: '+2 yrs' }, { v: 3, l: '+3 yrs' }]} on={inst} set={setInst} /></label>
      <label class="f"><span>Sell-on clause for them: {sellOn}%</span><input type="range" min={0} max={30} step={5} value={sellOn} onInput={e => setSellOn(+(e.target as HTMLInputElement).value)} /></label>
    </>}
    {res && <div class={`card small ${res.cls}`}>{res.t}</div>}
    <button class="btn pri block" onClick={go}>{prev ? 'Submit improved offer' : 'Submit offer'}</button>
  </Sheet>;
}

function TermsSheet({ p, onClose }: { p: Player; onClose: () => void }) {
  const g = W.g;
  const own = p.club === g.userClub;
  const [o, setO] = useState<ContractOffer>(() => suggestTerms(p));
  const [round, setRound] = useState(() => talkRound(p.id));
  const [res, setRes] = useState<{ t: string; cls: string } | null>(null);
  const [demand, setDemand] = useState<ContractOffer | undefined>();
  const agreed = agreedOffer(p.id);
  const c = g.clubs[g.userClub];
  const upd = (x: Partial<ContractOffer>) => setO({ ...o, ...x });
  const [ended, setEnded] = useState(() => !!(p.talks && p.talks.club === g.userClub && g.day < p.talks.until));
  const go = (offer = o) => {
    const r = offerTerms(p.id, offer);
    setRound(talkRound(p.id));
    if (r.ended) setEnded(true);
    setRes({ t: r.text, cls: r.ok ? 'good' : r.demand ? 'warn' : 'bad' });
    setDemand(r.demand);
    if (r.ok) { refresh(); setTimeout(() => { onClose(); refresh(); }, 1200); }
  };
  return <Sheet title={own ? `New contract: ${p.ln}` : `Personal terms: ${p.ln}`} onClose={onClose}>
    <div class="kv small mb">{agreed && <><span>Agreed fee</span><span>{money(agreed.fee)}</span></>}<span>Current wage</span><span>{p.club >= 0 ? money(p.wage) + '/wk' : '—'}</span><span>Wage budget left</span><span>{money(c.wBudget - wageBill(g.userClub))}/wk</span>{!own && (() => { const out = signingOutlook(p); return <><span>Interest</span><span class={out.interested ? 'good' : out.refuses ? 'bad' : 'warn'}>{out.why}</span></>; })()}<span>Talks</span><span>{ended ? 'over' : `offer ${Math.min(round + 1, MAX_TALK_ROUNDS)} of ${MAX_TALK_ROUNDS}`}</span></div>
    <label class="f"><span>Weekly wage</span><Stepper v={o.wage} set={v => upd({ wage: v })} step={moneyStep} min={100} fmt={v => money(v)} /></label>
    <label class="f"><span>Length</span><Seg opts={[1, 2, 3, 4, 5].map(v => ({ v, l: v + ' yr' }))} on={o.years} set={v => upd({ years: v })} /></label>
    <label class="f"><span>Squad status promised</span><select value={o.status} onChange={e => upd({ status: +(e.target as HTMLSelectElement).value })}>{STATUS.slice(0, 6).map((s, i) => <option value={i}>{s}</option>)}</select></label>
    <label class="f"><span>Signing-on fee</span><Stepper v={o.bonus} set={v => upd({ bonus: v })} step={moneyStep} min={0} fmt={v => money(v)} /></label>
    <label class="chk"><input type="checkbox" checked={!!o.rc} onChange={e => upd({ rc: (e.target as HTMLInputElement).checked ? Math.round(playerValue(p, g.day) * 2.5 / 1e5) * 1e5 : undefined })} /> Include a release clause{o.rc ? ` (${money(o.rc)})` : ''}</label>
    {res && <div class={`card small ${res.cls}`}>{res.t}</div>}
    <div class="btns">
      <button class="btn pri" style={{ flex: 1 }} disabled={ended} onClick={() => go()}>Offer terms</button>
      {demand && !ended && <button class="btn warn" style={{ flex: 1 }} onClick={() => { setO(demand); go(demand); }}>Meet demands ({money(demand.wage)})</button>}
    </div>
  </Sheet>;
}
