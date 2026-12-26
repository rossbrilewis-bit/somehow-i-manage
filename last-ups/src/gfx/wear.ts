// What somebody is wearing and holding, stuck to their bones each picture: cap or helmet, glove, bat, mask.
import * as THREE from 'three';
import type { Animator } from '../anim/player';
import { J } from '../anim/pose';
import type { Bat } from '../sim/swing';
import type { Athlete } from './athlete';
import { batMesh, cap, glove, GRIP, helmet, mask } from './gear3d';
export type Job = 'bat' | 'pitch' | 'field' | 'catch' | 'run' | 'free';
const Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** a lot of hair needs a bigger cap */ const HAIR: Record<string, number> = { dre: 1.17 }, TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.1);
export class Wear {
  group = new THREE.Group(); private hat: THREE.Mesh; private mitt: THREE.Mesh | null = null; private stick: THREE.Mesh | null = null; private own: THREE.Mesh[] = [];
  constructor(public a: Athlete, k: { cap: string; trim: string }, public job: Job, b: Bat | null, public left = false) {
    this.hat = job === 'bat' || job === 'run' ? helmet(k.cap, k.trim, 1, left) : job === 'catch' ? mask(k.cap) : cap(k.cap, k.trim); this.add(this.hat); if (job === 'pitch' || job === 'field' || job === 'catch') this.add((this.mitt = glove(job === 'catch' ? '#5b3420' : '#8a5529', job === 'catch'))); if (b) this.add((this.stick = batMesh(b)));
  }
  private add(m: THREE.Mesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.own.push(m); this.group.add(m); }
  put(an: Animator) {
    const { g, p } = this.a.rig, at = (m: THREE.Mesh, j: number, x: number, y: number, z: number) => { Q.set(g[j * 4], g[j * 4 + 1], g[j * 4 + 2], g[j * 4 + 3]); m.quaternion.copy(Q); A.set(x, y, z).applyQuaternion(Q); m.position.set(p[j * 3] + A.x, p[j * 3 + 1] + A.y, p[j * 3 + 2] + A.z); };
    const big = HAIR[this.a.id] ?? 1; at(this.hat, J.Head, 0, 0.128 + (big - 1) * 0.02, 0.006); this.hat.quaternion.multiply(TILT); this.hat.scale.setScalar(big); if (this.mitt) { const l = !this.left; at(this.mitt, l ? J.LHand : J.RHand, 0, 0, 0); this.mitt.scale.x = Math.abs(this.mitt.scale.x) * (l ? 1 : -1); }
    if (this.stick) { B.set(an.tip[0], an.tip[1], an.tip[2]).normalize(); this.stick.quaternion.setFromUnitVectors(Y, B); this.stick.position.set(an.at[0] - B.x * GRIP, an.at[1] - B.y * GRIP, an.at[2] - B.z * GRIP); }
  }
  show(on: boolean) { this.group.visible = on; }
  dispose() { this.group.removeFromParent(); for (const m of this.own) m.geometry.dispose(); }
}
