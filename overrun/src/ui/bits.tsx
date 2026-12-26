// Small shared pieces of the menus.
import type { ComponentChildren } from 'preact'; import { useLayoutEffect, useRef } from 'preact/hooks';
import { sfx, wake } from '../app/audio';
import { COURSES } from '../sim/courses';
import { MOODS, SKIES, type Sky } from '../gfx/light';
import { trace } from '../sim/track';
export const tap = (f?: () => void) => (e?: Event) => { e?.stopPropagation?.(); wake(); sfx.tap(); f?.(); };
export function Btn(p: { on: () => void; children: ComponentChildren; kind?: string; dis?: boolean; label?: string }) { return <button class={'btn ' + (p.kind ?? '')} disabled={p.dis} aria-label={p.label} onClick={tap(p.on)}>{p.children}</button>; }
export function Seg<T extends string | number | boolean>(p: { label: string; of: [T, string][]; v: T; set: (v: T) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><div class="seg" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t]) => <button key={String(v)} role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{t}</button>)}</div></div>; }
export function Switch(p: { label: string; v: boolean; set: (v: boolean) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><button role="switch" aria-checked={p.v} aria-label={p.label} class={'sw' + (p.v ? ' on' : '')} onClick={tap(() => p.set(!p.v))}><i /></button></div>; }
export function Slide(p: { label: string; v: number; min?: number; max?: number; set: (v: number) => void }) { return <div class="row"><label>{p.label}</label><input type="range" aria-label={p.label} min={p.min ?? 0} max={p.max ?? 1} step={0.05} value={p.v} onInput={e => p.set(+(e.target as HTMLInputElement).value)} /></div>; }
export function Head(p: { title: string; back: () => void; children?: ComponentChildren }) { return <header><button class="back" aria-label="Back" onClick={tap(p.back)}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button><h1>{p.title}</h1>{p.children}</header>; }
export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-GB');
const shapes = new Map<string, string>();
/** the shape of a course, drawn as a line, seen as the map in the race shows it */
export const shapeOf = (id: string) => { let d = shapes.get(id); if (!d) { const P = trace(COURSES.find(c => c.id === id)!, false).map(q => ({ x: q[0], z: q[1] })); let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const p of P) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); e = Math.max(e, p.z); } const k = 88 / Math.max(b - a, e - c); d = P.filter((_, i) => i % 6 === 0).map((p, i) => `${i ? 'L' : 'M'}${(50 - (p.x - (a + b) / 2) * k).toFixed(1)} ${(50 - (p.z - (c + e) / 2) * k).toFixed(1)}`).join('') + 'Z'; shapes.set(id, d); } return d; };
export const Shape = (p: { id: string }) => <svg class="shape" viewBox="0 0 100 100" aria-hidden="true"><path d={shapeOf(p.id)} /></svg>;
export const Places = (p: { v: string; set: (v: string) => void }) => <div class="places" role="radiogroup" aria-label="Track">{COURSES.map(c => <button key={c.id} role="radio" aria-checked={c.id === p.v} class={c.id === p.v ? 'on' : ''} onClick={tap(() => p.set(c.id))}><img src={`a/p_${c.id}.webp`} alt="" /><Shape id={c.id} /><b>{c.name}</b></button>)}</div>;
export const Weather = (p: { v: Sky; set: (v: Sky) => void }) => <div class="row col"><label>Weather and light</label><div class="chips" role="radiogroup" aria-label="Weather and light">{SKIES.map(s => <button key={s} role="radio" aria-checked={s === p.v} class={s === p.v ? 'on' : ''} onClick={tap(() => p.set(s))}>{MOODS[s].name}</button>)}</div></div>;
/** cards with pictures, to slide sideways. The chosen one is brought into the middle; nothing moves under a finger that taps one already showing */
export function Deck(p: { class: string; label: string; at: string; of: { id: string; name: string; pic: string; sub?: string; foot: string; far?: boolean; on: () => void }[] }) {
  const box = useRef<HTMLDivElement>(null), first = useRef(true);
  useLayoutEffect(() => { const b = box.current!, e = b.querySelector<HTMLElement>('.on'); if (!e) return; const l = e.offsetLeft - b.scrollLeft, out = l < 0 || l + e.offsetWidth > b.clientWidth; if (first.current) b.scrollLeft = e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2; else if (out) b.scrollTo({ left: e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2, behavior: 'smooth' }); first.current = false; }, [p.at]);
  return <div ref={box} class={'deck ' + p.class} role="radiogroup" aria-label={p.label}>{p.of.map(o => <button key={o.id} role="radio" aria-checked={o.id === p.at} class={(o.id === p.at ? 'on' : '') + (o.far ? ' far' : '')} onClick={tap(o.on)}><img src={`a/v_${o.pic}.webp`} alt="" draggable={false} /><span><b>{o.name}</b>{o.sub && <small>{o.sub}</small>}<i>{o.foot}</i></span></button>)}</div>;
}
