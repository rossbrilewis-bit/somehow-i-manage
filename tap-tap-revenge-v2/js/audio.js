// Loading, analysing and playing audio, with a clock steady enough to judge taps by.
const Sound = (() => {
  let ctx, out, taps, worker, seq = 0, cache = [];
  const jobs = new Map();
  const vol = { music: 0.9, tap: 0.25 };
  function init() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      out = ctx.createGain(); out.connect(ctx.destination); taps = ctx.createGain(); taps.connect(ctx.destination); setVol({});
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  function setVol(v) { Object.assign(vol, v); if (ctx) { out.gain.value = vol.music; taps.gain.value = vol.tap; } }
  function local(msg) { // the same work without a worker, for pages opened straight from disk
    return new Promise((ok, no) => setTimeout(() => {
      try {
        let { song, mono, sr, hint } = msg, L, R;
        if (song) { ({ L, R, sr } = Synth.render(song)); mono = L.map((v, i) => (v + R[i]) / 2); }
        ok({ L, R, sr, A: Core.analyse(mono, sr, hint) });
      } catch (e) { no(e); }
    }, 30));
  }
  function work(msg, move) {
    if (worker === undefined) {
      try {
        worker = location.protocol === 'file:' ? null : new Worker('js/worker.js');
        if (worker) {
          worker.onmessage = e => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); if (j) e.data.error ? j.no(new Error(e.data.error)) : j.ok(e.data); };
          worker.onerror = () => { worker = null; for (const j of jobs.values()) j.msg.mono && !j.msg.mono.length ? j.no(new Error('Could not analyse this track. Try again.')) : local(j.msg).then(j.ok, j.no); jobs.clear(); };
        }
      } catch (e) { worker = null; }
    }
    if (!worker) return local(msg);
    return new Promise((ok, no) => { const id = ++seq; jobs.set(id, { ok, no, msg }); worker.postMessage({ id, ...msg }, move || []); });
  }
  async function load(song, say) {
    init();
    const old = cache.find(c => c.id === song.id); if (old) return old;
    let buffer, A;
    const hint = song.gen ? { bpm: song.bpm, offset: 0 } : song.grid || null;
    if (song.gen) {
      say('Mixing ' + song.title);
      const r = await work({ song, hint }); A = r.A;
      buffer = ctx.createBuffer(2, r.L.length, r.sr); buffer.copyToChannel(r.L, 0); buffer.copyToChannel(r.R, 1);
    } else {
      say('Loading ' + song.title);
      let bytes;
      if (song.mine) { const blob = await Store.get('songs', song.id); if (!blob) throw new Error('This file is no longer saved in the browser. Add it again.'); bytes = await blob.arrayBuffer(); }
      else { const r = await fetch(song.src).catch(() => null); if (!r || !r.ok) throw new Error('The track did not load. Check your connection and try again.'); bytes = await r.arrayBuffer(); }
      try { buffer = await ctx.decodeAudioData(bytes); } catch (e) { throw new Error('This browser cannot open that file. It may be copy-protected or in a format it does not support; an MP3 will work.'); }
      if (buffer.duration < 8) throw new Error('That file is too short. Tracks need at least 8 seconds.');
      say('Finding the beat in ' + song.title);
      const a = buffer.getChannelData(0), b = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0), mono = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) mono[i] = (a[i] + b[i]) / 2;
      A = (await work({ mono, sr: buffer.sampleRate, hint })).A;
    }
    const c = { id: song.id, buffer, A }; cache = [c, ...cache].slice(0, 2); return c;
  }
  let click;
  function tap() {
    if (!ctx || !vol.tap) return;
    if (!click) { click = ctx.createBuffer(1, 1800, ctx.sampleRate); const d = click.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 180) + Math.sin(i * 0.16) * Math.exp(-i / 320) * 0.6; }
    const s = ctx.createBufferSource(); s.buffer = click; s.connect(taps); s.start();
  }
  function tick(at, hi) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hi ? 1500 : 1000; g.gain.setValueAtTime(0.5, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.07); o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.08); return o; }
  class Player {
    constructor(buffer) { this.buffer = buffer; this.rate = 1; this.at = 0; this.on = false; }
    start(at, lead) {
      init(); this.stop(); const s = ctx.createBufferSource(); s.buffer = this.buffer; s.playbackRate.value = this.rate; s.connect(out);
      const from = Math.max(0, at); lead = lead || 0.06; if (at < 0) lead += -at / this.rate;
      this.zero = ctx.currentTime + lead; this.from = from; s.start(this.zero, from); this.src = s; this.on = true; this.est = null;
    }
    // The position now being heard. Smooths the audio clock, which some devices only update in steps.
    time() {
      if (!this.on) return this.at;
      const now = performance.now() / 1000, raw = ctx.currentTime; let e = this.est;
      if (e === null || ctx.state !== 'running') e = raw; else { e += now - this.last; const d = raw - e; e = Math.abs(d) > 0.06 ? raw : e + d * 0.08; }
      this.est = e; this.last = now;
      return this.at = (e - (ctx.outputLatency || ctx.baseLatency || 0) - this.zero) * this.rate + this.from;
    }
    stop() { if (this.on) this.time(); this.on = false; if (this.src) { try { this.src.stop(); } catch (e) {} this.src.disconnect(); this.src = null; } }
  }
  return { init, load, setVol, tap, tick, Player, drop: id => { cache = cache.filter(c => c.id !== id); }, get ctx() { return ctx; } };
})();
