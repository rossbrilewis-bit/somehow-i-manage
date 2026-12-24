// Shapes for hands: flakes, rails, crimps, domes, loose blocks and gym resin. Made here, not modelled.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise, type Hold, type Kind, type Wall } from '../climb/wall';
import { LOOSE } from '../climb/climber';
type Shape = 'jug' | 'edge' | 'crimp' | 'sloper' | 'loose';
const SHAPES: Shape[] = ['jug', 'edge', 'crimp', 'sloper', 'loose'], sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** half sizes when the hold is one metre half-width: up and down, and out from the wall */
const DIM: Record<Shape, [number, number]> = { jug: [0.6, 0.78], edge: [0.42, 0.52], crimp: [0.5, 0.52], sloper: [0.92, 0.66], loose: [0.95, 0.72] };
/** x across, y up, z out of the wall. The rock surface is z = 0, and the top edge where fingers go is a little above y = 0. */
function shape(k: Shape, v: number, resin: boolean): THREE.BufferGeometry {
  const [h, d] = DIM[k], g = mergeVertices(new THREE.IcosahedronGeometry(1, resin ? 7 : 6).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position as THREE.BufferAttribute, C = new Float32Array(P.count * 3), s = v * 17 + SHAPES.indexOf(k) * 5, hard = resin ? 0.72 : k === 'loose' ? 0.3 : k === 'sloper' ? 0.95 : 0.52;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const box = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), f = 1 / (box * (1 - hard) + hard); x *= f; y *= f; z *= f; let chalk = 0; // between a ball and a box
    if (k === 'jug' || k === 'edge' || k === 'crimp') { const top = sat((y - 0.05) / 0.5), scoop = k === 'jug' ? 0.75 : k === 'edge' ? 0.4 : 0.22, in_ = sat(1 - Math.abs(z - 0.1) / 0.75) * sat(1.15 - Math.abs(x)); y -= top * scoop * in_; chalk = top * sat(1.2 - Math.abs(x)); if (y < 0) { x *= 1 + y * 0.35; z *= 1 + y * 0.42; } } else if (k === 'sloper') { chalk = sat(y * 1.3 + 0.2) * sat(1.2 - x * x); if (y < 0) z *= 1 + y * 0.3; } else chalk = sat(y * 2 - 0.4) * 0.8;
    const r = resin ? 0.05 : k === 'loose' ? 0.16 : 0.2, a = noise(x * 1.7 + s, y * 1.7 + z * 1.3, s) * r + (resin ? 0 : noise(x * 4.3, y * 4.1 + z * 3.7, s + 3) * r * 0.45); x *= 1 + a * 0.8; y *= 1 + a; z *= 1 + a; if (!resin && v % 2) x += y * 0.22 * (v % 4 === 1 ? 1 : -1);
    P.setXYZ(i, x, y * h - (k === 'sloper' ? h * 0.35 : h * 0.55), z * d + (k === 'sloper' ? -0.06 : 0.12) * d); const n = 0.86 + 0.2 * noise(x * 3 + s, y * 3, s + 9); C.set([n, chalk, sat(-y * 0.8)], i * 3);
  }
  const out = resin || k === 'sloper' ? g : g.toNonIndexed(); out.setAttribute('tone', new THREE.BufferAttribute(out === g ? C : pick(C, g.index!.array as Uint32Array), 3)); out.computeVertexNormals(); if (out !== g) soften(out, k === 'loose' ? 0.25 : 0.6); return out;
}
const pick = (a: Float32Array, idx: ArrayLike<number>) => { const o = new Float32Array(idx.length * 3); for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[idx[i] * 3 + k]; return o; };
/** part way between facets and smooth */
function soften(g: THREE.BufferGeometry, t: number) { const P = g.attributes.position, N = g.attributes.normal, m = new Map<string, [number, number, number]>(), key = (i: number) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; for (let i = 0; i < P.count; i++) { const k = key(i), v = m.get(k) ?? [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); m.set(k, v); } const a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { b.fromArray(m.get(key(i))!).normalize(); a.set(N.getX(i), N.getY(i), N.getZ(i)).lerp(b, t).normalize(); N.setXYZ(i, a.x, a.y, a.z); } }
const cache = new Map<string, THREE.BufferGeometry[]>();
const shapes = (k: Shape, resin: boolean) => { const id = k + resin; let g = cache.get(id); if (!g) cache.set(id, (g = [0, 1, 2, 3].map(v => shape(k, v, resin)))); return g; };
export interface HoldLook { resin: boolean; /** the line, and the spares */ line: string; spare: string; chalk: number; map?: THREE.Texture; nrm?: THREE.Texture }
/** every hold on a wall. Loose ones shake, then go. */
export class Holds {
  group = new THREE.Group(); private at = new Map<number, [THREE.InstancedMesh, number]>(); private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private R = new THREE.Matrix4(); private falling: { h: Hold; m: THREE.Mesh; vy: number; w: THREE.Vector3; t: number }[] = []; private mat: THREE.MeshStandardMaterial; private tall = 8; private bins: { y: number; m: THREE.InstancedMesh }[] = [];
  constructor(public wall: Wall, public look: HoldLook, private z: (x: number, y: number) => number) {
    const L = look, m = (this.mat = new THREE.MeshStandardMaterial({ roughness: L.resin ? 0.62 : 0.95, metalness: 0, map: L.map ?? null })), use = !!L.map; // instance colour: hue; alpha channel is not there, so chalk strength rides in a second attribute
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tone; attribute float dust; varying vec3 vTone; varying float vDust; varying vec3 vL, vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone; vDust = dust; vL = ( instanceMatrix * vec4( position, 1. ) ).xyz; vLn = normal;' + (use ? 'vMapUv = vL.xy * .55;' : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying float vDust; varying vec3 vL, vLn;\nfloat hs( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.2, 37.7 ) ) ) * 43758.5 ); }').replace('#include <map_fragment>', `${use ? "{ vec3 a = texture2D( map, vL.xy * .8 ).rgb, b = texture2D( map, vL.zy * .8 + .3 ).rgb; diffuseColor.rgb *= mix( a, b, smoothstep( .4, .8, abs( vLn.x ) ) ) * 1.35; }" : ""} diffuseColor.rgb *= vTone.x * ( 1. - .45 * vTone.z ); float g_ = hs( vL * 260. ) * .35 + hs( vL * 90. + 7. ) * .35 + .3, ch = smoothstep( .35, .95, vTone.y * vDust * 1.25 + ( g_ - .5 ) * .7 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .86, .86, .84 ), ch * .92 );`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, 1., ch );');
    }; m.customProgramCacheKey = () => 'hold' + use;
    const bins = new Map<string, Hold[]>(); for (const h of wall.holds) { if (h.kind === 'lip' || h.kind === 'bell') continue; const key = h.kind + ':' + Math.floor(h.seed * 4) + ':' + Math.floor(h.y / this.tall); (bins.get(key) ?? bins.set(key, []).get(key)!).push(h); } const a = new THREE.Color(L.line), b = new THREE.Color(L.spare), c = new THREE.Color();
    for (const [key, hs] of bins) { const [k, v, y] = key.split(':'), g = shapes(k as Shape, L.resin)[+v].clone(), I = new THREE.InstancedMesh(g, m, hs.length), dust = new Float32Array(hs.length); hs.forEach((h, i) => { this.place(h, 0, 0); I.setMatrixAt(i, this.M); c.copy(h.o >= 0 ? a : b); if (k === 'loose') c.multiply(new THREE.Color(L.resin ? '#ffffff' : '#c98d68')).multiplyScalar(0.95); if (!L.resin) c.multiplyScalar(0.92 + h.seed * 0.22); I.setColorAt(i, c); dust[i] = L.chalk * (h.o >= 0 ? 0.75 + h.seed * 0.25 : 0.2 + h.seed * 0.2); this.at.set(h.i, [I, i]); }); g.setAttribute('dust', new THREE.InstancedBufferAttribute(dust, 1)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.visible = false; this.bins.push({ y: (+y + 0.5) * this.tall, m: I }); this.group.add(I); }
  }
  private place(h: Hold, sx: number, spin: number) { const n = new THREE.Vector3(h.nx, h.ny * 0.6, h.nz).normalize(), up = new THREE.Vector3(0, 1, 0), x = up.cross(n).normalize(), y = new THREE.Vector3().crossVectors(n, x); this.R.makeBasis(x, y, n); this.Q.setFromRotationMatrix(this.R); if (spin) this.Q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin)); const r = h.r * (h.kind === 'crimp' ? 1.55 : 1.2) * (this.look.resin ? 1.12 : 1); this.M.compose(new THREE.Vector3(h.x + sx, h.y + 0.02, h.z - 0.05), this.Q, new THREE.Vector3(r, r, r)); void this.z; }
  /** weight: how long each loose one has been held. broke: the ones that went */
  update(y: number, dt: number, weight: Record<number, number>, broke: number[], tell?: (h: Hold) => void) {
    for (const b of this.bins) b.m.visible = Math.abs(b.y - y) < 20;
    for (const k in weight) { const i = +k, e = this.at.get(i), h = this.wall.holds[i]; if (!e) continue; if (broke.includes(i)) { if (this.gone.has(i)) continue; this.gone.add(i); this.M.makeScale(0, 0, 0); e[0].setMatrixAt(e[1], this.M); e[0].instanceMatrix.needsUpdate = true; this.drop(h, e); tell?.(h); } else if (!this.gone.has(i)) { const s = Math.min(1, weight[i] / LOOSE); this.place(h, (Math.random() - 0.5) * 0.02 * s, (Math.random() - 0.5) * 0.2 * s); e[0].setMatrixAt(e[1], this.M); e[0].instanceMatrix.needsUpdate = true; } }
    for (const i of this.gone) if (!broke.includes(i)) { const e = this.at.get(i)!; this.gone.delete(i); this.place(this.wall.holds[i], 0, 0); e[0].setMatrixAt(e[1], this.M); e[0].instanceMatrix.needsUpdate = true; }
    this.falling = this.falling.filter(f => { f.t += dt; f.vy -= 10.4 * dt; f.m.position.y += f.vy * dt; f.m.position.z += (0.9 + f.w.x * 0.1) * dt; f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; if (f.t > 3) { this.group.remove(f.m); return false; } return true; });
  }
  private gone = new Set<number>(); private plain = new THREE.MeshStandardMaterial({ color: '#8a5a40', roughness: 1 });
  private drop(h: Hold, e: [THREE.InstancedMesh, number]) { const c = new THREE.Color(); e[0].getColorAt(e[1], c); this.plain.color.copy(c).multiplyScalar(this.look.map ? 0.45 : 1); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(e[0].geometry, this.plain), s = i ? h.r * (0.2 + Math.random() * 0.25) : h.r * 0.9; m.scale.setScalar(s); m.position.set(h.x + (Math.random() - 0.5) * 0.2 * +!!i, h.y - i * 0.05, h.z + 0.05); m.castShadow = true; this.group.add(m); this.falling.push({ h, m, vy: -Math.random(), w: new THREE.Vector3(Math.random() * 8 - 2, Math.random() * 6 - 3, 0), t: 0 }); } }
  dispose() { for (const b of this.bins) { b.m.geometry.dispose(); b.m.dispose(); } this.mat.dispose(); this.plain.dispose(); }
}
export type { Kind };
