import * as T from 'three'; import { Person } from './people'; import { Gun, holdGun } from './guns';
/** First-person view model: the soldier's own arms, holding the real gun mesh. Everything is parented to the camera. */
export class Arms {
  root = new T.Group(); who!: Person; gun!: Gun; private hold = new T.Group(); base = new T.Vector3(.115, -.150, -.29); off = new T.Vector3(); rot = new T.Vector3();
  static async make(soldier: string, gun: string) { const a = new Arms(); a.who = await Person.make(soldier); a.gun = await Gun.make(gun); a.init(); return a; }
  private init() {
    const p = this.who; p.root.position.set(0, -1.60, .12); p.root.rotation.y = Math.PI; this.root.add(p.root, this.hold); this.hold.add(this.gun.root); p.setLod(0); const m = p.meshes[0]; p.meshes[1].visible = p.meshes[2].visible = false; const g = (m.geometry = m.geometry.clone()), ix = g.index!.array, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ok = m.skeleton.bones.map(b => /Forearm|Hand|Finger|UpperArm/.test(b.name)), out: number[] = []; const w = (v: number) => { let t = 0; for (let k = 0; k < 4; k++) if (ok[si.getComponent(v, k)]) t += sw.getComponent(v, k); return t > .5; }; for (let i = 0; i < ix.length; i += 3) if (w(ix[i]) && w(ix[i + 1]) && w(ix[i + 2])) out.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(out);
    p.mat.uniforms.uCloth.value.set(.20, .185, .135, .8); this.setNear(this.who.mat, p.meshes[0]); for (const q of Object.values(this.gun.parts)) this.setNear(this.gun.mat, q);
  }
  private setNear(m: T.ShaderMaterial, o: T.Mesh) { m.uniforms.uNear.value = 1; o.layers.set(0); o.renderOrder = 10; o.onBeforeRender = r => { r.getContext().depthRange(0, .02); }; o.onAfterRender = r => { r.getContext().depthRange(0, 1); }; }
  private rack = new Map<string, Gun>();
  /** Get every gun ready so that changing over never waits. */
  async carry(l: string[]) { for (const k of l) if (this.gun.id !== k && !this.rack.has(k)) this.rack.set(k, await Gun.make(k)); this.rack.set(this.gun.id, this.gun); for (const k of [...this.rack.keys()]) if (!l.includes(k)) this.rack.delete(k); this.use(l[0]); }
  use(k: string) { const g = this.rack.get(k); if (!g || g === this.gun) return; this.hold.remove(this.gun.root); this.gun = g; this.hold.add(g.root); for (const q of Object.values(g.parts)) this.setNear(g.mat, q); }
  async setGun(k: string) { this.hold.remove(this.gun.root); this.gun = await Gun.make(k); this.hold.add(this.gun.root); for (const q of Object.values(this.gun.parts)) this.setNear(this.gun.mat, q); }
  pose(left = 1, right?: T.Vector3) { this.base.fromArray(this.gun.shape.fp); this.hold.position.copy(this.base).add(this.off); this.hold.rotation.set(this.rot.x, this.rot.y, this.rot.z); this.root.updateWorldMatrix(true, true); this.who.cur = { clip: 'idle', t: .1 }; this.who.update(0); this.root.updateMatrixWorld(true); holdGun(this.who, this.gun, left, right); }
}
