// Runs the show: loads a place, puts climbers on it, turns thumbs into presses and ticks into pictures.
import * as THREE from 'three';
import { ClimbAnimator } from '../anim/climb';
import { Clips } from '../anim/pose';
import { build, type Plan, type Safety } from '../climb/build';
import { Climber, H, NONE, copyClimb, newClimb, packPress, unpackPress, type Climb, type Press, type Said } from '../climb/climber';
import { RockWorld, type Wall } from '../climb/wall';
import { Athlete, bytes, type Kit } from '../gfx/athlete';
import { Puffs } from '../gfx/puffs';
import { Site, type SiteId } from '../gfx/site';
import { View } from '../gfx/view';
import { Mover, S, copyBody, speedOf } from '../move/body';
import { wrap } from '../move/dmath';
import { evenSkills, tune } from '../move/tuning';
import { Bot, type Nerve } from '../play/bot';
import { RIVALS, star } from '../play/roster';
import { RACE, SCHOOL, placeById, routeById, tide, type Route } from '../play/routes';
import { save, spread, squash, store } from '../save';
import { ambience, buzz, ear, gust, hush, levels, music, settle, sfx, vol, wake } from './audio';
import { Cam } from './camera';
import { Controls } from './controls';
import { Hud, type Spot } from './hud';
import { LESSONS, begin, heard } from './lessons';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), DT = 1 / 60;
/** everybody climbs with the same body, so a time is a time */
export const BODY = tune(evenSkills(7));

/** One climber: the climb the rules know about, and the person you see. */
export class Actor {
  now: Climb; was: Climb; see: Climb; bot: Bot | null = null; run: number[] | null = null; press: Press = NONE; tapes: number[] = []; hot = false;
  constructor(public ath: Athlete, public anim: ClimbAnimator, public cl: Climber, public ox = 0) { this.now = newClimb(cl.wall); this.was = newClimb(cl.wall); this.see = newClimb(cl.wall); }
  before() { copyClimb(this.was, this.now); }
  jump() { copyClimb(this.was, this.now); copyClimb(this.see, this.now); this.anim.reset(); }
  blend(k: number) {
    const A = this.was, B = this.now, V = this.see; copyClimb(V, B); const a = A.b, b = B.b, s = V.b; if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 0.7) return; s.x = lerp(a.x, b.x, k); s.y = lerp(a.y, b.y, k); s.z = lerp(a.z, b.z, k); s.vx = lerp(a.vx, b.vx, k); s.vy = lerp(a.vy, b.vy, k); s.vz = lerp(a.vz, b.vz, k); s.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; s.h = lerp(a.h, b.h, k); s.floor = lerp(a.floor, b.floor, k);
    if (a.s === b.s && b.t >= a.t) { s.t = lerp(a.t, b.t, k); if (b.s === S.Bar || b.s === S.Pole || b.s === S.Hang) { s.p = lerp(a.p, b.p, k); s.q = lerp(a.q, b.q, k); s.ax = lerp(a.ax, b.ax, k); s.ay = lerp(a.ay, b.ay, k); s.az = lerp(a.az, b.az, k); } } let d = b.ph - a.ph; if (d < -0.5) d += 1; else if (d > 0.5) d -= 1; s.ph = (a.ph + d * k + 1) % 1;
    for (const i of [0, 1]) { const p = A.hands[i], q = B.hands[i], o = V.hands[i]; if (p.s !== H.Free && q.s !== H.Free) { o.x = lerp(p.x, q.x, k); o.y = lerp(p.y, q.y, k); o.z = lerp(p.z, q.z, k); } }
  }
}
export type Over = { k: 'route'; id: string; t: number; best: number; medal: number; isBest: boolean; falls: number } | { k: 'race'; won: boolean; t: number; them: number; level: number; best: number } | { k: 'tide'; m: number; best: number; isBest: boolean; t: number } | { k: 'lesson' };
type Mode = 'menu' | 'route' | 'race' | 'tide' | 'lesson';
const AIR: Record<SiteId, 'wind' | 'sea' | 'hall'> = { gym: 'hall', canyon: 'wind', alps: 'wind', sea: 'sea', dusk: 'sea' };
export const medalOf = (r: Route, t: number) => { const i = r.medals.findIndex(m => t <= m); return i < 0 ? 0 : i + 1; };

export class Game {
  view: View; cam: Cam; ctl: Controls; hud: Hud; clips!: Clips; mode: Mode = 'menu'; me: Actor | null = null; rival: Actor | null = null; ghost: Actor | null = null; site!: Site; twin: Site | null = null; wall!: Wall; world!: RockWorld; safety: Safety = 'lead'; route: Route | null = null; paused = false; ready = false; loading = true; fps = 60;
  onOver: (o: Over) => void = () => {}; onPause: () => void = () => {}; onLoad: (on: boolean, name: string) => void = () => {};
  /** for the test tools */ botClass = Bot;
  /** ticks since the clock started, or -1 before the first move */ n = -1; private wait = 0; private done = -1; private told = false; private lesson = 0; private lessonOk = 0; private lessonT = 0; private rising = -7; private level = 0; private themT = 0; private splashT = 0; private beeps = 9;
  private acc = 0; private last = 0; private quality = 1; private frames = 0; private slowFrames = 0; private spent = 0; private puffs!: Puffs; private v3 = new THREE.Vector3(); private stageId = ''; private loaded = ''; private ticket = 0; private ringT = 0; private lastPump = 0; private crawls = 0; private aside = 0;
  constructor(public canvas: HTMLCanvasElement, ui: HTMLElement) {
    const fine = save.set.fine === 'high' || (save.set.fine === 'auto' && !/Android [5-9]\b/.test(navigator.userAgent)); this.view = new View(canvas, fine); this.cam = new Cam(this.view.cam); this.hud = new Hud(ui); this.ctl = new Controls(ui); ui.appendChild(this.hud.root); this.hud.mode('off'); this.puffs = new Puffs(); this.view.scene.add(this.puffs.mesh); this.ctl.onAny = () => { wake(); settle(); }; this.hud.onPause = this.ctl.onPause = () => this.pause(); this.settings();
    document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && this.mode !== 'menu') this.pause(); this.last = 0; });
  }
  settings() { const s = save.set; vol.fx = s.fx; vol.around = s.around; vol.music = s.music; vol.buzz = s.buzz; levels(); this.ctl.left = s.left; this.ctl.size = s.size; this.ctl.layout(); this.cam.sens = s.sens; }
  async boot() { const [j, b] = await Promise.all([bytes('a/moves.json'), bytes('a/moves.bin')]); this.clips = new Clips(JSON.parse(new TextDecoder().decode(j)), b); await this.stage(); this.gauge(); this.ready = true; this.loading = false; requestAnimationFrame(this.frame); }

  // ------------------------------------------------------------------ setting up
  private async place(id: SiteId, plan: Plan, key: string, water?: number) { this.safety = plan.safety; if (this.loaded === key && this.view.site) { this.world = new RockWorld(this.wall); this.site.water = water ?? -1e9; return; } const wall = build(plan), site = await Site.load(this.view.R, id, wall, { fine: this.view.fine, water }); this.wall = wall; this.world = new RockWorld(wall); this.view.use(site); this.site = site; this.loaded = key; }
  private clear() { for (const a of [this.me, this.rival, this.ghost]) if (a) { this.view.scene.remove(a.ath.mesh); a.ath.dispose(); } this.me = this.rival = this.ghost = null; if (this.twin) { this.view.scene.remove(this.twin.group); this.twin.dispose(); this.twin = null; } this.n = -1; this.wait = 0; this.done = -1; this.told = false; this.aside = 0; this.view.cam.clearViewOffset(); this.paused = false; this.acc = 0; this.splashT = 0; this.puffs.clear(); this.hud.say(''); this.hud.hint(''); this.hud.toast(''); this.hud.aim(null, null, null); this.hud.tag(null); }
  private async climber(id: string, water: number, tell: (e: Said) => void, o: { ox?: number; ghost?: boolean; kit?: Kit } = {}) {
    const a = await Athlete.load(id, o.kit ?? star(id).kit); if (o.ghost) { a.mat.transparent = true; a.mat.opacity = 0.34; a.mat.alphaTest = 0; a.mat.depthWrite = false; a.mesh.castShadow = false; } a.mesh.position.x = 0; this.view.scene.add(a.mesh); const cl = new Climber(this.world, this.wall, new Mover(this.world, BODY, e => tell({ ...e, hand: -1, hold: -1 })), this.safety, water, tell); return new Actor(a, new ClimbAnimator(this.clips, a.rig), cl, o.ox ?? 0);
  }
  private async enter(name: string, f: () => Promise<void>) { this.loading = true; this.ticket++; this.ctl.show(false); this.hud.mode('off'); this.onLoad(true, name); try { this.clear(); await f(); this.warm(); } finally { this.loading = false; this.last = 0; this.onLoad(false, name); } }
  /** build everything in sight before the first frame */
  /** Time one small frame before the first real one, so a weak phone starts at a sharpness it can manage. */
  private gauge() { if (save.set.fine === 'high') return; const V = this.view, gl = V.R.getContext(), px = new Uint8Array(4), one = () => { V.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; V.size(innerWidth, innerHeight, 0.5); one(); const t = performance.now(); one(); const ms = performance.now() - t; this.quality = ms > 45 ? 0.3 : ms > 22 ? 0.6 : 1; }
  private warm() { const y = this.me?.now.b.y ?? 0; for (let i = 0; i < 14; i++) { this.site.update(0, this.view.cam.position, y, IDLE_CLIMB, null, 2); this.twin?.update(0, this.view.cam.position, y, IDLE_CLIMB, null, 2); if (!this.site.busy) break; } this.view.R.compile(this.view.scene, this.view.cam); }
  /** somebody climbing behind the menus */
  private async stage() { const t = ++this.ticket, r = routeById('c2'), key = 'c2'; if (this.stageId === save.me && this.loaded === key && this.mode === 'menu' && this.me) return; await this.place(r.place, r.plan, key); if (t !== this.ticket) return; const a = await this.climber(save.me, -1e9, () => {}); if (t !== this.ticket) { a.ath.dispose(); this.view.scene.remove(a.ath.mesh); return; } this.clear(); this.me = a; this.view.scene.add(a.ath.mesh); a.bot = new Bot(a.cl, { pause: 0.55, doubt: 0.5 }, 7); this.stageId = save.me; this.mode = 'menu'; for (let i = 0; i < 330; i++) { a.press = a.bot.think(a.now, DT); a.cl.step(a.now, a.press, DT); } a.jump(); this.cam.snap(a.now.b); this.warm(); }
  menu() { this.mode = 'menu'; this.clear(); this.stageId = ''; this.ctl.show(false); this.hud.mode('off'); ambience(''); music(vol.music > 0); this.loading = true; void this.stage().finally(() => { this.loading = false; this.last = 0; }); }
  /** how high you have to get: standing on top, or a hand on the bell */
  private get goal() { const h = this.wall.holds; return this.safety === 'top' ? h.reduce((m, q) => (q.o >= 0 ? Math.max(m, q.y) : m), 0) - 1.75 : this.wall.top; }
  /** the menu picked another climber */
  dress() { if (this.mode === 'menu' && this.ready && !this.loading) void this.stage(); }
  private begin(mode: Mode) { this.mode = mode; this.stageId = ''; music(false); ambience(AIR[this.site.id]); this.me!.jump(); this.rival?.jump(); this.cam.snap(this.me!.now.b); this.hud.mode(mode as 'route'); this.ctl.show(true); }

  async startRoute(id: string) {
    const r = routeById(id), p = placeById(r.place); await this.enter(r.name, async () => { this.route = r; await this.place(r.place, r.plan, id, p.water); this.me = await this.climber(save.me, p.water ?? -1e9, this.hear); const b = save.best[id]; if (b?.run.length && save.set.ghost) { this.ghost = await this.climber(save.me, p.water ?? -1e9, () => {}, { ghost: true }); this.ghost.run = spread(b.run); } this.begin('route'); });
    this.hud.say(r.name, r.line, 'name', 2600);
  }
  async startRace(level: number) {
    await this.enter('Speed wall', async () => { const plan = RACE[0]; this.route = null; this.level = level; await this.place('gym', plan, 'race'); this.twin = await Site.load(this.view.R, 'gym', this.wall, { fine: this.view.fine, twin: 1, rope: '#e8e24a' }); this.twin.group.position.x = LANE; this.view.scene.add(this.twin.group); this.me = await this.climber(save.me, -1e9, this.hear); this.rival = await this.climber(foeId(level), -1e9, e => this.hear(e, true), { ox: LANE }); this.rival.bot = new Bot(this.rival.cl, RIVALS[level] as Nerve, (Math.random() * 1e6) | 0); this.themT = 0; this.wait = 3.2; this.beeps = 4; this.begin('race'); for (const a of [this.me, this.rival]) { a.now.b.z = 1.05; a.jump(); } });
    this.hud.say('First to the bell', `Against ${star(foeId(this.level)).name}`, 'name', 1500);
  }
  async startTide() { const seed = (Math.random() * 1e9) | 0; await this.enter('High water', async () => { this.route = null; await this.place('dusk', tide(seed), 'tide' + seed, -7); this.rising = -7; this.me = await this.climber(save.me, -7, this.hear); this.begin('tide'); }); this.hud.say('High water', 'The sea is coming up. Climb.', 'name', 2400); }
  async startLesson() { await this.enter('The practice wall', async () => { this.route = null; await this.place('canyon', SCHOOL, 'school'); this.me = await this.climber(save.me, -1e9, this.hear); this.lesson = 0; begin(); this.begin('lesson'); this.teach(); }); }
  /** same route again, from the ground, without loading anything */
  restart() { const a = this.me; if (!a || this.loading) return; if (this.mode === 'lesson' || this.mode === 'race' || this.mode === 'tide') return; Object.assign(a, { now: newClimb(a.cl.wall), tapes: [] }); a.jump(); if (this.ghost) { this.ghost.now = newClimb(a.cl.wall); this.ghost.jump(); } this.n = -1; this.done = -1; this.told = false; this.splashT = 0; this.cam.snap(a.now.b); this.hud.say(''); this.hud.mode('route'); this.ctl.show(true); }
  private teach() { const l = LESSONS[this.lesson], a = this.me!; if (l.at && l.max && (a.now.b.y > l.max || a.now.b.y < l.at[0] - 4 || a.now.topped)) { a.cl.put(a.now, l.at[1], l.at[0]); a.jump(); this.cam.snap(a.now.b); } this.lessonOk = 0; this.lessonT = 0; this.hud.hint(`<b>${l.title}</b>${this.ctl.keysUsed && l.keys ? l.keys : l.text}`); }

  // ------------------------------------------------------------------ playing
  pause() { if (this.mode === 'menu' || this.loading || this.paused || this.done >= 0) return; this.paused = true; this.ctl.release(); this.onPause(); }
  resume() { this.paused = false; this.last = 0; this.ctl.release(); }
  /** sounds, dust, words and shakes for whatever just happened */
  private hear = (e: Said, them = false) => {
    const o = them ? LANE : 0, x = e.x + o, a = them ? this.rival : this.me, gym = this.site.id === 'gym'; if (this.mode === 'menu' || !a) return; const h = e.hold >= 0 ? this.wall.holds[e.hold] : null, near = !them, P = this.puffs;
    switch (e.k) {
      case 'step': sfx.step(x, e.z, e.v, gym && e.y < 0.2 ? 0 : 1); break; case 'land': sfx.land(x, e.z, e.v, 1); if (near) { this.cam.bump(e.v * 0.05); buzz(Math.min(40, e.v * 5)); } if (!gym) P.dust(x, e.y, e.z, 8); break; case 'jump': sfx.jump(x, e.z); break; case 'slide': sfx.slide(x, e.z, e.v); break; case 'vault': case 'climb': sfx.hands(x, e.z, false); break; case 'cut': sfx.cut(x, e.z, e.v, 1); break; case 'grab': sfx.hands(x, e.z, false); if (near) buzz(12); break;
      case 'reach': sfx.reach(x, e.z); break; case 'hold': case 'catch': sfx.slap(x, e.z, e.k === 'catch' ? Math.max(2, e.v) : 0.6, gym); if (h) P.chalk(h.x + o, h.y, h.z, e.k === 'catch' ? 9 : 3); if (near) { buzz(e.k === 'catch' ? 28 : 9); if (e.v > 3) this.cam.bump(0.25); } break;
      case 'none': if (near) { sfx.miss(); buzz(5); } break; case 'leap': sfx.jump(x, e.z); sfx.whoosh(x, e.z, 0.2 + e.v * 0.25); if (near) { save.stats.leaps++; buzz(16); } break; case 'slip': sfx.slip(x, e.z); if (near) { buzz([20, 30, 20]); this.hud.toast(e.v === 2 ? 'That was your only hand' : e.hand < 0 ? 'Slipped' : 'Too tired to hold'); } break; case 'drop': sfx.whoosh(x, e.z, 0.15); break;
      case 'crack': sfx.crack(x, e.z, e.v); if (h) P.dust(h.x + o, h.y, h.z, 4); if (near) buzz(12); break; case 'break': sfx.crumble(x, e.z); if (h) P.dust(h.x + o, h.y, h.z, 14); if (near) { this.cam.bump(0.4); buzz(35); this.hud.toast('It broke'); } break; case 'clip': sfx.clip(x, e.z); if (near) buzz(8); break;
      case 'rope': sfx.catch_(e.v); if (near) { this.cam.bump(0.5); buzz(45); save.stats.falls++; if (this.mode === 'route') this.hud.toast('The rope has you. Push both sticks up, then let go to grab', 2200); } break; case 'kick': case 'launch': sfx.whoosh(x, e.z, 0.2); break;
      case 'bell': sfx.bell(); (them ? this.twin : this.site)?.hit(); if (near) buzz([30, 40, 60]); break; case 'splash': sfx.splash(e.v); P.splash(x, a.cl.water, e.z); if (near) { buzz(50); save.stats.falls++; } break; default: break;
    }
    if (near && this.mode === 'lesson') { heard(e, a.now); const l = LESSONS[this.lesson]; if (!this.lessonOk && l.on?.(e, a.now, a.cl)) this.passed(); }
  };
  private passed() { this.lessonOk = 1.7; this.hud.hint(`<b class="ok">${LESSONS[this.lesson].title}</b>${LESSONS[this.lesson].done}`); sfx.gate(this.lesson); }

  private tick() {
    const a = this.me!; a.before(); this.rival?.before(); this.ghost?.before(); const go = this.wait <= 0;
    if (this.mode === 'menu') { a.press = a.bot!.think(a.now, DT); a.cl.step(a.now, a.press, DT); if (a.now.topped && (this.splashT += DT) > 2.5) { this.splashT = 0; a.now = newClimb(a.cl.wall); a.bot = new Bot(a.cl, { pause: 0.55, doubt: 0.5 }, (Math.random() * 999) | 0); for (let i = 0; i < 260; i++) a.cl.step(a.now, a.bot.think(a.now, DT), DT); a.jump(); this.cam.snap(a.now.b); } return; }
    if (!go) { this.wait -= DT; const k = Math.ceil(this.wait); if (k < this.beeps && k <= 3) { this.beeps = k; sfx.beep(k <= 0); this.hud.say(k > 0 ? String(k) : 'Go', '', k > 0 ? '' : 'good', k > 0 ? 0 : 600); if (k <= 0) { this.wait = 0; this.n = 0; } } }
    let i = this.ctl.read(); if (this.done >= 0) i = NONE; if (!go) i = NONE; if (this.n < 0 && go && (i.lx || i.ly || i.rx || i.ry || i.jump)) { this.n = 0; if (this.mode === 'route' || this.mode === 'tide') this.hud.say(''); }
    const code = packPress(i); a.press = unpackPress(code); if (this.n >= 0 && this.done < 0) { a.tapes.push(code); this.n++; } if (a.now.b.s === S.Out) { this.splashT += DT; if (this.mode === 'route' && this.splashT > 0.75) { a.cl.again(a.now); this.splashT = 0; a.jump(); this.hud.toast('Back to the last ledge'); } } a.cl.step(a.now, a.press, DT); a.hot = true;
    if (this.ghost && this.n >= 0) { const g = this.ghost, code2 = g.run![this.n - 1]; if (code2 !== undefined) { g.press = unpackPress(code2); if (g.now.b.s === S.Out && g.now.b.t > 0.74) { g.cl.again(g.now); g.jump(); } g.cl.step(g.now, g.press, DT); } else if (this.n > g.run!.length + 40) g.ath.mesh.visible = false; }
    if (this.rival) { const r = this.rival; r.press = go ? r.bot!.think(r.now, DT) : NONE; r.cl.step(r.now, r.press, DT); if (r.now.topped && !this.themT) { this.themT = this.n / 60; if (this.done < 0) this.hud.toast(`${star(foeId(this.level)).name.split(' ')[0]} got there first`, 1800); } }
    if (this.mode === 'tide') { if (this.n > 0 && this.done < 0) { const m = Math.max(0, this.rising); this.rising += DT * Math.min(1.05, 0.3 + m * 0.0055 + this.n / 60 * 0.0012); this.rising = Math.max(this.rising, a.now.b.y - 17); } a.cl.water = this.site.water = this.rising; }
    if (this.mode === 'lesson') { const l = LESSONS[this.lesson]; if (a.now.topped && l.at && !this.lessonOk && a.now.b.t > 0.8) this.teach(); if (this.lessonOk > 0) { if ((this.lessonOk -= DT) <= 0) { if (++this.lesson >= LESSONS.length) { this.lesson--; save.learned = true; store(); if (this.done < 0) { this.done = 0; this.result = { k: 'lesson' }; } } else this.teach(); } } else if (l.hold?.(a.now, a.press, a.cl)) { if ((this.lessonT += DT) >= (l.secs ?? 0.1)) this.passed(); } else this.lessonT = 0; }
    // the end
    if (this.done < 0) { if (this.mode === 'route' || this.mode === 'race') { if (a.now.topped) { this.done = 0; this.finish(); } } else if (this.mode === 'tide' && (a.now.b.s === S.Out || a.now.topped)) { this.done = 0; this.finish(); } if (this.mode === 'race' && this.themT && this.n / 60 > this.themT + 25) { this.done = 0; this.finish(); } } else { this.done += DT; if (this.done > (this.mode === 'tide' ? 1.3 : this.mode === 'lesson' ? 0.4 : 2.1) && !this.told) { this.told = true; this.hud.mode('off'); this.ctl.show(false); this.onOver(this.result!); } }
  }
  private result: Over | null = null;
  private finish() {
    const a = this.me!, t = this.n / 60; this.hud.aim(null, null, null); this.hud.hint(''); save.stats.metres += Math.round(a.now.high);
    if (this.mode === 'route') { const r = this.route!, was = save.best[r.id], isBest = !was || t < was.t; if (isBest) save.best[r.id] = { t, falls: a.now.falls, run: squash(a.tapes) }; const m = medalOf(r, t); this.result = { k: 'route', id: r.id, t, best: save.best[r.id].t, medal: m, isBest, falls: a.now.falls }; this.hud.say(t.toFixed(2), isBest && was ? 'Your best yet' : r.name, 'good'); sfx.up(); if (m === 1) sfx.cheer(0.8); }
    else if (this.mode === 'race') { const won = a.now.topped && !this.themT; if (won && !(save.race[this.level] <= t)) save.race[this.level] = t; this.result = { k: 'race', won, t: a.now.topped ? t : 0, them: this.themT, level: this.level, best: save.race[this.level] ?? 0 }; this.hud.say(won ? 'You win' : 'Beaten', a.now.topped ? t.toFixed(2) : '', won ? 'good' : 'bad'); won ? sfx.up() : sfx.sad(); if (won) sfx.cheer(); }
    else { const m = Math.max(0, a.now.high), isBest = m >= 1 && m > save.tide; if (isBest) save.tide = m; this.result = { k: 'tide', m, best: save.tide, isBest, t }; this.hud.say(`${m.toFixed(0)} m`, isBest ? 'Your best yet' : '', isBest ? 'good' : ''); } store();
  }

  // ------------------------------------------------------------------ drawing
  private frame = (t: number) => { requestAnimationFrame(this.frame); const real = this.last ? Math.min(0.5, (t - this.last) / 1000) : DT; this.last = t; if (this.loading) return; this.step(Math.min(0.1, real), real); };
  step(dt: number, whole = dt) {
    if (!this.me) return; const R = this.view, w = innerWidth, h = innerHeight; this.watch(dt, whole); const cap = save.set.fine === 'low' ? 1 : save.set.fine === 'high' ? 2 : 1.75; R.size(w, h, Math.max(0.5, Math.min(devicePixelRatio || 1, cap) * this.quality));
    if (!this.paused) { this.acc += dt; let k = 0; while (this.acc >= DT && k++ < 6) { this.acc -= DT; this.tick(); } if (k >= 6) this.acc = 0; } const u = this.paused ? 1 : this.acc / DT, d = this.paused ? 0 : dt; if (!this.me) return;
    this.draw(this.me, u, d); if (this.ghost) this.draw(this.ghost, u, d); if (this.rival) this.draw(this.rival, u, d);
    const m = this.me, b = m.see.b, C = this.site, surf = (x: number, y: number) => C.cliff.z(clamp(x, this.wall.x0 - 20, this.wall.x1 + 20), Math.max(this.wall.low + 0.1, y)); const ox = this.ctl.orbitX, oy = this.ctl.orbitY; this.ctl.orbitX = this.ctl.orbitY = 0;
    if (this.done >= 0 && (this.mode === 'route' || this.mode === 'lesson') && !this.paused) this.cam.circle(b, this.done, d || DT, surf); else this.cam.update(b, d || 1e-4, { ox, oy, up: clamp(m.press.ly + m.press.ry, -0.6, 1), surface: surf, floor: this.mode === 'tide' ? this.rising : C.water > -1e8 ? C.water : 0, load: m.see.load, wide: this.mode === 'race' ? 1.12 : this.mode === 'menu' ? 0.92 : 1, shift: this.mode === 'race' ? (innerWidth > innerHeight ? -1.5 : -0.8) : this.mode === 'menu' && innerWidth > innerHeight ? -1.7 : 0 });
    { const to = this.told && w > h ? 0.2 : 0; this.aside += (to - this.aside) * (1 - Math.exp(-dt * 5)); const lift = this.mode === 'menu' && h > w ? 0.17 : 0; if (this.aside > 0.003 || lift) R.cam.setViewOffset(w, h, -this.aside * w, lift * h, w, h); else if (R.cam.view?.enabled) { this.aside = 0; R.cam.clearViewOffset(); } } // make room for the result card, or the menu in portrait
    const c = R.cam.position; ear.x = c.x; ear.z = c.z; ear.yaw = Math.PI; const tie = m.anim.tie, top = m.cl.rope(m.see), rope = this.safety === 'none' || (this.safety === 'lead' && b.on && b.y < 0.1 && m.see.clip < 0) ? null : { ...tie, clip: m.see.clip, from: this.safety === 'top' ? top : null, tight: +(b.s === S.Rope) }; C.update(d, c, b.y, m.see, rope, 1);
    if (this.twin && this.rival) { const r = this.rival, t = r.anim.tie; this.twin.update(d, c, r.see.b.y, r.see, { ...t, clip: -1, from: r.cl.rope(r.see), tight: 0 }, 1); } this.puffs.update(d); if (this.mode !== 'menu') gust(clamp(b.y / 45, 0, 0.5) + clamp(speedOf(b) * 0.02 + Math.max(0, -b.vy) * 0.09, 0, 1)); R.follow(this.mode === 'race' ? b.x + LANE / 2 : b.x, b.y, b.z, this.mode === 'race' ? 7 : 4.6); this.words(m, d); R.draw();
  }
  private draw(a: Actor, u: number, dt: number) { a.blend(u); const c = a.see, b = c.b, pk = a.cl.peek(a.now, a.press), S0 = this.site; a.anim.climb(b, dt, this.world, { mood: b.on && c.topped && c.b.y > 1 ? (a === this.me || a === this.rival ? 'cheer' : 'stand') : b.on ? 'stand' : undefined }, { c, cl: a.cl, z: (x, y) => S0.cliff.z(x, y), stick: { x: clamp(a.press.lx + a.press.rx, -1, 1), y: clamp(a.press.ly + a.press.ry, -1, 1) }, want: ([0, 1] as const).map(k => { const q = a.now.hands[k]; if (b.s === S.Rock || b.s === S.Rope) return pk.hands[k]; if ((!q.was && q.buf <= 0) || (!k && b.on && !pk.hands[0])) return null; if (pk.hands[k]) return pk.hands[k]; const x = b.x + (k ? 0.2 : -0.2) + q.ax * 0.62, y = b.y + 1.5 + q.ay * 0.62; return { x, y, z: Math.max(S0.cliff.z(x, y) + 0.08, b.z - 0.55) }; }), rope: a.cl.rope(c) }); a.ath.pose(a.ox); }
  private over = [-1, -1];
  private spot(x: number, y: number, z: number): Spot { const v = this.v3.set(x, y, z).project(this.view.cam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; }
  private words(m: Actor, dt: number) {
    if (this.mode === 'menu') return; const c = m.now, b = c.b, H0 = this.goal, on = this.done < 0 && !this.paused, P = m.cl.peek(c, m.press), t = this.n < 0 ? 0 : this.n / 60, hot = Math.max(c.hands[0].pump, c.hands[1].pump); 
    if (hot > 0.8 && this.lastPump <= 0.8 && on) { sfx.heart(0.9); buzz(18); } this.lastPump = hot; this.ringT += dt; const at = (h: { x: number; y: number; z: number } | null, m?: Spot['m']) => (h ? { ...this.spot(h.x, h.y + 0.02, h.z + 0.04), m } : null), rock = b.s === S.Rock, show = on && save.set.aim;
    // each hand: bright ring, let go here and it grips. Dashed, nothing there. Faint, where it could go next
    const rings = ([0, 1] as const).map(k => { const q = c.hands[k], h = P.hands[k], over = !!h && (rock ? q.s === H.Reach : q.was || q.buf > 0); if (over && on && this.over[k] !== h!.i) buzz(6); this.over[k] = over ? h!.i : -1; if (on) this.ctl.hand(k, { name: rock ? (q.s === H.On ? 'Holding' : q.s === H.Reach ? (over ? 'Let go' : 'Reaching') : q.s === H.Moving ? 'Gripping' : 'Hand off') : b.s === S.Rope ? (over ? 'Let go' : 'Pull up') : !b.on && b.s !== S.Pole && b.s !== S.Bar ? (over ? 'Let go' : 'Reach') : k ? (over ? 'Let go' : 'Reach') : b.s === S.Pole ? 'Climb' : b.s === S.Bar ? 'Swing' : over ? 'Let go' : 'Walk', grip: rock && (q.s === H.On || q.s === H.Moving), over, pump: q.pump }); if (!show || (rock && q.s === H.Moving)) return null; if (rock && q.s === H.Reach && !h) { const p = m.cl.spot(c, k, q.ax, q.ay); return at({ ...p, z: this.wall.z(p.x, p.y) }, 'miss'); } return at(h, over ? undefined : 'idle'); }); this.hud.aim(rings[0], rings[1], show ? at(P.far) : null);
    const word = (t: string) => (t && save.set.hints ? t[0].toUpperCase() + t.slice(1) : ''); this.ctl.hint('jump', word(P.jump), !!P.far || P.jump === 'climb up' || c.load > 0); this.ctl.hint('slide', rock || b.s === S.Leap ? null : word(P.slide)); // on the rock, dropping is just pushing both sticks
    const y = Math.max(0, b.y); if (this.mode === 'route') { this.hud.line(t.toFixed(this.done >= 0 ? 2 : 1), `${y.toFixed(0)} of ${H0.toFixed(0)} m`); this.hud.height(y / H0, { ghost: this.ghost && this.ghost.ath.mesh.visible ? this.ghost.now.b.y / H0 : undefined, sea: undefined }); }
    else if (this.mode === 'race') { this.hud.line(t.toFixed(1), `${y.toFixed(0)} of ${H0.toFixed(0)} m`); const r = this.rival!; this.hud.height(y / H0, { rival: r.now.b.y / H0 }); const s = this.spot(r.see.b.x + LANE, r.see.b.y + 2.05, r.see.b.z); this.hud.tag({ ...s, name: star(foeId(this.level)).name.split(' ')[0] }); }
    else if (this.mode === 'tide') { const gap = b.y - this.rising; this.hud.line(`${c.high.toFixed(0)} m`, gap > 0 ? `Sea ${gap.toFixed(0)} m below` : '', gap < 4); this.hud.height(clamp((b.y - this.rising) / 20 + 0.05, 0, 1), { sea: 0.05 }); if (gap < 3.5 && this.ringT > 0.8 && on) { this.ringT = 0; sfx.heart(0.7); } }
  }
  /** Keep it smooth: draw fewer pixels on a phone that cannot keep up. */
  private watch(dt: number, whole: number) {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05; if (save.set.fine === 'high') return; if (whole > 1.5) { this.frames = this.slowFrames = this.spent = 0; if (++this.crawls > 1) this.quality = 0.3; return; } this.crawls = 0; // one long gap is loading, two in a row is a device that cannot cope
    this.frames++; this.spent += whole; if (dt > 1 / 48) this.slowFrames++;
    if (this.spent < 2.5 && !(this.spent > 0.9 && this.frames < this.spent * 14)) return; const rate = this.frames / this.spent, r = this.slowFrames / this.frames, q = this.quality; if (rate < 14) this.quality = Math.max(0.3, q * 0.55); else if (rate < 32) this.quality = Math.min(q, Math.max(0.45, q - 0.22)); else if (r > 0.3) this.quality = Math.min(q, Math.max(0.55, q - 0.1)); else if (r < 0.02 && q < 1 && rate > 58) this.quality = Math.min(1, q + 0.04); this.frames = this.slowFrames = this.spent = 0;
  }
}
/** how far apart the two race walls stand */
export const LANE = -5.1;
const IDLE_CLIMB = { weight: {}, broke: [] };
export const foeId = (level: number) => { const l = ['axel', 'juno', 'dre', 'isla']; return l.find((x, i) => i >= level && x !== save.me) ?? 'kai'; };
void copyBody;
