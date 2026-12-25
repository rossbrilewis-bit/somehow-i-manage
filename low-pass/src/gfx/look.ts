// How each place is lit and coloured, and the haze that everything far away fades into.
import * as THREE from 'three';
import type { Land } from '../sim/courses';
import paint from './paint.json';
type V3 = [number, number, number];
export interface Look { a: string; b: string; rock: string; ta: V3; tb: V3; tr: V3; /** texture repeats, metres */ sa: number; sr: number; sun: V3; amb: V3; den: number; deep: V3; shoal: V3; turn: number; night: number; tree: V3 | null; clouds: number; steep: [number, number] }
export const LOOKS: Record<Land, Look> = {
  fjord: { a: 'grass', b: 'gravel', rock: 'moss', ta: [0.2, 0.3, 0.1], tb: [0.36, 0.33, 0.27], tr: [0.3, 0.31, 0.29], sa: 46, sr: 80, sun: [1.75, 1.62, 1.4], amb: [0.42, 0.52, 0.66], den: 0.00017, deep: [0.015, 0.09, 0.13], shoal: [0.1, 0.34, 0.33], turn: 2.2, night: 0, tree: [0.07, 0.15, 0.07], clouds: 0.5, steep: [0.62, 0.84] },
  gulch: { a: 'redsand', b: 'stone', rock: 'redrock', ta: [0.6, 0.27, 0.13], tb: [0.72, 0.42, 0.24], tr: [0.6, 0.25, 0.12], sa: 60, sr: 74, sun: [1.95, 1.62, 1.2], amb: [0.42, 0.42, 0.5], den: 0.00016, deep: [0.1, 0.2, 0.18], shoal: [0.4, 0.4, 0.28], turn: 0.5, night: 0, tree: [0.24, 0.24, 0.11], clouds: 0.15, steep: [0.7, 0.9] },
  port: { a: 'tar', b: 'gravel', rock: 'crag', ta: [0.13, 0.13, 0.16], tb: [0.2, 0.17, 0.16], tr: [0.2, 0.17, 0.17], sa: 40, sr: 80, sun: [1.35, 0.72, 0.45], amb: [0.3, 0.29, 0.46], den: 0.0002, deep: [0.03, 0.05, 0.1], shoal: [0.13, 0.13, 0.18], turn: 3.6, night: 1, tree: null, clouds: 0, steep: [0.6, 0.85] },
  snow: { a: 'snow', b: 'snow', rock: 'crag', ta: [0.8, 0.86, 0.94], tb: [0.62, 0.74, 0.86], tr: [0.24, 0.24, 0.27], sa: 70, sr: 86, sun: [1.35, 1.22, 1.04], amb: [0.36, 0.46, 0.64], den: 0.00018, deep: [0.04, 0.16, 0.22], shoal: [0.3, 0.55, 0.62], turn: 4.4, night: 0, tree: [0.06, 0.12, 0.1], clouds: 0.45, steep: [0.66, 0.86] },
  ember: { a: 'ash', b: 'sand', rock: 'basalt', ta: [0.115, 0.1, 0.095], tb: [0.13, 0.115, 0.11], tr: [0.13, 0.105, 0.1], sa: 44, sr: 84, sun: [2.3, 1.15, 0.55], amb: [0.42, 0.33, 0.42], den: 0.00019, deep: [0.02, 0.07, 0.1], shoal: [0.08, 0.2, 0.2], turn: 5.4, night: 0.5, tree: [0.05, 0.075, 0.04], clouds: 0.3, steep: [0.62, 0.86] },
  salt: { a: 'cracked', b: 'cracked', rock: 'pale', ta: [0.76, 0.72, 0.64], tb: [0.84, 0.82, 0.77], tr: [0.56, 0.38, 0.26], sa: 52, sr: 80, sun: [1.45, 1.32, 1.1], amb: [0.42, 0.47, 0.55], den: 0.00015, deep: [0.1, 0.3, 0.34], shoal: [0.4, 0.62, 0.62], turn: 1.2, night: 0, tree: null, clouds: 0.4, steep: [0.66, 0.88] },
};
type Sky = { sun: number[]; fog: number[]; glow: number[]; top: number[]; v: number };
export const SKIES = paint.sky as Record<Land, Sky>, MEANS = paint.tex as Record<string, number[]>;
/** shared by every material, so changing course changes them all */
export const haze = { uFog: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() }, uDen: { value: 0.0002 }, uT: { value: 0 }, uNoise: { value: null as THREE.Texture | null }, uCloud: { value: 0 }, uNight: { value: 0 } };
export const HAZE = `uniform vec3 uFog,uGlow,uSun,uSunC,uAmb;uniform float uDen,uT,uCloud,uNight;uniform sampler2D uNoise;
vec3 hazed(vec3 c,vec3 rel){float d=length(rel);vec2 h=normalize(uSun.xz);float g=max(dot(rel.xz/max(length(rel.xz),1.),h),0.);g*=g*g;float a=1.-exp(-pow(d*uDen,1.5)*3.2);return mix(c,mix(uFog,uGlow,g),a*.985);}
float clouds(vec2 p){return uCloud>0.?1.-uCloud*smoothstep(.45,.62,texture2D(uNoise,p/5200.+uT*vec2(.0011,.0006)).r):1.;}`;
export function useLook(id: Land) {
  const L = LOOKS[id], S = SKIES[id], a = Math.atan2(S.sun[2], S.sun[0]) + L.turn, h = Math.hypot(S.sun[0], S.sun[2]), up = Math.max(S.sun[1], 0.24), k = Math.sqrt(1 - up * up) / h; haze.uSun.value.set(Math.cos(a) * h * k, up, Math.sin(a) * h * k); haze.uFog.value.fromArray(S.fog); haze.uGlow.value.fromArray(S.glow); haze.uSunC.value.fromArray(L.sun); haze.uAmb.value.fromArray(L.amb); haze.uDen.value = L.den; haze.uCloud.value = L.clouds; haze.uNight.value = L.night; return L;
}
const load = (u: string) => new Promise<THREE.Texture>((ok, no) => new THREE.TextureLoader().load(u, ok, undefined, () => no(new Error('Could not load ' + u))));
const kept = new Map<string, Promise<THREE.Texture>>();
export const ground = (n: string, fine: boolean) => { let t = kept.get(n); if (!t) kept.set(n, (t = load(`a/t_${n}.webp`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = fine ? 8 : 2; return t; }))); return t; };
export const skyTex = (id: Land) => load(`a/sky_${id}.webp`).then(t => { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; });
/** soft noise (r) and ripples (g, b) that tile */
export function noiseTex() {
  const S = 256, h = new Float32Array(S * S), ran = (() => { let s = 7; return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296); })(); for (let o = 0, a = 1; o < 6; o++, a *= 0.55) { const n = 4 << o, g = Array.from({ length: n * n }, ran); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v), f = u - i, q = v - j, p = f * f * (3 - 2 * f), r = q * q * (3 - 2 * q), G = (X: number, Y: number) => g[(Y % n) * n + (X % n)]; h[y * S + x] += a * ((G(i, j) * (1 - p) + G(i + 1, j) * p) * (1 - r) + (G(i, j + 1) * (1 - p) + G(i + 1, j + 1) * p) * r); } }
  let lo = 9, hi = 0; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, H = (X: number, Y: number) => h[((Y + S) % S) * S + ((X + S) % S)]; d[i * 4] = ((h[i] - lo) / (hi - lo)) * 255; d[i * 4 + 1] = 128 + Math.max(-127, Math.min(127, (H(x - 1, y) - H(x + 1, y)) * 900)); d[i * 4 + 2] = 128 + Math.max(-127, Math.min(127, (H(x, y - 1) - H(x, y + 1)) * 900)); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** put the haze over a three.js material, after everything else */
export function hazeOver<T extends THREE.Material>(m: T): T { m.onBeforeCompile = s => { Object.assign(s.uniforms, haze); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vRel;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\nvRel=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vRel;\n${HAZE}\nvoid main() {`).replace('#include <dithering_fragment>', 'gl_FragColor.rgb=hazed(gl_FragColor.rgb,vRel);'); }; return m; }
