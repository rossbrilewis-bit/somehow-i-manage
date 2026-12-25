// Runs the show: loads a hall, puts sixteen people in it, turns thumbs into throws and ticks into pictures.
import { Pace } from './pace';
import * as THREE from 'three';
import { Animator, type Act } from '../anim/animator';
import { Clips } from '../anim/pose';
import { Arena } from '../gfx/arena';
import { Athlete, bytes, type Kit } from '../gfx/athlete';
import { BallSet } from '../gfx/balls';
import { View } from '../gfx/view';
import { S, copyBody, newBody, type Body } from '../move/body';
import { World } from '../move/world';
import { heardIt, hostHears, isNews, packAll, packMe, takeAll, takeMe, throwMsg } from '../net/wire';
import { Brains } from '../play/bot';
import { Bout, SIDE, TICK, ahead, idle, noTally, passes, type Cmd, type Entry, type Ev, type Man, type Rules, type Tally } from '../play/bout';
import { Session, drill, partners } from '../play/drills';
import { even } from '../play/skills';
import { last } from '../play/clubs';
import { save, store } from '../save';
import { BOARD, D, W, boxes, venue, type Venue } from '../venues';
import { ambience, buzz, ear, excite, hush, levels, music, sfx, vol, wake } from './audio';
import { Controls } from './controls';
import { Hud } from './hud';
import { STEPS } from './lessons';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), sat = (v: number) => clamp(v, 0, 1), wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2)), KMH = 3.6;

export interface Side { name: string; short: string; kit: Omit<Kit, 'name' | 'num'>; men: Entry[] }
export interface MatchCfg { sides: [Side, Side]; venue: string; rules: Rules; seed: number; /** this phone's number: the player whose entry carries it is yours */ phone: number; /** joined part way through, off the bench */ on?: { set: number; won: [number, number] } }
export interface Link { host: boolean; fast(s: string, to?: number): void; tell(m: object, to?: number): void; ready(): void }
export type Over = { k: 'match'; won: boolean; me: number; score: [number, number]; names: [string, string]; cols: [string, string]; tally: Tally; clean: number; /** sets you were part of */ sets: number; sub: boolean; decider: boolean; best: { name: string; team: number; t: Tally }[]; quit?: boolean } | { k: 'lesson' } | { k: 'drill'; id: string; score: number; marks: [number, number, number]; stars: number };
type Mode = 'menu' | 'match' | 'lesson' | 'drill';

/** One person on screen: the body the rules know about, eased between ticks, and the figure you see. */
class Actor {
  was: Body; see: Body; mood: 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired' = 'ready'; act: Act = { ball: false, charge: -1, power: 0, shake: 0, thrown: 9, grab: 9, open: 0.4, caught: 9, block: 0, picked: 9, hurt: 9, hx: 0, hz: 0, pitch: 0, eye: null }; ex = 0; ey = 0; ez = 0; owed = 0;
  constructor(public m: Man, public ath: Athlete, public anim: Animator, public col: string) { this.was = { ...m.b }; this.see = { ...m.b }; }
  before() { copyBody(this.was, this.m.b); }
  jump() { copyBody(this.was, this.m.b); copyBody(this.see, this.m.b); this.ex = this.ey = this.ez = 0; this.anim.reset(); }
  blend(k: number, dt: number) {
    const a = this.was, b = this.m.b, s = this.see; copyBody(s, b); if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 0.6) { s.x = lerp(a.x, b.x, k); s.y = lerp(a.y, b.y, k); s.z = lerp(a.z, b.z, k); s.vx = lerp(a.vx, b.vx, k); s.vz = lerp(a.vz, b.vz, k); s.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; s.h = lerp(a.h, b.h, k); } if (a.s === b.s && b.t >= a.t) s.t = lerp(a.t, b.t, k); let d = b.ph - a.ph; if (d < -0.5) d += 1; else if (d > 0.5) d -= 1; s.ph = (a.ph + d * k + 1) % 1;
    const e = Math.exp(-dt * 12); this.ex *= e; this.ey *= e; this.ez *= e; s.x += this.ex; s.y += this.ey; s.z += this.ez;
  }
  acts() { const m = this.m, a = this.act; a.ball = m.ball >= 0; a.charge = m.charge; a.power = Bout.power(m); a.shake = Bout.shaky(m); a.thrown = m.follow; a.grab = m.grab; a.open = m.tn.window; a.caught = m.caught; a.block = m.block; a.picked = m.picked; a.hurt = m.hurt; a.hx = m.hx; a.hz = m.hz; a.pitch = m.pitch; }
}
/** numbers kept for each player and ball, each tick, for the replay */
const MN = 25, QN = 6, KEEP = 220;

const kept = () => { try { return JSON.parse(localStorage.getItem('rubber-pace') || 'null'); } catch { return null; } };
export class Game {
  view: View; ctl: Controls; hud: Hud; clips!: Clips; mode: Mode = 'menu'; place!: Venue; world = new World(boxes()); paused = false; frozen = false; ready = false; loading = true; bout: Bout | null = null; brains: Brains | null = null; actors: Actor[] = []; me: Man | null = null; yaw = 0; pitch = 0;
  onOver: (o: Over) => void = () => {}; onPause: () => void = () => {}; onLoad: (on: boolean, name: string) => void = () => {}; /** tests can drive the player */ auto: ((m: Man) => Cmd) | null = null;
  private cfg: MatchCfg | null = null; private net: Link | null = null; private waiting = false; private seen = new Map<number, { t: number; ahead: Map<number, number> }>(); private early: [number, string][] = []; private news: Ev[] = []; private finals: Tally[] | null = null;
  private balls: BallSet | null = null; private bx: { x: number; y: number; z: number; px: number; py: number; pz: number; ox: number; oy: number; oz: number; k: number; key: string }[] = []; private acc = 0; private phase: 'intro' | 'play' = 'play'; private pt = 0; private fast = false; private inp = { x: 0, y: 0, throw: false, catch: false, dodge: false, jump: false }; private over = false; private clean = 0; private wasOut = false; private ends = 0;
  private eye = new THREE.Vector3(); private seat = 0; private bump = 0; private roll = 0; private wide = 0; private dip = 0; private kick = 0; private look = new THREE.Vector3(); private spot = new THREE.Vector3(); private tmp = new THREE.Vector3(); private rr = 20; private ripe = false; private stick: { id: number; a: number } | null = null; private outAt = -1;
  private tape = new Float32Array(0); private tn = 0; private lastOut: { tick: number; who: number; by: number; flew: number } | null = null; private flew = new Map<number, number>(); private rp: { from: number; to: number; at: number; side: number; bodies: Body[] } | null = null; private replayed = 0;
  private busy = 0; private show = 0; private stage: { a: Athlete; an: Animator } | null = null; private shown = ''; private spotSide = 0; private drawn = 0; /** own-player packets, counted by themselves: sharing this with anything else once stopped them going out */ private sent = 0;
  private step_ = { i: 0, done: 0, n: 0, moved: 0, turned: 0, feed: 0, ax: 0, az: 0, ay: 0 };
  private session: Session | null = null;
  constructor(public canvas: HTMLCanvasElement, ui: HTMLElement) {
    const fine = save.set.fine === 'high' || (save.set.fine === 'auto' && !/Android [5-9]\b/.test(navigator.userAgent)); this.view = new View(canvas, fine); this.hud = new Hud(ui); this.ctl = new Controls(ui); ui.append(this.hud.root); this.hud.mode('off'); this.ctl.onAny = () => { wake(); this.skip(); }; addEventListener('pointerdown', () => this.skip()); this.hud.onPause = this.ctl.onPause = () => this.pause(); this.hud.onFast = on => (this.fast = on); this.settings();
    document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && this.mode !== 'menu' && !this.net) this.pause(); });
  }
  private skip() { if (this.phase === 'intro' && this.pt > 0.4) this.pt = 99; if (this.rp && this.rp.at > 0.3) this.endReplay(); }
  settings() { const s = save.set; vol.fx = s.fx; vol.crowd = s.crowd; vol.music = s.music; vol.buzz = s.buzz; levels(); this.ctl.left = s.left; this.ctl.size = s.size; this.ctl.layout(); if (this.me) this.me.e.assist = s.assist; if (this.mode === 'menu') music(s.music > 0 && this.ready); }
  async boot() { const [j, b] = await Promise.all([new Promise<any>((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', 'a/moves.json'); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { no(e); } }; x.onerror = no; x.send(); }), bytes('a/moves.bin'), document.fonts?.load('italic 900 40px "Barlow Condensed"').catch(() => 0)]); this.clips = new Clips(j, b); await this.hall('school'); this.ready = true; this.loading = false; requestAnimationFrame(this.frame); }

  // ------------------------------------------------------------------ setting up
  private asked = 0; private job = 0;
  private async hall(id: string) { const n = ++this.asked; if (this.place?.id === id && this.view.arena) return; const v = venue(id), a = await Arena.load(this.view.R, id, { fine: this.view.fine }); if (n !== this.asked) { a.dispose(); return; } this.view.use(a, v.hall); this.place = v; }
  private clear() { for (const a of this.actors) { this.view.scene.remove(a.ath.mesh); a.ath.dispose(); } this.actors = []; if (this.stage) { this.view.scene.remove(this.stage.a.mesh); this.stage.a.dispose(); this.stage = null; this.shown = ''; } if (this.balls) { this.view.scene.remove(this.balls.group); this.balls.dispose(); this.balls = null; } this.bout = null; this.brains = null; this.session = null; this.me = null; this.cfg = null; this.rp = null; this.lastOut = null; this.tn = 0; this.acc = 0; this.paused = false; this.over = false; this.fast = false; this.clean = 0; this.wasOut = false; this.ends = 0; this.seat = 0; this.replayed = 0; this.outAt = -1; this.phase = 'play'; this.news = []; this.seen.clear(); this.finals = null; this.waiting = false; this.hud.say(''); this.hud.hint(''); }
  /** the athlete standing behind the menus */
  async present(id: string, kit: Kit, side: number) { this.spotSide = side; const key = id + JSON.stringify(kit); if (this.mode !== 'menu' || this.shown === key || !this.clips) return; this.shown = key; const n = ++this.show, a = await Athlete.load(id, kit); if (n !== this.show || this.mode !== 'menu') { a.dispose(); return; } if (this.stage) { this.view.scene.remove(this.stage.a.mesh); this.stage.a.dispose(); } this.view.scene.add(a.mesh); this.stage = { a, an: new Animator(this.clips, a.rig) }; }
  menu() { /* leaving in the middle of loading: take its screen away now, not when that load ends */ if (this.loading) this.onLoad(false, ''); this.job++; this.mode = 'menu'; this.net = null; this.early = []; this.clear(); this.ctl.show(false); this.hud.mode('off'); ambience(0); music(vol.music > 0); const j = this.job; this.loading = true; void this.hall('school').finally(() => { if (j === this.job) { this.loading = false; } }); }
  private async cast(cfg: MatchCfg) {
    this.cfg = cfg; const B = (this.bout = new Bout([cfg.sides[0].men, cfg.sides[1].men], cfg.rules, cfg.seed)), boss = !this.net || this.net.host; if (cfg.on) B.join(cfg.on.set, cfg.on.won); B.own(cfg.phone, boss); this.brains = boss ? new Brains(B) : null; this.me = B.men.find(m => m.e.phone === cfg.phone) ?? null; if (this.me) this.me.e.assist = save.set.assist; B.tell = e => this.happen(e); B.claim = c => this.net?.tell({ t: 'claim', ...c }); B.threw = q => { if (this.net && !this.net.host) this.net.tell(throwMsg(q)); };
    const size = this.view.fine ? 1024 : 512; const all = await Promise.all(B.men.map(m => Athlete.load(m.e.look, { ...cfg.sides[m.team].kit, name: last(m.e.name), num: m.e.num }, m === this.me ? 1024 : size))); if (this.bout !== B) { all.forEach(a => a.dispose()); return; } all.forEach((a, i) => { this.view.scene.add(a.mesh); this.actors.push(new Actor(B.men[i], a, new Animator(this.clips, a.rig), cfg.sides[B.men[i].team].kit.shirt)); });
    this.balls = new BallSet(B.balls.length, this.view.cam, this.place.hall === 'neon'); this.view.scene.add(this.balls.group); this.bx = B.balls.map(q => ({ x: q.x, y: q.y, z: q.z, px: q.x, py: q.y, pz: q.z, ox: 0, oy: 0, oz: 0, k: 1, key: '' })); this.tape = new Float32Array(KEEP * (B.men.length * MN + B.balls.length * QN)); this.tn = 0; this.view.shade(); this.square();
  }
  /** face the other side */
  private square() { const m = this.me; if (!m) return; this.yaw = m.team ? Math.PI : 0; this.pitch = -0.02; m.b.yaw = this.yaw; }
  /** Hand everything to the graphics chip while the loading screen is still up. Left to the first picture of the match, it froze a slow phone for many seconds just after "go". */
  private async warm(on: () => boolean) {
    const { R, scene, cam } = this.view, breath = () => new Promise(ok => setTimeout(ok)), culled: THREE.Object3D[] = [], texs = new Set<THREE.Texture>(); R.compile(scene, cam); await breath(); if (!on()) return;
    scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture && !(v as any).isRenderTargetTexture) texs.add(v as THREE.Texture); });
    try { for (const t of texs) { if ((t.image as any)?.width) R.initTexture(t); await breath(); if (!on()) return; } this.view.size(innerWidth, innerHeight, 0.2); R.shadowMap.needsUpdate = true; this.view.draw(); await this.settled(on); } finally { for (const o of culled) o.frustumCulled = true; }
  }
  /** Wait until the graphics chip has really finished. gl.finish() does not wait in a browser. */
  private async settled(on: () => boolean) { const gl = this.view.R.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return; for (const t = performance.now(); performance.now() - t < 25000 && on(); ) { await new Promise(ok => setTimeout(ok, 16)); const r = gl.clientWaitSync(s, 0, 0); if (r !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(s); }
  private async enter(id: string, name: string, f: (on: () => boolean) => Promise<void>) { this.loading = true; this.ctl.show(false); this.hud.mode('off'); this.tempo.fresh(); this.onLoad(true, name); const j = ++this.job, on = () => j === this.job; try { this.clear(); await this.hall(id); if (on()) await f(on); if (on()) await this.warm(on); } finally { if (on()) { this.loading = false; this.onLoad(false, name); } } return on(); } // leaving while it loads calls the whole thing off
  async startMatch(cfg: MatchCfg, net: Link | null = null) {
    this.net = net; this.told = false; this.gone = []; const here = await this.enter(cfg.venue, venue(cfg.venue).name, async on => { await this.cast(cfg); if (!on()) return; this.mode = 'match'; this.hud.sides({ name: cfg.sides[0].name, col: cfg.sides[0].kit.shirt }, { name: cfg.sides[1].name, col: cfg.sides[1].kit.shirt }, this.me?.team ?? 0); this.hud.mode('match'); music(false); ambience(this.place.crowd); });
    if (!here) return; this.pt = 0; if (net) { this.waiting = !this.told; this.phase = 'play'; this.ctl.show(true); if (this.waiting) this.hud.toast('Waiting for the other phones…', 60000); net.ready(); for (const [f, s] of this.early.splice(0)) this.receive(f, s); for (const [f, n] of this.gone.splice(0)) this.left(f, n); } else { this.phase = 'intro'; }
  }
  /** WiFi: every phone has loaded, or has had long enough. A slow phone can hear this while it is still loading, so it is remembered. */
  private told = false;
  go() { this.told = true; this.waiting = false; this.hud.toast(''); this.acc = 0; }
  async startLesson(look: string, kit: Omit<Kit, 'name' | 'num'>, foe: Omit<Kit, 'name' | 'num'>) {
    this.net = null; const here = await this.enter('school', 'Westgate Gym', async on => { const E = (name: string, num: number, look: string, phone?: number): Entry => ({ name, num, look, skills: even(7), wits: 0, phone }); await this.cast({ sides: [{ name: 'You', short: 'YOU', kit, men: [E('You', 1, look, 0)] }, { name: 'Targets', short: 'THEM', kit: foe, men: ['axel', 'juno', 'dre'].map((l, i) => E('Target', i + 7, l)) }], venue: 'school', rules: { sets: 1, clock: 900, balls: 4 }, seed: 5, phone: 0 }); if (!on()) return; const B = this.bout!; B.drill = true; B.phase = 'play'; this.brains!.calm = true; B.men[0].b.z = -7; B.men[0].b.x = 0; [[-2.4, 5], [0.2, 6], [2.6, 4.4]].forEach(([x, z], i) => { B.men[i + 1].b.x = x; B.men[i + 1].b.z = z; }); B.balls.forEach((q, i) => { q.cold = false; q.x = -3 + i * 2; q.z = -4.2; }); this.actors.forEach(a => a.jump()); this.mode = 'lesson'; this.hud.mode('drill'); music(false); ambience(0); });
    if (!here) return; this.step_.i = 0; this.teach(); this.ctl.show(true);
  }
  /** a training session: the short drills of a career */
  async startDrill(id: string, you: Entry, kit: Side['kit'], foe: Side['kit']) {
    const d = drill(id); this.net = null; const here = await this.enter('school', d.name, async on => { await this.cast({ sides: [{ name: 'You', short: 'YOU', kit, men: [{ ...you, phone: 0 }] }, { name: 'Coaches', short: 'THEM', kit: foe, men: partners(d) }], venue: 'school', rules: { sets: 1, clock: 900, balls: d.balls }, seed: 1 + Math.floor(Math.random() * 1e6), phone: 0 }); if (!on()) return; this.session = new Session(this.bout!, d, this.me!); this.square(); this.actors.forEach(a => a.jump()); this.mode = 'drill'; this.hud.mode('drill'); music(false); ambience(0); });
    if (!here) return; this.hud.hint(`<b>${d.what}</b>${d.tip}`); this.ctl.show(true);
  }

  // ------------------------------------------------------------------ playing
  pause() { if (this.mode === 'menu' || this.loading || this.paused || this.over) return; if (!this.net) this.paused = true; this.ctl.release(); if (document.pointerLockElement) document.exitPointerLock?.(); this.onPause(); }
  resume() { this.paused = false; hush(false); }
  quit() { this.finish(true); }
  private cmd(): Cmd { const m = this.me!; if (this.auto) { const c = this.auto(m); this.yaw = c.yaw; this.pitch = c.pitch; return c; } const i = this.inp, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: -c * i.x + s * i.y, z: s * i.x + c * i.y, yaw: this.yaw, pitch: this.pitch, throw: i.throw, catch: i.catch, dodge: i.dodge, jump: i.jump }; }
  private tick() {
    const B = this.bout!; for (const a of this.actors) a.before(); B.balls.forEach((q, i) => { const v = this.bx[i]; v.px = q.x; v.py = q.y; v.pz = q.z; }); if (this.waiting) return; const S_ = this.session; let mine = this.me ? this.cmd() : null; if (S_ && mine) mine = S_.mine(mine); B.step(m => (m === this.me ? mine! : S_ ? S_.cmd(m) : this.brains ? this.brains.cmd(m) : idle(m.b.yaw))); this.record();
    if (this.net) { if (this.net.host) { if (this.news.length) { this.net.tell({ t: 'ev', l: this.news.map(e => [e.k, e.who, e.by, e.ball, +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2), +e.v.toFixed(1), e.a]) }); this.news = []; } if (B.tick % 3 === 0) { this.net.fast(packAll(B, 0)); this.net.fast(packAll(B, 1)); } } else if (this.me && this.me.where === 'in' && ++this.sent % 2 === 0) this.net.fast(packMe(this.me, this.sent)); }
    if (S_ && !this.over) { S_.tick(); if (S_.wait <= 0) this.hud.hint(''); if (S_.done) { this.over = true; this.ctl.show(false); this.hud.mode('off'); const O = { k: 'drill' as const, id: S_.d.id, score: S_.score, marks: S_.marks, stars: S_.stars }; if (O.stars > 1) sfx.up(); else sfx.horn(); this.onOver(O); return; } }
    if (this.mode === 'lesson') this.drill(); const m = this.me; if (m) { if (m.where !== 'in') { if (!this.wasOut) this.outAt = this.pt; this.wasOut = true; } }
    if (B.phase === 'done' && B.t > 2.4 && !this.over) this.finish(false);
  }
  private finish(quit: boolean) {
    const B = this.bout, c = this.cfg; if (!B || !c || this.over || this.mode !== 'match') return; this.over = true; this.endReplay(); this.ctl.show(false); this.hud.say(''); this.hud.mode('off'); const me = this.me?.team ?? 0, T = B.men.map((m, i) => this.finals?.[i] ?? m.s), rank = B.men.map((m, i) => ({ name: m.e.name, team: m.team, t: T[i], v: T[i].hits * 2 + T[i].catches * 3 + T[i].blocks * 0.5 + T[i].dodges * 0.3 })).sort((a, b) => b.v - a.v);
    if (this.net?.host && !quit) this.net.tell({ t: 'done', s: B.men.map(m => m.s) }); this.onOver({ k: 'match', won: !quit && B.winner === me, me, score: [...B.won] as [number, number], names: [c.sides[0].name, c.sides[1].name], cols: [c.sides[0].kit.shirt, c.sides[1].kit.shirt], tally: this.me ? T[this.me.id] : noTally(), clean: this.clean, sets: B.set - B.first + 1, sub: B.first > 1, decider: B.set === B.rules.sets, best: rank.slice(0, 3), quit });
  }

  // ------------------------------------------------------------------ over the air
  receive(from: number, s: string) {
    const B = this.bout; if (!B || !this.net || this.loading) { if (this.early.length < 300) this.early.push([from, s]); return; } let seen = this.seen.get(from); if (!seen) this.seen.set(from, (seen = { t: -1, ahead: new Map() }));
    if (s[0] === 'P') { const m = this.net.host ? B.men.find(q => q.e.phone === from) : null; if (m && !m.local) this.eased(() => takeMe(m, s, seen!)); return; } if (s[0] === 'S') { if (!this.net.host) this.eased(() => takeAll(B, s, this.me?.id ?? -1, 0.03, seen!)); return; }
    let m: any; try { m = JSON.parse(s); } catch { return; } const who = B.men.find(q => q.e.phone === from);
    if (this.net.host) { if (who) hostHears(B, who, m); return; }
    if (m.t === 'ev') for (const [k, a, b, c, x, y, z, v, q] of m.l) { const e = { k, who: a, by: b, ball: c, x, y, z, v, a: q } as Ev; if (!heardIt(e, this.me?.id ?? -1)) this.happen(e, true); } else if (m.t === 'done') this.finals = m.s;
  }
  /** news from another phone moves people: slide them there instead of jumping */
  private eased(f: () => void) { const o = this.actors.map(a => [a.m.b.x, a.m.b.y, a.m.b.z]); f(); this.actors.forEach((a, i) => { const dx = o[i][0] - a.m.b.x, dy = o[i][1] - a.m.b.y, dz = o[i][2] - a.m.b.z; if (dx || dy || dz) { const far = Math.hypot(dx, dy, dz) > 1.8; a.ex = far ? 0 : a.ex + dx; a.ey = far ? 0 : a.ey + dy; a.ez = far ? 0 : a.ez + dz; a.was.x = a.m.b.x; a.was.y = a.m.b.y; a.was.z = a.m.b.z; } }); }
  /** a guest has gone: the computer takes over */
  /** guests who left while this phone was still loading */ private gone: [number, string][] = [];
  left(phone: number, name: string) { if (this.loading) { this.gone.push([phone, name]); return; } const B = this.bout; const m = B?.men.find(q => q.e.phone === phone); if (m) { m.bot = m.local = true; m.e.phone = undefined; m.e.wits = 0.5; } this.hud.toast(`${name} left. The computer plays on.`, 2600); }

  // ------------------------------------------------------------------ hearing, seeing and saying what happened
  private col(m: Man) { return this.cfg!.sides[m.team].kit.shirt; }
  private happen(e: Ev, far = false) {
    const B = this.bout!, me = this.me, M = B.men, w = M[e.who], by = M[e.by], mine = !!me && e.who === me.id, near = Math.hypot(e.x - ear.x, e.z - ear.z), ours = !!me && !!w && w.team === me.team; this.session?.hear(e); if (!far && this.net?.host && isNews(e)) this.news.push({ ...e });
    const nm = (m: Man) => (m === me ? 'You' : last(m.e.name)), hard = this.place.hall === 'warehouse' ? 1 : 0;
    switch (e.k) {
      case 'step': if (mine) sfx.step(e.x, e.z, e.v * 0.8, hard); else if (near < 7) sfx.step(e.x, e.z, e.v * 0.6, hard); break; case 'dash': sfx.dash(e.x, e.z); if (mine) { buzz(18); this.bump = Math.max(this.bump, 0.25); } break; case 'jump': sfx.jump(e.x, e.z); break; case 'land': if (near < 9) sfx.land(e.x, e.z, e.v, hard); if (mine) this.dip = Math.min(0.12, e.v * 0.03); break; case 'vault': if (near < 9) sfx.whoosh(e.x, e.z, 0.2); break;
      case 'throw': this.flew.set(e.ball, this.tn); sfx.fling(e.x, e.z, e.v); this.busy = Math.min(1, this.busy + 0.12); if (mine) { this.kick = 1; buzz(e.a ? [12, 20, 30] : 16); if (e.a) sfx.nice(); this.hud.toast(`${Math.round(e.v * KMH)} km/h${e.a ? ', perfect release' : ''}`, 900, e.a ? 'ok' : ''); if (e.v > save.stats.best && !this.auto) save.stats.best = e.v; } break;
      case 'bounce': if (near < 16) sfx.bounce(e.x, e.z, e.v); break; case 'pick': if (near < 8) sfx.pick(e.x, e.z); if (mine) buzz(10); break; case 'block': sfx.block(e.x, e.z); if (mine) { buzz(35); this.bump = 0.5; this.hud.toast('Blocked', 900); } break; case 'grab': if (mine) sfx.whoosh(e.x, e.z, 0.16); break; case 'fake': if (mine) sfx.whoosh(e.x, e.z, 0.2); break;
      case 'near': if (mine) { const [dx, dz] = [e.x - me!.b.x, e.z - me!.b.z]; sfx.by(-dx * Math.cos(this.yaw) + dz * Math.sin(this.yaw) > 0 ? 1 : -1, 16); if (this.mode === 'match') sfx.crowd('ooh', 0.35); } break;
      case 'catch': sfx.slap(e.x, e.z, e.v); sfx.crowd('roar', 0.8); this.busy = 1; if (mine) { buzz([30, 30, 60]); sfx.nice(); this.bump = 0.35; this.hud.say('CAUGHT', by && this.mode === 'match' ? `${nm(by)} is out` : '', 'good small', 1300); } else if (by === me) this.hud.say('', ''); break;
      case 'hit': if (!w || !by) break; this.lastOut = { tick: this.tn, who: e.a ? e.by : e.who, by: e.a ? e.who : e.by, flew: this.flew.get(e.ball) ?? this.tn - 40 }; if (!e.a) { sfx.thwack(e.x, e.z, e.v); this.balls?.puff(e.x, e.y, e.z, this.view.cam, this.col(by)); } this.busy = 1; if (this.mode === 'match') { sfx.crowd(ours ? 'ooh' : 'roar', 0.6); if (e.a) this.hud.feed(nm(by), this.col(by), 'caught', nm(w), this.col(w), mine || by === me); else this.hud.feed(nm(by), this.col(by), 'hit', nm(w), this.col(w), mine || by === me); }
        if (mine && this.mode === 'match') { this.hud.hurt(); buzz([60, 40, 120]); this.bump = 1; this.hud.say('OUT', e.a ? `${nm(by)} caught it` : `Hit by ${nm(by)}`, 'bad', 1500); if (!e.a) sfx.sad(); } else if (mine) { this.hud.hurt(); buzz(60); this.bump = 0.7; } else if (by === me && !e.a) { buzz([25, 25, 45]); this.hud.say('HIT', this.mode !== 'match' ? '' : `${nm(w)} is out`, 'good small', 1000); if (e.v) sfx.nice(); } break;
      case 'back': if (!w || !by) break; if (mine) { this.hud.say('YOU ARE BACK', `${nm(by)} made the catch`, 'good small', 1700); sfx.up(); buzz([30, 40, 30]); } else if (ours) this.hud.toast(`${nm(w)} is back in`, 1300, 'ok'); break; case 'in': if (mine) this.square(); break;
      case 'warn': if (mine) { this.hud.toast('Throw it. Three seconds', 1500, 'bad'); sfx.tick(1); buzz(30); } break; case 'late': if (mine) this.hud.toast('Held too long. It goes to them', 1900, 'bad'); break; case 'clear': if (mine) { if (e.a) this.hud.toast('Take it back past the dashed line first', 1500, 'bad'); else if (this.session) { sfx.nice(); buzz(20); } else { this.hud.toast('Ready to throw', 800, 'ok'); sfx.ripe(); } } break;
      case 'count': this.hud.say(String(e.v), this.session ? this.session.d.name : B.set > 1 || e.v === 3 ? `Set ${B.set}` : '', 'count', 700); sfx.beep(false); break; case 'whistle': this.hud.say('GO', this.session ? '' : 'Get to the balls', 'count go', 900); sfx.whistle(); buzz(30); for (const a of this.actors) a.mood = 'ready'; this.wasOut = false; this.replayed = 0; break; case 'sudden': this.hud.say('SUDDEN DEATH', 'Next one out loses the set', 'bad', 2000); sfx.horn(); break;
      case 'set': { const won = e.by === (me?.team ?? 0); sfx.horn(); sfx.crowd(won ? 'roar' : 'clap', 1); if (me && me.where === 'in' && !this.wasOut) this.clean++; const c = this.cfg!, L = B.log[B.log.length - 1], n = this.net && !this.net.host ? '' : L ? `${L.left[e.by]} left standing` : ''; this.hud.say(won ? 'SET WON' : 'SET LOST', `${c.sides[e.by].name}${n ? ', ' + n : ''}`, won ? 'good' : 'bad', 1500); this.ends = this.pt; this.hud.out(null); for (const a of this.actors) a.mood = a.m.team === e.by ? (['cheer', 'pump', 'win'] as const)[a.m.id % 3] : 'tired'; this.ctl.show(false); break; }
      case 'done': { const won = e.by === (me?.team ?? 0); this.endReplay(); sfx.crowd('clap', 1); if (won) { sfx.up(); sfx.crowd('roar', 1); } else sfx.sad(); this.hud.say(won ? 'MATCH WON' : 'MATCH LOST', `${B.won[me?.team ?? 0]} to ${B.won[1 - (me?.team ?? 0)]}`, won ? 'good' : 'bad'); break; }
    }
    if (this.mode === 'lesson' && !this.step_.done && me) { const L = STEPS[this.step_.i]; if (L.on?.(e, me) && ++this.step_.n >= (L.times ?? 1)) this.passed(); }
  }

  // ------------------------------------------------------------------ the lesson
  private teach() { const s = this.step_, L = STEPS[s.i]; Object.assign(s, { done: 0, n: 0, moved: 0, turned: 0, feed: 1.2, ax: this.me!.b.x, az: this.me!.b.z, ay: this.yaw }); const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches; this.hud.hint(`<b>${s.i + 1}. ${L.title}</b>${L.text}${mouse && L.keys ? ` <i>${L.keys}</i>` : ''}`); }
  private passed() { this.step_.done = 1; sfx.up(); buzz(30); this.hud.hint(`<b class="ok">Got it</b>${STEPS[this.step_.i].done}`); }
  private drill() {
    const s = this.step_, B = this.bout!, m = this.me!, L = STEPS[s.i], T = B.men.slice(1); if (s.done) { if (++s.done > 130) { if (++s.i >= STEPS.length) { save.learned = true; store(); this.over = true; this.ctl.show(false); this.hud.hint(''); this.onOver({ k: 'lesson' }); s.done = -1e9; return; } this.teach(); } return; }
    s.moved += Math.hypot(m.b.x - s.ax, m.b.z - s.az); s.turned += Math.abs(wrap(this.yaw - s.ay)); s.ax = m.b.x; s.az = m.b.z; s.ay = this.yaw; if (L.hold?.(m, s)) { this.passed(); return; } m.held = 0;
    if (s.i > 0) for (const q of B.balls) if (q.st === 'loose' && q.z > 0.3 && !L.feed && Math.hypot(q.vx, q.vz) < 1.5) { q.x = -3 + q.id * 2; q.z = -4; q.y = 1.2; q.vx = q.vz = 0; } // they come back to you
    if (L.armed && L.feed && m.ball < 0) { const q = B.balls.find(b => b.st === 'loose'); if (q && m.thrown > 0.6) B.give(m, q); } if (!L.feed) return; if (!L.armed && m.ball >= 0 && m.caught > 0.8) { const q = B.balls[m.ball]; m.ball = -1; q.st = 'loose'; q.x = 0; q.z = 6; q.y = 1; q.vx = q.vz = 0; }
    s.feed -= TICK; const t = T[1]; if (s.feed < 0.8 && t.ball < 0) { const q = B.balls.find(b => b.st === 'loose' && b.id !== m.ball); if (q) B.give(t, q); } if (t.ball >= 0 && s.feed < 0.6) { if (t.charge < 0) t.charge = 0; t.b.yaw = Math.atan2(m.b.x - t.b.x, m.b.z - t.b.z); } if (s.feed <= 0) { s.feed = L.feed[0]; if (t.ball >= 0) { const q = B.balls[t.ball], a = B.hand(t), to = [m.b.x, L.feed[2] === 'high' ? 1.55 : 1.15, m.b.z], v = Bout.arc(a, to, L.feed[1]); B.launch(t, q, a, v, false); } }
  }

  // ------------------------------------------------------------------ replay
  private record() { const B = this.bout!, S_ = B.men.length * MN + B.balls.length * QN; let o = (this.tn % KEEP) * S_; const T = this.tape; for (const m of B.men) { const b = m.b; T.set([b.x, b.y, b.z, b.yaw, b.vx, b.vz, b.h, b.ph, b.s, b.t, b.T, b.kind, b.side, b.rev, b.free, m.pitch, m.ball, m.charge, m.follow, m.grab, m.caught, m.block, m.hurt, m.hx, m.hz], o); o += MN; } for (const q of B.balls) { T.set([q.x, q.y, q.z, q.vx, q.vz, +(q.st === 'live') + 2 * +(q.st === 'held') + (q.by >= 0 ? 4 * q.by : 0)], o); o += QN; } this.tn++; }
  private startReplay() { const L = this.lastOut; if (!L || !save.set.replays || this.tn - L.tick > KEEP - 100 || this.rp) return; const from = Math.max(this.tn - KEEP + 1, L.flew - 45), to = Math.min(this.tn - 1, L.tick + 40); if (to - from < 50) return; this.rp = { from, to, at: 0, side: 0, bodies: this.actors.map(() => newBody(0, 0, 0, 0, 0)) }; this.hud.say(''); this.hud.replay(true); this.balls?.clear(); this.actors.forEach(a => a.anim.reset()); }
  private endReplay() { if (!this.rp) return; this.rp = null; this.hud.replay(false); this.balls?.clear(); this.actors.forEach(a => { a.anim.reset(); a.ath.near.value = a.ath.first.value = 0; }); }
  private replaying(dt: number) {
    const R = this.rp!, B = this.bout!, L = this.lastOut!, T = this.tape, st = B.men.length * MN + B.balls.length * QN; R.at += dt; const f = R.from + R.at * 60 * (Math.abs(R.from + R.at * 45 - L.tick) < 14 ? 0.55 : 0.8), i = Math.floor(f), k = f - i; if (i + 1 >= R.to) { this.endReplay(); return false; } const A = (i % KEEP) * st, Z = ((i + 1) % KEEP) * st, g = (o: number) => lerp(T[A + o], T[Z + o], Math.abs(T[A + o] - T[Z + o]) > 1 ? 0 : k);
    const c = this.view.cam, P = (id: number) => [g(id * MN), g(id * MN + 1), g(id * MN + 2)], v = P(L.who), t = P(L.by); if (!R.side) R.side = Math.abs(v[0]) > 1 ? -Math.sign(v[0]) : 1; const dx = (v[0] - t[0]), dz = v[2] - t[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, w = sat((f - L.flew + 6) / Math.max(14, L.tick - L.flew)), u = w * w * (3 - 2 * w), far = lerp(-2.3, l - 3.1, u), off = lerp(0.85, 1.7, u) * R.side; // over the thrower's shoulder, then after the ball
    c.position.set(clamp(t[0] + ux * far - uz * off, -W / 2 + 0.3, W / 2 - 0.3), lerp(1.95, 1.4, u), clamp(t[2] + uz * far + ux * off, -D / 2 - 1.5, D / 2 + 1.5)); this.tmp.set(v[0], 1.05 + v[1], v[2]); c.lookAt(this.tmp); this.lens(46); c.updateMatrixWorld();
    this.actors.forEach((a, n) => { const o = n * MN, b = R.bodies[n], q = (j: number) => T[A + o + j]; b.x = g(o); b.y = g(o + 1); b.z = g(o + 2); b.yaw = q(3) + wrap(T[Z + o + 3] - q(3)) * k; b.vx = g(o + 4); b.vz = g(o + 5); b.h = g(o + 6); let dp = T[Z + o + 7] - q(7); if (dp < -0.5) dp += 1; else if (dp > 0.5) dp -= 1; b.ph = (q(7) + dp * k + 1) % 1; b.s = q(8); b.t = q(9); b.T = q(10); b.kind = q(11); b.side = q(12); b.rev = q(13); b.free = q(14); b.who = n; const x = a.act; x.pitch = q(15); x.ball = q(16) >= 0; x.charge = q(17); x.power = Bout.power(a.m, q(17)); x.shake = 0; x.thrown = q(18); x.grab = q(19); x.caught = q(20); x.block = q(21); x.hurt = q(22); x.hx = q(23); x.hz = q(24); x.picked = 9; x.eye = null; a.ath.near.value = a.ath.first.value = 0; a.anim.update(b, Math.max(1e-4, dt * 0.7), this.world, { mood: 'ready', act: x }); a.ath.pose(); });
    const bo = B.men.length * MN; B.balls.forEach((_, n) => { const o = bo + n * QN, fl = T[A + o + 5], by = fl >> 2, held = !!(fl & 2), h = held ? this.actors[by].anim.ballAt : null; if (h) this.balls!.put(n, h[0], h[1], h[2], 0, 0, 0, dt, false, '#fff', c); else this.balls!.put(n, g(o), g(o + 1), g(o + 2), T[A + o + 3], 0, T[A + o + 4], dt * 0.7, !!(fl & 1), this.actors[by]?.col ?? '#fff', c); }); this.finishFrame(dt); return true;
  }

  // ------------------------------------------------------------------ drawing
  /** When to draw, and how sharply. Evenly: see pace.ts. */ private tempo = new Pace(kept()); private wasKept = ''; get quality() { return this.tempo.q; } get fps() { return this.tempo.rate; }
  /** says when the last picture is finished */ private mark: WebGLSync | null = null; private drop() { if (this.mark) { (this.view.R.getContext() as WebGL2RenderingContext).deleteSync(this.mark); this.mark = null; } }
  private frame = (t: number) => {
    requestAnimationFrame(this.frame); if (document.hidden || this.frozen || this.loading) { this.tempo.rest(); this.drop(); return; }
    const p = this.tempo, gl = this.view.R.getContext() as WebGL2RenderingContext; p.calm = this.mode === 'menu'; p.fixed = save.set.fine === 'high'; const dt = p.tick(t, !this.mark || gl.getSyncParameter(this.mark, gl.SYNC_STATUS) === gl.SIGNALED); if (!dt) return;
    const k = JSON.stringify(p.kept); if (k !== this.wasKept) { this.wasKept = k; this.view.eco = p.q < 0.8; try { localStorage.setItem('rubber-pace', k); /* a slow phone starts where it left off */ } catch { /* full */ } }
    this.step(dt); this.drop(); this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };
  /** one picture. Split out so tests can drive it without a clock. */
  step(real: number) {
    this.view.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 2) * this.quality); const dt = this.paused ? 0 : real; this.pt += dt; if (this.mode === 'menu' || !this.bout) { this.menuShot(real); return; }
    const B = this.bout; if (dt) { if (this.phase === 'intro') { if (this.pt > 3.6) { this.phase = 'play'; this.hud.say(''); this.ctl.show(true); this.acc = 0; } } else { this.read(dt); this.acc += dt * (this.fast && this.me?.where !== 'in' && !this.net ? 3 : 1); let n = 0; while (this.acc >= TICK && n++ < 9) { this.tick(); this.acc -= TICK; } if (this.acc > TICK * 3) this.acc = 0; } }
    if (B.phase === 'set' && B.t > 1.5 && !this.rp && this.replayed !== B.set && !this.over) { this.replayed = B.set; this.startReplay(); } if (B.phase === 'line' && this.rp) this.endReplay(); if (B.phase === 'line' && !this.ctl.on && this.phase === 'play' && !this.over) { this.ctl.show(true); this.square(); this.actors.forEach(a => { a.jump(); a.mood = 'ready'; }); this.balls?.clear(); }
    if (this.rp && dt && this.replaying(dt)) return; const k = this.acc / TICK; for (const a of this.actors) { a.blend(k, dt); a.acts(); } this.camera(dt); this.people(dt); this.rubber(dt, k); this.overlay(dt); this.finishFrame(dt);
  }
  /** thumbs into a look and a stick, with a little help near a target */
  private read(dt: number) {
    const c = this.ctl, r = c.read(dt), m = this.me, s = save.set; this.inp = r; if (!m) return; const o = m.where === 'in' && m.ball >= 0 && s.assist > 0 ? this.bout!.target(m, 0.13) : null; let k = 1; if (o) { const a = Math.atan2(o.b.x - m.b.x, o.b.z - m.b.z), off = Math.abs(wrap(a - this.yaw)); k = 1 - s.assist * 0.6 * sat(1 - off / 0.13); if (this.stick?.id === o.id) this.yaw += clamp(wrap(a - this.stick.a), -0.05, 0.05) * s.assist * 0.7 * sat(1.4 - off / 0.1); this.stick = { id: o.id, a }; } else this.stick = null;
    const q = s.sens * k * (390 / Math.max(300, Math.min(innerHeight, 620))); this.yaw = wrap(this.yaw - c.lookX * 0.0068 * q); this.pitch = clamp(this.pitch - c.lookY * 0.0052 * q * (s.invert ? -1 : 1), -1.15, 1); c.lookX = c.lookY = 0;
  }
  private lens(f: number) { const c = this.view.cam; if (Math.abs(c.fov - f) > 0.02) { c.fov = f; c.updateProjectionMatrix(); } }
  private camera(dt: number) {
    const c = this.view.cam, m = this.me, a = m ? this.actors[m.id] : null, e = (r: number) => 1 - Math.exp(-dt * r); this.bump *= Math.exp(-dt * 7); this.dip *= Math.exp(-dt * 9); this.kick *= Math.exp(-dt * 11);
    if (this.phase === 'intro') { this.intro(c); return; }
    const inside = !!m && (m.where === 'in' || (m.where === 'going' && m.hurt < 0.75) || (m.where === 'going' && m.wait > 0)) && !(this.bout!.phase === 'done'); this.seat += ((inside ? 0 : 1) - this.seat) * (dt ? e(inside ? 9 : 5) : 0); if (inside && this.seat < 0.03) this.seat = 0;
    if (m && a) {
      const s = a.see, sp = Math.hypot(s.vx, s.vz), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), side = -s.vx * cy + s.vz * sy, fwd = s.vx * sy + s.vz * cy, bob = save.set.bob ? Math.min(1, sp / 5) : 0, bx = Math.sin(s.ph * Math.PI * 2) * 0.016 * bob, by = Math.cos(s.ph * Math.PI * 4) * 0.02 * bob, n = Math.sin(this.pt * 47) * this.bump * 0.02;
      this.eye.set(s.x + sy * 0.1 - cy * bx, s.y + s.h * 0.915 + by - this.dip + n, s.z + cy * 0.1 + sy * bx); this.roll += (clamp(side * 0.0055, -0.035, 0.035) + (s.s === S.Dash && s.kind === 1 ? -s.side * 0.05 : 0) - this.roll) * e(9); this.wide += (sat((fwd - 3) / 3) * 4 + (m.charge >= 0 ? -3 * Bout.power(m) : 0) - this.wide) * e(6);
      if (this.seat < 1) { const [dx, dy, dz] = ahead(this.yaw, this.pitch - this.kick * 0.012 + Math.cos(this.pt * 39) * this.bump * 0.012); c.up.set(0, 1, 0); c.position.copy(this.eye); this.tmp.set(this.eye.x + dx, this.eye.y + dy, this.eye.z + dz); c.lookAt(this.tmp); c.rotateZ(-this.roll); }
    } this.lens(save.set.fov + this.wide + this.kick * 2);
    if (this.seat > 0) { // on the bench, watching the rally
      const B = this.bout!, z = m ? (m.team ? 1 : -1) : -1; let x = 0, y = 1, q = 0, w = 0.001; for (const b of B.balls) if (b.st === 'live') { x += b.x * 3; q += b.z * 3; w += 3; } for (const p of B.men) if (p.where === 'in') { const g = p.charge >= 0 ? 1.4 : 0.35; x += p.b.x * g; q += p.b.z * g; w += g; } this.tmp.set(x / w - 1, y - 0.2, (q / w) * 0.75); if (this.look.lengthSq() < 0.01) this.look.copy(this.tmp); this.look.lerp(this.tmp, e(3)); this.spot.set(W / 2 + 2.5, 2.75, z * 4.6 + this.look.z * 0.25);
      const t = this.seat * this.seat * (3 - 2 * this.seat), qa = c.quaternion.clone(), pa = c.position.clone(); c.up.set(0, 1, 0); c.position.copy(this.spot); c.lookAt(this.look); if (m && t < 0.995) { c.quaternion.slerpQuaternions(qa, c.quaternion.clone(), t); c.position.lerpVectors(pa, this.spot, t); } this.lens(lerp(c.fov, 52, t)); } c.updateMatrixWorld();
  }
  /** a walk along both teams before the first set */
  private intro(c: THREE.PerspectiveCamera) { const u = clamp(this.pt / 3.6, 0, 1), me = this.me?.team ?? 0, t = u < 0.5 ? 1 - me : me, k = (u < 0.5 ? u : u - 0.5) * 2, z = (t ? 1 : -1) * (D / 2 - 0.55), s = t ? -1 : 1; c.position.set(lerp(-3.4, 1.4, k) * s, 1.35, z + s * 3.1); c.lookAt(lerp(-3.9, 2.6, k) * s, 1.15, z); this.lens(48); c.updateMatrixWorld(); const n = this.cfg!.sides[t].name; if (this.shown !== n) { this.shown = n; const on = this.cfg!.on; this.hud.say(n, t !== me ? 'Against' : on ? `You come on for set ${on.set}, ${on.won[0]} to ${on.won[1]}` : 'Your side', 'name'); } }
  private people(dt: number) {
    const c = this.view.cam.position, eco = !this.view.fine || this.quality < 0.75; this.drawn++; this.actors.forEach((a, i) => {
      const m = a.m, mine = m === this.me, inside = mine && this.seat < 0.5 && this.phase !== 'intro' && m.where !== 'bench'; a.ath.first.value = +inside; a.ath.near.value = inside ? 0.2 : this.seat < 0.5 ? 0.5 : 0; a.owed += dt; if (!mine && eco && (m.where === 'bench' || Math.hypot(a.see.x - c.x, a.see.z - c.z) > 8) && (this.drawn + i) % 2) return; const live = this.bout!.live; if (m.where !== 'in' && live) a.mood = 'stand'; else if (live) a.mood = 'ready';
      a.act.eye = inside ? { x: c.x, y: c.y, z: c.z, yaw: this.yaw, pitch: this.pitch } : null; a.anim.update(a.see, Math.max(a.owed, 1e-4), this.world, { mood: this.phase === 'intro' ? 'ready' : a.mood, act: m.where === 'in' || m.hurt < 0.6 ? a.act : undefined }); a.owed = 0; a.ath.pose(); });
  }
  private rubber(dt: number, k: number) {
    const B = this.bout!, S_ = this.balls!, c = this.view.cam; B.balls.forEach((q, i) => {
      const v = this.bx[i], m = q.st === 'held' ? this.actors[q.by] : null; let x: number, y: number, z: number; if (m) { const h = m.anim.ballAt; x = h[0]; y = h[1]; z = h[2]; } else { const far = Math.hypot(q.x - v.px, q.y - v.py, q.z - v.pz) > 1.2; x = far ? q.x : lerp(v.px, q.x, k); y = far ? q.y : lerp(v.py, q.y, k); z = far ? q.z : lerp(v.pz, q.z, k); }
      const key = m ? 'h' + q.by : q.st === 'live' ? 'l' + q.n : 'x'; if (key !== v.key) { if (v.key) { v.ox = v.x - x; v.oy = v.y - y; v.oz = v.z - z; if (Math.hypot(v.ox, v.oy, v.oz) > 1.6) v.ox = v.oy = v.oz = 0; } v.key = key; } const e = Math.exp(-dt * (m ? 14 : 20)); v.ox *= e; v.oy *= e; v.oz *= e; v.x = x + v.ox; v.y = y + v.oy; v.z = z + v.oz; v.k += ((m && m.m === this.me && this.seat < 0.5 ? 0.8 : 1) - v.k) * (1 - e); S_.put(i, v.x, v.y, v.z, m ? 0 : q.vx, q.vy, m ? 0 : q.vz, dt, q.st === 'live', this.actors[q.by]?.col ?? '#fff', c, v.k); });
    S_.tick(dt);
  }
  private finishFrame(dt: number) { const p = this.view.cam.position; ear.x = p.x; ear.z = p.z; this.view.cam.getWorldDirection(this.tmp); ear.yaw = Math.atan2(this.tmp.x, this.tmp.z); this.busy *= Math.exp(-dt * 0.5); const over = this.bout && (this.bout.phase === 'set' || this.bout.phase === 'done'); if (this.mode === 'match') excite(over ? 1 : this.busy); this.view.arena?.update(dt, this.place.crowd ? (over ? 0.95 : 0.12 + this.busy * 0.5) : 0); this.board(dt); this.view.draw(); }

  /** everything drawn over the picture */
  private onScreen(x: number, y: number, z: number): [number, number, boolean] { const v = this.tmp.set(x, y, z).project(this.view.cam); return [(v.x + 1) * innerWidth * 0.5, (1 - v.y) * innerHeight * 0.5, v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1]; }
  private overlay(dt: number) {
    const B = this.bout!, m = this.me, H = this.hud; if (this.mode === 'match') { H.score(B.won, [B.alive(0), B.alive(1)], SIDE); H.clock(B.clock, B.phase === 'sudden'); } if (this.session) { const s = this.session; H.drill(s.wait > 0 ? null : { score: s.shown, left: s.d.secs ? `${Math.ceil(s.left)} s` : `${s.left} to come`, marks: s.marks, low: s.d.secs > 0 && s.left <= 5 }); } if (!m) return; const live = B.live && this.phase === 'play', playing = live && m.where === 'in' && this.seat < 0.4;
    this.ctl.cool(m.cool / m.tn.dashCool); this.ctl.hint('catch', m.ball < 0 ? 'catch' : m.charge >= 0 ? 'fake' : 'block', false); this.ctl.off('throw', m.ball < 0); this.ctl.hint('throw', m.ball >= 0 && B.balls[m.ball].cold ? 'not yet' : 'throw', m.ball >= 0 && !B.balls[m.ball].cold);
    if (live && m.where !== 'in' && this.mode === 'match') { const q = B.queue(m.team), n = q.indexOf(m); H.out(m.where === 'back' ? { title: 'Going back in', text: 'Get over the boards', fast: false } : this.pt - this.outAt > 1.2 ? { title: n <= 0 ? 'You are next' : `${n} ahead of you`, text: n <= 0 ? 'One catch by your team brings you back' : 'Each catch by your team brings one back', fast: !this.net } : null); if (this.ctl.on) this.ctl.show(false); } else { H.out(null); if (!this.ctl.on && live && m.where === 'in' && !this.over) this.ctl.show(true); }
    if (!playing || this.paused) { H.aim(null); H.catching(null); H.threats([]); H.arrows([]); return; }
    // the ring is exactly as wide as the throw could go
    const px = innerHeight / 2 / Math.tan((this.view.cam.fov * Math.PI) / 360), sp = Bout.spread(m, m.charge < 0 ? m.tn.fill * 0.5 : m.charge), want = Math.max(5, Math.tan(sp) * px); this.rr += (want - this.rr) * (1 - Math.exp(-dt * 16)); const o = B.target(m, 0.05), hot = m.ball >= 0 && !!o, ripe = m.charge >= 0 && Bout.perfect(m); if (ripe && !this.ripe) { sfx.ripe(); buzz(8); } this.ripe = ripe; H.aim({ r: this.rr, power: m.charge < 0 ? -1 : Bout.power(m), ripe, shaky: Bout.shaky(m), run: Bout.runup(m), on: hot, name: hot && this.mode === 'match' ? last(o!.e.name) : '', armed: m.ball >= 0 });
    // what is coming
    let best: { t: number; q: (typeof B.balls)[0] } | null = null; const arcs: { ang: number; k: number }[] = [], fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), dir = (x: number, z: number) => { const dx = x - m.b.x, dz = z - m.b.z, f = dx * fx + dz * fz, r = -dx * fz + dz * fx; return Math.atan2(r, f); };
    for (const q of B.balls) { const th = B.men[q.by]; if (!th || !(q.st === 'live' ? th.team !== m.team : q.st === 'pop' && th.team !== m.team && q.off !== m.id)) continue; const [t, d] = q.st === 'live' ? passes(q, m, 0) : [0.4, Math.hypot(q.x - m.b.x, q.z - m.b.z) / 2]; if (d > 1 || t > 1.3) continue; const a = dir(q.x, q.z); if (Math.abs(a) > 0.8) arcs.push({ ang: a, k: 1 - t / 1.3 }); else if (!best || t < best.t) best = { t, q }; }
    if (best) { const q = best.q, i = this.bx[q.id], [x, y, ok] = this.onScreen(i.x, i.y, i.z), v = Math.hypot(q.vx, q.vz), win = m.tn.window * clamp(1.3 - v * 0.024, 0.66, 1.12) * 0.86, d = Math.max(0.5, this.view.cam.position.distanceTo(this.tmp.set(i.x, i.y, i.z))); H.catching(ok ? { x, y, k: Math.max(0, (best.t - win * 0.5) / 0.9), r: Math.max(13, (0.135 / d) * px), ok: best.t < win } : null); } else H.catching(null);
    const marks: { x: number; y: number; k: number; me: boolean }[] = []; for (const a of this.actors) { const p = a.m; if (p.team === m.team || p.where !== 'in' || p.charge < 0) continue; const at = Math.abs(wrap(Math.atan2(m.b.x - p.b.x, m.b.z - p.b.z) - p.b.yaw)) < 0.12, [x, y, ok] = this.onScreen(a.see.x, a.see.y + a.see.h + 0.34, a.see.z); if (ok) marks.push({ x, y, k: Bout.power(p), me: at }); else if (at) { const g = dir(p.b.x, p.b.z); if (Math.abs(g) > 0.7) arcs.push({ ang: g, k: 0.1 }); } } H.threats(marks.sort((a, b) => +b.me - +a.me || b.k - a.k)); H.arrows(arcs.sort((a, b) => b.k - a.k));
  }
  private menuT = 0; private lookX = 0;
  private menuShot(dt: number) {
    this.menuT += dt; const s = this.stage, x = -0.9, z = 4.6, F = Math.PI / 2 + 0.5; if (s) { const b = newBody(0, x, 0, z, F - 0.35 * this.spotSide); s.an.update(b, Math.max(dt, 1e-4), this.world, { mood: 'stand', alert: 0.2 }); s.a.pose(); } this.lookX += (this.spotSide * 0.95 - this.lookX) * (1 - Math.exp(-dt * 5)); const c = this.view.cam, q = F + Math.sin(this.menuT * 0.13) * 0.1, lx = -Math.cos(F) * this.lookX, lz = Math.sin(F) * this.lookX; c.up.set(0, 1, 0); c.position.set(x + Math.sin(q) * 3.5 + lx * 0.2, 1.32, z + Math.cos(q) * 3.5 + lz * 0.2); c.lookAt(x + lx, 1.08, z + lz); this.lens(36); this.view.shade(x, z, 3.2); this.view.arena?.update(dt, 0.05); this.board(dt); this.view.draw();
  }
  /** the scoreboard on the wall */
  private boardT = 0; private board(dt: number) {
    this.boardT -= dt; const a = this.view.arena, g = a?.screen; if (!a?.screens || !g || this.boardT > 0) return; this.boardT = 0.25; g.fillStyle = '#080a10'; g.fillRect(0, 0, 512, 292); g.textAlign = 'center'; const F = (s: number) => `italic 900 ${s}px "Barlow Condensed", sans-serif`, B = this.bout, c = this.cfg;
    if (B && c && this.mode === 'match') { [0, 1].forEach(k => { const x = k ? 384 : 128, n = B.alive(k); g.fillStyle = c.sides[k].kit.shirt; g.fillRect(k ? 262 : 10, 14, 240, 10); g.fillStyle = '#fff'; g.font = F(46); g.fillText(c.sides[k].name.toUpperCase(), x, 70, 230); g.font = F(120); g.fillText(String(B.won[k]), x, 176); for (let i = 0; i < SIDE; i++) { g.fillStyle = i < n ? '#ffd24a' : 'rgba(255,255,255,.14)'; g.fillRect((k ? 270 : 18) + i * 29, 194, 23, 14); } }); g.fillStyle = B.phase === 'sudden' ? '#ff5a36' : '#fff'; g.font = F(76); g.fillText(B.phase === 'sudden' ? 'NEXT OUT' : `${Math.floor(Math.ceil(B.clock) / 60)}:${String(Math.ceil(B.clock) % 60).padStart(2, '0')}`, 256, 280); } else { g.fillStyle = '#e8452c'; g.fillRect(0, 92, 512, 108); g.fillStyle = '#fff'; g.font = F(86); g.fillText('RUBBER MATCH', 256, 176, 480); } a.screens.needsUpdate = true;
  }
}
export { BOARD };
