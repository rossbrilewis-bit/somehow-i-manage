// Puts it all together: loading a place, running the ride at a steady rate, sound, dust, ghosts, rivals, and what the menus need to know.
import * as THREE from 'three';
import { Fx } from '../gfx/fx';
import { Garage, STAND } from '../gfx/garage';
import { makeGear, type Gear, type Look } from '../gfx/gear';
import { plain, quality } from '../gfx/mat';
import { PLACES, type PlaceId } from '../gfx/places';
import { View, seat } from '../gfx/view';
import { World } from '../gfx/world';
import { STORY, bits, chapter, gain, goalText, lookOf, medalOf, pay, progress, skillsFor, type Goal } from '../play/career';
import { BENCH, street, yard, type Step } from '../play/lessons';
import { MEDALS } from '../play/medals';
import { build, route as routeOf, type Route } from '../play/routes';
import { keepGhost, readGhost, save, store } from '../save';
import { Bot } from '../sim/bot';
import { draft, type Course, type Sport } from '../sim/course';
import { DT, Ride, flatSkills, idle, type Said } from '../sim/ride';
import { ambience, buzz, heat, hush, levels, music, rolling, sfx, still, vol, wake, type Around } from './audio';
import { Between } from './between';
import { Spirit, Tape } from './ghost';
import { Hud } from './hud';
import { Touch } from './touch';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), num = (n: number) => Math.round(n).toLocaleString('en-GB');
export type Mode = 'menu' | 'bench' | 'street' | 'run';
export interface Over { kind: 'run' | 'lesson'; sport: Sport; route?: Route; chapter?: string; title: string; score: number; best: number; isBest: boolean; medal: number; next: number; combo: number; bails: number; airs: number; tricks: number; cash: number; xp: number; up: number; goals: { text: string; done: boolean; had: boolean; cash: number }[]; passed: boolean; first: boolean; rival?: { name: string; score: number; won: boolean } }
const AROUND: Record<PlaceId, Around> = { suburb: 'open', park: 'open', canyon: 'open', city: 'town', docks: 'town', arena: 'crowd', yard: 'cold', resort: 'cold', village: 'crowd', peak: 'cold', pipe: 'crowd' };
const WORDS = ['Try again.', 'Up you get.', 'Shake it off.', 'Again.'];
interface Extra { ride: Ride; gear: Gear }
export class Game {
  view: View; ctl: Touch; hud: Hud; mode: Mode = 'menu'; ready = false; loading = false; paused = false; ride!: Ride; course!: Course; world: World | null = null; garage!: Garage; gear!: Gear; fx = new Fx(); route: Route | null = null; chapter: string | null = null; auto = false; quality = 1; fps = 60;
  onLoad: (on: boolean, name: string) => void = () => {}; onPause: () => void = () => {}; onOver: (o: Over) => void = () => {};
  private acc = 0; private last = 0; private rolling = false; private over = -1; private told = false; private tape: Tape | null = null; private ghost: (Spirit & { gear?: Gear }) | null = null; private ghostGear: Gear | null = null; private rival: (Extra & { bot: Bot; name: string }) | null = null; private bot: Bot | null = null; private goals: Goal[] = []; private met: boolean[] = [];
  private steps: Step[] = []; private at = 0; private n = 0; private m: Record<string, number> = {}; private wait = 0; private a = 0.55; private job = 0; private stand: Course; private skin: ReturnType<Course['skinAt']> = 'concrete'; private dust = new THREE.Color(); private spark = new THREE.Color('#ffc861'); private white = new THREE.Color('#ffffff'); private track = new THREE.MeshStandardMaterial({ color: '#b4c4dc', roughness: 1, transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); private dustT = 0; private frames = 0; private slowFrames = 0; private spent = 0; private crawls = 0; private worldKey = ''; private front: { sport: Sport; look: Look | null } = { sport: 'bmx', look: null };
  constructor(canvas: HTMLCanvasElement, play: HTMLElement) {
    const low = save.set.fine === 'low' || ((navigator as any).deviceMemory ?? 8) <= 3; this.view = new View(canvas, !low); quality.aniso = low ? 2 : 8; if (low) this.quality = 0.8; this.ctl = new Touch(play); this.hud = new Hud(play); this.ctl.onAny = wake; this.hud.onPause = () => this.pause(); this.hud.onAgain = () => { if (this.mode === 'run') this.restart(); };
    this.view.scene.add(this.fx.group); this.stand = draft('bmx', 5, 'concrete', 'ply').flat(40).done(); this.settings(); document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden) this.pause(); this.last = 0; });
  }
  settings() { const s = save.set; vol.fx = s.fx; vol.around = s.around; vol.music = s.music; vol.buzz = s.buzz; levels(); this.ctl.sens = s.sens; }
  async boot() {
    requestAnimationFrame(this.frame); this.loading = true; await Promise.all([document.fonts.load('700 40px "Barlow Condensed"').catch(() => 0)]); this.garage = await Garage.load(this.view.R); this.view.use(this.garage); this.show(save.sport); await this.warm(() => true); this.loading = false; this.ready = true; this.onLoad(false, ''); ambience(''); music(save.sport, 0.8);
  }
  // ------------------------------------------------------------------ the garage
  /** put a machine on the rug. look: try a paint on without buying it */
  show(sport: Sport, look: Look | null = null) { this.front = { sport, look }; if (this.gear) this.unload(this.gear); this.stand.sport = sport; this.ride = new Ride(this.stand, flatSkills(3)); this.ride.put(STAND, 0); this.gear = makeGear(sport, look ?? lookOf(sport)); this.view.scene.add(this.gear.root); this.gear.show(this.ride, 1); }
  private unload(g: Gear) { this.view.scene.remove(g.root); g.root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); for (const m of g.mats) m.dispose(); }
  menu(sport: Sport = this.front.sport) {
    this.job++; this.loading = false; this.clear(); this.mode = 'menu'; this.paused = false; this.told = false; this.over = -1; this.hud.show(false); this.ctl.on = false; this.ctl.clear(); if (this.world) { this.view.drop(); this.world = null; this.worldKey = ''; } this.view.use(this.garage); this.show(sport); still(); ambience(''); music(sport, 0.8);
  }
  private clear() { this.fx.clear(); this.fx.untrack(); if (this.ghostGear) this.unload(this.ghostGear); this.ghostGear = null; this.ghost = null; if (this.rival) this.unload(this.rival.gear); this.rival = null; this.tape = null; this.bot = null; this.goals = []; this.steps = []; }

  // ------------------------------------------------------------------ getting into a place
  /** Hand everything to the graphics chip while the loading screen is still up, or the first moments of a run would stick. */
  private async warm(on: () => boolean) {
    const { R, scene, cam } = this.view, breath = () => new Promise(ok => setTimeout(ok)), culled: THREE.Object3D[] = [], hid: THREE.Object3D[] = [], texs = new Set<THREE.Texture>(); this.fit(); this.pose(0); R.compile(scene, cam); await breath(); if (!on()) return;
    scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } if (!o.visible) { hid.push(o); o.visible = true; } for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture && !(v as any).isRenderTargetTexture) texs.add(v as THREE.Texture); });
    try { for (const t of texs) { if ((t.image as any)?.width) R.initTexture(t); await breath(); if (!on()) return; } R.shadowMap.needsUpdate = true; this.view.draw(); R.getContext().finish(); } finally { for (const o of culled) o.frustumCulled = true; for (const o of hid) o.visible = false; }
  }
  /** leaving while it loads calls the whole thing off */
  private async enter(name: string, f: (on: () => boolean) => Promise<void>) { const j = ++this.job, on = () => j === this.job; this.loading = true; this.hud.show(false); this.ctl.on = false; still(); this.onLoad(true, name); try { this.clear(); await new Promise(ok => setTimeout(ok, 30)); await f(on); if (on()) await this.warm(on); } finally { if (on()) { this.loading = false; this.last = 0; this.acc = 0; this.onLoad(false, name); } } return on(); }
  private async place(c: Course, id: PlaceId, key: string, on: () => boolean) { if (this.worldKey === key && this.world) return; const w = await World.load(this.view.R, c, id, this.view.fine); if (!on()) { w.dispose(); return; } this.view.use(w); this.world = w; this.worldKey = key; }
  private mount(c: Course, sport: Sport) { if (this.gear) this.unload(this.gear); this.course = c; this.gear = makeGear(sport, lookOf(sport)); this.view.scene.add(this.gear.root); if (sport === 'snow') this.fx.track(this.track, 0.13); if (sport === 'ski') this.fx.track(this.track, 0.05, 0.13); this.front = { sport, look: null }; }
  /** a route, for its own sake or as part of the story */
  async startRun(id: string, ch: string | null = null) {
    const r = routeOf(id), info = ch ? chapter(ch) : null; const here = await this.enter(info ? info.ch.title : r.name, async on => {
      const c = this.worldKey === id && this.course ? this.course : build(r); await this.place(c, r.place, id, on); if (!on()) return; this.mount(c, r.sport); this.route = r; this.chapter = ch; this.mode = 'run'; this.goals = info ? (info.ch.goals as Goal[]) : [];
      const V = info?.ch.rival; if (V) { const L: Look = { ...lookOf(r.sport), a: '#f04a3a', b: '#f04a3a', c: '#7a1410', trim: '#15161a', shine: 0 }, g = this.glass(makeGear(r.sport, L), '#ff6a52'); this.view.scene.add(g.root); this.rival = { gear: g, name: V.name, ride: null as unknown as Ride, bot: null as unknown as Bot }; }
      else if (save.set.ghost) { const code = readGhost(id); if (code) try { this.ghost = new Spirit(c, code); this.ghostGear = this.glass(makeGear(r.sport, lookOf(r.sport)), '#8fe6ff'); this.view.scene.add(this.ghostGear.root); } catch (e) { console.warn('ghost', e); this.ghost = null; } }
      this.restart(true);
    }); if (!here) return; music(r.sport, 0.62); ambience(AROUND[r.place]); this.hud.show(true, 'run'); this.reset();
  }
  /** see-through, for ghosts and rivals */
  private glass(g: Gear, tint: string) { const c = new THREE.Color(tint); for (const m of g.mats as THREE.MeshStandardMaterial[]) { m.transparent = true; m.opacity = 0.42; m.depthWrite = true; m.color?.lerp(c, 0.45); if (m.emissive) { m.emissive.copy(c); m.emissiveIntensity = 0.22; } } g.root.traverse(o => { o.castShadow = false; }); return g; }
  async startLesson(ch: string) {
    const { sport, ch: C } = chapter(ch); if (C.bench !== 'st') { this.menu(sport); this.mode = 'bench'; this.chapter = ch; this.route = null; this.steps = BENCH[sport][C.bench!]; this.ride = new Ride(this.stand, skillsFor(sport), e => this.said(e)); this.ride.hangAt(STAND, sport === 'bmx' ? 0.75 : 0.95); this.begin('bench'); music(sport, 0.45); return; }
    const c = yard(sport), here = await this.enter(C.title, async on => { await this.place(c, sport === 'snow' || sport === 'ski' ? 'yard' : 'suburb', 'yard-' + sport, on); if (!on()) return; this.mount(c, sport); this.mode = 'street'; this.route = null; this.chapter = ch; this.steps = street(sport); this.ride = new Ride(c, skillsFor(sport), e => this.said(e)); this.ride.put(6, 0); }); if (!here) return; music(sport, 0.45); ambience(sport === 'snow' || sport === 'ski' ? 'cold' : 'open'); this.begin('lesson'); this.view.cut();
  }
  private begin(kind: 'bench' | 'lesson') { this.at = this.n = 0; this.m = { left: 0, right: 0, dist: 0, since: 0, both: 0 }; this.over = -1; this.told = false; this.paused = false; this.wait = 0; this.rolling = true; this.hud.show(true, kind); this.ctl.on = true; this.ctl.clear(); this.ctl.input = idle(); this.tellStep(); }
  /** the same route again, straight away */
  restart(quiet = false) {
    const r = this.route; if (!r) return; const c = this.course; this.ride = new Ride(c, skillsFor(r.sport), e => this.said(e), 1 + save.stats.runs); this.ride.put(c.start, 0.5); this.tape = new Tape(this.ride); if (this.rival) { const V = chapter(this.chapter!).ch.rival!; this.rival.ride = new Ride(c, flatSkills(V.power), () => {}, V.seed); this.rival.bot = new Bot(this.rival.ride, V.skill, V.seed); } if (this.auto) this.bot = new Bot(this.ride, 0.55, 3); if (!quiet) this.reset();
  }
  private reset() { this.rolling = false; this.over = -1; this.told = false; this.paused = false; this.acc = 0; this.wait = 0; this.met = this.goals.map(() => false); this.fx.clear(); this.view.cut(); this.hud.show(true, 'run'); this.hud.ready(!this.auto); this.ctl.on = true; this.ctl.clear(); this.ctl.input = idle(); heat(0); }
  pause() { if (this.mode === 'menu' || this.paused || this.loading || this.told || !this.ready) return; this.paused = true; still(); this.ctl.on = false; this.ctl.clear(); this.onPause(); }
  resume() { this.paused = false; this.ctl.on = true; this.last = 0; }

  // ------------------------------------------------------------------ what just happened
  private said(e: Said) {
    const r = this.ride, s = r.sport, g = this.gear.root.position, H = this.hud, skin = this.skin; if (this.over >= 0 && e.k !== 'bank' && e.k !== 'bump') return;
    switch (e.k) {
      case 'pop': sfx.pop(s, e.perfect); buzz(e.perfect ? 16 : 9); if (e.perfect) H.small('Perfect pop', 'good'); break;
      case 'launch': this.ctl.rest(); break;
      case 'land': { this.ctl.rest(); sfx.land(s, e.v, skin, e.q !== 'sketchy'); buzz(clamp(e.v * 3, 8, 34)); this.view.shake = Math.max(this.view.shake, clamp(e.v / 14, 0, 0.8)); this.puff(clamp(e.v / 9, 0.2, 1) * (e.air > 0.3 ? 14 : 5), 1.6); if (e.air > 0.6) { if (e.q === 'perfect') H.small('Perfect landing', 'good'); else if (e.q === 'sketchy') H.small('Sketchy', 'bad'); } if (e.big && e.q !== 'sketchy') sfx.cheer(this.route && AROUND[this.route.place] === 'crowd' ? 0.8 : 0.25); break; }
      case 'spin': sfx.flick(s); break; case 'catch': sfx.catch_(s, e.ok > 0); buzz(e.ok ? 14 : 8); if (this.mode !== 'bench' && e.ok) H.small('Clean catch', 'good'); break; case 'fumble': sfx.fumble(); buzz([10, 30, 10]); H.small('Fumbled', 'bad'); break;
      case 'grab': sfx.catch_(s, false); buzz(8); break; case 'letgo': break;
      case 'grind': sfx.rail(e.rail.kind); buzz(18); break; case 'offrail': if (e.slip) H.small('Lost it', 'bad'); break; case 'offman': if (e.slip) H.small('Lost it', 'bad'); break;
      case 'trick': { H.say(e.name, num(e.pts), e.q === 'perfect' ? 'gold' : ''); heat(clamp(r.pending / 4000, 0, 1)); const b = save.career[s].book; b[e.name] = (b[e.name] ?? 0) + 1; save.stats.tricks++; break; }
      case 'gap': H.small(e.name, 'gap'); sfx.gap(); break;
      case 'bank': if (e.pts >= 100 && this.mode !== 'bench') { sfx.bank(clamp(e.pts / 9000, 0, 1)); if (e.pts > 3000) sfx.cheer(clamp(e.pts / 12000, 0.2, 1)); if (e.names.length > 1) H.small('+' + num(e.pts), 'good'); } heat(0); break;
      case 'lost': H.clearCombo(); if (e.pts > 200) sfx.lost(); heat(0); break;
      case 'bail': sfx.crash(s, e.v); buzz([40, 40, 60]); this.view.shake = 1; this.puff(18, 2.6); H.clearCombo(); H.say(e.why, this.mode === 'street' ? WORDS[r.bails % 4] : '', 'bad'); save.stats.bails++; break;
      case 'again': this.view.cut(); this.fx.clear(); this.ctl.rest(); break; case 'bump': sfx.bump(e.v); this.puff(3, 0.8); break; case 'revert': sfx.revert(s); this.puff(5, 1.2); break;
      case 'finish': H.small(''); break;
    } void g;
    const S = this.steps[this.at]; if (S?.on && this.wait <= 0 && S.on(e, r)) this.stepDone();
  }
  private puff(n: number, v: number) { const p = this.gear.root.position, k = this.skin, sn = k === 'snow', r = this.ride, w = this.course && this.mode !== 'bench' ? this.course.world(r.s, r.u) : null; if (!w) return; void p; const o = sn ? { life: 0.8, size: 0.16, grow: 0.7, a: 0.55, g: 0.45 } : k === 'dirt' ? { life: 0.9, size: 0.2, grow: 1, a: 0.34, g: 0.12 } : { life: 0.5, size: 0.12, grow: 0.5, a: 0.16, g: 0.08 }; this.dust.set(sn ? '#ffffff' : k === 'dirt' ? '#c98a62' : '#b9b4aa'); const f = Math.min(1, r.v / 12) * 2.4; this.fx.burst(w.x, r.y, w.z, Math.round(n), v, this.dust, o, Math.sin(w.t) * f, -Math.cos(w.t) * f); }

  // ------------------------------------------------------------------ one tick, 120 a second
  private tick() {
    const r = this.ride; this.now.keep(r); if (this.rival) this.then.keep(this.rival.ride); const i = this.bot ? this.bot.think(DT) : this.ctl.input; if (this.mode === 'menu') return;
    if (this.mode === 'run' && !this.rolling) { if (this.bot || (i.f.on && i.b.on)) { this.rolling = true; this.hud.ready(false); this.ctl.rest(); sfx.beep(true); wake(); } else { i.flicks.length = 0; return; } }
    if (r.mode === 'ground' && !r.man && !r.c.pipeAt(r.s)) this.ctl.ease(DT); if (this.over < 0 || r.mode !== 'bail') r.step(i, DT); if (this.tape && this.over < 0) this.tape.tick(); if (this.rival && this.rival.ride.mode !== 'done') this.rival.ride.step(this.rival.bot.think(DT), DT);
    if (this.steps.length && this.over < 0) this.lesson(i); if (this.mode === 'run' && this.over < 0) { this.goals.forEach((g, k) => { if (!this.met[k] && g.k !== 'beat' && g.k !== 'clean' && g.k !== 'finish') { const [a, b] = progress(g, r); if (a >= b) { this.met[k] = true; sfx.gap(); this.hud.small(goalText(g), 'good'); } } }); if (r.mode === 'done') this.finish(); }
    if (this.over >= 0) { this.over += DT; if (this.over > (this.mode === 'run' ? 1.5 : 1.1) && !this.told) { this.told = true; this.ctl.on = false; this.ctl.clear(); this.hud.show(false); still(); this.onOver(this.result!); } }
  }
  private lesson(i: { f: { on: boolean }; b: { on: boolean } }) {
    const r = this.ride, S = this.steps[this.at], m = this.m; if (!S) return; if (this.wait > 0) { this.wait -= DT; return; } m.both = i.f.on && i.b.on ? m.both + DT : 0; m.since += DT; if (r.mode === 'ground') { m.dist += r.v * DT; m.left = Math.max(m.left, -r.steer); m.right = Math.max(m.right, r.steer); } if (this.mode === 'street') { r.score = 0; if (r.s > this.course.finish - 6 && r.mode !== 'bail') { r.bank(); r.put(6); this.view.cut(); } }
    if (S.at?.(r, m)) this.stepDone(); if (this.mode === 'bench' && !i.f.on && !i.b.on && Math.abs(r.wSpin) + Math.abs(r.wFlip) < 0.6) r.unwind();
  }
  private stepDone() { const S = this.steps[this.at], r = this.ride; this.n++; sfx.bank(this.n / S.n); buzz(12); if (this.mode === 'bench') { r.unwind(); } if (this.n < S.n) { this.wait = 0.05; this.tellStep(); return; } this.hud.teach(S.say, S.n, S.n, 'none'); this.at++; this.n = 0; this.wait = 0.7; this.m = { left: 0, right: 0, dist: 0, since: 0, both: 0 }; if (this.at >= this.steps.length) { this.steps = []; this.pass(); } else setTimeout(() => this.tellStep(), 650); }
  private tellStep() { const S = this.steps[this.at]; if (S) this.hud.teach(S.say, this.n, S.n, S.demo); }

  // ------------------------------------------------------------------ the end of it
  private result: Over | null = null;
  private pass() { const { sport, i, ch } = chapter(this.chapter!), c = save.career[sport], first = !c.stars[ch.id]; let cash = 0, xp = 0, up = 0; if (first) { c.stars[ch.id] = 1; cash = ch.cash; xp = 60; save.cash += cash; up = gain(c, xp); } store(); void i; this.over = 0; sfx.up(); this.result = { kind: 'lesson', sport, chapter: ch.id, title: ch.title, score: 0, best: 0, isBest: false, medal: 0, next: 0, combo: 0, bails: 0, airs: 0, tricks: 0, cash, xp, up, goals: [], passed: true, first }; }
  private finish() {
    const r = this.ride, R = this.route!, c = save.career[R.sport], was = save.best[R.id], score = r.total, isBest = !was || score > was.score; this.over = 0; save.stats.runs++; save.stats.air += r.airT; save.stats.grind += r.grindM; const medal = medalOf(R.id, score);
    if (isBest) { save.best[R.id] = { score, combo: Math.max(was?.combo ?? 0, r.bestCombo), runs: (was?.runs ?? 0) + 1, clean: !r.bails }; if (this.tape) keepGhost(R.id, this.tape.pack()); } else { was.runs++; was.combo = Math.max(was.combo, r.bestCombo); }
    let them = 0, won = false; const V = this.rival; if (V) { let k = 0; while (V.ride.mode !== 'done' && k++ < 120 * 120) V.ride.step(V.bot.think(DT), DT); them = V.ride.total; won = score > them; }
    const p = pay(score); let cash = p.cash, xp = p.xp + medalXp(medal, was ? medalOf(R.id, was.score) : 0), passed = true, first = false, goals: Over['goals'] = []; const id = this.chapter;
    if (id) { const { ch } = chapter(id), had = c.stars[id] ?? 0; let got = had; goals = this.goals.map((g, k) => { const [a, b] = progress(g, r, them), done = a >= b, h = !!(had & (1 << k)), pays = done && !h ? Math.round(ch.cash * (k ? 0.4 : 1)) : 0; if (done) got |= 1 << k; cash += pays; if (pays) xp += 70; return { text: V && g.k === 'beat' ? `Beat ${V.name}` : goalText(g), done, had: h, cash: pays }; }); passed = !!(got & 1); first = passed && !(had & 1); /* extras only count once the chapter itself is passed */ if (passed) c.stars[id] = got; else { cash = p.cash; xp = p.xp; goals.forEach(g => { g.cash = 0; }); } }
    save.cash += cash; const up = gain(c, xp); store(); const M = MEDALS[R.id], want = medal === 1 ? 0 : M[medal ? medal - 2 : 2];
    this.result = { kind: 'run', sport: R.sport, route: R, chapter: id ?? undefined, title: id ? chapter(id).ch.title : R.name, score, best: save.best[R.id].score, isBest: isBest && !!was, medal, next: want, combo: r.bestCombo, bails: r.bails, airs: r.longestAir, tricks: r.tricks, cash, xp, up, goals, passed, first, rival: V ? { name: V.name, score: them, won } : undefined };
    const good = V ? won : isBest || medal > 0; this.hud.say(V ? (won ? 'You win' : `${V.name} wins`) : isBest && was ? 'New best' : 'Finish', num(score), good ? 'gold' : ''); good ? sfx.up() : sfx.sad(); if (good) sfx.cheer(0.9); buzz([20, 40, 20]);
  }

  // ------------------------------------------------------------------ drawing
  private now = new Between(); private then = new Between();
  private fit() { const cap = save.set.fine === 'low' ? 1.1 : save.set.fine === 'high' ? 2.5 : 1.9; this.view.size(innerWidth, innerHeight, Math.max(0.5, Math.min(devicePixelRatio || 1, cap) * this.quality)); }
  private frame = (t: number) => { requestAnimationFrame(this.frame); const real = this.last ? (t - this.last) / 1000 : DT; this.last = t; if (this.loading || !this.gear) return; this.step(Math.min(0.1, real), Math.min(5, real)); };
  /** put the camera and every machine where they belong for this picture */
  private pose(dt: number) {
    const V = this.view, r = this.ride, menu = this.mode === 'menu', tall = innerHeight > innerWidth;
    if (menu || this.mode === 'bench') { this.now.draw(r, this.paused ? 1 : this.acc / DT, () => { this.gear.show(r, dt || 1e-3); seat(this.gear, r, dt); }); const h = { bmx: 0.42, skate: 0.12, snow: 0.12, ski: 0.12 }[r.sport]; if (menu) { this.a += dt * 0.12; V.round(0, 0, -STAND, { a: Math.sin(this.a) * 0.75, h: r.sport === 'bmx' ? 1.12 : 1.15, d: (r.sport === 'bmx' ? 2.75 : r.sport === 'skate' ? 1.75 : 2.7) * (tall ? 1 : 0.8), ty: h, f: 50 }); if (tall) V.cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight); else V.cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); } else { if (V.cam.view?.enabled) V.cam.clearViewOffset(); const y = r.y; V.round(0, y, -STAND, { a: 0, h: r.sport === 'skate' ? 0.95 : 1.25, d: r.sport === 'bmx' ? 1.95 : r.sport === 'skate' ? 1.25 : 1.9, ty: r.sport === 'bmx' ? 0.42 : 0.05, f: 66 }); } V.shade(0, 0.5, -STAND, 0, 0, 5); return; }
    if (V.cam.view?.enabled) V.cam.clearViewOffset(); const part = clamp(this.acc / DT, 0, 1), k = this.rolling ? this.acc - DT : 0; this.now.draw(r, part, () => { if (r.mode === 'ground') r.y = this.course.y(r.s, r.u); this.gear.show(r, dt || 1e-3); seat(this.gear, r, dt); V.follow(r, dt || 1e-4); });
    if (this.ghost && this.ghostGear) { const g = this.ghost.at(r.t + k); this.ghostGear.show(g, dt || 1e-3); seat(this.ghostGear, g, dt); this.fade(this.ghostGear, g.s - r.s); } if (this.rival) { const g = this.rival.ride; const V2 = this.rival; this.then.draw(g, part, () => { V2.gear.show(g, dt || 1e-3); seat(V2.gear, g, dt); }); this.fade(this.rival.gear, g.s - r.s); }
    this.world?.tick(dt, r.s, V.cam.position);
  }
  /** clearer when apart from you, fainter when it is in your way */
  private fade(g: Gear, d: number) { const a = Math.abs(d), o = d < -1.2 && d > -4 ? 0.07 : clamp(0.16 + a * 0.12, 0.16, 0.55); g.root.visible = d > -8 && d < 90; for (const m of g.mats) (m as THREE.MeshStandardMaterial).opacity = o; }
  step(dt: number, whole = dt) {
    this.watch(dt, whole); if (this.ride.mode !== 'air' || this.quality < 0.5) this.fit(); /* a change of sharpness costs a frame, so never in the middle of a trick */ if (!this.paused) { this.acc += dt; let k = 0; while (this.acc >= DT && k++ < 14) { this.acc -= DT; this.tick(); if (this.loading) return; } if (k >= 14) this.acc = 0; } const d = this.paused ? 0 : dt; this.pose(d); if (!this.paused) { this.trail(d); this.fx.tick(d, innerHeight * this.view.scale); if (this.mode !== 'menu') this.words(d); } this.view.draw();
  }
  /** dust, snow, sparks, sound: whatever the ground gives back */
  private trail(dt: number) {
    const r = this.ride; if (this.mode === 'menu' || this.mode === 'bench') return; const c = this.course, w = c.world(r.s, r.u), gnd = r.mode === 'ground', sn = r.sport === 'snow' || r.sport === 'ski', carve = Math.abs(r.steer) * Math.min(1, r.v / 8); this.skin = c.skinAt(r.s, r.u); if (!this.told) rolling(r.sport, this.rolling ? r.v : 0, this.skin, r.mode, r.rail?.kind ?? null, carve, dt); if (sn) this.fx.press(c, r.s, r.u, gnd && this.skin === 'snow', carve);
    this.dustT -= dt; if (this.dustT > 0 || r.v < 2 || !this.rolling) return; this.dustT = 0.03; const R = Math.random, fx = Math.sin(w.t), fz = -Math.cos(w.t);
    if (gnd && this.skin === 'snow') { const n = 1 + Math.floor(carve * 3); for (let i = 0; i < n; i++) { const sd = -Math.sign(r.steer) * (0.4 + carve * 2.4) + (R() - 0.5) * 0.9; this.fx.one(w.x - fx * 0.5, r.y + 0.03, w.z - fz * 0.5, fx * r.v * 0.35 + Math.cos(w.t) * sd, 0.5 + carve * 1.7 * R(), fz * r.v * 0.35 + Math.sin(w.t) * sd, this.white, { life: 0.55 + R() * 0.3, size: 0.07 + carve * 0.09, grow: 0.4 + carve * 0.4, a: 0.24 + carve * 0.35, g: 0.5 }); } }
    else if (gnd && this.skin === 'dirt') { this.dust.set('#c98a62'); this.fx.one(w.x - fx * 0.5, r.y + 0.05, w.z - fz * 0.5, fx * r.v * 0.2 + (R() - 0.5) * 0.6, 0.3 + R() * 0.5, fz * r.v * 0.2 + (R() - 0.5) * 0.6, this.dust, { life: 0.9, size: 0.12, grow: 0.8, a: 0.15 + carve * 0.2, g: 0.05 }); }
    else if (r.mode === 'grind' && r.rail && r.rail.kind !== 'log' && !sn) { for (let i = 0; i < 2; i++) this.fx.one(w.x, r.y + 0.03, w.z, fx * r.v * 0.4 + (R() - 0.5) * 2.4, 0.6 + R() * 1.8, fz * r.v * 0.4 + (R() - 0.5) * 2.4, this.spark, { life: 0.3 + R() * 0.25, size: 0.035, grow: -0.02, a: 1, g: 1.1 }); }
  }
  private words(dt: number) {
    const r = this.ride, H = this.hud, live = this.over < 0; H.tick(dt, this.ctl.dots.f, this.ctl.dots.b, save.set.rings && live); if (r.mode === 'grind') H.balance(r.bal); else if (r.man) H.balance(r.bal, true); else H.balance(null); if (this.mode === 'bench') return;
    H.chain(r.combo.map(c => c.name), r.pending, r.mult, r.mode === 'ground' && !r.man ? r.comboT / 2.1 : 1); if (this.mode !== 'run') return; H.points(r.total, dt); const best = save.best[this.route!.id]?.score, V = this.rival, G = this.ghost, span = this.course.finish - this.course.start, at = (s: number) => clamp((s - this.course.start) / span, 0, 1); H.along(at(r.s), V ? at(V.ride.s) : G && !this.told ? at(G.s) : null);
    if (V) H.line('', `${V.name} ${num(V.ride.total)}`, r.total >= V.ride.total); else if (this.chapter) H.line(''); else H.line(best ? `Best ${num(best)}` : '', G && r.t < G.len ? `Ghost ${num(G.score)}` : '', !G || r.total >= G.score);
    if (this.goals.length) H.goal(this.goals.map((g, k) => { const [a, b] = progress(g, r, V?.ride.total ?? 0), f = g.k === 'air' ? a.toFixed(1) : num(Math.floor(a)); return { text: V && g.k === 'beat' ? `Beat ${V.name}` : goalText(g), done: this.met[k] || a >= b, at: ['beat', 'clean', 'finish', 'score'].includes(g.k) ? (g.k === 'clean' && r.bails ? 'fell' : '') : f }; }));
  }
  /** Keep it smooth: draw fewer pixels on a phone that cannot keep up. In the menus too. */
  private peak = 60; private roof = 1;
  private watch(dt: number, whole: number) {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05; if (save.set.fine === 'high') return; if (whole > 1.5) { this.frames = this.slowFrames = this.spent = 0; if (++this.crawls > 1) this.quality = 0.3; return; } if (whole < 0.4) this.crawls = 0; // one long gap is loading; two with nothing quick between them is a device that cannot cope
    this.frames++; this.spent += whole; if (dt > 1 / 48) this.slowFrames++; if (this.spent < 2.5 && !(this.spent > 0.9 && this.frames < this.spent * 14)) return;
    const rate = this.frames / this.spent, r = this.slowFrames / this.frames, q = this.quality; this.peak = Math.max(this.peak, rate); // the fastest this screen has shown itself to be: worth giving up a little sharpness for if (rate < 14) this.quality = Math.max(0.3, q * 0.55); else if (rate < 32) this.quality = Math.min(q, Math.max(0.45, q - 0.22)); else if (r > 0.3) this.quality = Math.min(q, Math.max(0.55, q - 0.1)); else if (this.peak > 100 && rate < 104) { if (q > 0.72) this.roof = this.quality = Math.max(0.72, q - 0.07); } else if (r < 0.02 && q < 1 && rate > 58) { this.roof = Math.min(1, this.roof + 0.008); this.quality = Math.max(q, Math.min(this.roof, q + 0.04)); } this.view.eco = this.quality < 0.7; this.frames = this.slowFrames = this.spent = 0;
  }
}
const medalXp = (now: number, was: number) => { const v = (m: number) => (m ? [0, 220, 130, 60][m] : 0); return Math.max(0, v(now) - v(was)); };
void STORY; void bits; void plain; void PLACES;
