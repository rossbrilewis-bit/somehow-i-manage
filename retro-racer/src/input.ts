import { noInput, type Input } from './sim/car';
import { approach, clamp } from './sim/util';
import { save } from './career/save';

type Btn = 'gas' | 'brake' | 'hand' | 'boost' | 'left' | 'right';
/** Touch, keyboard, gamepad and tilt, merged into one steering/pedal state. */
export class Controls {
  private keys = new Set<string>(); private ptr = new Map<number, { x: number; y: number; sx: number; kind: 'steer' | 'btn' }>(); private rects: { k: Btn; r: DOMRect; el: HTMLElement }[] = [];
  private el: HTMLElement; private knob: HTMLElement | null = null; private tilt = 0; private kbd = 0; private out = noInput(); down = new Set<Btn>(); onKey: ((k: string) => void) | null = null; active = false; touch = matchMedia('(pointer: coarse)').matches; private padPrev = 0;
  constructor(host: HTMLElement) {
    this.el = document.createElement('div'); this.el.className = 'pads'; host.appendChild(this.el);
    addEventListener('keydown', e => { if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return; const k = e.key.toLowerCase(); if (this.active && (k.startsWith('arrow') || k === ' ')) e.preventDefault(); if (!e.repeat) { this.keys.add(k); if (this.active) this.onKey?.(k); } });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); this.ptr.clear(); });
    const dn = (e: PointerEvent) => { if (!this.active) return; if (e.pointerType !== 'mouse') this.touch = true; const b = this.at(e.clientX, e.clientY); const left = save.settings.swap ? e.clientX > innerWidth / 2 : e.clientX < innerWidth / 2; if (!b && !(left && save.settings.steer === 'slide')) return; e.preventDefault(); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, kind: b ? 'btn' : 'steer' }); this.paint(); };
    this.el.addEventListener('pointerdown', dn); addEventListener('pointermove', e => { const p = this.ptr.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; this.paint(); } }); const up = (e: PointerEvent) => { if (this.ptr.delete(e.pointerId)) this.paint(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); this.el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('deviceorientation', e => { const a = (screen.orientation?.angle ?? 90) as number, b = e.beta ?? 0, g = e.gamma ?? 0; this.tilt = clamp((a === 90 ? b : a === 270 || a === -90 ? -b : g) / 24, -1, 1); }); addEventListener('resize', () => setTimeout(() => this.measure(), 60));
  }
  /** Build the on-screen pedals for this kind of event. */
  layout(kind: 'race' | 'drift' | 'derby' | 'stunt') {
    const s = save.settings, hand = kind !== 'race'; this.el.className = 'pads' + (s.swap ? ' swap' : ''); this.el.innerHTML = `<div class="pl">${s.steer === 'buttons' ? '<b data-k="left" class="ar">&#9664;</b><b data-k="right" class="ar">&#9654;</b>' : s.steer === 'slide' ? '<div class="rail"><i></i><span>&#9664;</span><span>&#9654;</span></div>' : ''}</div><div class="pr"><div class="pu"><b data-k="boost" class="bo">Boost</b>${hand ? `<b data-k="hand" class="hb">Hand<br>brake</b>` : ''}</div><div class="pd"><b data-k="brake" class="br">Brake</b>${s.autoGas ? '' : '<b data-k="gas" class="ga">Gas</b>'}</div></div>`;
    this.knob = this.el.querySelector('.rail i'); this.measure();
  }
  show(on: boolean) { this.active = on; this.el.style.display = on && this.touch ? '' : 'none'; if (!on) { this.ptr.clear(); } else this.measure(); }
  private measure() { this.rects = [...this.el.querySelectorAll<HTMLElement>('[data-k]')].map(el => ({ k: el.dataset.k as Btn, r: el.getBoundingClientRect(), el })); }
  private at(x: number, y: number) { let best: Btn | null = null, bd = 34; for (const q of this.rects) { const dx = Math.max(q.r.left - x, 0, x - q.r.right), dy = Math.max(q.r.top - y, 0, y - q.r.bottom), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = q.k; } } return best; }
  private paint() { this.down.clear(); for (const p of this.ptr.values()) if (p.kind === 'btn') { const b = this.at(p.x, p.y); if (b) this.down.add(b); } for (const q of this.rects) q.el.classList.toggle('on', this.down.has(q.k)); }
  read(dt: number): Input {
    const o = this.out, k = this.keys, s = save.settings; let st = 0, analog = false;
    const kl = k.has('arrowleft') || k.has('a') || this.down.has('left'), kr = k.has('arrowright') || k.has('d') || this.down.has('right');
    this.kbd = approach(this.kbd, (kr ? 1 : 0) - (kl ? 1 : 0), dt * (kl || kr ? 5 : 9)); st = this.kbd;
    for (const p of this.ptr.values()) if (p.kind === 'steer') { const R = Math.min(92, innerWidth * 0.11), dx = p.x - p.sx; if (Math.abs(dx) > R) p.sx = p.x - Math.sign(dx) * R; const v = clamp((p.x - p.sx) / R, -1, 1); st = Math.sign(v) * Math.pow(Math.abs(v), 1.25); analog = true; }
    if (s.steer === 'tilt' && this.touch && !analog && !kl && !kr) st = Math.sign(this.tilt) * Math.max(0, Math.abs(this.tilt) - 0.06);
    if (this.knob) this.knob.style.transform = `translateX(${(st * 42).toFixed(0)}px)`;
    o.gas = k.has('arrowup') || k.has('w') || this.down.has('gas') ? 1 : 0; o.brake = k.has('arrowdown') || k.has('s') || this.down.has('brake') ? 1 : 0; o.hand = k.has(' ') || this.down.has('hand'); o.boost = k.has('shift') || k.has('x') || this.down.has('boost');
    const gp = navigator.getGamepads?.().find(g => g && g.connected); if (gp) { const x = gp.axes[0] ?? 0; if (Math.abs(x) > 0.12) st = Math.sign(x) * Math.pow((Math.abs(x) - 0.12) / 0.88, 1.4); if (gp.buttons[14]?.pressed) st = -1; if (gp.buttons[15]?.pressed) st = 1; o.gas = Math.max(o.gas, gp.buttons[7]?.value ?? 0); o.brake = Math.max(o.brake, gp.buttons[6]?.value ?? 0); o.hand ||= !!gp.buttons[0]?.pressed; o.boost ||= !!(gp.buttons[2]?.pressed || gp.buttons[1]?.pressed); const start = gp.buttons[9]?.pressed ? 1 : 0; if (start && !this.padPrev) this.onKey?.('escape'); this.padPrev = start; }
    if (s.autoGas && o.brake < 0.1) o.gas = 1; if (this.down.has('boost') && !o.brake) o.gas = 1; o.steer = clamp(st, -1, 1); return o;
  }
}
