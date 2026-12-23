import { useState } from 'preact/hooks';
import { isDeadlineDay } from '../../engine/actions';
import { Icon } from '../icons';
import { W, fmtDay, fmtDate, clubName, money, seasonLabel, squad, age, STATUS } from '../../engine/util';
import { ratingAt } from '../../engine/positions';
import { signSchoolboy, releaseSchoolboy } from '../../engine/youth';
import { nextFixture, sortRows } from '../../engine/comps';
import { leaguePos, objectiveProgress, takeJob, applyForJob } from '../../engine/manager';
import { userRespond } from '../../engine/transfers';
import { askingPrice, yearsLeft } from '../../engine/transfers';
import { playerValue } from '../../engine/player';
import { leagueDef } from '../../engine/world';
import { nav, refresh, toast, tab, back } from '../store';
import { Card, Crest, Bar, Form, Empty, Stepper, moneyStep, Tabs, PosChip, Ovr } from '../components';
import type { Fixture, Message, Player } from '../../engine/types';

export function fixtureLabel(f: Fixture, me: number) {
  const home = f.h === me;
  const opp = home ? f.a : f.h;
  return { opp, home, comp: W.g.comps[f.comp]?.short ?? f.comp, name: W.g.comps[f.comp]?.name ?? f.comp };
}
export function resultFor(f: Fixture, me: number): string {
  if (!f.played) return '';
  const my = f.h === me ? f.hg! : f.ag!, th = f.h === me ? f.ag! : f.hg!;
  if (my === th && f.pens) { const mp = f.h === me ? f.pens[0] : f.pens[1], tp = f.h === me ? f.pens[1] : f.pens[0]; return mp > tp ? 'W' : 'L'; }
  return my > th ? 'W' : my < th ? 'L' : 'D';
}
export function scoreText(f: Fixture) {
  if (!f.played) return 'v';
  return `${f.hg}-${f.ag}${f.et ? ' aet' : ''}${f.pens ? ` (${f.pens[0]}-${f.pens[1]}p)` : ''}`;
}

export function Home() {
  const g = W.g, m = g.manager;
  const uc = g.userClub;
  const c = uc >= 0 ? g.clubs[uc] : undefined;
  const unread = g.inbox.filter(x => !x.read).slice(0, 4);
  const teams = [uc, m.natJob].filter((x): x is number => x !== undefined && x >= 0);
  return <div class="main">
    {isDeadlineDay() && <div class="card deadline">
      <div class="flex between"><b>⏰ Transfer deadline day</b><button class="btn sm" onClick={() => tab('transfers')}>Transfers ›</button></div>
      <div class="small mt">Last chance to buy, sell or loan before the window shuts. It closes when you press <b>Close window</b>. Free agents can still be signed afterwards.</div>
    </div>}
    {c ? <ClubHeader /> : <Card title="Unemployed">
      <p class="muted">You are out of work. Apply for vacancies — your reputation ({Math.round(m.rep)}) decides who will listen.</p>
      <button class="btn pri" onClick={() => nav('jobs')}>Find a job</button>
    </Card>}
    {teams.map(t => <NextMatch club={t} />)}
    <div class="wide2">
      <div>
        {c && <Card title="Confidence" right={<button class="btn sm ghost" onClick={() => nav('club', 'board')}>Board ›</button>}>
          <Conf label="Board" v={m.confBoard} />
          <Conf label="Supporters" v={m.confFans} />
          <Conf label="Dressing room" v={m.confPlayers} />
        </Card>}
        {c && m.objectives.length > 0 && <Card title={`Objectives ${seasonLabel(g.season)}`} flush>
          {m.objectives.map(o => { const pr = objectiveProgress(o); return <div class="row"><span>{pr.met === true ? '✅' : pr.met === false ? '❌' : pr.behind ? '⚠️' : '⏳'}</span><div class="grow"><div class="nm" style={{ whiteSpace: 'normal' }}>{o.text}</div><div class="sub">{o.importance} · {pr.text}</div></div></div>; })}
        </Card>}
      </div>
      <div>
        <Card title="Inbox" flush right={<button class="btn sm ghost" onClick={() => tab('inbox')}>All ›</button>}>
          {!unread.length ? <div class="row muted">No unread messages.</div> : unread.map(x => <MsgRow m={x} />)}
        </Card>
        {c && c.league && <MiniTable />}
        <Card title="News" flush right={<button class="btn sm ghost" onClick={() => nav('world')}>World ›</button>}>
          {g.news.slice(0, 6).map(n => <div class="row"><div class="grow"><div class="small" style={{ whiteSpace: 'normal' }}>{n.text}</div><div class="sub">{fmtDate(n.day)}</div></div></div>)}
        </Card>
      </div>
    </div>
  </div>;
}

function Conf({ label, v }: { label: string; v: number }) {
  const t = v >= 80 ? 'Delighted' : v >= 65 ? 'Pleased' : v >= 50 ? 'Satisfied' : v >= 35 ? 'Concerned' : v >= 20 ? 'Unhappy' : 'Furious';
  return <div class="mb"><div class="flex between small"><span>{label}</span><span class="muted">{t} ({Math.round(v)})</span></div><Bar v={v} /></div>;
}

function ClubHeader() {
  const g = W.g, c = g.clubs[g.userClub];
  const pos = leaguePos(c.id);
  const lg = leagueDef(c.league);
  return <div class="card"><div class="flex">
    <Crest c={c} lg />
    <div class="grow" style={{ flex: 1 }}>
      <div style={{ fontWeight: 800, fontSize: '18px' }}>{c.name}</div>
      <div class="muted small">{lg?.name}{pos ? ` · ${pos}${['th', 'st', 'nd', 'rd'][(pos % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][pos % 100] || 'th'}` : ''}</div>
      <div class="flex mt small"><Form s={c.form} /></div>
    </div>
    <div class="right small"><div class="muted">Balance</div><b>{money(c.bal)}</b><div class="muted mt">Transfer budget</div><b>{money(c.tBudget)}</b></div>
  </div></div>;
}

function NextMatch({ club }: { club: number }) {
  const g = W.g;
  const f = nextFixture(club);
  const c = g.clubs[club];
  if (!f) return <Card title={c.isNat ? `${c.name} — next match` : 'Next match'}><div class="muted">No fixtures scheduled.</div></Card>;
  const { opp, home, name } = fixtureLabel(f, club);
  const today = f.day === g.day;
  return <Card title={c.isNat ? `${c.name} — next match` : 'Next match'} right={<span class="tag">{name}</span>}>
    <div class="flex">
      <Crest c={g.clubs[opp]} />
      <div style={{ flex: 1 }}><b>{g.clubs[opp].name}</b> <span class="muted">({home ? 'H' : f.neutral ? 'N' : 'A'})</span><div class="muted small">{fmtDay(f.day)} · {f.stage}</div></div>
      {today ? <button class="btn warn" onClick={() => nav('prematch', f.id)}>Match day ›</button> : <button class="btn sm" onClick={() => nav('tactics', club)}>Tactics</button>}
    </div>
  </Card>;
}

function MiniTable() {
  const g = W.g, uc = g.userClub, c = g.clubs[uc];
  const comp = g.comps[c.league];
  if (!comp?.table) return null;
  const rows = sortRows(comp.table.slice());
  const i = rows.findIndex(r => r.team === uc);
  const lo = Math.max(0, Math.min(rows.length - 5, i - 2));
  return <Card title={comp.name} flush right={<button class="btn sm ghost" onClick={() => nav('comp', comp.id)}>Table ›</button>}>
    <table class="t"><tbody>{rows.slice(lo, lo + 5).map((r, k) => <tr class={r.team === uc ? 'me' : ''}><td>{lo + k + 1}</td><td class="nm">{clubName(r.team)}</td><td class="n">{r.p}</td><td class="n">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td><td class="n"><b>{r.pts}</b></td></tr>)}</tbody></table>
  </Card>;
}

const KIND_ICON: Record<string, string> = { offer: 'money', board: 'board', scout: 'scouting', media: 'news', job: 'briefcase', loan: 'loan', youth: 'youth', contract: 'contract', info: 'info', match: 'ball', player: 'player' };
function MsgRow({ m }: { m: Message }) {
  return <div class={`row tap${m.read ? '' : ' msg-unread'}`} onClick={() => nav('msg', m.id)}>
    <span class={'icbox k-' + (m.kind ?? 'info')}><Icon n={KIND_ICON[m.kind ?? 'info'] ?? 'inbox'} size={18} /></span>
    <div class="grow"><div class="nm">{m.subject}</div><div class="sub">{m.from} · {fmtDate(m.day)}</div></div>
    {m.action && !m.done && <span class="tag y">ACTION</span>}
  </div>;
}

export function Inbox() {
  const g = W.g;
  const [f, setF] = useState<'all' | 'unread' | 'action'>('all');
  const list = g.inbox.filter(m => f === 'all' || (f === 'unread' ? !m.read : m.action && !m.done)).slice(0, 150);
  return <div class="main">
    <div class="flex between mb">
      <Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }, { id: 'action', label: 'Needs action' }] as const} on={f} set={setF} />
      <button class="btn sm" onClick={() => { g.inbox.forEach(m => m.read = true); refresh(); }}>Mark all read</button>
    </div>
    <Card flush>{list.length ? list.map(m => <MsgRow m={m} />) : <Empty t="Nothing here." />}</Card>
  </div>;
}

export function MsgView({ id }: { id: number }) {
  const g = W.g;
  const m = g.inbox.find(x => x.id === id);
  if (!m) return <div class="main"><Empty t="Message not found." /></div>;
  if (!m.read) { m.read = true; }
  return <div class="main">
    <Card>
      <div class="muted small">{m.from} · {fmtDay(m.day)}</div>
      <h2 style={{ margin: '6px 0 12px', fontSize: '18px' }}>{m.subject}</h2>
      <div class="pre">{m.body}</div>
    </Card>
    {m.action === 'offer' && <OfferAction m={m} />}
    {m.action === 'job' && <JobAction m={m} />}
    {m.action === 'youthsign' && <YouthSignAction m={m} />}
    {(m.kind === 'player' || m.kind === 'scout' || m.kind === 'loan') && typeof m.ref === 'number' && g.players[m.ref] && <button class="btn block mb" onClick={() => nav('player', m.ref)}>View player</button>}
    {m.kind === 'loan' && <button class="btn block mb" onClick={() => nav('transfers', 'Loans')}>Loan tracker</button>}
    {m.kind === 'scout' && <button class="btn block mb" onClick={() => nav('scouting')}>Scouting centre</button>}
    {m.kind === 'youth' && <button class="btn block mb" onClick={() => nav('squad', 'Academy')}>View academy</button>}
    {m.kind === 'board' && <button class="btn block mb" onClick={() => nav('club', 'board')}>Board & objectives</button>}
    <button class="btn bad block" onClick={() => { g.inbox = g.inbox.filter(x => x !== m); back(); }}>Delete message</button>
  </div>;
}

function OfferAction({ m }: { m: Message }) {
  const g = W.g;
  const o = g.offers.find(x => x.id === m.ref);
  const p = o ? g.players[o.player] : undefined;
  const [counter, setCounter] = useState(o ? Math.round(Math.max(o.fee * 1.2, p ? askingPrice(p) : 0) / 50000) * 50000 : 0);
  const [res, setRes] = useState('');
  if (!o || !p) return <Card><div class="muted">This offer has expired.</div></Card>;
  if (m.done || o.status !== 'pending') return <Card><div class="muted">{res || `Offer ${o.status}.`}</div></Card>;
  const act = (accept: boolean, cnt?: number) => { const t = userRespond(o, accept, cnt); m.done = true; setRes(t); toast(t); refresh(); };
  const buyer = g.clubs[o.from];
  const yl = yearsLeft(p);
  return <><Card title={o.loan ? 'Loan offer' : 'Transfer offer'}>
    <div class="row tap" style={{ padding: '0 0 10px' }} onClick={() => nav('player', p.id)}>
      <PosChip p={p.best} /><div class="grow"><div class="nm">{p.fn} {p.ln} ›</div><div class="sub">{age(p)} yrs · {STATUS[p.status]} · {p.st.apps + p.st.sub} app{p.st.apps + p.st.sub === 1 ? '' : 's'}, {p.st.gls} goal{p.st.gls === 1 ? '' : 's'} this season</div></div><Ovr v={p.ovr} lg />
    </div>
    <div class="kv mb">
      <span>Bidder</span><span class="tap" onClick={() => nav('clubinfo', buyer.id)}>{buyer.name} ›</span>
      <span>Value</span><span>{money(playerValue(p, g.day))}</span>
      {!o.loan && <><span>Offer</span><span><b>{money(o.fee)}</b> ({Math.round(o.fee / Math.max(1, playerValue(p, g.day)) * 100)}% of value)</span></>}
      {o.loan && <><span>Wage contribution</span><span>{o.loanWagePct}%</span></>}
      <span>Contract</span><span>{yl <= 0 ? 'expires this season' : `${yl} more season${yl > 1 ? 's' : ''}`} · {money(p.wage)}/wk</span>
      <span>Potential</span><span>{age(p) <= 23 ? `${Math.round(p.pa)} (ceiling)` : 'peaked'}</span>
    </div>
    <div class="btns mb"><button class="btn pri" onClick={() => act(true)}>Accept</button><button class="btn bad" onClick={() => act(false)}>Reject</button></div>
    {!o.loan && <><div class="muted small mb">Or ask for more:</div><Stepper v={counter} set={setCounter} step={moneyStep} min={o.fee} fmt={v => money(v)} /><button class="btn block mt" onClick={() => act(false, counter)}>Counter-offer {money(counter)}</button></>}
  </Card><Backups p={p} /></>;
}

/** Who would play in his position if he left: best alternatives by rating in that role. */
export function Backups({ p }: { p: Player }) {
  const g = W.g;
  const alts = squad(g.userClub).filter(x => x.id !== p.id && !x.inj?.days && !(x.loan && x.loan.from === g.userClub))
    .map(x => ({ x, r: Math.round(ratingAt(x, p.best)) })).sort((a, b) => b.r - a.r).slice(0, 3);
  const drop = alts.length ? p.ovr - alts[0].r : p.ovr;
  return <Card title={`If he leaves: cover at ${p.best}`}>
    {alts.length ? alts.map(({ x, r }) => <div class="row tap" onClick={() => nav('player', x.id)}><PosChip p={x.best} /><div class="grow"><div class="nm">{x.fn[0]}. {x.ln}</div><div class="sub">{age(x)} yrs · natural {x.best}{x.best !== p.best ? ` · plays ${p.best} at ${r}` : ''}</div></div><Ovr v={r} /></div>) : <Empty t="Nobody else can play there." />}
    <div class="small mt" style={{ color: drop >= 6 ? 'var(--bad)' : drop >= 3 ? 'var(--warn)' : 'var(--acc)' }}>
      {drop <= 0 ? 'You already have cover as good as him.' : `Your best replacement is ${drop} point${drop === 1 ? '' : 's'} weaker${drop >= 6 ? ': you would need to sign someone.' : '.'}`}
    </div>
  </Card>;
}

function YouthSignAction({ m }: { m: Message }) {
  const p = W.g.players[m.ref];
  const [res, setRes] = useState('');
  if (!p || !p.school || m.done) return <Card><div class="muted">{res || 'Dealt with.'}</div></Card>;
  const act = (sign: boolean) => { const t = sign ? signSchoolboy(p.id) : releaseSchoolboy(p.id); m.done = true; setRes(t); toast(t); refresh(); };
  return <Card title="Your decision">
    <div class="btns"><button class="btn pri" onClick={() => act(true)}>Sign him</button><button class="btn" onClick={() => nav('player', p.id)}>View player</button><button class="btn bad" onClick={() => act(false)}>Let him go</button></div>
  </Card>;
}

function JobAction({ m }: { m: Message }) {
  const g = W.g;
  const c = g.clubs[m.ref];
  if (m.done) return <Card><div class="muted">You have responded to this approach.</div></Card>;
  return <Card title="Your decision">
    <p class="muted small">Accepting means leaving {g.userClub >= 0 ? g.clubs[g.userClub].name : 'unemployment'} immediately.</p>
    <div class="btns">
      <button class="btn pri" onClick={() => { m.done = true; takeJob(c.id); toast(`You are the new manager of ${c.name}!`); tab('home'); }}>Take the job</button>
      <button class="btn" onClick={() => { m.done = true; refresh(); }}>Not interested</button>
      <button class="btn ghost" onClick={() => nav('clubinfo', c.id)}>About {c.short}</button>
    </div>
  </Card>;
}

export function NewsScreen() {
  const g = W.g;
  return <div class="main"><Card flush>{g.news.slice(0, 200).map(n => <div class="row"><div class="grow"><div class="small" style={{ whiteSpace: 'normal' }}>{n.text}</div><div class="sub">{fmtDate(n.day)}</div></div></div>)}</Card></div>;
}
