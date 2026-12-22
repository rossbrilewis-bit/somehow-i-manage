import { useEffect, useState } from 'preact/hooks';
import { Crest as GameCrest } from '../icons';
import { listSlots, deleteSlot, SlotMeta } from '../../engine/save';
import { NATIONS, flag, nationName } from '../../data/nations';
import { LEAGUES } from '../../data/leagues';
import { STYLE_NAMES } from '../../engine/matchday';
import { DIFFICULTY, W, money, squad } from '../../engine/util';
import { clubStrength } from '../../engine/team';
import { leagueDef } from '../../engine/world';
import { busy, nav, toast, back } from '../store';
import { buildWorld, startCareer, loadSlot, importSave } from '../game';
import { Card, Seg, Crest, Ovr, Sheet, Tabs } from '../components';
import type { Game, Settings } from '../../engine/types';

export function Start() {
  const [slots, setSlots] = useState<SlotMeta[] | null>(null);
  const [imp, setImp] = useState(false);
  const [code, setCode] = useState('');
  const reload = () => listSlots().then(setSlots);
  useEffect(() => { reload(); }, []);
  const onFile = (e: any) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => busy('Importing save…', () => importSave(String(r.result)));
    r.readAsText(f);
  };
  return <div class="main" style={{ paddingBottom: '30px' }}>
    <div class="hero">
      <div style={{ display: 'flex', justifyContent: 'center' }}><GameCrest size={72} /></div>
      <h1>Somehow I <em>Manage</em></h1>
      <p>The football management sim that never ends.</p>
    </div>
    <button class="btn pri block" style={{ padding: '14px', fontSize: '16px' }} onClick={() => nav('newgame')}>New career</button>
    <div class="mt" />
    <Card title="Saved careers" flush>
      {slots === null ? <div class="row muted">Loading…</div> : !slots.length ? <div class="row muted">No saved careers yet.</div> :
        slots.map(s => <div class="row">
          <div class="grow tap" onClick={() => busy('Loading career…', () => loadSlot(s.id))} style={{ cursor: 'pointer' }}>
            <div class="nm">{s.name} — {s.club}</div>
            <div class="sub">{s.date} · season {s.season} · reputation {s.rep} · saved {new Date(s.updated).toLocaleString()}</div>
          </div>
          <button class="btn sm pri" onClick={() => busy('Loading career…', () => loadSlot(s.id))}>Load</button>
          <button class="btn sm bad" onClick={async () => { if (confirm(`Delete ${s.name}'s career at ${s.club}? This cannot be undone.`)) { await deleteSlot(s.id); reload(); } }}>🗑</button>
        </div>)}
    </Card>
    <Card title="Move a career between devices or versions">
      <p class="muted small">Export a save code from Settings in any version of the game, then paste it here (or load the .txt file). Older saves are upgraded automatically.</p>
      <div class="btns">
        <button class="btn" onClick={() => setImp(true)}>Paste save code</button>
        <label class="btn">Load save file<input type="file" accept=".txt,.sim,text/plain" style={{ display: 'none' }} onChange={onFile} /></label>
      </div>
    </Card>
    <p class="center dim tiny">v1.0 · all data stored on this device · works offline</p>
    {imp && <Sheet title="Import save code" onClose={() => setImp(false)}>
      <textarea value={code} onInput={e => setCode((e.target as HTMLTextAreaElement).value)} placeholder="SIMZ1:H4sIAAAA…" />
      <div class="mt btns"><button class="btn pri" disabled={!code.trim()} onClick={() => busy('Importing save…', async () => { await importSave(code); setImp(false); })}>Import</button></div>
    </Sheet>}
  </div>;
}

const START_REPS = [
  { v: 0, l: 'Sunday League', d: 'No playing career. Small clubs only take a chance on you. The hardest climb.' },
  { v: 1, l: 'Semi-Pro', d: 'A modest playing career. Lower-league clubs will listen.' },
  { v: 2, l: 'Former Pro', d: 'A solid pro career. Respected in most dressing rooms.' },
  { v: 3, l: 'International Legend', d: 'A famous name. Big clubs and players take you seriously from day one.' },
] as const;

export function NewGame() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [nat, setNat] = useState('ENG');
  const [ageY, setAge] = useState(38);
  const [style, setStyle] = useState('Balanced');
  const [rep, setRep] = useState<0 | 1 | 2 | 3>(1);
  const [st, setSt] = useState<Settings>({ difficulty: 1, currency: 'GBP', matchSpeed: 2, autoSave: true, boardPatience: 1, budgetMult: 1, realism: true, firstWindowFree: true });
  const [world, setWorld] = useState<Game | null>(null);
  const upd = (p: Partial<Settings>) => setSt({ ...st, ...p });
  const natsSorted = NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name));

  if (step === 2 && world) return <ClubPicker g={world} onBack={() => { setStep(1); }} />;
  return <div class="main" style={{ paddingBottom: '30px' }}>
    <div class="flex mb"><button class="btn sm" onClick={() => step ? setStep(step - 1) : back()}>‹ Back</button><b style={{ flex: 1, textAlign: 'center' }}>New career · step {step + 1} of 3</b><span style={{ width: '60px' }} /></div>
    {step === 0 && <>
      <Card title="You">
        <label class="f"><span>Manager name</span><input type="text" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} placeholder="Your name" /></label>
        <label class="f"><span>Nationality</span><select value={nat} onChange={e => setNat((e.target as HTMLSelectElement).value)}>{natsSorted.map(n => <option value={n.code}>{flag(n.code)} {n.name}</option>)}</select></label>
        <label class="f"><span>Age: {ageY}</span><input type="range" min={28} max={65} value={ageY} onInput={e => setAge(+(e.target as HTMLInputElement).value)} /></label>
        <label class="f"><span>Preferred playing style</span><select value={style} onChange={e => setStyle((e.target as HTMLSelectElement).value)}>{STYLE_NAMES.map(s => <option>{s}</option>)}</select></label>
      </Card>
      <Card title="Playing background (starting reputation)">
        {START_REPS.map(r => <button class={`pick${rep === r.v ? ' on' : ''}`} onClick={() => setRep(r.v)}><b>{r.l}</b><small>{r.d}</small></button>)}
      </Card>
      <button class="btn pri block" disabled={!name.trim()} onClick={() => setStep(1)}>Next: game settings</button>
    </>}
    {step === 1 && <>
      <Card title="Difficulty">
        <Seg opts={DIFFICULTY.map((l, i) => ({ v: i, l }))} on={st.difficulty} set={v => upd({ difficulty: v as any })} />
        <p class="muted small">{['Bigger budgets, cheaper deals, a patient board.', 'The intended experience.', 'Tighter budgets, tougher negotiations, demanding boards.', 'Every penny and point is a fight. Boards are ruthless.'][st.difficulty]}</p>
      </Card>
      <Card title="Start-up options">
        <label class="f"><span>Transfer budget multiplier: ×{st.budgetMult.toFixed(2)}</span><input type="range" min={0.25} max={3} step={0.25} value={st.budgetMult} onInput={e => upd({ budgetMult: +(e.target as HTMLInputElement).value })} /></label>
        <label class="f"><span>Board patience: {st.boardPatience < 0.8 ? 'Impatient' : st.boardPatience > 1.2 ? 'Very patient' : 'Normal'}</span><input type="range" min={0.5} max={1.5} step={0.1} value={st.boardPatience} onInput={e => upd({ boardPatience: +(e.target as HTMLInputElement).value })} /></label>
        <label class="chk"><input type="checkbox" checked={st.firstWindowFree} onChange={e => upd({ firstWindowFree: (e.target as HTMLInputElement).checked })} /> New-manager bounce: +25% budget in your first window</label>
        <label class="chk"><input type="checkbox" checked={st.realism} onChange={e => upd({ realism: (e.target as HTMLInputElement).checked })} /> Realistic relationships (player morale, promises, unhappy players demand moves)</label>
        <label class="chk"><input type="checkbox" checked={st.autoSave} onChange={e => upd({ autoSave: (e.target as HTMLInputElement).checked })} /> Autosave every week</label>
        <label class="f"><span>Currency</span><Seg opts={(['GBP', 'EUR', 'USD', 'AUD', 'NZD'] as const).map(c => ({ v: c, l: c }))} on={st.currency} set={v => upd({ currency: v })} /></label>
        <label class="f"><span>Default match speed</span><Seg opts={[{ v: 0, l: 'Instant' }, { v: 1, l: '10 sec' }, { v: 2, l: '1 min' }, { v: 3, l: '3 min' }]} on={st.matchSpeed} set={v => upd({ matchSpeed: v as any })} /></label>
      </Card>
      <button class="btn pri block" onClick={() => busy('Building the football world… (players, clubs, competitions)', () => {
        const g = buildWorld({ managerName: name.trim(), nat, age: ageY, style, startRep: rep, settings: st });
        setWorld(g); setStep(2);
      })}>Next: choose your club</button>
    </>}
  </div>;
}

function ClubPicker({ g, onBack }: { g: Game; onBack: () => void }) {
  W.g = g;
  const nationsWithLeagues = Array.from(new Set(LEAGUES.map(l => l.nation)));
  const [nat, setNat] = useState(g.manager.nat && nationsWithLeagues.includes(g.manager.nat) ? g.manager.nat : 'ENG');
  const leagues = LEAGUES.filter(l => l.nation === nat).sort((a, b) => a.tier - b.tier);
  const [lg, setLg] = useState(leagues[0]?.id);
  const lgId = leagues.some(l => l.id === lg) ? lg : leagues[0]?.id;
  const [sel, setSel] = useState(-1);
  const clubs = g.clubs.filter(c => c.league === lgId).sort((a, b) => b.rep - a.rep);
  const mrep = g.manager.rep;
  const realistic = (rep: number) => rep - mrep <= 14;
  return <div class="main" style={{ paddingBottom: '30px' }}>
    <div class="flex mb"><button class="btn sm" onClick={onBack}>‹ Back</button><b style={{ flex: 1, textAlign: 'center' }}>Choose your club · step 3 of 3</b><span style={{ width: '60px' }} /></div>
    <Card>
      <p class="muted small" style={{ marginTop: '0px' }}>As this is the start of your career you can take any job. Clubs far above your reputation will expect a lot — and the players will take time to trust you.</p>
      <label class="f"><span>Country</span><select value={nat} onChange={e => { setNat((e.target as HTMLSelectElement).value); setSel(-1); }}>{nationsWithLeagues.sort((a, b) => nationName(a).localeCompare(nationName(b))).map(n => <option value={n}>{flag(n)} {nationName(n)}</option>)}</select></label>
      {leagues.length > 1 && <Tabs tabs={leagues.map(l => ({ id: l.id, label: l.name }))} on={lgId} set={v => { setLg(v); setSel(-1); }} />}
    </Card>
    <Card flush title={leagueDef(lgId)?.name}>
      {clubs.map(c => {
        const s = clubStrength(c.id);
        return <div class={`row tap`} style={sel === c.id ? { background: 'var(--card2)' } : {}} onClick={() => setSel(c.id)}>
          <Crest c={c} />
          <div class="grow"><div class="nm">{c.name} {!realistic(c.rep) && <span class="tag y">BIG JOB</span>}</div><div class="sub">{c.stadium} · {c.cap.toLocaleString()} seats</div><div class="sub">Transfer budget <b class="tx">{money(c.tBudget)}</b> · Rep {c.rep}</div></div>
          <Ovr v={Math.round(s)} />
        </div>;
      })}
    </Card>
    {sel >= 0 && <Card title={g.clubs[sel].name}>
      <ClubPreview id={sel} />
      <button class="btn pri block mt" onClick={() => busy('Signing your contract…', () => startCareer(g, sel))}>Take the job at {g.clubs[sel].name}</button>
    </Card>}
    <button class="btn block" onClick={() => busy('Starting…', () => startCareer(g, -1))}>Start unemployed and apply for jobs</button>
  </div>;
}

function ClubPreview({ id }: { id: number }) {
  const c = W.g.clubs[id];
  const ps = squad(id).filter(p => !p.youth).sort((a, b) => b.ovr - a.ovr);
  return <>
    <div class="kv">
      <span>Reputation</span><span>{c.rep}</span>
      <span>Squad strength</span><span>{clubStrength(id).toFixed(1)}</span>
      <span>Transfer budget</span><span>{money(c.tBudget)}</span>
      <span>Wage budget</span><span>{money(c.wBudget)}/wk</span>
      <span>Facilities (training / youth)</span><span>{c.fac.train}/10 · {c.fac.youth}/10</span>
      <span>Key players</span><span class="small">{ps.slice(0, 3).map(p => `${p.ln} (${p.ovr})`).join(', ')}</span>
    </div>
  </>;
}
