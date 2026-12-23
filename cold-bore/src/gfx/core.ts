import * as T from 'three';
/** Uniforms every material shares. */
export const G = {
  uSky: { value: null as T.Texture | null }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uSkyScale: { value: 1 }, uSkyRot: { value: 0 }, uFogD: { value: 0.002 }, uFogH: { value: 0.02 }, uFogY: { value: 0 }, uFogTint: { value: new T.Vector3(1, 1, 1) }, uSkyAmb: { value: new T.Vector3(1, 1, 1) }, uTime: { value: 0 },
  uShadow: { value: null as T.Texture | null }, uShadowM: { value: new T.Matrix4() }, uShadowPx: { value: new T.Vector2(1 / 2048, 1 / 2048) }, uFlash: { value: new T.Vector4() }, uFlashCol: { value: new T.Vector3(1, .7, .35) }, uNV: { value: 0 }, /** 1 at night: the light in the sky is a moon */ uMoon: { value: 0 },
};
export const BASE = import.meta.env.DEV ? '/a/' : 'a/';
export const getJson = async <X = any>(u: string): Promise<X> => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return r.json(); };
export const getBin = async (u: string) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return r.arrayBuffer(); };
export const getBitmap = async (u: string, flip = false) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('missing ' + u); return createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
export async function tex2d(u: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number; mip?: boolean } = {}) { const t = new T.Texture(await getBitmap(u)); t.flipY = false; if (o.srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = o.repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? T.LinearFilter : T.LinearMipmapLinearFilter; t.anisotropy = o.aniso ?? 4; t.needsUpdate = true; return t; }
/** Many same-size images in one texture, so the whole map draws in a handful of calls. */
export async function texArray(R: T.WebGLRenderer, urls: string[], size: number, srgb: boolean, aniso = 6): Promise<T.Texture> {
  const gl = R.getContext() as WebGL2RenderingContext, t = gl.createTexture()!; const lv = Math.log2(size) + 1; R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, Math.max(1, urls.length)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  let next = 0; const work = async () => { while (next < urls.length) { const i = next++; let b = await getBitmap(urls[i]); if (b.width !== size) { const c = new OffscreenCanvas(size, size); c.getContext('2d')!.drawImage(b, 0, 0, size, size); b = await createImageBitmap(c); } R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); } };
  await Promise.all([work(), work(), work(), work()]); R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const ex = gl.getExtension('EXT_texture_filter_anisotropic'); if (ex) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ex.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(ex.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  R.state.unbindTexture(); const x = new (T as any).ExternalTexture(t) as T.Texture; (x as any).isDataArrayTexture = true; (x as any).free = () => gl.deleteTexture(t); return x;
}
