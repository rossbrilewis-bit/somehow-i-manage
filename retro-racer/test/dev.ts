import '@fontsource/rubik-mono-one/400.css';
import { View } from '../src/gfx/view'; import { buildTrackWorld } from '../src/gfx/trackworld'; import { Track } from '../src/sim/track'; import { trackById } from '../src/sim/trackdefs'; import { RaceSim } from '../src/sim/race'; import { SPECS, stdMods, noInput } from '../src/sim/car';
import { buildArena, buildStunt } from '../src/gfx/arenaworld'; import { DerbySim, ARENAS } from '../src/sim/derby'; import { StuntSim, stuntBot } from '../src/sim/stunt'; import { LEVELS } from '../src/sim/stuntlevels'; import { DriftSim, driftBot } from '../src/sim/drift'; import * as THREE from 'three';
const q = new URLSearchParams(location.search), id = q.get('t') ?? 'pine', sp = (q.get('c') ?? 'f1') as keyof typeof SPECS, T = +(q.get('at') ?? 14);
await document.fonts.load('40px "Rubik Mono One"');
const v = new View(document.getElementById('c') as HTMLCanvasElement, 1); const t0 = performance.now();
const cols = [['#e0201b', '#f3dcae', '#ffd21f'], ['#1450c8', '#ffffff', '#ff5a1a'], ['#ffd21f', '#1b1b22', '#e0201b'], ['#12a05a', '#f4f4f4', '#ffd21f'], ['#ff6a1a', '#1c2c6a', '#fff'], ['#e8ecf2', '#d8261c', '#1450c8'], ['#14161c', '#e8b730', '#fff'], ['#e23a90', '#f4f4f4', '#2ad0e8']];
const ent = (i: number, N: number, p: number) => ({ name: 'D' + i, livery: { a: cols[i % 8][0], b: cols[i % 8][1], c: cols[i % 8][2], num: i + 1 }, mods: stdMods(), skill: 1 - i / N, aggr: 0.5, player: i === p });
let s: any, inp: () => any = noInput; const K = q.get('k');
if (K === 'derby') { const A = ARENAS.find(a => a.id === id)!; v.setWorld(buildArena(A)); s = new DerbySim({ arena: A, spec: SPECS[sp], grid: Array.from({ length: 12 }, (_, i) => ent(i, 12, 0)), seed: 3, difficulty: 0.5 }); s.player.isPlayer = false; }
else if (K === 'stunt') { const L = LEVELS.find(l => l.id === id)!; s = new StuntSim(L, ent(0, 1, 0).livery); v.setWorld(buildStunt(s)); v.ground = (x, z, y) => s.floor(x, z, y).y; const st = { i: 0, flip: L.goal === 'tricks' }; inp = () => stuntBot(s, st, 0.7); }
else { const tr = new Track(trackById(id)); v.setWorld(buildTrackWorld(tr));
  if (K === 'drift') { s = new DriftSim({ track: tr, spec: SPECS[sp], player: ent(0, 2, 0), rival: ent(1, 2, 0), rivalScore: 9000, seed: 1 }); inp = () => driftBot(s, 0.2); }
  else { const N = trackById(id).kind === 'circuit' ? 20 : 12; s = new RaceSim({ track: tr, spec: SPECS[sp], laps: 9, seed: 4, difficulty: 0.5, mode: 'attract', damage: 1, grid: Array.from({ length: N }, (_, i) => ent(i, N, N - 6)) }); s.player.isPlayer = false; } }
const ms = performance.now() - t0; v.setCars(s.cars, s.player);
for (let i = 0; i < T * 100; i++) { s.step(inp(), 0.01); if (i > T * 100 - 90) { v.events(s.ev, s); if (i % 2) v.frame(s, 0.02, 1, 1); } s.ev.length = 0; }
if (q.get('m')) v.mode = q.get('m') as any; v.frame(s, 0.001, 1, 1);
if (q.get('cam')) { const [d, h, a] = q.get('cam')!.split(',').map(Number), c = s.player; v.cam.position.set(c.x + Math.sin(c.yaw + a) * d, c.y + h, c.z + Math.cos(c.yaw + a) * d); v.cam.up.set(0, 1, 0); v.cam.lookAt(c.x, c.y + 0.5, c.z); v.cam.fov = 40; v.cam.updateProjectionMatrix(); v.gl.render(v.scene, v.cam); }
(window as any).R = { ms, calls: v.gl.info.render.calls, tris: v.gl.info.render.triangles, v }; document.title = 'ready'; void THREE;
