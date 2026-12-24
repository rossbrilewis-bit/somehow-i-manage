// Thumbs, mouse, keys and pads all end up as one stick and four buttons: a left hand, a right hand, jump and drop.
import type { Press } from '../climb/climber';
export type Btn = 'l' | 'r' | 'jump' | 'slide';
export const BTNS: Btn[] = ['l', 'r', 'jump', 'slide'];
const HAND = '<path d="M7 12V6.5a1.4 1.4 0 0 1 2.8 0V11M9.8 10V5a1.4 1.4 0 0 1 2.800 0v5.500M12.600 10.500V6a1.4 1.4 0 0 1 2.800 0V12M15.400 11V8.500a1.4 1.4 0 0 1 2.800 0V15c0 3.500-2.200 6-5.600 6-2.800 0-4.200-1.200-5.600-3.600L4.600 13.800c-.8-1.500 1-2.600 2-1.400L7.500 13.600" />';
const ICON: Record<Btn, string> = { l: `<g transform="matrix(-1 0 0 1 24 0)">${HAND}</g>`, r: HAND, jump: '<path d="M12 20V6M6 11l6-6 6 6" />', slide: '<path d="M12 4v14M6 13l6 6 6-6" />' }, NAME: Record<Btn, string> = { l: 'Left', r: 'Right', jump: 'Jump', slide: 'Drop' };
/** right and bottom offsets of each button's middle, in units of one button width */
const SPOT: Record<Btn, [number, number, number]> = { r: [0.7, 0.86, 1.16], l: [1.96, 0.86, 1.16], jump: [1.62, 2.02, 0.98], slide: [0.56, 2, 0.76] };
export class Controls {
  x = 0; y = 0; down: Record<Btn, boolean> = { l: false, r: false, jump: false, slide: false }; orbitX = 0; orbitY = 0; el: HTMLDivElement; on = false; left = false; size = 1; /** a real keyboard or mouse has been used */ keysUsed = false; onAny: () => void = () => {}; onPause: () => void = () => {};
  private base!: HTMLDivElement; private knob!: HTMLDivElement; private b = {} as Record<Btn, HTMLDivElement>; private lab = {} as Record<Btn, HTMLElement>; private pumpE = {} as Record<'l' | 'r', HTMLElement>; private stick = -1; private sx = 0; private sy = 0; private R = 58; private held = new Map<number, Btn | 'orbit'>(); private last = new Map<number, [number, number]>(); private keys = new Set<string>(); private tx = 0; private ty = 0; private rect: { k: Btn; x: number; y: number; r: number }[] = []; private padWas = false; private mouse = { l: false, r: false };
  constructor(host: HTMLElement) {
    const e = (this.el = document.createElement('div')); e.className = 'pads'; e.innerHTML = '<div class="stick"><i></i></div>' + BTNS.map(k => `<div class="pad ${k}"><s></s><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg><b>${NAME[k]}</b></div>`).join(''); host.appendChild(e);
    this.base = e.querySelector('.stick')!; this.knob = e.querySelector('.stick i')!; for (const k of BTNS) { this.b[k] = e.querySelector('.pad.' + k)!; this.lab[k] = this.b[k].querySelector('b')!; } for (const k of ['l', 'r'] as const) this.pumpE[k] = this.b[k].querySelector('s')!;
    e.addEventListener('pointerdown', this.pd); e.addEventListener('pointermove', this.pm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, this.pu); e.addEventListener('contextmenu', q => q.preventDefault());
    addEventListener('keydown', q => { if ((q.target as HTMLElement)?.tagName === 'INPUT') return; if (!q.repeat) { this.keys.add(q.code); if (this.on) { this.keysUsed = true; if (q.code === 'Escape' || q.code === 'KeyP') this.onPause(); this.onAny(); } } if (this.on && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(q.code)) q.preventDefault(); }); addEventListener('keyup', q => this.keys.delete(q.code)); addEventListener('blur', () => { this.keys.clear(); this.release(); }); addEventListener('resize', () => this.layout()); this.layout();
  }
  show(on: boolean) { this.on = on; this.el.classList.toggle('on', on); if (!on) this.release(); else this.layout(); }
  /** hands low and close under the thumb, the other two above */
  layout() {
    const h = innerHeight, w = innerWidth, tall = h > w, u = Math.max(50, Math.min(84, tall ? w * 0.188 : h * 0.19)) * this.size, cs = getComputedStyle(document.documentElement), inset = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0, pr = Math.max(tall ? 8 : 14, inset('--sr'), inset('--sl')), pb = Math.max(tall ? 26 : 10, inset('--sb') + (tall ? 14 : 0)); this.rect = []; this.R = Math.max(42, Math.min(64, tall ? w * 0.145 : h * 0.15)) * this.size;
    for (const k of BTNS) { const from: Btn = this.left && (k === 'l' || k === 'r') ? (k === 'l' ? 'r' : 'l') : k, [r, b, s] = SPOT[from], d = u * s, cx = r * u + pr, cy = h - b * u - pb, x = this.left ? cx : w - cx; this.rect.push({ k, x, y: cy, r: d / 2 }); Object.assign(this.b[k].style, { width: d + 'px', height: d + 'px', left: x - d / 2 + 'px', top: cy - d / 2 + 'px' }); }
    const s = this.R * 2.3; Object.assign(this.base.style, { width: s + 'px', height: s + 'px' }); this.rest();
  }
  private rest() { const h = innerHeight, w = innerWidth, tall = h > w, m = this.R * (tall ? 1.45 : 2.2), x = this.left ? w - m : m; this.put(x, h - this.R * (tall ? 2.1 : 1.85)); this.base.classList.remove('live'); this.knob.style.transform = 'translate(-50%,-50%)'; }
  private put(x: number, y: number) { this.sx = x; this.sy = y; this.base.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  private hit(x: number, y: number, slack: number): Btn | null { let best: Btn | null = null, bd = 1e9; for (const q of this.rect) { const d = Math.hypot(x - q.x, y - q.y) / (q.r * slack); if (d < 1 && d < bd) { bd = d; best = q.k; } } return best; }
  private set(k: Btn, on: boolean) { const was = this.down[k]; this.down[k] = on; if (was !== on) this.b[k].classList.toggle('dn', on); if (on && !was) this.onAny(); }
  private sync() { const v = [...this.held.values()]; for (const k of BTNS) this.set(k, v.includes(k)); }
  private pd = (e: PointerEvent) => {
    if (!this.on) return; e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } const x = e.clientX, y = e.clientY, b = this.hit(x, y, 1.32), side = this.left ? x > innerWidth * 0.55 : x < innerWidth * 0.45; this.onAny();
    if (e.pointerType === 'mouse' && !b) { this.keysUsed = true; if (e.button === 0) this.mouse.l = true; else if (e.button === 2) this.mouse.r = true; return; } // on a computer the two mouse buttons are the two hands
    if (b) { this.held.set(e.pointerId, b); this.sync(); } else if (side && this.stick < 0) { this.stick = e.pointerId; const m = this.R * 1.05; this.put(Math.max(m, Math.min(innerWidth - m, x)), Math.min(innerHeight - this.R * 0.7, y)); this.base.classList.add('live'); this.move(x, y); } else { this.held.set(e.pointerId, 'orbit'); this.last.set(e.pointerId, [x, y]); }
  };
  private pm = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !this.held.has(e.pointerId)) { if (this.on && e.buttons !== undefined) { this.mouse.l = !!(e.buttons & 1) && this.mouse.l; this.mouse.r = e.buttons & 2 ? true : false; if (e.buttons & 1 && !this.mouse.l && !this.held.size) this.mouse.l = true; } return; }
    if (e.pointerId === this.stick) { this.move(e.clientX, e.clientY); return; } const k = this.held.get(e.pointerId); if (!k) return;
    if (k === 'orbit') { const l = this.last.get(e.pointerId)!; this.orbitX += e.clientX - l[0]; this.orbitY += e.clientY - l[1]; l[0] = e.clientX; l[1] = e.clientY; return; } const b = this.hit(e.clientX, e.clientY, 1.05); if (b && b !== k) { this.held.set(e.pointerId, b); this.sync(); } // rolling the thumb from one button to the next
  };
  private pu = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !this.held.has(e.pointerId)) { if (e.type === 'pointerup') { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; } else this.mouse.l = this.mouse.r = false; return; } if (e.pointerId === this.stick) { this.stick = -1; this.tx = this.ty = 0; this.rest(); return; } if (this.held.delete(e.pointerId)) { this.last.delete(e.pointerId); this.sync(); } };
  private move(x: number, y: number) {
    let dx = x - this.sx, dy = y - this.sy, d = Math.hypot(dx, dy); const R = this.R, lim = R * 1.12; if (d > lim) { const k = (d - lim) / d; this.put(this.sx + dx * k, this.sy + dy * k); dx = x - this.sx; dy = y - this.sy; d = lim; } // the base trails the thumb, so turning back is always a short move
    const m = Math.min(1, d / R), l = d || 1; this.tx = (dx / l) * m; this.ty = (-dy / l) * m; this.knob.style.transform = `translate(calc(-50% + ${(dx / l) * Math.min(d, R)}px),calc(-50% + ${(dy / l) * Math.min(d, R)}px))`;
  }
  release() { this.held.clear(); this.last.clear(); this.stick = -1; this.tx = this.ty = 0; this.mouse.l = this.mouse.r = false; this.sync(); this.rest(); }
  /** what a button would do right here */
  hint(k: Btn, t: string, hot: boolean) { const e = this.lab[k], w = t || NAME[k]; if (e.textContent !== w) e.textContent = w; this.b[k].classList.toggle('hot', hot); }
  /** how tired each arm is, 0 to 1 */
  pump(l: number, r: number) { for (const [k, v] of [['l', l], ['r', r]] as const) { const e = this.pumpE[k], s = v.toFixed(2); if (e.dataset.v === s) continue; e.dataset.v = s; e.style.setProperty('--k', s); e.style.setProperty('--c', v < 0.55 ? '#ffffff' : v < 0.8 ? '#ffc933' : '#ff3b2b'); this.b[k].classList.toggle('worn', v > 0.8); } }
  read(): Press {
    const K = this.keys; let x = this.tx, y = this.ty; const kx = +(K.has('KeyD') || K.has('ArrowRight')) - +(K.has('KeyA') || K.has('ArrowLeft')), ky = +(K.has('KeyW') || K.has('ArrowUp')) - +(K.has('KeyS') || K.has('ArrowDown')); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    const o = { l: this.down.l || this.mouse.l || K.has('KeyJ') || K.has('KeyQ'), r: this.down.r || this.mouse.r || K.has('KeyK') || K.has('KeyE'), jump: this.down.jump || K.has('Space'), slide: this.down.slide || K.has('KeyL') || K.has('ShiftLeft') || K.has('KeyC') };
    const p = (navigator.getGamepads?.() ?? []).find(q => q && q.mapping === 'standard'); if (p) { const ax = p.axes[0], ay = -p.axes[1], m = Math.hypot(ax, ay); if (m > 0.15) { const k = Math.min(1, (m - 0.12) / 0.83) / m; x = ax * k; y = ay * k; } if (Math.abs(p.axes[2]) > 0.2) this.orbitX -= p.axes[2] * 9; if (Math.abs(p.axes[3]) > 0.2) this.orbitY -= p.axes[3] * 5; const b = (i: number) => !!p.buttons[i]?.pressed; o.jump ||= b(0); o.slide ||= b(1); o.l ||= b(4) || b(6) || b(2); o.r ||= b(5) || b(7) || b(3); const s = b(9); if (s && !this.padWas) this.onPause(); this.padWas = s; }
    this.x = x; this.y = y; return { x, y, ...o };
  }
}
