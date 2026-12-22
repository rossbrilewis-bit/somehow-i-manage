// Pure game logic: audio analysis, automatic charts, and scoring. No DOM, so it also runs in a worker and in Node.
(function (root) {
  const DIFFS = {
    easy:   { name: 'Easy',   lanes: 3, div: 1, nps: 1.4, chord: 0,    hold: 0.22 },
    medium: { name: 'Medium', lanes: 3, div: 2, nps: 2.3, chord: 0.04, hold: 0.18 },
    hard:   { name: 'Hard',   lanes: 3, div: 4, nps: 3.8, chord: 0.12, hold: 0.14 },
    expert: { name: 'Expert', lanes: 4, div: 4, nps: 5.8, chord: 0.18, hold: 0.10 }
  };
  const TIERS = [[100, 16], [50, 8], [25, 4], [10, 2], [0, 1]];
  const PERFECT = 0.035, GREAT = 0.08, WINDOW = 0.135;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // ---------- audio analysis ----------
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, step = n / len;
      for (let k = 0; k < half; k++) {
        const wr = COS[k * step], wi = -SIN[k * step];
        for (let i = k; i < n; i += len) {
          const b = i + half;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[i] - xr; im[b] = im[i] - xi; re[i] += xr; im[i] += xi;
        }
      }
    }
  }
  const N = 1024, HOP = 256;
  const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), HANN = new Float64Array(N);
  for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) HANN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);

  function sharpen(a, w) { // take away the local average so quiet and loud parts count alike
    const n = a.length, out = new Float32Array(n), sum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + a[i];
    for (let i = 0; i < n; i++) {
      const lo = Math.max(0, i - w), hi = Math.min(n, i + w + 1);
      out[i] = Math.max(0, a[i] - (sum[hi] - sum[lo]) / (hi - lo));
    }
    let m = 0; for (let i = 0; i < n; i++) m += out[i];
    m = m / n || 1;
    for (let i = 0; i < n; i++) out[i] = Math.min(12, out[i] / m);
    return out;
  }

  // x: mono samples. hint: {bpm, offset} when the tempo is already known.
  function analyse(x, sr, hint) {
    const dec = Math.max(1, Math.round(sr / 22050)), fs = sr / dec, len = Math.floor(x.length / dec);
    const s = new Float32Array(len);
    for (let i = 0; i < len; i++) { let v = 0; for (let k = 0; k < dec; k++) v += x[i * dec + k]; s[i] = v / dec; }
    const frames = Math.max(2, Math.floor((len - N) / HOP)), fps = fs / HOP, bin = fs / N;
    const low = new Float32Array(frames), mid = new Float32Array(frames), high = new Float32Array(frames);
    const cen = new Float32Array(frames), rms = new Float32Array(frames);
    const re = new Float64Array(N), im = new Float64Array(N);
    let prev = new Float32Array(N / 2), cur = new Float32Array(N / 2);
    const bl = Math.ceil(160 / bin), bm = Math.ceil(2500 / bin);
    const frame = (f, a, b) => {
      let lo = 0, mi = 0, hi = 0, cs = 0, ct = 0;
      for (let k = 1; k < N / 2; k++) {
        // two real frames share one complex transform; split them here
        const r1 = re[k], i1 = im[k], r2 = re[N - k], i2 = im[N - k];
        const pr = a ? (r1 + r2) / 2 : (i1 + i2) / 2, pi = a ? (i1 - i2) / 2 : (r2 - r1) / 2;
        const m = Math.log1p(20 * Math.sqrt(pr * pr + pi * pi));
        cur[k] = m;
        const d = m - prev[k];
        if (d > 0) {
          if (k < bl) lo += d; else if (k < bm) mi += d; else hi += d;
          const w = d / k; cs += Math.log2(k) * w; ct += w;
        }
      }
      low[f] = lo; mid[f] = mi; high[f] = hi; cen[f] = ct ? cs / ct : 0;
      const t = prev; prev = cur; cur = t;
      let e = 0; for (let i = b; i < b + HOP; i++) e += s[i] * s[i];
      rms[f] = Math.sqrt(e / HOP);
    };
    for (let f = 0; f < frames; f += 2) {
      const p = f * HOP, q = p + HOP;
      for (let i = 0; i < N; i++) { re[i] = s[p + i] * HANN[i]; im[i] = (s[q + i] || 0) * HANN[i]; }
      fft(re, im);
      frame(f, true, p + N / 2);
      if (f + 1 < frames) frame(f + 1, false, q + N / 2);
    }
    const w = Math.round(fps * 0.4), L = sharpen(low, w), M = sharpen(mid, w), H = sharpen(high, w);
    const env = new Float32Array(frames), onset = new Float32Array(frames);
    for (let i = 0; i < frames; i++) { env[i] = L[i] * 1.5 + M[i] * 0.8 + H[i] * 0.3; onset[i] = L[i] + M[i] + H[i] * 0.7; }
    // A hit shows up in the flux about this long after the frame's first sample.
    const t0 = (N * 0.66) / fs;
    const A = { fps, t0, frames, onset, low: L, cen, rms, dur: x.length / sr };
    const at = (arr, t) => { const p = (t - t0) * fps, i = Math.floor(p); return i < 0 || i + 1 >= frames ? 0 : arr[i] + (arr[i + 1] - arr[i]) * (p - i); };
    const comb = (bpm, ph) => { const P = 60 / bpm; let v = 0, n = 0; for (let t = ph; t < A.dur; t += P) { v += at(env, t); n++; } return v / n; };
    const bestPhase = (bpm, from, to, step) => { let b = -1, bp = from; for (let p = from; p < to; p += step) { const v = comb(bpm, p); if (v > b) { b = v; bp = p; } } return [b, bp]; };

    let bpm, offset, beats = null;
    if (hint && hint.bpm) { bpm = hint.bpm; offset = hint.offset || 0; }
    else {
      const ac = lag => { const i0 = Math.floor(lag), fr = lag - i0; let v = 0; const n = frames - i0 - 1; if (n <= 0) return 0; for (let i = 0; i < n; i += 1) v += env[i] * (env[i + i0] * (1 - fr) + env[i + i0 + 1] * fr); return v / n; };
      let best = -1; bpm = 120;
      for (let b = 70; b <= 180; b += 0.5) {
        const lag = 60 / b * fps;
        const v = (ac(lag) + 0.6 * ac(lag * 2) + 0.4 * ac(lag * 4)) * Math.exp(-0.5 * (Math.log2(b / 124) / 0.7) ** 2);
        if (v > best) { best = v; bpm = b; }
      }
      // syncopated drums can suggest 2/3 or 4/3 of the real tempo; the real one also fills its own eighth-note grid
      const fills = b => { let v = 0; for (let q = b * 0.975; q <= b * 1.025; q += b * 0.0004) { const P = 60 / q; for (let p = 0; p < P / 2; p += 0.014) { let u = 0, n = 0; for (let t = 4 + p; t < Math.min(A.dur, 40); t += P / 2) { u += at(env, t); n++; } if (u / n > v) v = u / n; } } return v; };
      const guess = bpm; best = fills(guess) * 1.12;
      for (const r of [2 / 3, 3 / 4, 4 / 3, 3 / 2]) { const b = guess * r; if (b < 68 || b > 182) continue; const v = fills(b); if (v > best) { best = v; bpm = b; } }
      // follow the beat even if the tempo drifts (dynamic programming)
      const P = 60 / bpm * fps, score = new Float32Array(frames), back = new Int32Array(frames).fill(-1);
      for (let i = 0; i < frames; i++) {
        let bv = 0, bi = -1;
        for (let j = Math.max(0, Math.round(i - 1.6 * P)); j <= i - 0.6 * P; j++) {
          const v = score[j] - 300 * Math.log((i - j) / P) ** 2;
          if (v > bv) { bv = v; bi = j; }
        }
        score[i] = env[i] + bv; back[i] = bi;
      }
      let e = frames - 1; for (let i = Math.max(0, Math.floor(frames - 1.5 * P)); i < frames; i++) if (score[i] > score[e]) e = i;
      const trk = []; for (let i = e; i >= 0; i = back[i]) trk.push(i / fps + t0);
      trk.reverse();
      
      // most produced music has a fixed tempo: look for it closely
      let fb = -1, fo = 0, base = bpm;
      const tryB = (b, step) => { const [v, p] = bestPhase(b, 0, 60 / b, step); if (v > fb) { fb = v; bpm = b; fo = p; } };
      for (let b = base - 2.6; b <= base + 2.6; b += 0.02) tryB(b, 0.012);
      base = bpm; for (let b = base - 0.03; b <= base + 0.03; b += 0.003) tryB(b, 0.006);
      const r = Math.round(bpm); const [rv, rp] = bestPhase(r, 0, 60 / r, 0.004);
      if (rv > fb * 0.985) { bpm = r; fo = rp; fb = rv; }
      offset = fo;
      // does that fixed beat stay in step from one section to the next? if not, it is a live performance: keep the tracked beats
      const P2 = 30 / bpm; let ok = 0, all = 0;
      for (let a = 0; a + 12 < A.dur; a += 12) {
        let bv = 0, bp = 0; for (let p = 0; p < P2; p += 0.008) { let v = 0; for (let t = fo + Math.ceil((a - fo) / P2) * P2 + p; t < a + 12; t += P2) v += at(env, t); if (v > bv) { bv = v; bp = p; } }
        if (bv) { all++; if (Math.min(bp, P2 - bp) < 0.045) ok++; }
      }
      if (ok < all * 0.6 && trk.length > 8) {
        beats = trk; const gaps = trk.slice(1).map((t, i) => t - trk[i]).sort((a, b) => a - b);
        bpm = Math.round(600 / gaps[gaps.length >> 1]) / 10;
      }
    }
    if (!beats) beats = steady(bpm, offset, A.dur);
    // the bar starts on whichever beat has the heaviest low end
    let bar = 0;
    if (!hint || !hint.bpm) {
      const sum = [0, 0, 0, 0]; beats.forEach((t, i) => sum[i % 4] += at(L, t) + at(M, t) * 0.5);
      bar = sum.indexOf(Math.max(...sum));
    }
    A.bpm = Math.round(bpm * 1000) / 1000; A.offset = offset || beats[0] || 0; A.beats = beats; A.bar = bar; A.steady = !!(hint && hint.bpm) || Math.abs((beats[1] - beats[0]) - 60 / bpm) < 1e-6;
    return A;
  }
  function steady(bpm, offset, dur) {
    const P = 60 / bpm, out = []; let t = offset % P; if (t < -1e-9) t += P;
    for (let i = 0; t + i * P < dur; i++) out.push(t + i * P);
    return out;
  }

  // ---------- automatic charts ----------
  function autoChart(A, diff, seed) {
    const D = DIFFS[diff], R = rng(hash(diff) ^ (seed || 1)), beats = A.beats, slots = [];
    const near = t => {
      const c = Math.round((t - A.t0) * A.fps), w = Math.max(1, Math.round(A.fps * 0.03)); let v = 0, k = Math.min(A.frames - 1, Math.max(0, c));
      for (let i = Math.max(0, c - w); i <= Math.min(A.frames - 1, c + w); i++) if (A.onset[i] > v) { v = A.onset[i]; k = i; }
      return [v, k];
    };
    for (let i = 0; i + 1 < beats.length; i++) for (let j = 0; j < D.div; j++) {
      const P = beats[i + 1] - beats[i], t = beats[i] + P * j / D.div;
      if (t < 0.6 || t > A.dur - 0.6) continue;
      const [v, k] = near(t), wt = j === 0 ? 1.35 : j * 2 === D.div ? 1.1 : 0.72;
      slots.push({ t, v: v * wt, raw: v, cen: A.cen[k], rms: A.rms[k], beat: i, sub: j, P });
    }
    if (!slots.length) return { lanes: D.lanes, notes: [] };
    const srt = slots.map(s => s.rms).sort((a, b) => a - b), loud = srt[Math.floor(srt.length * 0.7)] || 1e-6;
    let picks = [];
    for (let i = 0; i < slots.length;) { // work in four-bar phrases so quiet parts get fewer notes
      const ph = Math.floor((slots[i].beat - A.bar) / 16); let j = i; while (j < slots.length && Math.floor((slots[j].beat - A.bar) / 16) === ph) j++;
      const g = slots.slice(i, j), secs = g[g.length - 1].t - g[0].t + g[0].P / D.div;
      const energy = Math.min(1.15, Math.max(0.35, g.reduce((a, s) => a + s.rms, 0) / g.length / loud));
      const want = Math.max(1, Math.round(D.nps * secs * energy));
      picks.push(...g.filter(s => s.raw > 0.8 && s.rms > loud * 0.03).sort((a, b) => b.v - a.v).slice(0, want));
      i = j;
    }
    picks.sort((a, b) => a.t - b.t);
    const cs = picks.map(p => p.cen).sort((a, b) => a - b), rank = c => { let lo = 0, hi = cs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cs[m] < c) lo = m + 1; else hi = m; } return lo / cs.length; };
    const notes = [], busy = new Array(D.lanes).fill(-1); let last = -1, run = 0, skipTo = -1, lastHold = -9;
    const strong = picks.map(p => p.v).sort((a, b) => b - a)[Math.floor(picks.length * 0.3)] || 0;
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i]; if (p.t < skipTo - 1e-6) continue;
      const free = [...Array(D.lanes).keys()].filter(l => busy[l] < p.t - 0.05); if (!free.length) continue;
      const goal = Math.min(D.lanes - 1, Math.floor(rank(p.cen) * D.lanes));
      const gap = notes.length ? p.t - notes[notes.length - 1].t : 9;
      let lane = free[0], best = -9;
      for (const l of free) {
        let v = R() * 1.6 - Math.abs(l - goal) * 0.7;
        if (l === last) v -= gap < 0.2 ? 5 : run > 1 ? 3 : 0.6;
        if (v > best) { best = v; lane = l; }
      }
      run = lane === last ? run + 1 : 1; last = lane;
      const n = { t: p.t, l: lane, d: 0 };
      if (p.sub === 0 && p.t - lastHold > p.P * 5 && R() < D.hold * 2.2) {
        const d = p.P * (R() < 0.4 ? 3 : 2), a = near(p.t + d * 0.5), e = Math.min(A.frames - 1, Math.round((p.t + d * 0.8) * A.fps));
        if (p.t + d < A.dur - 0.5 && A.rms[e] > loud * 0.12 && a) {
          n.d = d - p.P * 0.25; busy[lane] = p.t + d; lastHold = p.t + d;
          if (diff === 'easy' || diff === 'medium') skipTo = p.t + d;
        }
      }
      notes.push(n);
      if (!n.d && p.sub === 0 && p.v >= strong && R() < D.chord * 2.5) {
        const f2 = free.filter(l => l !== lane); if (f2.length && !busy.some(b => b > p.t)) notes.push({ t: p.t, l: f2[Math.floor(R() * f2.length)], d: 0 });
      }
    }
    return { lanes: D.lanes, notes };
  }

  // ---------- scoring ----------
  const mult = streak => TIERS.find(t => streak >= t[0])[1];
  const points = dt => { const a = Math.abs(dt); return a <= PERFECT ? 100 : Math.round(100 - 60 * (a - PERFECT) / (WINDOW - PERFECT)); };
  class Run {
    constructor(chart, strict) {
      this.notes = chart.notes.map(n => ({ t: n.t, l: n.l, d: n.d || 0, s: 0 })).sort((a, b) => a.t - b.t); // s: 0 waiting, 1 hit, 2 missed, 3 holding, 4 dropped
      this.strict = strict; this.score = 0; this.streak = 0; this.best = 0; this.got = 0; this.head = 0;
      this.count = { perfect: 0, great: 0, ok: 0, miss: 0 }; this.held = {}; this.ev = [];
    }
    get mult() { return mult(this.streak); }
    get accuracy() { const n = this.count.perfect + this.count.great + this.count.ok + this.count.miss; return n ? this.got / (100 * n) : 1; }
    press(l, t) {
      let hit = null, bd = WINDOW + 1e-9;
      for (let i = this.head; i < this.notes.length; i++) {
        const n = this.notes[i]; if (n.t > t + WINDOW) break;
        if (n.l !== l || n.s) continue;
        const d = Math.abs(n.t - t); if (d < bd) { bd = d; hit = n; }
      }
      if (!hit) { if (this.strict && this.streak) { this.streak = 0; this.ev.push({ k: 'stray', l }); } return null; }
      const dt = t - hit.t, p = points(dt), g = Math.abs(dt) <= PERFECT ? 'perfect' : Math.abs(dt) <= GREAT ? 'great' : 'ok';
      const before = this.mult; this.count[g]++; this.streak++; this.best = Math.max(this.best, this.streak);
      this.score += p * this.mult; this.got += hit.d ? p / 2 : p; hit.p = p; hit.s = hit.d ? 3 : 1;
      if (hit.d) { this.held[l] = hit; hit.from = hit.last = Math.max(t, hit.t); }
      this.ev.push({ k: 'hit', g, l, dt, note: hit, up: this.mult > before ? this.mult : 0 });
      return g;
    }
    accrue(n, t) { const e = Math.min(t, n.t + n.d); if (e > n.last) { this.score += (e - n.last) * 100 * this.mult; n.last = e; } }
    release(l, t) {
      const n = this.held[l]; if (!n) return; this.accrue(n, t); delete this.held[l];
      const end = n.t + n.d, f = Math.min(1, Math.max(0, (t - n.t) / n.d));
      if (t >= end - 0.15) { n.s = 1; this.got += n.p / 2; this.ev.push({ k: 'held', l }); }
      else { n.s = 4; this.got += n.p / 2 * f; n.cut = t; this.ev.push({ k: 'drop', l }); }
    }
    update(t) {
      for (const l in this.held) { const n = this.held[l]; this.accrue(n, t); if (t >= n.t + n.d) this.release(l, t); }
      while (this.head < this.notes.length && (this.notes[this.head].s || this.notes[this.head].t < t - WINDOW)) {
        const n = this.notes[this.head++];
        if (!n.s) { n.s = 2; this.count.miss++; this.streak = 0; this.ev.push({ k: 'miss', l: n.l }); }
      }
    }
    take() { const e = this.ev; this.ev = []; return e; }
    get grade() { const a = this.accuracy; return this.count.miss === 0 && a >= 0.95 ? 'S+' : a >= 0.92 ? 'S' : a >= 0.84 ? 'A' : a >= 0.72 ? 'B' : a >= 0.55 ? 'C' : 'D'; }
  }

  // ---------- chart sharing ----------
  function encode(c) { return 'TTR2:' + JSON.stringify({ v: 1, song: c.song, title: c.title, name: c.name, lanes: c.lanes, notes: c.notes.map(n => [Math.round(n.t * 1000), n.l, Math.round((n.d || 0) * 1000)]) }); }
  function decode(s) {
    const i = s.indexOf('TTR2:'); if (i < 0) throw new Error('That is not a chart code. It should start with TTR2:');
    let o; try { o = JSON.parse(s.slice(i + 5).trim()); } catch (e) { throw new Error('The chart code is cut short. Copy all of it and try again.'); }
    const lanes = [3, 4, 5].includes(o.lanes) ? o.lanes : 4;
    if (!Array.isArray(o.notes)) throw new Error('The chart code has no notes in it.');
    const notes = o.notes.slice(0, 20000).filter(n => Array.isArray(n) && n.every(Number.isFinite) && n[0] >= 0 && Number.isInteger(n[1]) && n[1] >= 0 && n[1] < lanes)
      .map(n => ({ t: n[0] / 1000, l: n[1], d: Math.max(0, n[2] || 0) / 1000 })).sort((a, b) => a.t - b.t);
    return { song: String(o.song || ''), title: String(o.title || '').slice(0, 120), name: String(o.name || 'Imported chart').slice(0, 60), lanes, notes };
  }
  root.Core = { DIFFS, TIERS, WINDOW, PERFECT, GREAT, rng, hash, analyse, autoChart, steady, Run, mult, points, encode, decode };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof self !== 'undefined' ? self : globalThis);
