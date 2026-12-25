// Runs the show: loads a hall, stands people at the table, turns thumbs into strokes and ticks into pictures.
import { Pace } from './pace';
import * as THREE from 'three';
import { Animator, type Act } from '../anim/animator';
import { Clips } from '../anim/pose';
import { Arena } from '../gfx/arena';
import { Athlete, bytes, type Kit } from '../gfx/athlete';
import { BallView, SPIN, spinOf } from '../gfx/ball';
import { Paddle } from '../gfx/paddle';
import { netMesh, type Net } from '../gfx/table';
import { View } from '../gfx/view';
import { copyBody, newBody, type Body } from '../move/body';
import { clamp, lerp, sat, wrap } from '../move/dmath';
import { packMen, takeMen } from '../net/wire';
import { Brains } from '../play/bot';
import { topOf } from '../play/ball';
import { Match, REST, TICK, idle, noTally, type Cmd, type Entry, type Ev, type Feed, type Kind, type Man, type Rules, type Say, type State, type Tally, type Why } from '../play/match';
import { last } from '../play/people';
import type { Racket } from '../play/skills';
import { save, store } from '../save';
import { D, HL, HW, TH, venue, type Venue } from '../venues';
import { ambience, buzz, ear, excite, hush, levels, music, sfx, vol, wake } from './audio';
import { Controls, type Thumbs } from './controls';
import { Hud } from './hud';
import { STEPS, type Drill, type Target } from './lessons';
const KMH = 3.6, SLIPS: Record<string, string> = { early: 'Too soon', late: 'Too late', left: 'Too far left', right: 'Too far right', high: 'Over the top of it', low: 'Under it', none: 'No swing. Sweep through the ball', far: 'Out of reach' };

export interface Side { name: string; kit: Omit<Kit, 'name' | 'num'>; men: Entry[] }
export interface MatchCfg { sides: [Side, Side]; venue: string; rules: Rules; seed: number; /** this phone's number: the player whose entry carries it is yours */ phone: number; /** how fast time runs */ pace: number }
export interface Link { host: boolean; fast(s: string, to?: number): void; tell(m: object, to?: number): void; ready(): void }
export type Over = { k: 'match'; won: boolean; /** nobody's: you were watching */ watched: boolean; win: number; me: number; score: [number, number]; log: [number, number][]; names: [string, string]; cols: [string, string]; tally: Tally; foe: Tally; quit?: boolean } | { k: 'rally'; best: number; record: boolean; quit?: boolean } | { k: 'drill'; id: string; score: number; of: number; quit?: boolean } | { k: 'lesson' };
type Mode = 'menu' | 'match' | 'rally' | 'lesson' | 'drill';
const NAMES: Record<Kind, string> = { drive: 'Drive', loop: 'Loop', smash: 'Smash', block: 'Block', push: 'Push', chop: 'Chop', drop: 'Drop shot', lob: 'Lob', hook: 'Hook', serve: 'Serve', feed: '' };
const WHY: Record<Why, string> = { net: 'into the net', long: 'long', wide: 'wide', own: 'on their own side', twice: 'past them', past: 'past them', left: '' };

/** One person on screen: the body the rules know about, eased between ticks, and the figure you see. */
class Actor {
  was: Body; see: Body; mood: 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired' = 'ready'; act: Act; ex = 0; ez = 0; owed = 0; hx: number; hy: number; wx: number; wy: number; ox = 0; oy = 0; paddle: Paddle;
  constructor(public m: Man, public ath: Athlete, public anim: Animator, public col: string) { this.was = { ...m.b }; this.see = { ...m.b }; this.hx = this.wx = m.hx; this.hy = this.wy = m.hy; this.paddle = new Paddle(m.e.racket); this.act = { dir: m.dir, lat: m.hx, y: m.hy, back: false, wind: 0, since: 9, shot: null, hold: false, ball: { x: 0, y: 99, z: 0 }, first: false, live: null }; }
  before() { copyBody(this.was, this.m.b); this.wx = this.m.hx; this.wy = this.m.hy; }
  jump() { copyBody(this.was, this.m.b); copyBody(this.see, this.m.b); this.ex = this.ez = this.ox = this.oy = 0; this.anim.reset(); }
  blend(k: number, dt: number) {
    const a = this.was, b = this.m.b, s = this.see; copyBody(s, b); if (Math.hypot(b.x - a.x, b.z - a.z) < 0.6) { s.x = lerp(a.x, b.x, k); s.z = lerp(a.z, b.z, k); s.vx = lerp(a.vx, b.vx, k); s.vz = lerp(a.vz, b.vz, k); s.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; } let d = b.ph - a.ph; if (d < -0.5) d += 1; else if (d > 0.5) d -= 1; s.ph = (a.ph + d * k + 1) % 1;
    const e = Math.exp(-dt * 12); this.ex *= e; this.ez *= e; this.ox *= e; this.oy *= e; s.x += this.ex; s.z += this.ez; this.hx = lerp(this.wx, this.m.hx, k) + this.ox; this.hy = lerp(this.wy, this.m.hy, k) + this.oy;
  }
  acts(M: Match) {
    const m = this.m, a = this.act, S = m.shot, held = M.server === m.id && M.held && M.rules.mode !== 'drill' || (M.serving && m.id === 0 && M.held), up = M.phase === 'toss' && M.server === m.id; a.lat = this.hx; a.y = this.hy; a.back = m.back; a.since = m.since; a.hold = held; a.wind = up ? sat((M.ball.y - 0.9) * 4) : M.phase === 'rally' && M.next === m.id && m.meet ? sat((0.52 - m.meet.t) / 0.3) : 0; a.live = m.thumb && a.first ? { sx: m.sweep?.sx ?? 0, sy: m.sweep?.sy ?? 0 } : null; a.shot = S && S.kind !== 'feed' ? { sx: S.sx, sy: S.sy, soft: S.kind === 'block' || S.kind === 'push' || S.kind === 'drop', serve: S.kind === 'serve', lat: (this.see.x - S.x) * m.dir, y: S.y, depth: (S.z - this.see.z) * m.dir } : S ? { sx: 0, sy: 0.5, soft: true, serve: false, lat: (this.see.x - S.x) * m.dir, y: S.y, depth: (S.z - this.see.z) * m.dir } : null; if (held || (up && M.ball.vy > 0.4)) { a.ball.x = M.ball.x; a.ball.y = M.ball.y; a.ball.z = M.ball.z; } else a.ball.y = 99;
  }
}

const kept = () => { try { return JSON.parse(localStorage.getItem('backspin-pace') || 'null'); } catch { return null; } };
export class Game {
  view: View; ctl: Controls; hud: Hud; clips!: Clips; mode: Mode = 'menu'; place!: Venue; paused = false; frozen = false; ready = false; loading = true; M: Match | null = null; brains: Brains | null = null; actors: Actor[] = []; me: Man | null = null;
  onOver: (o: Over) => void = () => {}; onPause: () => void = () => {}; onLoad: (on: boolean, name: string) => void = () => {}; /** tests can drive the player */ auto: ((m: Man) => Cmd) | null = null;
  private cfg: MatchCfg | null = null; private net: Link | null = null; private waiting = false; private seen = new Map<number, { t: number }>(); private early: [number, string][] = []; private finals: Tally[] | null = null;
  private bv: BallView | null = null; private netM: Net | null = null; private bp = new THREE.Vector3(); private bw = new THREE.Vector3(); private acc = 0; private phase: 'intro' | 'play' = 'play'; private pt = 0; private inp: Thumbs = { x: 0, y: 0, hx: REST[0], hy: REST[1], swing: null, keys: false, toss: false }; private swing: [number, number] | null = null; /** the moment this tick stands for */ private when = 0; private slip = ''; private toss = false; private over = false; private idleT = 0;
  private look = new THREE.Vector3(); private tmp = new THREE.Vector3(); private eye = new THREE.Vector3(); private bump = 0; private busy = 0; private show = 0; private stage: { a: Athlete; an: Animator; p: Paddle } | null = null; private shown = ''; private spotSide = 0; private drawn = 0; /** position packets, counted by themselves */ private sent = 0; private spin: keyof typeof SPIN = 'none';
  private les = { i: 0, done: 0, n: 0, fed: 0, moved: 0, hand: 0, hits: 0, x: 0, z: 0, hx: 0, hy: 0, targets: [] as Target[], ok: false, score: 0 }; private drill: Drill | null = null;
  constructor(public canvas: HTMLCanvasElement, ui: HTMLElement) {
    const fine = save.set.fine === 'high' || (save.set.fine === 'auto' && !/Android [5-9]\b/.test(navigator.userAgent)); this.view = new View(canvas, fine); this.hud = new Hud(ui); this.ctl = new Controls(ui); ui.append(this.hud.root); this.hud.mode('off'); this.ctl.onAny = () => { wake(); this.skip(); }; addEventListener('pointerdown', () => this.skip()); this.hud.onPause = this.ctl.onPause = () => this.pause(); this.settings();
    document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && this.mode !== 'menu' && !this.net) this.pause(); });
  }
  private skip() { if (this.phase === 'intro' && this.pt > 0.4) this.pt = 99; }
  settings() { const s = save.set; vol.fx = s.fx; vol.crowd = s.crowd; vol.music = s.music; vol.buzz = s.buzz; levels(); this.ctl.left = s.left; this.ctl.size = s.size; this.ctl.racket.ease = s.flick; this.ctl.layout(); if (this.me) this.me.e.assist = s.assist; if (this.mode === 'menu') music(s.music > 0 && this.ready); }
  async boot() { const [j, b] = await Promise.all([new Promise<any>((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', 'a/moves.json'); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { no(e); } }; x.onerror = no; x.send(); }), bytes('a/moves.bin'), document.fonts?.load('italic 900 40px "Barlow Condensed"').catch(() => 0)]); this.clips = new Clips(j, b); await this.hall('club'); this.ready = true; this.loading = false; requestAnimationFrame(this.frame); }

  // ------------------------------------------------------------------ setting up
  private asked = 0; private job = 0;
  private async hall(id: string) { const n = ++this.asked; if (this.place?.id === id && this.view.arena) return; const v = venue(id), a = await Arena.load(this.view.R, id, { fine: this.view.fine }); if (n !== this.asked) { a.dispose(); return; } if (this.netM) { this.view.scene.remove(this.netM.group); this.netM.dispose(); } this.view.use(a, v.hall); this.place = v; this.netM = netMesh(v); this.view.scene.add(this.netM.group); }
  private unstage() { if (this.stage) { this.view.scene.remove(this.stage.a.mesh, this.stage.p.mesh); this.stage.a.dispose(); this.stage.p.dispose(); this.stage = null; } this.shown = ''; }
  private clear() { for (const a of this.actors) { this.view.scene.remove(a.ath.mesh, a.paddle.mesh); a.ath.dispose(); a.paddle.dispose(); } this.actors = []; this.unstage(); if (this.bv) { this.view.scene.remove(this.bv.group); this.bv.dispose(); this.bv = null; } this.M = null; this.brains = null; this.me = null; this.cfg = null; this.drill = null; this.acc = 0; this.paused = false; this.over = false; this.idleT = 0; this.phase = 'play'; this.seen.clear(); this.finals = null; this.waiting = false; this.swing = null; this.toss = false; this.spin = 'none'; this.hud.say(''); this.hud.hint(''); }
  /** the athlete standing behind the menus, racket in hand */
  async present(id: string, kit: Kit, racket: Racket, side: number) { this.spotSide = side; const key = id + JSON.stringify(kit); if (this.mode !== 'menu' || !this.clips) return; const rk = JSON.stringify(racket); if (this.shown === key + rk) return; const same = this.shown.startsWith(key) && this.stage; this.shown = key + rk; if (same) { const s = this.stage!; this.view.scene.remove(s.p.mesh); s.p.dispose(); s.p = new Paddle(racket); this.view.scene.add(s.p.mesh); return; } const n = ++this.show, a = await Athlete.load(id, kit); if (n !== this.show || this.mode !== 'menu') { a.dispose(); return; } const k = this.shown; this.unstage(); this.shown = k; const p = new Paddle(racket); this.view.scene.add(a.mesh, p.mesh); this.stage = { a, an: new Animator(this.clips, a.rig), p }; }
  menu() { /* leaving in the middle of loading: take its screen away now, not when that load ends */ if (this.loading) this.onLoad(false, ''); this.job++; this.mode = 'menu'; this.net = null; this.early = []; this.clear(); this.ctl.show(false); this.hud.mode('off'); ambience(0); music(vol.music > 0); const j = this.job; this.loading = true; void this.hall('club').finally(() => { if (j === this.job) { this.loading = false; } }); }
  private async cast(cfg: MatchCfg) {
    this.cfg = cfg; const M = (this.M = new Match([cfg.sides[0].men, cfg.sides[1].men], cfg.rules, cfg.seed)), boss = !this.net || this.net.host; M.own(cfg.phone, boss); this.brains = new Brains(M); this.me = M.men.find(m => m.e.phone === cfg.phone) ?? null; if (this.me) this.me.e.assist = save.set.assist; M.tell = e => this.happen(e); if (this.net) { M.say = m => this.net?.tell(m); M.state = s => this.net?.tell(s); }
    const size = this.view.fine ? 2048 : 1024, all = await Promise.all(M.men.map(m => Athlete.load(m.e.look, { ...m.e.kit, name: last(m.e.name) }, m === this.me ? 1024 : size))); if (this.M !== M) { all.forEach(a => a.dispose()); return; } all.forEach((a, i) => { const m = M.men[i], A = new Actor(m, a, new Animator(this.clips, a.rig), m.e.kit.shirt); this.view.scene.add(a.mesh, A.paddle.mesh); this.actors.push(A); });
    this.bv = new BallView(this.place.hall === 'gym' ? '#ff8a1e' : '#f6f6f2', this.place.hall === 'neon'); this.view.scene.add(this.bv.group); this.view.shade(0, 0, 4.4); this.eye.set(0, 0, 0); this.look.set(0, 0, 0);
  }
  /** Hand everything to the graphics chip while the loading screen is still up. Left to the first picture of the match, it can freeze a slow phone for many seconds. */
  private async warm(on: () => boolean) {
    const { R, scene, cam } = this.view, breath = () => new Promise(ok => setTimeout(ok)), culled: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [], texs = new Set<THREE.Texture>(); scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } }); try { R.compile(scene, cam); await breath(); if (!on()) return;
      scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture && !(v as any).isRenderTargetTexture) texs.add(v as THREE.Texture); });
      for (const t of texs) { if ((t.image as any)?.width) R.initTexture(t); await breath(); if (!on()) return; } this.view.size(innerWidth, innerHeight, 0.2); R.shadowMap.needsUpdate = true; this.view.draw(); await this.settled(on); } finally { for (const o of culled) o.frustumCulled = true; for (const o of hidden) o.visible = false; }
  }
  /** Wait until the graphics chip has really finished. gl.finish() does not wait in a browser. */
  private async settled(on: () => boolean) { const gl = this.view.R.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return; for (const t = performance.now(); performance.now() - t < 25000 && on(); ) { await new Promise(ok => setTimeout(ok, 16)); const r = gl.clientWaitSync(s, 0, 0); if (r !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(s); }
  private async enter(id: string, name: string, f: (on: () => boolean) => Promise<void>) { this.loading = true; this.ctl.show(false); this.hud.mode('off'); this.tempo.fresh(); this.onLoad(true, name); const j = ++this.job, on = () => j === this.job; try { this.clear(); await this.hall(id); if (on()) await f(on); if (on()) await this.warm(on); } finally { if (on()) { this.loading = false; this.onLoad(false, name); } } return on(); } // leaving while it loads calls the whole thing off
  async startMatch(cfg: MatchCfg, net: Link | null = null) {
    this.net = net; this.told = false; this.gone = []; const here = await this.enter(cfg.venue, venue(cfg.venue).name, async on => { await this.cast(cfg); if (!on()) return; this.mode = cfg.rules.mode === 'rally' ? 'rally' : 'match'; this.hud.sides({ name: cfg.sides[0].name, col: cfg.sides[0].kit.shirt }, { name: cfg.sides[1].name, col: cfg.sides[1].kit.shirt }, this.me?.team ?? -1); this.hud.mode(this.mode as 'match' | 'rally'); music(false); ambience(this.place.crowd); });
    if (!here) return; this.pt = 0; if (net) { this.waiting = !this.told; this.phase = 'play'; this.ctl.show(!!this.me); if (this.waiting) this.hud.toast('Waiting for the other phones…', 60000); net.ready(); for (const [f, s] of this.early.splice(0)) this.receive(f, s); for (const [f, n] of this.gone.splice(0)) this.left(f, n); } else this.phase = 'intro';
  }
  /** WiFi: every phone has loaded, or has had long enough. A slow phone can hear this while it is still loading, so it is remembered. */
  private told = false;
  go() { this.told = true; if (this.waiting) this.hud.toast(''); this.waiting = false; this.acc = 0; }
  /** the lesson, or a practice drill */
  async startPractice(you: Entry, coach: Entry, id: string, drill: Drill | null) {
    this.net = null; const here = await this.enter(id, drill ? drill.name : venue(id).name, async on => { await this.cast({ sides: [{ name: 'You', kit: you.kit, men: [{ ...you, phone: 0 }] }, { name: 'Coach', kit: coach.kit, men: [coach] }], venue: id, rules: { mode: 'drill', pts: 11, games: 1 }, seed: 1 + Math.floor(Math.random() * 1e6), phone: 0, pace: drill ? save.set.pace : Math.min(0.56, save.set.pace) }); if (!on()) return; this.drill = drill; this.mode = drill ? 'drill' : 'lesson'; this.hud.mode('drill'); music(false); ambience(0); });
    if (!here) return; Object.assign(this.les, { i: 0, score: 0, fed: 0 }); const M = this.M!; M.feeder = () => this.feeding(); if (drill) { M.practise(!!drill.serve, 0.75); M.id = 0; this.drilled = 0; this.les.targets = drill.targets?.(0) ?? []; this.hud.tally(0, drill.balls, drill.what); this.hud.toast(drill.line, 2600); } else this.teach(); this.pt = 0; this.ctl.show(true);
  }

  // ------------------------------------------------------------------ playing
  pause() { if (this.mode === 'menu' || this.loading || this.paused || this.over) return; if (!this.net) this.paused = true; this.ctl.release(); this.onPause(); }
  resume() { this.paused = false; hush(false); }
  quit() { this.finish(true); }
  private cmd(): Cmd {
    const m = this.me!, M = this.M!; if (this.auto) return this.auto(m); const i = this.inp, c: Cmd = { x: i.x, z: i.y, hx: i.hx, hy: i.hy, swing: this.swing, toss: this.toss }; this.swing = null; this.toss = false;
    if (!i.keys) { const h = this.ctl.racket.at(this.when), s = h.stroke; c.hx = REST[0] + h.dx; c.hy = REST[1] + h.dy; c.thumb = { live: h.live, held: h.held, stroke: s && { ...s, x0: REST[0] + s.x0, y0: REST[1] + s.y0 } }; }
    if (Math.hypot(i.x, i.y) < 0.12 && save.set.walk && this.brains) { const [x, z] = this.brains.feet(m); c.x = x; c.z = z; }
    if (this.net && M.server === m.id && M.phase === 'serve' && M.t > 12) c.toss = true; if (this.net && M.server === m.id && M.phase === 'toss') { if (c.swing || c.thumb?.stroke) this.idleT = 0; else if (this.idleT > 14 && M.ball.vy < 0 && M.ball.y < 1.03) { c.swing = [0, 0.35]; this.idleT = 0; } } // nobody has to wait for a phone left on a chair
    this.idleT = M.server === m.id && (M.phase === 'serve' || M.phase === 'toss') ? this.idleT + TICK : 0; return c;
  }
  private tick() {
    const M = this.M!; for (const a of this.actors) a.before(); this.bw.set(M.ball.x, M.ball.y, M.ball.z); if (this.waiting) return; const mine = this.me ? this.cmd() : null; M.step(m => (m === this.me ? mine! : m.bot ? this.brains!.cmd(m) : idle()));
    if (this.net && ++this.sent % 4 === 0) { if (this.net.host) this.net.fast(packMen(this.sent, M.men)); else if (this.me) this.net.fast(packMen(this.sent, [this.me])); }
    if (this.mode === 'lesson') this.lesson(); if (M.phase === 'done' && M.t > (this.mode === 'rally' ? 2 : 3.4) && !this.over) this.finish(false);
  }
  private finish(quit: boolean) {
    const M = this.M, c = this.cfg; if (!M || !c || this.over || this.mode === 'menu' || this.mode === 'lesson') return; this.over = true; this.ctl.show(false); this.hud.say(''); this.hud.mode('off'); if (this.net?.host && !quit) this.net.tell({ t: 'done', s: M.men.map(m => m.s), log: M.log });
    if (this.mode === 'drill') { this.onOver({ k: 'drill', id: this.drill!.id, score: this.les.score, of: this.drill!.balls, quit }); return; } if (this.mode === 'rally') { const rec = M.best > save.stats.together; if (rec && !this.auto) save.stats.together = M.best; this.onOver({ k: 'rally', best: M.best, record: rec, quit }); return; }
    const me = this.me?.team ?? 0, T = M.men.map((m, i) => this.finals?.[i] ?? m.s), sum = (t: number) => M.men.reduce((a, m, i) => { if (m.team !== t) return a; const q = T[i]; for (const k of Object.keys(a) as (keyof Tally)[]) a[k] = k === 'best' || k === 'rally' || k === 'points' ? Math.max(a[k], q[k]) : a[k] + q[k]; return a; }, noTally()); this.onOver({ k: 'match', won: !quit && !!this.me && M.winner === me, watched: !this.me, win: M.winner, me, score: [...M.won] as [number, number], log: M.log, names: [c.sides[0].name, c.sides[1].name], cols: [c.sides[0].kit.shirt, c.sides[1].kit.shirt], tally: sum(me), foe: sum(1 - me), quit });
  }

  // ------------------------------------------------------------------ over the air
  receive(from: number, s: string) {
    const M = this.M; if (!M || !this.net || this.loading) { if (this.early.length < 400) this.early.push([from, s]); return; } const host = this.net.host;
    if (s[0] === 'P') { let seen = this.seen.get(from); if (!seen) this.seen.set(from, (seen = { t: -1 })); this.eased(() => takeMen(M.men, s, seen!, 0.03, host ? from : undefined)); return; } let m: any; try { m = JSON.parse(s); } catch { return; }
    if (m.t === 'st') { if (!host) M.take(m as State); return; } if (m.t === 'done') { if (!host) { this.finals = m.s; if (Array.isArray(m.log)) M.log = m.log; } return; } if (!host && this.net && m.t === 'end') return;
    if (M.hear(from, m as Say) && host && m.t !== 'end' && m.t !== 'let') this.net.tell(m); // the host passes it on to the others
  }
  /** news from another phone moves people: slide them there instead of jumping */
  private eased(f: () => void) { const o = this.actors.map(a => [a.m.b.x, a.m.b.z, a.m.hx, a.m.hy]); f(); this.actors.forEach((a, i) => { const m = a.m; if (m.local) return; const dx = o[i][0] - m.b.x, dz = o[i][1] - m.b.z, far = Math.hypot(dx, dz) > 1.8; a.ex = far ? 0 : a.ex + dx; a.ez = far ? 0 : a.ez + dz; a.ox += o[i][2] - m.hx; a.oy += o[i][3] - m.hy; a.was.x = m.b.x; a.was.z = m.b.z; a.wx = m.hx; a.wy = m.hy; }); }
  /** somebody has gone: the computer takes over */
  /** guests who left while this phone was still loading */ private gone: [number, string][] = [];
  left(phone: number, name: string) { if (this.loading) { this.gone.push([phone, name]); return; } if (this.M?.takeOver(phone, 0.5)) this.hud.toast(`${name} left. The computer plays on.`, 2600, '', true); }

  // ------------------------------------------------------------------ hearing, seeing and saying what happened
  private happen(e: Ev) {
    const M = this.M!, me = this.me, w = M.men[e.who], mine = !!me && e.who === me.id, H = this.hud, hard = this.place.hall === 'warehouse' ? 1 : 0, play = this.mode === 'match' || this.mode === 'rally';
    switch (e.k) {
      case 'step': sfx.step(e.x, e.z, e.v * (mine ? 1 : 0.8), hard); break;
      case 'hit': { const s = w.shot!; sfx.paddle(e.x, e.z, e.v, Math.hypot(s.top, s.side)); this.spin = spinOf(s.top, s.side); this.busy = Math.min(1, this.busy + 0.05); this.bv?.clear();
        if (mine) { buzz(s.kind === 'smash' ? 28 : 10 + Math.round(s.q * 6)); this.bump = s.kind === 'smash' ? 0.8 : 0.2 * Math.min(1, e.v / 14); H.spin(''); const late = s.when > 0.012, soon = s.when < -0.03, say = s.kind === 'block' ? '' : s.q > 0.86 ? 'Perfect' : late ? 'Late' : soon ? 'Early' : s.q < 0.6 ? 'Stretching' : ''; H.shot(`${NAMES[s.kind]} <em>${Math.round(e.v * KMH)} km/h</em>`, say, s.q > 0.86 ? 'ok' : say ? 'meh' : ''); if (s.q > 0.86 && s.kind !== 'block') sfx.nice(); if (e.v > save.stats.best && !this.auto) save.stats.best = e.v; if (s.kind === 'smash') sfx.crowd('ooh', 0.4); }
        else if (me && save.set.spin && M.next === me.id && s.kind !== 'feed' || (me && this.mode === 'lesson')) { const k = this.spin; H.spin(k === 'back' ? 'Backspin' : k === 'top' ? 'Topspin' : k === 'side' ? 'Sidespin' : '', k, k === 'back' ? 'push it, or lift hard' : ''); } if (this.mode === 'rally') H.runs(M.run, Math.max(M.best, save.stats.together), M.lives); break; }
      case 'bounce': sfx.table(e.x, e.z, e.v); if (M.phase === 'rally') this.bv?.ring(e.x, e.y, e.z, SPIN[this.spin]); break; case 'floor': sfx.floor(e.x, e.z, e.v); break; case 'net': case 'cord': sfx.net(e.x, e.z, e.v, e.k === 'cord'); this.netM?.hit(e.x, e.v); if (e.k === 'cord' && M.phase === 'rally') sfx.crowd('ooh', 0.4); break;
      case 'toss': H.say(''); H.toast(''); break; case 'catch': if (mine && e.k === 'catch') H.toast('Swing through it as it comes down', 1500); break; case 'whiff': sfx.whoosh(e.x, e.z, mine ? 0.3 : 0.15); if (mine) { this.slip = e.how ?? 'early'; H.shot('Missed', SLIPS[this.slip], 'bad'); } break; case 'let': H.say('LET', 'It touched the net. Serve again', 'small', 1200); break;
      case 'land': this.landed(e); break; case 'miss': this.missed(e); break;
      case 'point': if (play) this.point(e); break;
      case 'phase': if (M.phase === 'ready' || M.phase === 'serve') { H.spin(''); for (const a of this.actors) a.mood = 'ready'; } if (M.phase === 'serve' && play) { const g = M.edge(), s = M.server; if (mine) H.toast(g ? `${g.what === 'match' ? 'Match' : 'Game'} point. Your serve` : 'Your serve', 1500); else if (g) H.toast(`${g.what === 'match' ? 'Match' : 'Game'} point`, 1500); void s; } break;
    }
  }
  private point(e: Ev) {
    const M = this.M!, me = this.me, H = this.hud, L = M.men[M.last], win = e.win ?? 0, ours = !!me && win === me.team, long = M.n >= 10, why = e.why!; H.spin(''); H.ring(null); this.busy = Math.min(1, 0.4 + M.n * 0.05); if (!M.boss) this.countFor(win, why);
    if (this.mode === 'rally') { H.runs(M.run, Math.max(M.best, save.stats.together), M.lives); if (M.phase === 'done') { H.say(`${M.best}`, 'best run', 'good'); sfx.up(); } else { H.say('MISSED', L ? `${L === me ? 'Yours went' : last(L.e.name) + "'s went"} ${why === 'past' || why === 'twice' ? 'past them' : WHY[why]}` : '', 'small', 1400); sfx.sad(); } sfx.crowd('clap', 0.6); return; }
    const own = L && win === L.team, nm = L ? (L === me ? 'Your' : `${last(L.e.name)}'s`) : '', sub = !L ? '' : own ? (M.n === 1 ? 'Ace' : `${nm} ${NAMES[L.shot!.kind].toLowerCase()}`) : `${nm} ${NAMES[L.shot!.kind].toLowerCase()} went ${why === 'own' ? 'down on the wrong side' : WHY[why] || 'out'}`; sfx.crowd(ours || !me ? 'roar' : 'clap', ours ? (long ? 1 : 0.6) : 0.4);
    if (M.phase === 'point') { if (me) { H.say(ours ? (own && M.n === 1 && L === me ? 'ACE' : own && L === me && L.shot!.kind === 'smash' ? 'SMASH' : 'POINT') : 'LOST IT', sub + (long ? `, after ${M.n} shots` : ''), (ours ? 'good' : 'bad') + ' small', 1350); if (ours) buzz([20, 30, 20]); } else H.say(last(M.men.find(m => m.team === win)!.e.name).toUpperCase(), sub, 'small', 1350); } else { const g = [...M.pts], t = me?.team ?? 0, mt = M.phase === 'done'; H.say(me ? (ours ? (mt ? 'MATCH WON' : 'GAME WON') : mt ? 'MATCH LOST' : 'GAME LOST') : `${this.cfg!.sides[win].name}`, `${g[t]} to ${g[1 - t]}`, !me || ours ? 'good' : 'bad', mt ? 0 : 2800); if (ours) sfx.up(); else if (me) sfx.sad(); buzz(ours ? [30, 40, 60] : 40); if (mt) this.ctl.show(false); }
    for (const a of this.actors) a.mood = M.phase === 'point' ? (a.m.team === win && long ? 'pump' : 'ready') : a.m.team === win ? (['cheer', 'pump', 'win'] as const)[a.m.id % 3] : 'tired';
  }
  /** a guest keeps its own count, in case the host's never comes */
  private countFor(win: number, why: Why) { const M = this.M!, L = M.men[M.last]; if (L) { if (win === L.team) { if (M.n === 1) L.s.aces++; else L.s.winners++; } else L.s.errors++; } for (const m of M.men) { if (m.team === win) m.s.points++; m.s.rally = Math.max(m.s.rally, M.n); } if (M.phase === 'game' || M.phase === 'done') if (this.mode === 'match') M.log.push([...M.pts]); void why; }

  // ------------------------------------------------------------------ the lesson and the drills
  private teach() { const s = this.les, L = STEPS[s.i], M = this.M!; Object.assign(s, { done: 0, n: 0, moved: 0, hand: 0, hits: 0, x: this.me!.b.x, z: this.me!.b.z, hx: this.me!.hx, hy: this.me!.hy }); s.targets = L.targets?.(0) ?? []; M.practise(!!L.serve, L.feed || L.serve ? 1 : 1e9); const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches; this.hud.spin(''); this.hud.hint(`<b>${s.i + 1}. ${L.title}</b>${L.text}${mouse && L.keys ? ` <i>${L.keys}</i>` : ''}`); }
  private passed() { this.les.done = 1; sfx.up(); buzz(30); this.hud.hint(`<b class="ok">Got it</b>${STEPS[this.les.i].done}`); }
  private feeding(): Feed { const s = this.les, L = this.drill ?? STEPS[s.i], r = () => this.M!.r.next(), f = L.feed ? L.feed(s.fed, r) : {}; s.ok = false; this.spin = 'none'; return { x: 0.12, y: 1.02, z: HL + 0.32, tx: -0.22 + (r() - 0.5) * 0.16, tz: -0.85, v: 4.6, top: 10, side: 0, clear: 0.14, ...f }; }
  private landed(e: Ev) { const s = this.les, S = this.me?.shot; if (!S) return; if (this.mode === 'drill') { const p = this.drill!.score(S, e, s.targets); s.score += p; s.ok = true; if (p) { sfx.ripe(); this.hud.toast(['Good', 'Got it', 'Nice', 'That is the one'][s.fed % 4], 700, 'ok'); } this.hud.tally(s.score, this.drill!.balls, this.drill!.what); return; } if (this.mode !== 'lesson' || s.done) return; const L = STEPS[s.i]; if (L.land?.(S, e, s.targets)) { s.ok = true; if (++s.n >= (L.times ?? 1)) this.passed(); else { sfx.nice(); this.hud.toast(`${s.n} of ${L.times}`, 1000, 'ok'); } } else if (L.miss) this.hud.toast(L.miss, 1700); }
  private missed(e: Ev) { const L = STEPS[this.les.i]; if (this.mode === 'lesson' && !this.les.done && L.miss) this.hud.toast(e.why === 'net' ? 'Into the net. ' + L.miss : e.why === 'long' || e.why === 'wide' ? 'Off the table. A little softer' : L.miss, 1900); }
  private lesson() {
    const s = this.les, m = this.me!, L = STEPS[s.i]; if (s.done) { if (++s.done > 230) { if (++s.i >= STEPS.length) { save.learned = true; store(); this.over = true; this.ctl.show(false); this.hud.hint(''); this.onOver({ k: 'lesson' }); s.done = -1e9; return; } this.teach(); } return; }
    s.moved += Math.hypot(m.b.x - s.x, m.b.z - s.z); s.hand += Math.hypot(m.hx - s.hx, m.hy - s.hy); s.x = m.b.x; s.z = m.b.z; s.hx = m.hx; s.hy = m.hy; if (L.hold?.(s, m)) this.passed();
  }
  /** a drill ball is over: count it, move the circle, stop at the end */
  private drilled = 0; private drills() { const M = this.M!, s = this.les; if (this.mode !== 'drill' || M.id === this.drilled || M.phase !== 'ready') return; this.drilled = M.id; s.fed = M.id; if (s.fed >= this.drill!.balls) { M.gap = 1e9; if (!this.over) this.finish(false); return; } s.targets = this.drill!.targets?.(s.fed) ?? []; }

  // ------------------------------------------------------------------ drawing
  /** When to draw, and how sharply. Evenly: see pace.ts. */ private tempo = new Pace(kept()); private wasKept = ''; get quality() { return this.tempo.q; } get fps() { return this.tempo.rate; }
  /** says when the last picture is finished */ private mark: WebGLSync | null = null; private drop() { if (this.mark) { (this.view.R.getContext() as WebGL2RenderingContext).deleteSync(this.mark); this.mark = null; } }
  private frame = (t: number) => {
    requestAnimationFrame(this.frame); if (document.hidden || this.frozen || this.loading) { this.tempo.rest(); this.drop(); return; }
    const p = this.tempo, gl = this.view.R.getContext() as WebGL2RenderingContext; p.calm = this.mode === 'menu'; p.fixed = save.set.fine === 'high'; const dt = p.tick(t, !this.mark || gl.getSyncParameter(this.mark, gl.SYNC_STATUS) === gl.SIGNALED); if (!dt) return;
    const k = JSON.stringify(p.kept); if (k !== this.wasKept) { this.wasKept = k; this.view.eco = p.q < 0.8; try { localStorage.setItem('backspin-pace', k); /* a slow phone starts where it left off */ } catch { /* full */ } }
    this.step(dt); this.drop(); this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };
  /** one picture. Split out so tests can drive it without a clock. */
  step(real: number) {
    this.view.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 2) * this.quality); const dt = this.paused ? 0 : real; this.pt += dt; if (this.mode === 'menu' || !this.M) { this.menuShot(real); return; } const M = this.M;
    if (dt) { if (this.phase === 'intro') { if (this.pt > 3) { this.phase = 'play'; this.hud.say(''); this.ctl.show(true); this.acc = 0; } } else { this.read(dt); this.acc += dt * this.pace; let n = 0; const now = performance.now(), all = Math.max(1, Math.min(14, Math.floor(this.acc / TICK))); while (this.acc >= TICK && n++ < 14) { this.when = now - dt * 1000 * (1 - Math.min(1, n / all)); this.tick(); if (this.M !== M) return; this.acc -= TICK; } if (this.acc > TICK * 3) this.acc = 0; this.drills(); } }
    const k = this.acc / TICK, slow = dt * this.pace; for (const a of this.actors) { a.blend(k, dt); a.acts(M); } this.bp.set(M.ball.x, M.ball.y, M.ball.z); if (this.bp.distanceTo(this.bw) < 0.4) this.bp.lerpVectors(this.bw, this.bp, k); this.camera(dt); this.people(slow); this.balls(slow); this.overlay(); this.finishFrame(dt);
  }
  /** The ball is slowed down. The walk back between points is not. */
  private get pace() { const p = this.cfg!.pace, M = this.M!; return M.live || (this.mode !== 'match' && this.mode !== 'rally') ? p : Math.max(p, 0.9); }
  private read(dt: number) { const r = this.ctl.read(dt); this.inp = r; if (r.swing) this.swing = r.swing; if (r.toss) this.toss = true; }
  private lens(f: number) { const c = this.view.cam; if (Math.abs(c.fov - f) > 0.02) { c.fov = f; c.updateProjectionMatrix(); } }
  private camera(dt: number) {
    const c = this.view.cam, m = this.me, M = this.M!, e = (r: number) => (dt ? 1 - Math.exp(-dt * r) : 0), fresh = this.eye.lengthSq() < 0.01; this.bump *= Math.exp(-dt * 9); c.up.set(0, 1, 0); if (this.phase === 'intro') { this.intro(c); return; } const end = M.phase === 'done' && M.t > 0.9 && this.mode === 'match';
    if (end) { const w = this.actors.find(a => a.m.team === M.winner)!, s = w.see, q = M.t * 0.22 + 0.5, d = w.m.dir; this.tmp.set(s.x + Math.sin(q) * 2.6, 1.55, s.z + d * Math.cos(q) * 2.6); this.eye.lerp(this.tmp, e(5)); this.look.lerp(this.tmp.set(s.x, 1.12, s.z), e(6)); this.lens(44); }
    else if (m) { // through your own eyes, or a touch behind them so the racket stays in view
      const s = this.actors[m.id].see, d = m.dir, sp = Math.hypot(s.vx, s.vz), bob = Math.min(1, sp / 3) * 0.008; this.tmp.set(s.x * 0.97, 1.5 + Math.cos(s.ph * Math.PI * 4) * bob, s.z - d * 0.52); if (fresh) this.eye.copy(this.tmp); this.eye.lerp(this.tmp, e(22)); const live = M.phase === 'rally', by = live ? sat((this.bp.y - 1.25) / 1) : 0; this.tmp.set(s.x * 0.42 + (live ? clamp(this.bp.x, -1, 1) * 0.12 : 0), 0.6 + by * 0.5, d * 0.35); if (fresh) this.look.copy(this.tmp); this.look.lerp(this.tmp, e(7)); this.lens(save.set.fov); }
    else { this.tmp.set(3.1, 2.15, -3.5); if (fresh) this.eye.copy(this.tmp); this.eye.lerp(this.tmp, e(3)); this.tmp.set(this.bp.x * 0.2, 0.75, clamp(this.bp.z, -2, 2) * 0.22); if (fresh) this.look.copy(this.tmp); this.look.lerp(this.tmp, e(3)); this.lens(48); }
    c.position.copy(this.eye); c.position.y += Math.sin(this.pt * 47) * this.bump * 0.012; c.lookAt(this.look); c.updateMatrixWorld();
  }
  /** a look at each of them before the first serve */
  private intro(c: THREE.PerspectiveCamera) { const u = clamp(this.pt / 3, 0, 1), me = this.me?.team ?? 0, t = u < 0.5 ? 1 - me : me, k = (u < 0.5 ? u : u - 0.5) * 2, men = this.actors.filter(a => a.m.team === t), s = men[0].see, d = men[0].m.dir, x = men.reduce((a, q) => a + q.see.x, 0) / men.length, w = men.length > 1 ? 1.4 : 1; c.position.set(x + (1.5 - k * 0.45) * w, 1.5, s.z + d * (1.75 - k * 0.2) * w); c.lookAt(x + 0.05, 1.2, s.z); this.lens(42); c.updateMatrixWorld(); const n = this.cfg!.sides[t].name; if (this.shown !== n + t) { this.shown = n + t; this.hud.say(n, t === me && this.me ? '' : this.mode === 'rally' ? 'Keep it going together' : 'Against', 'name'); } }
  private people(dt: number) {
    const M = this.M!, eco = !this.view.fine || this.quality < 0.75; this.drawn++; const b = this.bp; this.actors.forEach((a, i) => {
      const mine = a.m === this.me, inside = mine && this.phase !== 'intro' && !(M.phase === 'done' && M.t > 0.9 && this.mode === 'match'); a.act.first = inside; a.ath.first.value = +inside; a.ath.near.value = inside ? 0.16 : this.me && !mine && a.m.team === this.me.team && this.phase !== 'intro' ? 1.05 : 0; a.owed += dt; if (!mine && eco && this.actors.length > 2 && (this.drawn + i) % 2) return; const act = a.mood === 'ready' || a.m.since < 0.6; a.anim.update(a.see, Math.max(a.owed, 1e-4), { mood: a.mood, act: act || inside ? a.act : undefined, other: { x: b.x, y: b.y - 1.5, z: b.z } }); a.owed = 0; a.ath.pose(); if (act || inside) a.paddle.put(a.anim.at, a.anim.tip, a.anim.face); else a.paddle.put(...a.anim.held()); });
  }
  private balls(dt: number) {
    const M = this.M!, v = this.bv!, b = M.ball, live = M.phase === 'rally' || M.phase === 'point' || M.phase === 'game' || M.phase === 'done', idle_ = this.mode === 'drill' || this.mode === 'lesson' ? M.held && !M.serving : false, S = M.men[0]; v.mesh.visible = !idle_; if (idle_) this.bp.set(0.1, -1, 0); if (M.held && !idle_) { const a = this.actors[M.serving ? 0 : M.server]; this.bp.x += a.see.x - a.m.b.x; this.bp.z += a.see.z - a.m.b.z; } void S;
    v.put(this.bp.x, this.bp.y, this.bp.z, M.held ? [0, 0, 0] : [b.wx, b.wy, b.wz], dt, live && !M.held, SPIN[this.spin], this.view.cam); v.targets(this.mode === 'drill' || this.mode === 'lesson' ? this.les.targets : []); v.tick(dt); this.netM?.tick(dt);
  }
  private finishFrame(dt: number) { const p = this.view.cam.position; ear.x = p.x; ear.z = p.z; this.view.cam.getWorldDirection(this.tmp); ear.yaw = Math.atan2(this.tmp.x, this.tmp.z); this.busy *= Math.exp(-dt * 0.35); const up = this.M && (this.M.phase === 'game' || this.M.phase === 'done'); if (this.mode === 'match') excite(up ? 1 : this.busy); this.view.arena?.update(dt, this.place.crowd ? (up ? 0.9 : this.M?.phase === 'point' ? 0.2 + this.busy * 0.5 : 0.06) : 0); this.board(dt); this.view.draw(); }

  /** everything drawn over the picture */
  private onScreen(x: number, y: number, z: number): [number, number, boolean] { const v = this.tmp.set(x, y, z).project(this.view.cam); return [(v.x + 1) * innerWidth * 0.5, (1 - v.y) * innerHeight * 0.5, v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.15]; }
  private overlay() {
    const M = this.M!, m = this.me, H = this.hud; if (this.mode === 'match') { const e = M.edge(); H.score({ pts: M.pts, won: M.won, serve: M.men[M.server]?.team ?? 0, games: M.rules.games }, e && M.phase !== 'game' && M.phase !== 'done' ? (e.what === 'match' ? 'Match point' : 'Game point') : ''); } if (this.mode === 'rally') H.runs(M.run, Math.max(M.best, save.stats.together), M.lives); if (!m || this.phase !== 'play') return;
    this.ctl.hint(M.server === m.id && (M.phase === 'serve' || (M.phase === 'ready' && M.serving)) ? 'Touch to serve' : M.server === m.id && M.phase === 'toss' ? 'Swing' : ''); const q = m.meet; if (!q || M.phase !== 'rally' || M.next !== m.id || !save.set.ring || this.paused || q.t > 0.9) { H.ring(null); return; }
    const x = Match.x(m, clamp(q.lat, -1.3, 1.5)), [px, py, ok] = this.onScreen(x, q.y, q.z), far = q.lat > 1.02 || q.lat < -0.8; H.ring(ok || far ? { x: clamp(px, 30, innerWidth - 30), y: clamp(py, 40, innerHeight - 24), k: sat((q.t - 0.05) / 0.6), r: 17, now: q.t < 0.115, far } : null);
  }
  private menuT = 0; private lookX = 0;
  private menuShot(dt: number) {
    this.menuT += dt; const s = this.stage, x = 0, z = -HL - 0.95, F = 0.62; if (s) { const b = newBody(0, x, z, F - 0.5 + 0.25 * this.spotSide), t = this.menuT; b.free = 0; s.an.update(b, Math.max(dt, 1e-4), { mood: 'ready', act: { dir: 1, lat: 0.3 + Math.sin(t * 0.7) * 0.03, y: 1.12 + Math.sin(t * 1.1) * 0.02, back: false, wind: 0, since: 9, shot: null, hold: false, ball: { x: 0, y: 99, z: 0 }, first: false } }); s.a.pose(); s.p.put(s.an.at, s.an.tip, s.an.face); } this.lookX += (this.spotSide * 0.62 - this.lookX) * (1 - Math.exp(-dt * 5)); const c = this.view.cam, q = F + Math.sin(this.menuT * 0.13) * 0.08; c.up.set(0, 1, 0); const X = -Math.cos(q) * this.lookX, Z = Math.sin(q) * this.lookX; c.position.set(x + Math.sin(q) * 2.7 + X * 0.25, 1.42, z + Math.cos(q) * 2.7 + Z * 0.25); c.lookAt(x + X, 1.12, z + Z); this.lens(38); this.view.shade(0, 0, 4.4); this.view.arena?.update(dt, 0.05); this.board(dt); this.view.draw();
  }
  /** the scoreboard on the wall */
  private boardT = 0; private boardKey = ''; private board(dt: number) {
    this.boardT -= dt; const a = this.view.arena, g = a?.screen; if (!a?.screens || !g || this.boardT > 0) return; this.boardT = 0.25; const M = this.M, c = this.cfg, key = M && c ? this.place.id + this.mode + M.pts + M.won + M.server + M.run + M.lives + c.sides[0].name : 'menu' + this.place?.id; if (key === this.boardKey) return; this.boardKey = key; g.fillStyle = '#080a10'; g.fillRect(0, 0, 512, 292); g.textAlign = 'center'; const F = (s: number) => `italic 900 ${s}px "Barlow Condensed", sans-serif`;
    if (M && c && this.mode === 'match') [0, 1].forEach(k => { const x = k ? 384 : 128; g.fillStyle = c.sides[k].kit.shirt; g.fillRect(k ? 262 : 10, 14, 240, 10); g.fillStyle = '#fff'; g.font = F(42); g.fillText(c.sides[k].name.toUpperCase(), x, 68, 230); g.font = F(168); g.fillText(String(M.pts[k]), x, 210); g.font = F(48); g.fillStyle = '#ffd24a'; g.fillText(M.rules.games > 1 ? String(M.won[k]) : '', x, 272); if (M.men[M.server]?.team === k) { g.beginPath(); g.arc(k ? 280 : 232, 150, 9, 0, 7); g.fill(); } }); else if (M && this.mode === 'rally') { g.fillStyle = '#fff'; g.font = F(200); g.fillText(String(M.run), 256, 200); g.font = F(44); g.fillStyle = '#ffd24a'; g.fillText('IN A ROW', 256, 262); } else { g.fillStyle = '#ff7a2e'; g.fillRect(0, 92, 512, 108); g.fillStyle = '#fff'; g.font = F(92); g.fillText('BACKSPIN', 256, 178, 480); } a.screens.needsUpdate = true;
  }
}
export { HW, TH, D, topOf };
