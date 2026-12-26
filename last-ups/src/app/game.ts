// Runs the show: loads a ballpark and two teams, turns a thumb into swings and pitches, moves the camera, and says what happened.
import * as THREE from 'three';
import { Clips } from '../anim/pose';
import { bytes } from '../gfx/athlete';
import { paintBoard } from '../gfx/board';
import { Ballpark } from '../gfx/park';
import { MEET, Person, Stage } from '../gfx/stage';
import { View } from '../gfx/view';
import { rivalScore, settled, Tally, type Event, type Goal } from '../play/career';
import { Director, type Link } from '../play/director';
import { kitBy } from '../play/people';
import { save } from '../save';
import { isOut } from '../sim/field';
import { Match, WIND, type Cfg, type News, type Result, type State } from '../sim/match';
import { clamp, DEG, lerp, sat, smooth } from '../sim/num';
import { park as parkOf, type ParkId } from '../sim/parks';
import { kind, KINDS, MID, REACH, ZONE, type Pitch } from '../sim/pitch';
import { barrel, eager, LEAD, type Swing } from '../sim/swing';
import { buzz, crowd, hush, levels, sfx, tune, vol, wake } from './audio';
import { Controls } from './controls';
import { Hud, type Aim, type Goal as Shown, type Spot } from './hud';
import { Pace } from './pace';
export interface GameCfg { kind: 'career' | 'quick' | 'derby' | 'cage' | 'lesson' | 'wifi' | 'wifiderby'; m: Cfg; /** the side this phone is on, for the score and the crowd */ side: 0 | 1; phone: number; title: string; sub: string; wits: [number, number]; event?: Event; /** WiFi showdown: who else */ names?: { id: number; name: string }[]; /** somebody to beat in a showdown */ rival?: { name: string; hr: number } }
export interface Row { id: number; name: string; hr: number; far: number; left: number; gone: boolean }
export interface Over { cfg: GameCfg; s: State; tally: Tally; rival: number; quit: boolean; rows: Row[] }
type Mode = 'menu' | 'play';
type Shot = 'bat' | 'pitch' | 'ball' | 'trot';
const kept = () => { try { return JSON.parse(localStorage.getItem('last-ups-pace-1') || 'null'); } catch { return null; } }, nice = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const feet = (m: number) => `${Math.round(m)} m`;
const HOW: Record<string, [string, string]> = { homer: ['HOME RUN', 'good'], single: ['Single', 'good'], infield: ['Infield hit', 'good'], double: ['Double', 'good'], triple: ['Triple', 'good'], error: ['Fumbled', 'good'], ground: ['Ground out', 'bad'], 'double play': ['Double play', 'bad'], fly: ['Caught', 'bad'], line: ['Lined out', 'bad'], pop: ['Popped up', 'bad'], foulout: ['Caught foul', 'bad'], 'home out': ['Out at home', 'bad'] };
/** how many people come, 0 to 1 */
const HOUSE: Record<string, number> = { yard: 0, school: 0.16, county: 0.35, dock: 0.6, metro: 0.85, lantern: 1 };
export class Game {
  view: View; ctl: Controls; hud: Hud; clips!: Clips; mode: Mode = 'menu'; stage: Stage | null = null; m: Match | null = null; d: Director | null = null; cfg: GameCfg | null = null; tally: Tally | null = null; paused = false; frozen = false; loading = true; ready = false; pace = new Pace(kept()); took: Record<string, number> = {};
  onOver: (o: Over) => void = () => {}; onPause: () => void = () => {}; onLoad: (on: boolean, park: string) => void = () => {}; private net: Link | null = null; private link: { ready(): void } | null = null; waiting = false; private told = false; private early: [number, any][] = []; private gone: [number, string][] = []; rows: Row[] = [];
  private job = 0; private last = 0; private over = false; private pt = -9; private lastTick = 0; private shot: Shot = 'bat'; private shotT = 0; private eye = new THREE.Vector3(0, 3, 6); private at = new THREE.Vector3(); private e2 = new THREE.Vector3(); private a2 = new THREE.Vector3(); private v = new THREE.Vector3(); private fov = 44; private shake = 0; private stop = 0; private seen: Pitch | null = null; private met: { s: Swing; r: Result; t: number } | null = null; private barrelKeep = { x: 0, y: MID }; private aimX = 0; private aimY = 0.8; private endT = 0; private rival = 0; private rivals = ''; private hero: { p: Person; key: string } | null = null; private menuT = 0; private menuKey = ''; private turnSaid = ''; private zoom = 0; private trot = 0; private pops: { t: number; col: string }[] = []; private side = 0.5; private swings = 0; /** the home run has been called already, as it went over */ private called = false; lessonStep = 0; private lessonN = 0; private look = { side: 0.24, zoom: 1 }; private want: { look: string; kit: string; bat: string; name: string; num: number; left: boolean } | null = null; private dpr = Math.min(devicePixelRatio, 2);
  constructor(public canvas: HTMLCanvasElement, ui: HTMLElement) {
    const fine = save.set.fine === 'high' || (save.set.fine === 'auto' && !/Android [5-9]\b/.test(navigator.userAgent)); this.view = new View(canvas, fine); this.hud = new Hud(ui); this.ctl = new Controls(ui); ui.append(this.hud.root); const c = this.ctl; c.onAny = wake; c.onPause = this.hud.onPause = () => this.pause(); c.onLet = (x, y, ms) => this.let(x, y, ms); c.onBig = () => { sfx.tap(); buzz(10); }; c.onPick = () => sfx.tap(); this.settings();
    document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && this.mode === 'play' && !this.net) this.pause(); this.last = 0; });
  }
  settings() { const s = save.set, c = this.ctl; vol.fx = s.fx; vol.music = s.music; vol.buzz = s.buzz; levels(); c.size = s.size; c.sens = s.sens; c.swap = s.swap; c.layout(); if (!s.rate) this.hud.noRate(); }
  async boot() { await Promise.all([500, 700, 800].map(w => document.fonts?.load(`${w} 40px Rokkitt`))).catch(() => 0); const [j, b] = await Promise.all([fetch('a/moves.json').then(r => r.json()), bytes('a/moves.bin')]); this.clips = new Clips(j, b); await this.land(this.home()); await this.dress(); await this.warm(() => true); this.ready = true; this.loading = false; requestAnimationFrame(this.frame); }
  private home = (): ParkId => { const c = save.career; let n = 0; while (n < 5 && c.stars[`${n}5`]) n++; return (['yard', 'school', 'county', 'dock', 'metro', 'lantern'] as const)[n]; };

  // ------------------------------------------------------------------ loading
  private breath = () => new Promise(ok => setTimeout(ok));
  private async land(id: ParkId) { if (this.view.park?.P.id === id) return; await this.breath(); const t = performance.now(), b = await Ballpark.load(this.view.R, parkOf(id), this.view.fine); this.view.use(b); this.took.park = Math.round(performance.now() - t); }
  private strike() { this.stage?.dispose(); this.stage = null; this.m = null; this.d = null; this.cfg = null; this.tally = null; this.over = this.paused = this.waiting = false; this.seen = null; this.met = null; this.pops = []; this.rows = []; this.hud.rows(null); this.endT = 0; this.stop = 0; }
  private unhero() { if (this.hero) { this.hero.p.dispose(); this.hero = null; } }
  /** Hand everything to the graphics chip while the loading screen is still up, by drawing pictures nobody sees, and wait until it has really finished. */
  private async warm(on: () => boolean) {
    const t = performance.now(), { R, scene, cam } = this.view, S = this.stage; /* every shader is asked for before the first picture: the phone can then build several at once, and the shadows know how many lamps there are. Drawing first built the shadow shaders twice, the second time in play */ this.view.mute = true; try { this.step(0); } finally { this.view.mute = false; } await R.compileAsync(scene, cam); if (!on()) return; const hid: THREE.Object3D[] = [], cull: THREE.Object3D[] = []; scene.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } }); S?.group.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); if (S) { S.puffs.spark(0, 1, -3); S.ball.streak = 1; S.puffs.tick(0.001, 400); }
    try { this.view.size(this.dpr, this.pace.q, true); this.pace.cap = this.view.room; this.view.size(this.dpr, 0.14); /* slow phones draw shadows every other time: not this time, or their shaders are built in play */ this.view.eco = false; this.view.fresh = true; this.view.draw(0); } finally { for (const o of hid) o.visible = false; for (const o of cull) o.frustumCulled = true; S?.puffs.clear(); if (S) S.ball.streak = 0; } this.took.draw = Math.round(performance.now() - t); await this.drawn(on); this.took.warm = Math.round(performance.now() - t); this.view.eco = this.pace.q < 0.7;
  }
  private async drawn(on: () => boolean) { const gl = this.view.R.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return; for (const t = performance.now(); performance.now() - t < 25000 && on(); ) { await new Promise(ok => setTimeout(ok, 16)); if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(s); }
  /** `link`: the room, when this is a WiFi game */
  async start(cfg: GameCfg, link: (Link & { ready(): void }) | null = null) {
    this.pace.fresh(); this.loading = true; this.ctl.show('off'); this.hud.show(false); this.onLoad(true, cfg.m.park); const j = ++this.job, on = () => j === this.job; this.net = link; this.link = link; this.told = false; this.early = []; this.gone = [];
    try { this.unhero(); this.strike(); await this.breath(); await this.land(cfg.m.park); if (!on()) return; const t = performance.now(), S = await Stage.load(this.view, this.clips, cfg.m, cfg.side, on); if (!on()) { S.dispose(); return; } this.took.people = Math.round(performance.now() - t); this.cast(cfg, S); this.mode = 'play'; await this.breath(); await this.warm(on); } finally { if (on()) { this.loading = false; this.last = 0; this.onLoad(false, cfg.m.park); } } if (!on()) return;
    this.hud.show(true); this.hud.rows(this.rowsNow()); void tune(''); this.hud.say(cfg.title, cfg.sub, 'title', 2600); sfx.organ(0); this.turn(true); if (link) { this.waiting = !this.told; if (this.waiting) this.hud.toast('Waiting for the other phones', '', 60000); this.d!.hold = this.waiting; link.ready(); for (const [f, q] of this.early.splice(0)) this.receive(f, q); for (const [f, n] of this.gone.splice(0)) this.left(f, n); }
  }
  /** WiFi: everybody has loaded, or has had long enough. A slow phone can hear this while it is still loading, so it is remembered. */
  go() { this.told = true; if (this.waiting) { this.waiting = false; this.d!.hold = false; this.hud.toast(''); } }
  private cast(cfg: GameCfg, S: Stage) {
    this.cfg = cfg; this.stage = S; const m = (this.m = new Match(cfg.m)), d = (this.d = new Director(m, cfg.phone, cfg.wits, this.net)); this.tally = new Tally(cfg.event?.goal ?? null, cfg.side); this.rival = cfg.rival?.hr ?? (cfg.event?.goal.k === 'derby' ? rivalScore(cfg.event.lv, cfg.event.goal.balls, cfg.m.seed) : 0); this.rivals = cfg.rival?.name ?? (cfg.event?.goal.k === 'derby' ? cfg.event.goal.rival.split(' ')[0] : ''); if (cfg.names) this.rows = cfg.names.map(n => ({ ...n, hr: 0, far: 0, left: cfg.m.derby ?? 0, gone: false })); void d;
    m.hooks = { onPitch: p => { this.seen = p; this.met = null; this.pt = Math.min(0, m.t); S.throwing(p); }, onSwing: s => { S.swing(s); sfx.whoosh(s.big); }, onResult: r => this.result(r), onNews: (n, was) => this.told_(n, was), onPhase: p => { if (p === 'set') this.reset(); if (p === 'over') this.endT = 0.001; } };
    S.onCatch = v => { sfx.glove(v); if (this.m?.phase === 'play') buzz(8); }; S.onLand = (x, y, z, hard) => { if (hard === 2) sfx.wall(); else sfx.bounce(0.8); if (!this.view.park!.worn || Math.hypot(x, z) < 20) S.puffs.dust(x, y, z, 7, '#c9b48c'); }; S.set(m.s); this.shot = 'bat'; this.cut(); this.board(); this.lessonStep = 0; this.lessonN = 0; this.zoom = 0; this.turnSaid = '';
  }
  // ------------------------------------------------------------------ whose turn
  private turn(first = false) {
    const m = this.m!, d = this.d!, k = d.iBat ? 'bat' : d.iPitch ? 'pitch' : 'off', c = this.ctl; if (this.over) return; c.show(k, k === 'pitch' ? m.pitcher.arm.kinds.map(kind) .map(q => ({ id: q.id, name: q.name, tint: q.tint })) : []); this.shot = d.iPitch ? 'pitch' : 'bat'; if (this.net && !d.apart) { const b = d.batPhone, p = d.pitchPhone, nm = (i: number, f: string) => (i === d.me ? 'You' : i >= 0 ? this.names(i) : f), say = `${nm(p, 'Computer')} ${p === d.me ? 'pitch' : 'pitches'} to ${b === d.me ? 'you' : nm(b, 'the computer')}`, key = `${b} ${p} ${m.s.half}`; if (key !== this.turnSaid) { this.turnSaid = key; if (!first) this.hud.toast(say, '', 2400); else setTimeout(() => { if (this.turnSaid === key) this.hud.toast(say, '', 2400); }, 2700); } }
  }
  private names(id: number) { return this.cfg?.names?.find(n => n.id === id)?.name ?? 'Player'; }
  /** back to the start of a pitch */
  private reset() { const S = this.stage!, m = this.m!, was = this.shot; S.set(m.s); this.seen = null; this.met = null; this.pt = -9; this.pops = []; this.turn(); if (was !== this.shot || was === 'ball' || was === 'trot') this.cut(); this.board(); }
  private board(line = '') { const m = this.m!; const p = m.park; paintBoard(this.view.park!.board, m.c, m.s, line || p.name, !line); }

  // ------------------------------------------------------------------ the thumb
  /** How long ago the thumb let go of the picture it was looking at: news of it can be a picture late. */
  private let(x: number, y: number, ms: number) {
    const m = this.m, d = this.d; if (!m || !d || this.paused || this.loading || this.waiting) return; const s = this.aimOf(x, y);
    if (this.ctl.mode === 'pitch') { if (!m.open || !d.iPitch) return; const q = this.quality(ms), k = m.pitcher.arm.kinds[this.ctl.pick] ?? 'fast'; if (d.throwing({ id: k, x: s.x, y: s.y, q })) { this.hud.timing(q > 0.85 ? 'Perfect' : q > 0.6 ? 'Good' : q > 0.35 ? 'Loose' : 'Hanging', q > 0.6 ? 'ok' : q > 0.35 ? '' : 'bad'); if (q > 0.85) { sfx.good(); buzz(15); } save.threw++; } return; }
    if (this.ctl.mode !== 'bat' || m.phase !== 'fly') { if (m.phase === 'wind' && this.cfg?.kind === 'lesson') this.hud.toast('Too soon. Hold until the ball is thrown', '', 1300); return; }
    const p = m.pitchNow!, since = this.lastTick ? clamp((ms - this.lastTick) / 1000, -0.06, 0.06) : 0, e = clamp(m.t + since + LEAD - p.T, -2, 0.3); d.swinging(s.x, s.y, this.ctl.big, e); this.swings++; this.barrelKeep = s;
  }
  private aimOf(x: number, y: number) { return { x: x * REACH.x * (this.shot === 'pitch' ? -1 : 1), y: MID + y * REACH.y }; }
  /** the closing ring: 1 is wide open. It opens and shuts until the thumb lets go */
  private ringAt(ms: number) { const t = Math.max(0, ms - this.ctl.since) / 1000, T = 0.95, u = (t % (T * 2)) / T; return u < 1 ? 1 - u : u - 1; }
  private good() { const a = this.m!.pitcher.arm; return { at: 0.12, wide: 0.05 + a.control * 0.008 }; }
  private quality(ms: number) { const g = this.good(), off = Math.abs(this.ringAt(ms) - g.at); if (ms - this.ctl.since < 220) return 0.2; return off < g.wide ? lerp(1, 0.86, off / g.wide) : clamp(0.86 - (off - g.wide) * 1.5, 0.08, 0.86); }

  // ------------------------------------------------------------------ what happened
  private result(r: Result) {
    const S = this.stage!, m = this.m!, p = m.pitchNow!, d = this.d!, me = d.iBat, H = this.hud, sw = r.swing, B = this.view.park!; this.met = sw ? { s: sw, r, t: 0 } : null; const kindOf = kind(p.id); H.speed(`<b>${kindOf.name}</b> ${p.mph} mph`);
    if (r.play) { const y = r.play, q = y.hit.q, metal = ['tin', 'comp'].includes(m.batter.hit.bat.id); S.hit(r, !m.c.derby || y.how === 'homer'); sfx.crack(q, metal); if (q > 0.72) { this.stop = 0.055; this.shake = 0.25 + q * 0.3; } S.puffs.spark(p.x, p.y, MEET, q > 0.7 ? 16 : 6, '#ffeeb5', 0.6 + q); if (me) buzz(q > 0.75 ? [25, 15, 45] : 25); if (r.call === 'play') { this.ctl.show('off'); this.called = false; this.shot = 'ball'; this.shotT = 0; const good = m.s.half === this.cfg!.side; B.heat = Math.max(B.heat, y.how === 'homer' ? 1 : isOut(y.how) ? 0.4 : 0.75); if (y.how === 'homer' || (y.dist > m.park.fence[2][1] * 0.8 && y.hit.la > 15)) sfx.ooh(this.house * 0.7); else if (y.total && good) sfx.cheer(this.house * 0.45); } else H.toast('Foul', '', 900); }
    if (sw && me) this.explain(sw, p, r); if (!sw && r.call === 'strike') { sfx.strike(); H.toast('Strike', d.iBat ? 'bad' : 'ok', 900); } else if (r.call === 'whiff') { sfx.strike(); H.toast('Swing and a miss', d.iBat ? 'bad' : 'ok', 1000); if (d.iPitch) buzz(20); } else if (r.call === 'ball' && !m.c.derby) { sfx.ball(); H.toast('Ball', d.iBat ? 'ok' : '', 800); }
  }
  private get house() { return HOUSE[this.m?.c.park ?? 'yard']; }
  /** in a few words, how the swing was */
  private explain(s: Swing, p: Pitch, r: Result) {
    const w = eager(s.e), [bw, bh] = barrel(this.m!.batter.hit, s.big), dx = (p.x - s.x) / bw, dy = (p.y - s.y) / bh, far = Math.hypot(dx, dy), parts: string[] = [w === 'on time' ? 'On time' : Math.abs(s.e) > 0.1 ? (s.e < 0 ? 'Far too early' : 'Far too late') : s.e < 0 ? 'Early' : 'Late']; const where = far < 0.55 ? 'on the barrel' : Math.abs(dy) * 1.05 > Math.abs(dx) ? (dy < 0 ? 'over it' : 'under it') : (dx > 0) !== !!this.m!.batter.hit.left ? 'off the end' : 'on the hands'; parts.push(where); this.hud.timing(parts.join(', '), r.play && r.play.hit.q > 0.7 ? 'ok' : r.play ? '' : 'bad');
  }
  private told_(n: News, was: State) {
    const m = this.m!, H = this.hud, T = this.tally!, g = this.cfg!.event?.goal ?? null, y = m.res!.play, mine = n.bat === this.cfg!.side, S = this.stage!, d = this.d!, B = this.view.park!; const got = T.take(n, y && { how: y.how, total: y.total, dist: y.dist, spray: y.hit.spray, fair: Math.abs(y.hit.spray) <= 45 }); if (n.call === 'play') S.settle(!!m.c.derby); if (g && settled(g, m.s, this.cfg!.side)) { m.s.over = true; m.s.winner = this.cfg!.side; }
    const runs = n.runs && !m.c.derby ? nice(n.runs, 'run') + (n.runs > 1 ? ' score' : ' scores') : ''; const us = mine || this.cfg!.kind === 'cage';
    if (n.how && n.how !== 'foul') { const [t, c] = HOW[n.how], good = (c === 'good') === us; if (n.how === 'homer') this.homer(); else if (m.c.derby) { if (this.cfg!.kind === 'lesson' || g?.k === 'drive') H.toast(got > 0 && g ? 'In the zone' : `${t === 'Caught' ? 'In the air' : t}, ${feet(y!.dist)}`, got > 0 ? 'ok' : '', 1100); else H.toast(feet(y!.dist), '', 900); } else { H.say(t, [runs, n.full ? 'Ten runs, so the sides swap' : n.side ? 'Side out' : ''].filter(Boolean).join('. '), good ? 'good' : 'bad', 1500); if (c === 'good') { if (runs) sfx.run(); sfx.cheer(this.house * (us ? 0.6 : 0.25)); } else { sfx.out(); if (us) sfx.ooh(this.house * 0.4); else sfx.clap(this.house * 0.5); } } }
    else if (n.k) { H.say(n.look ? 'Struck out looking' : 'STRUCK OUT', n.full ? 'Ten runs, so the sides swap' : n.side ? 'Side out' : '', us ? 'bad' : 'good', 1500); sfx.out(); if (!us) { sfx.cheer(this.house * 0.6); B.heat = 0.8; buzz([20, 20, 20]); } } else if (n.walk) { H.say('Walk', runs, us ? 'good' : 'bad', 1300); if (runs) sfx.run(); }
    if (got > 0 && g) { sfx.good(); } const lines = [n.how === 'homer' ? 'HOME RUN' : '', n.k ? 'Strikeout' : ''].filter(Boolean)[0]; this.board(lines); if (n.side && !n.over && !m.c.batters) { const s = m.s; setTimeout(() => { if (this.m === m && !this.over) { H.say(`${s.half ? 'Bottom' : 'Top'} of ${s.inning}`, d.iBat ? 'You are batting' : d.iPitch ? 'You are pitching' : `${m.c.teams[s.half].name} batting`, 'title', 1900); sfx.organ(1); } }, 1250); } void was; if (this.rows.length) this.mineRow();
  }
  /** over the fence: said as it goes, not when everybody has finished running */
  private homer() { if (this.called) return; this.called = true; const m = this.m!, y = m.res!.play!, s = m.s, half = s.half, on = m.phase === 'play' ? 1 + s.bases.filter(Boolean).length : (m.news?.runs ?? 1), us = half === this.cfg!.side || this.cfg!.kind === 'cage'; this.hud.say(on === 4 && !m.c.derby ? 'GRAND SLAM' : 'HOME RUN', m.c.derby ? feet(y.dist) : `${feet(y.dist)}. ${nice(on, 'run')}${on > 1 ? ' score' : ' scores'}`, 'homer', 2600); this.party(us); }
  private party(us: boolean) { const B = this.view.park!, h = this.house; B.heat = 1; sfx.cheer(us ? Math.max(0.3, h) : h * 0.3); if (us) { buzz([40, 40, 40, 40, 120]); sfx.organ(2); if (h > 0.3) for (let i = 0; i < (h > 0.8 ? 9 : 5); i++) this.pops.push({ t: 0.2 + i * 0.32, col: ['#ffd76a', '#ff7a4d', '#8fd0ff', '#ffffff'][i % 4] }); } const s = this.stage!.flight, p = this.m!.park.id; if (s && p === 'yard' && Math.random() < 0.3) setTimeout(() => sfx.glass(), 350); if (s && p === 'dock' && (this.m!.res?.play?.hit.spray ?? 0) > 14) setTimeout(() => sfx.splash(), 500); }
  private finish(quit: boolean) { const c = this.cfg, m = this.m; if (!c || !m || this.over || this.mode !== 'play') return; this.over = true; this.ctl.show('off'); this.hud.show(false); if (!quit) this.paused = false; this.onOver({ cfg: c, s: m.s, tally: this.tally!, rival: this.rival, quit, rows: this.rows }); void tune('menu'); }
  pause() { if (this.mode !== 'play' || this.loading || this.paused || this.over) return; if (!this.net) this.paused = true; this.ctl.release(); this.onPause(); }
  resume() { this.paused = false; this.last = 0; hush(false); }
  quit() { this.finish(true); }

  // ------------------------------------------------------------------ over the air
  receive(from: number, q: any) {
    if (this.loading || !this.d || this.mode !== 'play') { if (this.early.length < 600) this.early.push([from, q]); return; } if (q?.t === 'd' || q?.t === 'D') { this.standing(from, q); return; } if (q?.t === 'gone' && !this.net?.host) { this.left(+q.id, this.names(+q.id)); return; } this.d.receive(from, q);
  }
  /** WiFi showdown: everybody hits the same pitches, and the scores go round */
  private mineRow() { const m = this.m!, r = this.rows.find(q => q.id === this.cfg!.phone); if (!r || !m.c.derby) return; r.hr = this.tally!.hr; r.far = Math.round(this.tally!.far); r.left = Math.max(0, m.c.derby - m.s.n); if (this.net) this.net.tell(this.net.host ? { t: 'D', all: this.rows } : { t: 'd', hr: r.hr, far: r.far, left: r.left }); this.hud.rows(this.rowsNow()); }
  private standing(from: number, q: any) { const num = (v: unknown) => Math.max(0, Math.min(9999, Math.round(+(v as number)) || 0)); if (this.net?.host && q.t === 'd') { const r = this.rows.find(w => w.id === from); if (!r) return; r.hr = num(q.hr); r.far = num(q.far); r.left = num(q.left); this.net.tell({ t: 'D', all: this.rows }); } else if (!this.net?.host && q.t === 'D' && Array.isArray(q.all)) for (const w of q.all) { const r = this.rows.find(k => k.id === w.id); if (r && r.id !== this.cfg!.phone) { r.hr = num(w.hr); r.far = num(w.far); r.left = num(w.left); r.gone = !!w.gone; } } this.hud.rows(this.rowsNow()); }
  private rowsNow() { return [...this.rows].sort((a, b) => b.hr - a.hr || b.far - a.far).map(r => ({ ...r, me: r.id === this.cfg!.phone })); }
  /** a phone that goes while this one is still loading is remembered: there is no game to take it out of yet */
  left(id: number, name: string) { if (this.loading || !this.d) { this.gone.push([id, name]); return; } this.d.leave(id); const r = this.rows.find(q => q.id === id); if (r) { r.gone = true; if (this.net?.host) this.net.tell({ t: 'D', all: this.rows }); this.hud.rows(this.rowsNow()); } /* who bats now is said first, or it would wipe this off at once */ if (this.mode === 'play' && this.m?.phase === 'set') this.turn(); this.hud.toast(r ? `${name} left` : `${name} left. Somebody else takes over.`, '', 2600); }

  // ------------------------------------------------------------------ menus
  /** the player behind the menus. side: how far right of the middle, as a share of the screen */
  present(w: NonNullable<Game['want']>, side: number, zoom = 1) { this.want = w; this.look = { side, zoom }; if (this.mode === 'menu' && !this.loading && this.ready) void this.dress(); }
  private dressing = false;
  private async dress(): Promise<void> {
    const c = save.career, w = this.want ?? { look: c.look, kit: c.kit, bat: c.bat, name: c.name, num: c.num, left: c.left }, key = JSON.stringify(w); if (this.hero?.key === key || this.dressing) return; this.dressing = true; const { Athlete } = await import('../gfx/athlete'), { Wear } = await import('../gfx/wear'), { bat } = await import('../sim/gear'), K = kitBy(w.kit); try {
      const a = await Athlete.load(w.look, { shirt: K.shirt, legs: K.legs, trim: K.trim, style: K.style, shoes: '#2a2c31', name: w.name, num: w.num, team: 'Last Ups' }, 1024); if (this.mode !== 'menu') { a.dispose(); return; } const old = this.hero, p = new Person({ name: w.name, look: w.look, num: w.num, hit: { power: 5, contact: 5, eye: 5, speed: 5, bat: bat(w.bat), left: w.left }, arm: { arm: 5, control: 5, movement: 5, stamina: 5, kinds: ['fast'] } }, a, this.clips, 0, 0); p.wear.bat = new Wear(a, K, 'bat', bat(w.bat)); p.as('bat'); this.view.scene.add(a.mesh, p.wear.bat.group); p.place(0, 0, 0); p.show(true); this.hero = { p, key }; if (old) old.p.dispose(); } finally { this.dressing = false; }
    if (this.want && this.mode === 'menu' && JSON.stringify(this.want) !== key) await this.dress();
  }
  menu() { /* leaving in the middle of loading: that load will never report back */ if (this.loading && this.ready) this.onLoad(false, ''); const j = ++this.job; this.mode = 'menu'; this.net = null; this.link = null; this.early = []; this.strike(); this.ctl.show('off'); this.hud.show(false); void tune('menu'); this.last = 0; this.view.scene.children.forEach(() => 0); const go = async () => { if (!this.view.park) await this.land(this.home()); if (j !== this.job) return; await this.dress(); if (j === this.job) { this.loading = false; this.last = 0; } }; this.loading = !this.view.park; void go(); }
  private menuStep(dt: number) {
    const h = this.hero; this.menuT += dt; const c = this.view.cam, t = this.menuT; if (h) { const L = h.p.left, cyc = t % 9, sw = cyc > 6 ? cyc - 6 : -1, T = sw < 0 ? 0 : sw < 0.5 ? 0.3 + sw * 0.66 : sw < 0.74 ? 0.63 + (sw - 0.5) * 1.04 : Math.min(1.6, 0.88 + (sw - 0.74)); h.p.sc = sw >= 0 && sw < 1.9 ? { clip: { n: 'swing', t: T, mirror: L }, bat: { t: T, ball: null, mirror: L } } : { clip: { n: 'stance', t, mirror: L }, bat: { t: 0.1, ball: null, mirror: L } }; h.p.draw(dt, this.view.park!.P, 1); }
    const a = Math.sin(t * 0.09) * 0.32 + (h?.p.left ? 0.95 : -0.95), r = 3.7 / this.look.zoom; c.position.set(Math.sin(a) * r, 1.32 + Math.sin(t * 0.13) * 0.12, Math.cos(a) * r); this.lens(36, -this.look.side * 35 * (this.view.w / this.view.h > 1.4 ? 1 : 0.4)); c.lookAt(0, 0.98, 0); c.updateMatrixWorld(); this.view.shade(0, 0, 4); void this.menuKey;
  }
  private lens(f: number, shift = 0) { const c = this.view.cam; if (Math.abs(c.fov - f) > 0.01 || c.filmOffset !== shift) { c.fov = f; c.filmOffset = shift; c.updateProjectionMatrix(); } }

  // ------------------------------------------------------------------ camera
  private cut() { this.shotT = -1; this.zoom = 0; }
  private camera(dt: number) {
    const S = this.stage!, m = this.m!, B = S.ball, P = m.park, e = this.e2, a = this.a2, snap = this.shotT < 0; let f = 44, q = 9; if (snap) this.shotT = 0; this.shotT += dt; const left = m.batter.hit.left ? -1 : 1, F = S.flight;
    if (this.shot === 'ball' && this.shotT > 0.12) {
      const t = this.shotT, d = Math.hypot(B.x, B.z), gone = F?.gone && m.res?.play?.how === 'homer' ? F.gone : 0; if (gone && t > gone + 0.12) this.homer(); if (gone && t > gone + 1.35 && !(m.c.derby && t > gone + 2.6)) { if (this.shot === 'ball') { this.shot = 'trot'; this.shotT = -1; } }
      const hold = this.trot; void hold; const k = gone ? 0.5 : 0.4, far = Math.min(1, d / 60); e.set(B.x * k, 4.2 + d * 0.085, 7.5 + B.z * k); a.set(B.x, gone ? Math.max(0.5, B.y * 0.9) : Math.max(0.5, B.y * 0.75), B.z); f = lerp(48, gone ? 36 : 40, far); q = t < 0.7 ? 4.2 : 6; const [ox] = [P.side]; if (e.z > P.back - 1.2) e.z = P.back - 1.2; e.x = clamp(e.x, -ox - 60, ox + 60);
      if (B.z > 1) { e.set(0.4 * left, 3, 4.5); a.set(B.x, B.y, B.z); }
    } else if (this.shot === 'trot') { const p = S.bat!, b = p.b, s = Math.sin(b.yaw), c = Math.cos(b.yaw); this.trot += dt; e.set(b.x + s * 4.3 - c * 1.9, 1.35, b.z + c * 4.3 + s * 1.9); a.set(b.x, 1.2, b.z); f = 38; q = 7; }
    else if (this.shot === 'pitch') { /* behind the pitcher's shoulder, closer in while aiming */ const L = m.pitcher.arm.left ? -1 : 1, hold = m.phase === 'set' && this.ctl.held ? 1 : 0; this.zoom += (hold - this.zoom) * (1 - Math.exp(-dt * 6)); const z = smooth(this.zoom), M = P.mound; e.set(lerp(0.9, 0.95, z) * L, lerp(2.5, 2.25, z), -M - lerp(4.6, 3.2, z)); a.set(lerp(-0.12, 0.05, z) * L, lerp(0.86, 0.84, z), 0); f = lerp(26, 13.5, z) * clamp(17 / M, 0.95, 1.5); q = 14; }
    else { e.set(0.62 * left, 1.78, 3.35); a.set(0.1 * left, 0.98, -P.mound * 0.55); f = 44; q = 12; if (this.shot === 'ball') q = 30; }
    const k = snap ? 1 : 1 - Math.exp(-dt * q); this.eye.lerp(e, k); this.at.lerp(a, snap ? 1 : 1 - Math.exp(-dt * q * 1.5)); this.fov += (f - this.fov) * k; const c = this.view.cam, sh = this.shake > 0.01 ? this.shake * 0.03 : 0; this.shake *= Math.exp(-dt * 9); c.position.copy(this.eye); if (sh) { c.position.x += (Math.random() - 0.5) * sh; c.position.y += (Math.random() - 0.5) * sh; } this.lens(this.fov); c.lookAt(this.at); c.updateMatrixWorld(); const near = this.shot === 'trot' ? S.bat!.b : this.shot === 'ball' ? { x: clamp(B.x * 0.6, -30, 30), z: clamp(B.z * 0.6, -50, 0) } : this.shot === 'pitch' ? { x: 0, z: -P.mound * 0.6 } : { x: 0, z: -P.mound * 0.5 }; this.view.shade(near.x, near.z, this.shot === 'trot' ? 6 : 20);
  }
  /** where something is on the screen */
  private put(x: number, y: number, z: number): Spot { const v = this.v.set(x, y, z), c = this.view.cam, d = v.distanceTo(c.position); v.project(c); return { x: (v.x * 0.5 + 0.5) * this.view.w, y: (0.5 - v.y * 0.5) * this.view.h, k: this.view.h / (2 * d * Math.tan((c.fov * DEG) / 2)) }; }

  // ------------------------------------------------------------------ drawing
  private mark: WebGLSync | null = null; private was = '';
  private frame = (t: number) => {
    requestAnimationFrame(this.frame); if (document.hidden || this.frozen || this.loading) { this.pace.rest(); this.drop(); return; } if (!this.last) { this.last = 1; this.pace.rest(); }
    const p = this.pace, gl = this.view.R.getContext() as WebGL2RenderingContext; p.calm = this.mode === 'menu'; p.fixed = save.set.fine === 'high'; const dt = p.tick(t, !this.mark || gl.getSyncParameter(this.mark, gl.SYNC_STATUS) === gl.SIGNALED); if (!dt) return;
    const k = JSON.stringify(p.kept); if (k !== this.was) { this.was = k; this.view.eco = p.q < 0.7; try { localStorage.setItem('last-ups-pace-1', k); /* a slow phone starts where it left off */ } catch { /* full */ } }
    this.lastTick = t; const t0 = performance.now(); this.step(dt); p.worked(performance.now() - t0); this.drop(); this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (save.set.rate && this.mode !== 'menu') this.hud.rate(p);
  };
  private drop() { if (this.mark) { (this.view.R.getContext() as WebGL2RenderingContext).deleteSync(this.mark); this.mark = null; } }
  /** one picture. Split out so tests can drive it without a clock. */
  step(real: number) {
    if (!this.view.park) return; this.view.size(this.dpr, this.pace.q); if (this.mode === 'menu') { this.menuStep(real); this.view.draw(real); return; } const S = this.stage, m = this.m, d = this.d; if (!S || !m || !d) return; this.ctl.poll(performance.now()); let dt = this.paused ? 0 : real; if (this.stop > 0 && dt) { this.stop -= dt; dt = 0; }
    if (dt && !this.waiting) { if (this.seen) this.pt += dt; d.step(dt); if (this.m !== m) return; if (this.endT) { this.endT += dt; if (this.endT > 0.7 && !this.over && !(this.net && this.rows.some(r => !r.gone && r.left > 0))) { this.finish(false); } else if (this.rows.some(r => !r.gone && r.left > 0) && this.endT > 0.7) this.hud.hint('Waiting for the others to finish'); } }
    const cat = this.shot === 'bat' || (this.shot === 'ball' && this.shotT <= 0.12); S.hideCatcher = cat; S.target = d.iPitch && this.ctl.held ? this.aimOf(this.ctl.x, this.ctl.y) : this.seen ? null : S.target; S.hideBall = cat && ['call', 'after'].includes(m.phase); S.tick(m, dt, { wind: this.pt, flying: this.pt - WIND, calm: false }); if (dt) this.fireworks(dt); this.camera(dt || (this.stop > 0 ? 0 : 0)); if (!this.over) this.overlay(dt); crowd(this.house, this.view.park.heat); this.view.draw(dt);
  }
  private fireworks(dt: number) { const S = this.stage!, P = this.m!.park; for (const p of this.pops) if ((p.t -= dt) <= 0) { const a = (Math.random() - 0.5) * 1.1, r = P.fence[2][1] * 1.12; S.puffs.burst(Math.sin(a) * r, 26 + Math.random() * 16, -Math.cos(a) * r, p.col); sfx.boom(); } this.pops = this.pops.filter(p => p.t > 0); }
  private overlay(dt: number) {
    const m = this.m!, H = this.hud, d = this.d!, C = this.ctl, s = m.s, cfg = this.cfg!, A: Aim = { zone: null, barrel: null, cue: null, mark: null, met: null }, T = m.c.teams; H.score([T[0].short, T[1].short], s, m.c.derby ?? 0, [kitBy(T[0].kit).shirt, kitBy(T[1].kit).shirt], true); if (this.met) this.met.t += dt;
    const still = this.shot === 'bat' || this.shot === 'pitch', before = ['set', 'wind', 'fly', 'wait', 'call'].includes(m.phase) || (m.phase === 'after' && still), Z = this.shot === 'pitch' ? 0 : MEET + 0.1; if (still && before) { const p = this.put(-ZONE.x, ZONE.hi, Z), q = this.put(ZONE.x, ZONE.lo, Z); A.zone = [p, q]; }
    if (this.shot === 'bat' && before && d.iBat) {
      const [w, h] = barrel(m.batter.hit, C.big), sw = this.met || m.sw, at = sw ? this.barrelKeep : this.aimOf(C.x, C.y), sp = this.put(at.x, at.y, Z); A.barrel = { at: sp, w: w * sp.k, h: h * sp.k, on: C.held || !!sw, big: C.big };
      const p = this.seen, u = p ? (this.pt - WIND) / p.T : 0, eye = m.batter.hit.eye, aid = save.set.aid, from = aid === 'full' ? lerp(0.24, 0.02, sat(eye / 9)) : lerp(0.6, 0.42, eye / 10); if (p && aid !== 'off' && u > from && !this.met && m.phase === 'fly') { const o = this.put(p.x, p.y, Z); A.cue = { at: o, left: p.T - LEAD - m.t, tint: eye > 3.5 || u > 0.55 ? kind(p.id).tint : '#ffffff', ring: true }; }
      if (this.met && this.met.t < 1.4) { const p2 = this.put(m.pitchNow?.x ?? p?.x ?? 0, m.pitchNow?.y ?? p?.y ?? 0, Z); A.met = { at: p2, x: p2.x, y: p2.y, good: !!this.met.r.play && this.met.r.play.hit.q > 0.7 }; }
    }
    if (this.shot === 'pitch' && d.iPitch && m.phase === 'set') { const a = this.aimOf(C.x, C.y), g = this.good(), o = this.put(a.x, a.y, 0); this.aimX = a.x; this.aimY = a.y; if (C.held || !m.c.derby) A.mark = { at: o, r: this.ringAt(performance.now()), good: g.at, wide: g.wide, on: C.held }; } else if (this.shot === 'pitch' && this.seen && m.phase !== 'set' && still && d.iPitch && before) A.mark = { at: this.put(this.aimX, this.aimY, 0), r: 0, good: 0, wide: 0, on: false };
    H.aim(A); H.goals(this.goalNow()); this.hints();
  }
  private goalNow(): Shown | null {
    const c = this.cfg!, m = this.m!, s = m.s, t = this.tally!, g: Goal | undefined = c.event?.goal, left = (n: number, w: string, many = w + 's') => `${nice(Math.max(0, n), w, many)} left`; if (c.kind === 'lesson') return null; if (c.kind === 'cage') return { title: 'Home runs', now: t.hr, need: [], left: t.far ? `Longest ${feet(t.far)}` : 'Leave when you like' };
    if (m.c.derby && (!g || g.k === 'derby')) return { title: 'Home runs', now: t.hr, need: [], left: left(m.c.derby - s.n, 'pitch', 'pitches'), rival: this.rivals ? `${this.rivals} hit ${this.rival}` : undefined }; if (!g) return null;
    switch (g.k) { case 'bases': return { title: 'Bases', now: t.n, need: g.need, left: left(g.batters - s.batters, 'batter') }; case 'ks': return { title: 'Strikeouts', now: t.n, need: g.need, left: left(g.batters - s.batters, 'batter') }; case 'drive': return { title: 'In the zone', now: t.n, need: g.need, left: left(g.balls - s.n, 'pitch', 'pitches') }; default: return null; }
  }
  /** one line at the bottom for whoever is new */
  private hints() {
    const H = this.hud, m = this.m!, C = this.ctl, d = this.d!; if (this.endT) return; if (this.cfg!.kind === 'lesson') { this.lesson(); return; } if (this.waiting) return; if (this.net && !d.apart && d.iPitch && m.phase === 'set' && d.clock < 8) { H.hint(`Throw it: ${Math.ceil(d.clock)}`); return; }
    if (d.iPitch && save.threw < 9 && m.phase === 'set') { H.hint(!C.held ? 'Pick a pitch. Hold your thumb down to aim' : 'Slide to aim. Let go when the ring touches the band'); return; } H.hint('');
  }
  private lesson() { const H = this.hud, C = this.ctl, m = this.m!, t = this.tally!; if (this.lessonStep === 0) { H.hint('Put your thumb down anywhere and keep it there'); if (C.held) { this.lessonStep = 1; this.lessonN = m.s.n; } } else if (this.lessonStep === 1) { H.hint('Slide until the oval is over the circle. Let go as the ring closes'); if (t.hits + t.hr > 0 || m.s.n - this.lessonN > 7) this.lessonStep = 2; } else if (this.lessonStep === 2) { H.hint('Again. A bit under the ball sends it up'); if (t.hits + t.hr > 2 || m.s.n > 15) { this.lessonStep = 3; this.lessonN = m.s.n; } } else { H.hint('Power hits harder, with a smaller oval. Try it'); if (m.s.n - this.lessonN > 3 && m.phase === 'set') this.finish(false); } }
}
export { KINDS };
