// Small shared pieces of the menus.
import type { ComponentChildren } from 'preact';
import { sfx, settle, wake } from '../app/audio';
export const tap = (f?: () => void, k = 0) => (e?: Event) => { e?.stopPropagation?.(); wake(); settle(); sfx.ui(k); f?.(); };
export function Btn(p: { on: () => void; children: ComponentChildren; kind?: string; dis?: boolean; k?: number; label?: string }) { return <button class={'btn ' + (p.kind ?? '')} disabled={p.dis} aria-label={p.label} onClick={tap(p.on, p.k)}>{p.children}</button>; }
export function Seg<T extends string | number>(p: { label: string; of: [T, string][]; v: T; set: (v: T) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><div class="seg" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t]) => <button key={v} role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{t}</button>)}</div></div>; }
export function Switch(p: { label: string; v: boolean; set: (v: boolean) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><button role="switch" aria-checked={p.v} aria-label={p.label} class={'sw' + (p.v ? ' on' : '')} onClick={tap(() => p.set(!p.v))}><i /></button></div>; }
export function Slide(p: { label: string; v: number; min?: number; max?: number; set: (v: number) => void }) { return <div class="row"><label>{p.label}</label><input type="range" aria-label={p.label} min={p.min ?? 0} max={p.max ?? 1} step={0.05} value={p.v} onInput={e => p.set(+(e.target as HTMLInputElement).value)} /></div>; }
export function Head(p: { title: string; back: () => void; children?: ComponentChildren }) { return <header><button class="back" aria-label="Back" onClick={tap(p.back)}><i /></button><h1>{p.title}</h1>{p.children}</header>; }
export const medalName = ['', 'Gold', 'Silver', 'Bronze'];
export const Medal = (p: { n: number }) => <i class={'medal m' + p.n} aria-label={p.n ? medalName[p.n] : 'No medal yet'} />;
