// Game lifecycle glue between the engine and the UI: new/load/save, and the Continue loop.
import { W, fmtDate } from '../engine/util';
import { isDeadlineDay } from '../engine/actions';
import { newGame, advance, userFixtureToday } from '../engine/season';
import { saveGame, loadGame, importCode } from '../engine/save';
import { NewGameOpts } from '../engine/world';
import { takeJob } from '../engine/manager';
import { getRngState } from '../engine/rng';
import { ui, refresh, tab, nav, toast } from './store';
import type { Game } from '../engine/types';

let lastSaveDay = -999;
let saving = false;

export async function save(silent = false) {
  if (!W.g || saving) return;
  saving = true;
  try {
    W.g.rng = getRngState();
    await saveGame(W.g);
    lastSaveDay = W.g.day;
    if (!silent) toast('Game saved');
  } catch (e: any) { toast('Save failed: ' + (e?.message ?? e)); }
  saving = false;
}

function enter(g: Game) {
  W.g = g;
  ui.inGame = true;
  lastSaveDay = g.day;
  tab('home');
}

/** Build a world without a job; the club is picked from the real world afterwards. */
export function buildWorld(o: NewGameOpts): Game {
  const g = newGame(o, -1);
  return g;
}
export async function startCareer(g: Game, clubId: number) {
  W.g = g;
  if (clubId >= 0) {
    g.inbox = g.inbox.filter(m => m.subject !== 'Welcome');
    takeJob(clubId);
  }
  g.rng = getRngState();
  enter(g);
  await save(true);
}
export async function loadSlot(id: string) {
  const g = await loadGame(id);
  enter(g);
}
export async function importSave(code: string) {
  const g = await importCode(code);
  // imported saves always get their own slot so nothing is overwritten by accident
  if (!g.saveId) g.saveId = 'S' + Date.now().toString(36);
  enter(g);
  await save(true);
  toast('Save imported');
}
export function quitToMenu() {
  ui.inGame = false;
  ui.stack = [{ name: 'start' }];
  refresh();
}

let running = false;
/** The big Continue button: process days until something needs the manager. */
export function continueGame() {
  const g = W.g;
  if (running) return;
  const uf = userFixtureToday();
  if (uf) { nav('prematch', uf.id); return; }
  running = true;
  const startUnread = g.inbox.filter(m => !m.read).length;
  let days = 0;
  ui.busy = 'Processing…'; refresh();
  const finish = (go?: () => void) => {
    running = false; ui.busy = '';
    if (go) go(); else refresh();
    if (g.settings.autoSave && g.day - lastSaveDay >= 7) void save(true);
  };
  const step = () => {
    try {
      const r = advance(1, true);
      days++;
      if (r.kind === 'match' && r.fixture) { const id = r.fixture.id; return finish(() => nav('prematch', id)); }
      if (r.kind === 'message') return finish(() => { tab('inbox'); toast('Something needs your attention'); });
      // deadline day is a stop: deals can be done today, and the window shuts when you press Continue again
      if (isDeadlineDay()) return finish(() => { tab('home'); toast('Transfer deadline day: the window closes when you continue'); });
      if (days >= 7) {
        const n = g.inbox.filter(m => !m.read).length - startUnread;
        return finish(() => { if (n > 0) toast(`${n} new message${n > 1 ? 's' : ''}`); refresh(); });
      }
      ui.busy = `Processing ${fmtDate(g.day)}…`; refresh();
      setTimeout(step, 0);
    } catch (e: any) {
      console.error(e);
      finish(() => toast('Error: ' + (e?.message ?? e)));
    }
  };
  setTimeout(step, 30);
}
export const isRunning = () => running;
