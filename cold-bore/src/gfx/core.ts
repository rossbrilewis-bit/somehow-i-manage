import * as T from 'three'; import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
/** Uniforms every material shares. */
export const G = {
  uSky: { value: null as T.Texture | null }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uSkyScale: { value: 1 }, uSkyRot: { value: 0 }, uFogD: { value: 0.002 }, uFogH: { value: 0.02 }, uFogY: { value: 0 }, uFogTint: { value: new T.Vector3(1, 1, 1) }, uSkyAmb: { value: new T.Vector3(1, 1, 1) }, uTime: { value: 0 },
  uShadow: { value: null as T.Texture | null }, uShadowM: { value: new T.Matrix4() }, uShadowPx: { value: new T.Vector2(1 / 2048, 1 / 2048) }, uFlash: { value: new T.Vector4() }, uFlashCol: { value: new T.Vector3(1, .7, .35) }, uNV: { value: 0 }, /** 1 at night: the light in the sky is a moon */ uMoon: { value: 0 }, /** height of the highest roof over each metre of the map, and where that map lies: rain and snow stop there */ uRoof: { value: null as T.Texture | null }, uRoofAt: { value: new T.Vector4(0, 0, 1, 1) },
};
export const BASE = import.meta.env.DEV ? '/a/' : 'a/';
export const getJson = async <X = any>(u: string): Promise<X> => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return r.json(); };
export const getBin = async (u: string) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return r.arrayBuffer(); };
export const getBitmap = async (u: string, flip = false) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
/** Once a picture is on the graphics chip, drop the copy in ordinary memory. */
const once = <X extends T.Texture>(t: X) => { t.onUpdate = () => { t.onUpdate = null as any; if (t.mipmaps?.length) t.mipmaps = []; else (t.image as ImageBitmap)?.close?.(); }; return t; };
export async function tex2d(u: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number; mip?: boolean } = {}) { const t = new T.Texture(await getBitmap(u)); t.flipY = false; if (o.srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = o.repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? T.LinearFilter : T.LinearMipmapLinearFilter; t.anisotropy = o.aniso ?? 4; t.needsUpdate = true; return once(t); }
/** A picture in one channel, for masks: a quarter of the memory. */
export async function mask2d(u: string, aniso = 4) { const t = new T.Texture(await getBitmap(u)); t.format = T.RedFormat; t.flipY = false; t.unpackAlignment = 1; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return once(t); }
// ---- compressed textures: small files that become the graphics chip's own block format, so they take an eighth of the memory and draw faster
let K: KTX2Loader | null = null;
export const initPacks = (R: T.WebGLRenderer) => { K = new KTX2Loader().setTranscoderPath(BASE + 'basis/').setWorkerLimit(Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2))).detectSupport(R); };
export async function pack2d(u: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number } = {}) { const t = await K!.loadAsync(BASE + u + '.ktx2') as T.CompressedTexture; t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = o.repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = o.aniso ?? 4; t.needsUpdate = true; return once(t); }
/** Many same-size pictures in one texture, so the whole map draws in a handful of calls. */
export async function packArray(urls: string[], srgb: boolean, aniso = 6): Promise<T.Texture> {
  const L = await Promise.all((urls.length ? urls : ['tex/none_c']).map(u => K!.loadAsync(BASE + u + '.ktx2') as Promise<T.CompressedTexture>)), a = L[0], mips = a.mipmaps!.map((m: any, k) => { const n = m.data.byteLength, data = new Uint8Array(n * L.length); L.forEach((t, i) => { const q = t.mipmaps![k] as any; if (!q || q.data.byteLength !== n) throw new Error(`${urls[i]} does not match ${urls[0]}`); data.set(new Uint8Array(q.data.buffer, q.data.byteOffset, n), i * n); }); return { data, width: m.width, height: m.height }; });
  const t = new T.CompressedArrayTexture(mips as any, a.image.width, a.image.height, L.length, a.format as any, T.UnsignedByteType); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return once(t);
}
