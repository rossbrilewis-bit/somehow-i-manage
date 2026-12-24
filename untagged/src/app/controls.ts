// Thumbs, keys and pads all end up as one stick and four buttons.
import type { Input } from '../move/body';
export type Btn = 'jump' | 'slide' | 'grab' | 'dash';
export const BTNS: Btn[] = ['jump', 'slide', 'grab', 'dash'];
const ICON: Record<Btn, string> = {
  jump: '<path d="M12 20V6M6 11l6-6 6 6" />', slide: '<path d="M3 19h18M5 14l5-1 5-5M15 8l4 1M10 13l3 3h6" /><circle cx="17.5" cy="5" r="1.6" />', grab: '<path d="M7 12V6.5a1.4 1.4 0 0 1 2.8 0V11M9.8 10V5a1.4 1.4 0 0 1 2.8 0v5.5M12.6 10.500V6a1.4 1.4 0 0 1 2.8 0V12M15.4 11V8.500a1.4 1.4 0 0 1 2.8 0V15c0 3.5-2.2 6-5.6 6-2.8 0-4.2-1.2-5.6-3.600L4.6 13.800c-.8-1.5 1-2.6 2-1.400L7.5 13.6" />', dash: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z" />',
};
/** right and bottom offsets of each button's middle, in units of one button width */
const SPOT: Record<Btn, [number, number, number]> = { jump: [0.72, 0.72, 1.18], dash: [1.98, 0.66, 1], slide: [0.66, 1.98, 0.94], grab: [1.78, 1.84, 1] };
export class Controls {
  /** x right, y away from you, length 0 to 1 */ x = 0; y = 0; down: Record<Btn, boolean> = { jump: false, slide: false, grab: false, dash: false }; orbitX = 0; orbitY = 0; el: HTMLDivElement; on = false; paused = false; left = false; size = 1; onAny: () => void = () => {}; onPause: () => void = () => {};
  private base!: HTMLDivElement; private knob!: HTMLDivElement; private b = {} as Record<Btn, HTMLDivElement>; private lab = {} as Record<Btn, HTMLElement>; private ring!: HTMLElement; private stick = -1; private sx = 0; private sy = 0; private R = 58; private held = new Map<number, Btn | 'orbit'>(); private last = new Map<number, [number, number]>(); private keys = new Set<string>(); private tx = 0; private ty = 0; private rect: { k: Btn; x: number; y: number; r: number }[] = []; private padWas = false;
  constructor(host: HTMLElement) {
    const e = (this.el = document.createElement('div')); e.className = 'pads'; e.innerHTML = '<div class="stick"><i></i></div>' + BTNS.map(k => `<div class="pad ${k}"><s></s><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg><b>${k}</b></div>`).join(''); host.appendChild(e);
    this.base = e.querySelector('.stick')!; this.knob = e.querySelector('.stick i')!; for (const k of BTNS) { this.b[k] = e.querySelector('.' + k)!; this.lab[k] = this.b[k].querySelector('b')!; } this.ring = this.b.dash.querySelector('s')!;
    e.addEventListener('pointerdown', this.pd); e.addEventListener('pointermove', this.pm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, this.pu); e.addEventListener('contextmenu', q => q.preventDefault());
    addEventListener('keydown', q => { if ((q.target as HTMLElement)?.tagName === 'INPUT') return; if (!q.repeat) { this.keys.add(q.code); if (this.on && (q.code === 'Escape' || q.code === 'KeyP')) this.onPause(); if (this.on) this.onAny(); } if (this.on && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(q.code)) q.preventDefault(); }); addEventListener('keyup', q => this.keys.delete(q.code)); addEventListener('blur', () => { this.keys.clear(); this.release(); }); addEventListener('resize', () => this.layout()); this.layout();
  }
  show(on: boolean) { this.on = on; this.el.classList.toggle('on', on); if (!on) this.release(); else this.layout(); }
  /** the arc of buttons under the right thumb (or the left one) */
  layout() {
    const h = innerHeight, w = innerWidth, u = Math.max(54, Math.min(84, h * 0.185)) * this.size, cs = getComputedStyle(document.documentElement), inset = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0, pr = Math.max(14, inset('--sr'), inset('--sl')), pb = Math.max(12, inset('--sb')); this.rect = []; this.R = Math.max(44, Math.min(66, h * 0.15)) * this.size;
    for (const k of BTNS) { const [r, b, s] = SPOT[k], d = u * s, cx = r * u + pr, cy = h - b * u - pb, x = this.left ? cx : w - cx; this.rect.push({ k, x, y: cy, r: d / 2 }); Object.assign(this.b[k].style, { width: d + 'px', height: d + 'px', left: x - d / 2 + 'px', top: cy - d / 2 + 'px' }); }
    const s = this.R * 2.3; Object.assign(this.base.style, { width: s + 'px', height: s + 'px' }); this.rest();
  }
  private rest() { const h = innerHeight, x = this.left ? innerWidth - this.R * 2.3 : this.R * 2.3; this.put(x, h - this.R * 1.95); this.base.classList.remove('live'); this.knob.style.transform = 'translate(-50%,-50%)'; }
  private put(x: number, y: number) { this.sx = x; this.sy = y; this.base.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  private hit(x: number, y: number, slack: number): Btn | null { let best: Btn | null = null, bd = 1e9; for (const q of this.rect) { const d = Math.hypot(x - q.x, y - q.y) / (q.r * slack); if (d < 1 && d < bd) { bd = d; best = q.k; } } return best; }
  private set(k: Btn, on: boolean) { const was = this.down[k]; this.down[k] = on; if (was !== on) this.b[k].classList.toggle('dn', on); if (on && !was) this.onAny(); }
  private sync() { for (const k of BTNS) this.set(k, [...this.held.values()].includes(k)); }
  private pd = (e: PointerEvent) => {
    if (!this.on) return; e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } const x = e.clientX, y = e.clientY, b = this.hit(x, y, 1.35), side = this.left ? x > innerWidth * 0.55 : x < innerWidth * 0.45; this.onAny();
    if (b) { this.held.set(e.pointerId, b); this.sync(); } else if (side && this.stick < 0) { this.stick = e.pointerId; const m = this.R * 1.05; this.put(Math.max(m, Math.min(innerWidth - m, x)), Math.min(innerHeight - this.R * 0.7, y)); this.base.classList.add('live'); this.move(x, y); } else { this.held.set(e.pointerId, 'orbit'); this.last.set(e.pointerId, [x, y]); }
  };
  private pm = (e: PointerEvent) => {
    if (e.pointerId === this.stick) { this.move(e.clientX, e.clientY); return; } const k = this.held.get(e.pointerId); if (!k) return;
    if (k === 'orbit') { const l = this.last.get(e.pointerId)!; this.orbitX += e.clientX - l[0]; this.orbitY += e.clientY - l[1]; l[0] = e.clientX; l[1] = e.clientY; return; } const b = this.hit(e.clientX, e.clientY, 1.05); if (b && b !== k) { this.held.set(e.pointerId, b); this.sync(); } // rolling the thumb from one button to the next
  };
  private pu = (e: PointerEvent) => { if (e.pointerId === this.stick) { this.stick = -1; this.tx = this.ty = 0; this.rest(); return; } if (this.held.delete(e.pointerId)) { this.last.delete(e.pointerId); this.sync(); } };
  private move(x: number, y: number) {
    let dx = x - this.sx, dy = y - this.sy, d = Math.hypot(dx, dy); const R = this.R, lim = R * 1.12; if (d > lim) { const k = (d - lim) / d; this.put(this.sx + dx * k, this.sy + dy * k); dx = x - this.sx; dy = y - this.sy; d = lim; } // the base trails the thumb, so turning back is always a short move
    const m = Math.min(1, d / R), l = d || 1; this.tx = (dx / l) * m; this.ty = (-dy / l) * m; this.knob.style.transform = `translate(calc(-50% + ${(dx / l) * Math.min(d, R)}px),calc(-50% + ${(dy / l) * Math.min(d, R)}px))`; this.knob.parentElement!.classList.toggle('run', m > 0.5);
  }
  release() { this.held.clear(); this.last.clear(); this.stick = -1; this.tx = this.ty = 0; this.sync(); this.rest(); }
  /** what a button would do right here */
  hint(k: Btn, t: string, hot: boolean) { const e = this.lab[k]; if (e.textContent !== t) e.textContent = t; this.b[k].classList.toggle('hot', hot); }
  /** 0 = ready */
  cool(k: number) { this.ring.style.setProperty('--k', (1 - k).toFixed(3)); this.b.dash.classList.toggle('wait', k > 0.01); }
  read() {
    const K = this.keys; let x = this.tx, y = this.ty; const kx = +(K.has('KeyD') || K.has('ArrowRight')) - +(K.has('KeyA') || K.has('ArrowLeft')), ky = +(K.has('KeyW') || K.has('ArrowUp')) - +(K.has('KeyS') || K.has('ArrowDown')); if (kx || ky) { const l = Math.hypot(kx, ky), m = K.has('ControlLeft') ? 0.4 : 1; x = (kx / l) * m; y = (ky / l) * m; }
    const o = { jump: this.down.jump || K.has('Space'), slide: this.down.slide || K.has('KeyC') || K.has('KeyJ'), grab: this.down.grab || K.has('KeyE') || K.has('KeyK'), dash: this.down.dash || K.has('ShiftLeft') || K.has('KeyL') };
    const p = (navigator.getGamepads?.() ?? []).find(q => q && q.mapping === 'standard'); if (p) { const ax = p.axes[0], ay = -p.axes[1], m = Math.hypot(ax, ay); if (m > 0.15) { const k = Math.min(1, (m - 0.12) / 0.83) / m; x = ax * k; y = ay * k; } if (Math.abs(p.axes[2]) > 0.2) this.orbitX -= p.axes[2] * 9; if (Math.abs(p.axes[3]) > 0.2) this.orbitY -= p.axes[3] * 5; const b = (i: number) => !!p.buttons[i]?.pressed; o.jump ||= b(0); o.slide ||= b(1); o.grab ||= b(2) || b(5); o.dash ||= b(3) || b(7); const s = b(9); if (s && !this.padWas) this.onPause(); this.padWas = s; }
    this.x = x; this.y = y; return { x, y, ...o };
  }
}
/** Pack a tick's input into one small whole number. Both phones, replays and ghosts use exactly this. */
export const pack = (i: Input) => ((Math.round(i.x * 100) + 128) << 12) | ((Math.round(i.z * 100) + 128) << 4) | (+i.jump | (+i.slide << 1) | (+i.grab << 2) | (+i.dash << 3));
export const unpack = (n: number): Input => ({ x: ((n >> 12) - 128) / 100, z: (((n >> 4) & 255) - 128) / 100, jump: !!(n & 1), slide: !!(n & 2), grab: !!(n & 4), dash: !!(n & 8) });
export const IDLE = pack({ x: 0, z: 0, jump: false, slide: false, grab: false, dash: false });
