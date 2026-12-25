// A small modelling kit. Everything in the game is built from these pieces into one mesh per thing, with colours, glow and (for figures) moving parts baked in.
import * as THREE from 'three';
export interface Opt { rx?: number; ry?: number; rz?: number; b?: number; g?: number; seg?: number; sx?: number; sy?: number; sz?: number; top?: number }
const C = new THREE.Color(), V = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Euler();
const cache = new Map<string, { p: number[]; n: number[] }>();
const flat = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; return { p: Array.from(q.attributes.position.array), n: Array.from(q.attributes.normal.array) }; };
/** a box whose edges are cut and softly lit */
function chamfer(w: number, h: number, d: number, b: number) {
  const p: number[] = [], n: number[] = [], H = [w / 2, h / 2, d / 2], I = H.map(x => Math.max(0, x - b)), at = (s: number[], ax: number) => [0, 1, 2].map(i => s[i] * (i === ax ? H[i] : I[i])), nm = (s: number[], ax: number) => [0, 1, 2].map(i => (i === ax ? s[i] : 0));
  const tri = (vs: [number[], number][]) => { const P = vs.map(([s, a]) => at(s, a)), u = [0, 1, 2].map(i => P[1][i] - P[0][i]), v = [0, 1, 2].map(i => P[2][i] - P[0][i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], mid = [0, 1, 2].map(i => P[0][i] + P[1][i] + P[2][i]), out = c[0] * mid[0] + c[1] * mid[1] + c[2] * mid[2] > 0 ? [0, 1, 2] : [0, 2, 1]; for (const k of out) { p.push(...P[k]); n.push(...nm(vs[k][0], vs[k][1])); } };
  const quad = (a: [number[], number], b: [number[], number], c: [number[], number], d: [number[], number]) => { tri([a, b, c]); tri([a, c, d]); };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const v = (a: number, b: number) => { const r = [0, 0, 0]; r[ax] = s; r[(ax + 1) % 3] = a; r[(ax + 2) % 3] = b; return r; }; quad([v(-1, -1), ax], [v(1, -1), ax], [v(1, 1), ax], [v(-1, 1), ax]); }
  if (b > 0) { for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const t of [-1, 1]) { const a = (ax + 1) % 3, c = (ax + 2) % 3, v = (e: number) => { const r = [0, 0, 0]; r[ax] = e; r[a] = s; r[c] = t; return r; }; quad([v(-1), a], [v(1), a], [v(1), c], [v(-1), c]); } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri([[[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]]); }
  return { p, n };
}
const unit = (key: string, make: () => { p: number[]; n: number[] }) => { let g = cache.get(key); if (!g) cache.set(key, (g = make())); return g; };
export interface Spin { kit: Kit; x: number; y: number; z: number; axis: 'x' | 'y' | 'z'; speed: number }
export class Kit {
  p: number[] = []; n: number[] = []; c: number[] = []; g: number[] = []; a: number[] = []; spins: Spin[] = []; /** chimneys and fires: where smoke rises */ smoke: [number, number, number][] = [];
  private part = [0, 0, 0, 0]; private M = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private m = new THREE.Matrix4(); private nm = new THREE.Matrix3();
  /** following pieces belong to this moving part, which turns about x, y, z */
  limb(id: number, x = 0, y = 0, z = 0) { V.set(x, y, z).applyMatrix4(this.M); this.part = [id, V.x, V.y, V.z]; return this; }
  at(x: number, y: number, z: number, ry = 0, s = 1, f?: () => void, sy = s) { this.stack.push(this.M.clone()); this.m.compose(V.set(x, y, z), new THREE.Quaternion().setFromEuler(E.set(0, ry, 0)), N.set(s, sy, s)); this.M.multiply(this.m); if (f) { f(); this.pop(); } return this; }
  tilt(x: number, y: number, z: number, rx: number, ry: number, rz: number, f: () => void) { this.stack.push(this.M.clone()); this.m.compose(V.set(x, y, z), new THREE.Quaternion().setFromEuler(E.set(rx, ry, rz)), N.set(1, 1, 1)); this.M.multiply(this.m); f(); this.pop(); return this; }
  pop() { this.M = this.stack.pop()!; return this; }
  put(g: { p: number[]; n: number[] }, x: number, y: number, z: number, w: number, h: number, d: number, col: number, o: Opt = {}) {
    this.m.compose(V.set(x, y, z), new THREE.Quaternion().setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), N.set(w * (o.sx ?? 1), h * (o.sy ?? 1), d * (o.sz ?? 1))).premultiply(this.M); this.nm.getNormalMatrix(this.m); C.set(col);
    for (let i = 0; i < g.p.length; i += 3) { V.set(g.p[i], g.p[i + 1], g.p[i + 2]).applyMatrix4(this.m); N.set(g.n[i], g.n[i + 1], g.n[i + 2]).applyMatrix3(this.nm).normalize(); this.p.push(V.x, V.y, V.z); this.n.push(N.x, N.y, N.z); this.c.push(C.r, C.g, C.b); this.g.push(o.g ?? 0); this.a.push(...this.part); } return this;
  }
  /** y is the bottom of boxes, cylinders and roofs */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, o: Opt = {}) { const b = o.b ?? Math.min(0.06, w * 0.18, h * 0.18, d * 0.18); return this.put(unit(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${b.toFixed(3)}`, () => chamfer(w, h, d, b)), x, y + h / 2, z, 1, 1, 1, col, o); }
  cyl(x: number, y: number, z: number, r: number, h: number, col: number, o: Opt = {}) { const s = o.seg ?? 12, t = o.top ?? 1; return this.put(unit(`c${s},${t.toFixed(3)}`, () => flat(new THREE.CylinderGeometry(t, 1, 1, s))), x, y + h / 2, z, r, h, r, col, o); }
  cone(x: number, y: number, z: number, r: number, h: number, col: number, o: Opt = {}) { return this.cyl(x, y, z, r, h, col, { ...o, top: o.top ?? 0.02 }); }
  /** a round rod between two points */
  rod(x: number, y: number, z: number, x2: number, y2: number, z2: number, r: number, col: number, o: Opt = {}) { const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(x2, y2, z2), d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q); const s = o.seg ?? 7, t = o.top ?? 1; return this.put(unit(`c${s},${t.toFixed(3)}`, () => flat(new THREE.CylinderGeometry(t, 1, 1, s))), (x + x2) / 2, (y + y2) / 2, (z + z2) / 2, r, l, r, col, { ...o, rx: e.x, ry: e.y, rz: e.z }); }
  ball(x: number, y: number, z: number, r: number, col: number, o: Opt = {}) { const s = o.seg ?? 12; return this.put(unit(`s${s}`, () => flat(new THREE.SphereGeometry(1, s, Math.max(5, Math.round(s * 0.7))))), x, y, z, r, r, r, col, o); }
  /** lumpy rock or bush */
  lump(x: number, y: number, z: number, r: number, col: number, o: Opt = {}) { return this.put(unit('i1', () => flat(new THREE.IcosahedronGeometry(1, 1))), x, y, z, r, r, r, col, o); }
  rock(x: number, y: number, z: number, r: number, col: number, o: Opt = {}) { return this.put(unit('d0', () => flat(new THREE.DodecahedronGeometry(1, 0))), x, y, z, r, r, r, col, o); }
  gem(x: number, y: number, z: number, r: number, h: number, col: number, o: Opt = {}) { return this.put(unit('o', () => flat(new THREE.OctahedronGeometry(1, 0))), x, y, z, r, h, r, col, o); }
  dome(x: number, y: number, z: number, r: number, col: number, o: Opt = {}) { const s = o.seg ?? 16; return this.put(unit(`h${s}`, () => flat(new THREE.SphereGeometry(1, s, 7, 0, 6.2832, 0, Math.PI / 2))), x, y, z, r, r, r, col, o); }
  ring(x: number, y: number, z: number, r: number, t: number, col: number, o: Opt = {}) { const k = (t / r).toFixed(3), s = o.seg ?? 20; return this.put(unit(`t${k},${s}`, () => flat(new THREE.TorusGeometry(1, t / r, 6, s).rotateX(Math.PI / 2))), x, y, z, r, r, r, col, o); }
  /** a pitched roof: ridge along z (or along x when turned) */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, col: number, o: Opt = {}) { return this.put(unit('g', () => { const p: number[] = [], n: number[] = [], t = (a: number[], b: number[], c: number[], m: number[]) => { p.push(...a, ...b, ...c); const l = Math.hypot(m[0], m[1], m[2]); for (let i = 0; i < 3; i++) n.push(m[0] / l, m[1] / l, m[2] / l); }, A = [-0.5, 0, 0.5], B = [0.5, 0, 0.5], T = [0, 1, 0.5], a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], u = [0, 1, -0.5]; t(A, B, T, [0, 0, 1]); t(b, a, u, [0, 0, -1]); t(B, b, u, [1, 0.5, 0]); t(B, u, T, [1, 0.5, 0]); t(a, A, T, [-1, 0.5, 0]); t(a, T, u, [-1, 0.5, 0]); t(A, a, b, [0, -1, 0]); t(A, b, B, [0, -1, 0]); return { p, n }; }), x, y, z, w, h, d, col, o); }
  /** a four-sided roof or tapering block; top is how much is left at the top */
  hip(x: number, y: number, z: number, w: number, h: number, d: number, col: number, o: Opt = {}) { const t = o.top ?? 0; return this.put(unit(`p${t.toFixed(2)}`, () => { const p: number[] = [], n: number[] = [], q = (a: number[], b: number[], c: number[], e: number[]) => { const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2]); if (u.lengthSq() < 1e-9) u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const m = u.cross(v).normalize(); for (const k of [a, b, c, a, c, e]) { p.push(...k); n.push(m.x, m.y, m.z); } }, k = 0.5, s = t * 0.5, B = [[-k, 0, k], [k, 0, k], [k, 0, -k], [-k, 0, -k]], T = [[-s, 1, s], [s, 1, s], [s, 1, -s], [-s, 1, -s]]; for (let i = 0; i < 4; i++) q(B[i], B[(i + 1) % 4], T[(i + 1) % 4], T[i]); if (t > 0) q(T[0], T[1], T[2], T[3]); q(B[3], B[2], B[1], B[0]); return { p, n }; }), x, y, z, w, h, d, col, o); }
  spin(x: number, y: number, z: number, axis: Spin['axis'], speed: number, f: (k: Kit) => void) { const kit = new Kit(); f(kit); V.set(x, y, z).applyMatrix4(this.M); this.spins.push({ kit, x: V.x, y: V.y, z: V.z, axis, speed }); return this; }
  puff(x: number, y: number, z: number) { V.set(x, y, z).applyMatrix4(this.M); this.smoke.push([V.x, V.y, V.z]); return this; }
  get tris() { return this.p.length / 9; }
  /** shade: darken towards the ground, as if light struggles to get there */
  geo(shade = 0.5, dark = 0.74) {
    const g = new THREE.BufferGeometry(), c = Float32Array.from(this.c); if (shade > 0) for (let i = 0; i < c.length; i += 3) { const y = this.p[i + 1], k = Math.min(1, Math.max(0, y / shade)), down = this.n[i + 1] < -0.5 ? 0.8 : 1, s = (dark + (1 - dark) * k * (2 - k)) * down; c[i] *= s; c[i + 1] *= s; c[i + 2] *= s; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.g, 1)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.a, 4)); g.computeBoundingSphere(); return g;
  }
}

// ------------------------------------------------------------------ materials
export const U = { time: { value: 0 }, night: { value: 0.6 } };
const glowIn = (s: { vertexShader: string; fragmentShader: string; uniforms: any }) => {
  s.uniforms.uNight = U.night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', 'vGlow = aGlow;\n#include <begin_vertex>');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight;');
};
/** for things that stand still */
export const paint = () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = glowIn; m.customProgramCacheKey = () => 'still'; return m; };

/* Moving parts: 0 body, 1 head, 2/3 left and right arm, 4/5 legs, 6/7 pairs of a beast's legs, 8 wheels, 9 tail, 10/11 wings, 12 rotor, 13 jaw, 14 barrel that kicks back, 15 slow turn */
const MOVE = /* glsl */ `
attribute vec4 aPart; attribute vec4 iAnim; uniform float uTime; uniform float uPose; uniform float uHover; varying float vFlash;
mat3 rX(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rY(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 rZ(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
mat3 joint(out vec3 shift){
  float id=aPart.x, w=iAnim.x, mv=iAnim.y, act=iAnim.z, k=sin(w), seed=aPart.y*0.0+float(gl_InstanceID)*1.7; shift=vec3(0.); float kick=act*(1.-act)*4.; float br=sin(uTime*2.4+seed)*(1.-mv);
  shift.y=abs(cos(w))*0.07*mv+br*0.012+uHover*(0.12*sin(uTime*2.2+seed)); if(uPose<0.5) shift.z=kick*0.12;
  if(id<0.5) return rZ(k*0.05*mv)*rX(0.06*mv+(uPose<0.5?kick*0.16:0.));
  if(id<1.5) return rZ(k*0.07*mv)*rX(br*0.05);
  if(id<2.5) return uPose>0.5&&uPose<2.5 ? rY(-0.38)*rX(-1.42+k*0.06*mv) : rX(k*0.85*mv+br*0.06)*rZ(0.1);
  if(id<3.5){ if(uPose<0.5){ float a=act<0.55? -2.7*smoothstep(0.,0.45,act) : -2.7+3.3*smoothstep(0.55,0.72,act)-0.6*smoothstep(0.75,1.,act); return rX(act>0.001? a : -k*0.85*mv+br*0.06)*rZ(-0.1); } shift.z-=act*0.14; return rX(-1.5+k*0.06*mv-act*0.16); }
  if(id<4.5) return rX(-k*0.95*mv); if(id<5.5) return rX(k*0.95*mv);
  if(id<6.5) return rX(k*0.8*mv); if(id<7.5) return rX(-k*0.8*mv);
  if(id<8.5) return rX(w*1.6); if(id<9.5) return rY(sin(uTime*4.+seed)*0.35);
  if(id<10.5) return rZ(0.15+sin(uTime*11.+seed)*0.55); if(id<11.5) return rZ(-0.15-sin(uTime*11.+seed)*0.55);
  if(id<12.5) return rY(uTime*26.); if(id<13.5) return rX(0.12*br+act*0.55); if(id<14.5){ shift.z-=act*0.28; return mat3(1.); }
  return rY(uTime*1.3+seed);
}`;
const moveIn = (s: { vertexShader: string; uniforms: any }, pose: number, hover: number, normals: boolean) => {
  s.uniforms.uTime = U.time; s.uniforms.uPose = { value: pose }; s.uniforms.uHover = { value: hover }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + MOVE);
  if (normals) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 jShift; mat3 jR=joint(jShift); vec3 objectNormal = jR*normal;'); else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 jShift; mat3 jR=joint(jShift);\n#include <begin_vertex>');
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = jR*(transformed-aPart.yzw)+aPart.yzw+jShift; vFlash=iAnim.w;');
};
/** A crowd of one kind of figure, drawn in one go. */
export class Herd {
  mesh: THREE.InstancedMesh; private anim: THREE.InstancedBufferAttribute; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(); private v = new THREE.Vector3(); private c = new THREE.Color();
  constructor(kit: Kit, public max: number, pose = 0, hover = 0, shadow = true) {
    const g = kit.geo(0.45, 0.8); this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAnim', this.anim);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { glowIn(s); moveIn(s, pose, hover, true); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFlash;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.,.96,.9), clamp(vFlash,0.,1.)*.75);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'move';
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = shadow; this.mesh.receiveShadow = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => moveIn(s, pose, hover, false); d.customProgramCacheKey = () => 'moveD'; this.mesh.customDepthMaterial = d;
  }
  start() { this.n = 0; }
  put(x: number, y: number, z: number, yaw: number, size: number, walk = 0, move = 0, act = 0, flash = 0, tint = 0xffffff, tip = 0, squash = 1) { if (this.n >= this.max) return; const i = this.n++; this.q.setFromEuler(this.e.set(tip, yaw, 0, 'YXZ')); this.m.compose(this.v.set(x, y, z), this.q, this.s.set(size * (2 - squash), size * squash, size * (2 - squash))); this.mesh.setMatrixAt(i, this.m); this.anim.setXYZW(i, walk, move, act, flash); this.mesh.setColorAt(i, this.c.set(tint)); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
/** uniforms differ per herd but the program is shared, so three.js must keep them apart */
