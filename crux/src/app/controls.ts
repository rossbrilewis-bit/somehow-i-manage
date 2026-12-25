// Thumbs, mouse, keys and pads all end up as two sticks, one for each hand, and two buttons: jump and drop.
import type { Press } from '../climb/climber';
export type Btn = 'jump' | 'slide';
export const BTNS: Btn[] = ['jump', 'slide'];
const HAND = '<path d="M7 12V6.5a1.4 1.4 0 0 1 2.8 0V11M9.8 10V5a1.4 1.4 0 0 1 2.800 0v5.500M12.600 10.500V6a1.4 1.4 0 0 1 2.800 0V12M15.400 11V8.500a1.4 1.4 0 0 1 2.800 0V15c0 3.500-2.200 6-5.600 6-2.800 0-4.200-1.200-5.600-3.600L4.600 13.800c-.8-1.500 1-2.600 2-1.400L7.500 13.600" />';
const FIST = '<path d="M6.500 12.500V9.300a1.500 1.500 0 0 1 3 0V8.200a1.500 1.500 0 0 1 3 0v.3a1.500 1.500 0 0 1 3 0v1a1.400 1.400 0 0 1 2.800 0V14.500c0 3.300-2.200 5.500-5.600 5.500-3.400 0-6.200-2-6.200-5.300v-1c0-1 .8-1.700 1.700-1.700h3.300M9.500 9.300V11M12.500 8.500V11M15.500 9.500V11" />';
const svg = (p: string, flip = false) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${flip ? `<g transform="matrix(-1 0 0 1 24 0)">${p}</g>` : p}</svg>`;
const ICON: Record<Btn, string> = { jump: '<path d="M12 20V6M6 11l6-6 6 6" />', slide: '<path d="M12 4v14M6 13l6 6 6-6" />' }, NAME: Record<Btn, string> = { jump: 'Jump', slide: 'Drop' };
/** One floating stick. The base goes to wherever the thumb lands, so nobody has to look for it. */
interface Stick { el: HTMLDivElement; knob: HTMLElement; pump: HTMLElement; lab: HTMLElement; id: number; hx: number; hy: number; sx: number; sy: number; tx: number; ty: number; /** what the keys or a pad said lately, so letting go of two keys a moment apart still means the way they pointed together */ kx: number; ky: number; hold: number }
export class Controls {
  down: Record<Btn, boolean> = { jump: false, slide: false }; orbitX = 0; orbitY = 0; el: HTMLDivElement; on = false; /** jump and drop on the left */ left = false; size = 1; /** a real keyboard or mouse has been used */ keysUsed = false; onAny: () => void = () => {}; onPause: () => void = () => {};
  private st: Stick[]; private b = {} as Record<Btn, HTMLDivElement>; private lab = {} as Record<Btn, HTMLElement>; private R = 58; private held = new Map<number, Btn | 'orbit'>(); private last = new Map<number, [number, number]>(); private keys = new Set<string>(); private rect: { k: Btn; x: number; y: number; r: number }[] = []; private padWas = false; private drag = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; private mice: { k: 0 | 1; x: number; y: number } | null = null;
  constructor(host: HTMLElement) {
    const e = (this.el = document.createElement('div')); e.className = 'pads'; e.innerHTML = ['l', 'r'].map((k, i) => `<div class="stick ${k}"><s></s><i>${svg(FIST, !i)}${svg(HAND, !i)}</i><b>${i ? 'Right hand' : 'Left hand'}</b></div>`).join('') + BTNS.map(k => `<div class="pad ${k}">${svg(ICON[k])}<b>${NAME[k]}</b></div>`).join(''); host.appendChild(e);
    this.st = ['l', 'r'].map(k => { const q = e.querySelector<HTMLDivElement>('.stick.' + k)!; return { el: q, knob: q.querySelector('i')!, pump: q.querySelector('s')!, lab: q.querySelector('b')!, id: -1, hx: 0, hy: 0, sx: 0, sy: 0, tx: 0, ty: 0, kx: 0, ky: 0, hold: 0 }; }); for (const k of BTNS) { this.b[k] = e.querySelector('.pad.' + k)!; this.lab[k] = this.b[k].querySelector('b')!; }
    e.addEventListener('pointerdown', this.pd); e.addEventListener('pointermove', this.pm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, this.pu); e.addEventListener('contextmenu', q => q.preventDefault());
    addEventListener('keydown', q => { if ((q.target as HTMLElement)?.tagName === 'INPUT') return; if (!q.repeat) { this.keys.add(q.code); if (this.on) { this.keysUsed = true; if (q.code === 'Escape' || q.code === 'KeyP') this.onPause(); this.onAny(); } } if (this.on && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(q.code)) q.preventDefault(); }); addEventListener('keyup', q => this.keys.delete(q.code)); addEventListener('blur', () => { this.keys.clear(); this.release(); }); addEventListener('resize', () => this.layout()); this.layout();
  }
  show(on: boolean) { this.on = on; this.el.classList.toggle('on', on); if (!on) this.release(); else this.layout(); }
  /** A stick in each bottom corner. Upright there is room for Jump between them, where either thumb gets to it. On its side it goes above one thumb. */
  layout() {
    const h = innerHeight, w = innerWidth, tall = h > w, cs = getComputedStyle(document.documentElement), inset = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0, side = Math.max(inset('--sr'), inset('--sl')), low = inset('--sb'); this.rect = []; const R = (this.R = Math.max(42, Math.min(64, tall ? w * 0.145 : h * 0.15)) * Math.min(this.size, tall ? 1.08 : 1.25)), s = R * 2.3, y = h - (tall ? Math.max(R * 1.75, R * 1.3 + low + 18) : Math.max(R * 1.6, R * 1.25 + low)), x = tall ? R * 1.32 : Math.max(R * 1.75, side + R * 1.25), f = this.left ? -1 : 1, u = R * 1.36;
    this.st.forEach((q, i) => { q.hx = i ? w - x : x; q.hy = y; Object.assign(q.el.style, { width: s + 'px', height: s + 'px' }); if (q.id < 0) this.rest(q); });
    const at: Record<Btn, [number, number, number]> = tall ? { jump: [w / 2, y + R * 0.2, Math.min(u, w - 2 * x - s - 12)], slide: [w / 2, y - R * 1.15, u * 0.72] } : { jump: [w / 2 + f * (w / 2 - x + R * 0.1), y - R * 2.05, u], slide: [w / 2 + f * (w / 2 - x - R * 1.42), y - R * 1.3, u * 0.72] };
    for (const k of BTNS) { const [cx, cy, q] = at[k], d = Math.max(44, q); this.rect.push({ k, x: cx, y: cy, r: d / 2 }); Object.assign(this.b[k].style, { width: d + 'px', height: d + 'px', left: cx - d / 2 + 'px', top: cy - d / 2 + 'px' }); }
  }
  private rest(q: Stick) { this.put(q, q.hx, q.hy); q.el.classList.remove('live'); q.knob.style.transform = 'translate(-50%,-50%)'; }
  private put(q: Stick, x: number, y: number) { q.sx = x; q.sy = y; q.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
  private hit(x: number, y: number, slack: number): Btn | null { let best: Btn | null = null, bd = 1e9; for (const q of this.rect) { if (this.b[q.k].hidden) continue; const d = Math.hypot(x - q.x, y - q.y) / (q.r * slack); if (d < 1 && d < bd) { bd = d; best = q.k; } } return best; }
  private set(k: Btn, on: boolean) { const was = this.down[k]; this.down[k] = on; if (was !== on) this.b[k].classList.toggle('dn', on); if (on && !was) this.onAny(); }
  private sync() { const v = [...this.held.values()]; for (const k of BTNS) this.set(k, v.includes(k)); }
  private pd = (e: PointerEvent) => {
    if (!this.on) return; e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } const x = e.clientX, y = e.clientY, w = innerWidth, h = innerHeight, b = this.hit(x, y, 1.18); this.onAny();
    if (b) { this.held.set(e.pointerId, b); if (b === 'jump') this.drag = { id: e.pointerId, x, y, dx: 0, dy: 0 }; this.sync(); return; }
    if (e.pointerType === 'mouse') { this.keysUsed = true; this.mice = { k: e.button === 2 ? 1 : 0, x, y }; return; } // on a computer: hold a mouse button and drag, one button for each hand
    const k = x < w * 0.42 ? 0 : x > w * 0.58 ? 1 : -1, q = this.st[k]; if (q && q.id < 0 && y > h * (h > w ? 0.45 : 0.22)) { q.id = e.pointerId; const m = this.R * 1.05; this.put(q, Math.max(m, Math.min(w - m, x)), Math.min(h - this.R * 0.7, y)); q.el.classList.add('live'); this.move(q, x, y); } else { this.held.set(e.pointerId, 'orbit'); this.last.set(e.pointerId, [x, y]); }
  };
  private pm = (e: PointerEvent) => {
    const x = e.clientX, y = e.clientY; if (e.pointerType === 'mouse' && this.mice && !this.held.has(e.pointerId)) { const m = this.mice, q = this.st[m.k], d = Math.hypot(x - m.x, y - m.y), r = Math.min(1, d / 110) / (d || 1); q.tx = (x - m.x) * r; q.ty = (m.y - y) * r; return; }
    const s = this.st.find(q => q.id === e.pointerId); if (s) { this.move(s, x, y); return; } const k = this.held.get(e.pointerId); if (!k) return;
    if (k === 'orbit') { const l = this.last.get(e.pointerId)!; this.orbitX += x - l[0]; this.orbitY += y - l[1]; l[0] = x; l[1] = y; } else if (e.pointerId === this.drag.id) { const q = this.drag, dx = x - q.x, dy = q.y - y, d = Math.hypot(dx, dy), m = d < 12 ? 0 : Math.min(1, d / 46) / d; q.dx = dx * m; q.dy = dy * m; } // the thumb on Jump can aim it
  };
  private pu = (e: PointerEvent) => { if (e.pointerType === 'mouse' && this.mice && !this.held.has(e.pointerId)) { const q = this.st[this.mice.k]; q.tx = q.ty = 0; this.mice = null; return; } const s = this.st.find(q => q.id === e.pointerId); if (s) { s.id = -1; s.tx = s.ty = 0; this.rest(s); return; } if (e.pointerId === this.drag.id) this.drag = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; if (this.held.delete(e.pointerId)) { this.last.delete(e.pointerId); this.sync(); } };
  private move(q: Stick, x: number, y: number) {
    let dx = x - q.sx, dy = y - q.sy, d = Math.hypot(dx, dy); const R = this.R, lim = R * 1.12; if (d > lim) { const k = (d - lim) / d; this.put(q, q.sx + dx * k, q.sy + dy * k); dx = x - q.sx; dy = y - q.sy; d = lim; } // the base trails the thumb, so turning back is always a short move
    const m = Math.min(1, d / R), l = d || 1, g = Math.min(d, R) / l; q.tx = (dx / l) * m; q.ty = (-dy / l) * m; q.knob.style.transform = `translate(calc(-50% + ${(dx * g).toFixed(1)}px),calc(-50% + ${(dy * g).toFixed(1)}px))`;
  }
  release() { this.held.clear(); this.last.clear(); this.mice = null; this.drag = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; for (const q of this.st) { q.id = -1; q.tx = q.ty = q.kx = q.ky = q.hold = 0; this.rest(q); } this.sync(); }
  /** what a button would do right here, or null to put it away */
  hint(k: Btn, t: string | null, hot = false) { const e = this.lab[k], w = t || NAME[k]; if (e.textContent !== w) e.textContent = w; this.b[k].classList.toggle('hot', hot); if (this.b[k].hidden !== (t === null)) this.b[k].hidden = t === null; }
  /** each hand: what its stick does here, whether it is holding on, whether it is over something, and how tired it is from 0 to 1 */
  hand(k: 0 | 1, o: { name: string; grip: boolean; over: boolean; pump: number }) {
    const q = this.st[k], s = o.pump.toFixed(2), c = q.el.classList; if (q.lab.textContent !== o.name) q.lab.textContent = o.name; c.toggle('grip', o.grip); c.toggle('over', o.over); c.toggle('worn', o.pump > 0.8); if (q.pump.dataset.v === s) return; q.pump.dataset.v = s; q.pump.style.setProperty('--k', s); q.pump.style.setProperty('--c', o.pump < 0.55 ? '#ffffff' : o.pump < 0.8 ? '#ffc933' : '#ff3b2b');
  }
  /** Keys have no half way, so the push grows while they are held: tap for a near hold, keep holding for a far one. */
  private digital(q: Stick, x: number, y: number) {
    const m = Math.hypot(x, y), was = Math.hypot(q.kx, q.ky); if (!m) { q.kx = q.ky = q.hold = 0; return; }
    const v = Math.min(1, Math.max(0.45, was + 0.04)), nx = (x / m) * v, ny = (y / m) * v; if (was && Math.abs(x) + Math.abs(y) < this.many(q) && q.hold < 5) { q.hold++; return; } q.hold = 0; q.kx = nx; q.ky = ny; } // one of two keys came up: wait a moment, the other is probably on its way
  private many(q: Stick) { return +(Math.abs(q.kx) > 0.05) + +(Math.abs(q.ky) > 0.05); }
  read(): Press {
    const K = this.keys, key = (a: string, b: string) => +K.has(a) - +K.has(b), [L, R] = this.st, o: Press = { lx: L.tx, ly: L.ty, rx: R.tx, ry: R.ty, jump: this.down.jump || K.has('Space'), slide: this.down.slide || K.has('ShiftLeft') || K.has('ShiftRight') || K.has('KeyC') };
    const p = (navigator.getGamepads?.() ?? []).find(q => q && q.mapping === 'standard'), axes = [key('KeyD', 'KeyA'), key('KeyW', 'KeyS'), key('ArrowRight', 'ArrowLeft'), key('ArrowUp', 'ArrowDown')];
    [L, R].forEach((q, i) => {
      const x = axes[i * 2], y = axes[i * 2 + 1], ax = p ? p.axes[i * 2] : 0, ay = p ? -p.axes[i * 2 + 1] : 0, m = Math.hypot(ax, ay);
      if (p && !x && !y) { const was = Math.hypot(q.kx, q.ky), v = m < 0.18 ? 0 : Math.min(1, (m - 0.1) / 0.85); if (v < was - 0.1 && v > 0 && q.hold < 5) q.hold++; else { q.hold = 0; q.kx = v ? (ax / m) * v : 0; q.ky = v ? (ay / m) * v : 0; } } else this.digital(q, x, y); // a real stick springs back through the middle: that is letting go, not aiming nearer
      if (q.kx || q.ky) { if (i) { o.rx = q.kx; o.ry = q.ky; } else { o.lx = q.kx; o.ly = q.ky; } }
    });
    if (p) { const b = (i: number) => !!p.buttons[i]?.pressed; o.jump ||= [0, 4, 5, 6, 7].some(b); o.slide ||= b(1); const s = b(9); if (s && !this.padWas) this.onPause(); this.padWas = s; }
    if (o.jump && !o.rx && !o.ry && (this.drag.dx || this.drag.dy)) { o.rx = this.drag.dx; o.ry = this.drag.dy; } return o;
  }
}
