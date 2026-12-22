import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { W, clubName, seasonLabel, fmtDate, money, squad } from '../../engine/util';
import { applyForJob, takeJob, ensureVacancies } from '../../engine/manager';
import { leagueDef } from '../../engine/world';
import { clubStrength } from '../../engine/team';
import { eloRank } from '../../engine/intl';
import { flag, nationName } from '../../data/nations';
import { nav, refresh, toast, tab } from '../store';
import { Card, Bar, Crest, Ovr, Tabs, Empty } from '../components';

function repLabel(r: number) { return r >= 85 ? 'World renowned' : r >= 70 ? 'Continental' : r >= 55 ? 'National' : r >= 40 ? 'Regional' : r >= 25 ? 'Local' : 'Unknown'; }

export function ManagerScreen() {
  const g = W.g, m = g.manager;
  const [t, setT] = useState('Profile');
  const tot = m.history.reduce((a, h) => ({ p: a.p + h.p, w: a.w + h.w, d: a.d + h.d, l: a.l + h.l }), { p: 0, w: 0, d: 0, l: 0 });
  return <div class="main">
    <div class="card flex"><div class="av" style={{ width: '54px', height: '54px', fontSize: '20px' }}>{m.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</div>
      <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: '18px' }}>{m.name}</div><div class="muted small">{flag(m.nat)} {nationName(m.nat)} · {m.age + Math.floor(g.day / 365.25)} · prefers {m.style}</div>
        <div class="small mt">{g.userClub >= 0 ? clubName(g.userClub) : 'Unemployed'}{m.natJob !== undefined ? ` · ${clubName(m.natJob)}` : ''}</div></div>
      <div class="right"><div class="big-num">{Math.round(m.rep)}</div><div class="tiny muted">{repLabel(m.rep)}</div></div></div>
    <Tabs tabs={['Profile', 'Jobs', 'Career']} on={t} set={setT} />
    {t === 'Profile' && <>
      <Card title="Reputation"><Bar v={m.rep} /><div class="muted small mt">Your reputation decides which clubs will hire you, which players will join you, and how much the press respects you. It grows with results above expectation and trophies.</div></Card>
      <Card title="Attributes">{([['tac', 'Tactical knowledge'], ['mot', 'Motivating'], ['man', 'Man management'], ['youth', 'Working with youngsters'], ['neg', 'Negotiating'], ['media', 'Media handling']] as const).map(([k, l]) => <div class="mb"><div class="flex between small"><span>{l}</span><b>{Math.round(m.attrs[k])}</b></div><Bar v={m.attrs[k]} max={99} /></div>)}</Card>
      <Card title="Record"><div class="grid3 center"><div><div class="big-num">{tot.p}</div><div class="tiny muted">Games</div></div><div><div class="big-num">{tot.p ? Math.round(tot.w / tot.p * 100) : 0}%</div><div class="tiny muted">Win rate</div></div><div><div class="big-num">{m.trophies.length}</div><div class="tiny muted">Trophies</div></div></div></Card>
    </>}
    {t === 'Jobs' && <Jobs />}
    {t === 'Career' && <>
      <Card title="Clubs managed" flush>{m.history.slice().reverse().map(h => <div class="row"><Crest c={g.clubs[h.club]} /><div class="grow"><div class="nm">{clubName(h.club)}</div><div class="sub">{fmtDate(h.from)} – {h.to ? fmtDate(h.to) : 'present'} · P{h.p} W{h.w} D{h.d} L{h.l}</div></div></div>)}{!m.history.length && <Empty t="No clubs yet." />}</Card>
      <Card title="Trophies" flush>{m.trophies.slice().reverse().map(t => <div class="row"><span class="icbox gold"><Icon n="trophy" size={18} /></span><div class="grow nm">{W.g.comps[t.comp]?.name ?? t.comp}</div><span class="muted">{seasonLabel(t.season)} · {clubName(t.club)}</span></div>)}{!m.trophies.length && <Empty t="Your trophy cabinet awaits." />}</Card>
    </>}
  </div>;
}

export function Jobs() {
  const g = W.g, m = g.manager;
  ensureVacancies();
  const vac = g.vacancies.map(v => g.clubs[v.club]).filter(c => c && c.id !== g.userClub).sort((a, b) => b.rep - a.rep);
  const natRank = eloRank();
  const nats = g.clubs.filter(c => c.isNat && c.id !== m.natJob).sort((a, b) => natRank.indexOf(a.isNat!) - natRank.indexOf(b.isNat!));
  const [showNat, setShowNat] = useState(false);
  const apply = (id: number) => {
    const r = applyForJob(id);
    if (r.ok) {
      if (confirm(`${r.text} Accept?`)) { takeJob(id); toast(`You are the new manager of ${g.clubs[id].name}!`); tab('home'); return; }
    } else toast(r.text);
    g.vacancies = g.vacancies.filter(v => !(v.club === id && !r.ok && Math.random() < 0.5));
    refresh();
  };
  return <>
    <Card title="Club vacancies" flush>
      {vac.map(c => { const chance = 1 / (1 + Math.exp(-((m.rep - c.rep) + 12) / 5)); return <div class="row">
        <Crest c={c} />
        <div class="grow tap" onClick={() => nav('clubinfo', c.id)}><div class="nm">{c.name}</div><div class="sub">{flag(c.nation)} {leagueDef(c.league)?.name} · rep {Math.round(c.rep)} · {chance > 0.7 ? 'good chance' : chance > 0.35 ? 'possible' : 'long shot'}</div></div>
        <Ovr v={Math.round(clubStrength(c.id))} />
        <button class="btn sm pri" onClick={() => apply(c.id)}>Apply</button>
      </div>; })}
      {!vac.length && <Empty t="No vacancies right now. Sackings happen through the season." />}
    </Card>
    <Card title="International management" right={<button class="btn sm ghost" onClick={() => setShowNat(!showNat)}>{showNat ? 'Hide' : 'Show'}</button>}>
      {m.natJob !== undefined ? <div class="flex between"><span>You manage <b>{clubName(m.natJob)}</b> alongside your club job.</span><button class="btn sm bad" onClick={() => { if (confirm('Resign from the national team?')) { m.natJob = undefined; refresh(); } }}>Resign</button></div>
        : <div class="muted small">National associations need a manager with a reputation of at least 50. You can manage a nation alongside a club.</div>}
      {showNat && <div class="card flush mt">{nats.slice(0, 80).map(c => <div class="row"><span style={{ fontSize: '20px' }}>{flag(c.isNat!)}</span><div class="grow"><div class="nm">{c.name}</div><div class="sub">World ranking {natRank.indexOf(c.isNat!) + 1} · Elo {Math.round(g.natElo[c.isNat!])}</div></div><button class="btn sm" onClick={() => { const r = applyForJob(c.id); if (r.ok && (natRank.indexOf(c.isNat!) > 30 || m.rep > 70 || Math.random() < 0.3)) { takeJob(c.id); toast(`You are the new manager of ${c.name}!`); } else toast(r.ok ? `${c.name} have chosen someone else.` : r.text); refresh(); }}>Apply</button></div>)}</div>}
    </Card>
  </>;
}
export { money, squad };
