// The rubber balls, their streaks through the air and the puffs when they land hard.
import * as THREE from 'three';
import { BALL } from '../play/bout';
function skin(col: string, dark: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = col; g.fillRect(0, 0, 512, 256); // pebbled rubber
  for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.09)'; g.fillRect((i * 97.3) % 512, (i * 53.7) % 256, 2, 2); }
  g.strokeStyle = dark; g.lineWidth = 5; for (const y of [64, 192]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } g.lineWidth = 7; g.beginPath(); g.moveTo(0, 128); for (let x = 0; x <= 512; x += 8) g.lineTo(x, 128 + Math.sin((x / 512) * Math.PI * 4) * 26); g.stroke();
  g.fillStyle = '#fff'; g.font = 'italic 900 46px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [128, 384]) g.fillText('RM', x, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const LEN = 9;
export class BallSet {
  group = new THREE.Group(); private meshes: THREE.Mesh[] = []; private tails: { m: THREE.Mesh; p: Float32Array; h: number[][]; u: { col: { value: THREE.Color }; a: { value: number } } }[] = []; private own: { dispose(): void }[] = []; private puffs: { m: THREE.Mesh; t: number }[] = []; private q = new THREE.Quaternion(); private ax = new THREE.Vector3();
  constructor(n: number, cam: THREE.Camera, neon: boolean) {
    void cam; const geo = new THREE.SphereGeometry(BALL, 24, 16), cols = [['#d8322a', '#8c1712'], ['#d8322a', '#8c1712'], ['#2a6fd8', '#123f8c'], ['#f0b41c', '#9a6c06']], tx = cols.slice(1).map(c => skin(c[0], c[1])), mats = tx.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0, emissive: neon ? 0xffffff : 0x000000, emissiveMap: neon ? t : null, emissiveIntensity: neon ? 0.55 : 0 })); this.own.push(geo, ...tx, ...mats);
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mats[i % mats.length]); m.castShadow = true; m.receiveShadow = false; this.meshes.push(m); this.group.add(m);
      const g = new THREE.BufferGeometry(), p = new Float32Array(LEN * 2 * 3), al = new Float32Array(LEN * 2), ix: number[] = []; for (let k = 0; k < LEN; k++) { al[k * 2] = al[k * 2 + 1] = 1 - k / (LEN - 1); if (k) ix.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(ix); const u = { col: { value: new THREE.Color('#fff') }, a: { value: 0 } }, mt = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float al; varying float v; void main(){ v = al; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }', fragmentShader: 'uniform vec3 col; uniform float a; varying float v; void main(){ gl_FragColor = vec4( col * v * v * a, 1. );\n#include <colorspace_fragment>\n}' }), t = new THREE.Mesh(g, mt); t.frustumCulled = false; t.visible = false; this.tails.push({ m: t, p, h: [], u }); this.group.add(t); this.own.push(g, mt); }
    const pg = new THREE.RingGeometry(0.55, 1, 28), pm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.own.push(pg, pm); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(pg, pm.clone()); m.visible = false; this.own.push(m.material as THREE.Material); this.puffs.push({ m, t: 9 }); this.group.add(m); }
  }
  /** where to draw ball i; live balls leave a streak in the thrower's colour */
  put(i: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, dt: number, live: boolean, col: string, cam: THREE.Camera, size = 1) {
    const m = this.meshes[i], T = this.tails[i]; m.scale.setScalar(size); m.position.set(x, y, z); const sp = Math.hypot(vx, vy, vz); if (sp > 0.05) { this.ax.set(vz, 0, -vx).normalize(); if (this.ax.lengthSq() > 0.5) { this.q.setFromAxisAngle(this.ax, Math.min(0.9, (sp / BALL) * dt * 0.55)); m.quaternion.premultiply(this.q); } }
    if (live && sp > 6) { T.h.unshift([x, y, z]); if (T.h.length > LEN) T.h.pop(); T.u.a.value = Math.min(1, sp / 20) * 0.8; T.u.col.value.set(col); } else if (T.h.length) T.h.pop(); T.m.visible = T.h.length > 2; if (!T.m.visible) return;
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14]; for (let k = 0; k < LEN; k++) { const h = T.h[Math.min(k, T.h.length - 1)], n = T.h[Math.min(k + 1, T.h.length - 1)], b = T.h[Math.max(0, Math.min(k, T.h.length - 1) - 1)], dx = b[0] - n[0] || 1e-5, dy = b[1] - n[1], dz = b[2] - n[2], ex = cx - h[0], ey = cy - h[1], ez = cz - h[2]; let sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex; const l = Math.hypot(sx, sy, sz) || 1, w = ((BALL * 0.9 * (1 - k / LEN)) / l) * Math.max(0, Math.min(1, (Math.hypot(ex, ey, ez) - 0.9) / 2.5)); sx *= w; sy *= w; sz *= w; T.p.set([h[0] + sx, h[1] + sy, h[2] + sz, h[0] - sx, h[1] - sy, h[2] - sz], k * 6); } T.m.geometry.attributes.position.needsUpdate = true;
  }
  clear() { for (const t of this.tails) t.h.length = 0; }
  /** a ring where a ball struck */
  puff(x: number, y: number, z: number, cam: THREE.Camera, col = '#ffffff') { const p = this.puffs.reduce((a, b) => (a.t > b.t ? a : b)); p.t = 0; p.m.position.set(x, y, z); p.m.quaternion.copy(cam.quaternion); (p.m.material as THREE.MeshBasicMaterial).color.set(col); p.m.visible = true; }
  tick(dt: number) { for (const p of this.puffs) { p.t += dt; const k = p.t / 0.28; if (k > 1) { p.m.visible = false; continue; } p.m.scale.setScalar(0.12 + k * 0.5); (p.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8; } }
  dispose() { for (const o of this.own) o.dispose(); }
}
