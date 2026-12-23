import { save } from './career/save';
import type { CarModel } from './sim/car';
import { clamp } from './sim/util';

/** Everything is synthesised, so the game ships no sound files. */
class Sound {
  ctx: AudioContext | null = null; private sfx!: GainNode; private mus!: GainNode; private eng: { o: OscillatorNode[]; g: GainNode; f: BiquadFilterNode; og: GainNode[] } | null = null; private riv: { o: OscillatorNode; g: GainNode } | null = null; private skid!: GainNode; private wind!: GainNode; private windF!: BiquadFilterNode; private noise!: AudioBuffer; private model: CarModel = 'formula'; private song = -1; private step = 0; private next = 0; private timer = 0; private lastHit = 0;
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); const lim = c.createDynamicsCompressor(); lim.connect(c.destination); this.sfx = c.createGain(); this.sfx.connect(lim); this.mus = c.createGain(); this.mus.connect(lim); this.volumes();
      this.noise = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(); return { g, b }; };
      this.skid = loop('bandpass', 1500, 5).g; const w = loop('lowpass', 500, 0.5); this.wind = w.g; this.windF = w.b;
      this.timer = window.setInterval(() => this.sched(), 60);
    } catch { this.ctx = null; }
  }
  volumes() { if (!this.ctx) return; this.sfx.gain.value = save.settings.sound; this.mus.gain.value = save.settings.music * 0.42; }
  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }
  engine(model: CarModel | null) {
    this.stopEngine(); if (!this.ctx || !model) return; const c = this.ctx; this.model = model; const g = c.createGain(); g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 1.2; f.connect(g).connect(this.sfx);
    const kinds: OscillatorType[] = model === 'ekart' ? ['triangle', 'sine', 'sawtooth'] : ['sawtooth', 'square', 'sawtooth'], og: GainNode[] = []; const o = kinds.map((t, i) => { const q = c.createOscillator(), a = c.createGain(); q.type = t; a.gain.value = [0.5, 0.28, 0.24][i]; q.connect(a).connect(f); q.start(); og.push(a); return q; }); this.eng = { o, g, f, og };
    const r = c.createOscillator(), rg = c.createGain(); r.type = 'sawtooth'; rg.gain.value = 0; const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 700; r.connect(rf).connect(rg).connect(this.sfx); r.start(); this.riv = { o: r, g: rg };
  }
  stopEngine() { if (this.eng) { this.eng.o.forEach(o => o.stop()); this.eng.g.disconnect(); this.eng = null; } if (this.riv) { this.riv.o.stop(); this.riv.g.disconnect(); this.riv = null; } if (this.ctx) { this.skid.gain.value = 0; this.wind.gain.value = 0; } }
  drive(rpm: number, gas: number, speed: number, skid: number, air: boolean, boost: boolean, near: number, nearRel: number) {
    if (!this.ctx || !this.eng) return; const t = this.ctx.currentTime, R: Record<CarModel, [number, number, number]> = { formula: [70, 330, 2600], kart: [95, 260, 1700], ekart: [180, 1150, 2400], coupe: [48, 175, 1500], banger: [34, 105, 850], muscle: [36, 125, 1050], monster: [28, 88, 750] }; const [lo, hi, cut] = R[this.model]; const f = lo + (hi - lo) * clamp(rpm + (air ? 0.15 : 0), 0, 1.2) + (boost ? 12 : 0);
    this.eng.o[0].frequency.setTargetAtTime(f, t, 0.025); this.eng.o[1].frequency.setTargetAtTime(f * 0.5, t, 0.025); this.eng.o[2].frequency.setTargetAtTime(f * (this.model === 'ekart' ? 2.01 : 1.505), t, 0.025); this.eng.f.frequency.setTargetAtTime(cut * (0.35 + 0.65 * gas) * (0.6 + rpm * 0.7), t, 0.04); this.eng.g.gain.setTargetAtTime((0.13 + 0.15 * gas) * (this.model === 'ekart' ? 0.45 : 1), t, 0.04);
    this.skid.gain.setTargetAtTime(air ? 0 : clamp(skid, 0, 1) * 0.3 * clamp(speed / 10, 0, 1), t, 0.05); this.wind.gain.setTargetAtTime(clamp(speed / 90, 0, 1) ** 1.6 * 0.3 + (boost ? 0.12 : 0), t, 0.1); this.windF.frequency.setTargetAtTime(300 + speed * 14 + (boost ? 900 : 0), t, 0.1);
    this.riv!.g.gain.setTargetAtTime(near * 0.12, t, 0.08); this.riv!.o.frequency.setTargetAtTime(f * (0.9 + nearRel * 0.012), t, 0.05);
  }
  private burst(type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(b).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur); }
  tone(f: number, dur: number, vol = 0.25, type: OscillatorType = 'square', slide = 1, at = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur); }
  hit(f: number) { if (!this.ctx) return; const t = this.ctx.currentTime; if (t - this.lastHit < 0.07) return; this.lastHit = t; const v = clamp(f / 22, 0.08, 1); this.burst('lowpass', 2600 * v + 500, 120, 0.12 + 0.35 * v, 0.75 * v); if (f > 6) this.burst('bandpass', 3400, 1500, 0.18, 0.35 * v); }
  boom(v: number) { this.burst('lowpass', 1300, 40, 1.1, 0.95 * v); this.tone(75, 0.6, 0.5 * v, 'sine', 0.4); }
  click() { this.tone(620, 0.05, 0.13); } back() { this.tone(380, 0.06, 0.12); } count(n: number) { this.tone(n ? 440 : 880, n ? 0.18 : 0.6, 0.28); } good() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 0.16, 'square', 1, i * 0.06)); } pip() { this.tone(990, 0.07, 0.14, 'triangle'); } bad() { this.tone(240, 0.35, 0.2, 'sawtooth', 0.5); } fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 0.2, 'square', 1, i * 0.11)); }
  music(n: number) { if (this.song === n) return; this.song = n; this.step = 0; if (this.ctx) this.next = this.ctx.currentTime + 0.1; }
  private sched() {
    const c = this.ctx; if (!c || this.song < 0 || save.settings.music <= 0 || c.state !== 'running') { if (c) this.next = Math.max(this.next, c.currentTime); return; }
    // [bpm, chord roots, lead pattern]
    const S = [{ b: 118, r: [57, 53, 60, 55], l: [0, 7, 12, 7, 15, 12, 7, 3, 0, 7, 12, 15, 19, 15, 12, 7] }, { b: 148, r: [52, 55, 57, 50], l: [12, 0, 7, 12, 0, 10, 7, 0, 12, 15, 14, 12, 10, 7, 5, 7] }, { b: 156, r: [50, 58, 53, 60], l: [0, 12, 0, 10, 0, 7, 10, 12, 0, 12, 15, 17, 15, 12, 10, 7] }, { b: 136, r: [45, 45, 48, 43], l: [0, 0, 12, 0, 10, 0, 7, 6, 0, 0, 12, 0, 15, 14, 12, 10] }][this.song % 4]; if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), dt = 15 / S.b, note = (f: number, t: number, d: number, v: number, type: OscillatorType, cut: number) => { const o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(b).connect(g).connect(this.mus); o.start(t); o.stop(t + d); }, hat = (t: number, d: number, v: number, f: number) => { const s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b).connect(g).connect(this.mus); s.start(t, Math.random()); s.stop(t + d); };
    while (this.next < c.currentTime + 0.18) { const i = this.step % 16, bar = Math.floor(this.step / 16), root = S.r[bar % 4], t = this.next, sect = Math.floor(bar / 8) % 3;
      if (i % 2 === 0) note(hz(root - 12 + (i % 8 === 6 ? 12 : 0)), t, dt * 1.7, 0.42, 'sawtooth', 620); if (i % 4 === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.85, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g).connect(this.mus); o.start(t); o.stop(t + 0.17); }
      if (i % 8 === 4) hat(t, 0.15, 0.5, 1500); hat(t, i % 4 === 2 ? 0.09 : 0.03, 0.14, 8000); if (sect !== 1 || i % 4 === 0) { const n = root + 12 + S.l[(i + (bar % 2 ? 4 : 0)) % 16]; note(hz(n), t, dt * 1.5, 0.15, 'square', 2600); if (sect === 2) note(hz(n + 12), t + dt * 0.5, dt, 0.06, 'square', 4000); }
      if (i === 0) for (const k of [0, 3 + (root % 5 === 0 ? 1 : 0), 7]) note(hz(root + k), t, dt * 14, 0.07, 'sawtooth', 1200); this.next += dt; this.step++; }
  }
}
export const sound = new Sound();
