import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { Comp, Fixture, TableRow } from '../../engine/types';
import { W, clubName, fmtDate, squad, shortName, seasonLabel } from '../../engine/util';
import { compFixtures, sortRows, clubFixtures } from '../../engine/comps';
import { leagueDef } from '../../engine/world';
import { LEAGUES } from '../../data/leagues';
import { flag, nationName, NATION_BY_CODE } from '../../data/nations';
import { nationSquad } from '../../engine/team';
import { nav } from '../store';
import { Card, Tabs, Crest, Empty, Res, Seg } from '../components';
import { resultFor, scoreText } from './home';

const KIND_ORDER: Record<string, number> = { league: 0, playoff: 1, cup: 2, cont: 3, intl: 4, friendly: 5 };

export function Comps() {
  const g = W.g;
  const mine = [g.userClub, g.manager.natJob].filter((x): x is number => x !== undefined && x >= 0);
  const [t, setT] = useState(mine.length ? 'Mine' : 'Domestic');
  const nations = Array.from(new Set(LEAGUES.map(l => l.nation))).sort((a, b) => nationName(a).localeCompare(nationName(b)));
  const [nat, setNat] = useState(g.userClub >= 0 ? g.clubs[g.userClub].nation : 'ENG');
  const all = Object.values(g.comps).filter(c => c.id !== '_hosts');
  let list: Comp[] = [];
  if (t === 'Mine') list = all.filter(c => mine.some(m => c.teams.includes(m)));
  else if (t === 'Domestic') list = all.filter(c => c.nation === nat && c.kind !== 'cont');
  else if (t === 'Continental') list = all.filter(c => c.kind === 'cont');
  else list = all.filter(c => c.kind === 'intl' || c.kind === 'friendly').filter(c => !c.id.startsWith('FR-'));
  list.sort((a, b) => (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || (a.tier ?? 0) - (b.tier ?? 0) || a.name.localeCompare(b.name));
  return <div class="main">
    <Tabs tabs={[...(mine.length ? ['Mine'] : []), 'Domestic', 'Continental', 'International']} on={t} set={setT} />
    {t === 'Domestic' && <div class="mb"><select value={nat} onChange={e => setNat((e.target as HTMLSelectElement).value)}>{nations.map(n => <option value={n}>{flag(n)} {nationName(n)}</option>)}</select></div>}
    <Card flush>{list.length ? list.map(c => <div class="row tap" onClick={() => nav('comp', c.id)}>
      <span class="icbox"><Icon n={c.kind === 'league' ? 'trophy' : c.kind === 'cup' ? 'cup' : c.kind === 'cont' ? 'star' : c.kind === 'intl' ? 'world' : c.kind === 'playoff' ? 'swap' : 'handshake'} size={20} /></span>
      <div class="grow"><div class="nm">{c.name}</div><div class="sub">{c.done ? `Winner: ${c.winner !== undefined ? clubName(c.winner) : '—'}` : c.stages[c.stages.length - 1]?.name ?? ''} · {c.teams.length} teams</div></div>
      <span class="dim">›</span>
    </div>) : <Empty t="No competitions." />}</Card>
  </div>;
}

function zoneFor(c: Comp, pos: number, n: number): string {
  if (c.kind !== 'league' || !c.leagueId) return '';
  const lg = leagueDef(c.leagueId); if (!lg) return '';
  if (lg.tier === 1 && NATION_BY_CODE[lg.nation]?.confed === 'UEFA') {
    const rank = Object.keys(W.g.coef).filter(k => NATION_BY_CODE[k]?.confed === 'UEFA').sort((a, b) => (W.g.coef[b] ?? 0) - (W.g.coef[a] ?? 0)).indexOf(lg.nation);
    const cl = rank < 0 ? 0 : rank < 4 ? 4 : rank === 4 ? 3 : rank < 7 ? 2 : rank < 20 ? 1 : 0;
    if (pos <= cl) return 'zone-ucl';
    if (pos <= cl + (rank < 12 ? 2 : rank < 24 ? 1 : 0)) return 'zone-uel';
  }
  if (lg.tier > 1 && lg.up && pos <= lg.up) return 'zone-up';
  if (lg.playoff && pos >= lg.playoff[0] && pos <= lg.playoff[1]) return 'zone-po';
  const lower = LEAGUES.find(l => l.nation === lg.nation && l.tier === lg.tier + 1);
  if (lower && lg.down && pos > n - lg.down) return 'zone-down';
  if (lg.relPlayoff && pos === lg.relPlayoff[0]) return 'zone-po';
  return '';
}

function Table({ rows, comp, hi }: { rows: TableRow[]; comp: Comp; hi: number[] }) {
  const s = sortRows(rows.slice());
  return <div class="scroll-x"><table class="t">
    <thead><tr><th>#</th><th>Team</th><th class="n">P</th><th class="n">W</th><th class="n">D</th><th class="n">L</th><th class="n">GD</th><th class="n">Pts</th><th>Form</th></tr></thead>
    <tbody>{s.map((r, i) => <tr class={`tap ${hi.includes(r.team) ? 'me' : ''}`} onClick={() => nav('clubinfo', r.team)}>
      <td class={zoneFor(comp, i + 1, s.length)}>{i + 1}</td><td class="nm">{clubName(r.team)}</td><td class="n">{r.p}</td><td class="n">{r.w}</td><td class="n">{r.d}</td><td class="n">{r.l}</td><td class="n">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td><td class="n"><b>{r.pts}</b></td>
      <td><span class="flex" style={{ gap: '2px' }}>{r.form.slice(-5).split('').map(x => <Res r={x} />)}</span></td>
    </tr>)}</tbody></table></div>;
}

export function CompView({ id }: { id: string }) {
  const g = W.g;
  const c = g.comps[id];
  const hasTable = !!c?.table || !!c?.stages.some(s => s.groups);
  const hasKO = !!c?.stages.some(s => s.kind === 'ko');
  const [t, setT] = useState(hasTable ? 'Table' : hasKO ? 'Knockout' : 'Fixtures');
  if (!c) return <div class="main"><Empty t="Competition not found." /></div>;
  const hi = [g.userClub, g.manager.natJob ?? -2];
  const tabs = [...(hasTable ? ['Table'] : []), ...(hasKO ? ['Knockout'] : []), 'Fixtures', 'Players', ...(c.kind === 'league' || c.kind === 'cup' || c.kind === 'cont' ? ['History'] : [])];
  return <div class="main">
    <div class="card"><div style={{ fontWeight: 800, fontSize: '17px' }}>{c.name}</div><div class="muted small">{seasonLabel(c.season)} · {c.done ? `Winner: ${c.winner !== undefined ? clubName(c.winner) : '—'}` : c.stages[c.stages.length - 1]?.name}</div></div>
    <Tabs tabs={tabs} on={t} set={setT} />
    {t === 'Table' && <>
      {c.table && <Card flush><Table rows={c.table} comp={c} hi={hi} /></Card>}
      {c.stages.filter(s => s.groups).flatMap(s => s.groups!).map(gr => <Card title={gr.name} flush><Table rows={gr.table} comp={c} hi={hi} /></Card>)}
      {c.kind === 'league' && <div class="small muted"><span class="zone-ucl">&nbsp;</span> Champions League <span class="zone-uel">&nbsp;</span> Europa League <span class="zone-up">&nbsp;</span> Promotion <span class="zone-po">&nbsp;</span> Play-offs <span class="zone-down">&nbsp;</span> Relegation</div>}
    </>}
    {t === 'Knockout' && <Knockout c={c} />}
    {t === 'Fixtures' && <CompFixtures c={c} />}
    {t === 'Players' && <TopPlayers c={c} />}
    {t === 'History' && <Card flush>{(() => { const key = (id: string) => id.replace(/\d{4}/, ''); const past = g.champions.filter(x => key(x.comp) === key(c.id)).slice().reverse(); return past.length ? past.map(x => <div class="row"><span class="muted">{seasonLabel(x.season)}</span><div class="grow nm">{clubName(x.club)}</div></div>) : <Empty t="No past winners recorded yet." />; })()}</Card>}
  </div>;
}

function Knockout({ c }: { c: Comp }) {
  const g = W.g;
  return <>{c.stages.filter(s => s.kind === 'ko').map(st => <Card title={st.name} flush>
    {st.ties!.map(t => {
      const fx = t.fixtures.map(id => g.fixtures[id]).filter(Boolean);
      const aggA = fx.reduce((s, f) => s + (f.played ? (f.h === t.a ? f.hg! : f.ag!) : 0), 0);
      const aggB = fx.reduce((s, f) => s + (f.played ? (f.h === t.b ? f.hg! : f.ag!) : 0), 0);
      const last = fx[fx.length - 1];
      return <div class="row">
        <div class="grow">
          <div class="nm" style={{ fontWeight: t.winner === t.a ? 800 : 400, opacity: t.winner !== undefined && t.winner !== t.a ? 0.6 : 1 }}>{clubName(t.a)}</div>
          <div class="nm" style={{ fontWeight: t.winner === t.b ? 800 : 400, opacity: t.winner !== undefined && t.winner !== t.b ? 0.6 : 1 }}>{clubName(t.b)}</div>
        </div>
        <div class="right small">{fx.some(f => f.played) ? <><b>{aggA}-{aggB}</b>{last?.pens ? <div class="muted">pens</div> : null}</> : <span class="muted">{fx[0] ? fmtDate(fx[0].day, false) : ''}</span>}
          <div class="muted tiny">{fx.map(f => f.played ? `${f.hg}-${f.ag}` : '').filter(Boolean).join(', ')}</div></div>
      </div>;
    })}
  </Card>)}</>;
}

function CompFixtures({ c }: { c: Comp }) {
  const g = W.g;
  const fx = compFixtures(c.id).slice().sort((a, b) => a.day - b.day || a.id - b.id);
  const stages: string[] = [];
  for (const f of fx) if (!stages.includes(f.stage)) stages.push(f.stage);
  const cur = stages.find(s => fx.some(f => f.stage === s && !f.played)) ?? stages[stages.length - 1];
  const [st, setSt] = useState(cur);
  const sel = stages.includes(st) ? st : cur;
  const list = fx.filter(f => f.stage === sel);
  if (!stages.length) return <Empty t="No fixtures yet." />;
  return <>
    <select class="mb" value={sel} onChange={e => setSt((e.target as HTMLSelectElement).value)}>{stages.map(s => <option>{s}</option>)}</select>
    <Card flush>{list.map(f => <FixtureRow f={f} />)}</Card>
  </>;
}

export function FixtureRow({ f, me }: { f: Fixture; me?: number }) {
  const g = W.g;
  const user = [g.userClub, g.manager.natJob].includes(f.h) || [g.userClub, g.manager.natJob].includes(f.a);
  const go = () => { if (user) nav(f.played ? 'postmatch' : 'prematch', f.id); };
  return <div class={`row${user ? ' tap' : ''}`} onClick={go} style={user ? { background: 'rgba(46,229,157,.05)' } : {}}>
    <div class="dim tiny" style={{ width: '48px' }}>{fmtDate(f.day, false)}</div>
    <div class="grow right nm" style={{ fontWeight: f.played && f.hg! > f.ag! ? 700 : 400 }}>{clubName(f.h)}</div>
    <div style={{ minWidth: '54px', textAlign: 'center', fontWeight: 800 }}>{f.played ? `${f.hg}-${f.ag}` : 'v'}<div class="tiny muted">{f.pens ? `p ${f.pens[0]}-${f.pens[1]}` : f.et ? 'aet' : ''}</div></div>
    <div class="grow nm" style={{ fontWeight: f.played && f.ag! > f.hg! ? 700 : 400 }}>{clubName(f.a)}</div>
    {me !== undefined && f.played && <Res r={resultFor(f, me)} />}
  </div>;
}

function TopPlayers({ c }: { c: Comp }) {
  const g = W.g;
  const [k, setK] = useState<'gls' | 'ast' | 'rat'>('gls');
  const isIntl = c.kind === 'intl';
  // per-competition goals from fixture scorers
  const goals = new Map<number, number>();
  for (const f of compFixtures(c.id)) for (const s of f.scorers ?? []) goals.set(s[0], (goals.get(s[0]) ?? 0) + 1);
  const ps = c.teams.flatMap(t => (g.clubs[t].isNat ? nationSquad(g.clubs[t].isNat!) : squad(t)));
  let rows: { id: number; v: number; club: number }[];
  if (k === 'gls') rows = Array.from(goals.entries()).map(([id, v]) => ({ id, v, club: g.players[id]?.club ?? -1 }));
  else if (k === 'ast') rows = ps.map(p => ({ id: p.id, v: p.st.ast, club: p.club }));
  else rows = ps.filter(p => p.st.apps >= 5).map(p => ({ id: p.id, v: p.st.rat / Math.max(1, p.st.apps + p.st.sub) / 10, club: p.club }));
  rows = rows.filter(r => g.players[r.id]).sort((a, b) => b.v - a.v).slice(0, 25);
  return <>
    <div class="mb"><Seg opts={[{ v: 'gls', l: 'Goals (this comp)' }, ...(isIntl ? [] : [{ v: 'ast', l: 'Assists (season)' }, { v: 'rat', l: 'Avg rating (season)' }])] as any} on={k} set={setK} /></div>
    <Card flush>{rows.length ? rows.map((r, i) => { const p = g.players[r.id]; return <div class="row tap" onClick={() => nav('player', r.id)}><span class="dim" style={{ width: '20px' }}>{i + 1}</span><div class="grow"><div class="nm">{shortName(p)}</div><div class="sub">{clubName(r.club)}</div></div><b>{k === 'rat' ? r.v.toFixed(2) : r.v}</b></div>; }) : <Empty t="No data yet." />}</Card>
  </>;
}

export function Fixtures() {
  const g = W.g;
  const teams = [g.userClub, g.manager.natJob].filter((x): x is number => x !== undefined && x >= 0);
  const [tid, setTid] = useState(teams[0]);
  if (tid === undefined) return <div class="main"><Empty t="No team." /></div>;
  const fx = clubFixtures(tid);
  const nextIdx = fx.findIndex(f => !f.played);
  return <div class="main">
    {teams.length > 1 && <div class="mb"><Seg opts={teams.map(id => ({ v: id, l: g.clubs[id].name }))} on={tid} set={setTid} /></div>}
    <Card flush>{fx.map((f, i) => {
      const home = f.h === tid, opp = home ? f.a : f.h;
      const comp = g.comps[f.comp];
      return <div class={`row tap`} style={i === nextIdx ? { background: 'rgba(255,181,71,.08)' } : {}} onClick={() => nav(f.played ? 'postmatch' : 'prematch', f.id)}>
        <div style={{ width: '54px' }} class="small"><div>{fmtDate(f.day, false)}</div><div class="tiny dim">{comp?.short ?? ''}</div></div>
        <Crest c={g.clubs[opp]} />
        <div class="grow"><div class="nm">{g.clubs[opp].name} <span class="muted">({home ? 'H' : f.neutral ? 'N' : 'A'})</span></div><div class="sub">{f.stage}</div></div>
        {f.played ? <><b>{home ? `${f.hg}-${f.ag}` : `${f.ag}-${f.hg}`}</b><Res r={resultFor(f, tid)} /></> : <span class="dim small">{scoreText(f)}</span>}
      </div>;
    })}{!fx.length && <Empty t="No fixtures." />}</Card>
  </div>;
}
