// When pictures are drawn, on a pretend phone: refreshes at fixed times and a graphics chip that takes a while. Even beats fast.
import { Pace } from '../src/app/pace';
let bad = 0; const ok = (v: unknown, what: string) => { console.log((v ? 'ok   ' : 'FAIL ') + what); if (!v) bad++; };
/** refreshes a second, milliseconds of processor and of graphics at full sharpness */
const phone = (hz: number, cpu: number, gpu: number, o: { steady?: boolean; secs?: number; p?: Pace } = {}) => { const p = o.p ?? new Pace(); p.steady = o.steady ?? true; const P = 1000 / hz, all = (o.secs ?? 40) * 1000, seen: number[] = []; let wait: number[] = [], free = 0, busy = 0, last = 0, first = 0; for (let k = 1; k * P < all; k++) { const t = k * P; if (busy > t) continue; wait = wait.filter(e => e > t); if (wait.length > 1) continue; if (!p.tick(t, !wait.length)) continue; if (last && t > all / 2) seen.push(t - last); last = t; busy = t + cpu; free = Math.max(busy, free) + gpu * (0.25 + 0.75 * p.q * p.q); wait.push(free); if (!first && p.q <= 0.4) first = t; } const mean = seen.reduce((a, b) => a + b, 0) / seen.length; return { fps: 1000 / mean, uneven: seen.filter(g => Math.abs(g - mean) > P * 0.6).length / seen.length, q: p.q, first }; };
{ const r = phone(120, 3, 8); ok(r.fps > 59 && r.fps < 61 && r.uneven < 0.01 && r.q === 1, `a 120 Hz phone with time to spare: a steady 60, as sharp as can be (${r.fps.toFixed(1)}, ${r.q})`); }
{ const r = phone(120, 3, 24); ok(r.fps > 57 && r.uneven < 0.05 && r.q >= 0.5 && r.q < 1, `one that is a little too slow gives up sharpness, not pictures (${r.fps.toFixed(1)}, ${r.q})`); }
{ const r = phone(120, 2, 4, { steady: false }); ok(r.fps > 110, `as fast as possible, if asked for (${r.fps.toFixed(1)})`); }
{ const r = phone(60, 3, 9); ok(r.fps > 58 && r.q === 1, `a 60 Hz phone (${r.fps.toFixed(1)}, ${r.q})`); }
for (const s of [1.3, 3, 8]) { const r = phone(60, 5, s * 1000, { secs: 120 }); ok(r.q <= 0.4 && r.first < s * 9000, `a chip that needs ${s} seconds for a picture is helped, after ${(r.first / 1000).toFixed(0)} s`); }
{ const p = new Pace(); for (let k = 1; k < 400; k++) p.tick(k * 16.7 + (k > 200 ? 2500 : 0) + (k > 300 ? 9000 : 0), true); ok(p.q === 1, 'one long stop, and one pause, change nothing'); }
{ const p = new Pace(); p.measured(12); p.measured(60); ok(p.q === 1, 'a quick picture while loading changes nothing'); p.measured(1500); ok(p.q === 0.4, 'a slow one starts the game less sharp'); const f = new Pace(); f.fixed = true; f.measured(1500); ok(f.q === 1, 'unless the player chose'); }
process.exit(bad ? 1 : 0);
