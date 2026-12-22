// Chart editor: record by tapping along, or place orbs on the timeline.
const Editor = (() => {
  const $ = id => document.getElementById(id), view = $('ed-view'), g = view.getContext('2d');
  let song, au, player, chart, t = 0, undo = [], redo = [], dirty = false, raf = 0, drag = null, w = 0, h = 0, rec = {}, api;
  const zoom = () => +$('ed-zoom').value, base = () => h * 0.82, yOf = q => base() - (q - t) * zoom(), tOf = y => t + (base() - y) / zoom();
  const X = () => { const W = Math.min(w - 24, 440); return [(w - W) / 2, W / chart.lanes]; };
  const grid = () => chart.grid.beats || (chart.grid.beats = Core.steady(chart.grid.bpm, chart.grid.offset, au.buffer.duration));
  const beatAt = q => { const b = grid(); let lo = 0, hi = b.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b[m] <= q) lo = m; else hi = m - 1; } return lo; };
  function snap(q) {
    const k = +$('ed-snap').value, b = grid(); if (!k || b.length < 2) return Math.max(0, q);
    const i = Math.min(b.length - 2, beatAt(q)), P = b[i + 1] - b[i]; return Math.max(0, b[i] + Math.round((q - b[i]) / P * k) * P / k);
  }
  const sorted = () => chart.notes.sort((a, b) => a.t - b.t || a.l - b.l);
  function mark() { undo.push(JSON.stringify(chart.notes)); if (undo.length > 200) undo.shift(); redo = []; }
  function changed() { dirty = true; sorted(); buttons(); clearTimeout(changed.t); changed.t = setTimeout(keep, 300); }
  const keep = () => dirty && Store.set('kv', 'draft', pack()).catch(() => {});
  const pack = () => ({ ...chart, name: $('ed-name').value.trim() || 'My chart', grid: { bpm: chart.grid.bpm, offset: chart.grid.offset, beats: chart.grid.live ? chart.grid.beats : undefined, live: chart.grid.live } });
  function buttons() {
    $('ed-undo').disabled = !undo.length; $('ed-redo').disabled = !redo.length; $('ed-clear').disabled = !chart.notes.length;
    $('ed-test').disabled = !chart.notes.length; const H = chart.notes.filter(n => n.d).length;
    $('ed-count').textContent = `${chart.notes.length} orbs, ${H} of them holds`; $('ed-play').textContent = player.on ? 'Pause' : 'Play';
  }
  function put(n) { // one lane never holds two things at once
    const e = n.t + n.d; chart.notes = chart.notes.filter(m => m === n || m.l !== n.l || m.t + m.d < n.t - 0.04 || m.t > e + 0.04); if (!chart.notes.includes(n)) chart.notes.push(n);
  }
  function toggle() {
    if (player.on) { player.stop(); t = Math.max(0, player.time()); for (const l in rec) up(+l, t); } else { player.rate = +$('ed-rate').value; if (t > au.buffer.duration - 0.2) t = 0; player.start(t, 0.15); }
    buttons();
  }
  function seek(q) { const on = player.on; if (on) toggle(); t = Math.max(0, Math.min(au.buffer.duration, q)); player.at = t; if (on) toggle(); }
  const heard = ev => player.time() - api.offset() - Math.max(0, performance.now() - ev.timeStamp) / 1000 * player.rate;
  function downAt(l, q) { mark(); const n = { t: snap(q), l, d: 0 }; put(n); rec[l] = { n, q }; Sound.tap(); changed(); }
  function up(l, q) { const r = rec[l]; if (!r) return; delete rec[l]; if (q - r.q > 0.28) { r.n.d = Math.max(0, snap(q) - r.n.t); if (r.n.d < 0.2) r.n.d = 0; put(r.n); changed(); } }
  function draw() {
    raf = requestAnimationFrame(draw); const d = Math.min(2, devicePixelRatio || 1), r = view.getBoundingClientRect();
    if (Math.abs(r.width - w) > 0.5 || Math.abs(r.height - h) > 0.5 || !view.width) { w = r.width; h = r.height; view.width = w * d; view.height = h * d; }
    if (player.on) { t = Math.max(0, player.time() - api.offset()); if (t >= au.buffer.duration - 0.05) toggle(); }
    if (document.activeElement !== $('ed-seek') || player.on) $('ed-seek').value = t / au.buffer.duration * 1000;
    $('ed-pos').textContent = clock(t) + ' / ' + clock(au.buffer.duration);
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0d040f'; g.fillRect(0, 0, w, h);
    const [x0, lw] = X(), W = lw * chart.lanes, cols = LANES[chart.lanes], b = grid(), k = +$('ed-snap').value || 1, end = tOf(0);
    for (let l = 0; l < chart.lanes; l++) { g.fillStyle = l % 2 ? '#200b23' : '#1b0a1e'; g.fillRect(x0 + l * lw, 0, lw, h); }
    g.font = '13px Rubik,sans-serif'; g.textAlign = 'right';
    for (let i = Math.max(0, beatAt(tOf(h)) - 1); i < b.length && b[i] < end; i++) {
      const P = (b[i + 1] ?? b[i] + 60 / chart.grid.bpm) - b[i];
      for (let j = 0; j < k; j++) { const y = yOf(b[i] + P * j / k), bar = !j && (i - (chart.bar || 0) + 400) % 4 === 0; g.fillStyle = bar ? '#ffffff90' : j ? '#ffffff1c' : '#ffffff45'; g.fillRect(x0, y - 0.5, W, bar ? 2 : 1); if (bar && x0 > 30) { g.fillText(String(Math.floor((i - (chart.bar || 0)) / 4) + 1), x0 - 8, y + 4); } }
    }
    for (const n of chart.notes) {
      if (n.t + n.d < tOf(h) - 0.2 || n.t > end + 0.2) continue; const x = x0 + (n.l + 0.5) * lw, y = yOf(n.t), R = Math.min(20, lw * 0.32);
      if (n.d) { g.fillStyle = cols[n.l]; g.globalAlpha = 0.6; g.beginPath(); g.roundRect(x - R * 0.5, yOf(n.t + n.d), R, n.d * zoom(), R * 0.5); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = cols[n.l]; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = '#ffffffb0'; g.beginPath(); g.ellipse(x, y - R * 0.42, R * 0.55, R * 0.32, 0, 0, 7); g.fill();
    }
    g.fillStyle = '#ff7a1a'; g.fillRect(x0 - 8, base() - 1.5, W + 16, 3);
    for (let l = 0; l < chart.lanes; l++) { g.strokeStyle = cols[l]; g.lineWidth = rec[l] ? 8 : 3; g.beginPath(); g.arc(x0 + (l + 0.5) * lw, base(), Math.min(26, lw * 0.4), 0, 7); g.stroke(); }
  }
  const at = e => { const r = view.getBoundingClientRect(), [x0, lw] = X(), x = e.clientX - r.left; const l = Math.floor((x - x0) / lw); return { l, y: e.clientY - r.top, in: l >= 0 && l < chart.lanes }; };
  const points = {};
  view.addEventListener('pointerdown', e => {
    e.preventDefault(); const p = at(e); if (!p.in) return; try { view.setPointerCapture(e.pointerId); } catch (x) {}
    if (player.on) { points[e.pointerId] = p.l; downAt(p.l, heard(e)); return; }
    const q = tOf(p.y), R = 22 / zoom(), old = chart.notes.find(n => n.l === p.l && q > n.t - R && q < n.t + n.d + R);
    mark(); if (old) { chart.notes = chart.notes.filter(n => n !== old); changed(); return; }
    const s = snap(q); if (s > au.buffer.duration - 0.1) { undo.pop(); return; } const n = { t: s, l: p.l, d: 0 }; put(n); drag = { n, id: e.pointerId, y: p.y }; Sound.tap(); changed();
  });
  view.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const p = at(e); drag.n.d = drag.y - p.y > 14 ? Math.max(0, snap(tOf(p.y)) - drag.n.t) : 0; if (drag.n.d < 0.1) drag.n.d = 0; });
  const lift = e => { if (drag && drag.id === e.pointerId) { if (drag.n.d) { put(drag.n); changed(); } drag = null; } if (e.pointerId in points) { up(points[e.pointerId], heard(e)); delete points[e.pointerId]; } };
  view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
  view.addEventListener('wheel', e => { e.preventDefault(); if (!player.on) seek(t - e.deltaY / zoom()); }, { passive: false });
  const step = n => { const b = grid(), i = beatAt(t + 0.02); seek(b[Math.max(0, Math.min(b.length - 1, i + n))] || 0); };
  const swap = (a, b) => { if (!a.length) return; b.push(JSON.stringify(chart.notes)); chart.notes = JSON.parse(a.pop()); changed(); };
  $('ed-play').onclick = toggle; $('ed-prev').onclick = () => step(-4); $('ed-next').onclick = () => step(4);
  $('ed-seek').oninput = e => seek(e.target.value / 1000 * au.buffer.duration);
  $('ed-undo').onclick = () => swap(undo, redo); $('ed-redo').onclick = () => swap(redo, undo);
  $('ed-clear').onclick = () => { mark(); chart.notes = []; changed(); };
  $('ed-rate').onchange = () => { if (player.on) { toggle(); toggle(); } };
  $('ed-name').oninput = () => { dirty = true; changed(); };
  $('ed-lanes').onchange = e => { const n = +e.target.value; mark(); undo = []; redo = []; chart.lanes = n; const old = chart.notes; chart.notes = []; for (const m of old) { m.l = Math.min(m.l, n - 1); put(m); } changed(); };
  const regrid = () => { const b = +$('ed-bpm').value, o = +$('ed-off').value / 1000; if (!(b >= 40 && b <= 260) || !(o >= 0)) return; chart.grid = { bpm: b, offset: o }; chart.bar = 0; changed(); };
  $('ed-bpm').onchange = regrid; $('ed-off').onchange = regrid;
  $('ed-auto').innerHTML = Object.entries(Core.DIFFS).map(([k, d]) => `<option value="${k}">${d.name}</option>`).join('');
  $('ed-fill').onclick = () => { mark(); const A = { ...au.A, beats: grid(), bar: chart.bar || 0 }, c = Core.autoChart(A, $('ed-auto').value, Core.hash(song.id)); if (c.lanes !== chart.lanes) { undo = []; redo = []; chart.lanes = c.lanes; $('ed-lanes').value = c.lanes; } chart.notes = c.notes; changed(); };
  $('ed-back').onclick = () => { close(); api.exit(song); };
  $('ed-save').onclick = async () => { chart.name = $('ed-name').value.trim() || 'My chart'; await api.save(pack()); clearTimeout(changed.t); dirty = false; Store.del('kv', 'draft').catch(() => {}); };
  $('ed-test').onclick = () => { keep(); const c = pack(), pos = t; close(); api.test(song, c, pos); };
  addEventListener('keydown', e => {
    if ($('editor').hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? swap(redo, undo) : swap(undo, redo); return; }
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { toggle(); return; }
    const l = api.lane(e, chart.lanes); if (l < 0) return; if (!player.on) return; e.preventDefault(); downAt(l, heard(e));
  });
  addEventListener('keyup', e => { if ($('editor').hidden || !player || !player.on) return; const l = api.lane(e, chart.lanes); if (l >= 0) up(l, heard(e)); });
  function close() { if (player && player.on) toggle(); cancelAnimationFrame(raf); clearTimeout(changed.t); keep(); $('editor').hidden = true; }
  function open(s, a, c, pos) {
    song = s; au = a; player = new Sound.Player(a.buffer); t = pos || 0; player.at = t; undo = []; redo = []; rec = {}; drag = null; dirty = !!c.unsaved;
    chart = { ...c, notes: c.notes.map(n => ({ ...n })), grid: c.grid ? { ...c.grid } : { bpm: a.A.bpm, offset: a.A.offset, beats: [...a.A.beats], live: !a.A.steady }, bar: c.bar ?? a.A.bar }; delete chart.unsaved;
    $('ed-name').value = c.name; $('ed-lanes').value = c.lanes; $('ed-bpm').value = chart.grid.bpm; $('ed-off').value = Math.round(chart.grid.offset * 1000); $('editor').hidden = false; w = 0; buttons(); cancelAnimationFrame(raf); draw();
  }
  const clock = q => Math.floor(q / 60) + ':' + String(Math.floor(q % 60)).padStart(2, '0');
  return { open, close, use: a => { api = a; }, pause: () => { if (player && player.on && !$('editor').hidden) toggle(); } };
})();
