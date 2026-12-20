// Youth centre: schoolboys growing up at the club, the academy, youth scouting and recruitment.
import { useState } from 'preact/hooks';
import { W, age, fmtDate, money, squad, dayOf, dateOf } from '../../engine/util';
import { staffQuality } from '../../engine/club';
import { stars } from '../../engine/scouting';
import { promoteYouth } from '../../engine/actions';
import {
  schoolboys, youthCentreCap, youthPotView, SIGN_AGE, signSchoolboy, releaseSchoolboy,
  startYouthScouting, youthScoutCost, youthScoutDays, recruitFind,
} from '../../engine/youth';
import { NATIONS, flag, nationName } from '../../data/nations';
import { nav, refresh, toast } from '../store';
import { Card, Tabs, Empty, Stars, PosChip, Ovr, Bar, Sparkline } from '../components';
import type { Player } from '../../engine/types';

const potStars = (p: { pa: number; id: number }) => { const [lo, hi] = youthPotView(p); return stars((lo + hi) / 2); };
const potText = (p: { pa: number; id: number }) => { const [lo, hi] = youthPotView(p); return lo === hi ? `${lo}` : `${lo}-${hi}`; };
/** Overall gained since the first snapshot we have for him. */
const gained = (p: Player) => (p.prog.length ? p.ovr - p.prog[0][1] : 0);
/** Day he turns 16. */
const sixteenth = (p: Player) => p.dob + Math.round(SIGN_AGE * 365.25);

export function YouthCentre() {
  const g = W.g;
  const [t, setT] = useState<'Schoolboys' | 'Academy' | 'Recruit'>('Schoolboys');
  if (g.userClub < 0) return <div class="main"><Empty t="You need a club to run a youth centre." /></div>;
  const c = g.clubs[g.userClub];
  const kids = schoolboys(c.id);
  const cap = youthCentreCap(c);
  const head = Math.round(staffQuality(c.id, 'YTH', 'jP'));
  const d = dateOf(g.day);
  const nextIntake = dayOf(d.getUTCMonth() > 2 || (d.getUTCMonth() === 2 && d.getUTCDate() >= 15) ? d.getUTCFullYear() + 1 : d.getUTCFullYear(), 3, 15);
  return <div class="main">
    <Card title="Youth centre" right={<span class="small muted">Next intake {fmtDate(nextIntake)}</span>}>
      <div class="kv">
        <span>Youth facilities</span><span><b>{c.fac.youth}/10</b></span>
        <span>Training facilities</span><span><b>{c.fac.train}/10</b></span>
        <span>Head of Youth (judging talent)</span><span><b>{head}</b>/99</span>
        <span>Places used</span><span><b>{kids.length}/{cap}</b></span>
      </div>
      <div class="mt"><Bar v={kids.length} max={cap} /></div>
      <div class="muted small mt">Boys join at 13-15 and develop here. At {SIGN_AGE} they can sign a professional contract; if you don't offer one within 45 days, another club will. Better youth facilities mean more places, better intakes and faster development. A better Head of Youth Development judges their potential more accurately.</div>
    </Card>
    <Tabs tabs={['Schoolboys', 'Academy', 'Recruit'] as const} on={t} set={setT} />
    {t === 'Schoolboys' && <Schoolboys kids={kids} />}
    {t === 'Academy' && <Academy />}
    {t === 'Recruit' && <Recruit full={kids.length >= cap} />}
  </div>;
}

function Schoolboys({ kids }: { kids: Player[] }) {
  const g = W.g;
  if (!kids.length) return <Card><Empty t="No schoolboys yet. New boys arrive at the March intake, or recruit them through youth scouting." /></Card>;
  return <Card flush>{kids.map(p => {
    const ready = age(p) >= SIGN_AGE;
    const g2 = gained(p);
    return <div class="row tap" onClick={() => nav('player', p.id)}>
      <PosChip p={p.best} />
      <div class="grow">
        <div class="nm">{flag(p.nat)} {p.fn[0]}. {p.ln}{p.gem && <span class="tag g" style={{ marginLeft: '6px' }}>GEM</span>}</div>
        <div class="sub">{age(p)} yrs · {ready ? <b style={{ color: 'var(--warn)' }}>sign by {fmtDate(p.signBy ?? g.day)}</b> : `can sign ${fmtDate(sixteenth(p))}`} · {g2 > 0 ? <span style={{ color: 'var(--acc)' }}>+{g2} since joining</span> : 'just joined'}</div>
      </div>
      <div class="right"><Stars v={potStars(p)} /><div class="tiny muted">pot {potText(p)}</div></div>
      <Ovr v={p.ovr} />
    </div>;
  })}</Card>;
}

function Academy() {
  const g = W.g;
  const list = squad(g.userClub).filter(p => p.youth).sort((a, b) => b.pa - a.pa);
  if (!list.length) return <Card><Empty t="No academy players. Sign schoolboys at 16, or wait for the March intake." /></Card>;
  return <Card flush>{list.map(p => <div class="row tap" onClick={() => nav('player', p.id)}>
    <PosChip p={p.best} />
    <div class="grow">
      <div class="nm">{flag(p.nat)} {p.fn[0]}. {p.ln}{p.gem && <span class="tag g" style={{ marginLeft: '6px' }}>GEM</span>}</div>
      <div class="sub">{age(p)} yrs · {p.st.apps + p.st.sub} first-team apps · {gained(p) > 0 ? <span style={{ color: 'var(--acc)' }}>+{gained(p)}</span> : '±0'} · pot {potText(p)}</div>
    </div>
    <button class="btn sm" onClick={e => { e.stopPropagation(); promoteYouth(p.id); toast(`${p.ln} promoted to the first team`); refresh(); }}>Promote</button>
    <Ovr v={p.ovr} />
  </div>)}</Card>;
}

function Recruit({ full }: { full: boolean }) {
  const g = W.g;
  const c = g.clubs[g.userClub];
  const [nation, setNation] = useState(c.nation);
  const finds = g.youthFinds.filter(f => g.day <= f.expires);
  const trip = g.youthScout;
  return <>
    <Card title="Youth scouting">
      {trip ? <div class="small">Your scouts are watching schoolboy football in <b>{flag(trip.nation)} {nationName(trip.nation)}</b>. Report due {fmtDate(trip.done)}.</div> : <>
        <label class="f"><span>Country to scout</span><select value={nation} onChange={e => setNation((e.target as HTMLSelectElement).value)}>{NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(n => <option value={n.code}>{flag(n.code)} {n.name}</option>)}</select></label>
        <div class="muted small mb">Trip takes about {youthScoutDays()} days and costs {money(youthScoutCost(nation))}. Strong footballing nations produce more talent; a better chief scout finds better boys.</div>
        <button class="btn pri block" onClick={() => { const e = startYouthScouting(nation); toast(e || 'Youth scouts sent'); refresh(); }}>Send youth scouts</button>
      </>}
    </Card>
    <Card title="Boys your scouts found" flush>
      {finds.length ? finds.map(f => {
        const [lo, hi] = youthPotView(f);
        return <div class="row">
          <PosChip p={f.pos} />
          <div class="grow">
            <div class="nm">{flag(f.nat)} {f.fn[0]}. {f.ln}</div>
            <div class="sub">{f.age} yrs · current {Math.max(20, f.ovr - 3)}-{f.ovr + 3} · pot {lo === hi ? lo : `${lo}-${hi}`} · until {fmtDate(f.expires)}</div>
          </div>
          <div class="right"><Stars v={stars((lo + hi) / 2)} /></div>
          <button class="btn sm pri" disabled={full} onClick={() => { toast(recruitFind(f.id)); refresh(); }}>{money(f.fee)}</button>
        </div>;
      }) : <Empty t="No boys on your list. Send the youth scouts on a trip." />}
    </Card>
    {full && <div class="muted small">The youth centre is full. Upgrade the youth facilities or release a schoolboy to make room.</div>}
  </>;
}

/** Player screen tab for a schoolboy. */
export function SchoolboyTab({ p }: { p: Player }) {
  const g = W.g;
  const ready = age(p) >= SIGN_AGE;
  return <>
    <Card title="Youth centre">
      <div class="kv">
        <span>Age</span><span>{age(p)}</span>
        <span>Professional contract</span><span>{ready ? <b style={{ color: 'var(--warn)' }}>Offer by {fmtDate(p.signBy ?? g.day)}</b> : `possible from ${fmtDate(sixteenth(p))}`}</span>
        <span>Potential (Head of Youth)</span><span>{potText(p)}</span>
        <span>Progress since joining</span><span>{gained(p) >= 0 ? '+' : ''}{gained(p)}</span>
      </div>
      {p.gem && <div class="card small good mt">Your Head of Youth Development rates him as a once-in-a-generation talent.</div>}
      <div class="btns mt">
        <button class="btn pri" disabled={!ready} onClick={() => { toast(signSchoolboy(p.id)); refresh(); }}>Sign professional contract</button>
        <button class="btn bad" onClick={() => { if (confirm(`Release ${p.fn} ${p.ln} from the youth centre?`)) { toast(releaseSchoolboy(p.id)); nav('youth'); } }}>Release</button>
      </div>
    </Card>
    {p.prog.length > 1 && <Card title="Development"><Sparkline pts={p.prog.map(x => x[1])} /></Card>}
  </>;
}
