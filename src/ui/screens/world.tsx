import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { W, clubName, seasonLabel, fmtDate, shortName } from '../../engine/util';
import { eloRank } from '../../engine/intl';
import { flag, nationName, NATION_BY_CODE } from '../../data/nations';
import { nav } from '../store';
import { Card, Tabs, Empty } from '../components';

export function World() {
  const g = W.g;
  const [t, setT] = useState('News');
  const [season, setSeason] = useState(g.season - 1);
  const seasons = Array.from(new Set(g.champions.map(c => c.season))).sort((a, b) => b - a);
  return <div class="main">
    <Tabs tabs={['News', 'Champions', 'Awards', 'Rankings', 'Coefficients']} on={t} set={setT} />
    {t === 'News' && <Card flush>{g.news.slice(0, 250).map(n => <div class="row"><div class="grow"><div class="small" style={{ whiteSpace: 'normal' }}>{n.text}</div><div class="sub">{fmtDate(n.day)}</div></div></div>)}</Card>}
    {t === 'Champions' && <>
      {seasons.length > 0 && <select class="mb" value={season} onChange={e => setSeason(+(e.target as HTMLSelectElement).value)}>{seasons.map(s => <option value={s}>{seasonLabel(s)}</option>)}</select>}
      <Card flush>{g.champions.filter(c => c.season === (seasons.includes(season) ? season : seasons[0])).map(c => <div class="row tap" onClick={() => nav('clubinfo', c.club)}><span class="icbox gold"><Icon n="trophy" size={18} /></span><div class="grow"><div class="nm">{c.name}</div><div class="sub">{clubName(c.club)}</div></div></div>)}{!seasons.length && <Empty t="Champions appear as competitions finish." />}</Card>
    </>}
    {t === 'Awards' && <Card flush>{g.awards.slice().reverse().map(a => { const p = g.players[a.player]; return <div class={`row${p ? ' tap' : ''}`} onClick={() => p && nav('player', a.player)}><span>🏅</span><div class="grow"><div class="nm">{a.award}</div><div class="sub">{seasonLabel(a.season)} · {p ? shortName(p) : 'Retired'} · {clubName(a.club)}</div></div></div>; })}{!g.awards.length && <Empty t="Awards are handed out at the end of each season." />}</Card>}
    {t === 'Rankings' && <Card title="World rankings (Elo)" flush>{eloRank().slice(0, 100).map((n, i) => <div class="row tap" onClick={() => { const c = g.clubs.find(x => x.isNat === n); if (c) nav('clubinfo', c.id); }}><span class="dim" style={{ width: '24px' }}>{i + 1}</span><span>{flag(n)}</span><div class="grow nm">{nationName(n)}</div><span class="tag">{NATION_BY_CODE[n]?.confed}</span><b>{Math.round(g.natElo[n])}</b></div>)}</Card>}
    {t === 'Coefficients' && <Card title="UEFA nation coefficients" flush>{Object.entries(g.coef).filter(([n]) => NATION_BY_CODE[n]?.confed === 'UEFA').sort((a, b) => b[1] - a[1]).map(([n, v], i) => <div class="row"><span class="dim" style={{ width: '24px' }}>{i + 1}</span><span>{flag(n)}</span><div class="grow nm">{nationName(n)}</div><b>{v.toFixed(1)}</b></div>)}</Card>}
  </div>;
}
