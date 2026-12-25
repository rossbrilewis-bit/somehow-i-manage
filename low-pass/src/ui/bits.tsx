// Small shared pieces of the menus.
import type { ComponentChildren } from 'preact';
import { sfx, wake } from '../app/audio';
import { place as placeOf, PLACES } from '../sim/courses';
import { PAINTS } from '../sim/planes';
export const tap = (f?: () => void) => (e?: Event) => { e?.stopPropagation?.(); wake(); sfx.tap(); f?.(); };
export function Btn(p: { on: () => void; children: ComponentChildren; kind?: string; dis?: boolean; label?: string }) { return <button class={'btn ' + (p.kind ?? '')} disabled={p.dis} aria-label={p.label} onClick={tap(p.on)}>{p.children}</button>; }
export function Seg<T extends string | number>(p: { label: string; of: [T, string][]; v: T; set: (v: T) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><div class="seg" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t]) => <button key={v} role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{t}</button>)}</div></div>; }
export function Switch(p: { label: string; v: boolean; set: (v: boolean) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><button role="switch" aria-checked={p.v} aria-label={p.label} class={'sw' + (p.v ? ' on' : '')} onClick={tap(() => p.set(!p.v))}><i /></button></div>; }
export function Slide(p: { label: string; v: number; min?: number; max?: number; set: (v: number) => void }) { return <div class="row"><label>{p.label}</label><input type="range" aria-label={p.label} min={p.min ?? 0} max={p.max ?? 1} step={0.05} value={p.v} onInput={e => p.set(+(e.target as HTMLInputElement).value)} /></div>; }
export function Head(p: { title: string; back: () => void; children?: ComponentChildren }) { return <header><button class="back" aria-label="Back" onClick={tap(p.back)}><i /></button><h1>{p.title}</h1>{p.children}</header>; }
export const Medal = (p: { n: number }) => <i class={'medal m' + p.n} aria-label={['No medal', 'Bronze', 'Silver', 'Gold'][p.n]} />;
export const money = (n: number) => n.toLocaleString('en-GB');
export const Cash = (p: { n: number }) => <span class="cash"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.500" /><path d="M5 11l10-4-3 8-2-3z" /></svg>{money(p.n)}</span>;
const paths = new Map<string, string>();
/** the shape of a course, drawn as a line */
export const shapeOf = (id: string) => { let d = paths.get(id); if (!d) { const p = placeOf(id).pts, n = p.length, at = (i: number) => p[(i + n) % n], X = (v: number) => (50 - v / 58).toFixed(1); d = `M${X(p[0][0])} ${X(p[0][1])}`; for (let i = 0; i < n; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${X(b[0] + (c[0] - a[0]) / 6)} ${X(b[1] + (c[1] - a[1]) / 6)} ${X(c[0] - (e[0] - b[0]) / 6)} ${X(c[1] - (e[1] - b[1]) / 6)} ${X(c[0])} ${X(c[1])}`; } paths.set(id, (d += 'Z')); } return d; };
export const Shape = (p: { id: string }) => <svg class="shape" viewBox="0 0 100 100" aria-hidden="true"><path d={shapeOf(p.id)} /></svg>;
export const Places = (p: { v: string; set: (v: string) => void }) => <div class="row col"><label>Course</label><div class="places" role="radiogroup" aria-label="Course">{PLACES.map(c => <button key={c.id} role="radio" aria-checked={c.id === p.v} class={c.id === p.v ? 'on' : ''} onClick={tap(() => p.set(c.id))}><img src={`a/p_${c.id}.webp`} alt="" /><Shape id={c.id} /><b>{c.name}</b><small>{c.where}</small></button>)}</div></div>;
export const Paints = (p: { v: string; has: string[]; set: (v: string) => void; price?: string }) => <div class="paints" role="radiogroup" aria-label="Paint">{PAINTS.map(c => <button key={c.id} role="radio" aria-checked={c.id === p.v} aria-label={c.name} class={(c.id === p.v ? 'on' : '') + (p.has.includes(c.id) ? '' : ' lock')} onClick={tap(() => p.set(c.id))}><i style={{ background: `linear-gradient(125deg, ${c.a} 0 52%, ${c.b} 52% 82%, ${c.c} 82%)` }} /><span>{c.name}</span></button>)}</div>;
export const Bars = (p: { v: Record<string, number>; to?: Record<string, number> }) => <div class="bars">{Object.entries(p.v).map(([k, n]) => <div key={k}><span>{k}</span><i><u style={{ width: (p.to ? Math.max(n, p.to[k]) : n) * 100 + '%' }} class="to" /><u style={{ width: n * 100 + '%' }} /></i></div>)}</div>;

