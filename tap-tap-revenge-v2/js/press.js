// A tap answers when the finger lifts. Straight after a swipe the browser takes the next tap for one that stops the sliding, and never sends "click". The other games have the same rule in src/ui/press.ts.
(function () {
  var at = null, last = -1e4, lx = 0, ly = 0, up = -1e4, slid = -1e4, glides = false;
  /* boxes to type in and real links are left to the browser */
  function spot(e) { var t = e.target; return t && t.closest && !t.closest('input, select, textarea, label, summary, a[href], [contenteditable]') ? t.closest('button, [data-close]') : null; }
  /* a finger that stops a gliding list has pressed nothing. The browser knows that, so while a list has just moved the tap is left to it */
  addEventListener('scroll', function () { slid = performance.now(); glides = 'onscrollend' in window; }, true);
  addEventListener('scrollend', function () { glides = false; }, true);
  function sliding(t) { return t - slid < 300 || (glides && t - slid < 2000); }
  addEventListener('pointerdown', function (e) { last = -1e4; var b = e.pointerType === 'mouse' ? null : spot(e); if (b && sliding(e.timeStamp)) { at = null; return; } at = b ? { id: e.pointerId, x: e.clientX, y: e.clientY, b: b } : at; }, true);
  addEventListener('pointercancel', function (e) { if (at && at.id === e.pointerId) at = null; }, true); /* it became a scroll */
  addEventListener('pointerup', function (e) {
    var a = at; if (!a || a.id !== e.pointerId) return; at = null; if (slid > e.timeStamp - 300 || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14 || !a.b.isConnected) return;
    last = performance.now(); up = e.timeStamp; lx = e.clientX; ly = e.clientY;
    /* after every other listener has seen the finger lift. Drawn shapes have no click() of their own */
    queueMicrotask(function () { if (a.b.click) a.b.click(); else a.b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); });
  }, true);
  /* the browser's own click, if it does come, would press twice, or press whatever has appeared underneath */
  addEventListener('click', function (e) { if (e.isTrusted && (performance.now() - last < 800 || Math.abs(e.timeStamp - up) < 800) && Math.hypot(e.clientX - lx, e.clientY - ly) < 24) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
})();
