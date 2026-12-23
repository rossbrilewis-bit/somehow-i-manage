import * as T from 'three'; import { Soldier } from '../gfx/soldier'; import { Ragdoll } from '../gfx/people'; import { G } from '../gfx/core'; import type { Actor } from '../sim/match'; import type { Stage } from './stage';
const LOOKS = ['Military_Male_01', 'Military_Male_03', 'Military_Male_04']; const TINT: [number, number, number, number][] = [[.24, .20, .13, .85], [.10, .115, .14, .85]], FFA: [number, number, number, number][] = [[.24, .20, .13, .85], [.10, .115, .14, .85], [.13, .17, .10, .85], [.30, .27, .22, .8], [.16, .10, .08, .85], [.07, .10, .16, .85]];
const c = new T.Vector3(), fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere();
/** The drawn body of one actor. */
export class Body { s!: Soldier; private acc = 0; private gun = ''; private shown = false; dead = false; steps = 0; private lx = 0; private lz = 0; private n: number; private gv = new T.Vector3(); private gt = 0;
  constructor(public a: Actor) { this.n = a.id; }
  static async make(a: Actor, st: Stage, ffa: boolean) { const b = new Body(a); b.s = await Soldier.make(LOOKS[a.look % 3], a.w.id); b.gun = a.w.id; b.s.gun.silence(a.sup); b.s.p.mat.uniforms.uCloth.value.set(...(ffa ? FFA[a.id % 6] : TINT[a.team])); b.s.add(st.view.scene); return b; }
  die(st: Stage, dir: number[], part: string, head: number) { const p = this.s.p; this.dead = true; p.mix = 1; p.prev = null; const at = part === 'head' ? 2 : part === 'chest' ? 1 : 9; const P = st.phys; new Ragdoll(p, new T.Vector3(dir[0], Math.max(-.2, dir[1]) + .1, dir[2]).multiplyScalar(head), at, (x, y, z) => { const f = P.floor(x, y, z, 30); return f < -1e8 ? -99 : f; }, new T.Vector3(this.a.v.x, 0, this.a.v.z)); this.gt = 0; this.gv.set(dir[0] * .6, 1.2, dir[2] * .6); }
  rise() { this.dead = false; this.s.p.rag = null; this.s.p.cur = { clip: 'idle', t: Math.random() * 3 }; this.s.p.prev = null; (this.s as any).first = true; this.s.gunRoot.visible = true; }
  update(dt: number, st: Stage, zoom: number, frame: number, self = false) {
    const a = this.a, s = this.s, p = s.p; if (self && !this.dead) { s.show(false); return; } const cam = st.view.cam; c.set(a.p.x, a.p.y + .9, a.p.z); sph.set(this.dead ? p.root.position : c, 2.4); const vis = fr.intersectsSphere(sph), d = cam.position.distanceTo(c), e = d / zoom; this.acc += dt;
    const near = d < 12; if (!vis && !near) { if (this.shown) { s.show(false); this.shown = false; } if (!this.dead) return; } if (vis && !this.shown || self) { s.show(true); this.shown = true; p.setLod(p.lod); this.acc = Math.max(this.acc, .02); }
    const L = e < 14 ? 0 : e < 38 ? 1 : 2; if (p.lod !== L) p.setLod(L); const ev = e < 26 ? 1 : e < 55 ? 2 : 3; if (ev > 1 && (frame + this.n) % ev && !this.dead) { if (Math.hypot(a.v.x, a.v.z) > .1) p.root.position.set(a.p.x, a.p.y, a.p.z); return; } const h = Math.min(.12, this.acc); this.acc = 0;
    if (this.dead) { p.rag?.step(h); const g = s.gunRoot; if (this.gt < 2) { this.gt += h; this.gv.y -= 9.8 * h; g.position.addScaledVector(this.gv, h); const f = st.phys.floor(g.position.x, g.position.y + .4, g.position.z, 6) + .05; if (g.position.y < f) { g.position.y = f; this.gv.set(0, 0, 0); g.rotation.set(0, g.rotation.y, 1.45); this.gt = 9; } else g.rotateZ(h * 2.4); } } else { s.kick = Math.max(s.kick, a.kick > .9 ? 1 : 0); s.bolt = a.bolt > 0 ? 1 - a.bolt / a.w.bolt : 0; s.reload = a.reload > 0 ? 1 - a.reload / a.w.reload : 0; s.update(h, { x: a.p.x, y: a.p.y, z: a.p.z, yaw: a.yaw, pitch: a.pitch, vx: a.v.x, vz: a.v.z, stance: a.climbing ? 'climb' : a.stance, aim: a.aim > .3 ? 1 : 0, climb: a.climb, air: a.air }); }
    s.light(st.world, h, q => st.phys.sun(q, G.uSunDir.value));
  }
  /** Footfalls for the sound of others. */
  walked() { const a = this.a, d = Math.hypot(a.p.x - this.lx, a.p.z - this.lz); this.lx = a.p.x; this.lz = a.p.z; if (d < 2 && !a.air) this.steps += d; if (this.steps > (a.moving > 4.5 ? 2.1 : 1.55)) { this.steps = 0; return a.moving > 1; } return false; }
  dispose() { this.s.dispose(); }
}
export function cull(cam: T.PerspectiveCamera) { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); }
