// Things worn and held: caps, helmets, gloves, masks, bats, balls and bases. All made here from simple shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Bat } from '../sim/swing';
const C = (c: string | number) => new THREE.Color(c);
/** one colour for a whole shape */
export function dye(g: THREE.BufferGeometry, c: string | THREE.Color, k = 1) { if (g.index) g = g.toNonIndexed(); const q = typeof c === 'string' ? C(c) : c, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r * k, q.g * k, q.b * k], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(g => (g.index ? g.toNonIndexed() : g)))!;
const shared = new Map<string, THREE.Material>(); const mat = (k: string, f: () => THREE.Material) => { let m = shared.get(k); if (!m) shared.set(k, (m = f())); return m; };
const cloth = () => mat('cloth', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide })), shell = () => mat('shell', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, side: THREE.DoubleSide })), hide = () => mat('hide', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
/** the peak of a cap: a curved plate in front */
function peak(r: number, len: number, wide: number, drop: number) { const g = new THREE.PlaneGeometry(1, 1, 14, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, a = u * wide, out = r * 0.94 + len * v * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6) * 0.75)); p.setXYZ(i, Math.sin(a) * out, -drop * v - u * u * 0.022 * (1 + v), Math.cos(a) * out); } g.computeVertexNormals(); return g; }
const dome = (r: number, tall: number, down = 0.5) => new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI * down).scale(0.93, tall, 1.1);
/** sits on the head joint: y up the neck, z out of the face */
export function cap(color: string, trim: string, big = 1): THREE.Mesh {
  const r = 0.1, l = [dye(dome(r, 1.02), color), dye(peak(r * 1.06, 0.075, 0.98, 0.014), color, 0.82), dye(new THREE.SphereGeometry(0.008, 8, 6).translate(0, r * 1.02, 0), trim)], q = new THREE.TorusGeometry(0.017, 0.0052, 6, 14).translate(0, 0, 0); l.push(dye(q.rotateX(-0.42).translate(0, 0.045, r * 1.02), trim)); const m = new THREE.Mesh(join(l), cloth()); m.scale.setScalar(big); return m;
}
export function helmet(color: string, trim: string, big = 1, left = false): THREE.Mesh {
  const r = 0.114, l = [dye(dome(r, 1.04, 0.56), color), dye(peak(r * 1.04, 0.062, 0.9, 0.012), color, 0.85)], s = left ? -1 : 1; for (const k of [1, -1]) { const e = new THREE.SphereGeometry(0.052, 14, 10).scale(0.34, 1.05, 0.85).translate(k * r * 0.88, -0.055, 0.002); if (k === s || true) l.push(dye(e, color, 0.95)); } l.push(dye(new THREE.TorusGeometry(0.02, 0.006, 6, 14).rotateX(-0.42).translate(0, 0.05, r * 1.09), trim)); const m = new THREE.Mesh(join(l), shell()); m.scale.setScalar(big); return m;
}
/** the catcher's cage */
export function mask(color: string): THREE.Mesh { const l: THREE.BufferGeometry[] = [dye(dome(0.116, 1.04, 0.6), color)]; for (let i = 0; i < 5; i++) l.push(dye(new THREE.TorusGeometry(0.105, 0.0042, 5, 20, Math.PI * 0.82).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.09).translate(0, 0.02 - i * 0.033, 0.018), '#30343a')); for (const x of [-0.05, 0, 0.05]) l.push(dye(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5).translate(x, -0.045, 0.12), '#30343a')); return new THREE.Mesh(join(l), shell()); }
/** a glove on a left hand: fingers along +x, palm down */
export function glove(color: string, mitt = false): THREE.Mesh {
  const l: THREE.BufferGeometry[] = [], K = mitt ? 1.18 : 1; l.push(dye(new THREE.SphereGeometry(0.085, 18, 12).scale(1.12, 0.36, 0.98).translate(0.075, -0.012, 0), color)); if (mitt) l.push(dye(new THREE.TorusGeometry(0.088, 0.026, 8, 22).rotateX(Math.PI / 2).scale(1.05, 0.9, 1).translate(0.09, -0.024, 0), color, 0.86)); else for (let i = 0; i < 4; i++) { const a = -0.42 + i * 0.25; l.push(dye(new THREE.CapsuleGeometry(0.0175, 0.085, 4, 9).rotateZ(-Math.PI / 2).rotateY(a).translate(0.15 + Math.cos(a) * 0.028, -0.02, -Math.sin(a) * 0.135), color, 0.92 + (i % 2) * 0.08)); }
  l.push(dye(new THREE.CapsuleGeometry(0.02, 0.07, 4, 9).rotateX(1.1).rotateY(0.9).translate(0.085, -0.02, 0.098), color, 0.92)); const web = new THREE.SphereGeometry(0.052, 12, 8).scale(1, 0.24, 0.72).translate(0.165, -0.026, 0.072); l.push(dye(web, color, 0.68)); l.push(dye(new THREE.CylinderGeometry(0.047, 0.052, 0.045, 14).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(-0.012, 0, 0), color, 0.75)); const m = new THREE.Mesh(join(l), hide()); m.scale.setScalar(K * 1.12); return m;
}
/** a bat standing on its knob along +y, 0.84 m long. The hands' middle is at GRIP */
export const GRIP = 0.12, SWEET = 0.66;
export function batMesh(b: Bat): THREE.Mesh {
  const fat = 0.031 + b.barrel * 0.0055, R: [number, number][] = [[0, 0.0], [0.021, 0.001], [0.0235, 0.008], [0.021, 0.016], [0.0135, 0.026], [0.0122, 0.06], [0.0128, 0.2], [0.0148, 0.32], [0.0195, 0.44], [0.0265, 0.56], [fat, 0.66], [fat * 1.02, 0.76], [fat * 0.97, 0.815], [fat * 0.8, 0.834], [0, 0.842]], g = new THREE.LatheGeometry(R.map(p => new THREE.Vector2(p[0], p[1])), 22).toNonIndexed(), p = g.attributes.position, a = new Float32Array(p.count * 3), [body, grip, end] = b.look.map(C), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); q.copy(y < 0.3 && y > 0.03 ? grip : y > 0.56 && y < 0.575 ? grip : y > 0.6 ? end : body); if (y < 0.3 && y > 0.03) q.multiplyScalar(0.9 + 0.2 * (Math.floor(y * 90) % 2)); a.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const metal = b.id === 'tin' || b.id === 'comp'; return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.24 : 0.42, metalness: b.id === 'tin' ? 0.85 : 0 }));
}
/** white leather and a long red seam */
export function ballMesh(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!, d = g.createImageData(256, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const th = (y + 0.5) / 128 * Math.PI, ph = (x + 0.5) / 256 * Math.PI * 2, X = Math.sin(th) * Math.cos(ph), Y = Math.cos(th), Z = Math.sin(th) * Math.sin(ph); let m = 9; for (let k = 0; k < 90; k++) { const t = (k / 90) * Math.PI * 2, A = 0.44, a = Math.PI / 2 - (Math.PI / 2 - A) * Math.cos(t), b = t / 2 + A * Math.sin(2 * t), px = Math.sin(a) * Math.cos(b), py = Math.sin(a) * Math.sin(b), pz = Math.cos(a), q = Math.min(Math.hypot(X - px, Y - py, Z - pz), Math.hypot(X + px, Y + py, Z - pz)); if (q < m) m = q; } const red = m < 0.075; d.data.set(red ? [186, 38, 34, 255] : [246, 243, 234, 255], (y * 256 + x) * 4); } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.SphereGeometry(0.037, 20, 14), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28 }));
}
