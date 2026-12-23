import { useState } from 'preact/hooks';
import { SPEEDS } from '../speeds';
import { Icon } from '../icons';
import { W, DIFFICULTY } from '../../engine/util';
import { exportCode, saveTextFile, copyText, isNativeApp, CLIPBOARD_MAX } from '../../engine/save';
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
      <div class="btns"><button class="btn pri" onClick={() => busy('Saving…', () => save())}>Save now</button><button class="btn" onClick={doExport}>Back up / export</button></div>
      <div class="muted small mt">Saves live on this device. To carry a career to a new version of the game or another device, export a save code (or file) and import it from the start screen of the new version. Old saves are upgraded automatically.</div>
    </Card>
    <Card title="Game options">
      <label class="f"><span>Default match speed</span><Seg opts={SPEEDS} on={s.matchSpeed} set={v => { s.matchSpeed = v as any; refresh(); }} /></label>
      <label class="f"><span>Currency</span><Seg opts={(['GBP', 'EUR', 'USD', 'AUD', 'NZD'] as const).map(c => ({ v: c, l: c }))} on={s.currency} set={v => { s.currency = v; refresh(); }} /></label>
      <label class="chk"><input type="checkbox" checked={s.autoSave} onChange={e => { s.autoSave = (e.target as HTMLInputElement).checked; refresh(); }} /> Autosave weekly and after matches</label>
      <div class="muted small">Difficulty: {DIFFICULTY[s.difficulty]} · budget ×{s.budgetMult} (set when the career started)</div>
    </Card>
    <Card title="Career">
      <div class="btns"><label class="btn">Load save file<input type="file" accept=".txt,.sim,text/plain,text/*" style={{ display: 'none' }} onChange={(e: any) => {
          const f = e.target.files?.[0]; if (!f) return;
          const r = new FileReader();
          r.onload = () => busy('Importing save…', async () => { await save(true); await importSave(String(r.result)); });
          r.readAsText(f); e.target.value = '';
        }} /></label><button class="btn" onClick={() => setImp(true)}>Paste a save code</button><button class="btn bad" onClick={() => busy('Saving…', async () => { await save(true); quitToMenu(); })}>Save & quit to menu</button></div>
    </Card>
    <Card title="About"><div class="small muted">Somehow I Manage v1.0 — an offline football management simulation. Player data is a curated snapshot of real players (approximate ratings) plus generated players; every new player after the start is created by the game engine.</div></Card>
    {code && <Sheet title="Back up your career" onClose={() => setCode('')}>
      <div class="small mb">Your save is <b>{(code.length / 1e6).toFixed(1)} MB</b> (it holds the whole football world). Save it as a file, then load it with <b>Load save file</b> on the start screen of any version of the game.</div>
      <button class="btn pri block" onClick={() => busy('Saving file…', async () => { toast(await saveTextFile(`somehow-i-manage-${g.manager.name.replace(/\W+/g, '_')}-${g.season}-${new Date().toISOString().slice(0, 16).replace(/\D/g, '')}.txt`, code)); })}>Save as file</button>
      {isNativeApp() && <div class="tiny muted mt">Saves a copy in Documents/SomehowIManage on your phone, then opens the share menu so you can also keep it in Drive, email it, and so on.</div>}
      <hr />
      <div class="small muted mb">Or copy the code as text{code.length > CLIPBOARD_MAX && isNativeApp() ? ': this save is too big for the Android clipboard, so use the file instead.' : ' (fine for a computer; large saves can be too big for a phone clipboard).'}</div>
      <button class="btn block" disabled={code.length > CLIPBOARD_MAX && isNativeApp()} onClick={async () => toast(await copyText(code) ? 'Copied to clipboard' : 'Copy failed: use Save as file')}>Copy code</button>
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
