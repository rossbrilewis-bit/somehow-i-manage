// Draws the highway, orbs, discs and gauges.
const LANES = { 3: ['#ff3131', '#2fe03a', '#2aa6ff'], 4: ['#ff3131', '#2fe03a', '#2aa6ff', '#ffc91f'], 5: ['#ff3131', '#2fe03a', '#ffc91f', '#2aa6ff', '#e34dff'] };
const GENRE_HUE = { 'Internet famous': 50, 'House & dance': 24, 'Techno & trance': 205, 'Classics remade': 345, 'Games': 265, 'Hip hop & chill': 180, 'House': 24, 'Deep house': 190, 'Tech house': 330, 'Techno': 0, 'Trance': 205, 'Drum & bass': 90, 'UK garage': 285, 'Disco & funk': 45, 'Synthwave': 315, 'Chiptune': 140, 'Hip hop': 35, 'Rock': 8, 'My music': 55 };
const hueOf = s => GENRE_HUE[s.mine ? 'My music' : s.genre] ?? Core.hash(s.genre || '') % 360;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
class Stage {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.sprites = {}; this.sparks = []; this.flash = []; this.down = []; this.word = null; this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas); }
  setup(lanes, hue) { this.lanes = lanes; this.hue = hue; this.sparks = []; this.flash = Array(lanes).fill(-9); this.down = Array(lanes).fill(false); this.word = null; this.lastDt = 0; this.gauge = 0; this.sprites = {}; this.size(); }
  size() {
    const r = this.c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width || !this.lanes) return;
    this.w = r.width; this.h = r.height; this.d = d; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d);
    this.hitY = this.h * (this.demo ? (this.w < 600 ? 0.56 : 0.66) : 0.85); this.topY = this.h * (this.demo ? 0.1 : 0.19); this.bw = Math.min(this.w * 0.94, this.h * 0.68 * (this.lanes > 3 ? 1.12 : 1)); this.sprites = {}; this.paint();
  }
  s(z) { return 1 / (1 + Math.max(-0.12, z) * 8); }
  y(s) { return this.topY + (this.hitY - this.topY) * (s - 1 / 9) / (8 / 9); }
  x(u, s) { return this.w / 2 + (u - 0.5) * this.bw * s; }
  laneAt(px) { return Math.max(0, Math.min(this.lanes - 1, Math.floor(((px - this.w / 2) / this.bw + 0.5) * this.lanes))); }
  paint() { // the still scenery, drawn once per size
    const b = this.back = document.createElement('canvas'); b.width = this.c.width; b.height = this.c.height; const g = b.getContext('2d'), { w, h } = this, H = this.hue; g.scale(this.d, this.d);
    let f = g.createLinearGradient(0, 0, w, h * 0.7); f.addColorStop(0, `hsl(${H + 290} 85% 34%)`); f.addColorStop(0.5, `hsl(${H} 95% 50%)`); f.addColorStop(1, `hsl(${H + 335} 90% 42%)`); g.fillStyle = f; g.fillRect(0, 0, w, h);
    const glow = (x, y, r, c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, w, h); };
    glow(w * 0.02, h * 0.35, h * 0.45, `hsl(${H + 220} 95% 55% / .75)`); glow(w * 0.95, h * 0.25, h * 0.4, `hsl(${H + 18} 100% 62% / .8)`); glow(w / 2, this.topY, h * 0.28, `hsl(${H + 30} 100% 72% / .9)`);
    g.fillStyle = '#ffffff10'; const st = 14; for (let y = 0; y < h; y += st) for (let x = (y / st % 2) * st / 2; x < w; x += st) { g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }
    f = g.createLinearGradient(0, h * 0.6, 0, h); f.addColorStop(0, 'transparent'); f.addColorStop(1, '#0d040fd9'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    const quad = (u0, u1, s0, s1) => { g.beginPath(); g.moveTo(this.x(u0, s0), this.y(s0)); g.lineTo(this.x(u1, s0), this.y(s0)); g.lineTo(this.x(u1, s1), this.y(s1)); g.lineTo(this.x(u0, s1), this.y(s1)); g.closePath(); };
    const far = this.s(1), nr = 1.5;
    quad(-0.09, 1.09, far, nr); f = g.createLinearGradient(0, this.topY, 0, h); f.addColorStop(0, `hsl(${H + 330} 90% 45% / .2)`); f.addColorStop(0.3, '#120416'); f.addColorStop(1, '#050106'); g.fillStyle = f; g.fill();
    quad(0, 1, far, nr); f = g.createLinearGradient(0, this.topY, 0, this.hitY); f.addColorStop(0, `hsl(${H} 90% 40% / .25)`); f.addColorStop(0.45, '#20081f'); f.addColorStop(1, '#0c030d'); g.fillStyle = f; g.fill(); g.save(); g.clip();
    g.fillStyle = `hsl(${H + 320} 80% 60% / .13)`; for (let z = -0.1; z < 1; z += 0.028) for (let i = 0; i < this.lanes * 4; i++) { const s = this.s(z), r = 5 * s; g.beginPath(); g.ellipse(this.x((i + 0.5) / (this.lanes * 4), s), this.y(s), r, r * 0.45, 0, 0, 7); g.fill(); } g.restore();
    g.lineCap = 'round';
    for (let i = 0; i <= this.lanes; i++) { const u = i / this.lanes, edge = i === 0 || i === this.lanes; f = g.createLinearGradient(0, this.topY, 0, this.hitY); f.addColorStop(0, '#fff0'); f.addColorStop(0.25, '#ffffffb0'); f.addColorStop(1, '#fff'); g.fillStyle = f; const t = edge ? 0.009 : 0.005; quad(u - t, u + t, far, nr); g.fill(); }
  }
  orb(col) {
    return this.sprites['o' + col] ||= (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
      g.fillStyle = col; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
      let f = g.createRadialGradient(64, 104, 4, 64, 64, 62); f.addColorStop(0, '#ffffffa0'); f.addColorStop(0.45, '#fff0'); f.addColorStop(0.8, '#0000'); f.addColorStop(1, '#0000008c'); g.fillStyle = f; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
      f = g.createLinearGradient(0, 10, 0, 62); f.addColorStop(0, '#fffffff0'); f.addColorStop(1, '#ffffff12'); g.fillStyle = f; g.beginPath(); g.ellipse(64, 36, 38, 24, 0, 0, 7); g.fill(); return c; })();
  }
  pad(col) {
    return this.sprites['p' + col] ||= (() => { const c = document.createElement('canvas'); c.width = 320; c.height = 320; const g = c.getContext('2d'); g.translate(160, 160);
      let f = g.createRadialGradient(0, 0, 90, 0, 0, 158); f.addColorStop(0, col); f.addColorStop(1, 'transparent'); g.globalAlpha = 0.6; g.fillStyle = f; g.fillRect(-160, -160, 320, 320); g.globalAlpha = 1;
      g.fillStyle = '#0a020b'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.lineWidth = 13; g.strokeStyle = col; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ffffffc0'; g.beginPath(); g.arc(0, 0, 128, 0, 7); g.stroke();
      f = g.createRadialGradient(0, 0, 0, 0, 0, 104); f.addColorStop(0, '#fff'); f.addColorStop(0.22, col); f.addColorStop(1, '#0000'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.fill();
      g.strokeStyle = '#ffffff70'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 66, 0, 7); g.moveTo(-104, 0); g.lineTo(104, 0); g.moveTo(0, -104); g.lineTo(0, 104); g.stroke(); return c; })();
  }
  hit(l, good, t) {
    this.flash[l] = t; if (calm.matches) return; const s = 1, x = this.x((l + 0.5) / this.lanes, s), y = this.hitY, n = good ? 14 : 7;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 90 + Math.random() * 190; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 130, t, l }); }
  }
  say(text, col, t, big) { this.word = { text, col, t, big }; }
  // notes: {t,l,d,s}; o: {look, beats, mult, streak, dt, now}
  draw(t, notes, from, o) {
    const { g, w, h, lanes } = this; if (!w) return; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.drawImage(this.back, 0, 0, w, h);
    const cols = LANES[lanes], far = 1, look = o.look, now = performance.now() / 1000, dt = Math.min(0.05, now - (this.now || now)); this.now = now;
    let pulse = 0;
    for (const b of o.beats || []) {
      const z = (b.t - t) / look; if (z < -0.1) { continue; } if (z > far) break;
      const s = this.s(z), y = this.y(s); g.fillStyle = `rgba(255,255,255,${(b.bar ? 0.34 : 0.13) * Math.min(1, (1 - z) * 2)})`; g.fillRect(this.x(0, s), y - s * (b.bar ? 1.6 : 0.8), this.bw * s, s * (b.bar ? 3.2 : 1.6));
      g.fillStyle = '#ffb13d'; g.globalAlpha = Math.min(1, (1 - z) * 2); for (const u of [-0.05, 1.05]) { g.beginPath(); g.ellipse(this.x(u, s), y, 9 * s, 4.5 * s, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
      if (Math.abs(z * look) < 0.12) pulse = 1 - Math.abs(z * look) / 0.12;
    }
    const lw = this.bw / lanes, r0 = Math.min(lw * 0.33, h * 0.07);
    // discs
    for (let l = 0; l < lanes; l++) { const age = t - this.flash[l], k = (this.down[l] ? 1.08 : 1) + (age >= 0 && age < 0.16 ? 0.14 * (1 - age / 0.16) : 0), R = lw * 0.62 * k, x = this.x((l + 0.5) / lanes, 1); g.globalAlpha = this.down[l] ? 1 : 0.86 + (calm.matches ? 0 : pulse * 0.14); g.drawImage(this.pad(cols[l]), x - R, this.hitY - R * 0.46, R * 2, R * 0.92); g.globalAlpha = 1; }
    // orbs, far ones first
    const vis = []; for (let i = from; i < notes.length && notes[i].t < t + look; i++) if (notes[i].s !== 1) vis.push(notes[i]);
    if (o.held) for (const n of o.held) if (!vis.includes(n)) vis.push(n);
    for (let i = vis.length - 1; i >= 0; i--) {
      const n = vis[i], u = (n.l + 0.5) / lanes, col = cols[n.l], hold = n.s === 3, head = hold ? 0 : (n.t - t) / look, gone = n.s === 2 || n.s === 4;
      if (n.d) {
        const z1 = Math.min(1, (n.t + n.d - t) / look), z0 = n.s === 4 ? Math.max(-0.1, (n.cut - t) / look) : head; if (z1 < -0.1) continue;
        const a = this.s(z0), b = this.s(z1), k = hold ? 0.17 : 0.12; g.fillStyle = col; g.globalAlpha = gone ? 0.22 : hold ? 0.95 : 0.7; g.beginPath(); g.moveTo(this.x(u, a) - lw * k * a, this.y(a)); g.lineTo(this.x(u, b) - lw * k * b, this.y(b)); g.lineTo(this.x(u, b) + lw * k * b, this.y(b)); g.lineTo(this.x(u, a) + lw * k * a, this.y(a)); g.fill();
        g.fillStyle = '#ffffff90'; const m = k * 0.3; g.beginPath(); g.moveTo(this.x(u, a) - lw * m * a, this.y(a)); g.lineTo(this.x(u, b) - lw * m * b, this.y(b)); g.lineTo(this.x(u, b) + lw * m * b, this.y(b)); g.lineTo(this.x(u, a) + lw * m * a, this.y(a)); g.fill(); g.globalAlpha = 1;
      }
      if (n.s === 4 || head < -0.11) continue;
      const s = this.s(head), r = r0 * s * (hold ? 1.12 : 1), x = this.x(u, s), y = this.y(s);
      g.globalAlpha = (gone ? 0.3 : 1) * Math.min(1, (1 - head) * 5); g.fillStyle = '#0007'; g.beginPath(); g.ellipse(x, y + r * 0.35, r * 1.05, r * 0.4, 0, 0, 7); g.fill(); g.drawImage(this.orb(col), x - r, y - r * 1.25, r * 2, r * 2); g.globalAlpha = 1;
    }
    this.sparks = this.sparks.filter(p => t - p.t < 0.5 && t >= p.t);
    for (const p of this.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; const k = 1 - (t - p.t) / 0.5; g.globalAlpha = k; g.fillStyle = cols[p.l]; g.beginPath(); g.arc(p.x, p.y, 5 * k + 1, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (this.demo) return;
    const W = this.word; if (W && t - W.t < 0.7 && t >= W.t) { const a = (t - W.t) / 0.7; g.globalAlpha = 1 - a * a; g.font = `${W.big ? Math.min(84, w * 0.2) : Math.min(44, w * 0.1)}px "Lilita One","Arial Black",sans-serif`; g.textAlign = 'center'; const y = h * (W.big ? 0.44 : 0.55) - (calm.matches ? 0 : a * 18); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#0d040f'; g.strokeText(W.text, w / 2, y); g.fillStyle = W.col; g.fillText(W.text, w / 2, y); g.globalAlpha = 1; }
    this.gauges(o, w, h);
  }
  gauges(o, w, h) {
    const g = this.g, H = Math.min(150, h * 0.2), top = this.topY + 4 - Math.min(30, h * 0.04) , W = 26, tube = x => { g.fillStyle = '#0b030ce6'; g.beginPath(); g.roundRect(x, top, W, H, 13); g.fill(); g.lineWidth = 2; g.strokeStyle = '#ffffffb0'; g.stroke(); };
    const side = Math.max(14, w / 2 - this.bw * 0.62), L = Math.min(side, w * 0.5), Rx = w - L - W; g.textAlign = 'center';
    // multiplier: fills towards the next step
    const T = [0, 10, 25, 50, 100], m = [1, 2, 4, 8, 16].indexOf(o.mult), f = m === 4 ? 1 : (m + (o.streak - T[m]) / (T[m + 1] - T[m])) / 5 + 0.0; this.gauge += (f - this.gauge) * 0.2;
    tube(L); g.save(); g.beginPath(); g.roundRect(L + 3, top + 3, W - 6, H - 6, 10); g.clip(); const y0 = top + H - this.gauge * H, q = g.createLinearGradient(0, top, 0, top + H); q.addColorStop(0, '#fff27a'); q.addColorStop(1, '#ff8a00'); g.fillStyle = q; g.fillRect(L, y0, W, H); g.restore();
    g.font = '700 13px Rubik,sans-serif'; [2, 4, 8, 16].forEach((k, i) => { const y = top + H - H * (i + 1) / 5 + 5; g.fillStyle = o.mult >= k ? '#2a0d00' : '#ffffffa0'; g.fillText(k + 'x', L + W / 2, y); });
    g.fillStyle = '#fff'; g.font = '26px "Lilita One","Arial Black",sans-serif'; g.fillText('x' + o.mult, L + W / 2 + 2, top + H + 28);
    // tap timing: up is early, down is late
    tube(Rx); const cy = top + H / 2; g.strokeStyle = '#ffffff80'; g.beginPath(); g.moveTo(Rx + 4, cy); g.lineTo(Rx + W - 4, cy); g.stroke();
    this.lastDt += ((o.dt || 0) - this.lastDt) * 0.3; const by = cy + this.lastDt / Core.WINDOW * (H / 2 - 13), ok = Math.abs(this.lastDt) < Core.PERFECT; g.drawImage(this.orb(ok ? '#2fe03a' : '#ffc91f'), Rx + 3, by - 10, 20, 20);
    g.fillStyle = '#fff'; g.font = '500 13px Rubik,sans-serif'; g.fillText('Early', Rx + W / 2, top - 6); g.fillText('Late', Rx + W / 2, top + H + 16);
  }
}
