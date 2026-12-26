// Everybody on the field, acting out what the rules have already decided.
import * as THREE from 'three';
import { Animator, PITCH, SWING, type Scene } from '../anim/player';
import { newBody, stride, type Body } from '../anim/body';
import { J, type Clips } from '../anim/pose';
import { kitBy } from '../play/people';
import { ballAt, fly, type Flight } from '../sim/flight';
import type { Leg, Play, Toss } from '../sim/field';
import { aceOf, WIND, type Cfg, type Man, type Match, type Result, type State } from '../sim/match';
import { clamp, lerp, sat, smooth } from '../sim/num';
import { bag, park as parkOf, spot, type Park } from '../sim/parks';
import { kind, path, type Pitch } from '../sim/pitch';
import { LEAD, type Swing } from '../sim/swing';
import { Athlete } from './athlete';
import { Ball, Blobs, Puffs } from './bits';
import { batMesh, GRIP } from './gear3d';
import { lift } from './ground';
import type { View } from './view';
import { Wear, type Job } from './wear';
const PI = Math.PI, wrap = (a: number) => a - PI * 2 * Math.floor((a + PI) / (PI * 2));
/** where the batter stands, for a right-hander */
export const BOX = { x: -0.98, z: 0.27 }, MEET = -0.25;
export class Person {
  b: Body; an: Animator; wear: Partial<Record<Job, Wear>> = {}; job: Job = 'field'; on = false; sc: Scene = {}; left: boolean; private far = 0;
  constructor(public m: Man, public a: Athlete, clips: Clips, public team: 0 | 1, public i: number) { this.an = new Animator(clips, a.rig); this.b = newBody(i + team * 9, 0, 0, 0); this.left = !!m.hit.left; }
  /** dressed for a job */
  as(j: Job) { if (this.job === j && this.wear[j]?.group.visible) return; this.job = j; for (const k in this.wear) this.wear[k as Job]!.show(k === j); }
  show(on: boolean) { this.on = on; this.a.mesh.visible = on; for (const k in this.wear) this.wear[k as Job]!.show(on && k === this.job); }
  place(x: number, z: number, yaw: number) { const b = this.b; b.x = x; b.z = z; b.yaw = yaw; b.vx = b.vz = 0; this.an.reset(); this.sc = {}; }
  /** run to a place, to be there at a moment (seconds from now) */
  run(x: number, z: number, left: number, dt: number, top = 8.4) { const b = this.b, dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), want = d < 0.06 ? 0 : Math.min(top, d / Math.max(left, 0.12)), vx = d ? (dx / d) * want : 0, vz = d ? (dz / d) * want : 0, ax = vx - b.vx, az = vz - b.vz, a = Math.hypot(ax, az), k = Math.min(1, ((want ? 34 : 46) * dt) / (a || 1)); b.vx += ax * k; b.vz += az * k; b.x += b.vx * dt; b.z += b.vz * dt; if (d < 0.06 && want === 0 && Math.hypot(b.vx, b.vz) < 0.4) b.vx = b.vz = 0; return d; }
  /** put on an exact spot, the speed worked out from how far that was */
  at(x: number, z: number, dt: number) { const b = this.b; if (dt > 0) { const k = 1 - Math.exp(-dt * 30), vx = (x - b.x) / dt, vz = (z - b.z) / dt, v = Math.hypot(vx, vz), c = v > 10 ? 10 / v : 1; b.vx += (vx * c - b.vx) * k; b.vz += (vz * c - b.vz) * k; } b.x = x; b.z = z; }
  face(yaw: number, dt: number, q = 11) { const b = this.b; b.yaw = wrap(b.yaw + wrap(yaw - b.yaw) * (1 - Math.exp(-dt * q))); }
  look(x: number, z: number, dt: number, q = 11) { this.face(Math.atan2(x - this.b.x, z - this.b.z), dt, q); }
  go(dt: number, q = 14) { const b = this.b; if (Math.hypot(b.vx, b.vz) > 0.8) this.face(Math.atan2(b.vx, b.vz), dt, q); }
  draw(dt: number, P: Park, worn: number) { const b = this.b; b.y = lift(P, worn, b.x, b.z); stride(b, dt); this.an.update(b, dt, this.sc); this.a.pose(); this.wear[this.job]?.put(this.an); void this.far; }
  hand(right: boolean, o: THREE.Vector3) { const p = this.a.rig.p, g = this.a.rig.g, j = right ? J.RHand : J.LHand, k = j * 4; o.set(right ? -0.085 : 0.085, -0.02, 0.01).applyQuaternion(Q.set(g[k], g[k + 1], g[k + 2], g[k + 3])); o.x += p[j * 3]; o.y += p[j * 3 + 1]; o.z += p[j * 3 + 2]; return o; }
  dispose() { for (const k in this.wear) this.wear[k as Job]!.dispose(); this.a.mesh.removeFromParent(); this.a.dispose(); }
}
const Q = new THREE.Quaternion(), V = new THREE.Vector3(), O = { x: 0, y: 0, z: 0 };
/** what is written on a shirt */
const word = (t: { name: string; short: string }, mine: boolean) => (mine ? 'Last Ups' : t.name.split(' ').pop()!);
export type Roles = { field: Person[]; bat: Person | null; on: (Person | null)[] };
/** Where the batter is in the swing, in seconds of the recording. eta: until the ball is at the plate. swung: since the thumb let go, or -1 */
export function swingAt(eta: number, swung: number): { n: string; t: number; bat: number } | null {
  if (swung >= 0) { const t = swung < LEAD ? lerp(SWING.go, SWING.hit, swung / LEAD) : Math.min(SWING.end, SWING.hit + swung - LEAD); return { n: 'swing', t, bat: t }; }
  if (eta < 0.6 && eta > -0.02) { const t = lerp(SWING.load, SWING.go - 0.03, smooth((0.6 - eta) / (0.6 - LEAD))); return { n: 'swing', t, bat: t }; } return null;
}
export class Stage {
  P: Park; men: [Person[], Person[]] = [[], []]; group = new THREE.Group(); ball = new Ball(); blobs: Blobs; puffs = new Puffs(); field: Person[] = []; bat: Person | null = null; on: (Person | null)[] = [null, null, null]; /** seconds since the thumb let go, or -1 */ swung = -1; private sw: Swing | null = null; private pitch: Pitch | null = null; private play: Play | null = null; private F: Flight | null = null; private t = 0; private met = 0; private idle = 0; private runs: { p: Person; l: Leg }[] = []; private pt = 0; private hx = 0; private hy = 0; private hz = 0; private aimed = { x: 0, y: 0.8 }; /** what the catcher holds the glove up for */ target: { x: number; y: number } | null = null; private loose = new Map<string, THREE.Mesh>(); private drop: { m: THREE.Mesh; v: THREE.Vector3; w: number; ax: THREE.Vector3 } | null = null; hideCatcher = false; hideBall = false; private step_ = 0; private hits: number[] = []; /** seconds the last swing missed for, for the picture only */ private done = false; onDust: () => void = () => {}; /** a glove closes on the ball */ onCatch: (hard: number) => void = () => {}; onLand: (x: number, y: number, z: number, hard: number) => void = () => {}; onStep: () => void = () => {};
  private constructor(public view: View, public cfg: Cfg) { this.P = parkOf(cfg.park); const lit = view.park!.air.sun[1]; this.blobs = new Blobs(26, lit > 2.6 ? 0.4 : 0.55); }
  /** `only`: just this half is played, so one side never fields. on: false to call it off */
  static async load(view: View, clips: Clips, cfg: Cfg, mine: number, on: () => boolean = () => true): Promise<Stage> {
    const S = new Stage(view, cfg), P = S.P, half = cfg.one || cfg.batters || cfg.derby ? (cfg.from?.half ?? 0) : -1, fine = view.fine;
    for (const t of [0, 1] as const) { const T = cfg.teams[t], K = kitBy(T.kit), bats = half < 0 || half === t, fields = half < 0 || half !== t, aces = T.aces?.length ? T.aces : [T.ace], list = await Promise.all(T.men.map(async (m, i) => { if (!on()) return null; const need = bats ? !(cfg.derby && i > 0) : false, inField = fields && S.posts(t, 1).includes(i); if (!need && !inField && !(fields && aces.includes(i))) return null; const near = need || aces.includes(i), a = await Athlete.load(m.look, { shirt: K.shirt, legs: K.legs, trim: K.trim, style: K.style, shoes: '#2a2c31', name: m.name, num: m.num, team: word(T, t === mine) }, near ? (fine ? 1024 : 512) : 512); return new Person(m, a, clips, t, i); }));
      for (const [i, p] of list.entries()) { if (!p) continue; const jobs: Job[] = []; if (bats) jobs.push('bat', 'run'); if (fields) jobs.push(aces.includes(i) ? 'pitch' : 'field'); if (fields && [...new Set([1, 2, 3, 4, 5, 6].map(n => S.posts(t, n)[1]))].includes(i)) jobs.push('catch'); for (const j of jobs) { const w = (p.wear[j] = new Wear(p.a, K, j, j === 'bat' ? p.m.hit.bat : null, false)); S.group.add(w.group); if (j === 'bat' && !S.loose.has(p.m.hit.bat.id)) { const b = batMesh(p.m.hit.bat); b.visible = false; b.castShadow = true; b.frustumCulled = false; S.loose.set(p.m.hit.bat.id, b); S.group.add(b); } } S.group.add(p.a.mesh); p.show(false); S.men[t][i] = p; } }
    S.group.add(S.ball.group, S.blobs.mesh, S.puffs.points); view.scene.add(S.group); return S;
  }
  /** who stands where: the place in men for each post */
  posts(t: 0 | 1, inning: number): number[] { const T = this.cfg.teams[t], ace = aceOf(T, inning), rest = T.men.map((_, i) => i).filter(i => i !== ace); return this.P.men.map((_, k) => (k === 0 ? ace : rest[k - 1])); }
  dispose() { for (const t of this.men) for (const p of t) p?.dispose(); this.group.removeFromParent(); this.group.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh) m.geometry.dispose(); }); }
  private worn() { return this.view.park!.worn; }
  /** Everybody to their places for the next pitch. */
  set(s: State) {
    for (const t of this.men) for (const p of t) if (p) p.on = false; const D = (1 - s.half) as 0 | 1, posts = this.posts(D, s.inning); this.field = posts.map((i, k) => { const p = this.men[D][i], [x, z] = spot(this.P, this.P.men[k]), was = p.a.mesh.visible && this.field[k] === p && !this.done && Math.hypot(p.b.x - x, p.b.z - z) < 0.4; if (!was) p.place(x, z, k === 1 ? PI : Math.atan2(-x, -z)); p.as(k === 0 ? 'pitch' : k === 1 ? 'catch' : 'field'); p.show(true); return p; });
    const n = this.cfg.teams[s.half].men.length, up = s.up[s.half] % n, bat = this.men[s.half][this.cfg.derby ? 0 : up] ?? null; for (let b = 0; b < 3; b++) { if (!s.bases[b]) { this.on[b] = null; continue; } let p = this.on[b]; if (!p || p.team !== s.half || p === bat || this.on.indexOf(p) !== b) { p = null; for (let k = 1; k < n && !p; k++) { const q = this.men[s.half][(up - k + n * 2) % n]; if (q && q !== bat && !this.on.includes(q)) p = q; } } this.on[b] = p; }
    if (bat) { const L = bat.left ? -1 : 1, keep = this.bat === bat && bat.on !== undefined && bat.job === 'bat' && Math.abs(bat.b.x - BOX.x * L) < 0.05 && !this.done; if (!keep) bat.place(BOX.x * L, BOX.z, PI); bat.as('bat'); bat.show(true); } this.bat = bat;
    for (let b = 0; b < 3; b++) { const p = this.on[b]; if (!p) continue; const [x, z] = this.off(b + 1); if (Math.hypot(p.b.x - x, p.b.z - z) > 0.3 || this.done) p.place(x, z, Math.atan2(-x, -z)); p.as('run'); p.show(true); } for (const t of this.men) for (const p of t) if (p && !p.on) p.show(false);
    this.play = this.F = null; this.runs = []; this.swung = -1; this.sw = null; this.pitch = null; this.met = 0; this.done = false; this.ball.streak = 0; this.ball.cut(); if (this.drop) { this.drop.m.visible = false; this.drop = null; }
  }
  /** a step or two off the bag, ready to go */
  private off(b: number): [number, number] { const [x, z] = bag(this.P, b), [u, v] = bag(this.P, b + 1), d = Math.hypot(u - x, v - z), k = Math.min(1.6, d * 0.08) / d; return [x + (u - x) * k, z + (v - z) * k]; }
  throwing(p: Pitch) { this.pitch = p; this.pt = 0; this.ball.tint = kind(p.id).tint; }
  swing(s: Swing) { this.sw = s; this.swung = 0; }
  /** The bat has met the ball. */
  hit(r: Result, runner = true) { const p = r.play; if (!p) return; this.play = p; this.F = fly(this.P, p.hit); this.t = 0; this.ball.cut(); this.ball.streak = 1; this.ball.tint = p.how === 'homer' ? '#ffd76a' : '#ffffff'; this.hx = this.ball.x; this.hy = this.ball.y; this.hz = this.ball.z; ballAt(this.F, 0, O); this.hx -= O.x; this.hy -= O.y; this.hz -= O.z; this.runs = []; this.done = p.how !== 'foul'; if (runner && p.how !== 'foul') for (const l of p.legs) { const q = l.from ? this.on[l.from - 1] : this.bat; if (q) this.runs.push({ p: q, l }); } this.hits = []; }
  /** after the play: who is standing where, for the next pitch */
  settle(derby: boolean) { const p = this.play; if (!p || p.how === 'foul' || derby) return; const on: (Person | null)[] = [null, null, null]; for (const { p: q, l } of this.runs) if (!l.out && l.to >= 1 && l.to <= 3) on[l.to - 1] = q; this.on = on; }
  /** along the bases: 0 is home, 1 first, and so on */
  private way(u: number, o: { x: number; z: number }) { const b = Math.min(3, Math.floor(u)), k = u - b, [x, z] = bag(this.P, b), [X, Z] = bag(this.P, b + 1); o.x = lerp(x, X, k); o.z = lerp(z, Z, k); /* runners swing out a little before a corner */ const cx = 0, cz = -this.P.base * 0.707, d = Math.hypot(o.x - cx, o.z - cz) || 1, w = Math.sin(k * PI) * 0.6 * (this.P.base / 27.4); o.x += ((o.x - cx) / d) * w; o.z += ((o.z - cz) / d) * w; }
  private runner(p: Person, l: Leg, how: string, dt: number) {
    const t = this.t, base = this.P.base; if (t < l.t0 || (l.to === l.from && !l.out)) { if (l.from) { p.sc = { mood: 'ready', other: this.ball }; p.look(this.ball.x, this.ball.z, dt, 6); if (l.to === l.from) p.b.vx = p.b.vz = 0; } return; }
    if (!l.from && p.job !== 'run') { this.let(p); p.as('run'); } const to = l.out ? Math.max(l.to, l.from + 1) : l.to, way = to - l.from; p.sc = {};
    if (how === 'homer') { const v = 6.1 * (0.62 + 0.38 * Math.sqrt(base / 27.4)), s = Math.min(way, ((t - l.t0) * v * Math.min(1, 0.4 + (t - l.t0) * 0.5)) / base); this.way(Math.min(3.999, l.from + s), O); this.blend(p, l, t, dt); if (s >= way) p.sc = { mood: 'cheer' }; else p.go(dt, 9); return; }
    /* somebody caught in the air turns back early */ const len = Math.max(0.3, (l.out && how !== 'ground' && how !== 'double play' && how !== 'home out' ? 0.55 + base / 6.6 : l.t1) - l.t0); let u = (t - l.t0) / len; const A = 0.14, k = 1 / (1 - A / 2), v = (way * k) / len; const s = u < A ? (u * u * k) / (2 * A) : (u - A / 2) * k; const gone = l.out && l.at > 0 && t > l.at;
    if (gone && !(to === 1 && l.from === 0 && how !== 'fly' && how !== 'line' && how !== 'pop')) { const b = p.b, q = Math.exp(-dt * 2.6); b.vx *= q; b.vz *= q; b.x += b.vx * dt; b.z += b.vz * dt; if (Math.hypot(b.vx, b.vz) < 0.7) { b.vx = b.vz = 0; p.sc = { mood: 'tired' }; } else p.go(dt); return; }
    if (s < 1) { this.way(l.from + s * way, O); this.blend(p, l, t, dt); p.go(dt, 10); return; }
    if (to === 1 && l.from === 0) { /* right through the bag */ const T = t - l.t1 , vv = Math.min(8, v * base), q = Math.min(T, vv / 7), d = vv * q - 3.5 * q * q, [x, z] = bag(this.P, 1), w = Math.SQRT1_2; p.at(x + w * d + 0.25 * sat(T * 3), z - w * d, dt); if (q < T) { p.b.vx = p.b.vz = 0; p.sc = { mood: l.out ? 'tired' : 'pump' }; } else p.go(dt); return; }
    const [x, z] = to >= 4 ? [0.7, 2.2] : bag(this.P, to), d = p.run(x, z, to >= 4 ? 0.8 : 0.1, dt, 6); if (d < 0.5) p.sc = { mood: to >= 4 ? 'cheer' : 'ready', other: this.ball }; else p.go(dt);
  }
  /** from where they stood onto the path, over the first half second */
  private blend(p: Person, l: Leg, t: number, dt: number) { const k = 1 - smooth((t - l.t0) / 0.7); const [sx, sz] = l.from ? this.off(l.from) : [this.bat ? BOX.x * (this.bat.left ? -1 : 1) : 0, BOX.z], [bx, bz] = bag(this.P, l.from); p.at(O.x + (sx - bx) * k, O.z + (sz - bz) * k, dt); }
  /** the bat is dropped on the way to first */
  private let(p: Person) { const m = this.loose.get(p.m.hit.bat.id); if (!m) return; const an = p.an; m.visible = true; V.set(an.tip[0], an.tip[1], an.tip[2]).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V); m.position.set(an.at[0] - V.x * GRIP, an.at[1] - V.y * GRIP, an.at[2] - V.z * GRIP); this.drop = { m, v: new THREE.Vector3(p.left ? 0.6 : -0.7, 0.9, 1.1), w: 5, ax: new THREE.Vector3(V.z, 0.3, -V.x).normalize() }; }
  private fielder(p: Person, i: number, dt: number) {
    const Y = this.play!, t = this.t, me = i === Y.man, foul = Y.how === 'foul'; if (foul && !me) { p.sc = { mood: 'ready', other: this.ball }; p.look(this.ball.x, this.ball.z, dt, 6); this.halt(p, dt); return; }
    const T0 = Y.tosses[0], T1 = Y.tosses[1], held = this.held(), B = this.ball; p.sc = { mood: 'ready', other: B };
    const mine = Y.tosses.find(q => q.by === i && q.get !== i), take = Y.tosses.find(q => q.get === i && q.by !== i);
    if (me && Y.how !== 'homer' && t < Y.t + 0.02) { if (t < 0.22) { p.look(B.x, B.z, dt, 5); return; } const L = Math.hypot(Y.x, Y.z) || 1, back = 0.3, tx = Y.x + (Y.x / L) * back, tz = Y.z + (Y.z / L) * back, d = p.run(tx, tz, Y.t - t - 0.06, dt, 9.4); if (d > 1.1 && Y.t - t > 0.45) p.go(dt); else p.look(B.x, B.z, dt, 9); if (Y.dive && Y.t - t < 0.42) { p.sc = { clip: { n: 'dive', t: 0.42 - (Y.t - t) } }; p.go(dt); } const near = sat((0.45 - (Y.t - t)) / 0.3); if (near > 0) p.sc.glove = { x: B.x, y: Math.max(0.12, B.y), z: B.z, w: near }; if (Y.y < 0.75 && !Y.dive) p.sc.squat = 0.75 * near; return; }
    if (me && Y.dive && t < Y.t + 0.5 && Y.how !== 'homer') { p.sc = { clip: { n: 'dive', t: Math.min(1.6, 0.42 + t - Y.t) } }; this.halt(p, dt, 4); return; }
    if (mine) { const [bx, bz] = bag(this.P, mine.base), w = mine.t0 - 0.42; if (t >= w && t < w + 0.9) { p.sc = { clip: { n: 'throw', t: t - w } }; p.look(bx, bz, dt, 14); this.halt(p, dt, 10); return; } this.halt(p, dt); p.look(bx, bz, dt, 9); return; }
    const self = Y.tosses.find(q => q.by === i && q.get === i); if (self && t >= self.t0) { const [bx, bz] = bag(this.P, self.base), d = p.run(bx, bz, self.t1 - t, dt, 7.6); if (d > 0.5) p.go(dt); return; }
    if (take) { const [bx, bz] = bag(this.P, take.base), L = Math.hypot(bx, bz + this.P.base * 0.7) || 1, d = p.run(bx - (bx / L) * 0.35, bz + (take.base % 4 ? 0.35 : -0.5), Math.max(0.3, take.t0 + 0.1 - t), dt); if (d > 0.6) p.go(dt); else p.look(B.x, B.z, dt, 9); if (held === null && t > take.t0 && t < take.t1) { const n = sat((t - take.t1 + 0.35) / 0.25); p.sc.glove = { x: B.x, y: B.y, z: B.z, w: n }; } return; }
    /* the rest: help out, or watch */ const post = this.P.men[i], out = /F$/.test(post); if (me && Y.how === 'homer') { p.look(B.x, B.z, dt); return; } if (Y.how === 'homer' && out) { const k = Math.abs(Math.atan2(p.b.x, -p.b.z) - (Y.hit.spray * PI) / 180); if (k < 0.45 && t > 0.3 && t < (this.F!.gone || 9) + 0.2) { const r = this.wallAt(Y.hit.spray) - 2.2, a = (Y.hit.spray * PI) / 180; p.run(Math.sin(a) * r, -Math.cos(a) * r, Math.max(0.4, this.F!.gone - t), dt, 7.5); p.go(dt); return; } this.halt(p, dt); p.look(B.x, B.z, dt); if (t > (this.F!.gone || 9) + 0.8) p.sc = { mood: 'tired' }; return; }
    if (out && t > 0.35 && t < Y.t + 0.4) { const k = 0.35, [x, z] = spot(this.P, post); p.run(lerp(x, Y.x, k), lerp(z, Y.z, k), 1.6, dt, 5.6); p.go(dt); return; }
    const cover: Record<string, number> = { '1B': 1, '2B': 2, SS: 2, '3B': 3, C: 4 }, b = cover[post]; if (b && t > 0.4 && !Y.tosses.some(q => q.base === b) && Y.how !== 'homer') { const [bx, bz] = bag(this.P, b), d = p.run(bx * 0.96, bz + 0.5, 1.5, dt, 5.6); if (d > 0.7) p.go(dt); else p.look(B.x, B.z, dt); return; } this.halt(p, dt); p.look(B.x, B.z, dt, 6); void T0; void T1;
  }
  private wallAt(a: number) { const f = this.P.fence; let r = f[0][1]; for (let i = 0; i < f.length - 1; i++) if (a >= f[i][0]) r = lerp(f[i][1], f[i + 1][1], sat((a - f[i][0]) / (f[i + 1][0] - f[i][0]))); return r; }
  private halt(p: Person, dt: number, q = 7) { const b = p.b, k = Math.exp(-dt * q); b.vx *= k; b.vz *= k; if (Math.hypot(b.vx, b.vz) < 0.15) b.vx = b.vz = 0; b.x += b.vx * dt; b.z += b.vz * dt; }
  /** the fielder holding the ball now, or null while it is in the air */
  private held(): Person | null { const Y = this.play; if (!Y || Y.man < 0 || Y.how === 'homer' || Y.how === 'foul' || this.t < Y.t) return null; let who = this.field[Y.man]; for (const q of Y.tosses) { if (q.by === q.get) continue; if (this.t >= q.t0 && this.t < q.t1) return null; if (this.t >= q.t1) who = this.field[q.get]; } return who ?? null; }
  /** every picture. eta: seconds until the pitch is at the plate */
  tick(m: Match, dt: number, time: { wind: number; flying: number; calm: boolean }) {
    this.idle += dt; const F = this.field, Y = this.play, B = this.ball, cam = this.view.cam; if (this.swung >= 0) this.swung += dt; if (this.pitch) this.pt += dt; if (Y) this.t += dt;
    // ------------------------------------------------ pitcher
    const P0 = F[0], ph = m.phase; if (!P0) return;
    if (!Y || Y.how === 'foul') { const lefty = !!P0.m.arm.left; this.halt(P0, dt); if (this.pitch && time.wind >= 0) { const w = time.wind, t = w < WIND ? lerp(PITCH.start, PITCH.let, w / WIND) : PITCH.let + (w - WIND); P0.face(0, dt, 9); P0.sc = t < PITCH.end ? { clip: { n: 'pitch', t, mirror: lefty } } : { mood: 'ready', other: B }; } else { P0.sc = { clip: { n: 'set', t: this.idle, mirror: lefty } }; P0.face(0, dt, 9); } } else this.fielder(P0, 0, dt);
    // ------------------------------------------------ catcher
    const C = F[1]; if (C) { if (Y && Y.how !== 'foul') this.fielder(C, 1, dt); else { const g = this.target ?? this.aimed, near = ph === 'fly' && time.flying > (this.pitch?.T ?? 9) * 0.75, x = near ? this.pitch!.x : g.x, y = near ? this.pitch!.y : g.y; C.face(PI, dt); this.halt(C, dt); C.sc = { squat: 1, mood: 'ready', glove: { x: clamp(x, -0.55, 0.55), y: clamp(y, 0.25, 1.5), z: 1.0, w: 1 }, other: P0.b }; } }
    for (let i = 2; i < F.length; i++) { const p = F[i]; if (Y) this.fielder(p, i, dt); else { this.halt(p, dt); p.look(0, 0, dt, 4); p.sc = { mood: 'ready', squat: 0.18 + 0.2 * +(ph === 'fly' || ph === 'wind'), other: O0 }; } }
    // ------------------------------------------------ batter and runners
    const b = this.bat; if (b && b.job === 'bat') {
      if (this.swung > 1.25 && !(Y && Y.how !== 'foul')) this.swung = -1; const eta = this.pitch ? this.pitch.T + WIND - time.wind : 99, at = swingAt(eta, this.swung), mir = b.left, hit = !!(m.res?.play), meet = this.sw && this.pitch ? (hit ? { x: this.pitch.x, y: this.pitch.y, z: MEET } : { x: this.sw.x, y: this.sw.y, z: MEET }) : null; const k = m.news && m.phase === 'after' && m.news.k;
      if (k && this.swung < 0) b.sc = { clip: { n: 'stance', t: this.idle, mirror: mir }, bat: { t: 0.1, ball: null, mirror: mir } }; else b.sc = at ? { clip: { n: at.n, t: at.t, mirror: mir }, bat: { t: at.bat, ball: this.swung >= 0 ? meet : null, mirror: mir } } : { clip: { n: 'stance', t: this.idle, mirror: mir }, bat: { t: 0.1, ball: null, mirror: mir }, other: P0.b };
      b.b.vx = b.b.vz = 0;
    }
    if (Y) for (const { p, l } of this.runs) this.runner(p, l, Y.how, dt); for (let i = 0; i < 3; i++) { const p = this.on[i]; if (p && !this.runs.some(r => r.p === p)) { p.sc = { mood: 'ready', squat: 0.2, other: O0 }; p.look(0, 0, dt, 5); this.halt(p, dt); } }
    // ------------------------------------------------ everybody drawn
    const S = this.view.sun.target.position, R = 22; if (C) { /* never between the player and the ball */ const hide = this.hideCatcher || Math.hypot(cam.position.x - C.b.x, cam.position.z - C.b.z) < 3.4; C.a.mesh.visible = !hide; C.wear.catch?.show(!hide && C.job === 'catch'); } this.blobs.begin(); const w = this.worn(); for (const t of this.men) for (const p of t) if (p?.on && p.a.mesh.visible) { p.draw(dt, this.P, w); const h = p.a.rig.p, near = Math.hypot(p.b.x - S.x, p.b.z - S.z) < R; p.a.mesh.castShadow = near; this.blobs.add(h[0], p.b.y, h[2], 0.95); }
    this.move(m, dt, time); if (this.hideBall && !Y) B.group.visible = false; if (B.group.visible && B.y < 30) { const s = lerp(0.16, 0.9, sat(B.y / 14)) * Math.max(1, B.mesh.scale.x * 0.55); this.blobs.add(B.x, lift(this.P, w, B.x, B.z), B.z, s); } this.blobs.end(); if (this.drop) this.fall(dt); this.puffs.tick(dt, this.view.canvas.height * (this.view.q / this.view.room)); void cam; void time.calm;
  }
  private fall(dt: number) { const d = this.drop!; if (d.w === 0) return; d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotateOnWorldAxis(d.ax, d.w * dt); if (d.m.position.y < 0.04) { d.m.position.y = 0.04; if (d.v.y < -1.2) { d.v.multiplyScalar(0.45); d.v.y *= -0.7; d.w *= 0.5; } else { d.w = 0; V.set(0, 1, 0).applyQuaternion(d.m.quaternion); V.y = 0; if (V.lengthSq() < 0.01) V.set(1, 0, 0); d.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.normalize()); } } }
  /** where the ball is */
  private move(m: Match, dt: number, time: { wind: number; flying: number }) {
    const B = this.ball, Y = this.play, p = this.pitch, cam = this.view.cam; B.group.visible = true; B.turn = 0;
    if (Y && this.F) {
      const h = this.held(), o = O; if (h) { h.hand(false, V); B.streak = Math.max(0, B.streak - dt * 6); B.put(V.x, V.y, V.z, cam, dt); this.note(1, () => this.onCatch(0.6)); return; } const toss = Y.how === 'homer' || Y.how === 'foul' || this.t < Y.t ? null : Y.tosses.find(q => q.by !== q.get && this.t >= q.t0 && this.t < q.t1);
      if (toss) { this.flying(toss, o); this.note(2 + Y.tosses.indexOf(toss), () => B.cut()); B.streak = 0.7; B.tint = '#ffffff'; B.put(o.x, o.y, o.z, cam, dt); B.turn = 30; return; }
      const t = Math.min(this.t, this.F.n / 60 - 0.02), k = Math.exp(-this.t * 9); ballAt(this.F, t, o); B.turn = 25; B.put(o.x + this.hx * k, Math.max(0.037, o.y + this.hy * k), o.z + this.hz * k, cam, dt); if (t > this.F.land + 0.05) B.streak = Math.max(0.15, B.streak - dt * 1.4); if (t >= this.F.land) this.note(8, () => this.onLand(o.x, o.y, o.z, 1)); if (this.F.wall && t >= this.F.wall) this.note(9, () => this.onLand(o.x, o.y, o.z, 2)); return;
    }
    if (p && time.flying >= 0) { /* on its way, and on into the glove if nobody hits it */ const u = time.flying / p.T, end = 1 + 1.12 / -p.rz; path(p, Math.min(u, end), O); const k = Math.exp(-time.flying * 13); if (!this.met) { this.met = 1; B.cut(); } B.streak = smooth(u * 5); B.turn = p.id === 'knuckle' ? 2 : 38; if (u >= end) { this.note(1, () => this.onCatch(sat(p.mph / 95))); B.streak = Math.max(0, 1 - (time.flying - end * p.T) * 6); B.turn = 0; } B.put(O.x + this.hx * k, O.y + this.hy * k, O.z + this.hz * k, cam, dt); return; }
    const P0 = this.field[0]; P0.hand(!P0.m.arm.left, V); if (p) { this.hx = V.x - p.rx; this.hy = V.y - p.ry; this.hz = V.z - p.rz; } this.hits = []; B.streak = 0; B.put(V.x, V.y, V.z, cam, dt); void m;
  }
  private note(k: number, f: () => void) { if (!this.hits.includes(k)) { this.hits.push(k); f(); } }
  private flying(q: Toss, o: { x: number; y: number; z: number }) { const k = sat((this.t - q.t0) / (q.t1 - q.t0)), T = q.t1 - q.t0, by = this.field[q.by]; const fx = by ? by.b.x : q.from[0], fz = by ? by.b.z : q.from[2]; o.x = lerp(fx, q.to[0], k); o.z = lerp(fz, q.to[2], k); o.y = lerp(1.75, q.to[1], k) + 4.4 * T * T * 0.55 * k * (1 - k) * 2; }
  get flight() { return this.F; } get since() { return this.t; }
}
const O0 = { x: 0, y: 1, z: 0 };
