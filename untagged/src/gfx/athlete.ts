// Loads an athlete, paints their kit and drives the skinned mesh from a Rig.
import * as THREE from 'three';
import { NJ, Rig } from '../anim/pose';
export interface Kit { shirt: string; legs: string; shoes: string; trim: string; name?: string; num?: number | string; style?: number }
interface Head { nv: number; ni: number; bind: number[][]; rest: number[][]; align: number[][]; parent: number[]; spots: Record<string, number[]>; top: number }
interface Model { head: Head; geo: THREE.BufferGeometry; base: HTMLImageElement; mask: HTMLImageElement; nrm: THREE.Texture }
const cache = new Map<string, Promise<Model>>();
export const img = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
export const bytes = (u: string) => new Promise<ArrayBuffer>((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', u); x.responseType = 'arraybuffer'; x.onload = () => (x.response && x.response.byteLength ? ok(x.response) : no(new Error(u))); x.onerror = () => no(new Error(u)); x.send(); });
export function loadModel(id: string): Promise<Model> {
  let m = cache.get(id); if (!m) cache.set(id, (m = (async () => {
    const [buf, base, mask, n] = await Promise.all([bytes(`a/people/${id}.bin`), img(`a/people/${id}_c.webp`), img(`a/people/${id}_m.webp`), img(`a/people/${id}_n.webp`)]);
    const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as Head; let o = 4 + hl; const { nv, ni } = head, take = <T>(C: any, n: number, sz: number): T => { const r = new C(buf, o, n); o += n * sz; return r; };
    const p16 = take<Int16Array>(Int16Array, nv * 4, 2), pos = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p16[i * 4 + k] / 10000;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(take<Int8Array>(Int8Array, nv * 4, 1), 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(take<Uint16Array>(Uint16Array, nv * 2, 2), 2, true)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(take<Uint8Array>(Uint8Array, nv * 4, 1), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(take<Uint8Array>(Uint8Array, nv * 4, 1), 4, true)); geo.setIndex(new THREE.BufferAttribute(take<Uint16Array>(Uint16Array, ni, 2), 1));
    const nrm = new THREE.Texture(n); nrm.flipY = false; nrm.anisotropy = 4; nrm.needsUpdate = true; return { head, geo, base, mask, nrm };
  })())); return m;
}
/** Neutral cloth multiplied by the team's colours, with stripes, a number and a name. */
function paint(m: Model, k: Kit) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d')!; g.drawImage(m.base, 0, 0);
  const mc = document.createElement('canvas'); mc.width = mc.height = 512; const mg = mc.getContext('2d', { willReadFrequently: true })!; mg.drawImage(m.mask, 0, 0, 512, 512); const src = mg.getImageData(0, 0, 512, 512).data;
  const layer = (ch: number, draw: (g: CanvasRenderingContext2D) => void) => { const l = document.createElement('canvas'); l.width = l.height = 1024; const a = l.getContext('2d')!, id = mg.createImageData(512, 512); for (let i = 0; i < src.length; i += 4) { id.data[i + 3] = src[i + ch]; } mg.putImageData(id, 0, 0); a.drawImage(mc, 0, 0, 1024, 1024); a.globalCompositeOperation = 'source-atop'; draw(a); g.globalCompositeOperation = 'multiply'; g.drawImage(l, 0, 0); g.globalCompositeOperation = 'source-over'; };
  const on = (a: CanvasRenderingContext2D, s: number[], dx: number, dy: number, f: () => void) => { a.save(); a.setTransform(s[2], s[3], -s[4], -s[5], s[0] + s[2] * dx + s[4] * dy, s[1] + s[3] * dx + s[5] * dy); f(); a.restore(); }; // metres on the shirt, y down
  layer(0, a => {
    a.fillStyle = k.shirt; a.fillRect(0, 0, 1024, 1024); const { back, chest } = m.head.spots; a.textAlign = 'center'; a.textBaseline = 'middle';
    for (const [s, f] of [[back, -1], [chest, 1]] as const) on(a, s, 0, 0, () => {
      a.scale(f < 0 ? -1 : 1, 1); a.fillStyle = k.trim; const st = k.style ?? 0;
      if (st === 1) { a.fillRect(-0.5, 0.06, 1, 0.045); a.fillRect(-0.5, 0.13, 1, 0.018); } else if (st === 2) { a.beginPath(); a.moveTo(-0.5, -0.2); a.lineTo(-0.5, -0.32); a.lineTo(0.5, 0.18); a.lineTo(0.5, 0.3); a.fill(); } else if (st === 3) { for (let x = -0.45; x < 0.5; x += 0.13) a.fillRect(x, -0.5, 0.035, 1); } else if (st === 4) { a.fillRect(-0.5, 0.12, 1, 0.5); }
    });
    if (k.num != null) { a.lineJoin = 'round'; on(a, back, 0, 0, () => { a.scale(-1, 1); a.font = '700 0.24px "Barlow Condensed", sans-serif'; a.lineWidth = 0.02; a.strokeStyle = k.shirt; a.fillStyle = k.trim; a.strokeText(String(k.num), 0, 0.04); a.fillText(String(k.num), 0, 0.04); if (k.name) { a.font = '700 0.062px "Barlow Condensed", sans-serif'; a.strokeText(k.name.toUpperCase(), 0, -0.135); a.fillText(k.name.toUpperCase(), 0, -0.135); } }); on(a, chest, 0, 0, () => { a.font = '700 0.1px "Barlow Condensed", sans-serif'; a.lineWidth = 0.012; a.strokeStyle = k.shirt; a.fillStyle = k.trim; a.strokeText(String(k.num), 0, 0.02); a.fillText(String(k.num), 0, 0.02); }); }
  });
  layer(1, a => { a.fillStyle = k.legs; a.fillRect(0, 0, 1024, 1024); }); layer(2, a => { a.fillStyle = k.shoes; a.fillRect(0, 0, 1024, 1024); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class Athlete {
  mesh: THREE.SkinnedMesh; rig: Rig; bones: THREE.Bone[] = []; mat: THREE.MeshStandardMaterial; height: number;
  private constructor(m: Model, kit: Kit) {
    const h = m.head; this.rig = new Rig(h.rest, h.parent); this.height = h.top; const inv: THREE.Matrix4[] = [], q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (let j = 0; j < NJ; j++) { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; this.bones.push(b); q.fromArray(h.align[j]); inv.push(new THREE.Matrix4().compose(new THREE.Vector3(), q, one).multiply(new THREE.Matrix4().makeTranslation(-h.bind[j][0], -h.bind[j][1], -h.bind[j][2]))); }
    this.mat = new THREE.MeshStandardMaterial({ map: paint(m, kit), normalMap: m.nrm, roughness: 1, metalness: 0, alphaTest: 0.35, side: THREE.DoubleSide });
    // the normal map keeps roughness in its blue channel, so height is worked back out in the shader
    this.mat.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0 ); mapN.y = -mapN.y; mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( texture2D( normalMap, vNormalMapUv ).z + 0.08, 0.3, 1.0 );');
    };
    this.mesh = new THREE.SkinnedMesh(m.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.mesh.matrixAutoUpdate = false;
  }
  static async load(id: string, kit: Kit) { return new Athlete(await loadModel(id), kit); }
  repaint = async (id: string, kit: Kit) => { this.mat.map?.dispose(); this.mat.map = paint(await loadModel(id), kit); };
  /** copy the rig onto the mesh */
  pose() { const { g, p } = this.rig; for (let j = 0; j < NJ; j++) { const e = this.bones[j].matrixWorld.elements, k = j * 4, x = g[k], y = g[k + 1], z = g[k + 2], w = g[k + 3]; e[0] = 1 - 2 * (y * y + z * z); e[1] = 2 * (x * y + z * w); e[2] = 2 * (x * z - y * w); e[4] = 2 * (x * y - z * w); e[5] = 1 - 2 * (x * x + z * z); e[6] = 2 * (y * z + x * w); e[8] = 2 * (x * z + y * w); e[9] = 2 * (y * z - x * w); e[10] = 1 - 2 * (x * x + y * y); e[12] = p[j * 3]; e[13] = p[j * 3 + 1]; e[14] = p[j * 3 + 2]; } }
  dispose() { this.mat.map?.dispose(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
