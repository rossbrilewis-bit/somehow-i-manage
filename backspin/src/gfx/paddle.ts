// The racket. Its middle is the origin, the tip is up (+y) and the forehand side faces +z.
import * as THREE from 'three';
import { blade, rubber, type Racket } from '../play/skills';
const outline = (k: number) => { const s = new THREE.Shape(), w = 0.0755 * k, h = 0.079 * k; for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI * 2, y = Math.sin(a), x = Math.cos(a) * (y < -0.55 ? 1 - (-y - 0.55) * 0.35 : 1); i ? s.lineTo(x * w, y * h) : s.moveTo(x * w, y * h); } return s; };
function wood(col: string) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = col; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 46; i++) { g.fillStyle = i % 2 ? 'rgba(70,40,10,.12)' : 'rgba(255,240,210,.10)'; g.fillRect((i * 37.7) % 128, 0, 1 + ((i * 7) % 3), 256); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function sheet(col: string, pips: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  if (pips) for (let y = 0; y < 256; y += 9) for (let x = (y / 9) % 2 ? 4 : 0; x < 256; x += 9) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 1, y + 1, 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); } else for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; g.fillRect((i * 97.3) % 256, (i * 53.9) % 256, 3, 3); }
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = 'italic 900 22px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.fillText('BACKSPIN', 128, 232); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** the back of a racket is black, unless the rubber on it comes in a colour of its own */
export const backOf = (r: Racket) => { const b = rubber(r.bh); return b.pips || b.id === 'viol' ? b.col : '#191a1f'; };
export class Paddle {
  mesh = new THREE.Group(); private own: { dispose(): void }[] = []; private m = new THREE.Matrix4(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3();
  constructor(r: Racket) {
    const b = blade(r.blade), keep = <T extends { dispose(): void }>(q: T) => (this.own.push(q), q), add = (g: THREE.BufferGeometry, m: THREE.Material, z = 0) => { const q = new THREE.Mesh(keep(g), m); q.position.z = z; q.castShadow = true; this.mesh.add(q); return q; }, uv = (g: THREE.BufferGeometry) => { const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 0.155 + 0.5, P.getY(i) / 0.16 + 0.5); return g; };
    const w = keep(wood(b.wood)), W = keep(new THREE.MeshStandardMaterial({ map: w, roughness: 0.6 })), G = keep(new THREE.MeshStandardMaterial({ color: b.grip, roughness: 0.75 })), side = (col: string, pips: boolean, shine: number) => { const t = keep(sheet(col, pips)); return keep(new THREE.MeshStandardMaterial({ map: t, roughness: shine })); };
    add(uv(new THREE.ExtrudeGeometry(outline(1), { depth: 0.006, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -0.003)), W); const f = rubber(r.fh), k = rubber(r.bh), R = () => uv(new THREE.ExtrudeGeometry(outline(0.985), { depth: 0.0032, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 1 })); add(R(), side(f.col, !!f.pips, f.pips ? 0.75 : 0.42), 0.003); const B = add(R(), side(backOf(r), !!k.pips, k.pips ? 0.75 : 0.42), -0.003); B.rotation.y = Math.PI;
    const neck = new THREE.Shape(); neck.moveTo(-0.034, -0.058); neck.quadraticCurveTo(-0.015, -0.078, -0.0125, -0.096); neck.lineTo(0.0125, -0.096); neck.quadraticCurveTo(0.015, -0.078, 0.034, -0.058); add(new THREE.ExtrudeGeometry(neck, { depth: 0.0062, bevelEnabled: false }).translate(0, 0, -0.0031), W);
    const h = new THREE.CylinderGeometry(0.0128, 0.0165, 0.1, 14, 4); h.scale(1, 1, 0.82); h.translate(0, -0.132, 0); add(h, G); const e = new THREE.CylinderGeometry(0.0168, 0.0165, 0.004, 14); e.scale(1, 1, 0.82); e.translate(0, -0.184, 0); add(e, W); this.mesh.matrixAutoUpdate = false;
  }
  /** middle, tip direction, forehand direction */
  put(at: ArrayLike<number>, tip: ArrayLike<number>, face: ArrayLike<number>) { this.y.set(tip[0], tip[1], tip[2]); this.z.set(face[0], face[1], face[2]); this.x.crossVectors(this.y, this.z).normalize(); this.z.crossVectors(this.x, this.y); this.m.makeBasis(this.x, this.y, this.z).setPosition(at[0], at[1], at[2]); this.mesh.matrix.copy(this.m); this.mesh.matrixWorldNeedsUpdate = true; }
  dispose() { for (const o of this.own) o.dispose(); }
}
