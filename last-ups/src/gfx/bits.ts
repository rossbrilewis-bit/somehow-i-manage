// The ball and the streak behind it, round shadows, dust, sparks and fireworks.
import * as THREE from 'three';
import { ballMesh } from './gear3d';
const C = new THREE.Color();
const soft = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.62)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
export class Ball {
  group = new THREE.Group(); mesh = ballMesh(); private n = 44; private at: number[] = []; private geo = new THREE.BufferGeometry(); private pos: Float32Array; private col: Float32Array; private trail: THREE.Mesh; tint = '#ffffff'; /** 0 to 1 */ streak = 0; x = 0; y = 0; z = 0; private spin = new THREE.Vector3(1, 0.2, 0.1); turn = 0; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private wide = 1;
  constructor() {
    const n = this.n, ix: number[] = []; this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 8); for (let i = 0; i < n - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } this.geo.setIndex(ix); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.trail = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); this.trail.frustumCulled = this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.trail.renderOrder = 5; this.group.add(this.mesh, this.trail);
  }
  /** forget the streak: the ball has jumped */
  cut() { this.at.length = 0; }
  put(x: number, y: number, z: number, cam: THREE.PerspectiveCamera, dt: number) {
    this.x = x; this.y = y; this.z = z; const d = this.a.set(x, y, z).distanceTo(cam.position), t = Math.tan((cam.fov * Math.PI) / 360), r = Math.max(0.04, d * t * (d > 24 ? 0.021 : 0.0155)); this.wide = r; this.mesh.position.set(x, y, z); this.mesh.scale.setScalar(r / 0.037); if (this.turn && dt) this.mesh.rotateOnWorldAxis(this.spin, -this.turn * dt); this.mesh.updateMatrix();
    if (dt) { this.at.unshift(x, y, z); if (this.at.length > this.n * 3) this.at.length = this.n * 3; } this.draw(cam);
  }
  private draw(cam: THREE.Camera) {
    const n = this.n, L = this.at, m = L.length / 3, P = this.pos, K = this.col; this.trail.visible = this.streak > 0.01 && m > 2; if (!this.trail.visible) return; C.set(this.tint);
    for (let i = 0; i < n; i++) { const j = Math.min(i, m - 1), k = Math.min(j + 1, m - 1), q = Math.max(0, k - 1); const a = this.a.set(L[q * 3] - L[k * 3], L[q * 3 + 1] - L[k * 3 + 1], L[q * 3 + 2] - L[k * 3 + 2]), b = this.b.set(L[j * 3], L[j * 3 + 1], L[j * 3 + 2]).sub(cam.position); a.cross(b).normalize(); if (!isFinite(a.x)) a.set(0, 0, 0); const w = this.wide * 0.86 * (1 - i / n), al = i >= m ? 0 : this.streak * 0.62 * Math.pow(1 - i / Math.min(n, m), 1.4); for (const s of [0, 1]) { const o = i * 6 + s * 3, g = s ? w : -w; P[o] = L[j * 3] + a.x * g; P[o + 1] = L[j * 3 + 1] + a.y * g; P[o + 2] = L[j * 3 + 2] + a.z * g; K.set([C.r, C.g, C.b, al], i * 8 + s * 4); } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}
/** soft round shadows under people and the ball */
export class Blobs {
  mesh: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4();
  constructor(max: number, dark: number) { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: soft(), color: 0x0a0f08, transparent: true, opacity: dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false }), max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.count = 0; }
  begin() { this.n = 0; } add(x: number, y: number, z: number, w: number, d = w) { this.m.makeScale(w, 1, d).setPosition(x, y + 0.014, z); this.mesh.setMatrixAt(this.n++, this.m); } end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
}
/** everything small that flies about and fades */
export class Puffs {
  points: THREE.Points; private max = 420; private p = new Float32Array(this.max * 3); private v = new Float32Array(this.max * 3); private c = new Float32Array(this.max * 4); private s = new Float32Array(this.max); private life = new Float32Array(this.max); private full = new Float32Array(this.max); private drag = new Float32Array(this.max); private fall = new Float32Array(this.max); private grow = new Float32Array(this.max); private at = 0; private busy = 0; private u = { h: { value: 400 }, map: { value: soft() } };
  constructor() {
    const g = new THREE.BufferGeometry(), dyn = (a: Float32Array, n: number) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', dyn(this.p, 3)); g.setAttribute('tint', dyn(this.c, 4)); g.setAttribute('size', dyn(this.s, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute float size; attribute vec4 tint; varying vec4 vC; uniform float h; void main(){ vC = tint; vec4 p = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * p; gl_PointSize = min( 220., size * h * projectionMatrix[1][1] / max( .1, -p.z ) ); }', fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ float a = texture2D( map, gl_PointCoord ).a * vC.a; if ( a < .004 ) discard; gl_FragColor = vec4( vC.rgb, a ); }' })); this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  one(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, col: string, o: { fall?: number; drag?: number; grow?: number; a?: number } = {}) { const i = this.at; this.at = (i + 1) % this.max; C.set(col); C.convertLinearToSRGB(); this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([C.r, C.g, C.b, o.a ?? 0.8], i * 4); this.s[i] = size; this.life[i] = this.full[i] = life; this.drag[i] = o.drag ?? 2; this.fall[i] = o.fall ?? 0; this.grow[i] = o.grow ?? 0; this.busy = Math.max(this.busy, life); }
  dust(x: number, y: number, z: number, n = 8, col = '#c9a27a', k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = Math.random() * 1.6 * k; this.one(x, y + 0.05, z, Math.cos(a) * v, 0.3 + Math.random() * 0.9 * k, Math.sin(a) * v, 0.5 + Math.random() * 0.5, 0.16 * k, col, { drag: 3, grow: 0.7 * k, a: 0.4 }); } }
  spark(x: number, y: number, z: number, n = 14, col = '#fff2c4', k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, b = Math.random() * 2 - 1, v = (2 + Math.random() * 5) * k; this.one(x, y, z, Math.cos(a) * v, b * v, Math.sin(a) * v, 0.18 + Math.random() * 0.22, 0.05 * k, col, { drag: 5, fall: 3, a: 1 }); } }
  burst(x: number, y: number, z: number, col: string) { for (let i = 0; i < 64; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 7, r = Math.sqrt(1 - u * u), v = 15 + Math.random() * 5; this.one(x, y, z, Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, 1.3 + Math.random() * 0.7, 0.85, i % 4 ? col : '#ffffff', { drag: 1.5, fall: 4, a: 1, grow: -0.3 }); } }
  clear() { this.life.fill(0); for (let i = 0; i < this.max; i++) this.c[i * 4 + 3] = 0; this.busy = 0.01; }
  tick(dt: number, h: number) { this.u.h.value = h / 2; this.points.visible = this.busy > 0; if (!this.busy || !dt) return; this.busy = Math.max(0, this.busy - dt); for (let i = 0; i < this.max; i++) { if (this.life[i] <= 0) { this.c[i * 4 + 3] = 0; continue; } this.life[i] -= dt; const k = i * 3, e = Math.exp(-this.drag[i] * dt); this.v[k] *= e; this.v[k + 1] = this.v[k + 1] * e - this.fall[i] * dt; this.v[k + 2] *= e; for (let q = 0; q < 3; q++) this.p[k + q] += this.v[k + q] * dt; if (this.fall[i] === 0 && this.p[k + 1] < 0.05) this.p[k + 1] = 0.05; this.s[i] = Math.max(0.01, this.s[i] + this.grow[i] * dt); if (this.life[i] < this.full[i] * 0.6) this.c[i * 4 + 3] *= Math.exp((-dt * 5) / this.full[i]); if (this.life[i] <= 0) this.c[i * 4 + 3] = 0; } const g = this.points.geometry.attributes; g.position.needsUpdate = g.tint.needsUpdate = g.size.needsUpdate = true; }
}
