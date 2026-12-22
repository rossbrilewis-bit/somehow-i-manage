// Shared UI building blocks.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Club, Player, Pos } from '../engine/types';
import { W, age, shortName, fullName, clamp, isUserClub } from '../engine/util';
import { yearsLeft } from '../engine/transfers';
import { posColor } from '../engine/positions';
import { flag } from '../data/nations';
import { knowledge, ovrView } from '../engine/scouting';
import { nav } from './store';

export function ovrColor(v: number): string {
  if (v >= 85) return '#2ee59d';
  if (v >= 78) return '#8be36a';
  if (v >= 70) return '#d4e157';
  if (v >= 62) return '#ffd54f';
  if (v >= 54) return '#ffb547';
  if (v >= 45) return '#ff8a65';
  return '#ff5d6c';
}
export function attrColor(v: number): string {
  if (v >= 85) return '#2ee59d';
  if (v >= 75) return '#9be36a';
  if (v >= 65) return '#e8edf7';
  if (v >= 50) return '#ffcf70';
  return '#ff8a7a';
}

export function Ovr({ v, lg, text }: { v: number; lg?: boolean; text?: string }) {
  return <span class={`ovr${lg ? ' lg' : ''}${text && text.includes('-') ? ' rng' : ''}`} style={{ background: ovrColor(v) }}>{text ?? v}</span>;
}
/** Overall as the user knows it (exact for own players, a range for others). */
export function POvr({ p, lg }: { p: Player; lg?: boolean }) {
  const t = ovrView(p);
  return <Ovr v={p.ovr} lg={lg} text={t} />;
}
export function PosChip({ p }: { p: Pos | string }) {
  return <span class="pos" style={{ background: posColor(p as Pos) ?? '#888' }}>{p}</span>;
}
export function Flag({ n }: { n: string }) { return <span title={n}>{flag(n)}</span>; }
export function Crest({ c, lg }: { c?: Club; lg?: boolean }) {
  if (!c) return <span class={`crest${lg ? ' lg' : ''}`} style={{ background: '#333', borderColor: '#555' }}>FA</span>;
  if (c.isNat) return <span class={`crest${lg ? ' lg' : ''}`} style={{ background: '#1c2945', borderColor: '#26355a', fontSize: lg ? '28px' : '16px' }}>{flag(c.isNat)}</span>;
  const [a, b] = c.col;
  return <span class={`crest${lg ? ' lg' : ''}`} style={{ background: '#' + a, borderColor: '#' + b, color: '#' + b }}>{c.short.slice(0, 3)}</span>;
}
export function Stars({ v }: { v: number }) {
  const full = Math.floor(v), half = v - full >= 0.5;
  return <span class="stars">{'★'.repeat(full)}{half ? '⯪' : ''}<span class="off">{'★'.repeat(Math.max(0, 5 - full - (half ? 1 : 0)))}</span></span>;
}
export function Bar({ v, max = 100, color }: { v: number; max?: number; color?: string }) {
  const pct = clamp(v / max * 100, 0, 100);
  const col = color ?? (pct >= 66 ? 'var(--acc)' : pct >= 40 ? 'var(--warn)' : 'var(--bad)');
  return <div class="bar"><i style={{ width: pct + '%', background: col }} /></div>;
}
export function Card({ title, right, children, flush }: { title?: ComponentChildren; right?: ComponentChildren; children?: ComponentChildren; flush?: boolean }) {
  return <div class={`card${flush ? ' flush' : ''}`}>{title !== undefined && <h3><span>{title}</span>{right}</h3>}{children}</div>;
}
export function Tabs<T extends string>({ tabs, on, set }: { tabs: readonly T[] | { id: T; label: string }[]; on: T; set: (t: T) => void }) {
  const list = (tabs as any[]).map(t => typeof t === 'string' ? { id: t, label: t } : t) as { id: T; label: string }[];
  return <div class="tabs">{list.map(t => <button class={t.id === on ? 'on' : ''} onClick={() => set(t.id)}>{t.label}</button>)}</div>;
}
export function Seg<T extends string | number>({ opts, on, set }: { opts: { v: T; l: string }[]; on: T; set: (v: T) => void }) {
  return <div class="seg">{opts.map(o => <button class={o.v === on ? 'on' : ''} onClick={() => set(o.v)}>{o.l}</button>)}</div>;
}
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  return <div class="ovl" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="sheet"><div class="flex between"><h2>{title}</h2><button class="btn sm ghost" onClick={onClose}>✕</button></div>{children}</div>
  </div>;
}
export function Stepper({ v, set, step, min = 0, max = Infinity, fmt }: { v: number; set: (v: number) => void; step: number | ((v: number, dir: number) => number); min?: number; max?: number; fmt?: (v: number) => string }) {
  const nxt = (dir: number) => { const s = typeof step === 'function' ? step(v, dir) : step; set(clamp(v + s * dir, min, max)); };
  return <div class="stepper"><button onClick={() => nxt(-1)}>−</button><div class="v">{fmt ? fmt(v) : v}</div><button onClick={() => nxt(1)}>+</button></div>;
}
/** Money stepper: steps scale with magnitude. */
export const moneyStep = (v: number, dir: number) => {
  const a = Math.abs(v) + (dir < 0 ? -1 : 0);
  return a >= 50e6 ? 1e6 : a >= 10e6 ? 5e5 : a >= 1e6 ? 1e5 : a >= 2e5 ? 25e3 : a >= 20000 ? 5000 : a >= 2000 ? 500 : a >= 200 ? 50 : 10;
};

export function Res({ r }: { r: string }) { return <span class={`res ${r}`}>{r}</span>; }
export function Form({ s }: { s: string }) { return <span class="flex" style={{ gap: '3px' }}>{s.split('').slice(-5).map(r => <Res r={r} />)}</span>; }

export function condColor(c: number) { return c >= 90 ? 'var(--acc)' : c >= 78 ? '#d4e157' : c >= 65 ? 'var(--warn)' : 'var(--bad)'; }
export function moraleIcon(m: number) { return m >= 80 ? '😄' : m >= 62 ? '🙂' : m >= 45 ? '😐' : m >= 28 ? '🙁' : '😠'; }

/** Standard player list row. */
export function PlayerRow({ p, right, sub, onClick, showClub }: { p: Player; right?: ComponentChildren; sub?: ComponentChildren; onClick?: () => void; showClub?: boolean }) {
  const own = isUserClub(p.club) && W.g.userClub >= 0;
  const inj = p.inj ? <span class="tag r">INJ {p.inj.days}d</span> : p.ban > 0 ? <span class="tag r">BAN {p.ban}</span> : null;
  return <div class="row tap" onClick={onClick ?? (() => nav('player', p.id))}>
    <PosChip p={p.best} />
    <div class="grow">
      <div class="nm"><Flag n={p.nat} /> {shortName(p)} {inj} {p.listed ? <span class="tag y">LIST</span> : null}{p.loanListed ? <span class="tag y">LOAN</span> : null}{p.wantsAway ? <span class="tag r">UNHAPPY</span> : null}{own && !p.loan && !p.school && yearsLeft(p) <= 0 ? <span class="tag r" title="Contract ends this summer">EXPIRING</span> : null}</div>
      <div class="sub">{sub ?? <>{age(p)} yrs{showClub ? <> · {p.club >= 0 ? W.g.clubs[p.club].name : 'Free agent'}</> : null}{own ? <> · <span style={{ color: condColor(p.cond) }}>{Math.round(p.cond)}%</span> {moraleIcon(p.morale)}</> : null}</>}</div>
    </div>
    {right ?? <POvr p={p} />}
  </div>;
}

export function Empty({ t }: { t: string }) { return <div class="muted center" style={{ padding: '20px' }}>{t}</div>; }

export function Sparkline({ pts, h = 60, min, max }: { pts: number[]; h?: number; min?: number; max?: number }) {
  if (pts.length < 2) return <div class="muted small">Not enough data yet.</div>;
  const lo = min ?? Math.min(...pts) - 2, hi = max ?? Math.max(...pts) + 2;
  const w = 300;
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * w).toFixed(1)},${(h - (v - lo) / Math.max(1, hi - lo) * h).toFixed(1)}`).join(' ');
  return <svg class="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: h }}><path d={d} fill="none" stroke="var(--acc)" stroke-width="2.5" vector-effect="non-scaling-stroke" /></svg>;
}

/** Simple hook for a local form state object. */
export function useObj<T extends object>(init: T): [T, (p: Partial<T>) => void] {
  const [s, set] = useState(init);
  return [s, (p: Partial<T>) => set(prev => ({ ...prev, ...p }))];
}
export { fullName, knowledge };
