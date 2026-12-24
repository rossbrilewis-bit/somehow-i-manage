// Thumbs, keys, mouse and pads all end up as a stick, a look and four buttons. Left thumb runs; anywhere on the right turns the head,
// and a thumb that is already holding a button still aims by sliding.
export type Btn = 'throw' | 'catch' | 'dodge' | 'jump';
export const BTNS: Btn[] = ['throw', 'catch', 'dodge', 'jump'];
const ICON: Record<Btn, string> = {
  throw: '<circle cx="16.5" cy="7.500" r="4.200" /><path d="M3 20l6.500-6.500M3 14.500l4-4M8.500 21l4-4" />', catch: '<path d="M4.500 9v5.500C4.500 18.500 7.800 21 12 21s7.500-2.500 7.500-6.500V9M4.500 9c0-1.500 2.200-1.500 2.500 0l.7 4M19.500 9c0-1.500-2.200-1.500-2.500 0l-.7 4" /><circle cx="12" cy="6.200" r="3.300" />', dodge: '<path d="M10 5l-6 7 6 7M20 5l-6 7 6 7" />', jump: '<path d="M12 20V6M6 11l6-6 6 6" />',
};
/** right and bottom offsets of each button's middle, in units of one button width */
const SPOT: Record<Btn, [number, number, number]> = { throw: [0.86, 1.02, 1.42], catch: [2.2, 0.72, 1.06], dodge: [2.08, 1.96, 1], jump: [0.7, 2.36, 0.82] };
export class Controls {
  down: Record<Btn, boolean> = { throw: false, catch: false, dodge: false, jump: false }; /** how far the look has been dragged since it was last read, in screen points */ lookX = 0; lookY = 0; el: HTMLDivElement; on = false; left = false; size = 1; mouse = false; onAny: () => void = () => {}; onPause: () => void = () => {};
  private base!: HTMLDivElement; private knob!: HTMLDivElement; private b = {} as Record<Btn, HTMLDivElement>; private lab = {} as Record<Btn, HTMLElement>; private ring!: HTMLElement; private stick = -1; private sx = 0; private sy = 0; private R = 58; private held = new Map<number, Btn | 'look'>(); private last = new Map<number, [number, number, number]>(); private keys = new Set<string>(); private mb = new Set<number>(); private tx = 0; private ty = 0; private rect: { k: Btn; x: number; y: number; r: number }[] = []; private padWas = false; private drift = 0;
  constructor(host: HTMLElement) {
    const e = (this.el = document.createElement('div')); e.className = 'pads'; e.innerHTML = '<div class="stick"><i></i></div>' + BTNS.map(k => `<div class="pad ${k}"><s></s><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg><b>${k}</b></div>`).join(''); host.appendChild(e);
    this.base = e.querySelector('.stick')!; this.knob = e.querySelector('.stick i')!; for (const k of BTNS) { this.b[k] = e.querySelector('.' + k)!; this.lab[k] = this.b[k].querySelector('b')!; } this.ring = this.b.dodge.querySelector('s')!;
    e.addEventListener('pointerdown', this.pd); e.addEventListener('pointermove', this.pm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(n, this.pu); e.addEventListener('contextmenu', q => q.preventDefault());
    addEventListener('keydown', q => { if ((q.target as HTMLElement)?.tagName === 'INPUT') return; if (!q.repeat) { this.keys.add(q.code); if (this.on) { if (q.code === 'Escape' || q.code === 'KeyP') this.onPause(); this.onAny(); } } if (this.on && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(q.code)) q.preventDefault(); }); addEventListener('keyup', q => this.keys.delete(q.code)); addEventListener('blur', () => { this.keys.clear(); this.mb.clear(); this.release(); }); addEventListener('resize', () => this.layout());
    document.addEventListener('mousemove', q => { if (document.pointerLockElement === this.el) { this.lookX += q.movementX * 0.42; this.lookY += q.movementY * 0.42; } }); document.addEventListener('mousedown', q => { if (document.pointerLockElement === this.el) this.mb.add(q.button); }); document.addEventListener('mouseup', q => this.mb.delete(q.button)); document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === this.el; if (this.mouse && !l && this.on) this.onPause(); this.mouse = l; this.el.classList.toggle('mouse', l); }); this.layout();
  }
  show(on: boolean) { this.on = on; this.el.classList.toggle('on', on); if (!on) { this.release(); if (this.mouse) { this.mouse = false; document.exitPointerLock?.(); } } else this.layout(); }
  /** the arc of buttons under the right thumb (or the left one) */
  layout() {
    const h = innerHeight, w = innerWidth, u = Math.max(50, Math.min(80, h * 0.17)) * this.size, cs = getComputedStyle(document.documentElement), inset = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0, pr = Math.max(12, inset('--sr'), inset('--sl')), pb = Math.max(8, inset('--sb')); this.rect = []; this.R = Math.max(44, Math.min(66, h * 0.15)) * this.size;
    for (const k of BTNS) { const [r, b, s] = SPOT[k], d = u * s, cx = r * u + pr, cy = h - b * u - pb, x = this.left ? cx : w - cx; this.rect.push({ k, x, y: cy, r: d / 2 }); Object.assign(this.b[k].style, { width: d + 'px', height: d + 'px', left: x - d / 2 + 'px', top: cy - d / 2 + 'px' }); }
    const s = this.R * 2.3; Object.assign(this.base.style, { width: s + 'px', height: s + 'px' }); this.rest();
  }
  private rest() { const h = innerHeight, x = this.left ? innerWidth - this.R * 2.3 : this.R * 2.3; this.put(x, h - this.R * 1.95); this.base.classList.remove('live'); this.knob.style.transform = 'translate(-50%,-50%)'; }
  private put(x: number, y: number) { this.sx = x; this.sy = y; this.base.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  private hit(x: number, y: number, slack: number): Btn | null { let best: Btn | null = null, bd = 1e9; for (const q of this.rect) { const d = Math.hypot(x - q.x, y - q.y) / (q.r * slack); if (d < 1 && d < bd) { bd = d; best = q.k; } } return best; }
  private set(k: Btn, on: boolean) { const was = this.down[k]; this.down[k] = on; if (was !== on) this.b[k].classList.toggle('dn', on); }
  private sync() { for (const k of BTNS) this.set(k, [...this.held.values()].includes(k)); }
  private pd = (e: PointerEvent) => {
    if (!this.on) return; e.preventDefault(); this.onAny(); if (e.pointerType === 'mouse') { if (!this.mouse) { try { void (this.el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => 0); } catch { /* not here */ } } if (this.mouse) return; } try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } const x = e.clientX, y = e.clientY, b = this.hit(x, y, 1.22), side = this.left ? x > innerWidth * 0.58 : x < innerWidth * 0.42;
    if (b) { this.held.set(e.pointerId, b); this.last.set(e.pointerId, [x, y, 0]); this.sync(); } else if (side && this.stick < 0) { this.stick = e.pointerId; const m = this.R * 1.05; this.put(Math.max(m, Math.min(innerWidth - m, x)), Math.min(innerHeight - this.R * 0.7, y)); this.base.classList.add('live'); this.move(x, y); } else { this.held.set(e.pointerId, 'look'); this.last.set(e.pointerId, [x, y, 99]); }
  };
  private pm = (e: PointerEvent) => {
    if (e.pointerId === this.stick) { this.move(e.clientX, e.clientY); return; } const l = this.last.get(e.pointerId); if (!l) return; const dx = e.clientX - l[0], dy = e.clientY - l[1]; l[0] = e.clientX; l[1] = e.clientY; l[2] += Math.hypot(dx, dy); if (l[2] > 9) { this.lookX += dx; this.lookY += dy; } // a press is allowed to wobble a little before it starts to aim
  };
  private pu = (e: PointerEvent) => { if (e.pointerId === this.stick) { this.stick = -1; this.tx = this.ty = 0; this.rest(); return; } if (this.held.delete(e.pointerId)) { this.last.delete(e.pointerId); this.sync(); } };
  private move(x: number, y: number) {
    let dx = x - this.sx, dy = y - this.sy, d = Math.hypot(dx, dy); const R = this.R, lim = R * 1.12; if (d > lim) { const k = (d - lim) / d; this.put(this.sx + dx * k, this.sy + dy * k); dx = x - this.sx; dy = y - this.sy; d = lim; } // the base trails the thumb, so turning back is always a short move
    const m = Math.min(1, d / R), l = d || 1; this.tx = (dx / l) * m; this.ty = (-dy / l) * m; this.knob.style.transform = `translate(calc(-50% + ${(dx / l) * Math.min(d, R)}px),calc(-50% + ${(dy / l) * Math.min(d, R)}px))`; this.knob.parentElement!.classList.toggle('run', m > 0.8);
  }
  release() { this.held.clear(); this.last.clear(); this.stick = -1; this.tx = this.ty = 0; this.lookX = this.lookY = 0; this.sync(); this.rest(); }
  /** what a button would do right now */
  hint(k: Btn, t: string, hot: boolean) { const e = this.lab[k]; if (e.textContent !== t) e.textContent = t; this.b[k].classList.toggle('hot', hot); }
  /** 0 = ready */
  cool(k: number) { this.ring.style.setProperty('--k', (1 - k).toFixed(3)); this.b.dodge.classList.toggle('wait', k > 0.01); }
  off(k: Btn, on: boolean) { this.b[k].classList.toggle('off', on); }
  read(dt: number) {
    const K = this.keys, M = this.mb; let x = this.tx, y = this.ty; const kx = +(K.has('KeyD') || K.has('ArrowRight')) - +(K.has('KeyA') || K.has('ArrowLeft')), ky = +(K.has('KeyW') || K.has('ArrowUp')) - +(K.has('KeyS') || K.has('ArrowDown')); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    const o = { throw: this.down.throw || M.has(0) || K.has('KeyJ'), catch: this.down.catch || M.has(2) || K.has('KeyE') || K.has('KeyK'), dodge: this.down.dodge || K.has('ShiftLeft') || K.has('KeyL'), jump: this.down.jump || K.has('Space') }; const kl = +K.has('Period') - +K.has('Comma'); if (kl) this.lookX += kl * dt * 420;
    const p = (navigator.getGamepads?.() ?? []).find(q => q && q.mapping === 'standard'); if (p) { const ax = p.axes[0], ay = -p.axes[1], m = Math.hypot(ax, ay); if (m > 0.15) { const k = Math.min(1, (m - 0.12) / 0.83) / m; x = ax * k; y = ay * k; } const rx = p.axes[2], ry = p.axes[3], q = Math.hypot(rx, ry); this.drift = q > 0.92 ? Math.min(1, this.drift + dt * 2) : 0; if (q > 0.12) { const k = q * (330 + this.drift * 260) * dt; this.lookX += rx * k; this.lookY += ry * k * 0.8; } const b = (i: number) => !!p.buttons[i]?.pressed; o.throw ||= b(7) || b(5); o.catch ||= b(6) || b(4); o.dodge ||= b(1) || b(2); o.jump ||= b(0); const s = b(9); if (s && !this.padWas) this.onPause(); this.padWas = s; }
    return { x, y, ...o };
  }
}
