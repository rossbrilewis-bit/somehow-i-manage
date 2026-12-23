import * as T from 'three'; import { G, getBin, getJson, tex2d, texArray } from './core'; import { WORLD_VS, worldFS, LIGHT } from './glsl';
export interface MapData { name: string; meta: any; sun: number[]; mats: Record<string, any>; pmats: Record<string, any>; groups: any[]; col: [number, number]; probe: any; ladders: { x: number; z: number; y0: number; y1: number; fx: number; fz: number }[]; spawns: { a: number[][]; b: number[][]; f: number[][] }; marks: Record<string, number[][]>; cards: any[] }
const lum = (c: number[]) => (c[0] + c[1] + c[2]) / 3;
/** One loaded map: geometry, baked light, colliders and light probes. */
export class World {
  scene = new T.Group(); data!: MapData; bin!: ArrayBuffer; col!: Float32Array; private junk: { dispose?: () => void; free?: () => void }[] = []; private probe!: Uint8Array;
  static async load(R: T.WebGLRenderer, name: string, onStep: (f: number) => void = () => {}) { const w = new World(); await w.init(R, name, onStep); return w; }
  private async init(R: T.WebGLRenderer, name: string, step: (f: number) => void) {
    const dir = `maps/${name}/`; const [d, bin] = await Promise.all([getJson<MapData>(dir + 'map.json'), getBin(dir + 'map.bin')]); this.data = d; this.bin = bin; const m = d.meta; step(.1);
    const f32 = (q: number[]) => new Float32Array(bin, q[0], q[1]), u8 = (q: number[]) => new Uint8Array(bin, q[0], q[1]); this.col = f32(d.col); this.probe = u8(d.probe.d);
    G.uSunDir.value.fromArray(d.sun); G.uSunCol.value.setRGB(...(m.suncolor as [number, number, number])).multiplyScalar(m.sunpower); G.uFogD.value = m.fog ?? .0035; G.uFogH.value = m.fogh ?? .02; G.uFogTint.value.fromArray(m.fogtint ?? [1, 1, 1]);
    const sky = await getJson(`sky/${m.sky}.json`); const st = await tex2d(`sky/${m.sky}.webp`, { aniso: 2 }); st.wrapS = T.RepeatWrapping; G.uSky.value = st; G.uSkyScale.value = sky.scale * m.skypower; G.uSkyRot.value = sky.u - .5 - m.sun[0] / 360; const sk = m.skytint ?? [1, 1, 1]; G.uSkyAmb.value.fromArray(sky.avg.map((v: number, i: number) => v * m.skypower * sk[i])); G.uFogTint.value.multiply(new T.Vector3(...(sk as [number, number, number]))); this.junk.push(st); step(.2);
    const [lt, sn] = await Promise.all([tex2d(dir + 'light.webp', { aniso: 2 }), tex2d(dir + 'sun.webp', { aniso: 4 })]); lt.flipY = sn.flipY = false; this.junk.push(lt, sn); step(.3);
    // surfaces and props each share one texture array
    const sk1 = Object.keys(d.mats), files = [...new Set(sk1.map(k => d.mats[k].tex).filter(Boolean))]; const pk = Object.keys(d.pmats);
    const [tC, tN] = await Promise.all([texArray(R, files.map(f => `tex/${f}_c.webp`), 1024, true, 8), texArray(R, files.map(f => `tex/${f}_n.webp`), 1024, false)]); step(.7); const [pC, pN] = await Promise.all([texArray(R, pk.map(f => `tex/${f}_c.webp`), 512, true), texArray(R, pk.map(f => `tex/${f}_n.webp`), 512, false)]); step(.85); this.junk.push(tC as any, tN as any, pC as any, pN as any);
    const V4 = (a: number, b: number, c: number, e: number) => new T.Vector4(a, b, c, e);
    const mk = (prop: boolean, cut: boolean, u: any, n: number) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: WORLD_VS(cut), fragmentShader: worldFS(prop, cut, Math.max(1, n)), uniforms: { ...G, tLight: { value: lt }, tSun: { value: sn }, uLmScale: { value: m.lmscale }, ...u } });
    const su = { tC: { value: tC }, tN: { value: tN }, uA: { value: sk1.map(k => { const q = d.mats[k]; return V4(q.tint[0], q.tint[1], q.tint[2], q.tex ? files.indexOf(q.tex) : -1); }) }, uB: { value: sk1.map(k => { const q = d.mats[k]; return V4(q.rough, q.water ? -1 : q.metal, q.spec, q.bump); }) }, uC: { value: sk1.map(k => { const q = d.mats[k]; return V4(q.avg ? Math.max(.02, lum(q.avg.map((v: number, i: number) => v / Math.max(.05, q.tint[i])))) : 1, q.var * .4, q.snow, q.emit ? q.emit[3] * .5 : 0); }) } };
    const pu = { tC: { value: pC }, tN: { value: pN }, uA: { value: pk.map((k, i) => { const q = d.pmats[k].tint; return V4(q[0], q[1], q[2], i); }) }, uB: { value: pk.map(() => V4(1, 0, 1, 1)) }, uC: { value: pk.map(k => V4(1, 0, k.startsWith('p_g_') ? 0 : m.propsnow ?? 0, 0)) } };
    const ms = { s: mk(false, false, su, sk1.length), p: mk(true, false, pu, pk.length), c: mk(true, true, pu, pk.length) }; ms.c.side = T.DoubleSide; this.junk.push(ms.s, ms.p, ms.c);
    // merge the file's groups into one mesh per 48 m cell and kind
    const cells = new Map<string, any[]>(); for (const g of d.groups) { const p = f32(g.pos), kind = g.k === 's' ? 's' : d.pmats[g.m].a ? 'c' : 'p', b = m.bounds, far = p[0] < b[0] - 24 || p[0] > b[3] + 24 || -p[2] < b[1] - 24 || -p[2] > b[4] + 24, cs = far ? 220 : 48, c = `${kind}|${far ? 'f' : ''}${Math.floor(p[0] / cs)}|${Math.floor(p[2] / cs)}`; (cells.get(c) ?? cells.set(c, []).get(c)!).push(g); }
    for (const [c, gs] of cells) {
      const kind = c[0] as 's' | 'p' | 'c'; const nv = gs.reduce((a, g) => a + g.v, 0), ni = gs.reduce((a, g) => a + g.idx[1], 0); const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), U1 = kind === 's' ? new Uint16Array(nv * 2) : null, C = kind === 's' ? null : new Uint8Array(nv * 4), Lr = new Uint8Array(nv), I = new Uint32Array(ni); let v = 0, i = 0;
      for (const g of gs) { P.set(f32(g.pos), v * 3); N.set(new Int8Array(bin, g.nrm[0], g.nrm[1]), v * 4); U.set(f32(g.uv), v * 2); if (U1) U1.set(new Uint16Array(bin, g.uv1[0], g.uv1[1]), v * 2); if (C) C.set(u8(g.col), v * 4); Lr.fill((kind === 's' ? sk1 : pk).indexOf(g.m), v, v + g.v); const ix = g.big ? new Uint32Array(bin, g.idx[0], g.idx[1]) : new Uint16Array(bin, g.idx[0], g.idx[1]); for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v; v += g.v; i += ix.length; }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('normal', new T.BufferAttribute(N, 4, true)); q.setAttribute('uv0', new T.BufferAttribute(U, 2)); if (U1) q.setAttribute('uv1', new T.BufferAttribute(U1, 2, true)); if (C) q.setAttribute('lcol', new T.BufferAttribute(C, 4, true)); q.setAttribute('layer', new T.BufferAttribute(Lr, 1)); q.setIndex(new T.BufferAttribute(I, 1)); q.computeBoundingSphere();
      const me = new T.Mesh(q, ms[kind]); me.matrixAutoUpdate = false; me.name = c; this.scene.add(me); this.junk.push(q);
    }
    this.scene.add(skyDome()); step(1);
  }
  /** Soft light at a point: colour from above and from below. */
  ambient(p: T.Vector3, up: T.Vector3, dn: T.Vector3) {
    const q = this.data.probe, [nx, ny, nz] = q.n, fx = T.MathUtils.clamp((p.x - q.o[0]) / q.g, 0, nx - 1.001), fy = T.MathUtils.clamp((q.o[2] - p.z) / q.g, 0, ny - 1.001), fz = T.MathUtils.clamp((p.y - q.o[1]) / q.gz, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz); let w = 0; up.set(0, 0, 0); dn.set(0, 0, 0);
    for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, e = c >> 2, o = ((k + e) * ny * nx + (j + b) * nx + i + a) * 6, P = this.probe; if (!(P[o] | P[o + 1] | P[o + 2])) continue; const t = (a ? fx - i : 1 - fx + i) * (b ? fy - j : 1 - fy + j) * (e ? fz - k : 1 - fz + k) + 1e-4; w += t; const s = t / 65025; up.x += P[o] ** 2 * s; up.y += P[o + 1] ** 2 * s; up.z += P[o + 2] ** 2 * s; dn.x += P[o + 3] ** 2 * s; dn.y += P[o + 4] ** 2 * s; dn.z += P[o + 5] ** 2 * s; }
    const s = w ? this.data.meta.lmscale / w : 0; if (!s) { up.copy(G.uSkyAmb.value).multiplyScalar(.5); dn.copy(up).multiplyScalar(.5); } else { up.multiplyScalar(s).addScaledVector(G.uSkyAmb.value as any, .085); dn.multiplyScalar(s).addScaledVector(G.uSkyAmb.value as any, .07); }
  }
  dispose() { this.junk.forEach(j => { j.dispose?.(); j.free?.(); }); this.scene.clear(); this.scene.removeFromParent(); }
}
function skyDome() {
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: { ...G }, vertexShader: `out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: LIGHT + `in vec3 vD; layout(location = 0) out vec4 o; void main() { vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 c = skyTex(vec3(d.x, y, d.z), 0.) * uFogTint; vec3 hz = skyTex(normalize(vec3(d.x, max(d.y, 0.) + .05, d.z)), 5.) * uFogTint; float s = max(dot(d, uSunDir), 0.); hz += uSunCol * pow(s, 6.) * .10; c = mix(hz, c, smoothstep(.0, .16, d.y)); c += uSunCol * (pow(s, 900.) * 2.5 + pow(s, 60.) * .12); o = vec4(c, 1.); }` });
  const s = new T.Mesh(new T.SphereGeometry(1, 32, 16), m); s.frustumCulled = false; s.renderOrder = 5; return s;
}
