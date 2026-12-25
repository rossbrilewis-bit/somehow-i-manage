// Ties it together: the clock, the save, the town, the battle, and what your fingers do.
import { LocalNotifications } from '@capacitor/local-notifications';
import { AGES, ARMS, NLINE, RAIDERS, worldOf } from '../play/ages';
import { Battle, GATE, TICK, waveCount, type Input } from '../play/battle';
import { choose, drive } from '../play/bot';
import * as E from '../play/econ';
import * as G from '../play/goals';
import { load, pack, store, unpack, type State } from '../play/state';
import { Arena } from '../gfx/arena';
import { letters } from '../gfx/fx';
import { HOME, Town, type Hit } from '../gfx/town';
import { setWorld, View } from '../gfx/view';
import { buzz, hold, hush, levels, music, sfx, vol, wake } from './audio';
export type Sheet = null | 'build' | 'tools' | 'army' | 'relics' | 'hall' | 'battle' | 'goals' | 'settings' | 'legacy' | 'boosts';
export type Panel = null | { k: 'away'; gone: number; made: number; full: boolean; due: number[] } | { k: 'chest'; id: string; fresh: boolean; up: boolean } | { k: 'age'; from: number } | { k: 'ark'; stars: number } | { k: 'gift'; gems: number; streak: number } | { k: 'wonder'; age: number } | { k: 'credits' };
export interface Result { won: boolean; stage: number; endless: boolean; coins: number; kills: number; gems: number; wave: number; first: boolean; ask: number; power: number }
const TAPS_TO_FEVER = 70, rnd = Math.random;
export class Game {
  s: State; view: View; town!: Town; arena: Arena | null = null; b: Battle | null = null; ready = false; mode: 'load' | 'town' | 'fight' = 'load'; sheet: Sheet = null; panel: Panel = null; result: Result | null = null; paused = false; auto = false; splash: { name: string; stage: string; boss: boolean } | null = null; endless = false; stage = 0; progress = 0;
  heat = 0; fever = 0; bulk: E.Bulk = 1; toasts: { id: number; text: string; icon: string; t: number }[] = []; banner: { text: string; sub: string; t: number; bad: boolean } | null = null; flash = 0; shown = 0; shownGems = 0; reveal = 0; newest = ''; perSecShown = 0; idle = 0; stats = { fps: 60, slow: 0, frames: 0 }; pop = 0;
  private subs = new Set<() => void>(); private last = 0; private acc = 0; private owedUi = 0; private saveIn = 6; private helpAcc = 0; private helpSum = 0; private visitIn = 70; private tapsAt: number[] = []; private input: Input = { x: 0, z: 0, ult: false }; private keys = new Set<string>(); private spent = 0; private frames = 0; private slowFrames = 0; private skip = 0; private coinRun = 0; private pickWait = 0; private tint = 0; private arkFly = 0; private endWait = 0; private hidden = false; private slowmo = 0; private warned = false;
  stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }; private touch = new Map<number, { x: number; y: number; x0: number; y0: number; pan: boolean }>();
  constructor(public canvas: HTMLCanvasElement) { this.s = (window as any).__state ? { ...load(), ...(window as any).__state } : load(); this.view = new View(canvas, this.s.set.fine === 'high' || (this.s.set.fine === 'auto' && (navigator.hardwareConcurrency ?? 8) > 4)); this.view.onThumb = () => this.bump(); this.settings(); }
  sub(f: () => void) { this.subs.add(f); return () => void this.subs.delete(f); }
  bump() { this.owedUi = 0; this.subs.forEach(f => f()); }
  settings() { const q = this.s.set; vol.fx = q.fx; vol.music = q.music; vol.buzz = q.buzz; levels(); if (q.fine === 'high') this.view.sharp(1); if (q.fine === 'low') this.view.sharp(0.6); }

  async boot() {
    const step = async (n: number) => { this.progress = n; this.bump(); await new Promise(r => setTimeout(r, 20)); }; await step(0.1); await Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 16px "Nunito"')]), new Promise(r => setTimeout(r, 4000))]); letters(); await step(0.3); setWorld(worldOf(this.s.world).hue); this.town = new Town(this.view); this.town.sync(this.s); await step(0.7); this.town.step(0.02, this.s); this.town.nums.pop('0', 0, 1, 0); this.town.step(0.01, this.s); this.view.warm(this.town.scene, this.town.cam); this.town.nums.clear(); await step(1);
    this.listen(); this.shown = this.s.coins; this.shownGems = this.s.gems; this.mode = 'town'; this.returned(true); music(`t${this.s.age}`); this.ready = true; this.bump(); requestAnimationFrame(t => this.frame(t));
  }
  // ---------------------------------------------------------------- time away
  private returned(first = false) {
    const now = Date.now(), a = E.away(this.s, now), gift = G.newDay(this.s, now); if (this.mode !== 'fight' && a.gone > 90 && this.s.due.some(d => d > 0)) { this.panel = { k: 'away', gone: a.gone, made: this.s.due.reduce((x, y) => x + y, 0), full: a.full, due: [...this.s.due] }; } else if (gift && !first) this.panel ??= null;
    if (gift && this.s.stats.taps > 0) this.toast(`Day ${this.s.daily.streak} gift: ${gift} gems`, 'gem'); this.quiet(); this.save();
  }
  collectAll() { let got = 0, n = 0; for (let i = 0; i < NLINE; i++) if (this.s.due[i] > 0) { got += E.collect(this.s, i); this.town.shower(i); n++; } if (n) { sfx.collect(); buzz([8, 40, 8, 40, 12]); this.toast(`+${E.fmt(got)}`, 'coin'); } this.panel = null; this.save(); this.bump(); }
  private save() { this.s.last = Date.now(); store(this.s); this.saveIn = 6; }
  hide(on: boolean) { if (on === this.hidden) return; this.hidden = on; hush(on); if (on) { if (this.mode === 'fight' && this.b && !this.result) this.paused = true; this.save(); this.remind(); this.bump(); } else { this.last = 0; if (this.ready) { this.returned(); this.bump(); } } }
  /** one gentle note when the stores are full, and only if asked for */
  private remind() { if (!this.s.set.notify || E.perSec(this.s) <= 0) return; const at = new Date(Date.now() + E.storeHours(this.s) * 3600e3); void LocalNotifications.schedule({ notifications: [{ id: 1, title: 'The stores are full', body: `${AGES[this.s.age].town} is waiting for you to collect.`, schedule: { at } }] }).catch(() => 0); }
  private quiet() { if (this.s.set.notify) void LocalNotifications.cancel({ notifications: [{ id: 1 }] }).catch(() => 0); }
  async notify(on: boolean) { if (on) { try { const p = await LocalNotifications.requestPermissions(); on = p.display === 'granted'; } catch { on = false; } if (!on) this.toast('Android said no to notifications', 'cross'); } this.s.set.notify = on; if (!on) void LocalNotifications.cancel({ notifications: [{ id: 1 }] }).catch(() => 0); this.save(); this.bump(); }
  toast(text: string, icon = 'star') { this.toasts.push({ id: rnd(), text, icon, t: 2.6 }); if (this.toasts.length > 3) this.toasts.shift(); this.bump(); }

  // ---------------------------------------------------------------- the town
  private tapTown(px: number, py: number) {
    const now = performance.now(); this.tapsAt = this.tapsAt.filter(t => now - t < 1000); if (this.tapsAt.length >= 24) return; this.tapsAt.push(now); const h = this.town.hit(px, py); if (h.k === 'visit') return this.trader(); if (h.k === 'line' && this.s.due[h.i] > 0) { const n = E.collect(this.s, h.i); this.town.shower(h.i); this.town.tapped(h, '@' + E.fmt(n), true, false, true); sfx.collect(h.i); buzz(12); this.save(); this.bump(); return; }
    const s = this.s, hot = this.fever > 0, lucky = rnd() < E.luckOf(s), v = E.tapValue(s) * (hot ? E.feverBy(s) : 1) * (lucky ? 8 : 1); E.gain(s, v); s.stats.taps++; if (!hot) { this.heat = Math.min(1, this.heat + 1 / TAPS_TO_FEVER); if (this.heat >= 1) { this.fever = E.feverTime(s); sfx.fever(); buzz([20, 30, 40]); this.flash = 0.35; } } this.town.tapped(h, (lucky ? '' : '+') + E.fmt(v), lucky, this.fever > 0, s.set.numbers); if (lucky) { sfx.lucky(); buzz(18); } else { sfx.tap(this.heat, this.fever > 0); buzz(5); } this.pop = 1;
  }
  private trader() { const t = this.town.visit; if (!t || t.gone) return; t.gone = 0.01; const s = this.s, r = rnd(); s.stats.visitors++; sfx.lucky(); sfx.gem(); buzz([10, 30, 20]); if (r < 0.2) { const g = E.gems(s, 5); this.toast(`The trader left ${g} gems`, 'gem'); } else if (r < 0.55 && E.perSec(s) > 0) { s.boost = { until: Math.max(Date.now(), s.boost.until) + 6e4, by: Math.max(2, E.boosted(s)) }; this.toast('Busy market: income x2 for a minute', 'coin'); } else { const c = E.gain(s, Math.max(E.tapValue(s) * 40, E.perSec(s) * 120)); this.toast(`The trader paid ${E.fmt(c)}`, 'coin'); this.town.nums.pop('@' + E.fmt(c), t.x, t.y + 1, t.z, 0xffe45a, 1); } this.bump(); }
  private goalPing() { if (G.goalDone(this.s)) { if (!this.warned) { this.warned = true; sfx.gem(); this.bump(); } } else this.warned = false; }
  claim() { const n = G.goalClaim(this.s); if (!n) return; this.warned = false; sfx.gem(); buzz(15); this.toast(`+${n} gems`, 'gem'); this.save(); this.bump(); }
  job(i: number) { const n = G.jobClaim(this.s, i); if (n) { sfx.gem(); this.toast(`+${n} gems`, 'gem'); this.save(); this.bump(); } }
  /** take the player to where a goal is done */
  goto(go: G.Go | E.Need['go'], line?: number) { sfx.ui(1); if (go === 'tap') this.show(null); else if (go === 'fight') this.show('battle'); else if (go === 'army') this.show('army'); else if (go === 'tools') this.show('tools'); else if (go === 'chest') this.show('relics'); else if (go === 'hall' || go === 'coins') this.show(go === 'hall' ? 'hall' : null); else { this.show('build'); this.town.look(go === 'wonder' ? 'wonder' : line === undefined ? null : `b${line}`); this.newest = go === 'wonder' ? 'wonder' : `b${line ?? ''}`; } this.bump(); }
  show(x: Sheet) { if (x === this.sheet) x = null; if (x !== this.sheet) sfx.ui(x ? 1 : 0); this.sheet = x; this.town.lift = x ? 0.19 : 0; this.newest = ''; if (!x) { this.town.tx = 0; this.town.tz = HOME; } this.bump(); }
  build(i: number) { const s = this.s, was = E.markOf(s.lv[i]), old = E.tierOf(s.lv[i]), fresh = s.lv[i] === 0, n = E.bulkOf(s, i, this.bulk); if (!E.build(s, i, n)) return this.nope(); const big = E.markOf(s.lv[i]) > was; this.town.sync(s, fresh || E.tierOf(s.lv[i]) !== old); this.town.look(`b${i}`); this.town.cheer(`b${i}`, big || fresh); if (big) { sfx.mark(); buzz([15, 40, 25]); this.toast(`${E.nameOf(s, i)} earns x2`, 'up'); } else { sfx.buy(s.lv[i]); buzz(8); } this.bump(); }
  wonder() { const s = this.s; if (!E.wonderUp(s)) return this.nope(); this.town.sync(s, true); this.town.look('wonder'); this.town.cheer('wonder', true); sfx.age(); buzz([30, 60, 30, 60, 60]); this.panel = { k: 'wonder', age: s.wonders - 1 }; this.save(); this.bump(); }
  tool(id: E.TapId) { if (!E.tapUp(this.s, id)) return this.nope(); sfx.buy(this.s.tap[id]); buzz(8); this.bump(); }
  barn() { const s = this.s; if (s.store >= E.STORE_MAX || !E.pay(s, E.storeCost(s))) return this.nope(); s.store++; sfx.buy(s.store); buzz(8); this.bump(); }
  arm(id: E.ArmyId) { if (!E.armyUp(this.s, id)) return this.nope(); sfx.buy(this.s.army[id]); buzz(8); this.bump(); }
  nope() { sfx.nope(); this.bump(); }
  chest() { const s = this.s; if (s.gems < E.CHEST) return this.nope(); s.gems -= E.CHEST; const r = E.openChest(s, rnd, s.stats.chests === 0 ? 1 : 0); this.panel = { k: 'chest', ...r }; this.reveal = 0; sfx.ui(2); this.save(); this.bump(); }
  festival() { const s = this.s; if (s.gems < 40) return this.nope(); s.gems -= 40; s.boost = { until: Math.max(Date.now(), s.boost.until) + 18e5, by: 2 }; sfx.fever(); this.toast('Festival! Income x2 for 30 minutes', 'coin'); this.save(); this.bump(); }
  skipTime() { const s = this.s; if (s.gems < 80 || E.perSec(s) <= 0) return this.nope(); s.gems -= 80; const c = E.gain(s, E.perSec(s) * 7200); sfx.collect(); this.toast(`Two hours pass: +${E.fmt(c)}`, 'coin'); this.save(); this.bump(); }
  ageUp() { const s = this.s, from = s.age; if (!E.ageUp(s)) return this.nope(); this.sheet = null; this.town.lift = 0; this.flash = 1; this.view.forget(); sfx.age(); buzz([40, 60, 40, 60, 120]); this.town.ceremony(s); music(`t${s.age}`); this.panel = { k: 'age', from }; this.heat = 0; this.save(); this.bump(); }
  ark() { if (!(E.last(this.s) && E.ready(this.s))) return this.nope(); this.sheet = null; this.town.lift = 0; this.arkFly = 0.001; sfx.launch(); buzz([60, 60, 100, 60, 160]); this.town.tz = 2; this.town.zoom = 1; this.bump(); }
  private landed() { const s = this.s, stars = E.launch(s); this.arkFly = 0; this.shown = s.coins; setWorld(worldOf(s.world).hue); this.view.forget(); this.flash = 1; this.town.ceremony(s); music(`t${s.age}`); this.panel = { k: 'ark', stars }; this.save(); this.bump(); }
  learn(id: E.LegacyId) { if (!E.learn(this.s, id)) return this.nope(); sfx.mark(); buzz(15); this.save(); this.bump(); }
  close() { const p = this.panel; if (p?.k === 'away') return this.collectAll(); this.panel = null; sfx.ui(); if (p?.k === 'ark') this.show('legacy'); this.bump(); }
  code() { return pack(this.s); }
  restore(t: string) { const s = unpack(t); if (!s) { this.toast('That code did not work', 'cross'); return false; } this.s = s; this.save(); location.reload(); return true; }
  reset() { this.s = { ...load({ getItem: () => null }) }; store(this.s); store(this.s); location.reload(); }

  // ---------------------------------------------------------------- the battle
  async fight(stage: number, endless = false) {
    if (this.mode === 'load') return; const s = this.s, foeAge = endless ? E.stageAge(Math.max(0, s.stage - 1)) : E.stageAge(stage), scale = E.foeScale(endless ? Math.max(0, s.stage - 4) : stage, s.world); this.mode = 'load'; this.sheet = null; this.result = null; this.panel = null; this.paused = false; this.stage = stage; this.endless = endless; this.auto = this.auto && stage < s.stage && !endless; sfx.wave(); music(endless || stage % 5 !== 4 ? `b${Math.min(2, Math.floor(foeAge / 3))}` : 'boss'); this.splash = { name: endless ? 'Endless Siege' : stage % 5 === 4 ? RAIDERS[foeAge].boss : RAIDERS[foeAge].name, stage: endless ? 'Hold on' : E.stageName(stage), boss: !endless && stage % 5 === 4 }; this.bump(); await new Promise(r => setTimeout(r, 60));
    const purse = endless ? E.purse(s, Math.max(0, s.stage - 1)) * 0.6 : E.purse(s, stage); this.b = new Battle({ stage: endless ? Math.max(0, s.stage - 1) : stage, age: foeAge, scale, quick: worldOf(s.world).speed, force: E.force(s), purse, seed: (rnd() * 1e9) | 0, endless }); this.arena?.dispose(); const t0 = performance.now(); this.arena = new Arena(this.view, this.b, s.age, endless ? 'WAVES' : E.stageName(stage), foeAge); await new Promise(r => setTimeout(r, 0)); this.arena.warm(); const left = 1150 - (performance.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));
    this.stick.id = -1; this.input.x = this.input.z = 0; this.input.ult = false; this.acc = 0; this.coinRun = 0; this.pickWait = 0; this.endWait = 0; this.banner = null; this.splash = null; this.mode = 'fight'; this.last = 0; this.bump();
  }
  take(id: string) { const b = this.b; if (!b || b.state !== 'pick') return; const p = b.offer.find(o => o.id === id); b.take(id); this.pickWait = 0; sfx.perk(p?.rare ?? 0); buzz(12); this.bump(); }
  reroll() { this.b?.reroll(); sfx.ui(2); this.bump(); }
  ult() { if (this.b && this.b.ult >= 1) { this.input.ult = true; } }
  pause(on: boolean) { if (this.mode !== 'fight' || this.result) return; this.paused = on; hold(on ? 0.35 : 1); sfx.ui(on ? 0 : 1); this.stick.id = -1; this.input.x = this.input.z = 0; this.bump(); }
  setAuto(on: boolean) { this.auto = on; this.stick.id = -1; sfx.ui(1); this.bump(); }
  canAuto() { return !this.endless && this.stage < this.s.stage; }
  /** walk away: keep what was gathered */
  quit() { if (!this.b || this.result) return this.leave(); this.finish(false); this.leave(); }
  private finish(won: boolean) {
    const b = this.b!, s = this.s, first = won && !this.endless && this.stage === s.stage, coins = b.settle(); E.gain(s, coins); s.stats.kills += b.kills; let gems = 0; if (won) { s.stats.wins++; if (this.stage % 5 === 4) s.stats.bosses++; } else s.stats.losses++; if (first) { s.stage++; gems = E.gems(s, E.firstGems(this.stage)); } if (this.endless) { const w = Math.max(0, b.wave - 1); if (w > s.stats.bestWave) { gems = E.gems(s, Math.min(60, (w - s.stats.bestWave) * 3)); s.stats.bestWave = w; } }
    this.result = { won, stage: this.stage, endless: this.endless, coins, kills: b.kills, gems, wave: b.wave, first, ask: E.asks(this.stage, s.world), power: E.power(s) }; hold(0.45); if (won) { sfx.win(); if (gems) setTimeout(() => sfx.gem(), 900); } else sfx.lose(); this.save(); this.bump();
  }
  leave() { this.arena?.dispose(); this.arena = null; this.b = null; this.result = null; this.paused = false; this.banner = null; hold(1); this.mode = 'town'; this.town.sync(this.s); this.town.dirty = true; music(`t${this.s.age}`); this.last = 0; this.bump(); }
  private events() {
    const b = this.b!, a = this.arena!; for (const e of b.ev) { a.on(e); const pan = e.x / 8; switch (e.k) {
      case 'shoot': sfx.shoot(this.s.age, e.v); break; case 'hit': if (e.from !== 'fire') sfx.hit(!!e.crit, pan); break; case 'kill': sfx.kill(e.v, pan); if (e.v > 1) buzz(e.v > 5 ? [60, 40, 120] : 15); if (e.from === 'boss') this.slowmo = 1.1; break; case 'boom': sfx.boom(e.v, pan); break; case 'gate': sfx.gate(pan); buzz(20); break; case 'hurt': if (!e.from) { sfx.hurt(); buzz(35); this.tint = 1; } break;
      case 'coin': sfx.coin(this.coinRun++ >> 1); this.pop = 1; break; case 'heart': case 'heal': if (e.from !== 'foe') sfx.heart(); break; case 'level': sfx.level(); buzz(20); break; case 'wave': sfx.wave(); if (this.endless && e.v % 10 === 0) a.bossLook((Math.floor(e.v / 10) - 1 + b.s.age) % 9); { const boss = this.endless ? e.v % 10 === 0 : b.s.stage % 5 === 4 && e.v === 5; this.banner = { text: boss ? (this.endless ? 'Boss wave' : RAIDERS[b.s.age].boss) : `Wave ${e.v}`, sub: boss ? 'Red ground means move' : this.endless ? '' : `of ${waveCount(false)}`, t: 1.7, bad: boss }; } break; case 'clear': this.coinRun = 0; this.banner = { text: 'Wave cleared', sub: '', t: 1.2, bad: false }; break;
      case 'boss': sfx.boss(); buzz([50, 50, 80]); if (e.v) this.banner = { text: 'It is angry!', sub: '', t: 1.2, bad: true }; break; case 'warn': sfx.warn(); break; case 'bshoot': sfx.foe(e.v); break; case 'zap': e.v === 9 ? sfx.beam() : sfx.zap(); break; case 'block': sfx.block(); break; case 'ult': sfx.ult(this.s.age); buzz([20, 30, 60]); this.banner = { text: ARMS[this.s.age].ult, sub: '', t: 1, bad: false }; break; case 'down': sfx.down(); buzz([80, 60, 120]); this.banner = { text: 'Knocked out!', sub: 'You will be back. The wall must hold.', t: 2.2, bad: true }; break; case 'up': sfx.up(); break; case 'swing': if (e.v > 1) sfx.boom(0.4, pan); break; case 'win': this.banner = { text: 'Victory!', sub: '', t: 3, bad: false }; break; case 'lose': sfx.boom(3); this.banner = { text: 'The wall has fallen', sub: '', t: 3, bad: true }; buzz([100, 60, 200]); break;
    } } b.ev.length = 0;
  }
  private battle(dt: number) {
    const b = this.b!, a = this.arena!, live = !this.paused && !this.result; let k = 1, slow = 1; if (live) {
      if (this.slowmo > 0) { this.slowmo -= dt; slow = 0.35; } const speed = this.auto && b.state !== 'pick' ? 2 : 1; if (b.state === 'pick') { if (this.auto && (this.pickWait += dt) > 0.7) this.take(choose(b)); this.acc = 0; } else { this.acc += dt * speed * slow; let n = 0; while (this.acc >= TICK && n < 14) { this.acc -= TICK; n++; if (this.auto) drive(b, this.input); else this.steer(); b.step(this.input); this.input.ult = false; if ((b.state as string) === 'pick') { this.acc = 0; this.pickWait = 0; this.stick.id = -1; this.bump(); break; } } if (n >= 14) this.acc = 0; k = this.acc / TICK; }
      this.events(); if ((b.state === 'won' && b.ends > 2.3) || (b.state === 'lost' && b.ends > 1.9)) this.finish(b.state === 'won'); }
    if (b.state === 'pick' || !live) k = 1; a.step(live ? dt : this.result ? dt * 0.5 : 0, k, slow); a.draw();
  }
  private steer() { const i = this.input, st = this.stick, K = this.keys; i.x = i.z = 0; if (st.id >= 0) { const dx = (st.x - st.x0) / 46, dy = (st.y - st.y0) / 46, l = Math.hypot(dx, dy); if (l > 0.18) { const m = Math.min(1, l) / l; i.x = dx * m; i.z = dy * m; } } if (K.size) { i.x = +(K.has('d') || K.has('arrowright')) - +(K.has('a') || K.has('arrowleft')); i.z = +(K.has('s') || K.has('arrowdown')) - +(K.has('w') || K.has('arrowup')); } }

  // ---------------------------------------------------------------- fingers
  private listen() {
    const c = this.canvas; const near = (e: PointerEvent) => { const st = this.stick; st.x = e.clientX; st.y = e.clientY; const dx = st.x - st.x0, dy = st.y - st.y0, l = Math.hypot(dx, dy); if (l > 74) { st.x0 += dx * (1 - 74 / l); st.y0 += dy * (1 - 74 / l); } };
    c.addEventListener('pointerdown', e => { wake(); this.idle = 0; try { c.setPointerCapture(e.pointerId); } catch { /* already gone */ } if (this.mode === 'fight') { if (this.stick.id < 0 && !this.auto && !this.paused && this.b?.state !== 'pick') Object.assign(this.stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); return; } if (this.mode !== 'town' || this.arkFly) return; this.touch.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: false }); if (this.touch.size < 4) this.tapTown(e.clientX, e.clientY); });
    c.addEventListener('pointermove', e => { this.idle = 0; if (this.mode === 'fight') { if (e.pointerId === this.stick.id) near(e); return; } const t = this.touch.get(e.pointerId); if (!t || this.mode !== 'town') return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (this.touch.size === 2) { const o = [...this.touch.entries()].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(t.x - o.x, t.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (t.pan && a > 30) this.town.pinch(b / a); } if (Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 14) t.pan = true; if (t.pan) this.town.pan(dx / this.touch.size, dy / this.touch.size); t.x = e.clientX; t.y = e.clientY; });
    const up = (e: PointerEvent) => { this.touch.delete(e.pointerId); if (e.pointerId === this.stick.id) this.stick.id = -1; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); addEventListener('pointerdown', () => { wake(); this.idle = 0; }); addEventListener('keydown', e => { if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return; const k = e.key.toLowerCase(); this.keys.add(k); if (k === ' ') this.ult(); }); addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); document.addEventListener('visibilitychange', () => this.hide(document.hidden)); addEventListener('pagehide', () => this.hide(true)); addEventListener('blur', () => { this.keys.clear(); });
  }
  /** Android's back button. Returns false when there is nothing left to close. */
  back() { if (this.panel) { this.close(); return true; } if (this.mode === 'fight') { if (this.result) this.leave(); else this.pause(!this.paused); return true; } if (this.sheet) { this.show(null); return true; } return this.mode === 'load'; }

  // ---------------------------------------------------------------- every frame
  private frame(t: number) {
    requestAnimationFrame(q => this.frame(q)); if (this.hidden) { this.last = 0; return; } if (!this.last) { this.last = t; return; } const lazy = this.mode === 'town' && this.idle > 15 && !this.panel; if (lazy && t - this.last < 24) return; const whole = (t - this.last) / 1000, dt = Math.min(0.1, whole); this.last = t; this.idle += whole; this.pace(whole, lazy); if (this.mode === 'load') return;
    const s = this.s, now = Date.now(); s.stats.time += Math.min(5, whole); if (now - s.last > 30000 || now < s.last - 5000) { if (this.mode === 'town') this.returned(); else s.last = now; } else { E.gain(s, E.perSec(s) * E.boosted(s, now) * Math.min(5, whole)); s.last = now; }
    this.flash = Math.max(0, this.flash - dt * 1.1); this.tint = Math.max(0, this.tint - dt * 2.4); this.pop = Math.max(0, this.pop - dt * 6); if (this.panel?.k === 'chest' && this.reveal < 1) { const was = this.reveal; this.reveal = Math.min(1, this.reveal + dt / 0.75); if (was < 1 && this.reveal >= 1) { const r = this.panel.id; void import('../play/relics').then(q => sfx.chest(q.relic(r).rare)); buzz([10, 40, 40]); this.bump(); } } if (this.banner && (this.banner.t -= dt) <= 0) { this.banner = null; this.bump(); } for (const q of this.toasts) q.t -= dt; if (this.toasts.some(q => q.t <= 0)) { this.toasts = this.toasts.filter(q => q.t > 0); this.bump(); }
    if (this.mode === 'fight' && this.arena) this.battle(dt); else { this.view.thumb(); this.live(dt); this.town.step(dt, s); this.town.draw(); }
    const ease = 1 - Math.exp(-dt * 9); this.shown += (s.coins - this.shown) * ease; if (Math.abs(s.coins - this.shown) < Math.max(0.5, s.coins * 1e-4)) this.shown = s.coins; this.shownGems += (s.gems - this.shownGems) * ease; if (Math.abs(s.gems - this.shownGems) < 0.6) this.shownGems = s.gems; if ((this.saveIn -= dt) <= 0) this.save(); if ((this.owedUi += dt) > (this.mode === 'fight' ? 0.08 : 0.12)) this.bump(); (this.tint > 0 || this.hurtOn) && this.veil();
  }
  private hurtOn = false; private veil() { const e = document.getElementById('hurt'); if (e) e.style.opacity = String(this.tint * 0.75); this.hurtOn = this.tint > 0; }
  private live(dt: number) {
    const s = this.s; if (this.fever > 0) { this.fever -= dt; if (this.fever <= 0) { this.fever = 0; this.heat = 0; } } else this.heat = Math.max(0, this.heat - dt * (performance.now() - (this.tapsAt[this.tapsAt.length - 1] ?? 0) > 900 ? 0.09 : 0)); if (s.tap.help > 0) { this.helpAcc += dt * s.tap.help * 0.15; while (this.helpAcc >= 1) { this.helpAcc--; const v = E.tapValue(s); E.gain(s, v); this.helpSum += v; } if (this.helpSum > 0 && Math.random() < dt * 0.9) { const h: Hit = { k: 'hall', x: (rnd() - 0.5) * 2.4, z: 2 + rnd() * 3 }; if (s.set.numbers) this.town.nums.pop('+' + E.fmt(this.helpSum), h.x, 0.9, h.z, 0xbfe8ff, 0.5); this.helpSum = 0; } }
    this.goalPing(); if (!this.town.visit && !this.panel && s.stats.taps > 40 && (this.visitIn -= dt) <= 0) { this.visitIn = 130 + rnd() * 70; this.town.spawnVisit(); sfx.visit(); }
    if (this.arkFly) { this.arkFly += dt; const a = this.town.thing('ark'), p = this.arkFly; if (a) { a.g.position.y = p < 1.2 ? Math.sin(p * 60) * 0.03 : Math.pow(p - 1.2, 2.6) * 1.4; for (let i = 0; i < 3; i++) this.town.bits.add(a.x + (rnd() - 0.5) * 0.7, a.g.position.y + 0.1, a.z + (rnd() - 0.5) * 0.7, { vy: -3, vx: (rnd() - 0.5) * 4, vz: (rnd() - 0.5) * 4, c: rnd() < 0.5 ? 0xffb03c : 0xfff2dc, hot: rnd() < 0.5, s: 0.22, grow: 0.3, T: 0.9, g: 0 }); } if (p > 4.4) this.landed(); }
  }
  /** sharpness follows what the phone can do, in the town and menus as well as in battle */
  private pace(whole: number, lazy: boolean) { this.stats.frames++; if (whole > 6 || lazy || this.mode === 'load') { this.frames = this.slowFrames = this.spent = 0; return; } this.stats.fps += (1 / Math.max(whole, 0.001) - this.stats.fps) * 0.05; this.frames++; this.spent += whole; if (whole > 1 / 45) this.slowFrames++; if (this.spent < 2.5 || this.s.set.fine !== 'auto') return; const rate = this.frames / this.spent, bad = this.slowFrames / this.frames, q = this.view.q; if (rate < 30) this.view.sharp(q - 0.25); else if (bad > 0.3) this.view.sharp(q - 0.1); else if (bad < 0.02 && q < 1 && rate > 56) this.view.sharp(q + 0.05); this.frames = this.slowFrames = this.spent = 0; }
  gateY() { return this.arena?.onGlass(0, 0, GATE).y ?? 0; }
}
