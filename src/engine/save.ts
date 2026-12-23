// Save slots (IndexedDB), autosave, and portable export/import codes with versioned migrations.
import { Fixture, Game, Player } from './types';
import { SAVE_VERSION } from './world';
import { W, seasonLabel, fmtDate } from './util';
import { resetIndexes } from './comps';
import { resetNatCache } from './intl';

export interface SlotMeta { id: string; name: string; club: string; date: string; season: string; updated: number; version: number; rep: number }

const DB = 'somehow-i-manage', STORE = 'saves', META = 'meta';
function openDB(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then(db => new Promise<T>((res, rej) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  }));
}

export function metaOf(g: Game): SlotMeta {
  const c = g.userClub >= 0 ? g.clubs[g.userClub] : undefined;
  return { id: g.saveId, name: g.manager.name, club: c ? c.name : 'Unemployed', date: fmtDate(g.day), season: seasonLabel(g.season), updated: Date.now(), version: g.version, rep: Math.round(g.manager.rep) };
}

export async function listSlots(): Promise<SlotMeta[]> {
  try { const all = await tx<SlotMeta[]>(META, 'readonly', s => s.getAll() as IDBRequest<SlotMeta[]>); return all.sort((a, b) => b.updated - a.updated); }
  catch { return []; }
}
export async function saveGame(g: Game): Promise<void> {
  const data = await compress(JSON.stringify(pack(g)));
  await tx(STORE, 'readwrite', s => s.put(data, g.saveId));
  await tx(META, 'readwrite', s => s.put(metaOf(g)));
}
export async function loadGame(id: string): Promise<Game> {
  const data = await tx<any>(STORE, 'readonly', s => s.get(id));
  if (!data) throw new Error('Save not found');
  const json = typeof data === 'string' ? data : await decompress(data);
  return prepare(JSON.parse(json));
}
export async function deleteSlot(id: string): Promise<void> {
  await tx(STORE, 'readwrite', s => s.delete(id));
  await tx(META, 'readwrite', s => s.delete(id));
}

// ---------- compression ----------
const hasCS = typeof (globalThis as any).CompressionStream !== 'undefined';
async function compress(s: string): Promise<Uint8Array | string> {
  if (!hasCS) return s;
  const cs = new (globalThis as any).CompressionStream('gzip');
  const stream = new Blob([s]).stream().pipeThrough(cs);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function decompress(b: Uint8Array | ArrayBuffer): Promise<string> {
  const ds = new (globalThis as any).DecompressionStream('gzip');
  const stream = new Blob([b as any]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}
function toB64(u: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)));
  return btoa(s);
}
function fromB64(s: string): Uint8Array {
  const bin = atob(s.replace(/\s+/g, ''));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

/** Portable text code: "SIM<version>:" + base64(gzip(json)). Paste it into any newer build. */
export async function exportCode(g: Game): Promise<string> {
  const json = JSON.stringify(pack(g));
  if (hasCS) return `SIMZ${g.version}:` + toB64((await compress(json)) as Uint8Array);
  return `SIMJ${g.version}:` + btoa(unescape(encodeURIComponent(json)));
}
export async function importCode(code: string): Promise<Game> {
  const t = code.trim();
  const m = /^SIM([ZJ])(\d+):(.*)$/s.exec(t);
  let json: string;
  if (!m) { if (t.startsWith('{')) json = t; else throw new Error('That does not look like a Somehow I Manage save code.'); }
  else if (m[1] === 'Z') json = await decompress(fromB64(m[3]));
  else json = decodeURIComponent(escape(atob(m[3].replace(/\s+/g, ''))));
  const g = prepare(JSON.parse(json));
  return g;
}

// ---------- migrations ----------
/** MIGRATIONS[n] upgrades a save from version n to n+1. Never remove entries: old codes must keep loading. */
const MIGRATIONS: ((g: any) => void)[] = [
  /* 0 -> 1 */ g => { g.version = 1; },
  /* 1 -> 2 */ g => { for (const c of g.clubs) if (c?.fac) for (const k in c.fac) c.fac[k] = Math.max(1, Math.min(10, Math.round(c.fac[k] / 2))); g.version = 2; },
];
export function prepare(g: any): Game {
  if (g.packed) g = unpack(g);
  if (typeof g.version !== 'number') g.version = 0;
  if (g.version > SAVE_VERSION) throw new Error(`This save was made by a newer version of the game (save v${g.version}, game v${SAVE_VERSION}). Please update the app.`);
  while (g.version < SAVE_VERSION) { MIGRATIONS[g.version](g); }
  // defensive defaults for fields added later
  g.youthFinds ??= [];
  g.scouting ??= { assignments: [], knowledge: {}, reports: {}, shortlist: [] };
  g.vacancies ??= []; g.awards ??= []; g.champions ??= []; g.news ??= []; g.offers ??= []; g.qualified ??= {}; g.calendar ??= { intl: [] };
  g.training ??= { focus: 'Balanced', intensity: 1 };
  W.g = g as Game;
  resetIndexes(); resetNatCache();
  g.tick = (g.tick ?? 0) + 1;
  return g as Game;
}

// ---------- getting a save code off the device ----------
// Inside the Android app the browser's clipboard and download features do nothing, so we use
// Capacitor's native plugins when they are present (installed by the Android build).
const plugins = () => (globalThis as any).Capacitor?.Plugins ?? {};
export const isNativeApp = () => !!(globalThis as any).Capacitor?.isNativePlatform?.();
/** Android's clipboard cannot carry much more than this (it fails silently above ~1 MB). */
export const CLIPBOARD_MAX = 400_000;

/** Copy text to the clipboard. Returns false if nothing was copied. */
export async function copyText(text: string): Promise<boolean> {
  const P = plugins();
  if (P.Clipboard) { try { await P.Clipboard.write({ string: text }); return true; } catch { /* fall through */ } }
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

/**
 * Save text as a file. In the Android app: writes it to Documents/SomehowIManage (a copy you can find
 * in the Files app) and opens the share sheet so it can also go to Drive, email, WhatsApp and so on.
 * In a browser: downloads it. Returns a short message for the player.
 */
export async function saveTextFile(name: string, text: string): Promise<string> {
  const P = plugins();
  if (P.Filesystem) {
    let saved = '';
    try {
      await P.Filesystem.writeFile({ path: `SomehowIManage/${name}`, data: text, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
      saved = `Saved to Documents/SomehowIManage/${name}`;
    } catch { /* some phones refuse public folders: the share sheet still works */ }
    if (P.Share) {
      try {
        const r = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
        await P.Share.share({ title: 'Somehow I Manage save', text: 'My Somehow I Manage save file', files: [r.uri], dialogTitle: 'Save or send your save file' });
        return saved || 'Save file shared';
      } catch (e: any) {
        if (/cancel/i.test(String(e?.message ?? e))) return saved || 'Not shared';
        if (!saved) return 'Could not save the file: ' + String(e?.message ?? e);
      }
    }
    if (saved) return saved;
  }
  downloadText(name, text);
  return 'Downloaded ' + name;
}

export function downloadText(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- compact encoding (keeps save codes small) ----------
const AOFF = 35;
const enc = (a: number[]) => String.fromCharCode(...a.map(v => AOFF + Math.round(v)));
const dec = (s: string) => Array.from(s, ch => ch.charCodeAt(0) - AOFF);
const r1 = (v: number) => Math.round(v * 10) / 10;
// optional player fields that survive saving: ADD EVERY NEW OPTIONAL PLAYER FIELD HERE
const EXTRA_KEYS = ['rc', 'inj', 'loan', 'youth', 'listed', 'loanListed', 'focus', 'posTrain', 'real', 'happy', 'promise', 'wantsAway', 'retiring', 'lastMatchDay', 'sellOn', 'talks', 'school', 'signBy', 'gem'];
function packPlayer(p: Player): any[] {
  const st = p.st; const sArr = [st.apps, st.sub, st.gls, st.ast, st.rat, st.mom, st.yc, st.rc, st.cs, st.mins];
  const ex: any = {}; let has = false;
  for (const k of EXTRA_KEYS) { const v = (p as any)[k]; if (v !== undefined && v !== false) { ex[k] = v; has = true; } }
  return [p.id, p.fn, p.ln, p.nat, p.dob, Object.entries(p.pos).map(([k, v]) => k + v).join(','), p.best, enc(p.a), enc(p.h), p.pa, p.ovr, p.foot, p.ht, p.traits.join(','), p.club, p.wage, p.until, p.status,
    Math.round(p.morale), Math.round(p.cond), Math.round(p.sharp), Math.round(p.jaded), p.ban, p.yc, p.form, sArr.some(x => x) ? sArr : 0, p.hist, r1(p.rep), p.caps, p.igls, p.value, p.joined, Math.round(p.gp * 1000) / 1000, p.prog, has ? ex : 0];
}
function unpackPlayer(a: any[]): Player {
  const [id, fn, ln, nat, dob, pos, best, as, hs, pa, ovr, foot, ht, traits, club, wage, until, status, morale, cond, sharp, jaded, ban, yc, form, st, hist, rep, caps, igls, value, joined, gp, prog, ex] = a;
  const posMap: any = {};
  for (const t of String(pos).split(',')) { const m = /^([A-Z]+)(\d+)$/.exec(t); if (m) posMap[m[1]] = +m[2]; }
  const s = st || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const p: Player = { id, fn, ln, nat, dob, pos: posMap, best, a: dec(as), h: dec(hs), pa, ovr, foot, ht, traits: traits ? String(traits).split(',').map(Number) : [], club, wage, until, status, morale, cond, sharp, jaded, ban, yc, form, st: { apps: s[0], sub: s[1], gls: s[2], ast: s[3], rat: s[4], mom: s[5], yc: s[6], rc: s[7], cs: s[8], mins: s[9] }, hist, rep, caps, igls, value, joined, gp, prog };
  if (ex) Object.assign(p, ex);
  return p;
}
function packFixture(f: Fixture): any[] {
  const { id, comp, stage, day, h, a, hg, ag, played, ...rest } = f;
  return [id, comp, stage, day, h, a, hg ?? null, ag ?? null, played ? 1 : 0, Object.keys(rest).length ? rest : 0];
}
function unpackFixture(x: any[]): Fixture {
  const f: Fixture = { id: x[0], comp: x[1], stage: x[2], day: x[3], h: x[4], a: x[5], played: !!x[8] };
  if (x[6] !== null) f.hg = x[6]; if (x[7] !== null) f.ag = x[7];
  if (x[9]) Object.assign(f, x[9]);
  return f;
}
export function pack(g: Game): any {
  const { players, fixtures, ...rest } = g;
  return { ...rest, packed: 1, P: Object.values(players).map(packPlayer), F: Object.values(fixtures).map(packFixture) };
}
export function unpack(o: any): any {
  const { P, F, packed, ...rest } = o;
  void packed;
  const players: Record<number, Player> = {}; for (const a of P) { const p = unpackPlayer(a); players[p.id] = p; }
  const fixtures: Record<number, Fixture> = {}; for (const x of F) { const f = unpackFixture(x); fixtures[f.id] = f; }
  return { ...rest, players, fixtures };
}
