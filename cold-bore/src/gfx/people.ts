import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'; import { G, getBin, getJson, pack2d } from './core'; import { LIGHT, TBN } from './glsl'; import type { World } from './world';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L', 'R'].flatMap(s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger1', 'Finger11', 'Thigh', 'Calf', 'Foot', 'Toe0'].map(b => `${s}_${b}`))];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<string, number>;
interface Clip { n: number; v: number; q: Int16Array; p: Int16Array; dur: number }
export const CLIPS: Record<string, Clip> = {}; const NB = BONES.length;
export async function loadAnims() { if (CLIPS.idle) return; await Promise.all(['a', 'b', 'c'].map(async k => { const [j, b] = await Promise.all([getJson(`people/anim_${k}.json`), getBin(`people/anim_${k}.bin`)]); for (const [n, c] of Object.entries<any>(j.clips)) CLIPS[n] = { n: c.n, v: c.v, q: new Int16Array(b, c.o, c.n * NB * 4), p: new Int16Array(b, c.o + c.n * NB * 8, c.n * 3), dur: (c.n - 1) / 15 }; })); }

// ------------------------------------------------------------------ materials
const PVS = (skin: boolean) => `${skin ? '#include <skinning_pars_vertex>' : ''}
out vec3 vW, vN; out vec2 vUv; out float vY; void main() { vUv = uv; vec3 objectNormal = normal; vec3 transformed = position; vY = position.y; ${skin ? '\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n' : ''} vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PFS = (kind: 'body' | 'gun') => LIGHT + TBN + `
uniform sampler2D tC, tN${kind === 'gun' ? ', tR' : ''}; uniform vec3 uUp, uDn, uTint; uniform float uSun, uHeat, uNear; uniform vec4 uCloth; in vec3 vW, vN; in vec2 vUv; in float vY; layout(location = 0) out vec4 o;
void main() { vec4 c = texture(tC, vUv); ${kind === 'body' ? 'if (c.a < .45) discard;' : ''} vec3 n = texture(tN, vUv).rgb; vec3 base = c.rgb * uTint, V = normalize(cameraPosition - vW), Ng = normalize(vN); if (!gl_FrontFacing) Ng = -Ng; vec3 N = bump(Ng, vW, vec2(vUv.x, -vUv.y), n.rg, 1.);
  ${kind === 'body' ? `float rough = clamp(n.b, .28, 1.); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float sat = (mx - mn) / (mx + .02); float skin = smoothstep(.12, .3, c.r) * smoothstep(1.12, 1.4, c.r / (c.g + .01)) * smoothstep(1.02, 1.25, c.g / (c.b + .01)) * step(.5, vUv.x) ; float metal = 0.;
  if (vUv.x < .5 && uCloth.w > 0.) { float l = dot(c.rgb, vec3(.33)); float sk = smoothstep(.1, .25, c.r) * smoothstep(1.35, 1.7, c.r / (c.b + .01)) * smoothstep(1.15, 1.3, c.r / (c.g + .01)); base = mix(base, uCloth.rgb * (l * 1.6 + .02), uCloth.w * (1. - sk)); }
  if (vUv.x >= .5 && uCloth.w > 0. && !(vUv.x < .755 && vUv.y < .37)) base = mix(base, uCloth.rgb * (dot(c.rgb, vec3(.33)) * 1.6 + .02), uCloth.w * (1. - smoothstep(.12, .3, sat)));
  base = mix(vec3(dot(base, vec3(.3, .6, .1))), base, .86);` : 'vec3 rm = texture(tR, vUv).rgb; float rough = clamp(rm.g, .12, 1.), metal = rm.b, skin = 0.;'}
  float up = N.y * .5 + .5; vec3 amb = mix(uDn, uUp, up); float nl = dot(N, uSunDir); float sh = uSun > .01 ? uSun * ${kind === 'gun' ? '1.' : 'charShadow(vW + Ng * .03)'} : 0.;
  vec3 wrap = mix(vec3(max(nl, 0.)), pow(vec3(clamp((nl + .35) / 1.35, 0., 1.)), vec3(1.2, 1.9, 2.3)), skin); vec3 dif = amb + uSunCol * wrap * sh + flashLight(vW, N); float ao = ${kind === 'body' ? 'mix(.62, 1., clamp(dot(N, Ng) * 1.4 - .3, 0., 1.))' : '1.'}; vec3 f0 = mix(vec3(skin > .5 ? .035 : .04), base, metal); vec3 col = base * (1. - metal * .9) * dif * ao;
  float la = dot(uUp + uDn, vec3(.17)), occ = clamp(la / max(.02, dot(uSkyAmb, vec3(.33))) * 1.5, 0., 1.); col += envSpec(N, V, rough, f0) * occ * ao * ${kind === 'body' ? '.7' : '1.'} + sunSpec(N, V, rough, f0) * uSunCol * sh; ${kind === 'body' ? 'col += base * uUp * pow(1. - max(dot(N, V), 0.), 4.) * .5; /* a thin edge of sky light, stronger at night, so figures stand off the dark */ if (uNear < .5) col += uSkyAmb * pow(1. - max(dot(N, V), 0.), 2.) * (.05 + uMoon * .32) * (.4 + .6 * up);' : ''}
  if (uHeat > .0) col = mix(col, vec3(3.2, 2.9, 2.6) * (.55 + .45 * max(dot(N, V), 0.)), uHeat); o = vec4(uNear > .5 ? col : fog(col, vW, cameraPosition), 1.); }`;
export function bodyMat(c: T.Texture, n: T.Texture) { return new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PVS(true), fragmentShader: PFS('body'), side: T.DoubleSide, uniforms: { ...G, tC: { value: c }, tN: { value: n }, uUp: { value: V(1, 1, 1) }, uDn: { value: V(.5, .5, .5) }, uTint: { value: V(1, 1, 1) }, uSun: { value: 1 }, uHeat: { value: 0 }, uNear: { value: 0 }, uCloth: { value: new T.Vector4(0, 0, 0, 0) } } }); }
export function gunMat(c: T.Texture, n: T.Texture, r: T.Texture) { return new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: PVS(false), fragmentShader: PFS('gun'), uniforms: { ...G, tC: { value: c }, tN: { value: n }, tR: { value: r }, uUp: { value: V(1, 1, 1) }, uDn: { value: V(.5, .5, .5) }, uTint: { value: V(1, 1, 1) }, uSun: { value: 1 }, uHeat: { value: 0 }, uNear: { value: 0 }, uCloth: { value: new T.Vector4(0, 0, 0, 0) } } }); }

// ------------------------------------------------------------------ loading
interface Src { root: T.Object3D; c: T.Texture; n: T.Texture; hip: number }
const cache = new Map<string, Promise<Src>>(); const GL = new GLTFLoader();
export function loadPerson(name: string) { let p = cache.get(name); if (!p) { p = (async () => { const [b, c, n] = await Promise.all([getBin(`people/${name}.glb`), pack2d(`people/${name}_c`, { srgb: true, aniso: 4 }), pack2d(`people/${name}_n`, { aniso: 2 })]); const g = await GL.parseAsync(b, ''); return { root: g.scene, c, n, hip: .9 }; })(); cache.set(name, p); } return p; }
export function dropPeople(keep: Set<string> = new Set()) { for (const [k, p] of cache) if (!keep.has(k)) { cache.delete(k); void p.then(s => { s.c.dispose(); s.n.dispose(); s.root.traverse(o => { if ((o as T.Mesh).isMesh) (o as T.Mesh).geometry.dispose(); }); }); } }

const FIX = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); const qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), va = V(), vb = V(), vc = V(), vd = V(), ve = V(), m4 = new T.Matrix4();
export interface Play { clip: string; t: number; rate?: number }
/** An animated person. Faces +Z at yaw 0. */
export class Person {
  root = new T.Group(); bones: T.Bone[] = []; meshes: T.SkinnedMesh[] = []; mat: T.ShaderMaterial; armature!: T.Object3D; private aq = new T.Quaternion(); private ai = new T.Matrix4(); cur: Play = { clip: 'idle', t: 0 }; prev: Play | null = null; mix = 1; mixT = .25; lod = 0; readonly name: string; private lt = 9; private sunT = 1; drop = 0; rag: Ragdoll | null = null; hidden = false; private skip = 0; far = false;
  static async make(name: string) { await loadAnims(); return new Person(name, await loadPerson(name)); }
  constructor(name: string, s: Src) {
    this.name = name; const r = clone(s.root); this.mat = bodyMat(s.c, s.n); r.traverse(o => { const m = o as T.SkinnedMesh; if (m.isSkinnedMesh) { m.material = this.mat; m.frustumCulled = false; m.layers.enable(2); this.meshes[+m.name.slice(-1)] = m; } if ((o as T.Bone).isBone) { const i = BI[o.name.replace('Bip01_', '')]; if (i !== undefined) this.bones[i] = o as T.Bone; } });
    this.armature = this.bones[0].parent!; r.updateMatrixWorld(true); this.aq.copy(this.armature.getWorldQuaternion(new T.Quaternion())).invert(); this.ai.copy(this.armature.matrixWorld).invert(); this.root.add(r); this.setLod(0);
  }
  setLod(l: number) { this.lod = l; this.meshes.forEach((m, i) => { m.visible = i === l && !this.hidden; }); }
  play(clip: string, fade = .25, rate = 1, t?: number) { if (!CLIPS[clip]) clip = clip.startsWith('f_') ? 'f_idle' : 'idle'; if (this.cur.clip === clip) { this.cur.rate = rate; return; } this.prev = this.cur; this.cur = { clip, t: t ?? 0, rate }; this.mix = 0; this.mixT = Math.max(.01, fade); }
  private sample(p: Play, w: number) { // blend a clip in with weight w
    const c = CLIPS[p.clip], f = T.MathUtils.euclideanModulo(p.t, c.dur) * 15, i = Math.min(c.n - 1, Math.floor(f)), j = Math.min(c.n - 1, i + 1), k = f - i, q = c.q, S = 1 / 32767;
    for (let b = 0; b < NB; b++) { const bo = this.bones[b]; if (!bo) continue; const o = (i * NB + b) * 4, e = (j * NB + b) * 4; qa.set(q[o] * S, q[o + 1] * S, q[o + 2] * S, q[o + 3] * S).slerp(qb.set(q[e] * S, q[e + 1] * S, q[e + 2] * S, q[e + 3] * S), k); if (b === 0) qa.premultiply(FIX).premultiply(this.aq); if (w >= 1) bo.quaternion.copy(qa); else bo.quaternion.slerp(qa, w); }
    va.set(c.p[i * 3], c.p[i * 3 + 2], -c.p[i * 3 + 1]).lerp(vb.set(c.p[j * 3], c.p[j * 3 + 2], -c.p[j * 3 + 1]), k).multiplyScalar(1 / 8000).applyMatrix4(this.ai); if (w >= 1) this.bones[0].position.copy(va); else this.bones[0].position.lerp(va, w);
  }
  /** Advance and pose. `after` may adjust bones (aiming, crouching) before matrices settle. */
  update(dt: number, after?: (p: Person) => void) { if (this.rag) { this.rag.step(dt); return; } this.cur.t += dt * (this.cur.rate ?? 1); if (this.prev) { this.prev.t += dt * (this.prev.rate ?? 1); this.mix += dt / this.mixT; if (this.mix >= 1) this.prev = null; } if (this.far && (this.skip = (this.skip + 1) % 3)) return; if (this.prev) { this.sample(this.prev, 1); const m = this.mix; this.sample(this.cur, m * m * (3 - 2 * m)); } else this.sample(this.cur, 1); if (after) { this.root.updateMatrixWorld(true); after(this); } }
  /** Pick up the light where they stand. sunAt returns 0..1. */
  light(w: World | null, dt: number, sunAt?: (p: T.Vector3) => number, now = false) { if (!w) return; this.lt += dt; const u = this.mat.uniforms; if (this.lt > .22 || now) { this.lt = Math.random() * .05; va.copy(this.root.position); va.y += 1.1; w.ambient(va, vb, vc); if (now) { u.uUp.value.copy(vb); u.uDn.value.copy(vc); } else { u.uUp.value.lerp(vb, .5); u.uDn.value.lerp(vc, .5); } if (sunAt) this.sunT = sunAt(va); if (now) u.uSun.value = this.sunT; } u.uSun.value += (this.sunT - u.uSun.value) * Math.min(1, dt * 9); }
  bone(n: string) { return this.bones[BI[n]]; }
  pos(n: string, out = V()) { return out.setFromMatrixPosition(this.bone(n).matrixWorld); }
  /** Turn a bone so that world direction `from` becomes `to`. */
  turn(b: T.Object3D, from: T.Vector3, to: T.Vector3) { qa.setFromUnitVectors(vd.copy(from).normalize(), ve.copy(to).normalize()); this.spin(b, qa); }
  spin(b: T.Object3D, q: T.Quaternion) { b.getWorldQuaternion(qb).premultiply(q); b.parent!.getWorldQuaternion(qc).invert(); b.quaternion.copy(qc.multiply(qb)); b.updateWorldMatrix(false, true); }
  setWorldQ(b: T.Object3D, q: T.Quaternion) { b.parent!.getWorldQuaternion(qc).invert(); b.quaternion.copy(qc.multiply(q)); b.updateWorldMatrix(false, true); }
  /** Two-bone reach: arm or leg to a world point, bending towards `pole`. */
  reach(up: string, mid: string, end: string, to: T.Vector3, pole: T.Vector3) { const U = this.bone(up), F = this.bone(mid), E = this.bone(end), a = V().setFromMatrixPosition(U.matrixWorld), f = V().setFromMatrixPosition(F.matrixWorld), e = V().setFromMatrixPosition(E.matrixWorld), l1 = a.distanceTo(f), l2 = f.distanceTo(e), d = to.clone().sub(a), D = Math.min(Math.max(d.length(), .05), (l1 + l2) * .998); d.normalize(); const ca = T.MathUtils.clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), pl = pole.clone().addScaledVector(d, -pole.dot(d)); if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1); pl.normalize(); const el = a.clone().addScaledVector(d, l1 * ca).addScaledVector(pl, l1 * Math.sqrt(Math.max(0, 1 - ca * ca))); this.turn(U, f.clone().sub(a), el.clone().sub(a)); f.setFromMatrixPosition(F.matrixWorld); e.setFromMatrixPosition(E.matrixWorld); const tgt = a.clone().addScaledVector(d, D); this.turn(F, e.sub(f), tgt.sub(f)); }
  /** Orient a hand: x along the fingers, z out of the back... set by basis. */
  hand(s: 'L' | 'R', fingers: T.Vector3, palm: T.Vector3) { const X = fingers.clone().normalize(), Y = palm.clone().addScaledVector(X, -palm.dot(X)).normalize().negate(), Z = X.clone().cross(Y); m4.makeBasis(X, Y, Z); this.setWorldQ(this.bone(s + '_Hand'), new T.Quaternion().setFromRotationMatrix(m4)); }
  curl(s: 'L' | 'R', a: number, b: number, thumb = .3) { this.bone(s + '_Finger1').quaternion.setFromAxisAngle(va.set(0, 0, 1), -a); this.bone(s + '_Finger11').quaternion.setFromAxisAngle(va, -b); const t = this.bone(s + '_Finger0'); t.quaternion.premultiply(qa.setFromAxisAngle(va.set(0, 0, 1), -thumb)); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.meshes.forEach(m => m.skeleton.dispose()); }
}

/** Verlet ragdoll driven from the pose at the moment of the hit. */
const RP = ['Pelvis', 'Spine2', 'Head', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'] as const;
const RL: [number, number, number][] = [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 6, 1], [3, 6, 1], [3, 4, 1], [4, 5, 1], [6, 7, 1], [7, 8, 1], [0, 9, 1], [0, 12, 1], [9, 12, 1], [9, 10, 1], [10, 11, 1], [12, 13, 1], [13, 14, 1], [9, 3, .6], [12, 6, .6], [9, 6, .5], [12, 3, .5], [0, 2, .35], [3, 2, .4], [6, 2, .4]];
export class Ragdoll {
  p: T.Vector3[]; o: T.Vector3[]; L: number[]; private rest: { b: T.Object3D; q: T.Quaternion; d: T.Vector3 }[] = []; private pq0: T.Quaternion; private f0: T.Matrix4; t = 0; asleep = false;
  constructor(public who: Person, push: T.Vector3, at: number, private ground: (x: number, y: number, z: number) => number, vel = V()) {
    who.root.updateMatrixWorld(true); this.p = RP.map(n => who.pos(n)); this.o = this.p.map((p, i) => p.clone().addScaledVector(vel, -1 / 60).addScaledVector(push, -(i === at ? 1 : .28) / 60).add(V((Math.random() - .5) * .006, 0, (Math.random() - .5) * .006))); this.L = RL.map(([a, b]) => this.p[a].distanceTo(this.p[b]));
    const seg = (b: string, i: number, j: number) => { const bo = who.bone(b); this.rest.push({ b: bo, q: bo.getWorldQuaternion(new T.Quaternion()), d: this.p[j].clone().sub(this.p[i]).normalize() }); };
    seg('L_UpperArm', 3, 4); seg('L_Forearm', 4, 5); seg('R_UpperArm', 6, 7); seg('R_Forearm', 7, 8); seg('L_Thigh', 9, 10); seg('L_Calf', 10, 11); seg('R_Thigh', 12, 13); seg('R_Calf', 13, 14); seg('Neck', 1, 2); this.pq0 = who.bone('Pelvis').getWorldQuaternion(new T.Quaternion()); this.f0 = this.frame(new T.Matrix4());
    who.rag = this;
  }
  private frame(m: T.Matrix4) { const p = this.p, y = va.copy(p[1]).sub(p[0]).normalize().clone(), x = vb.copy(p[9]).sub(p[12]).add(vc.copy(p[3]).sub(p[6])).normalize().clone(), z = x.clone().cross(y).normalize(); x.crossVectors(y, z); return m.makeBasis(x, y, z); }
  step(dt: number) {
    if (this.asleep) return; this.t += dt; let mv = 0; const n = Math.min(3, Math.max(1, Math.round(dt * 60)));
    for (let s = 0; s < n; s++) { this.p.forEach((p, i) => { va.copy(p).sub(this.o[i]).multiplyScalar(.985); this.o[i].copy(p); p.add(va); p.y -= 9.8 / 3600; mv += va.lengthSq(); });
      for (let k = 0; k < 7; k++) { RL.forEach(([a, b, w], i) => { const A = this.p[a], B = this.p[b]; va.copy(B).sub(A); const d = va.length() || 1e-3, soft = w < 1, e = (d - this.L[i]) / d; if (soft && d > this.L[i] * .72 && d < this.L[i] * 1.03) return; va.multiplyScalar(e * .5 * (soft ? .35 : 1)); A.add(va); B.sub(va); }); if (k % 3 === 0) this.p.forEach((p, i) => { const g = this.ground(p.x, p.y + .5, p.z) + (i === 2 ? .11 : i < 2 ? .13 : .06); if (p.y < g) { p.y = g; this.o[i].x += (p.x - this.o[i].x) * .45; this.o[i].z += (p.z - this.o[i].z) * .45; this.o[i].y = p.y; } }); } }
    const w = this.who, r = w.root; m4.copy(this.f0).invert(); const R = this.frame(new T.Matrix4()).multiply(m4); const q = new T.Quaternion().setFromRotationMatrix(R).multiply(this.pq0); w.setWorldQ(w.bone('Pelvis'), q); const pe = w.bone('Pelvis'); pe.position.copy(pe.parent!.worldToLocal(va.copy(this.p[0]))); r.updateMatrixWorld(true);
    const dq = new T.Quaternion().setFromRotationMatrix(R); const J = [[3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14], [1, 2]]; this.rest.forEach((s, i) => { const d0 = s.d.clone().applyQuaternion(dq), d1 = this.p[J[i][1]].clone().sub(this.p[J[i][0]]).normalize(); w.setWorldQ(s.b, new T.Quaternion().setFromUnitVectors(d0, d1).multiply(dq).multiply(s.q)); }); if (this.t > 5 || (this.t > 1.5 && mv < 2e-6)) this.asleep = true;
  }
}
