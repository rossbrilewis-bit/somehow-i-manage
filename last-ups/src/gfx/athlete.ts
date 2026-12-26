// Loads an athlete, paints their kit and drives the skinned mesh from a Rig.
import * as THREE from 'three';
import { J, NJ, Rig } from '../anim/pose';
export interface Kit { shirt: string; legs: string; shoes: string; trim: string; name?: string; num?: number | string; style?: number; cap?: string; team?: string }
interface Head { nv: number; ni: number; bind: number[][]; rest: number[][]; align: number[][]; parent: number[]; top: number }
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
let R: THREE.WebGLRenderer;
/** Kits are painted by the graphics chip, so it needs the renderer once. */
export const paintWith = (r: THREE.WebGLRenderer) => { R = r; };
const SPAN = 1.24;
/** Front and back of the shirt drawn flat, side by side, SPAN metres square each, centred on the chest. */
function design(k: Kit) {
  const c = document.createElement('canvas'), N = 768; c.width = N * 2; c.height = N; const g = c.getContext('2d')!, st = k.style ?? 0; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const back of [0, 1]) {
    g.save(); g.beginPath(); g.rect(back * N, 0, N, N); g.clip(); g.translate(back * N + N / 2, N / 2); g.scale(N / SPAN, N / SPAN); g.fillStyle = k.shirt; g.fillRect(-1, -1, 2, 2); g.fillStyle = k.trim;
    if (st === 9) { g.globalAlpha = 0.75; for (let x = -0.612; x < 0.7; x += 0.036) g.fillRect(x, -1, 0.0045, 2); g.globalAlpha = 1; }
    if (st === 7) { g.fillRect(-1, -1, 0.8, 2); g.fillRect(0.2, -1, 1, 2); g.fillStyle = k.shirt; g.fillRect(-0.2, -1, 0.012, 2); }
    if (st === 8) { g.fillRect(-0.235, -1, 0.014, 2); g.fillRect(0.221, -1, 0.014, 2); }
    if (!back && st) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(-0.003, -1, 0.006, 2); g.fillStyle = 'rgba(255,255,255,.75)'; for (let y = -0.22; y < 0.4; y += 0.085) { g.beginPath(); g.arc(0.008, y, 0.006, 0, 7); g.fill(); } }
    const ink = st === 0 ? '#2f3540' : st === 7 || st === 8 || st === 9 ? k.trim : k.trim, say = (t: string, x: number, y: number, px: number, w: number, slant = 0) => { g.font = `800 100px "Rokkitt", serif`; g.save(); g.translate(x, y); g.transform(1, slant, 0, 1, 0, 0); g.scale(px / 100, px / 100); g.lineWidth = w; g.strokeStyle = k.shirt; g.fillStyle = ink; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); };
    if (k.num != null) { if (back) { say(String(k.num), 0, 0.05, 0.27, 8); if (k.name) say(k.name.toUpperCase(), 0, -0.13, Math.min(0.075, 0.55 / k.name.length), 14); } else { if (k.team) say(k.team, 0, -0.045, Math.min(0.115, 0.5 / k.team.length), 10, -0.09); say(String(k.num), 0.1, 0.09, 0.09, 10); } } g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
/** Neutral cloth times the kit: worked out for every texel from where it sits on the body, so designs run straight across seams. */
function paint(m: Model, k: Kit, size = 1024) {
  const tex = (i: HTMLImageElement) => { const t = new THREE.Texture(i); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, rgb = (h: string) => { const v = parseInt(h.slice(1), 16); return new THREE.Vector3((v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
  const b = m.head.bind, mid = b[1][1] + (b[4][1] - b[1][1]) * 0.62, u = { base: { value: tex(m.base) }, mask: { value: tex(m.mask) }, art: { value: design(k) }, shirt: { value: rgb(k.shirt) }, legs: { value: rgb(k.legs) }, shoes: { value: rgb(k.shoes) }, mid: { value: mid }, flat_: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: 'uniform float flat_; varying vec2 vT; varying vec3 vP; varying float vN; void main(){ vT = flat_ > .5 ? position.xy * .5 + .5 : uv; vP = position; vN = normal.z; gl_Position = vec4( vT * 2. - 1., 0., 1. ); }',
    fragmentShader: `uniform sampler2D base, mask, art; uniform vec3 shirt, legs, shoes; uniform float mid, flat_; varying vec2 vT; varying vec3 vP; varying float vN;
      void main(){ vec4 c = texture2D( base, vT ); if ( vT.x < .5 ) { vec3 k = texture2D( mask, vec2( vT.x * 2., vT.y ) ).rgb, s = shirt; if ( flat_ < .5 ) { bool bk = vN < 0.; vec2 q = vec2( ( bk ? -vP.x : vP.x ), mid - vP.y ) / ${SPAN.toFixed(2)} + .5; s = texture2D( art, vec2( ( clamp( q.x, .002, .998 ) + ( bk ? 1. : 0. ) ) * .5, q.y ) ).rgb; }
        c.rgb *= mix( vec3( 1. ), s, k.r ) * mix( vec3( 1. ), legs, k.g ) * mix( vec3( 1. ), shoes, k.b ); }
        gl_FragColor = vec4( mix( c.rgb / 12.92, pow( ( c.rgb + .055 ) / 1.055, vec3( 2.4 ) ), step( .04045, c.rgb ) ), c.a ); }` });
  const rt = new THREE.WebGLRenderTarget(size, size / 2, { colorSpace: THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), body = new THREE.Mesh(m.geo, mat); quad.frustumCulled = body.frustumCulled = false;
  const keep = R.getRenderTarget(), ac = R.autoClear, st = R.getScissorTest(); R.autoClear = false; R.setScissorTest(false); rt.texture.generateMipmaps = false; R.setRenderTarget(rt); R.render(quad, cam); u.flat_.value = 0; rt.texture.generateMipmaps = true; R.render(body, cam); R.setRenderTarget(keep); R.autoClear = ac; R.setScissorTest(st);
  for (const t of [u.base, u.mask, u.art]) t.value.dispose(); mat.dispose(); quad.geometry.dispose(); return rt;
}
export class Athlete {
  private kit: THREE.WebGLRenderTarget; mesh: THREE.SkinnedMesh; rig: Rig; bones: THREE.Bone[] = []; mat: THREE.MeshStandardMaterial; height: number; /** leave out whatever is closer to the lens than this */ near = { value: 0 }; /** 1 = seen from inside: only the arms, though the shadow keeps the rest */ first = { value: 0 };
  private constructor(m: Model, public id: string, kit: Kit, size: number) {
    const h = m.head; this.rig = new Rig(h.rest, h.parent); this.height = h.top; const inv: THREE.Matrix4[] = [], q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (let j = 0; j < NJ; j++) { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; this.bones.push(b); q.fromArray(h.align[j]); inv.push(new THREE.Matrix4().compose(new THREE.Vector3(), q, one).multiply(new THREE.Matrix4().makeTranslation(-h.bind[j][0], -h.bind[j][1], -h.bind[j][2]))); }
    this.kit = paint(m, kit, size); this.mat = new THREE.MeshStandardMaterial({ map: this.kit.texture, normalMap: m.nrm, roughness: 1, metalness: 0, alphaTest: 0.35, side: THREE.DoubleSide });
    // the normal map keeps roughness in its blue channel, so height is worked back out in the shader
    this.mat.onBeforeCompile = s => {
      s.uniforms.near_ = this.near; s.uniforms.first_ = this.first; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHead;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvHead = dot( skinWeight, step( abs( skinIndex - 8.0 ), vec4( 1.1 ) ) + step( abs( skinIndex - 12.0 ), vec4( 1.1 ) ) + step( 21.5, skinIndex ) );'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float near_, first_; varying float vHead;').replace('#include <map_fragment>', 'if ( first_ > 0.5 && vHead < 0.92 ) discard; if ( length( vViewPosition ) < near_ * ( 0.75 + 0.5 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) ) ) discard;\n#include <map_fragment>').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0 ); mapN.y = -mapN.y; mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( texture2D( normalMap, vNormalMapUv ).z + 0.08, 0.3, 1.0 );');
    };
    this.mesh = new THREE.SkinnedMesh(m.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.mesh.matrixAutoUpdate = false;
  }
  static async load(id: string, kit: Kit, size = 1024) { return new Athlete(await loadModel(id), id, kit, size); }
  /** copy the rig onto the mesh */
  pose() { const { g, p } = this.rig; for (let j = 0; j < NJ; j++) { const e = this.bones[j].matrixWorld.elements, k = j * 4, x = g[k], y = g[k + 1], z = g[k + 2], w = g[k + 3]; e[0] = 1 - 2 * (y * y + z * z); e[1] = 2 * (x * y + z * w); e[2] = 2 * (x * z - y * w); e[4] = 2 * (x * y - z * w); e[5] = 1 - 2 * (x * x + z * z); e[6] = 2 * (y * z + x * w); e[8] = 2 * (x * z + y * w); e[9] = 2 * (y * z - x * w); e[10] = 1 - 2 * (x * x + y * y); e[12] = p[j * 3]; e[13] = p[j * 3 + 1]; e[14] = p[j * 3 + 2]; } if (this.rig.long !== 1) for (const j of [J.LArm, J.LFore, J.RArm, J.RFore]) this.stretch(j, this.rig.long); }
  /** draw a bone longer, along its own length */
  private stretch(j: number, k: number) { const e = this.bones[j].matrixWorld.elements, o = this.rig.off, c = (j + 1) * 3, l = Math.hypot(o[c], o[c + 1], o[c + 2]), x = o[c] / l, y = o[c + 1] / l, z = o[c + 2] / l; for (let r = 0; r < 3; r++) { const d = (e[r] * x + e[r + 4] * y + e[r + 8] * z) * (k - 1); e[r] += d * x; e[r + 4] += d * y; e[r + 8] += d * z; } }
  dispose() { this.kit.dispose(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
