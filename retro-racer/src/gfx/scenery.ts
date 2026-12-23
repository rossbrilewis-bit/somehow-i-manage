import * as THREE from 'three';
import { Geo, type Light } from './geo';
import { noise2, rng } from '../sim/util';
import type { Theme } from './themes';

export const worldMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });
export const add = (parent: THREE.Object3D, g: Geo, mat: THREE.Material) => { if (!g.pos.length) return; const m = new THREE.Mesh(g.build(false), mat); m.matrixAutoUpdate = false; parent.add(m); };

export function skyDome(t: Theme) {
  const w = 1024, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h * 0.56); g.addColorStop(0, t.sky[0]); g.addColorStop(0.62, t.sky[1]); g.addColorStop(1, t.sky[2]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = rng(11);
  if (t.stars) for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.fillRect(r() * w, r() * h * 0.4, 1, 1); }
  // Clouds: fractal noise, lit from above. Built on a small grid and scaled up.
  const cw = 512, ch = 200, q = document.createElement('canvas'); q.width = cw; q.height = ch; const x = q.getContext('2d')!, im = x.createImageData(cw, ch), col = new THREE.Color(t.cloudCol).convertLinearToSRGB(), base = new THREE.Color(t.sky[1]).convertLinearToSRGB(); void base;
  const f = (u: number, v: number) => { let s = 0, a = 0.5, k = 1; for (let o = 0; o < 5; o++) { const P = 22 * k, ux = u * P; const n0 = noise2(ux, v * P * 0.42, o * 17), n1 = noise2(ux - P, v * P * 0.42, o * 17); s += a * (n0 * (1 - u) + n1 * u); a *= 0.52; k *= 2.1; k = Math.round(k); } return s; };
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const u = i / cw, v = j / ch, d = f(u, v * 1.7), th = 0.62 - t.clouds * 0.2 + (1 - v) * 0.06, a = Math.min(1, Math.max(0, (d - th) * 9)) * Math.min(1, v * 4) * Math.min(1, (1 - v) * 9);
    const lit = Math.min(1, Math.max(0.72, 0.86 + (d - f(u, v * 1.7 - 0.05)) * 2.2)), p = (j * cw + i) * 4;
    im.data[p] = col.r * 255 * lit; im.data[p + 1] = col.g * 255 * lit; im.data[p + 2] = col.b * 255 * Math.min(1, lit * 1.05); im.data[p + 3] = a * 255;
  }
  x.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(q, 0, 0, cw, ch, 0, 20, w, 240);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; m.frustumCulled = false; return m;
}
/** Ring of far mountains so the horizon is never empty. */
export function peaks(t: Theme, L: Light, cx: number, cz: number, R: number, y = -10) {
  const g = new Geo(L), r = rng(5), n = 46;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 0.1, d = R * (0.95 + r() * 0.35), h = R * (0.09 + r() * 0.15), w = R * (0.13 + r() * 0.1); g.cone(cx + Math.cos(a) * d, y, cz + Math.sin(a) * d, w, h, 6, t.peaks[i % t.peaks.length], 0, r() * 3); if (t.peaks[0] === '#c9dcf2') g.cone(cx + Math.cos(a) * d, y + h * 0.66, cz + Math.sin(a) * d, w * 0.36, h * 0.36, 6, '#ffffff', 0, r() * 3); }
  return g;
}
export function treeGeo(kind: string, col: string, L: Light) {
  const g = new Geo(L);
  if (kind === 'pine' || kind === 'snowpine') { g.cone(0, 0, 0, 0.32, 1.4, 5, '#6b4526', 0.24); g.cone(0, 1.1, 0, 2.1, 3.6, 7, col); g.cone(0, 3, 0, 1.6, 3.2, 7, col, 0, 0.4); g.cone(0, 4.8, 0, 1.05, 2.9, 7, col, 0, 0.9); if (kind === 'snowpine') { g.cone(0, 3.1, 0, 1.45, 1.6, 7, '#ffffff', 0, 0.2); g.cone(0, 5.6, 0, 0.8, 2.2, 7, '#ffffff', 0, 0.6); } }
  else if (kind === 'round') { g.cone(0, 0, 0, 0.35, 2.2, 5, '#6b4a30', 0.26); blob(g, 0, 3.7, 0, 2.2, col, 3); blob(g, 1.1, 3.0, 0.5, 1.3, col, 7); blob(g, -1, 3.1, -0.6, 1.4, col, 9); }
  else if (kind === 'palm') { let px = 0; for (let i = 0; i < 5; i++) { const nx = px + 0.16 * i; g.loft([[-0.2, 0.2, i * 1.5, 0.17, i * 1.5 + 1.5], [0.2, 0.2, i * 1.5, 0.17, i * 1.5 + 1.5]], '#a9794a', '#a9794a', (px + nx) / 2); px = nx; } for (let i = 0; i < 8; i++) { const a = i * 0.785, c = Math.cos(a), s = Math.sin(a), P = (d: number, y: number, w: number): [number, number, number] => [px + c * d - s * w, y, s * d + c * w]; for (const f of [1, -1]) { g.quad(P(0, 7.6, 0), P(1.6, 8.1, 0.45 * f), P(3.2, 7, 0.1 * f), P(1.6, 8.3, 0), col); g.quad(P(0, 7.6, 0), P(1.6, 8.3, 0), P(3.2, 7, 0.1 * f), P(1.6, 8.1, 0.45 * f), col, 0.8); } } }
  else if (kind === 'cactus') { g.cone(0, 0, 0, 0.42, 4.2, 6, col, 0.34); g.box(0.75, 1.6, 0, 0.9, 0.4, 0.42, col); g.box(1.05, 1.6, 0, 0.42, 1.7, 0.42, col); g.box(-0.7, 2.1, 0, 0.8, 0.4, 0.42, col); g.box(-0.95, 2.1, 0, 0.42, 1.3, 0.42, col); }
  else if (kind === 'rock') { blob(g, 0, 0.7, 0, 1.9, col, 4); blob(g, 1.3, 0.4, 0.8, 1.1, col, 6); }
  else { g.cone(0, 0, 0, 0.3, 4.4, 5, col, 0.12); g.loft([[-0.1, 0.1, 2.4, 0.08, 2.6], [1.5, 0.05, 3.7, 0.04, 3.8]], col); g.loft([[-1.4, 0.05, 4, 0.04, 4.1], [0.1, 0.1, 3, 0.08, 3.2]], col); }
  return g.build(false);
}
export function blob(g: Geo, x: number, y: number, z: number, r: number, col: string, seed: number) {
  const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'), v = (i: number): [number, number, number] => { const a = ico.getX(i), b = ico.getY(i), c = ico.getZ(i), k = r * (0.82 + 0.36 * noise2(a * 3 + seed, b * 3 + c * 5, seed)); return [x + a * k, y + b * k * 0.86, z + c * k]; };
  for (let i = 0; i < ico.count; i += 3) g.tri(v(i), v(i + 1), v(i + 2), col);
}
export function instances(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; y: number; z: number; s: number; a: number }[]) {
  // Split into regions so whole patches of forest can be culled.
  const cells = new Map<string, typeof list>(); for (const q of list) { const k = Math.floor(q.x / 260) + ',' + Math.floor(q.z / 260); (cells.get(k) ?? cells.set(k, []).get(k)!).push(q); }
  const o = new THREE.Object3D();
  for (const c of cells.values()) { const m = new THREE.InstancedMesh(geo, mat, c.length); c.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.y = q.a; o.scale.set(q.s, q.s * (0.9 + ((i * 7) % 5) * 0.06), q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); parent.add(m); }
}
/** City blocks with lit or glazed windows, all in one textured mesh per region. */
export function windowsTex(night: boolean) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d')!, r = rng(3); c.fillStyle = night ? '#443f86' : '#ffffff'; c.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { c.fillStyle = night ? (r() < 0.5 ? ['#fff4b8', '#ffdc70', '#aef6ff', '#ffb0e0'][Math.floor(r() * 4)] : '#1d1846') : ['#4d7fa8', '#6fa4c9', '#3b678c'][Math.floor(r() * 3)]; c.fillRect(x * 16 + 3, y * 16 + 4, 10, 9); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; return t;
}
export function building(g: Geo, x: number, y: number, z: number, w: number, h: number, l: number, yaw: number, col: string, roof: string) {
  g.push(x, y, z, yaw); const a = w / 2, b = l / 2; const F = (p: [number, number, number], q: [number, number, number], len: number) => { const u = Math.max(1, Math.round(len / 26)), v = Math.max(1, Math.round(h / 52 * 2) / 2); g.quad(p, q, [q[0], h, q[2]], [p[0], h, p[2]], col); g.uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v); };
  F([-a, 0, b], [a, 0, b], w); F([a, 0, -b], [-a, 0, -b], w); F([a, 0, b], [a, 0, -b], l); F([-a, 0, -b], [-a, 0, b], l);
  const R = (x0: number, x1: number, z0: number, z1: number, Y: number) => { g.quad([x0, Y, z1], [x1, Y, z1], [x1, Y, z0], [x0, Y, z0], roof); for (let i = 0; i < 6; i++) g.uv.push(0.01, 0.01); }; R(-a, a, -b, b, h); g.pop();
}
const BRANDS: [string, string, string][] = [['TURBO COLA', '#e0231c', '#ffffff'], ['APEX TYRES', '#ffd500', '#141414'], ['NITRO FUEL', '#0c7bdc', '#ffffff'], ['PIXEL PIZZA', '#ff7a1a', '#ffffff'], ['GRIPWORKS', '#141414', '#3dff7c'], ['SODA POP', '#ff4fa3', '#ffffff'], ['RIVET TOOLS', '#f4f1ea', '#c4251a'], ['MOTOR TV', '#4a1fb8', '#ffe14a']];
let boards: THREE.CanvasTexture | null = null;
export function boardTex() {
  if (boards) return boards; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle';
  BRANDS.forEach((b, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; c.fillStyle = b[1]; c.fillRect(x, y, 512, 128); c.save(); c.translate(x + 256, y + 68); c.transform(1, 0, -0.18, 1, 0, 0); c.fillStyle = b[2]; c.font = '64px "Rubik Mono One", sans-serif'; const w = c.measureText(b[0]).width; c.scale(Math.min(1, 470 / w), 1); c.fillText(b[0], 0, 0); c.restore(); });
  boards = new THREE.CanvasTexture(cv); boards.colorSpace = THREE.SRGBColorSpace; boards.anisotropy = 4; return boards;
}
/** Billboard face; board i of 8. Winding faces +z in local space. */
export function board(g: Geo, i: number, w: number, h: number, y: number, z = 0) { const u = (i % 2) * 0.5, v = 1 - (Math.floor((i % 8) / 2) + 1) * 0.25; g.quad([-w / 2, y, z], [w / 2, y, z], [w / 2, y + h, z], [-w / 2, y + h, z], '#ffffff', 1, true); g.uv.push(u, v, u + 0.5, v, u + 0.5, v + 0.25, u, v, u + 0.5, v + 0.25, u, v + 0.25); }
export function crowd(g: Geo, w: number, rows: number, seed: number) {
  const r = rng(seed); g.loft([[0, w / 2, 0, w / 2, 0.8], [rows * 1.1, w / 2, 0, w / 2, 0.8 + rows * 0.75]], '#8a8f9a', '#b9bec8');
  for (let j = 0; j < rows; j++) for (let x = -w / 2 + 0.6; x < w / 2 - 0.5; x += 0.95) if (r() < 0.82) { const c = ['#e0231c', '#ffd500', '#0c7bdc', '#ffffff', '#ff7a1a', '#2fbf4a', '#ff4fa3'][Math.floor(r() * 7)], y = 0.9 + j * 0.75, z = j * 1.1 + 0.5; g.quad([x + 0.6, y, z], [x, y, z], [x, y + 0.75, z], [x + 0.6, y + 0.75, z], c); g.quad([x + 0.45, y + 0.75, z], [x + 0.15, y + 0.75, z], [x + 0.15, y + 1.08, z], [x + 0.45, y + 1.08, z], '#e9b48c'); }
  g.box(-w / 2, 0, rows * 1.1, 0.4, rows * 0.75 + 5, 0.4, '#dfe3ea'); g.box(w / 2, 0, rows * 1.1, 0.4, rows * 0.75 + 5, 0.4, '#dfe3ea'); g.loft([[-1, w / 2 + 1, rows * 0.75 + 4.2, w / 2 + 1, rows * 0.75 + 4.5], [rows * 1.1 + 1, w / 2 + 1, rows * 0.75 + 5, w / 2 + 1, rows * 0.75 + 5.3]], '#e0231c', '#f4f1ea');
}
