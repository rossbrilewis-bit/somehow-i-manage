// A tap answers when the finger lifts. Browsers send "click" some time after that, and on a busy phone they now and then never send it. The games have the same file for their buttons; here rows, names and players on the pitch can be tapped too.
let at: { id: number; x: number; y: number; b: HTMLElement } | null = null, last = -1e4, lx = 0, ly = 0, up = -1e4, slid = -1e4, glides = false;
/** boxes to type in and real links are left to the browser */
const spot = (e: Event) => { const t = e.target as Element | null; return t instanceof HTMLElement && !t.closest('input, select, textarea, label, summary, a[href], [contenteditable]') ? t : null; };
/** a finger that stops a gliding list has pressed nothing. The browser knows that, so while a list has just moved the tap is left to it */
addEventListener('scroll', () => { slid = performance.now(); glides = 'onscrollend' in window; }, true);
addEventListener('scrollend', () => { glides = false; }, true);
const sliding = (t: number) => t - slid < 300 || (glides && t - slid < 2000); // a slow phone tells of the sliding only now and then
addEventListener('pointerdown', e => { last = -1e4; const b = e.pointerType === 'mouse' ? null : spot(e); if (b && sliding(e.timeStamp)) { at = null; return; } at = b ? { id: e.pointerId, x: e.clientX, y: e.clientY, b } : at; }, true);
addEventListener('pointercancel', e => { if (at?.id === e.pointerId) at = null; }, true); // it became a scroll
addEventListener('pointerup', e => { const a = at; if (a?.id !== e.pointerId) return; at = null; if (slid > e.timeStamp - 300 || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14 || !a.b.isConnected) return; last = performance.now(); up = e.timeStamp; lx = e.clientX; ly = e.clientY; /* after every other listener has seen the finger lift */ queueMicrotask(() => a.b.click()); }, true);
/** the browser's own click, if it does come, would press twice, or press whatever has appeared underneath */
addEventListener('click', e => { if (e.isTrusted && (performance.now() - last < 800 || Math.abs(e.timeStamp - up) < 800) /* the press itself may have kept the page busy for longer than that; the click still carries the time the finger lifted */ && Math.hypot(e.clientX - lx, e.clientY - ly) < 24) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
