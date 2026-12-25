// Two fingers on the glass. The upper one is the front (bars, nose, tips), the lower one is the back.
import { idle, type Flick, type Input } from '../sim/ride';
interface Finger { id: number; who: 'f' | 'b'; ax: number; ay: number; x: number; y: number; hist: [number, number, number][] }
export interface Dot { on: boolean; x: number; y: number; ax: number; ay: number; /** seconds since the last flick, and which way */ flick: number; dir: string }
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export class Touch {
  input: Input = idle(); dots: { f: Dot; b: Dot } = { f: { on: false, x: 0, y: 0, ax: 0, ay: 0, flick: 9, dir: '' }, b: { on: false, x: 0, y: 0, ax: 0, ay: 0, flick: 9, dir: '' } }; on = false; sens = 1; onAny: () => void = () => {}; private fs: Finger[] = [];
  constructor(public el: HTMLElement) {
    el.addEventListener('pointerdown', e => { this.onAny(); if (!this.on || (e.target as HTMLElement).closest?.('button')) return; e.preventDefault(); this.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); }); const mv = (e: PointerEvent) => { const l = (e as any).getCoalescedEvents?.() as PointerEvent[] | undefined; if (l?.length) for (const q of l) this.move(e.pointerId, q.clientX, q.clientY, q.timeStamp); else this.move(e.pointerId, e.clientX, e.clientY, e.timeStamp); }; addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerup', e => { this.move(e.pointerId, e.clientX, e.clientY, e.timeStamp); this.up(e.pointerId, e.timeStamp); }); addEventListener('pointercancel', e => this.up(e.pointerId, -1)); el.addEventListener('touchstart', e => { if (this.on && e.cancelable && !(e.target as HTMLElement).closest?.('button')) e.preventDefault(); }, { passive: false });
  }
  /** a drag this many pixels long counts as all the way */
  private get reach() { return clamp(Math.min(innerWidth, innerHeight) * 0.15, 48, 96) / this.sens; }
  private down(id: number, x: number, y: number, t: number) {
    if (this.fs.length >= 2) return; const o = this.fs[0], who: 'f' | 'b' = o ? (o.who === 'f' ? 'b' : 'f') : y < innerHeight * 0.56 ? 'f' : 'b'; const F: Finger = { id, who, ax: x, ay: y, x, y, hist: [[t, x, y]] }; this.fs.push(F);
    // two fingers down and crossed over: the upper one is always the front, unless it was already in use for a while
    if (o && this.fs.length === 2) { const f = who === 'f' ? F : o, b = who === 'f' ? o : F; if (f.y > b.y + 50 && t - o.hist[0][0] < 350) { f.who = 'b'; b.who = 'f'; } } this.sync();
  }
  private move(id: number, x: number, y: number, t: number) { const F = this.fs.find(q => q.id === id); if (!F) return; F.x = x; F.y = y; F.hist.push([t, x, y]); if (F.hist.length > 24) F.hist.shift(); const r = this.reach, dx = x - F.ax, dy = y - F.ay, d = Math.hypot(dx, dy), m = r * 1.25; if (d > m) { F.ax = x - (dx / d) * m; F.ay = y - (dy / d) * m; } this.sync(); }
  private up(id: number, t: number) {
    const i = this.fs.findIndex(q => q.id === id); if (i < 0) return; const F = this.fs[i]; this.fs.splice(i, 1);
    if (t >= 0) { const h = F.hist, end = h[h.length - 1]; let k = h.length - 1; while (k > 0 && end[0] - h[k - 1][0] < 110) k--; const a = h[k], dt = Math.max(8, end[0] - a[0]) / 1000, dx = end[1] - a[1], dy = end[2] - a[2], d = Math.hypot(dx, dy), v = d / dt; if (d > 13 && v > 260 / this.sens && t - end[0] < 70) { const dir: Flick['dir'] = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; this.input.flicks.push({ who: F.who, dir, p: clamp(v / 1500, 0.3, 1) }); const D = this.dots[F.who]; D.flick = 0; D.dir = dir; } } this.sync();
  }
  private sync() { const r = this.reach; for (const w of ['f', 'b'] as const) { const F = this.fs.find(q => q.who === w), H = this.input[w], D = this.dots[w]; H.on = D.on = !!F; if (F) { H.x = clamp((F.x - F.ax) / r, -1, 1); H.y = clamp(-(F.y - F.ay) / r, -1, 1); D.x = F.x; D.y = F.y; D.ax = F.ax; D.ay = F.ay; } else H.x = H.y = 0; } }
  /** leaving the ground or coming back to it: whatever the fingers are doing now counts as the middle */
  rest(k = 1) { for (const F of this.fs) { F.ax += (F.x - F.ax) * k; F.ay += (F.y - F.ay) * k; } this.sync(); }
  /** on the ground a small lean on the thumb fades out by itself, so the middle never drifts away from you */
  ease(dt: number) { const r = this.reach; let any = false; for (const F of this.fs) { const x = F.x - F.ax, k = Math.abs(x) / r; if (k > 0.004 && k < 0.45) { F.ax += x * (1 - Math.exp(-dt * 1.6)); any = true; } } if (any) this.sync(); }
  clear() { this.fs.length = 0; this.input.flicks.length = 0; this.sync(); } get held() { return this.fs.length; }
}
