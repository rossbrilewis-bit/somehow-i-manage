// Runs the show: loads a hall, puts athletes in it, turns thumbs into inputs and ticks into pictures.
import { Pace } from './pace';
import * as THREE from 'three';
import { Animator } from '../anim/animator';
import { Clips } from '../anim/pose';
import { courseById, type Course, type Trial } from '../courses';
import { Arena, CUT } from '../gfx/arena';
import { Athlete, bytes } from '../gfx/athlete';
import { View } from '../gfx/view';
import { Mover, NO_INPUT, S, copyBody, newBody, speedOf, type Body, type Input, type Told } from '../move/body';
import { DEG, wrap } from '../move/dmath';
import { evenSkills, tune, type Tuning } from '../move/tuning';
import { World, type Hit } from '../move/world';
import { Duel } from '../net/duel';
import { Bot } from '../play/bot';
import { Match, type Done, type MatchCfg, type Side } from '../play/match';
import { Nav } from '../play/nav';
import { AFTER, Chase, P, READY, TICK } from '../play/rules';
import { lastName } from '../play/roster';
import { GAP, STUNT_TIME, Stunt } from '../play/stunt';
import { save, spread, squash, store } from '../save';
import { ambience, buzz, ear, excite, hush, levels, music, sfx, vol, wake } from './audio';
import { Cam } from './camera';
import { Controls, pack, unpack } from './controls';
import { Hud } from './hud';
import { LESSONS } from './lessons';
const hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 }, lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** An athlete on court: the body the rules know about, and the person you see. */
export class Actor {
  now: Body; was: Body; see: Body; private ex = 0; private ey = 0; private ez = 0; mood: 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired' | undefined; reaching = 0;
  constructor(public ath: Athlete, public anim: Animator, b: Body) { this.now = b; this.was = { ...b }; this.see = { ...b }; }
  before() { copyBody(this.was, this.now); }
  /** the past was corrected: move there smoothly rather than jump */
  nudge(x: number, y: number, z: number) { this.ex += x; this.ey += y; this.ez += z; if (Math.hypot(this.ex, this.ey, this.ez) > 1.6) this.ex = this.ey = this.ez = 0; }
  jump(b: Body) { this.now = b; copyBody(this.was, b); copyBody(this.see, b); this.ex = this.ey = this.ez = 0; this.anim.reset(); }
  blend(k: number, dt: number) {
    const a = this.was, b = this.now, s = this.see; copyBody(s, b); const same = a.s === b.s && b.t >= a.t, far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 0.6, e = Math.exp(-dt * 11); this.ex *= e; this.ey *= e; this.ez *= e; if (!far) { s.x = lerp(a.x, b.x, k); s.y = lerp(a.y, b.y, k); s.z = lerp(a.z, b.z, k); s.vx = lerp(a.vx, b.vx, k); s.vy = lerp(a.vy, b.vy, k); s.vz = lerp(a.vz, b.vz, k); s.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; s.h = lerp(a.h, b.h, k); s.floor = lerp(a.floor, b.floor, k); }
    if (same) { s.t = lerp(a.t, b.t, k); if (b.s === S.Bar || b.s === S.Pole || b.s === S.Hang) { s.p = lerp(a.p, b.p, k); s.q = lerp(a.q, b.q, k); s.ax = lerp(a.ax, b.ax, k); s.ay = lerp(a.ay, b.ay, k); s.az = lerp(a.az, b.az, k); } } let d = b.ph - a.ph; if (d < -0.5) d += 1; else if (d > 0.5) d -= 1; s.ph = (a.ph + d * k + 1) % 1; s.x += this.ex; s.y += this.ey; s.z += this.ez;
  }
}
export type Over = { k: 'match'; match: Match; me: 0 | 1; tally: Tally; quit?: boolean } | { k: 'trial'; course: string; trial: string; t: number; best: number; medal: number; isBest: boolean } | { k: 'stunt'; course: string; total: number; best: number; chain: number; isBest: boolean } | { k: 'lesson' } | { k: 'lost'; why: string };
/** what the player did, for goals and XP */
export interface Tally { vault: number; swing: number; spin: number; kick: number; slide: number; climb: number; tags: number; safe: number; fast: number; dashtag: number; style: number }
const noTally = (): Tally => ({ vault: 0, swing: 0, spin: 0, kick: 0, slide: 0, climb: 0, tags: 0, safe: 0, fast: 0, dashtag: 0, style: 0 });
type Mode = 'menu' | 'match' | 'free' | 'trial' | 'stunt' | 'lesson';
interface Frame { b: [Body, Body] }
const KEEP = 150;

const kept = () => { try { return JSON.parse(localStorage.getItem('untagged-pace') || 'null'); } catch { return null; } };
/** thrown to stop a load that is no longer wanted */ const OFF = new Error('called off');
export class Game {
  view: View; cam: Cam; ctl: Controls; hud: Hud; clips!: Clips; mode: Mode = 'menu'; course!: Course; world!: World; nav: Nav | null = null; actors: Actor[] = []; paused = false; ready = false; loading = true;
  onOver: (o: Over) => void = () => {}; onPause: () => void = () => {}; onLoad: (on: boolean, name: string) => void = () => {}; onCard: (m: Match, me: 0 | 1, go: () => void) => void = (_m, _q, go) => go();
  match: Match | null = null; me: 0 | 1 = 0; chase: Chase | null = null; private bots: (Bot | null)[] = [null, null]; private wits = 0.4; private tally = noTally(); private stunt = new Stunt();
  duel: Duel | null = null; private net: { host: boolean; send(s: string, fast: boolean): void; ready(): void } | null = null; private early: string[] = [];
  private solo: { mover: Mover; body: Body; n: number; wait: number; trial: Trial | null; gate: number; run: number[]; ghost: { mover: Mover; body: Body; run: number[] } | null; left: number; done: number } | null = null; private lesson = 0; private lessonDone = 0; private lessonHold = 0; private sparring: 'none' | 'chase' | 'flee' = 'none'; private tun!: Tuning;
  private acc = 0; private slow = 1; private phase: 'intro' | 'play' | 'replay' | 'card' = 'play'; private pt = 0; private told = false; private tape: Frame[] = []; private rp = 0; private gates: THREE.Group | null = null; private kickoff = -1; private hintN = 0; private heartN = 0; private busy = 0; private show = 0; private stage: { a: Athlete; an: Animator } | null = null; private shown = ''; private spot = { x: 0, z: 0, side: 0 };
  constructor(public canvas: HTMLCanvasElement, ui: HTMLElement) {
    const fine = save.set.fine === 'high' || (save.set.fine === 'auto' && !/Android [5-9]\b/.test(navigator.userAgent)); this.view = new View(canvas, fine); this.cam = new Cam(this.view.cam); this.ctl = new Controls(ui); this.hud = new Hud(ui); this.hud.mode('off'); this.ctl.onAny = () => { wake(); if (this.phase === 'replay' && this.pt > 0.35) this.pt = 99; }; addEventListener('pointerdown', () => { if (this.phase === 'intro' && this.pt > 0.4) this.pt = 99; else if (this.phase === 'replay' && this.pt > 0.35) this.pt = 99; }); this.hud.onPause = this.ctl.onPause = () => this.pause(); this.settings();
    document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && this.mode !== 'menu' && !this.net) this.pause(); });
  }
  settings() { const s = save.set; vol.fx = s.fx; vol.crowd = s.crowd; vol.music = s.music; vol.buzz = s.buzz; levels(); this.ctl.left = s.left; this.ctl.size = s.size; this.ctl.layout(); this.cam.sens = s.sens; }
  async boot() { const [j, b] = await Promise.all([new Promise<any>((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', 'a/moves.json'); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { no(e); } }; x.onerror = no; x.send(); }), bytes('a/moves.bin')]); this.clips = new Clips(j, b); await this.hall('quad'); this.ready = true; this.loading = false; requestAnimationFrame(this.frame); }

  // ------------------------------------------------------------------ setting up
  /** Leaving while it loads calls the whole thing off: `job` counts up, and whatever was waiting for a file stops there. */
  private job = 0; private asked = 0; private still(j: number) { if (j !== this.job) throw OFF; }
  private async hall(id: string) { const n = ++this.asked; if (this.course?.id === id && this.view.arena) return; const c = courseById(id), a = await Arena.load(this.view.R, id, { fine: this.view.fine }); if (n !== this.asked) { a.dispose(); return; } this.view.use(a, c.hall); this.course = c; this.world = new World(c.boxes, c.pipes); this.nav = null; }
  private async navs() { if (!this.nav) { const j = this.job, t = new TextDecoder().decode(await bytes(`a/nav/${this.course.id}.json`)); this.still(j); this.nav = new Nav(JSON.parse(t)); } }
  private clear() { for (const a of this.actors) { this.view.scene.remove(a.ath.mesh); a.ath.dispose(); } this.actors = []; if (this.stage) { this.view.scene.remove(this.stage.a.mesh); this.stage.a.dispose(); this.stage = null; this.shown = ''; } if (this.gates) { this.view.scene.remove(this.gates); this.gates = null; } this.chase = null; this.match = null; this.duel = null; this.solo = null; this.bots = [null, null]; this.tape = []; this.phase = 'play'; this.slow = 1; this.paused = false; this.told = false; this.acc = 0; this.kickoff = -1; this.hud.say(''); this.hud.hint(''); }
  private async actor(s: { id: string; kit: Side['kit'] }, b: Body, ghost = false) { const j = this.job, a = await Athlete.load(s.id, s.kit); if (j !== this.job) a.dispose(); this.still(j); if (ghost) { a.mat.transparent = true; a.mat.opacity = 0.32; a.mat.alphaTest = 0; a.mat.depthWrite = false; a.mesh.castShadow = false; } this.view.scene.add(a.mesh); const q = new Actor(a, new Animator(this.clips, a.rig), b); this.actors.push(q); return q; }
  private async enter(id: string, name: string, f: () => Promise<void>) { this.loading = true; this.ctl.show(false); this.hud.mode('off'); this.tempo.fresh(); this.onLoad(true, name); const j = ++this.job; try { this.clear(); await this.hall(id); this.still(j); await f(); this.still(j); } catch (e) { if (e !== OFF) throw e; } finally { if (j === this.job) { this.loading = false; this.onLoad(false, name); } } return j === this.job; }
  /** the athlete standing behind the menus */
  async present(id: string, kit: Side['kit'], side: number) { this.spot.side = side; const key = id + JSON.stringify(kit); if (this.mode !== 'menu' || this.shown === key || !this.clips) return; this.shown = key; const n = ++this.show, a = await Athlete.load(id, kit); if (n !== this.show || this.mode !== 'menu') { a.dispose(); return; } if (this.stage) { this.view.scene.remove(this.stage.a.mesh); this.stage.a.dispose(); } this.view.scene.add(a.mesh); this.stage = { a, an: new Animator(this.clips, a.rig) }; }
  menu() { /* leaving in the middle of loading: take its screen away now, not when that load ends */ if (this.loading) this.onLoad(false, ''); this.job++; this.mode = 'menu'; this.net = null; this.early = []; this.clear(); this.ctl.show(false); this.hud.mode('off'); ambience(0); music(vol.music > 0); const j = this.job; this.loading = true; void this.hall('quad').finally(() => { if (j === this.job) this.loading = false; }); }

  async startMatch(cfg: MatchCfg, me: 0 | 1, wits: number, net: Game['net'] = null) {
    const here = await this.enter(cfg.course, courseById(cfg.course).name, async () => { if (!net) await this.navs(); this.match = new Match(cfg); this.me = me; this.wits = wits; this.net = net; this.tally = noTally(); for (const k of [0, 1] as const) await this.actor(cfg.sides[k], newBody(k, 0, 0, 0, 0)); this.mode = 'match'; const col = (s: Side) => s.kit.shirt; this.hud.sides({ name: lastName(cfg.sides[0].name), col: col(cfg.sides[0]) }, { name: lastName(cfg.sides[1].name), col: col(cfg.sides[1]) }, me); this.hud.mode('match'); music(false); ambience(this.course.hall === 'arena' ? 1 : this.course.hall === 'neon' ? 0.9 : 0.35); });
    if (!here) return; this.next(true); if (net) net.ready(); else { this.phase = 'intro'; this.pt = 0; this.ctl.show(false); }
  }
  /** set the next chase up. On WiFi it waits for both phones. */
  private next(first = false) {
    const m = this.match!; const w = this.world, t = m.cfg.sides.map(s => tune(s.skills)) as [Tuning, Tuning], tell = (e: Told) => this.heard(e); this.chase = new Chase(w, this.course, t, m.chaser, tell); this.duel = this.net ? new Duel(this.chase, this.me, m.no, this.net.host, this.net.send, tell) : null; this.tun = t[this.me]; this.tape = []; this.told = false; this.slow = 1; this.acc = 0; this.phase = 'play'; this.kickoff = this.net ? -1 : 0;
    this.bots = [0, 1].map(k => (!this.net && k !== this.me ? new Bot(this.nav!, w, t[k], k === m.chaser, { wits: this.wits, flair: 0.4 + this.wits * 0.5 }, (Math.random() * 1e6) | 0) : null)); this.actors.forEach((a, k) => { a.jump(this.chase!.s.b[k]); a.mood = 'ready'; }); const b = this.chase.s.b[this.me]; this.cam.snap(b, b.yaw); this.hud.score(m.score, m.chaser, m.log, m.cfg.chases); this.hud.say(''); this.ctl.show(true); if (!first && this.net) this.net.ready(); if (this.net) this.hud.toast('Waiting for the other phone…', 60000); for (const s of this.early.splice(0)) this.receive(s);
  }
  /** WiFi: both phones are ready for chase n */
  go(n: number) { if (this.match && this.match.no === n && this.duel && this.kickoff < 0) { this.kickoff = 0; this.hud.toast(''); this.announce(); } }
  private announce() { const m = this.match!, run = m.chaser !== this.me; this.hud.say(run ? 'YOU RUN' : 'YOU CHASE', m.decider ? 'DECIDER. Last longer than they do' : `Chase ${m.no + 1} of ${m.cfg.chases}`, run ? 'run' : 'hunt', 1500); }
  receive(s: string) { if (!this.duel || !this.match) { if (this.early.length < 200) this.early.push(s); return; } if (s[0] === 'I') { if (this.phase !== 'play' && this.duel) { this.duel.receive(s); return; } if (+s.slice(1).split('|')[0] > this.match.no) { if (this.early.length < 200) this.early.push(s); return; } this.fixed(() => this.duel!.receive(s)); } else { const m = JSON.parse(s); if (m.t === 'fix') this.fixed(() => this.duel!.fix(m)); } }
  private fixed(f: () => void) { const o = this.actors.slice(0, 2).map(a => [a.now.x, a.now.y, a.now.z]); f(); this.actors.slice(0, 2).forEach((a, i) => a.nudge(o[i][0] - a.now.x, o[i][1] - a.now.y, o[i][2] - a.now.z)); }

  async startFree(course: string, who: Side, foe: Side | null, sparring: 'none' | 'chase' | 'flee', wits: number) {
    await this.enter(course, courseById(course).name, async () => { this.sparring = foe ? sparring : 'none'; if (foe) await this.navs(); this.wits = wits; this.tun = tune(who.skills); this.me = 0; await this.alone(who, this.course.spawn[1]); if (foe) { await this.actor(foe, newBody(1, 0, 0, 0, 0)); this.spar(tune(foe.skills)); } this.mode = 'free'; this.hud.mode('free'); music(false); ambience(0); });
  }
  private spar(t: Tuning) { const w = this.world, c = new Chase(w, this.course, [this.tun, t], this.sparring === 'chase' ? 1 : 0, e => this.heard(e), 1e9); this.chase = c; this.kickoff = 0; this.solo = null; this.bots = [null, new Bot(this.nav!, w, t, this.sparring === 'chase', { wits: this.wits, flair: 0.7 }, (Math.random() * 1e6) | 0)]; c.s.n = READY - 50; this.actors.forEach((a, k) => a.jump(c.s.b[k])); this.told = false; const b = c.s.b[0]; this.cam.snap(b, b.yaw); this.ctl.show(true); }
  private async alone(who: Side, at: [number, number, number]) { const b = newBody(0, at[0], 0, at[1], at[2] * DEG); b.y = Math.max(0, this.world.floor(b.x, b.z, 0.5, 1, hit)); this.solo = { mover: new Mover(this.world, this.tun, e => this.heard(e)), body: b, n: 0, wait: 0, trial: null, gate: 0, run: [], ghost: null, left: 0, done: 0 }; const a = await this.actor(who, b); a.jump(b); this.cam.snap(b, b.yaw); this.ctl.show(true); }
  async startTrial(course: string, id: string, who: Side) {
    await this.enter(course, courseById(course).name, async () => { const t = this.course.trials.find(q => q.id === id)!; this.tun = tune(TRIAL_SKILLS); this.me = 0; await this.alone(who, [t.start[0], t.start[2], t.yaw]); this.solo!.trial = t; await this.ghost(who); this.hoops(t); this.mode = 'trial'; this.hud.mode('solo'); music(false); ambience(0); this.resetTrial(); });
  }
  private async ghost(who: Side) { const s = this.solo!, best = save.trials[s.trial!.id]; if (best && this.actors.length < 2) { const b = { ...s.body }; s.ghost = { mover: new Mover(this.world, this.tun), body: b, run: spread(best.run) }; const a = await this.actor(who, b, true); a.jump(b); } }
  resetTrial() { const s = this.solo!, t = s.trial!; const put = (b: Body, who: number) => { Object.assign(b, newBody(who, t.start[0], t.start[1], t.start[2], t.yaw * DEG)); b.y = Math.max(0, this.world.floor(b.x, b.z, t.start[1] + 0.5, 1, hit)); }; put(s.body, 0); s.n = 0; s.wait = 100; s.gate = 0; s.run = []; s.done = 0; this.actors[0].jump(s.body); if (s.ghost) { put(s.ghost.body, 1); this.actors[1].jump(s.ghost.body); } this.cam.snap(s.body, s.body.yaw); this.hud.line('0.00', this.gateText()); this.hud.hint(t.tip); this.lightGate(); this.ctl.show(true); }
  private gateText() { const s = this.solo!, best = save.trials[s.trial!.id]; return `Gate ${Math.min(s.gate + 1, s.trial!.gates.length)} of ${s.trial!.gates.length}${best ? `, best ${best.t.toFixed(2)}` : ''}`; }
  async startStunt(course: string, who: Side) { await this.enter(course, courseById(course).name, async () => { this.tun = tune(TRIAL_SKILLS); this.me = 0; await this.alone(who, this.course.spawn[1]); this.stunt = new Stunt(); Object.assign(this.solo!, { wait: 100, left: STUNT_TIME }); this.mode = 'stunt'; this.hud.mode('solo'); this.hud.hint('String different moves together. Stopping ends the chain.'); music(false); ambience(this.course.hall === 'arena' ? 0.8 : 0.2); }); }
  async startLesson(who: Side) { await this.enter('training', 'Training Hall', async () => { this.tun = tune(evenSkills(7)); this.me = 0; await this.alone(who, [0, -6.8, 0]); this.lesson = 0; this.lessonDone = 0; this.mode = 'lesson'; this.hud.mode('free'); music(false); ambience(0); this.teach(); }); }
  private teach() { const l = LESSONS[this.lesson], b = this.solo!.body; this.lessonHold = 0; this.lessonDone = 0; if (l.at) { Object.assign(b, newBody(0, l.at[0], 0, l.at[1], l.at[2] * DEG)); b.y = Math.max(0, this.world.floor(b.x, b.z, 0.5, 1, hit)); this.actors[0].jump(b); this.cam.snap(b, b.yaw); } this.hud.hint(`<b>${l.title}</b>${l.text}`); }

  private hoops(t: Trial) {
    const G = (this.gates = new THREE.Group()), wall = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), ring = new THREE.TorusGeometry(1, 0.022, 8, 56); ring.rotateX(Math.PI / 2);
    for (const g of t.gates) { const u = { on: { value: 0 }, time: { value: 0 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'uniform float on, time; varying float h; void main(){ float a = pow( 1. - h, 2.2 ) * .55 + smoothstep( .06, .0, abs( fract( h * 1.6 - time * .7 ) - .5 ) ) * .12 * ( 1. - h ); gl_FragColor = vec4( vec3( 1., .55, .16 ) * a * on, 1. ); }' }), r = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true })), c = new THREE.Mesh(wall, m), o = new THREE.Group(), R = Math.min(g.r, 1.3) * 0.8; c.position.y = 0.8; c.scale.set(1, 1.6, 1); o.scale.set(R, 1, R); r.position.y = 0.03; o.add(r, c); o.position.set(g.x, g.y + 0.01, g.z); G.add(o); } this.view.scene.add(G);
  }
  private lightGate() { this.gates?.children.forEach((o, i) => { const k = i - this.solo!.gate; o.visible = k >= 0 && k < 2; const [r, c] = o.children as THREE.Mesh[]; (r.material as THREE.MeshBasicMaterial).opacity = k === 0 ? 1 : 0.25; (c.material as THREE.ShaderMaterial).uniforms.on.value = k === 0 ? 1 : 0.15; }); }

  // ------------------------------------------------------------------ playing
  pause() { if (this.mode === 'menu' || this.loading || this.paused) return; if (!this.net) this.paused = true; this.ctl.release(); this.onPause(); }
  resume() { this.paused = false; hush(false); }
  quit() { const m = this.match; if (m && this.mode === 'match') this.onOver({ k: 'match', match: m, me: this.me, tally: this.tally, quit: true }); }
  /** what the player is asking for, turned to face the way the camera does */
  input(): Input { const r = this.ctl.read(), s = Math.sin(this.cam.yaw), c = Math.cos(this.cam.yaw); return unpack(pack({ x: r.x * -c + r.y * s, z: r.x * s + r.y * c, jump: r.jump, slide: r.slide, grab: r.grab, dash: r.dash })); }
  auto: ((b: Body, foe: Body | null) => Input) | null = null;

  private tick() {
    const live = this.phase === 'play'; for (const a of this.actors) a.before(); const mine = this.mode === 'menu' ? NO_INPUT : this.auto && this.actors[this.me] ? unpack(pack(this.auto(this.actors[this.me].now, this.actors[1 - this.me]?.now ?? null))) : this.input();
    if (this.chase && live) this.tickChase(mine); else if (this.solo && live) this.tickSolo(mine); this.actors.forEach((a, i) => { if (this.chase) a.now = this.chase.s.b[i]; });
  }
  private tickChase(mine: Input) {
    const c = this.chase!, s = c.s, was = s.p; if (this.kickoff < 0) return;
    if (this.duel) { const o = this.actors.map(a => [a.now.x, a.now.z]); void o; this.duel.tick(pack(mine)); } else { const i: [Input, Input] = [NO_INPUT, NO_INPUT]; for (const k of [0, 1] as const) { const b = this.bots[k]; i[k] = b ? (s.p === P.Go ? unpack(pack(b.think(s.b[k], s.b[1 - k], TICK))) : NO_INPUT) : mine; } c.step(i); }
    const n = c.s.n; if (c.s.p === P.Ready) { for (const [t, k] of [[READY - 90, '3'], [READY - 60, '2'], [READY - 30, '1']] as const) if (n === t && this.mode === 'match') { this.hud.say(k, '', 'count', 480); sfx.beep(false); } } if (was === P.Ready && c.s.p === P.Go) { if (this.mode === 'match') this.hud.say('GO', '', 'count go', 600); sfx.whistle(); buzz(30); for (const a of this.actors) a.mood = 'ready'; }
    if (c.s.p === P.Go && this.mode === 'match') { const l = c.left; if (l < 5.02 && Math.abs(l - Math.round(l)) < 0.009 && l > 0.5) sfx.tick(1 - l / 5); const m = this.match!.cfg.chases; void m; }
    this.tape.push({ b: [{ ...c.s.b[0] }, { ...c.s.b[1] }] }); if (this.tape.length > KEEP) this.tape.shift(); this.settle();
  }
  /** has it ended, for certain? */
  private settle() {
    const c = this.chase!, s = this.duel ? this.duel.agreed() : c.s; if (s.p !== P.Tagged && s.p !== P.Safe) return; const r = 1 - c.chaser, hunter = c.chaser;
    if (!this.told) {
      this.told = true; const safe = s.p === P.Safe, t = s.since / 60, me = this.me, my = hunter === me, good = safe ? !my : my, b = c.s.b[r]; if (this.mode === 'match') { const T = this.tally; if (safe) { if (!my) T.safe++; } else if (my) { T.tags++; T.fast = T.fast ? Math.min(T.fast, t) : t; if (this.dashTag()) T.dashtag++; } }
      if (safe) sfx.horn(); else { sfx.tag(b.x, b.z); this.cam.bump(0.8); buzz(my ? [40, 40, 90] : 120); this.slow = this.net ? 1 : 0.22; } sfx.crowd(safe || my ? 'roar' : 'ooh', 1); if (!safe) sfx.crowd('roar', 0.7); this.hud.say(safe ? 'SAFE' : 'TAGGED', this.mode === 'match' ? (safe ? (my ? 'They got away' : 'You lasted the lot') : `${t.toFixed(1)} seconds`) : '', good ? 'good' : 'bad'); this.actors[safe ? r : hunter].mood = (['pump', 'win', 'cheer'] as const)[(s.since * 7) % 3]; this.actors[safe ? hunter : r].mood = 'tired'; if (this.mode === 'match') { this.hud.clock(safe ? 0 : c.left, 20, P.Go); }
    }
    if (this.mode === 'free') { if (s.n > 80) { this.hud.say(''); this.spar(this.chase!.tun[1]); } return; } if (s.n >= AFTER - 30) this.finish({ runner: r as 0 | 1, safe: s.p === P.Safe, time: s.since / 60 });
  }
  private dashTag() { const c = this.chase!, t = this.tape[Math.max(0, this.tape.length - 2)]; return !!t && (t.b[c.chaser].s === S.Dash || c.s.b[c.chaser].rest > 0); }
  private finish(d: Done) { const m = this.match!; if (this.phase !== 'play') return; m.record(d); this.hud.score(m.score, m.chaser, m.log, m.cfg.chases); if (!d.safe && save.set.replays && this.tape.length > 100) { this.phase = 'replay'; this.ctl.show(false); this.pt = 0; this.rp = 0; this.hud.say(''); this.hud.replay(true); this.tape.splice(-50); } else this.card(); }
  private card() { const m = this.match!; this.phase = 'card'; this.hud.replay(false); this.hud.say(''); this.ctl.show(false); if (m.winner !== -1) { const won = m.winner === this.me; sfx.crowd('clap', 1); if (won) { sfx.up(); sfx.crowd('roar', 1); } const over: Over = { k: 'match', match: m, me: this.me, tally: this.tally }; this.actors.forEach((a, k) => (a.mood = m.winner === k ? 'cheer' : 'tired')); setTimeout(() => this.onOver(over), 900); return; } this.onCard(m, this.me, () => { if (this.match === m && this.phase === 'card') { this.next(); if (!this.net) { this.phase = 'play'; this.announce(); } } }); }

  private tickSolo(i: Input) {
    const s = this.solo!; if (s.wait > 0) { s.wait--; if (s.wait === 90 || s.wait === 60 || s.wait === 30) { this.hud.say(String(s.wait / 30), '', 'count', 480); sfx.beep(false); } if (s.wait === 0) { this.hud.say('GO', '', 'count go', 500); sfx.beep(true); this.hud.hint(''); } i = NO_INPUT; } else if (!s.done) { s.n++; if (s.trial) s.run.push(pack(i)); }
    if (s.done) i = NO_INPUT; s.mover.step(s.body, i, TICK); const g = s.ghost; if (g && !s.wait && s.n <= g.run.length && !s.done) g.mover.step(g.body, unpack(g.run[s.n - 1] ?? 0x80800), TICK);
    if (s.body.y < -3) { Object.assign(s.body, newBody(0, this.course.spawn[1][0], 0, this.course.spawn[1][1], 0)); }
    if (this.mode === 'trial' && !s.wait) this.tickTrial(); else if (this.mode === 'stunt' && !s.wait) this.tickStunt(); else if (this.mode === 'lesson') this.tickLesson(i);
  }
  private tickTrial() {
    const s = this.solo!, t = s.trial!, b = s.body; if (s.done) { if (++s.done > 70) { const time = s.n / 60, old = save.trials[t.id], isBest = !old || time < old.t; if (isBest) { save.trials[t.id] = { t: time, run: squash(s.run) }; store(); } s.done = -1e9; this.ctl.show(false); this.hud.say(''); this.onOver({ k: 'trial', course: this.course.id, trial: t.id, t: time, best: Math.min(time, old?.t ?? 1e9), medal: t.medals.findIndex(m => time <= m) + 1, isBest }); } return; }
    const g = t.gates[s.gate]; if (Math.hypot(b.x - g.x, b.z - g.z) < g.r && b.y > g.y - 0.65 && b.y < g.y + 1.5) { s.gate++; sfx.gate(s.gate); buzz(15); this.lightGate(); if (s.gate >= t.gates.length) { s.done = 1; const time = s.n / 60; sfx.up(); this.actors[0].mood = 'pump'; this.hud.say(time.toFixed(2), time <= t.medals[0] ? 'Gold' : time <= t.medals[1] ? 'Silver' : time <= t.medals[2] ? 'Bronze' : 'Finished', 'good'); } } this.hud.line((s.n / 60).toFixed(2), this.gateText());
  }
  private tickStunt() { const s = this.solo!, b = s.body; if (s.done) { if (++s.done > 70) { s.done = -1e9; const id = this.course.id, old = save.stunts[id] ?? 0, tot = this.stunt.total; if (tot > old) { save.stunts[id] = tot; store(); } this.ctl.show(false); this.hud.say(''); this.hud.toast(''); this.onOver({ k: 'stunt', course: id, total: tot, best: Math.max(old, tot), chain: this.stunt.longest, isBest: tot > old }); } return; } s.left -= TICK; const busy = b.s !== S.Run && b.s !== S.Hang && b.s !== S.Land, p = this.stunt.step(TICK, speedOf(b), busy); if (p > 0) { this.hud.toast(`+${p.toLocaleString()}`, 1300); sfx.gate(Math.min(9, Math.floor(p / 700))); if (p > 2500) sfx.crowd('roar', 0.7); } const c = this.stunt; this.hud.chain({ pot: c.pot, mult: c.mult, left: c.left / GAP, last: c.last }); this.hud.line(c.total.toLocaleString(), `${Math.max(0, s.left).toFixed(1)} s left`); if (s.left <= 0) { const q = c.bank(); if (q) this.hud.toast(`+${q.toLocaleString()}`); this.hud.chain(null); this.hud.line(c.total.toLocaleString(), 'Time'); s.done = 1; sfx.horn(); this.hud.say(c.total.toLocaleString(), 'points', 'good'); this.actors[0].mood = 'pump'; } }
  private tickLesson(i: Input) { const l = LESSONS[this.lesson], b = this.solo!.body; if (this.lessonDone) { if (++this.lessonDone > 75) { if (++this.lesson >= LESSONS.length) { save.learned = true; store(); this.mode = 'free'; this.hud.hint(''); this.onOver({ k: 'lesson' }); return; } this.teach(); } return; } if (l.hold && l.hold(b, i)) { this.lessonHold += TICK; if (this.lessonHold > (l.secs ?? 1)) this.passed(); } if (l.at && l.out && l.out(b)) this.teach(); }
  private passed() { this.lessonDone = 1; sfx.up(); buzz(30); this.hud.hint(`<b class="ok">Got it</b>${LESSONS[this.lesson].done}`); }

  // ------------------------------------------------------------------ hearing and feeling
  private surf(e: Told) { return e.y > 0.2 ? 2 : this.course.hall === 'warehouse' ? 1 : 0; }
  private heard(e: Told) {
    const mine = e.who === this.me, f = this.surf(e), { x, z, v } = e; switch (e.k) {
      case 'step': sfx.step(x, z, v, f); break; case 'cut': sfx.cut(x, z, v, f); if (mine && v > 2) buzz(8); break; case 'dash': sfx.dash(x, z); if (mine) { buzz(22); this.cam.bump(0.35); } break; case 'slide': sfx.slide(x, z, v); if (mine) buzz(12); break; case 'jump': sfx.jump(x, z); break; case 'land': sfx.land(x, z, v, f); if (mine && v > 4) { this.cam.bump(Math.min(1, (v - 3) / 5)); buzz(Math.min(50, v * 5)); } break; case 'roll': sfx.land(x, z, v * 0.6, f); sfx.slide(x, z, 2); break;
      case 'vault': case 'climb': sfx.hands(x, z, true); if (mine) buzz(14); break; case 'grab': case 'spin': case 'grabturn': sfx.hands(x, z, e.k === 'grab' && this.actors[e.who]?.now.s === S.Hang); if (mine) buzz(14); break; case 'swing': case 'launch': sfx.whoosh(x, z, 0.4); break; case 'kick': sfx.kick(x, z); if (mine) buzz(20); break; case 'bump': sfx.land(x, z, Math.min(5, v), 2); if (mine) this.cam.bump(0.3); break;
    }
    if (!mine) return; if (this.mode === 'match' && this.chase?.s.p === P.Go) { const T = this.tally; if (e.k === 'vault') T.vault++; else if (e.k === 'swing') T.swing++; else if (e.k === 'spin') T.spin++; else if (e.k === 'kick') T.kick++; else if (e.k === 'slide') T.slide++; else if (e.k === 'climb') T.climb++; T.style += ({ vault: 60, swing: 140, spin: 90, kick: 160, slide: 50, climb: 40, grabturn: 60 } as Record<string, number>)[e.k] ?? 0; if (['vault', 'swing', 'kick', 'spin'].includes(e.k)) this.busy = Math.min(1, this.busy + 0.3); }
    if (this.mode === 'stunt' && this.solo && !this.solo.wait && !this.solo.done) this.stunt.add(e); if (this.mode === 'lesson' && !this.lessonDone && LESSONS[this.lesson].on?.(e, this.solo!.body)) this.passed();
  }

  // ------------------------------------------------------------------ drawing
  /** When to draw, and how sharply. Evenly: see pace.ts. */ private tempo = new Pace(kept()); private wasKept = ''; get quality() { return this.tempo.q; } get fps() { return this.tempo.rate; }
  /** says when the last picture is finished */ private mark: WebGLSync | null = null; private drop() { if (this.mark) { (this.view.R.getContext() as WebGL2RenderingContext).deleteSync(this.mark); this.mark = null; } }
  private frame = (t: number) => {
    requestAnimationFrame(this.frame); if (document.hidden || this.loading) { this.tempo.rest(); this.drop(); return; }
    const p = this.tempo, gl = this.view.R.getContext() as WebGL2RenderingContext; p.calm = this.mode === 'menu'; p.fixed = save.set.fine === 'high'; const dt = p.tick(t, !this.mark || gl.getSyncParameter(this.mark, gl.SYNC_STATUS) === gl.SIGNALED); if (!dt) return;
    const k = JSON.stringify(p.kept); if (k !== this.wasKept) { this.wasKept = k; try { localStorage.setItem('untagged-pace', k); /* a slow phone starts where it left off */ } catch { /* full */ } }
    this.view.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 2) * this.quality); this.step(dt); this.drop(); this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  };
  /** one picture. Split out so tests can drive it without a clock. */
  step(real: number) {
    const dt = this.paused ? 0 : real; this.pt += dt; if (this.slow < 1 && this.pt >= 0 && this.told) this.slow = Math.min(1, this.slow + dt * 0.55); if (dt) {
      if (this.phase === 'intro') { if (this.pt > 3.2) { this.phase = 'play'; this.ctl.show(true); this.cam.snap(this.actors[this.me].now, this.actors[this.me].now.yaw); this.announce(); } } else if (this.phase === 'replay') { this.replaying(dt); return; } this.acc += dt * this.slow; let n = 0; while (this.acc >= TICK && n++ < 7) { this.tick(); this.acc -= TICK; } if (this.acc > TICK * 3) this.acc = 0;
    }
    if (!this.chase && !this.solo) { this.menuShot(dt); return; } const k = this.acc / TICK, me = this.actors[this.me], foe = this.chase ? this.actors[1 - this.me] : null; if (dt) this.pose(dt * this.slow, k);
    if (this.phase === 'intro') this.intro(dt); else if (dt) { const c = this.ctl, hunts = !!this.chase && this.chase.chaser === this.me; this.cam.update(me.see, foe?.see ?? null, hunts, dt, save.set.cam, c.orbitX, c.orbitY, this.world, this.course); c.orbitX = c.orbitY = 0; CUT.value.set(me.see.x, me.see.y + 0.95, me.see.z, this.cam.hidden); } this.overlay(dt); this.finishFrame(dt);
  }
  private pose(dt: number, k: number) {
    this.actors.forEach((a, i) => { a.blend(k, dt); const o = this.chase ? this.actors[1 - i] : null, d = o ? Math.hypot(o.now.x - a.now.x, o.now.z - a.now.z) : 9, hunts = this.chase?.chaser === i; a.reaching = o && hunts && this.chase!.s.p === P.Go ? Math.max(0, Math.min(1, (2.3 - d) / 1.1)) : 0; }); this.actors.forEach((a, i) => { const o = this.chase ? this.actors[1 - i] : null; a.anim.update(a.see, Math.max(dt, 1e-4), this.world, { other: o ? { x: o.see.x, y: o.see.y, z: o.see.z } : null, reaching: a.reaching, mood: a.mood ?? 'stand', alert: o ? 1 : 0.3 }); a.ath.pose(); });
  }
  private finishFrame(dt: number) { const p = this.view.cam.position; ear.x = p.x; ear.z = p.z; const d = this.tmp; this.view.cam.getWorldDirection(d); ear.yaw = Math.atan2(d.x, d.z); if (this.gates) for (const o of this.gates.children) ((o.children[1] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.time.value += dt; this.view.arena?.update(dt, this.mood()); this.view.follow(this.actors.map(a => a.ath), this.actors.map(a => a.see)); this.board(dt); this.view.draw(); }
  private tmp = new THREE.Vector3();
  private mood() { const c = this.chase; this.busy *= 0.997; if (!c || this.mode !== 'match') return 0.08; const a = this.actors, d = Math.hypot(a[0].now.x - a[1].now.x, a[0].now.z - a[1].now.z), over = c.s.p > P.Go, k = over ? 1 : c.s.p === P.Go ? Math.min(1, Math.max(0, (3.6 - d) / 3) * 0.55 + (c.left < 6 ? 0.3 : 0) + this.busy * 0.4) : 0.1; excite(k); return over ? 0.95 : 0.12 + k * 0.6; }
  private overlay(dt: number) {
    const b = this.actors[this.me].now, c = this.chase; this.ctl.cool(b.cool > 0 ? b.cool / this.tun.dashCool : 0); if (c && this.mode === 'match') this.hud.clock(c.left, c.ticks / 60, c.s.p === P.Ready ? P.Ready : P.Go);
    if (save.set.hints && ++this.hintN % 5 === 0) { const m = c ? c.movers[this.me] : this.solo!.mover, h = m.peek(b, this.auto ? NO_INPUT : this.input()); this.ctl.hint('jump', h.jump || 'jump', !!h.jump); this.ctl.hint('slide', h.slide || 'slide', !!h.slide); this.ctl.hint('grab', h.grab || 'grab', !!h.grab); this.ctl.hint('dash', c && c.chaser === this.me ? 'lunge' : 'dash', false); }
    const foe = c ? this.actors[1 - this.me] : null; if (!foe || !save.set.names || this.phase !== 'play' || c!.s.p > P.Go) { this.hud.who(null); return; } const v = this.tmp.set(foe.see.x, foe.see.y + foe.see.h + 0.42, foe.see.z).project(this.view.cam), W = innerWidth, H = innerHeight, behind = v.z > 1, d = Math.hypot(foe.see.x - b.x, foe.see.z - b.z); let x = v.x, y = v.y; if (behind) { x = -x; y = -Math.abs(y) - 1; } const edge = behind || Math.abs(x) > 0.96 || y > 0.92 || y < -0.97, a = Math.atan2(-y * H, x * W); if (!edge) y = Math.min(y, 0.62); if (edge) { const k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.72); x /= k; y /= k; }
    const near = Math.max(0, Math.min(1, (4 - d) / 3)); this.hud.who({ x: (x + 1) * W * 0.5, y: (1 - y) * H * 0.5, edge, a, near, name: this.mode === 'match' ? lastName(this.match!.cfg.sides[1 - this.me].name) : 'Sparring', it: c!.chaser !== this.me });
    if (c!.chaser !== this.me && c!.s.p === P.Go && near > 0.3) { this.heartN -= dt; if (this.heartN <= 0) { this.heartN = lerp(0.8, 0.42, near); sfx.heart(near); } }
  }
  private intro(dt: number) { CUT.value.w = 0; const u = this.pt / 3.2, c = this.view.cam, a = this.actors[1 - this.me].see, b = this.actors[this.me].see, w = u < 0.5 ? a : b, k = u < 0.5 ? u * 2 : u * 2 - 1, s = u < 0.5 ? -1 : 1, q = w.yaw + s * (0.75 - k * 0.35), r = 3.1 - k * 0.5; c.position.set(w.x + Math.sin(q) * r, w.y + 1.15 + k * 0.15, w.z + Math.cos(q) * r); c.lookAt(w.x, w.y + 1.2, w.z); this.cam.lens(38, Math.max(dt, 0.2)); const m = this.match!, i = u < 0.5 ? 1 - this.me : this.me, n = `${m.cfg.sides[i].name}`; if (this.shown !== n) { this.shown = n; this.hud.say(n, i === this.me ? 'You' : 'Your opponent', 'name'); } if (dt && this.pt > 3.2) this.hud.say(''); }
  private replaying(dt: number) {
    this.rp += dt * 60 * 0.42; const i = Math.floor(this.rp), k = this.rp - i, T = this.tape; if (i + 1 >= T.length || this.pt > 90) { this.card(); this.step(0.0001); return; } this.actors.forEach((a, q) => { a.now = T[i + 1].b[q]; a.was = T[i].b[q]; if (this.pt <= dt * 1.5) a.anim.reset(); a.blend(k, dt); const o = T[i].b[1 - q], hunts = this.chase!.chaser === q; a.anim.update(a.see, dt * 0.42, this.world, { other: o, reaching: hunts ? Math.max(0, Math.min(1, (2.3 - Math.hypot(o.x - a.see.x, o.z - a.see.z)) / 1.1)) : 0, alert: 1 }); a.ath.pose(); }); this.cam.replay(this.actors[0].see, this.actors[1].see, this.pt - dt, dt, this.course, this.world); this.hud.who(null); { const p = this.actors[this.chase!.chaser].see; CUT.value.set(p.x, p.y + 1, p.z, 1); } this.finishFrame(dt);
  }
  private menuT = 0; private lookX = 0;
  private menuShot(dt: number) {
    CUT.value.w = 0; this.menuT += dt; const s = this.stage, x = -0.9, z = 4.9, F = Math.PI / 2; if (s) { const b = newBody(0, x, 0, z, F - 0.3 * this.spot.side); s.an.update(b, Math.max(dt, 1e-4), this.world, { mood: 'stand', alert: 0.2 }); s.a.pose(); } this.lookX += (this.spot.side * 0.95 - this.lookX) * (1 - Math.exp(-dt * 5)); const c = this.view.cam, q = F + Math.sin(this.menuT * 0.13) * 0.1, lx = -Math.cos(F) * this.lookX, lz = Math.sin(F) * this.lookX; c.position.set(x + Math.sin(q) * 3.5 + lx * 0.2, 1.32, z + Math.cos(q) * 3.5 + lz * 0.2); c.lookAt(x + lx, 1.08, z + lz); this.cam.lens(36, 1); this.view.arena?.update(dt, 0.05); if (s) this.view.follow([s.a], [{ x, y: 0, z }]); this.board(dt); this.view.draw();
  }
  /** the scoreboard hanging over the court */
  private boardT = 0; private board(dt: number) { this.boardT -= dt; const a = this.view.arena, g = a?.screen; if (!a?.screens || !g || this.boardT > 0) return; this.boardT = 0.2; g.fillStyle = '#080a10'; g.fillRect(0, 0, 512, 292); g.textAlign = 'center'; const F = (s: number, w = 'italic 900') => `${w} ${s}px "Barlow Condensed", sans-serif`; const m = this.match; if (m && this.chase) { const s = m.score; [0, 1].forEach(k => { const x = k ? 384 : 128; g.fillStyle = m.cfg.sides[k].kit.shirt; g.fillRect(k ? 262 : 10, 14, 240, 8); g.fillStyle = '#fff'; g.font = F(44); g.fillText(lastName(m.cfg.sides[k].name).toUpperCase(), x, 66, 230); g.font = F(130); g.fillText(String(s[k]), x, 184); }); g.fillStyle = this.chase.left < 5 ? '#ff5a36' : '#ffd24a'; g.font = F(92); g.fillText(this.chase.left.toFixed(1), 256, 276); } else { g.fillStyle = '#e8452c'; g.fillRect(0, 100, 512, 92); g.fillStyle = '#fff'; g.font = F(96); g.fillText('UNTAGGED', 256, 180); } a.screens.needsUpdate = true; }
}
/** everyone runs the clock with the same body, so a time is a time */
export const TRIAL_SKILLS = evenSkills(8);
