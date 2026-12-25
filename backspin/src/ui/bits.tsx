// Small shared pieces of the menus.
import type { ComponentChildren } from 'preact';
import { sfx, wake } from '../app/audio';
import { STARS, type Star } from '../play/people';
import { SKILLS, SKILL_NAMES, bars, type Racket, type Skills } from '../play/skills';
export const tap = (f?: () => void, k = 0) => (e?: Event) => { e?.stopPropagation?.(); wake(); sfx.ui(k); f?.(); };
export function Btn(p: { on: () => void; children: ComponentChildren; kind?: string; dis?: boolean; k?: number; label?: string }) { return <button class={'btn ' + (p.kind ?? '')} disabled={p.dis} aria-label={p.label} onClick={tap(p.on, p.k)}>{p.children}</button>; }
export function Seg<T extends string | number>(p: { label: string; of: [T, string][]; v: T; set: (v: T) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><div class="seg" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t]) => <button role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{t}</button>)}</div></div>; }
export function Switch(p: { label: string; v: boolean; set: (v: boolean) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><button role="switch" aria-checked={p.v} aria-label={p.label} class={'sw' + (p.v ? ' on' : '')} onClick={tap(() => p.set(!p.v))}><i /></button></div>; }
export function Slide(p: { label: string; v: number; min?: number; max?: number; set: (v: number) => void }) { return <div class="row"><label>{p.label}</label><input type="range" aria-label={p.label} min={p.min ?? 0} max={p.max ?? 1} step={0.05} value={p.v} onInput={e => p.set(+(e.target as HTMLInputElement).value)} /></div>; }
const Ten = (p: { n: number }) => <i>{Array.from({ length: 10 }, (_, i) => <b class={i < Math.round(p.n) ? (p.n >= 9 ? 'top' : 'on') : ''} />)}</i>;
export function Bars(p: { skills: Skills; fair?: boolean }) { return <div class="bars">{SKILLS.map(k => { const n = p.fair ? 8 : p.skills[k]; return <div key={k}><span>{SKILL_NAMES[k][0]}</span><Ten n={n} /><em>{n}</em></div>; })}</div>; }
export const Feels = (p: { r: Racket }) => <div class="bars">{bars(p.r).map(([t, n]) => <div key={t}><span>{t}</span><Ten n={n} /><em>{+n.toFixed(1)}</em></div>)}</div>;
export function Head(p: { title: string; back: () => void; children?: ComponentChildren }) { return <header><button class="back" aria-label="Back" onClick={tap(p.back)}><i /></button><h1>{p.title}</h1>{p.children}</header>; }
export function Stars(p: { v: string; set: (id: string) => void }) { return <div class="stars" role="radiogroup" aria-label="Players">{STARS.map(s => <button key={s.id} role="radio" aria-checked={s.id === p.v} class={s.id === p.v ? 'on' : ''} onClick={tap(() => p.set(s.id))}><i style={{ background: s.kit.shirt }} /><b>{s.name}</b><small>{s.kind}</small></button>)}</div>; }
export const About = (p: { s: Star; fair?: boolean }) => <div class="about"><h2>{p.s.name}</h2><p>{p.s.kind}. {p.s.line}</p><Bars skills={p.s.skills} fair={p.fair} /></div>;
export const ord = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th');
export const Medal = (p: { n: number }) => <i class={'medal m' + p.n} aria-hidden="true" />;
/** a line of things to choose from, that slides sideways */
export function Line<T extends string>(p: { label: string; of: [T, string, string?, string?][]; v: T; set: (v: T) => void }) { return <div class="row col"><label>{p.label}</label><div class="chips line" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t, note, col]) => <button key={v} role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{col && <i style={{ background: col }} />}{t}{note && <small>{note}</small>}</button>)}</div></div>; }
export const Dots = (p: { n: number; of: number }) => <span class="pips" aria-label={`${p.n} of ${p.of}`}>{Array.from({ length: p.of }, (_, i) => <i class={i < p.n ? 'on' : ''} />)}</span>;
