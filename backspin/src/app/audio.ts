// A hard little ball, rubber, wood, shoes and a crowd. Recordings where they matter, synthesis for the rest.
let C: AudioContext | null = null, fx: GainNode, crowdG: GainNode, musicG: GainNode, wet: ConvolverNode, noise: AudioBuffer, bed: GainNode | null = null; const S: Record<string, AudioBuffer> = {};
export const vol = { fx: 0.9, crowd: 0.8, music: 0.5, buzz: true };
export const levels = () => { if (!C) return; const t = C.currentTime; fx.gain.setTargetAtTime(vol.fx, t, 0.05); crowdG.gain.setTargetAtTime(vol.crowd, t, 0.05); musicG.gain.setTargetAtTime(vol.music * 0.5, t, 0.1); };
export const hush = (on: boolean) => { if (C) void (on ? C.suspend() : C.resume()); };
const NAMES = ['crowd', 'roar', 'ooh', 'clap', 'wood0', 'wood1', 'wood2', 'wood3'];
export function wake() {
  if (C) { if (C.state === 'suspended') void C.resume(); return; } try { C = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
  const cp = C.createDynamicsCompressor(); cp.threshold.value = -12; cp.ratio.value = 4; cp.attack.value = 0.003; cp.release.value = 0.2; cp.connect(C.destination); const g = () => { const x = C!.createGain(); x.connect(cp); return x; }; fx = g(); crowdG = g(); musicG = g(); fx.gain.value = vol.fx; crowdG.gain.value = vol.crowd; musicG.gain.value = vol.music * 0.5;
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.5, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { const t = i / C.sampleRate; l += (Math.random() * 2 - 1 - l) * 0.35; q[i] = l * Math.exp(-t * 4.2) * (t < 0.012 ? 0 : 1); } } wet = C.createConvolver(); wet.buffer = ir; const wg = C.createGain(); wg.gain.value = 0.8; wet.connect(wg).connect(fx);
  for (const n of NAMES) { const x = new XMLHttpRequest(); x.open('GET', `a/snd/${n}.ogg`); x.responseType = 'arraybuffer'; x.onload = () => { if (x.response?.byteLength) C!.decodeAudioData(x.response, b => { S[n] = b; if (n === 'crowd' && want) ambience(want); }, () => 0); }; x.send(); }
}
export interface Ear { x: number; z: number; yaw: number }
export const ear: Ear = { x: 0, z: 0, yaw: 0 };
const go = (f: (t: number) => void) => { if (C && C.state === 'running') f(C.currentTime); };
function bus(g: number, x?: number, z?: number, rev = 0.12): AudioNode { const v = C!.createGain(); let k = 1, pan = 0; if (x !== undefined && z !== undefined) { const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz); k = 1 / (1 + Math.max(0, d - 3) * 0.16); pan = Math.max(-0.85, Math.min(0.85, (-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / Math.max(2.5, d))); } v.gain.value = g * k; const p = C!.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(fx); if (rev) { const r = C!.createGain(); r.gain.value = rev; p.connect(r); r.connect(wet); } return v; }
function nz(to: AudioNode, t: number, dur: number, g: number, type: BiquadFilterType, f0: number, f1: number, q = 0.7, att = 0.002) { const s = C!.createBufferSource(); s.buffer = noise; const f = C!.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const e = C!.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(e).connect(to); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
function tn(to: AudioNode, t: number, dur: number, g: number, f0: number, f1: number, type: OscillatorType = 'sine', att = 0.002) { const o = C!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const e = C!.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(e).connect(to); o.start(t); o.stop(t + dur + 0.02); }
function smp(to: AudioNode, n: string, t: number, g: number, rate = 1) { const b = S[n]; if (!b) return; const s = C!.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const v = C!.createGain(); v.gain.value = g; s.connect(v).connect(to); s.start(t); }
const pick = (n: string, k: number) => n + Math.floor(Math.random() * k), R = (a: number, b: number) => a + Math.random() * (b - a);
/** rubber catching on a sealed floor */
function squeak(to: AudioNode, t: number, g: number, dur = 0.09) { const o = C!.createOscillator(), o2 = C!.createOscillator(), m = C!.createOscillator(), mg = C!.createGain(), e = C!.createGain(), f = C!.createBiquadFilter(), b = R(1500, 2300), up = b * R(1.15, 1.4); o.type = 'triangle'; o2.type = 'sine'; m.type = 'sawtooth'; m.frequency.value = R(130, 210); mg.gain.value = b * 0.05; for (const [q, k] of [[o, 1], [o2, 2.02]] as const) { q.frequency.setValueAtTime(b * k, t); q.frequency.linearRampToValueAtTime(up * k, t + dur * 0.45); q.frequency.linearRampToValueAtTime(b * 0.94 * k, t + dur); mg.connect(q.frequency); q.connect(f); q.start(t); q.stop(t + dur + 0.02); } m.connect(mg); m.start(t); m.stop(t + dur + 0.02); f.type = 'bandpass'; f.frequency.value = up * 1.2; f.Q.value = 1.4; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + dur * 0.2); e.gain.linearRampToValueAtTime(g * 0.7, t + dur * 0.6); e.gain.linearRampToValueAtTime(0, t + dur); f.connect(e).connect(to); }
/** surf: 0 sports floor, 1 concrete */
export const sfx = {
  step(x: number, z: number, v: number, surf: number) { go(t => { const k = Math.min(1, v / 4), b = bus(0.1 + k * 0.22, x, z, 0.1); tn(b, t, 0.07, 0.75, 125, 55); nz(b, t, 0.045, 0.45, 'bandpass', surf === 1 ? 1500 : 950, 420, 0.8); if (v > 1.7 && surf !== 1 && Math.random() < 0.16) squeak(b, t, 0.09, R(0.04, 0.08)); }); },
  whoosh(x: number, z: number, g = 0.3) { go(t => { const b = bus(g, x, z, 0.05); nz(b, t, 0.2, 0.7, 'bandpass', 500, 1700, 0.9, 0.05); }); },
  /** ball on racket: a woody knock, duller for a brushed ball and sharper for a flat one */
  paddle(x: number, z: number, v: number, spin: number) { go(t => { const k = Math.min(1, v / 16), s = Math.min(1, spin / 350), b = bus(0.5 + k * 0.6, x, z, 0.22), f = 1050 + k * 320 - s * 260; tn(b, t, 0.035, 0.9, f, f * 0.8, 'triangle', 0.0008); tn(b, t, 0.05, 0.6, 410, 250); nz(b, t, 0.014, 0.8 + k * 0.5, 'bandpass', 2600 - s * 900, 1500, 0.8, 0.0008); smp(b, pick('wood', 4), t, 0.2 + k * 0.2, R(1.9, 2.3)); if (s > 0.35) nz(b, t, 0.05, 0.16 * s, 'highpass', 4200, 2600, 0.7, 0.004); }); },
  /** ball on table: a clear, higher tock */
  table(x: number, z: number, v: number) { go(t => { const k = Math.min(1, v / 5), b = bus(0.28 + k * 0.4, x, z, 0.28); tn(b, t, 0.045, 0.8, 1720 + R(-40, 40), 1500, 'triangle', 0.0006); tn(b, t, 0.03, 0.5, 2900, 2500, 'sine', 0.0006); tn(b, t, 0.06, 0.5, 640, 480); nz(b, t, 0.008, 0.6, 'highpass', 3000, 2500, 0.7, 0.0006); }); },
  floor(x: number, z: number, v: number) { go(t => { const k = Math.min(1, v / 5), b = bus(0.12 + k * 0.25, x, z, 0.3); tn(b, t, 0.04, 0.8, 1150, 900, 'triangle', 0.0008); tn(b, t, 0.05, 0.6, 330, 200); }); },
  net(x: number, z: number, v: number, tape: boolean) { go(t => { const k = Math.min(1, v / 10), b = bus(0.3 + k * 0.4, x, z, 0.12); nz(b, t, tape ? 0.05 : 0.16, 0.8, 'bandpass', tape ? 2400 : 1300, tape ? 1500 : 500, 0.8, 0.002); if (tape) tn(b, t, 0.04, 0.5, 900, 600, 'triangle'); tn(b, t, 0.09, 0.4, 170, 90); }); },
  /** the bar is in the green */
  ripe() { go(t => { const b = bus(0.13, undefined, undefined, 0); tn(b, t, 0.05, 0.6, 1180, 1180, 'triangle'); }); },
  nice() { go(t => { const b = bus(0.24, undefined, undefined, 0.15); tn(b, t, 0.14, 0.5, 880, 880, 'triangle'); tn(b, t + 0.06, 0.2, 0.45, 1320, 1320, 'triangle'); }); },
  beep(hi: boolean) { go(t => { const b = bus(0.22, undefined, undefined, 0.3); tn(b, t, hi ? 0.5 : 0.16, 0.5, hi ? 1046 : 523, hi ? 1046 : 523, 'square'); tn(b, t, hi ? 0.5 : 0.16, 0.5, hi ? 1568 : 784, hi ? 1568 : 784); }); },
  horn() { go(t => { const b = bus(0.4, undefined, undefined, 0.5); for (const f of [233, 294, 349, 466]) tn(b, t, 0.95, 0.24, f, f * 0.995, 'sawtooth', 0.03); }); },
  tick(k: number) { go(t => { const b = bus(0.13 + k * 0.1, undefined, undefined, 0.05); tn(b, t, 0.05, 0.5, 880, 860, 'square'); }); },
  ui(k = 0) { go(t => { const b = bus(0.2, undefined, undefined, 0); nz(b, t, 0.03, 0.6, 'bandpass', 2300 + k * 500, 1500, 2); tn(b, t, 0.06, 0.35, 420 + k * 210, 400 + k * 210, 'triangle'); }); },
  up() { go(t => { const b = bus(0.35, undefined, undefined, 0.3); [523, 659, 784, 1046].forEach((f, i) => tn(b, t + i * 0.07, 0.35, 0.35, f, f, 'triangle')); }); },
  sad() { go(t => { const b = bus(0.3, undefined, undefined, 0.3); [440, 392, 330].forEach((f, i) => tn(b, t + i * 0.12, 0.4, 0.35, f, f * 0.99, 'triangle')); }); },
  crowd(n: 'roar' | 'ooh' | 'clap', g = 1) { go(t => { if (!want) return; const v = C!.createGain(); v.gain.value = g; v.connect(crowdG); smp(v, n, t, 1, R(0.95, 1.05)); }); },
};
/** the crowd between the big moments, 0 where there is none */
let want = 0; let beds: AudioBufferSourceNode | null = null;
export function ambience(k: number) { want = k; if (!C || !S.crowd) return; if (!beds && k) { beds = C.createBufferSource(); beds.buffer = S.crowd; beds.loop = true; bed = C.createGain(); bed.gain.value = 0; beds.connect(bed).connect(crowdG); beds.start(); } if (bed) bed.gain.setTargetAtTime(k * 0.5, C.currentTime, 0.6); }
/** 0 to 1: how excited they are */
export function excite(k: number) { if (C && bed && want) bed.gain.setTargetAtTime(want * (0.32 + k * 0.75), C.currentTime, 0.35); }
export const buzz = (ms: number | number[]) => { if (vol.buzz) try { navigator.vibrate?.(ms); } catch { /* not allowed yet */ } };
// ---- a beat for the menus
let beat: ReturnType<typeof setInterval> | null = null, next = 0, st = 0;
export function music(on: boolean) {
  if (!on) { if (beat) clearInterval(beat); beat = null; return; } if (beat) return; st = 0; next = 0; const sp = 60 / 132 / 4, bass = [41.2, 41.2, 49, 36.7], K = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], N = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], B = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];
  beat = setInterval(() => { if (!C || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + 0.05; while (next < C.currentTime + 0.18) { const i = st % 16, bar = Math.floor(st / 16), t = next, full = bar % 16 > 3; if (K[i]) tn(musicG, t, 0.2, 0.9, 130, 40); if (N[i] && bar > 1) { nz(musicG, t, 0.13, 0.4, 'bandpass', 1900, 1100, 0.7); tn(musicG, t, 0.08, 0.25, 210, 150, 'triangle'); } if (full && i % 2 === 0) nz(musicG, t, i % 4 === 2 ? 0.09 : 0.03, 0.13, 'highpass', 8000, 7000); if (B[i]) { const f = bass[Math.floor(bar / 2) % 4]; tn(musicG, t, 0.2, 0.3, f * 2, f * 2, 'sawtooth'); tn(musicG, t, 0.24, 0.5, f, f); } if (full && bar % 4 > 1 && (i === 3 || i === 6 || i === 11)) { const f = bass[Math.floor(bar / 2) % 4] * [8, 12, 9.5][(st >> 2) % 3]; tn(musicG, t, 0.16, 0.06, f, f, 'square'); } st++; next += sp; } }, 60);
}
