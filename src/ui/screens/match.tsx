import { useEffect, useState, useRef } from 'preact/hooks';
import { SPEEDS, TICK_MS, hasMoments, youManage } from '../speeds';
import { Fixture, Tactic } from '../../engine/types';
import { W, fmtDay, shortName, clubName, MENTALITY } from '../../engine/util';
import { Match, MPlayer } from '../../engine/match';
import { createMatch, finishMatch, importance, attendanceFor, STYLES, STYLE_NAMES, instructionFamiliarity, tacticalFamiliarity, lineupWarnings } from '../../engine/matchday';
import { insight, Insight } from '../../engine/scouting';
import { clubStrength } from '../../engine/team';
import { pressQuestions, applyPress, afterUserMatch } from '../../engine/manager';
import { FORMATION_NAMES, ratingAt } from '../../engine/positions';
import { getRngState, seedRng } from '../../engine/rng';
import { ui, refresh, nav, tab, toast } from '../store';
import { save } from '../game';
import { Card, Crest, Seg, Ovr, Sheet, Bar, PosChip, condColor, Empty, Tabs } from '../components';
import { ensureLineup } from './tactics';
import { resultFor, scoreText } from './home';
import { MomentGame } from './moment';
import { momentsFor } from '../../engine/chance';


/** Playable attacking moments (30 sec, 1 min and 3 min): see momentsFor for how many. */
export function momentBudget(f: Fixture): number {
  const g = W.g, side = userSideOf(f);
  const me = side === 0 ? f.h : f.a, opp = side === 0 ? f.a : f.h;
  const home = f.neutral ? 0 : side === 0 ? 2 : -2;
  return momentsFor(clubStrength(me) - clubStrength(opp) + home);
}

function userSideOf(f: Fixture): 0 | 1 {
  const g = W.g;
  return f.h === g.userClub || f.h === g.manager.natJob ? 0 : 1;
}

// ---------------- pre-match ----------------
const pressDone = new Set<number>();
const origTactic = new Map<number, Tactic>();

export function PreMatch({ fid }: { fid: number }) {
  const g = W.g;
  const f = g.fixtures[fid];
  const [speed, setSpeed] = useState<number>(g.settings.matchSpeed);
  const [press, setPress] = useState(false);
  const [, force] = useState(0);
  const ins = useRef<Insight | null>(null);
  if (!f) return <div class="main"><Empty t="Fixture not found." /></div>;
  if (f.played) return <PostMatch fid={fid} />;
  const side = userSideOf(f);
  const me = side === 0 ? f.h : f.a, opp = side === 0 ? f.a : f.h;
  const c = g.clubs[me], oc = g.clubs[opp];
  ensureLineup(c);
  if (!ins.current) ins.current = insight(f);
  const I = ins.current;
  if (!origTactic.has(fid)) origTactic.set(fid, { ...c.tactic });
  const orig = origTactic.get(fid)!;
  const adapted = { ...c.tactic, ...pick(I.suggestion), formation: c.tactic.formation };
  const famNow = c.isNat ? 75 : tacticalFamiliarity(c, c.tactic);
  const famOrig = c.isNat ? 75 : tacticalFamiliarity(c, orig);
  const famAdapt = c.isNat ? 75 : tacticalFamiliarity(c, adapted);
  const isAdapted = sameTac(c.tactic, adapted) && !sameTac(adapted, orig);
  const warns = lineupWarnings(me);
  const comp = g.comps[f.comp];
  const today = f.day === g.day;
  const kickOff = () => {
    ui.stack.pop();
    nav('match', { fid, speed });
  };
  return <div class="main">
    <div class="card">
      <div class="center muted small mb">{comp?.name} · {f.stage} · {fmtDay(f.day)}</div>
      <div class="score">
        <div class="tm"><Crest c={g.clubs[f.h]} lg /><span>{g.clubs[f.h].name}</span><Ovr v={Math.round(clubStrength(f.h))} /></div>
        <div class="muted">v</div>
        <div class="tm"><Crest c={g.clubs[f.a]} lg /><span>{g.clubs[f.a].name}</span><Ovr v={Math.round(clubStrength(f.a))} /></div>
      </div>
      {!c.isNat && !f.neutral && f.h === me && <div class="center muted small mt">Expected crowd: {attendanceFor(f).toLocaleString()} / {c.cap.toLocaleString()}</div>}
    </div>
    <div class="wide2">
      <div>
        <Card title={`Opposition report: ${oc.short}`}>
          <div class="small muted mb">Formation {I.formation} · style {I.style} · form {I.form || '—'}</div>
          <table class="t"><thead><tr><th></th><th class="n">Us</th><th class="n">Them</th></tr></thead><tbody>
            {I.units.map(u => <tr><td>{u.name}</td><td class="n"><b class={u.us > u.them + 2 ? 'good' : u.us < u.them - 2 ? 'bad' : ''}>{u.us}</b></td><td class="n">{u.them}</td></tr>)}
          </tbody></table>
          <div class="mt">{I.notes.map(n => <div class="small">• {n}</div>)}</div>
          {I.keyPlayers.length > 0 && <div class="mt small"><b>Danger men:</b> {I.keyPlayers.map(k => { const p = g.players[k.id]; return p ? <span class="tap info" onClick={() => nav('player', p.id)}>{shortName(p)} ({k.note}) </span> : null; })}</div>}
        </Card>
      </div>
      <div>
        <Card title="Game plan">
          <button class={`pick${!isAdapted && sameTac(c.tactic, orig) ? ' on' : ''}`} onClick={() => { c.tactic = { ...orig }; force(x => x + 1); }}>
            <div class="flex between"><b>Stay true to our style</b><span class="tag g">{famOrig}% familiar</span></div>
            <small>{orig.style ?? 'Custom'} · {MENTALITY[orig.mentality]} · the players know this inside out.</small>
          </button>
          <button class={`pick${isAdapted ? ' on' : ''}`} onClick={() => { c.tactic = { ...adapted, style: undefined }; force(x => x + 1); }}>
            <div class="flex between"><b>Adapt to counter {oc.short}</b><span class={`tag ${famAdapt < famOrig - 8 ? 'y' : 'g'}`}>{famAdapt}% familiar</span></div>
            <small>{I.suggestionWhy.length ? I.suggestionWhy.join(' ') : 'Only small tweaks suggested.'}</small>
          </button>
          <div class="small muted">Current plan familiarity: <b>{famNow}%</b>. Less familiar plans lower cohesion, but the right counter can outweigh it.</div>
          <div class="btns mt"><button class="btn sm" onClick={() => nav('tactics', me)}>Edit line-up & tactics</button></div>
          {warns.length > 0 && <div class="small warn mt">⚠ {warns.join(' ')}</div>}
        </Card>
        {today && <Card title="Match speed">
          <Seg opts={SPEEDS} on={speed} set={setSpeed} />
          <div class="muted small mt">{youManage(speed) ? 'You make the substitutions and tactical changes as the match unfolds.' : speed === 4 ? 'Your assistant makes substitutions, but you can pause and change things any time.' : 'Your assistant will make substitutions.'}</div>
          {(() => { const n = momentBudget(f); return <div class="small mt">⚡ {hasMoments(speed) ? <>You'll get <b>{n} attacking moment{n > 1 ? 's' : ''}</b> to play: play freezes, then draw the ball's path from the ball with your finger and let go.</> : <span class="muted">Attacking moments ({n}) are available at 30 sec, 1 min and 3 min.</span>} <span class="muted">Two in an even game, one more for every 2 points you're stronger (max 6), and always at least one.</span></div>; })()}
        </Card>}
        {today && !pressDone.has(fid) && !c.isNat && <button class="btn block mb" onClick={() => setPress(true)}>🎙 Pre-match press conference</button>}
        {today ? <button class="btn pri block" style={{ padding: '14px', fontSize: '16px' }} onClick={kickOff}>Kick off ›</button> : <div class="muted center small">This match is on {fmtDay(f.day)}.</div>}
      </div>
    </div>
    {press && <Press kind="pre" opp={oc.name} onDone={() => { pressDone.add(fid); setPress(false); }} />}
  </div>;
}
function pick(t: Tactic): Partial<Tactic> { const { mentality, passing, tempo, width, press, line, counter } = t; return { mentality, passing, tempo, width, press, line, counter }; }
function sameTac(a: Tactic, b: Tactic) { return (['mentality', 'passing', 'tempo', 'width', 'press', 'line', 'counter'] as const).every(k => a[k] === b[k]); }

function Press({ kind, opp, result, onDone }: { kind: 'pre' | 'post'; opp: string; result?: 'W' | 'D' | 'L'; onDone: () => void }) {
  const [qs] = useState(() => pressQuestions(kind, { opp, result }));
  const [i, setI] = useState(0);
  const q = qs[i];
  if (!q) { onDone(); return null; }
  return <Sheet title="Press conference" onClose={onDone}>
    <div class="card"><b>Journalist:</b> {q.q}</div>
    {q.a.map(a => <button class="pick" onClick={() => { applyPress(a.fx); if (i + 1 >= qs.length) { toast('Press conference over'); onDone(); } else setI(i + 1); }}>{a.t}</button>)}
  </Sheet>;
}

// ---------------- live match ----------------
interface Live { m: Match; fid: number; speed: number; side: 0 | 1; timer?: any; paused: boolean; finished: boolean; lastEv: number }
let live: Live | null = null;
export const matchInProgress = () => !!live && !live.finished;

function startLive(fid: number, speed: number): Live {
  const g = W.g, f = g.fixtures[fid];
  seedRng(g.rng);
  const side = userSideOf(f);
  const m = createMatch(f, true, side, !youManage(speed));
  if (hasMoments(speed)) m.planMoments(side, momentBudget(f));
  live = { m, fid, speed, side, paused: false, finished: false, lastEv: 0 };
  return live;
}
function endLive() {
  const L = live!;
  if (L.finished) return;
  L.finished = true;
  clearInterval(L.timer);
  const g = W.g, f = g.fixtures[L.fid];
  finishMatch(L.m);
  const me = L.side === 0 ? f.h : f.a, opp = L.side === 0 ? f.a : f.h;
  const gd = L.side === 0 ? L.m.score[0] - L.m.score[1] : L.m.score[1] - L.m.score[0];
  const exp = clubStrength(me) - clubStrength(opp) + (f.neutral ? 0 : L.side === 0 ? 2 : -2);
  if (!g.clubs[me].isNat) afterUserMatch(gd, importance(f), exp);
  g.lastMatch = f.id;
  g.rng = getRngState();
  if (g.settings.autoSave) void save(true);
}

export function LiveMatch({ fid, speed }: { fid: number; speed: number }) {
  const g = W.g;
  const [, setT] = useState(0);
  const [sheet, setSheet] = useState<'' | 'subs' | 'tactics'>('');
  const [view, setView] = useState('Commentary');
  if (!live || live.fid !== fid) {
    startLive(fid, speed);
    if (speed === 0) { live!.m.runToEnd(); endLive(); }
  }
  const L = live!;
  const m = L.m;
  useEffect(() => {
    if (L.finished || L.speed === 0) return;
    const run = () => {
      if (L.paused || L.finished) return;
      const before = m.events.length;
      const cont = m.step();
      const newEv = m.events.slice(before);
      if (m.halfBreak && youManage(L.speed)) L.paused = true;
      if (m.pending) L.paused = true;   // an attacking moment for the user to play
      if (youManage(L.speed) && newEv.some(e => e.side === L.side && ((e.kind === 'inj' && e.big) || e.kind === 'red'))) L.paused = true;
      if (!cont || m.done) endLive();
      setT(x => x + 1);
    };
    L.timer = setInterval(run, TICK_MS[L.speed]);
    return () => clearInterval(L.timer);
  }, [L]);
  /** Skip to full time: no more moments, no more pauses. */
  const skipToEnd = () => { m.skipMoments(); m.runToEnd(); endLive(); setT(x => x + 1); };
  const f = g.fixtures[fid];
  const T = m.T;
  const userTs = T[L.side];
  const pausedNow = L.paused && !L.finished;
  return <div class="main">
    <div class="card">
      <div class="score">
        <div class="tm"><Crest c={g.clubs[f.h]} /><span>{T[0].t.short}</span></div>
        <div><div class="sc">{m.score[0]}-{m.score[1]}</div><div class="clk">{L.finished ? 'FT' : m.halfBreak ? 'HT' : m.clock + "'"}{m.pens ? ` · pens ${m.pens[0]}-${m.pens[1]}` : ''}</div></div>
        <div class="tm"><Crest c={g.clubs[f.a]} /><span>{T[1].t.short}</span></div>
      </div>
      {m.opts.firstLeg && <div class="center small muted">Aggregate {m.score[0] + m.opts.firstLeg[0]}-{m.score[1] + m.opts.firstLeg[1]}</div>}
      <Momentum m={m} />
      <div class="flex small muted between"><span>{scorerList(m, 0)}</span><span class="right">{scorerList(m, 1)}</span></div>
    </div>
    {!L.finished && L.speed > 0 && <div class="ctlrow mb">
      <button class={'btn' + (pausedNow ? ' pri' : '')} onClick={() => { L.paused = !L.paused; setT(x => x + 1); }}>{pausedNow ? '▶ Resume' : '❚❚ Pause'}</button>
      <button class="btn" onClick={() => { L.paused = true; setSheet('subs'); }}>Subs ({userTs.maxSubs - userTs.subs})</button>
      <button class="btn" onClick={() => { L.paused = true; setSheet('tactics'); }}>Tactics</button>
      <button class="btn ghost" onClick={() => skipToEnd()} title="Skip to full time">Skip ⏭</button>
    </div>}
    {pausedNow && m.halfBreak && <div class="card small warn">Half-time. Make changes, then resume.</div>}
    {m.moments && m.moments.total > 0 && <div class="small muted mb">⚡ Attacking moments: {m.moments.played} of {m.moments.total} played{m.moments.goals ? ` · ${m.moments.goals} scored` : ''}</div>}
    {m.pending && !L.finished && <MomentGame key={m.pending.minute + ':' + m.moments?.played} m={m} onSkip={skipToEnd} onDone={r => { m.resolveMoment(r); L.paused = m.halfBreak; setT(x => x + 1); }} />}
    {L.finished && <button class="btn pri block mb" onClick={() => { ui.stack.pop(); live = null; nav('postmatch', fid); }}>Continue to match report ›</button>}
    <Tabs tabs={['Commentary', 'Stats', 'Players']} on={view} set={setView} />
    {view === 'Commentary' && <div class="card flush feed">{m.events.slice().reverse().filter(e => e.kind !== 'foul' || e.big).map(e => <div class={`ev ${e.kind === 'goal' ? 'goal' : e.kind === 'red' ? 'red' : ''} ${e.big && e.kind !== 'goal' ? 'big' : ''}`}><span class="m">{e.min}</span><span>{evIcon(e.kind)} {e.text}</span></div>)}</div>}
    {view === 'Stats' && <MatchStats m={m} />}
    {view === 'Players' && <PlayerRatings m={m} />}
    {sheet === 'subs' && <SubsSheet L={L} onClose={() => { setSheet(''); setT(x => x + 1); }} />}
    {sheet === 'tactics' && <TacticSheet L={L} onClose={() => { setSheet(''); setT(x => x + 1); }} />}
  </div>;
}
function evIcon(k: string) { return ({ goal: '⚽', yellow: '🟨', red: '🟥', inj: '🚑', sub: '🔁', save: '🧤', whistle: '📣', pen: '🎯', tactic: '📋', corner: '🚩', chance: '', miss: '', info: '', foul: '' } as Record<string, string>)[k] ?? ''; }
function scorerList(m: Match, side: number) {
  return m.scorers.filter(s => s[2] === side).map(s => { const p = W.g.players[s[0]]; return `${p ? p.ln : '?'} ${s[1]}'`; }).join(', ');
}
function Momentum({ m }: { m: Match }) {
  const pts = m.momentum.slice(-12);
  if (!pts.length) return null;
  return <div class="mom mt">{pts.map(p => (p - 0.5) * 2.5).map(v => <i style={{ height: Math.min(26, Math.abs(v) * 26 + 2) + 'px', background: v >= 0 ? '#' + (W.g.clubs[m.T[0].t.club].col[0]) : '#' + (W.g.clubs[m.T[1].t.club].col[0]), alignSelf: v >= 0 ? 'flex-start' : 'flex-end', opacity: 0.85 }} />)}</div>;
}
function MatchStats({ m }: { m: Match }) {
  const [a, b] = m.T.map(t => t.st);
  const row = (l: string, x: number, y: number, fmt = (v: number) => String(v)) => {
    const tot = x + y || 1;
    return <div class="statrow"><b>{fmt(x)}</b><div><div class="lbl">{l}</div><div class="dbl"><i style={{ width: x / tot * 100 + '%', background: 'var(--acc)' }} /><i style={{ width: y / tot * 100 + '%', background: 'var(--info)' }} /></div></div><b class="right">{fmt(y)}</b></div>;
  };
  return <div class="card">
    {row('Possession %', Math.round(a.poss), Math.round(b.poss))}
    {row('Shots', a.shots, b.shots)}{row('On target', a.sot, b.sot)}{row('Expected goals', a.xg, b.xg, v => v.toFixed(2))}
    {row('Big chances', a.bigCh, b.bigCh)}{row('Corners', a.corners, b.corners)}{row('Fouls', a.fouls, b.fouls)}{row('Yellow cards', a.yc, b.yc)}{row('Red cards', a.rc, b.rc)}
  </div>;
}
function PlayerRatings({ m }: { m: Match }) {
  return <div class="wide2">{m.T.map(ts => <Card title={ts.t.name} flush>
    {ts.all.slice().sort((x, y) => (y.on ? 1 : 0) - (x.on ? 1 : 0) || x.slot - y.slot).map(mp => <div class="row">
      <PosChip p={mp.pos} />
      <div class="grow"><div class="nm">{shortName(mp.p)} {mp.gls ? '⚽'.repeat(mp.gls) : ''}{mp.ast ? '🅰' : ''}{mp.yc ? '🟨' : ''}{mp.rc ? '🟥' : ''}{mp.injured && mp.injured.days > 6 ? '🚑' : ''}</div><div class="sub">{mp.on ? <span style={{ color: condColor(mp.cond) }}>{Math.round(mp.cond)}%</span> : `off ${mp.offAt}'`}{!mp.started ? ` · on ${mp.onAt}'` : ''}</div></div>
      <b style={{ minWidth: '30px', textAlign: 'right', color: mp.rating >= 7.5 ? 'var(--acc)' : mp.rating < 6 ? 'var(--bad)' : undefined }}>{mp.rating.toFixed(1)}</b>
    </div>)}
  </Card>)}</div>;
}

function SubsSheet({ L, onClose }: { L: Live; onClose: () => void }) {
  const m = L.m, ts = m.T[L.side];
  const [out, setOut] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const outMp = ts.on.find(x => x.id === out);
  const bench = ts.bench.map(id => W.g.players[id]).filter(Boolean);
  return <Sheet title={`Substitutions — ${ts.maxSubs - ts.subs} left`} onClose={onClose}>
    {msg && <div class="card small warn">{msg}</div>}
    <div class="muted small mb">{out === null ? 'Choose a player to take off:' : `Replace ${shortName(outMp!.p)} (${outMp!.pos}) with:`}</div>
    {out === null ? <div class="card flush">{ts.on.slice().sort((a, b) => a.cond - b.cond).map(mp => <div class="row tap" onClick={() => setOut(mp.id)}>
      <PosChip p={mp.pos} /><div class="grow"><div class="nm">{shortName(mp.p)} {mp.yc ? '🟨' : ''}{mp.injured && mp.injured.days > 6 ? '🚑' : ''}</div><div class="sub"><span style={{ color: condColor(mp.cond) }}>{Math.round(mp.cond)}% fit</span> · rating {mp.rating.toFixed(1)}</div></div>
    </div>)}</div> :
      <div class="card flush">{bench.map(p => { const r = Math.round(ratingAt(p, outMp!.pos)); return <div class="row tap" onClick={() => { const e = m.doSub(L.side, out, p.id); if (e) setMsg(e); else onClose(); }}>
        <PosChip p={p.best} /><div class="grow"><div class="nm">{shortName(p)}</div><div class="sub">{Math.round(p.cond)}% fit</div></div><Ovr v={r} />
      </div>; })}{!bench.length && <div class="row muted">No one left on the bench.</div>}
        <div class="row"><button class="btn sm" onClick={() => setOut(null)}>‹ Back</button></div></div>}
    <label class="chk"><input type="checkbox" checked={!!m.opts.autoSubsUser} onChange={e => { m.opts.autoSubsUser = (e.target as HTMLInputElement).checked; }} /> Let my assistant handle substitutions</label>
  </Sheet>;
}
function TacticSheet({ L, onClose }: { L: Live; onClose: () => void }) {
  const m = L.m, ts = m.T[L.side];
  const [t, setT] = useState<Tactic>({ ...ts.t.tactic });
  const c = W.g.clubs[ts.t.club];
  return <Sheet title="Change tactics" onClose={onClose}>
    <label class="f"><span>Mentality</span><Seg opts={MENTALITY.map((l, i) => ({ v: i, l: l.replace('Very ', 'V.') }))} on={t.mentality} set={v => setT({ ...t, mentality: v })} /></label>
    <label class="f"><span>Style</span><select value="" onChange={e => { const s = (e.target as HTMLSelectElement).value; if (s) setT({ ...t, ...STYLES[s], style: s }); }}><option value="">Quick style change…</option>{STYLE_NAMES.map(s => <option>{s}</option>)}</select></label>
    <label class="f"><span>Formation</span><select value={t.formation} onChange={e => setT({ ...t, formation: (e.target as HTMLSelectElement).value })}>{FORMATION_NAMES.map(fm => <option>{fm}</option>)}</select></label>
    <label class="chk"><input type="checkbox" checked={t.counter} onChange={e => setT({ ...t, counter: (e.target as HTMLInputElement).checked })} /> Counter-attack</label>
    <label class="chk"><input type="checkbox" checked={t.timeWaste} onChange={e => setT({ ...t, timeWaste: (e.target as HTMLInputElement).checked })} /> Waste time</label>
    {!c.isNat && <div class="muted small mb">Familiarity of this plan: {instructionFamiliarity(c, t)}% (instructions), {Math.round(c.fam[t.formation] ?? 35)}% (formation).</div>}
    <button class="btn pri block" onClick={() => { m.setTactic(L.side, t); onClose(); }}>Apply</button>
  </Sheet>;
}

// ---------------- post-match ----------------
export function PostMatch({ fid }: { fid: number }) {
  const g = W.g, f = g.fixtures[fid];
  const [press, setPress] = useState(false);
  if (!f) return <div class="main"><Empty t="Fixture not found." /></div>;
  const sum = (f as any).sum as { st: any[]; motm?: number; r: [number, number, number, number, number][][]; ev: { min: string; side: number; kind: string; text: string }[] } | undefined;
  const userTeam = [g.userClub, g.manager.natJob].find(x => x !== undefined && (f.h === x || f.a === x));
  const res = userTeam !== undefined ? resultFor(f, userTeam) as 'W' | 'D' | 'L' : undefined;
  const motm = sum?.motm !== undefined ? g.players[sum.motm] : undefined;
  return <div class="main">
    <div class="card">
      <div class="center muted small mb">{g.comps[f.comp]?.name} · {f.stage} · {fmtDay(f.day)}{f.att ? ` · att ${f.att.toLocaleString()}` : ''}</div>
      <div class="score">
        <div class="tm"><Crest c={g.clubs[f.h]} lg /><span>{clubName(f.h)}</span></div>
        <div class="sc" style={{ fontSize: '30px' }}>{scoreText(f)}</div>
        <div class="tm"><Crest c={g.clubs[f.a]} lg /><span>{clubName(f.a)}</span></div>
      </div>
      <div class="flex between small muted mt"><span>{(f.scorers ?? []).filter(s => s[2] === 0).map(s => `${g.players[s[0]]?.ln ?? '?'} ${s[1]}'`).join(', ')}</span><span class="right">{(f.scorers ?? []).filter(s => s[2] === 1).map(s => `${g.players[s[0]]?.ln ?? '?'} ${s[1]}'`).join(', ')}</span></div>
      {motm && <div class="center mt">⭐ Player of the match: <b class="tap" onClick={() => nav('player', motm.id)}>{shortName(motm)}</b></div>}
    </div>
    {sum && <>
      <div class="card">{(['poss', 'shots', 'sot', 'xg', 'corners', 'fouls', 'yc'] as const).map(k => { const x = sum.st[0][k], y = sum.st[1][k]; const tot = x + y || 1; return <div class="statrow"><b>{k === 'xg' ? x.toFixed(2) : Math.round(x)}</b><div><div class="lbl">{({ poss: 'Possession %', shots: 'Shots', sot: 'On target', xg: 'xG', corners: 'Corners', fouls: 'Fouls', yc: 'Yellow cards' } as any)[k]}</div><div class="dbl"><i style={{ width: x / tot * 100 + '%', background: 'var(--acc)' }} /><i style={{ width: y / tot * 100 + '%', background: 'var(--info)' }} /></div></div><b class="right">{k === 'xg' ? y.toFixed(2) : Math.round(y)}</b></div>; })}</div>
      <div class="wide2">{sum.r.map((list, s) => <Card title={clubName(s === 0 ? f.h : f.a)} flush>{list.map(([id, r, gl, as, mins]) => { const p = g.players[id]; return p ? <div class="row tap" onClick={() => nav('player', id)}><PosChip p={p.best} /><div class="grow"><div class="nm">{shortName(p)} {gl ? '⚽'.repeat(gl) : ''}{as ? '🅰' : ''}</div><div class="sub">{mins}'</div></div><b style={{ color: r >= 7.5 ? 'var(--acc)' : r < 6 ? 'var(--bad)' : undefined }}>{r.toFixed(1)}</b></div> : null; })}</Card>)}</div>
    </>}
    {res && !pressDone.has(-fid) && userTeam !== undefined && !g.clubs[userTeam].isNat && <button class="btn block mb" onClick={() => setPress(true)}>🎙 Post-match press conference</button>}
    <button class="btn pri block" onClick={() => tab('home')}>Done</button>
    {press && <Press kind="post" opp={clubName(f.h === userTeam ? f.a : f.h)} result={res} onDone={() => { pressDone.add(-fid); setPress(false); }} />}
  </div>;
}
export { Bar };
