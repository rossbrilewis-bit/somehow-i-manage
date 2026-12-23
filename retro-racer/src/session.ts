import { View } from './gfx/view'; import { buildTrackWorld, type World } from './gfx/trackworld'; import { buildArena, buildStunt } from './gfx/arenaworld';
import { Controls } from './input'; import { Hud } from './hud'; import { sound } from './audio'; import { save } from './career/save'; import type { Room } from './net/room';
import type { Sim } from './sim/sim'; import { RaceSim, type Entrant } from './sim/race'; import { DriftSim } from './sim/drift'; import { DerbySim, ARENAS } from './sim/derby'; import { StuntSim, type Level } from './sim/stunt'; import { Track } from './sim/track'; import { trackById } from './sim/trackdefs'; import { SPECS, noInput, stdMods, type Livery, type SpecId } from './sim/car'; import { clamp, wrap } from './sim/util';

export type Config =
  | { k: 'race'; track: string; spec: SpecId; grid: Entrant[]; laps: number; diff: number; mode: 'race' | 'quali' | 'trial'; banger?: boolean; title: string; sub: string; net?: Room }
  | { k: 'drift'; track: string; spec: SpecId; player: Entrant; rival?: Entrant; rivalScore?: number; showK?: number; title: string; sub: string; net?: Room; field?: Entrant[] }
  | { k: 'derby'; arena: string; spec: SpecId; grid: Entrant[]; diff: number; title: string; sub: string; net?: Room }
  | { k: 'stunt'; level: Level; livery: Livery; title: string; sub: string };
const tracks = new Map<string, Track>();
/** "pine-r" is Pine Valley run backwards. */
export const getTrack = (id: string) => { let t = tracks.get(id); if (!t) { const rev = id.endsWith('-r'); tracks.set(id, (t = new Track(trackById(rev ? id.slice(0, -2) : id), rev))); } return t; };
export const trackName = (id: string) => (id.startsWith('@') ? ARENAS.find(a => a.id === id.slice(1))!.name : id.endsWith('-r') ? trackById(id.slice(0, -2)).name + ' Reverse' : trackById(id).name);

const STEP = 1 / 120;
export class Game {
  view: View; ctl: Controls; hud: Hud; sim: Sim | null = null; cfg: Config | null = null; paused = false; private acc = 0; private last = 0; private worldKey = ''; private world: World | null = null; private done: ((s: Sim) => void) | null = null; onPause: (() => void) | null = null; private attract = false; hidden = false; private camT = 0;
  constructor(canvas: HTMLCanvasElement, host: HTMLElement) {
    const q = new URLSearchParams(location.search).get('dpr'); this.view = new View(canvas, q ? +q : save.settings.quality); this.ctl = new Controls(host); this.hud = new Hud(host); this.ctl.show(false); this.hud.onPause = () => this.pause();
    this.ctl.onKey = k => { if (k === 'escape' || k === 'p') this.pause(); else if (k === 'c') this.cycleCam(); else if (k === 'r') this.reset(); };
    addEventListener('resize', () => this.view.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.cfg && !this.paused) this.pause(); sound.suspend(true); } else { this.last = 0; sound.suspend(false); } });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.cfg) this.pause(); }); requestAnimationFrame(this.loop);
  }
  /** WiFi race in progress: it cannot be paused, only left. */
  net: Room | null = null; private coast = noInput();
  cycleCam() { const m = ['chase', 'far', 'hood'] as const; save.settings.cam = m[(m.indexOf(save.settings.cam) + 1) % 3]; this.view.mode = save.settings.cam; }
  pause() { if (!this.cfg || this.paused) return; this.paused = true; this.ctl.show(false); sound.stopEngine(); this.onPause?.(); }
  resume() { this.paused = false; this.last = 0; this.acc = 0; if (this.sim) sound.engine(this.sim.player.spec.model); this.ctl.show(true); }
  reset() { const s = this.sim; if (!s) return; if (s instanceof RaceSim || s instanceof DriftSim) s.reset(s.player); }
  private setWorld(key: string, make: () => World) { if (key !== this.worldKey) { this.world = make(); this.view.setWorld(this.world); this.worldKey = key; } }
  start(cfg: Config, done: (s: Sim) => void) {
    this.cfg = cfg; this.done = done; this.attract = false; this.view.ground = null; this.view.bowl = null; let sim: Sim; const seed = (Math.random() * 1e9) | 0;
    if (cfg.k === 'race') { const t = getTrack(cfg.track); sim = new RaceSim({ track: t, spec: SPECS[cfg.spec], grid: cfg.grid, laps: cfg.laps, seed, difficulty: cfg.diff, mode: cfg.mode, damage: cfg.mode === 'race' ? 1 : 0.4, banger: cfg.banger, net: !!cfg.net }); this.setWorld(cfg.track, () => buildTrackWorld(t)); sound.music(1 + (t.n % 2)); }
    else if (cfg.k === 'drift') { const t = getTrack(cfg.track); const d = new DriftSim({ track: t, spec: SPECS[cfg.spec], player: cfg.player, rival: cfg.rival, rivalScore: cfg.rivalScore, seed, field: cfg.field }); d.scoreK = cfg.showK ?? 1; d.assist = save.settings.assist; sim = d; this.setWorld(cfg.track, () => buildTrackWorld(t)); sound.music(2); }
    else if (cfg.k === 'derby') { const A = ARENAS.find(a => a.id === cfg.arena)!; sim = new DerbySim({ arena: A, spec: SPECS[cfg.spec], grid: cfg.grid, seed, difficulty: cfg.diff, net: !!cfg.net }); this.setWorld('@' + cfg.arena, () => buildArena(A)); this.view.bowl = A; sound.music(3); }
    else { const s = new StuntSim(cfg.level, cfg.livery); sim = s; this.worldKey = ''; this.setWorld('stunt', () => buildStunt(s)); this.worldKey = ''; this.view.ground = (x, z, y) => s.floor(x, z, y).y; sound.music(3); }
    this.sim = sim; this.view.setCars(sim.cars, sim.player); this.view.mode = save.settings.cam; this.view.orbitFree = 0; this.hud.setup(sim); this.ctl.layout(cfg.k); this.paused = false; this.acc = 0; this.last = 0; this.ctl.show(true); sound.unlock(); sound.engine(sim.player.spec.model);
    this.hud.message(cfg.title, cfg.sub, 'title', 1.6); this.net = cfg.k === 'stunt' ? null : cfg.net ?? null; this.net?.attach(sim);
  }
  /** Computer-only race behind the menus. */
  backdrop(track = 'pine') {
    this.stop(); const cols = [['#e0201b', '#f3dcae', '#ffd21f'], ['#1450c8', '#ffffff', '#ff5a1a'], ['#ffd21f', '#1b1b22', '#e0201b'], ['#12a05a', '#f4f4f4', '#ffd21f'], ['#ff6a1a', '#1c2c6a', '#ffffff'], ['#e8ecf2', '#d8261c', '#1450c8'], ['#14161c', '#e8b730', '#ffffff'], ['#e23a90', '#f4f4f4', '#2ad0e8']], t = getTrack(track);
    const s = new RaceSim({ track: t, spec: SPECS.f1, laps: 99, seed: 4, difficulty: 0.6, mode: 'attract', damage: 0, grid: Array.from({ length: 12 }, (_, i) => ({ name: '', livery: { a: cols[(i + 3) % 8][0], b: cols[(i + 3) % 8][1], c: cols[(i + 3) % 8][2], num: i + 2 }, mods: stdMods(), skill: 1 - i / 12, aggr: 0.4, player: i === 5 })) }); s.player.isPlayer = false;
    for (let i = 0; i < 900; i++) s.step({ steer: 0, gas: 0, brake: 0, hand: false, boost: false }, 0.01); s.ev.length = 0; this.sim = s; this.attract = true; this.setWorld(track, () => buildTrackWorld(t)); this.view.ground = null; this.view.bowl = null; this.view.mode = 'chase'; this.view.setCars(s.cars, s.player); sound.music(0);
  }
  stop() { this.net = null; this.cfg = null; this.done = null; this.sim = null; this.paused = false; this.attract = false; this.hud.hide(); this.ctl.show(false); sound.stopEngine(); }
  private loop = (now: number) => {
    requestAnimationFrame(this.loop); const s = this.sim, net = this.net; if (!s || (this.paused && !(net && this.cfg)) || (this.attract && this.hidden)) { this.last = 0; return; }
    const raw = this.last ? (now - this.last) / 1000 : 1 / 60; this.last = now; const dt = Math.min(raw, 0.1); this.acc = net ? this.acc + raw : Math.min(this.acc + dt, 0.12);
    // On WiFi everyone's clock has to agree, so a slow phone catches up instead of slowing time. After a long gap the car just loses the time.
    if (net?.hold) this.acc = 0; else if (net && this.acc > 0.6) { if (s.time > 0) s.time += this.acc - 0.1; else (s as RaceSim).countdown -= this.acc - 0.1; this.acc = 0.1; }
    const inp = this.paused ? this.coast : this.ctl.read(dt); if (save.settings.assist && s.kind === 'race' && !this.attract) this.assist(s as RaceSim, inp);
    while (this.acc >= STEP) { s.step(inp, STEP); this.acc -= STEP; }
    if (s.ev.length) { this.view.events(s.ev, s); if (!this.attract) { this.hud.events(s.ev, s); this.feel(s); } s.ev.length = 0; }
    if (this.attract) { this.camT += dt; this.view.orbitFree = Math.sin(this.camT * 0.16) * 2.6; }
    if (net && this.cfg) net.frame(s, dt, (a, b) => this.hud.message(a, b, 'info', 1.2));
    this.view.frame(s, dt, this.acc / STEP, raw); if (this.attract) return;
    this.hud.frame(s, dt, this.view.fps, this.view.dpr / this.view.maxDpr); const c = s.player, g = c.gear(); let near = 0, rel = 0; for (const o of s.cars) if (o !== c && !o.out) { const d = Math.hypot(o.x - c.x, o.z - c.z), n = clamp(1 - d / 28, 0, 1); if (n > near) { near = n; rel = o.speed - c.speed; } }
    sound.drive(s.time === 0 ? (c.gas ? 0.8 : 0.2) : g.rpm, c.gas, c.speed, c.skid, c.air, c.boosting, near, rel);
    if (s.over) { const d = this.done, sim = s; this.done = null; this.cfg = null; this.net = null; this.ctl.show(false); sound.stopEngine(); this.hud.hide(); this.paused = true; d?.(sim); }
  };
  /** Gentle nudge back towards the road direction when the driver is not steering hard. */
  private assist(s: RaceSim, inp: { steer: number }) { const c = s.player, t = s.track; if (c.finished || c.speed < 12) return; const j = (c.loc.i + 2 + Math.round(c.speed * 0.3 / 4)) % t.n, w = wrap(Math.atan2(t.tx[j], t.tz[j]) - c.yaw), edge = clamp((Math.abs(c.loc.d) - t.hw * 0.7) / 3, 0, 1) * Math.sign(c.loc.d) * 0.25; inp.steer = clamp(inp.steer + clamp(-w * 1.5 - edge, -0.4, 0.4) * (1 - Math.abs(inp.steer) * 0.8), -1, 1); }
  private feel(s: Sim) {
    const p = s.player, vib = (n: number) => { if (save.settings.vibrate) try { navigator.vibrate?.(n); } catch { /* not supported */ } };
    for (const e of s.ev) { if (e.t === 'hit') { const mine = e.a === p || e.b === p, d = Math.hypot(e.x - p.x, e.z - p.z); if (mine) { sound.hit(e.f); if (e.f > 4) vib(clamp(e.f * 3, 10, 80)); } else if (d < 40 && e.f > 5) sound.hit(e.f * (1 - d / 45) * 0.5); } else if (e.t === 'boom') { sound.boom(clamp(1.2 - Math.hypot(e.x - p.x, e.z - p.z) / 70, 0.1, 1)); vib(70); } else if (e.t === 'land') { sound.hit(e.f * 0.8); vib(clamp(e.f * 2, 10, 60)); } else if (e.t === 'smash') sound.hit(7); }
  }
}
