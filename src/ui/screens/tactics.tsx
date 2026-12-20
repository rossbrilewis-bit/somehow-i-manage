import { useState } from 'preact/hooks';
import { Player, Tactic, Club } from '../../engine/types';
import { W, squad, shortName, MENTALITY, PASSING, TEMPO, WIDTH, PRESS, LINE } from '../../engine/util';
import { FORMATIONS, FORMATION_NAMES, ratingAt, familiarity, famLabel } from '../../engine/positions';
import { bestXI, xiStrength, nationSquad, available, condFactor } from '../../engine/team';
import { STYLES, STYLE_NAMES, tacticalFamiliarity, instructionFamiliarity, chemistry, lineupWarnings } from '../../engine/matchday';
import { refresh, nav, toast } from '../store';
import { Card, Tabs, Seg, PosChip, Ovr, ovrColor, Bar, condColor, Empty, Sheet } from '../components';

export function teamPlayers(c: Club): Player[] {
  return c.isNat ? nationSquad(c.isNat) : squad(c.id).filter(p => !p.youth || p.ovr >= 40);
}
/** Make sure the club has a valid lineup/bench array for its formation. */
export function ensureLineup(c: Club) {
  const slots = FORMATIONS[c.tactic.formation];
  const ps = teamPlayers(c);
  const ok = (id: number) => ps.some(p => p.id === id);
  if (!c.lineup || c.lineup.length !== slots.length) {
    const sel = bestXI(ps, c.tactic.formation, true, 9);
    c.lineup = sel.xi; c.subs = sel.bench;
  }
  c.lineup = c.lineup.map(id => (ok(id) ? id : -1));
  c.subs = (c.subs ?? []).filter(id => ok(id) && !c.lineup!.includes(id)).slice(0, 9);
}
export function autoPick(c: Club) {
  const sel = bestXI(teamPlayers(c), c.tactic.formation, true, 9);
  c.lineup = sel.xi; c.subs = sel.bench;
}
export function unitRatings(c: Club) {
  const slots = FORMATIONS[c.tactic.formation];
  let a = 0, an = 0, m = 0, mn = 0, d = 0, dn = 0, gk = 0;
  (c.lineup ?? []).forEach((id, i) => {
    const p = W.g.players[id]; const s = slots[i]; if (!s) return;
    const r = p ? ratingAt(p, s.pos) * condFactor(p.cond) : 25;
    if (s.pos === 'GK') gk = r; else if (s.y >= 60) { a += r; an++; } else if (s.y >= 34) { m += r; mn++; } else { d += r; dn++; }
  });
  return { att: an ? a / an : 0, mid: mn ? m / mn : 0, def: dn ? d / dn : 0, gk, overall: xiStrength((c.lineup ?? []).filter(x => x >= 0), c.tactic.formation) };
}

type Sel = { slot: number } | { pid: number } | null;

export function Tactics({ clubId }: { clubId?: number }) {
  const g = W.g;
  const teams = [g.userClub, g.manager.natJob].filter((x): x is number => x !== undefined && x >= 0);
  const [tid, setTid] = useState(clubId !== undefined && teams.includes(clubId) ? clubId : teams[0]);
  const [t, setT] = useState('Line-up');
  if (tid === undefined) return <div class="main"><Empty t="You are not managing a team." /></div>;
  const c = g.clubs[tid];
  ensureLineup(c);
  return <div class="main">
    {teams.length > 1 && <div class="mb"><Seg opts={teams.map(id => ({ v: id, l: g.clubs[id].name }))} on={tid} set={setTid} /></div>}
    <Tabs tabs={['Line-up', 'Instructions', 'Set pieces']} on={t} set={setT} />
    <Ratings c={c} />
    {t === 'Line-up' && <Lineup c={c} />}
    {t === 'Instructions' && <Instructions c={c} />}
    {t === 'Set pieces' && <SetPieces c={c} />}
  </div>;
}

function Ratings({ c }: { c: Club }) {
  const u = unitRatings(c);
  const fam = c.isNat ? 75 : tacticalFamiliarity(c, c.tactic);
  const chem = c.isNat ? 60 : chemistry(c.id, (c.lineup ?? []).filter(x => x >= 0));
  const warns = lineupWarnings(c.id);
  const box = (l: string, v: number) => <div class="center"><Ovr v={Math.round(v)} /><div class="tiny muted">{l}</div></div>;
  return <div class="card">
    <div class="flex between">{box('Overall', u.overall)}{box('Attack', u.att)}{box('Midfield', u.mid)}{box('Defence', u.def)}{box('Keeper', u.gk)}</div>
    <div class="grid2 mt small">
      <div><div class="flex between"><span>Tactical familiarity</span><b>{fam}%</b></div><Bar v={fam} /></div>
      <div><div class="flex between"><span>Chemistry</span><b>{chem}%</b></div><Bar v={chem} /></div>
    </div>
    {warns.length > 0 && <div class="small warn mt">⚠ {warns.slice(0, 3).join(' ')}</div>}
  </div>;
}

function Lineup({ c }: { c: Club }) {
  const g = W.g;
  const [sel, setSel] = useState<Sel>(null);
  const [fmOpen, setFmOpen] = useState(false);
  const slots = FORMATIONS[c.tactic.formation];
  const lineup = c.lineup!;
  const subs = c.subs!;
  const all = teamPlayers(c);
  const reserves = all.filter(p => !lineup.includes(p.id) && !subs.includes(p.id)).sort((a, b) => b.ovr - a.ovr);
  const selSlot = sel && 'slot' in sel ? sel.slot : -1;
  const selPid = sel && 'pid' in sel ? sel.pid : -1;
  const place = (pid: number, slot: number) => {
    const cur = lineup[slot];
    const from = lineup.indexOf(pid);
    if (from >= 0) { lineup[from] = cur; lineup[slot] = pid; }
    else {
      const bi = subs.indexOf(pid);
      lineup[slot] = pid;
      if (bi >= 0) { if (cur >= 0) subs[bi] = cur; else subs.splice(bi, 1); }
      else if (cur >= 0 && subs.length < 9) subs.push(cur);
    }
    setSel(null); refresh();
  };
  const tapSlot = (i: number) => {
    if (selSlot >= 0) { if (selSlot !== i) { const a = lineup[selSlot], b = lineup[i]; lineup[selSlot] = b; lineup[i] = a; } setSel(null); refresh(); return; }
    if (selPid >= 0) return place(selPid, i);
    setSel({ slot: i });
  };
  const tapPlayer = (p: Player) => {
    if (selSlot >= 0) return place(p.id, selSlot);
    setSel(selPid === p.id ? null : { pid: p.id });
  };
  const posOf = selSlot >= 0 ? slots[selSlot].pos : undefined;
  const rowFor = (p: Player, where: 'sub' | 'res') => {
    const r = posOf ? Math.round(ratingAt(p, posOf) * condFactor(p.cond)) : p.ovr;
    return <div class="row tap" style={selPid === p.id ? { background: 'var(--card2)' } : {}} onClick={() => tapPlayer(p)}>
      <PosChip p={p.best} />
      <div class="grow"><div class="nm">{shortName(p)} {!available(p) && <span class="tag r">{p.inj ? 'INJ' : p.ban ? 'BAN' : 'OUT'}</span>}</div>
        <div class="sub"><span style={{ color: condColor(p.cond) }}>{Math.round(p.cond)}%</span>{posOf ? ` · ${famLabel(familiarity(p, posOf))} as ${posOf}` : ''}</div></div>
      {where === 'res' ? (subs.length < 9 && <button class="btn sm" onClick={e => { e.stopPropagation(); subs.push(p.id); refresh(); }}>+ Bench</button>)
        : <button class="btn sm ghost" onClick={e => { e.stopPropagation(); subs.splice(subs.indexOf(p.id), 1); refresh(); }}>✕</button>}
      <Ovr v={r} />
    </div>;
  };
  return <>
    <div class="flex mb">
      <button class="btn" style={{ flex: 1 }} onClick={() => setFmOpen(true)}>Formation: <b>{c.tactic.formation}</b> {c.isNat ? '' : <span class="muted small">({Math.round(c.fam[c.tactic.formation] ?? 35)}% familiar)</span>}</button>
      <button class="btn" onClick={() => { autoPick(c); refresh(); toast('Best available XI selected'); }}>Auto-pick</button>
    </div>
    <div class="muted small mb">{sel ? 'Now tap a position or player to swap.' : 'Tap a shirt, then another shirt or a player below to swap them.'}</div>
    <div class="pitch">
      <div class="box b" /><div class="box t" />
      {slots.map((s, i) => {
        const p = g.players[lineup[i]];
        const r = p ? Math.round(ratingAt(p, s.pos) * condFactor(p.cond)) : 0;
        const fam = p ? familiarity(p, s.pos) : 0;
        return <div class={`slot${selSlot === i ? ' sel' : ''}${p ? '' : ' empty'}`} style={{ left: s.x + '%', top: (100 - s.y) * 0.92 + 3 + '%' }} onClick={() => tapSlot(i)}>
          <div class="sh" style={{ background: p ? ovrColor(r) : '', color: '#0b1220' }}>{p ? r : '+'}{p && fam < 80 && <span class="fit" style={{ color: fam < 60 ? 'var(--bad)' : 'var(--warn)' }}>!</span>}</div>
          <div class="nm">{p ? shortName(p).replace(/^\w\. /, '') : 'Empty'}</div>
          <div class="ps">{s.pos}{p && !available(p) ? ' ⚠' : ''}</div>
        </div>;
      })}
    </div>
    <Card title={`Substitutes (${subs.length}/9)`} flush>{subs.map(id => g.players[id]).filter(Boolean).map(p => rowFor(p, 'sub'))}{!subs.length && <div class="row muted">No substitutes selected.</div>}</Card>
    <Card title="Reserves" flush>{reserves.map(p => rowFor(p, 'res'))}</Card>
    {fmOpen && <Sheet title="Formation" onClose={() => setFmOpen(false)}>
      {FORMATION_NAMES.map(f => {
        const s = bestXI(teamPlayers(c), f, false, 0);
        return <button class={`pick${f === c.tactic.formation ? ' on' : ''}`} onClick={() => { const keep = c.lineup!.filter(x => x >= 0); c.tactic.formation = f; const ss = bestXI(teamPlayers(c).filter(p => keep.includes(p.id)), f, false, 0); c.lineup = ss.xi; ensureLineup(c); setFmOpen(false); refresh(); }}>
          <div class="flex between"><b>{f}</b><span class="small muted">best XI {xiStrength(s.xi, f).toFixed(1)}{c.isNat ? '' : ` · ${Math.round(c.fam[f] ?? 35)}% familiar`}</span></div>
        </button>;
      })}
    </Sheet>}
  </>;
}

const SLIDERS: { k: keyof Tactic; l: string; opts: string[] }[] = [
  { k: 'mentality', l: 'Mentality', opts: MENTALITY }, { k: 'passing', l: 'Passing', opts: PASSING }, { k: 'tempo', l: 'Tempo', opts: TEMPO },
  { k: 'width', l: 'Width', opts: WIDTH }, { k: 'press', l: 'Pressing', opts: PRESS }, { k: 'line', l: 'Defensive line', opts: LINE },
];
export function applyStyle(c: Club, s: string) { c.tactic = { ...c.tactic, ...STYLES[s], style: s }; }

export function Instructions({ c, onChange }: { c: Club; onChange?: () => void }) {
  const t = c.tactic;
  const set = (p: Partial<Tactic>) => { c.tactic = { ...t, ...p }; if (!('style' in p)) c.tactic.style = undefined; onChange?.(); refresh(); };
  const instFam = c.isNat ? 75 : instructionFamiliarity(c, t);
  return <>
    <Card title="Playing style">
      <select value={t.style ?? ''} onChange={e => { const v = (e.target as HTMLSelectElement).value; if (v) { applyStyle(c, v); onChange?.(); refresh(); } }}>
        <option value="">Custom</option>{STYLE_NAMES.map(s => <option>{s}</option>)}
      </select>
      <div class="muted small mt">How used the players are to these instructions: <b>{instFam}%</b>. Big changes from your usual approach cost cohesion until the squad gets used to them (they adapt as they play this way).</div>
    </Card>
    <Card title="Team instructions">
      {SLIDERS.map(s => <div class="mb"><div class="small muted mb" style={{ marginBottom: '4px' }}>{s.l}</div><Seg opts={s.opts.map((l, i) => ({ v: i, l: l.replace('Very ', 'V. ') }))} on={t[s.k] as number} set={v => set({ [s.k]: v } as any)} /></div>)}
      <label class="chk"><input type="checkbox" checked={t.counter} onChange={e => set({ counter: (e.target as HTMLInputElement).checked })} /> Counter-attack when we win the ball</label>
      <label class="chk"><input type="checkbox" checked={t.timeWaste} onChange={e => set({ timeWaste: (e.target as HTMLInputElement).checked })} /> Waste time (when protecting a lead)</label>
    </Card>
  </>;
}

function SetPieces({ c }: { c: Club }) {
  const g = W.g;
  const xi = (c.lineup ?? []).map(id => g.players[id]).filter(Boolean) as Player[];
  const all = teamPlayers(c);
  const sel = (k: 'captain' | 'pens' | 'fk' | 'corners', label: string, score: (p: Player) => number) => {
    const best = xi.slice().sort((a, b) => score(b) - score(a))[0];
    return <label class="f"><span>{label}{best ? <span class="dim"> — suggested: {shortName(best)}</span> : null}</span>
      <select value={c[k] ?? ''} onChange={e => { const v = (e.target as HTMLSelectElement).value; c[k] = v ? +v : undefined; refresh(); }}>
        <option value="">Automatic</option>{all.slice().sort((a, b) => score(b) - score(a)).map(p => <option value={p.id}>{shortName(p)} ({Math.round(score(p))})</option>)}
      </select></label>;
  };
  const a = (p: Player, i: number) => p.a[i];
  return <Card title="Set pieces & captaincy">
    {sel('captain', 'Captain', p => a(p, 19) * 0.7 + a(p, 23) * 0.3)}
    {sel('pens', 'Penalty taker', p => a(p, 0) * 0.5 + a(p, 13) * 0.5)}
    {sel('fk', 'Direct free kicks', p => a(p, 10) * 0.6 + a(p, 1) * 0.4)}
    {sel('corners', 'Corners & crosses', p => a(p, 10) * 0.5 + a(p, 3) * 0.5)}
  </Card>;
}
export { nav };
