// The lively bits: crowds of still things, flying crumbs, rings on the ground, health bars and pop-up numbers. Each is one draw however many there are.
import * as THREE from 'three';
import { Kit, paint } from './kit';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

/** many copies of one still model: coins, shots, falling rocks */
export class Flock {
  mesh: THREE.InstancedMesh; private n = 0;
  constructor(kit: Kit, public max: number, shadow = false, bright = false) { this.mesh = new THREE.InstancedMesh(kit.geo(0), bright ? new THREE.MeshBasicMaterial({ vertexColors: true }) : paint(), max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, C.set(0xffffff)); }
  start() { this.n = 0; }
  put(x: number, y: number, z: number, yaw = 0, size = 1, pitch = 0, roll = 0, tint = 0xffffff, sy = 1) { if (this.n >= this.max) return; Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')); this.mesh.setMatrixAt(this.n, M.compose(P.set(x, y, z), Q, S.set(size, size * sy, size))); this.mesh.setColorAt(this.n++, C.set(tint)); }
  end() { this.mesh.count = this.n; if (!this.n) return; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; grow: number; g: number; drag: number; c: number; r: number; hot: boolean }
export const chunk = () => new Kit().lump(0, 0, 0, 1, 0xffffff);
/** crumbs, sparks and smoke: chunky and solid, and they shrink away instead of fading */
export class Bits {
  private a: Bit[] = []; cold: Flock; hot: Flock;
  constructor(scene: THREE.Scene, private max = 260) { this.cold = new Flock(chunk(), max); this.hot = new Flock(new Kit().gem(0, 0, 0, 1, 1, 0xffffff), max, false, true); scene.add(this.cold.mesh, this.hot.mesh); }
  add(x: number, y: number, z: number, o: Partial<Bit>) { if (this.a.length >= this.max) this.a.shift(); this.a.push({ x, y, z, vx: 0, vy: 0, vz: 0, t: 0, T: 0.6, s: 0.1, grow: 0, g: 9, drag: 0, c: 0xffffff, r: Math.random() * 6, hot: false, ...o }); }
  burst(x: number, y: number, z: number, n: number, c: number | number[], o: { v?: number; up?: number; s?: number; T?: number; g?: number; hot?: boolean; drag?: number } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (o.v ?? 2.4) * (0.35 + Math.random() * 0.8); this.add(x, y, z, { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: (o.up ?? 3) * (0.4 + Math.random() * 0.8), c: Array.isArray(c) ? c[i % c.length] : c, s: (o.s ?? 0.11) * (0.6 + Math.random() * 0.8), T: (o.T ?? 0.6) * (0.7 + Math.random() * 0.6), g: o.g ?? 11, hot: o.hot ?? false, drag: o.drag ?? 0 }); } }
  smoke(x: number, y: number, z: number, c = 0xf2ede4, s = 0.13, up = 0.75) { this.add(x + (Math.random() - 0.5) * 0.08, y, z, { vy: up, vx: 0.12 + Math.random() * 0.12, T: 1.7, s, grow: 0.12, g: -0.1, c }); }
  dust(x: number, z: number, n = 8, c = 0xe8d8b8, r = 0.8) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.5; this.add(x + Math.sin(a) * r, 0.12, z + Math.cos(a) * r, { vx: Math.sin(a) * 1.7, vz: Math.cos(a) * 1.7, vy: 0.7, g: 0.6, drag: 3, T: 0.7, s: 0.13, grow: 0.12, c }); } }
  step(dt: number) { this.cold.start(); this.hot.start(); let k = 0; for (const b of this.a) { b.t += dt; if (b.t >= b.T) continue; b.vy -= b.g * dt; const d = Math.max(0, 1 - b.drag * dt); b.vx *= d; b.vz *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.05) { b.y = 0.05; b.vy *= -0.35; b.vx *= 0.7; b.vz *= 0.7; } const u = b.t / b.T, s = (b.s + b.grow * u) * (u < 0.12 ? u / 0.12 : 1 - Math.pow((u - 0.12) / 0.88, 2.4)); (b.hot ? this.hot : this.cold).put(b.x, b.y, b.z, b.r + b.t * 4, Math.max(0.001, s), b.r, 0, b.c); this.a[k++] = b; } this.a.length = k; this.cold.end(); this.hot.end(); }
  clear() { this.a.length = 0; }
  dispose() { this.cold.dispose(); this.hot.dispose(); }
}

const quad = (n: number, names: [string, number][]) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = names.map(([k, s]) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = 0; return { g, a }; };
/** 0 soft shadow, 1 ring, 2 warning disc that fills, 3 warning strip that fills, 4 shock wave, 5 glow, 6 beam, 7 lightning, 8 dashed ring */
export const enum D { shadow, ring, disc, strip, wave, glow, beam, zap, dash }
export class Decals {
  mesh: THREE.Mesh; private g; private a; private n = 0; time = { value: 0 };
  constructor(private max = 220, on = false) {
    const { g, a } = quad(max, [['a0', 4], ['a1', 4], ['a2', 4]]); this.g = g; this.a = a;
    const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: !on, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: this.time },
      vertexShader: `attribute vec4 a0,a1,a2; varying vec2 v; varying vec2 sz; varying vec4 c; varying vec2 k; void main(){ v=position.xy*2.; sz=a1.xy; c=a2; k=a1.zw; float s=sin(a0.w),q=cos(a0.w); vec2 p=position.xy*a1.xy; vec3 w=vec3(a0.x+p.x*q+p.y*s, a0.y, a0.z-p.x*s+p.y*q); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec2 v; varying vec2 sz; varying vec4 c; varying vec2 k; uniform float uTime; float h(float x){return fract(sin(x*91.7)*437.5);}
void main(){ float r=length(v), a=0., add=0.; vec3 col=c.rgb; float px=2./max(sz.x,.01); int id=int(k.x+.5);
if(id==0){ a=(1.-smoothstep(.35,1.,r))*.42; col=vec3(.05,.06,.12); }
else if(id==1){ float w=.055*px; a=smoothstep(1.,1.-px*.03,r)*smoothstep(1.-w-px*.03,1.-w,r)+ (r<1.?.16:0.); }
else if(id==2){ float e=smoothstep(1.,.98,r); a=e*(.16+.3*step(r,k.y)); a=max(a,e*smoothstep(1.-.1*px,1.-.06*px,r)*.95); add=e*.12; }
else if(id==3){ float e=step(abs(v.x),1.)*step(abs(v.y),1.); float ed=min((1.-abs(v.x))*sz.x,(1.-abs(v.y))*sz.y)*.5; a=e*(.15+.3*step((v.y+1.)*.5,k.y)+.8*step(ed,.05)); }
else if(id==4){ float p=k.y, R=mix(.15,1.,1.-pow(1.-p,3.)), w=.28*(1.-p)+.02; a=smoothstep(R,R-.03,r)*smoothstep(R-w,R-.02,r)*(1.-p); add=a*.5; }
else if(id==5){ a=pow(max(0.,1.-r),2.); add=1.; }
else if(id==6){ float x=abs(v.x), e=1.-k.y; float f=smoothstep(1.,.3,x); a=f*e; col=mix(col,vec3(1.),smoothstep(.45,.1,x)); add=.6; }
else if(id==7){ float y=(v.y+1.)*.5, seg=y*7., i=floor(seg), t=floor(uTime*30.)+k.y*9.; float x=mix(h(i+t*3.),h(i+1.+t*3.),fract(seg))*1.2-.6; x*=smoothstep(0.,.15,y)*smoothstep(1.,.85,y); float d=abs(v.x-x); a=smoothstep(.5,.0,d)*.8; col=mix(col,vec3(1.),smoothstep(.2,.05,d)); add=.8; a*=1.-k.y; }
else { float an=atan(v.x,v.y)+uTime*1.2; a=smoothstep(1.,.98,r)*smoothstep(1.-.12*px,1.-.09*px,r)*step(.35,fract(an*1.273)); }
a*=c.a; if(a<.004) discard; gl_FragColor=vec4(col*a, a*(1.-add)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = on ? 6 : 2;
  }
  start() { this.n = 0; }
  put(kind: D, x: number, z: number, w: number, h: number, c: number, al = 1, prog = 0, yaw = 0, y = 0.03) { if (this.n >= this.max) return; const i = this.n++; C.set(c).convertLinearToSRGB(); this.a[0].setXYZW(i, x, y + kind * 0.002, z, yaw); this.a[1].setXYZW(i, w, h, kind, prog); this.a[2].setXYZW(i, C.r, C.g, C.b, al); }
  line(kind: D, x: number, z: number, x2: number, z2: number, w: number, c: number, al = 1, prog = 0, y = 0.04) { const dx = x2 - x, dz = z2 - z; this.put(kind, (x + x2) / 2, (z + z2) / 2, w, Math.hypot(dx, dz), c, al, prog, Math.atan2(dx, dz), y); }
  end() { this.g.instanceCount = this.n; if (this.n) this.a.forEach(b => (b.needsUpdate = true)); }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

/** health bars that always face you */
export class Bars {
  mesh: THREE.Mesh; private g; private a; private n = 0;
  constructor(private max = 70) { const { g, a } = quad(max, [['a0', 4], ['a1', 4], ['a2', 3]]); this.g = g; this.a = a;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: `attribute vec4 a0,a1; attribute vec3 a2; varying vec2 v; varying vec4 k; varying vec3 c; varying vec2 s; void main(){ v=position.xy+.5; k=a1; c=a2; s=vec2(a0.w,a1.w); vec4 m=viewMatrix*vec4(a0.xyz,1.); m.xy+=position.xy*s; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 v; varying vec4 k; varying vec3 c; varying vec2 s; void main(){ vec2 p=(v-.5)*s; float r=s.y*.5; vec2 q=vec2(max(abs(p.x)-(s.x*.5-r),0.),p.y); float d=length(q)-r; if(d>0.) discard; float b=s.y*.2; vec3 o=vec3(.07,.08,.13); float in1=step(d,-b); float x=(v.x*s.x-b)/(s.x-2.*b); vec3 f=x<k.x?c*(v.y>.55?1.18:.92):(x<k.y?vec3(1.,.92,.7):vec3(.2,.2,.27)); gl_FragColor=vec4(mix(o,f,in1),k.z); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; }
  start() { this.n = 0; }
  put(x: number, y: number, z: number, w: number, frac: number, c: number, lag = 0, h = 0.17, al = 1) { if (this.n >= this.max) return; const i = this.n++; C.set(c).convertLinearToSRGB(); this.a[0].setXYZW(i, x, y, z, w); this.a[1].setXYZW(i, Math.max(0, frac), lag, al, h); this.a[2].setXYZ(i, C.r, C.g, C.b); }
  end() { this.g.instanceCount = this.n; if (this.n) this.a.forEach(b => (b.needsUpdate = true)); }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

const GLYPH = '0123456789.,+-x%!$/KMBTabcdefghijklmnopqrstuvwxyzALUCYPW @'; let atlas: { t: THREE.CanvasTexture; w: number[]; cols: number; rows: number } | null = null;
/** the drawn alphabet; make it once the font has arrived */
export function letters() {
  if (atlas) return atlas; const cols = 12, rows = Math.ceil(GLYPH.length / cols), cw = 64, ch = 76, c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const x = c.getContext('2d')!; x.font = '52px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const w: number[] = [];
  [...GLYPH].forEach((g, i) => { const px = ((i % cols) + 0.5) * cw, py = (Math.floor(i / cols) + 0.5) * ch; if (g === '@') { x.fillStyle = '#000'; x.beginPath(); x.arc(px, py, 25, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 19, 0, 7); x.fill(); x.fillStyle = '#b9b9b9'; x.beginPath(); x.arc(px, py, 12, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); w.push(0.66); return; } w.push(g === ' ' ? 0.22 : x.measureText(g).width / cw); x.lineWidth = 12; x.strokeStyle = '#000'; x.strokeText(g, px, py + 3); x.fillStyle = '#fff'; x.fillText(g, px, py); });
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; return (atlas = { t, w, cols, rows });
}
interface Num { s: string; x: number; y: number; z: number; t: number; T: number; size: number; c: number; vx: number; up: number; w: number }
export class Nums {
  mesh: THREE.Mesh; private g; private a; private list: Num[] = [];
  constructor(private max = 420) { const { g, a } = quad(max, [['a0', 3], ['a1', 4], ['a2', 4]]), A = letters(); this.g = g; this.a = a;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: A.t }, grid: { value: new THREE.Vector2(A.cols, A.rows) } }, vertexShader: `attribute vec3 a0; attribute vec4 a1,a2; uniform vec2 grid; varying vec2 v; varying vec4 c; void main(){ float col=mod(a1.w,grid.x), row=floor(a1.w/grid.x+.001); v=vec2((col+position.x+.5)/grid.x, 1.-(row+.5-position.y)/grid.y); c=a2; vec4 m=viewMatrix*vec4(a0,1.); m.xy+=vec2(a1.x,a1.y)+position.xy*vec2(1.,1.1875)*a1.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying vec4 c; void main(){ vec4 t=texture2D(map,v); if(t.a<.02) discard; float l=t.a>0.?t.r/max(t.a,.001):0.; gl_FragColor=vec4(mix(vec3(.08,.05,.13),c.rgb,smoothstep(.2,.8,l)), t.a*c.a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; }
  pop(s: string, x: number, y: number, z: number, c = 0xffffff, size = 0.5, o: { T?: number; vx?: number; up?: number } = {}) { if (this.list.length > 70) this.list.shift(); const A = letters(); let w = 0; for (const g of s) w += A.w[Math.max(0, GLYPH.indexOf(g))]; this.list.push({ s, x, y, z, t: 0, T: o.T ?? 0.75, size, c, vx: o.vx ?? (Math.random() - 0.5) * 0.7, up: o.up ?? 1.5, w }); }
  step(dt: number) { const A = letters(); let n = 0, k = 0; for (const q of this.list) { q.t += dt; if (q.t >= q.T) continue; const u = q.t / q.T, pop = u < 0.14 ? 0.5 + (u / 0.14) * 0.75 : u < 0.26 ? 1.25 - ((u - 0.14) / 0.12) * 0.25 : 1, sz = q.size * pop, al = u > 0.7 ? (1 - u) / 0.3 : 1, up = q.up * (1 - Math.pow(1 - u, 2.2)), r = C.set(q.c).convertLinearToSRGB(); let x = (-q.w / 2) * sz + q.vx * u; for (const g of q.s) { if (n >= this.max) break; const i = Math.max(0, GLYPH.indexOf(g)), w = A.w[i] * sz; this.a[0].setXYZ(n, q.x, q.y, q.z); this.a[1].setXYZW(n, x + w / 2, up, sz, i); this.a[2].setXYZW(n, r.r, r.g, r.b, al); x += w; n++; } this.list[k++] = q; } this.list.length = k; this.g.instanceCount = n; if (n) this.a.forEach(b => (b.needsUpdate = true)); }
  clear() { this.list.length = 0; }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

// ------------------------------------------------------------------ little models
const GOLD = 0xffc93c;
export const coinKit = () => new Kit().cyl(0, 0, 0, 0.17, 0.06, GOLD, { rx: Math.PI / 2, seg: 14, g: 0.35 }).cyl(0, 0, 0, 0.115, 0.075, 0xf0a020, { rx: Math.PI / 2, seg: 12, g: 0.3 });
export const heartKit = () => new Kit().ball(-0.08, 0.05, 0, 0.11, 0xff4a5a, { seg: 9, g: 0.6 }).ball(0.08, 0.05, 0, 0.11, 0xff4a5a, { seg: 9, g: 0.6 }).cone(0, -0.17, 0, 0.17, 0.2, 0xff4a5a, { rx: Math.PI, seg: 9, g: 0.6, sz: 0.65 });
export function shotKit(k: string): Kit { const q = new Kit(); switch (k) {
  case 'rock': return q.rock(0, 0, 0, 0.17, 0xb9b2a8); case 'arrow': return q.rod(0, 0, -0.38, 0, 0, 0.28, 0.028, 0xc79a5c).cone(0, -0.0, 0.36, 0.07, 0.17, 0xffe0a0, { rx: Math.PI / 2, seg: 5, g: 0.8 }).box(0, -0.06, -0.34, 0.02, 0.12, 0.16, 0xff6a4a); case 'spear': return q.rod(0, 0, -0.5, 0, 0, 0.36, 0.04, 0x9a6a3c).cone(0, 0, 0.46, 0.09, 0.26, 0xffe08a, { rx: Math.PI / 2, seg: 5, g: 0.8 });
  case 'bolt': return q.rod(0, 0, -0.3, 0, 0, 0.24, 0.04, 0x6b4526).cone(0, 0, 0.32, 0.08, 0.18, 0xdfe9f4, { rx: Math.PI / 2, seg: 5, g: 0.9 }).box(0, -0.07, -0.26, 0.02, 0.14, 0.14, 0x4f8fe8); case 'ball': return q.ball(0, 0, 0, 0.12, 0x3a4048, { seg: 9 }).cone(0, 0, -0.22, 0.09, 0.32, 0xffb03c, { rx: -Math.PI / 2, seg: 7, g: 2 }); case 'tracer': return q.rod(0, 0, -0.42, 0, 0, 0.2, 0.05, 0xffd84a, { g: 2.6 }).ball(0, 0, 0.2, 0.065, 0xffffff, { g: 3, seg: 7 });
  case 'pulse': return q.ball(0, 0, 0, 0.15, 0x16f0d0, { g: 2.4, seg: 9, sz: 1.7 }).ball(0, 0.03, 0.05, 0.08, 0xffffff, { g: 3, seg: 7, sz: 2 }); case 'laser': return q.rod(0, 0, -0.55, 0, 0, 0.35, 0.065, 0x4fd8ff, { g: 2.8 }).rod(0, 0.02, -0.5, 0, 0.02, 0.4, 0.035, 0xffffff, { g: 3 }); case 'spirit': return q.ball(0, 0, 0, 0.12, 0xb58aff, { g: 2.4, seg: 8 });
  default: return q.ball(0, 0, 0, 0.21, 0xff3a5a, { g: 1.9, seg: 10 }).ball(0, 0.05, 0.02, 0.12, 0xffd0c0, { g: 2.4, seg: 8 }); } }
/** what falls from the sky for the big attack */
export function dropKit(a: number): Kit { const q = new Kit(); switch (a) { case 0: return q.rock(0, 0, 0, 0.6, 0x9b958c).rock(0.2, 0.3, 0.1, 0.35, 0xb9b2a8); case 1: for (let i = 0; i < 5; i++) { const x = Math.sin(i * 2.4) * 0.35, z = Math.cos(i * 2.4) * 0.35; q.rod(x, -0.4, z, x, 0.6, z, 0.035, 0xc79a5c).cone(x, -0.62, z, 0.09, 0.24, 0xffe0a0, { rx: Math.PI, g: 0.9, seg: 5 }); } return q; case 2: return q.ball(0, 0, 0, 0.36, 0xb5653f).cyl(0, 0.3, 0, 0.16, 0.16, 0x8a4a2a).cone(0, 0.4, 0, 0.26, 0.7, 0xff8a2a, { g: 2, seg: 7 }); case 3: return q.rock(0, 0, 0, 0.62, 0x7a808a).cone(0, 0.3, 0, 0.45, 1.0, 0xffa03c, { g: 1.6, seg: 7 }); case 4: return q.ball(0, 0, 0, 0.34, 0x2b3035).cone(0, 0.2, 0, 0.26, 0.9, 0xffc04a, { g: 2, seg: 7 }); case 5: return q.cyl(0, -0.1, 0, 0.2, 0.6, 0xc9a24a).cone(0, -0.45, 0, 0.2, 0.36, 0x59616d, { rx: Math.PI }); case 6: return q.cyl(0, -0.2, 0, 0.2, 0.75, 0x4a5a44).cone(0, -0.52, 0, 0.2, 0.32, 0xd8433b, { rx: Math.PI }).box(0, 0.5, 0, 0.55, 0.28, 0.05, 0x3a4636).box(0, 0.5, 0, 0.05, 0.28, 0.55, 0x3a4636); case 7: return q.gem(0, 0, 0, 0.36, 0.5, 0x16f0d0, { g: 2 }).ring(0, 0, 0, 0.55, 0.05, 0xff3f9f, { g: 2 }); default: return q.cyl(0, -0.3, 0, 0.34, 14, 0x6fe3ff, { g: 2.6, seg: 10 }).cyl(0, -0.3, 0, 0.17, 14, 0xffffff, { g: 3, seg: 8 }); } }
export const fireKit = () => new Kit().rock(0, 0, 0, 0.42, 0x5a2a20, { g: 0.6 }).cone(0, 0.2, 0, 0.36, 0.9, 0xff5a3a, { g: 1.8, seg: 7 });
export const starKit = () => new Kit().gem(0, 0, 0, 0.42, 0.5, 0xffe45a, { g: 2 }).cone(0, 0.2, 0, 0.3, 1.1, 0xfff2b0, { g: 1.8, seg: 6 });
/** the travelling trader's balloon */
export function balloon(): Kit { const k = new Kit(), A = 0xff6b4a, B = 0xfff2dc; k.ball(0, 1.75, 0, 0.8, A, { seg: 14, sy: 1.08 }); for (let i = 0; i < 6; i++) k.at(0, 1.75, 0, i * 1.047, 1, () => k.ball(0, 0, 0.36, 0.5, i % 2 ? A : B, { seg: 9, sy: 1.62, sx: 0.8 })); k.cone(0, 0.62, 0, 0.18, 0.5, B, { rx: Math.PI, top: 0.4 }); for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) k.rod(x, 0.2, z, x * 1.4, 1.0, z * 1.4, 0.015, 0x6b4526); k.box(0, -0.1, 0, 0.52, 0.34, 0.52, 0xb5794a); k.box(0, 0.2, 0, 0.58, 0.07, 0.58, 0x7a4a28); k.box(0, 0.24, 0, 0.34, 0.16, 0.24, 0xf0b03c, { g: 0.3 }); k.ball(0, 0.62, 0, 0.09, 0xffb03c, { g: 2, seg: 7 }); return k; }
