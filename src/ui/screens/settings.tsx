import { useState } from 'preact/hooks';
import { Icon } from '../icons';
import { W, DIFFICULTY } from '../../engine/util';
import { exportCode, downloadText } from '../../engine/save';
import { busy, toast, refresh, nav } from '../store';
import { save, quitToMenu, importSave } from '../game';
import { Card, Seg, Sheet } from '../components';

export function SettingsScreen() {
  const g = W.g, s = g.settings;
  const [code, setCode] = useState('');
  const [imp, setImp] = useState(false);
  const [paste, setPaste] = useState('');
  const doExport = () => busy('Creating save code…', async () => {
    await save(true);
    const c = await exportCode(g);
    setCode(c);
  });
  return <div class="main">
    <Card title="Save">
      <div class="btns"><button class="btn pri" onClick={() => busy('Saving…', () => save())}>Save now</button><button class="btn" onClick={doExport}>Export save code</button></div>
      <div class="muted small mt">Saves live on this device. To carry a career to a new version of the game or another device, export a save code (or file) and import it from the start screen of the new version. Old saves are upgraded automatically.</div>
    </Card>
    <Card title="Game options">
      <label class="f"><span>Default match speed</span><Seg opts={[{ v: 0, l: 'Instant' }, { v: 1, l: '10 sec' }, { v: 2, l: '1 min' }, { v: 3, l: '3 min' }]} on={s.matchSpeed} set={v => { s.matchSpeed = v as any; refresh(); }} /></label>
      <label class="f"><span>Currency</span><Seg opts={(['GBP', 'EUR', 'USD', 'AUD', 'NZD'] as const).map(c => ({ v: c, l: c }))} on={s.currency} set={v => { s.currency = v; refresh(); }} /></label>
      <label class="chk"><input type="checkbox" checked={s.autoSave} onChange={e => { s.autoSave = (e.target as HTMLInputElement).checked; refresh(); }} /> Autosave weekly and after matches</label>
      <div class="muted small">Difficulty: {DIFFICULTY[s.difficulty]} · budget ×{s.budgetMult} (set when the career started)</div>
    </Card>
    <Card title="Career">
      <div class="btns"><button class="btn" onClick={() => setImp(true)}>Import a save code</button><button class="btn bad" onClick={() => busy('Saving…', async () => { await save(true); quitToMenu(); })}>Save & quit to menu</button></div>
    </Card>
    <Card title="About"><div class="small muted">Somehow I Manage v1.0 — an offline football management simulation. Player data is a curated snapshot of real players (approximate ratings) plus generated players; every new player after the start is created by the game engine.</div></Card>
    {code && <Sheet title="Your save code" onClose={() => setCode('')}>
      <div class="muted small mb">{Math.round(code.length / 1024)} KB. Copy it, or download it as a file (better for large saves).</div>
      <textarea readOnly value={code.slice(0, 4000) + (code.length > 4000 ? '…' : '')} />
      <div class="btns mt">
        <button class="btn pri" onClick={async () => { try { await navigator.clipboard.writeText(code); toast('Copied to clipboard'); } catch { toast('Copy failed — use download instead'); } }}>Copy</button>
        <button class="btn" onClick={() => downloadText(`somehow-i-manage-${g.manager.name.replace(/\W+/g, '_')}-${g.season}.txt`, code)}>Download file</button>
      </div>
    </Sheet>}
    {imp && <Sheet title="Import save code" onClose={() => setImp(false)}>
      <div class="muted small mb">This opens the imported career (your current one stays saved).</div>
      <textarea value={paste} onInput={e => setPaste((e.target as HTMLTextAreaElement).value)} placeholder="SIMZ1:…" />
      <button class="btn pri block mt" disabled={!paste.trim()} onClick={() => busy('Importing…', async () => { await save(true); await importSave(paste); setImp(false); })}>Import</button>
    </Sheet>}
  </div>;
}

export function More() {
  const items: [string, string, string, string][] = [
    ['fixtures', 'Fixtures', 'fixtures', 'Your calendar and results'], ['training', 'Training', 'training', 'Schedule, intensity and individual focus'], ['youth', 'Youth centre', 'youth', 'Schoolboys, academy and wonderkids'],
    ['scouting', 'Scouting', 'scouting', 'Scouts, assignments and reports'], ['club', 'Club & finances', 'club', 'Board, money, stadium, facilities, staff'],
    ['manager', 'Manager & jobs', 'manager', 'Your reputation, history and vacancies'], ['world', 'World football', 'world', 'Leagues, champions and records worldwide'],
    ['news', 'News', 'news', 'Headlines from around the game'], ['settings', 'Settings & saves', 'settings', 'Export, import and game options'],
  ];
  return <div class="main"><div class="card flush">{items.map(([ic, l, r, sub]) => <div class="row tap" onClick={() => nav(r)}><span class="icbox"><Icon n={ic} size={20} /></span><div class="grow"><div class="nm">{l}</div><div class="sub">{sub}</div></div><span class="dim">›</span></div>)}</div></div>;
}
