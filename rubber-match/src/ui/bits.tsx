// Small shared pieces of the menus.
import type { ComponentChildren } from 'preact';
import { sfx, wake } from '../app/audio';
import { STARS, club, type Star } from '../play/clubs';
import { SKILLS, SKILL_NAMES, type Skills } from '../play/skills';
export const tap = (f?: () => void, k = 0) => (e?: Event) => { e?.stopPropagation?.(); wake(); sfx.ui(k); f?.(); };
export function Btn(p: { on: () => void; children: ComponentChildren; kind?: string; dis?: boolean; k?: number; label?: string }) { return <button class={'btn ' + (p.kind ?? '')} disabled={p.dis} aria-label={p.label} onClick={tap(p.on, p.k)}>{p.children}</button>; }
export function Seg<T extends string | number>(p: { label: string; of: [T, string][]; v: T; set: (v: T) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><div class="seg" role="radiogroup" aria-label={p.label}>{p.of.map(([v, t]) => <button role="radio" aria-checked={v === p.v} class={v === p.v ? 'on' : ''} onClick={tap(() => p.set(v))}>{t}</button>)}</div></div>; }
export function Switch(p: { label: string; v: boolean; set: (v: boolean) => void; note?: string }) { return <div class="row"><label>{p.label}{p.note && <small>{p.note}</small>}</label><button role="switch" aria-checked={p.v} aria-label={p.label} class={'sw' + (p.v ? ' on' : '')} onClick={tap(() => p.set(!p.v))}><i /></button></div>; }
export function Slide(p: { label: string; v: number; min?: number; max?: number; set: (v: number) => void }) { return <div class="row"><label>{p.label}</label><input type="range" aria-label={p.label} min={p.min ?? 0} max={p.max ?? 1} step={0.05} value={p.v} onInput={e => p.set(+(e.target as HTMLInputElement).value)} /></div>; }
export function Bars(p: { skills: Skills; vs?: Skills; fair?: boolean }) { return <div class="bars">{SKILLS.map(k => { const n = p.fair ? 9 : p.skills[k]; return <div key={k}><span>{SKILL_NAMES[k][0]}</span><i>{Array.from({ length: 10 }, (_, i) => <b class={i < n ? (n >= 9 ? 'top' : 'on') : ''} />)}</i><em>{n}</em></div>; })}</div>; }
export function Head(p: { title: string; back: () => void; children?: ComponentChildren }) { return <header><button class="back" aria-label="Back" onClick={tap(p.back)}><i /></button><h1>{p.title}</h1>{p.children}</header>; }
export function Stars(p: { v: string; set: (id: string) => void; col: string }) { return <div class="stars" role="radiogroup" aria-label="Players">{STARS.map(s => <button key={s.id} role="radio" aria-checked={s.id === p.v} class={s.id === p.v ? 'on' : ''} onClick={tap(() => p.set(s.id))}><i style={{ background: p.col }} /><b>{s.name}</b><small>{s.kind}</small></button>)}</div>; }
export const About = (p: { s: Star; fair?: boolean }) => <div class="about"><h2>{p.s.name}</h2><p>{p.s.kind}. {p.s.line}</p><Bars skills={p.s.skills} fair={p.fair} /></div>;
export const ord = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th');
export const Medal = (p: { n: number }) => <i class={'medal m' + p.n} aria-hidden="true" />;
/** a shirt in club colours */
export const Shirt = (p: { id: string; big?: boolean }) => { const k = club(p.id).home; return <svg class={'shirt' + (p.big ? ' big' : '')} viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l4 2 4-2 6 4-2.500 4.500L17 10v11H7V10l-2.500 1.500L2 7z" fill={k.shirt} stroke={k.trim} stroke-width="1.200" stroke-linejoin="round" /><path d="M8.500 14h7" stroke={k.trim} stroke-width="2" /></svg>; };
/** how much the coach trusts you, with a mark at each step up */
export function Trust(p: { v: number; was?: number }) { const up = p.was === undefined ? 0 : p.v - p.was; return <div class="trust"><span>Coach's trust{p.was !== undefined && Math.abs(up) >= 0.5 && <em class={up > 0 ? 'good' : 'bad'}>{up > 0 ? '+' : '−'}{Math.abs(up).toFixed(0)}</em>}</span><i><u style={{ width: p.v + '%' }} />{[25, 50, 75, 90].map(x => <s style={{ left: x + '%' }} />)}</i></div>; }
export const Pips = (p: { n: number; of: number }) => <span class="pips" aria-label={`${p.n} of ${p.of}`}>{Array.from({ length: p.of }, (_, i) => <i class={i < p.n ? 'on' : ''} />)}</span>;
export const Star3 = (p: { n: number }) => <span class="st" aria-label={`${p.n} stars`}>{[0, 1, 2].map(i => <i class={i < p.n ? 'on' : ''} />)}</span>;
