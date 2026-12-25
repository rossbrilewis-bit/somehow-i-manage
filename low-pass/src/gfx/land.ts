// The ground, the sea and the sky. Shadows are worked out once while loading, so they cost nothing to draw.
import * as THREE from 'three';
import { CELL, HALF, N, W1, type Course } from '../sim/course';
import { ease, noise, sat } from '../sim/num';
import { HAZE, LOOKS, MEANS, SKIES, ground, haze, skyTex, useLook, type Look } from './look';
const Q = 45, K = N / Q; // points along a tile, tiles along the map
export interface Light { shade: Uint8Array; ao: Uint8Array }
export const GROUND = {
  vs: `attribute vec4 aN;attribute vec4 aS;varying vec3 vP,vN;varying vec4 vS;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=aN.xyz;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fs: `precision highp float;varying vec3 vP,vN;varying vec4 vS;uniform sampler2D tA,tB,tR;uniform vec3 cA,cB,cR;uniform vec2 uS;uniform vec2 uSteep;uniform float uSnowy,uLava;${HAZE}
void main(){vec3 n=normalize(vN),rel=vP-cameraPosition;float far=smoothstep(500.,2200.,length(rel));
vec4 nz=texture2D(uNoise,vP.xz/730.);float big=nz.r,sm=texture2D(uNoise,vP.xz/97.).r;
vec3 a=texture2D(tA,vP.xz/uS.x).rgb*cA,b=texture2D(tB,vP.xz/(uS.x*.8)).rgb*cB;
#ifdef FINE
a=mix(a,texture2D(tA,vP.zx/(uS.x*5.3)).rgb*cA,.35+.4*far);
#endif
float wx=abs(n.x),wz=abs(n.z),k=smoothstep(.35,.65,wx/(wx+wz+.001));vec3 r=mix(texture2D(tR,vec2(vP.x,-vP.y)/uS.y).rgb,texture2D(tR,vec2(vP.z,-vP.y)/uS.y).rgb,k)*cR;
#ifdef FINE
r*=.7+.6*texture2D(tR,vec2(vP.x+vP.z,-vP.y)/(uS.y*4.7)).g/max(cR.g*0.+.4,.01)*.7;
#endif
float steep=1.-smoothstep(uSteep.x,uSteep.y,n.y+(sm-.5)*.22);steep=mix(steep,steep*(1.-smoothstep(.1,.9,vS.w)*.8),uSnowy);
vec3 c=mix(mix(a,b,smoothstep(.3,.7,vS.z+(sm-.5)*.5)),r,steep);c*=.72+.56*big;
vec3 dn=vec3((nz.g-.5)*.5+(texture2D(uNoise,vP.xz/60.).g-.5)*.45*(1.-far),0.,(nz.b-.5)*.5+(texture2D(uNoise,vP.xz/60.).b-.5)*.45*(1.-far));n=normalize(n+dn*(1.-.5*uSnowy));
float sun=max(dot(n,uSun),0.)*vS.x*clouds(vP.xz);vec3 lit=uSunC*sun+uAmb*(.45+.55*n.y)*vS.y+uSunC*.09*vS.y*(1.-n.y);c*=lit;
c+=uLava*vS.w*vec3(3.2,.62,.07)*smoothstep(.5,.74,sm*.55+big*.3+vS.w*.25+.06*sin(uT*1.3+vP.x*.02));
gl_FragColor=vec4(hazed(sqrt(c),rel),1.);}` };

/** Sunlight and corners, once for the whole map. */
export function bake(C: Course, sun: THREE.Vector3): Light {
  const H = C.H, T = new Float32Array(H), shade = new Uint8Array(W1 * W1), ao = new Uint8Array(W1 * W1); // tall things throw shadows too
  for (const s of C.solids) { const r = s.k === 2 ? Math.hypot(s.hx, s.hz) : s.r, top = s.k === 1 ? s.y + s.hy : s.k === 2 ? s.y + s.hy : -1; if (s.k === 0 || r < 5 || (s.k === 2 && s.hy < 12)) continue; for (let z = Math.floor((s.z - r + HALF) / CELL); z <= Math.ceil((s.z + r + HALF) / CELL); z++) for (let x = Math.floor((s.x - r + HALF) / CELL); x <= Math.ceil((s.x + r + HALF) / CELL); x++) { if (x < 0 || z < 0 || x > N || z > N) continue; const X = x * CELL - HALF - s.x, Z = z * CELL - HALF - s.z; if (s.k === 2 ? Math.abs(X * s.c - Z * s.s) < s.hx && Math.abs(X * s.s + Z * s.c) < s.hz : X * X + Z * Z < r * r) T[z * W1 + x] = Math.max(T[z * W1 + x], top); } }
  const h = Math.hypot(sun.x, sun.z), dx = sun.x / h, dz = sun.z / h, up = (sun.y / h) * CELL; let maxH = 0; for (const v of T) if (v > maxH) maxH = v;
  for (let z = 0; z < W1; z++) for (let x = 0; x < W1; x++) { const o = z * W1 + x, y0 = Math.max(0, H[o]) + 3; let lit = 1, t = 1.5; for (let i = 0; i < 34; i++) { const y = y0 + up * t; if (y > maxH) break; const X = (x + dx * t + 0.5) | 0, Z = (z + dz * t + 0.5) | 0; if (X < 0 || Z < 0 || X > N || Z > N) break; const c = (y - T[Z * W1 + X]) / (t * 0.9 + 2); if (c < lit) { lit = c; if (lit <= 0) break; } t *= 1.13; t += 0.4; } shade[o] = sat(lit) * 255; }
  const G = (x: number, z: number) => H[Math.min(N, Math.max(0, z)) * W1 + Math.min(N, Math.max(0, x))]; for (let z = 0; z < W1; z++) for (let x = 0; x < W1; x++) { const o = z * W1 + x, a = (G(x - 7, z) + G(x + 7, z) + G(x, z - 7) + G(x, z + 7)) / 4 - H[o], b = (G(x - 2, z) + G(x + 2, z) + G(x, z - 2) + G(x, z + 2)) / 4 - H[o]; ao[o] = 255 * sat(1.02 - Math.max(0, a) / 95 - Math.max(0, b) / 26) || 40; }
  return { shade, ao };
}
export const landMat = (L: Look, t: THREE.Texture[], fine: boolean, snowy: number, lava: number) => { const c = (tint: number[], n: string) => new THREE.Vector3(...tint.map((v, i) => v / MEANS[n][i])); return new THREE.ShaderMaterial({ vertexShader: GROUND.vs, fragmentShader: GROUND.fs, defines: fine ? { FINE: 1 } : {}, uniforms: { ...haze, tA: { value: t[0] }, tB: { value: t[1] }, tR: { value: t[2] }, cA: { value: c(L.ta, L.a) }, cB: { value: c(L.tb, L.b) }, cR: { value: c(L.tr, L.rock) }, uS: { value: new THREE.Vector2(L.sa, L.sr) }, uSteep: { value: new THREE.Vector2(...L.steep) }, uSnowy: { value: snowy }, uLava: { value: lava } } }); };

export class Land {
  group = new THREE.Group(); mat!: THREE.ShaderMaterial; light!: Light; look!: Look; sky!: THREE.Texture; private tiles: { x: number; z: number; y: number; m: THREE.Mesh[]; on: number }[] = []; private water: THREE.Mesh | null = null; private dome!: THREE.Mesh; private bin: { dispose(): void }[] = [];
  static async make(C: Course, fine: boolean, breath: () => Promise<unknown>): Promise<Land> {
    const l = new Land(), id = C.pl.id; l.look = useLook(id); const L = l.look, [a, b, r, sky] = await Promise.all([ground(L.a, fine), ground(L.b, fine), ground(L.rock, fine), skyTex(id)]); l.sky = sky; l.bin.push(sky); l.mat = landMat(L, [a, b, r], fine, +(id === 'snow'), +(id === 'ember')); l.bin.push(l.mat);
    l.light = bake(C, haze.uSun.value); await breath(); const step = K / 4; for (let z = 0; z < K; z += step) { l.tile(C, z, z + step); await breath(); } l.sea(C); l.heavens(id); return l;
  }
  /** a strip of tiles, each at three levels of detail sharing the same points */
  private static idx: THREE.BufferAttribute[] | null = null;
  private static index() { if (Land.idx) return Land.idx; const W = Q + 3; return (Land.idx = [1, 3, 9].map(st => { const o: number[] = [], line = [0]; for (let i = 0; i <= Q; i += st) line.push(i + 1); line.push(Q + 2); for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < line.length - 1; i++) { const a = line[j] * W + line[i], b = line[j] * W + line[i + 1], c = line[j + 1] * W + line[i], d = line[j + 1] * W + line[i + 1]; if ((i + j) & 1) o.push(a, c, b, b, c, d); else o.push(a, c, d, a, d, b); } return new THREE.BufferAttribute(new Uint16Array(o), 1); })); }
  private tile(C: Course, z0: number, z1: number) {
    const { H, D } = C, id = C.pl.id, W = Q + 3, idx = Land.index(), { shade, ao } = this.light, sd = C.pl.seed; for (let tz = z0; tz < z1; tz++) for (let tx = 0; tx < K; tx++) {
      const P = new Float32Array(W * W * 3), A = new Int8Array(W * W * 4), S = new Uint8Array(W * W * 4); let lo = 1e9, hi = -1e9; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const edge = i === 0 || j === 0 || i === W - 1 || j === W - 1, x = tx * Q + Math.min(Q, Math.max(0, i - 1)), z = tz * Q + Math.min(Q, Math.max(0, j - 1)), o = z * W1 + x, h = H[o], q = j * W + i, xl = x > 0 ? H[o - 1] : h, xr = x < N ? H[o + 1] : h, zl = z > 0 ? H[o - W1] : h, zr = z < N ? H[o + W1] : h, nx = xl - xr, nz = zl - zr, l = Math.hypot(nx, 2 * CELL, nz); P[q * 3] = x * CELL - HALF; P[q * 3 + 1] = edge ? h - 26 : h; P[q * 3 + 2] = z * CELL - HALF; A[q * 4] = (nx / l) * 127; A[q * 4 + 1] = ((2 * CELL) / l) * 127; A[q * 4 + 2] = (nz / l) * 127; lo = Math.min(lo, h - 26); hi = Math.max(hi, h);
        const d = D[o]; let b = 0, s = 0; if (id === 'fjord') b = Math.max(ease(7, 1.5, h), ease(260, 420, h) * 0.8); else if (id === 'gulch') b = ease(75, 20, d) * 0.9; else if (id === 'port') b = ease(3, 0, h); else if (id === 'snow') { b = ease(60, 10, d); s = ease(120, 420, h); } else if (id === 'ember') { b = ease(9, 2, h); const X = P[q * 3] + 250, Z = P[q * 3 + 2] - 250, R = Math.hypot(X, Z), v = noise(X / 190 + 40, Z / 190 + 40, sd + 60); s = h > 2 ? Math.max(ease(230, 150, R), ease(0.075, 0.02, Math.abs(v - 0.5)) * ease(1500, 500, R), ease(0.05, 0.012, Math.abs(noise(X / 260, Z / 260, sd + 61) - 0.5)) * ease(50, 160, d) * ease(420, 260, d) * ease(14, 40, h) * 0.9) : 0; } else b = ease(110, 30, d);
        S[q * 4] = shade[o]; S[q * 4 + 1] = ao[o]; S[q * 4 + 2] = b * 255; S[q * 4 + 3] = s * 255; }
      if (hi < -3) continue; const at = { position: new THREE.BufferAttribute(P, 3), aN: new THREE.BufferAttribute(A, 4, true), aS: new THREE.BufferAttribute(S, 4, true) }, cx = (tx + 0.5) * Q * CELL - HALF, cz = (tz + 0.5) * Q * CELL - HALF, ball = new THREE.Sphere(new THREE.Vector3(cx, (lo + hi) / 2, cz), Math.hypot(Q * CELL * 0.71, (hi - lo) / 2)), m = idx.map((ix, n) => { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(at)) g.setAttribute(k, v); g.setIndex(ix); g.boundingSphere = ball; const e = new THREE.Mesh(g, this.mat); e.visible = n === 2; e.userData.lod = true; e.matrixAutoUpdate = false; this.group.add(e); this.bin.push(g); return e; }); this.tiles.push({ x: cx, z: cz, y: (lo + hi) / 2, m, on: 2 }); }
  }
  private sea(C: Course) {
    let wet = false; const T = 450, d = new Uint8Array(T * T), far = new Float32Array(T * T), H = new Float32Array(T * T); for (let z = 0; z < T; z++) for (let x = 0; x < T; x++) { const h = (H[z * T + x] = C.H[z * 2 * W1 + x * 2]); if (h < 0) wet = true; far[z * T + x] = h < 0 ? 1e4 : 0; } if (!wet) return;
    // cells from the shore, there and back. Surf belongs at the water's edge: by depth alone, a wide shallow bay turned white all over
    const near = (o: number, q: number, w: number) => { if (far[q] + w < far[o]) far[o] = far[q] + w; }; for (let z = 1; z < T - 1; z++) for (let x = 1; x < T - 1; x++) { const o = z * T + x; near(o, o - 1, 1); near(o, o - T, 1); near(o, o - T - 1, 1.41); near(o, o - T + 1, 1.41); } for (let z = T - 2; z > 0; z--) for (let x = T - 2; x > 0; x--) { const o = z * T + x; near(o, o + 1, 1); near(o, o + T, 1); near(o, o + T + 1, 1.41); near(o, o + T - 1, 1.41); }
    for (let o = 0; o < T * T; o++) d[o] = Math.max(0, Math.min(255, 128 + (H[o] < 0 ? Math.min(H[o], -1.3 * far[o] + 0.6) : H[o]) * 9)); const tx = new THREE.DataTexture(d, T, T, THREE.RedFormat); tx.unpackAlignment = 1; tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; const g = new THREE.PlaneGeometry(16000, 16000, 24, 24).rotateX(-Math.PI / 2), L = this.look, m = new THREE.ShaderMaterial({ uniforms: { ...haze, uH: { value: tx }, uSky: { value: this.sky }, uV: { value: SKIES[C.pl.id].v }, uTurn: { value: L.turn }, cD: { value: new THREE.Vector3(...L.deep) }, cS: { value: new THREE.Vector3(...L.shoal) } }, vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: `precision highp float;varying vec3 vP;uniform sampler2D uH,uSky;uniform float uV,uTurn;uniform vec3 cD,cS;${HAZE}
void main(){vec2 u=(vP.xz+${HALF}.)/${HALF * 2}.;float h=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?-14.:(texture2D(uH,u).r*255.-128.)/9.;if(h>1.2)discard;vec3 rel=vP-cameraPosition;float d=length(rel);vec3 v=rel/d;
vec2 a=texture2D(uNoise,vP.xz/83.+uT*vec2(.021,.013)).gb-.5,b=texture2D(uNoise,vP.zx/211.-uT*vec2(.009,.012)).gb-.5,c=texture2D(uNoise,vP.xz/23.+uT*vec2(-.05,.04)).gb-.5;float f=exp(-d/900.);vec3 n=normalize(vec3((a.x+b.x)*.42*(.25+.75*f)+c.x*.3*f*f,1.,(a.y+b.y)*.42*(.25+.75*f)+c.y*.3*f*f));
vec3 r=reflect(v,n);r.y=abs(r.y)+.02;r=normalize(r);float th=atan(r.z,r.x)-uTurn;vec3 sky=texture2D(uSky,vec2(th/6.28318+.5,1.-(.5-asin(r.y)/3.14159)/uV)).rgb;float fr=.03+.97*pow(1.-max(dot(-v,n),0.),4.5);fr=min(fr,.86);
float deep=smoothstep(0.,-9.,h),cl=clouds(vP.xz);vec3 w=mix(cS,cD,deep)*(uAmb*.9+uSunC*.75*max(uSun.y,.2)*cl)*1.5;vec3 col=sqrt(w)*(1.-fr)+sky*fr;
float gl=pow(max(dot(r,uSun),0.),240.)*cl;col+=normalize(uSunC)*gl*1.6;float foam=smoothstep(-1.5,-.1,h+(texture2D(uNoise,vP.xz/38.+uT*.01).r-.5)*2.2+.25*sin(uT*.8+vP.x*.03));col=mix(col,sqrt(vec3(.75)*(uAmb+uSunC*.4)),foam*.72);gl_FragColor=vec4(hazed(col,rel),1.);}` }); this.water = new THREE.Mesh(g, m); this.water.frustumCulled = false; this.group.add(this.water); this.bin.push(tx, g, m);
  }
  private heavens(id: keyof typeof LOOKS) { const g = new THREE.SphereGeometry(1, 48, 24), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...haze, uSky: { value: this.sky }, uV: { value: SKIES[id].v }, uTurn: { value: this.look.turn } }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p;}', fragmentShader: `precision highp float;varying vec3 vD;uniform sampler2D uSky;uniform float uV,uTurn;${HAZE}void main(){vec3 d=normalize(vD);float th=atan(d.z,d.x)-uTurn;vec2 u=vec2(th/6.28318+.5,1.-(.5-asin(d.y)/3.14159)/uV);u.x=fract(u.x);vec3 c=textureGrad(uSky,u,vec2(0.),vec2(0.)).rgb;float s=max(dot(d,uSun),0.);float g=max(dot(normalize(d.xz),normalize(uSun.xz)),0.);g*=g*g;c=mix(mix(uFog,uGlow,g),c,smoothstep(-.005,.1,d.y));c+=normalize(uSunC)*(pow(s,1400.)*2.+pow(s,60.)*.22);gl_FragColor=vec4(c,1.);}` }); this.dome = new THREE.Mesh(g, m); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.group.add(this.dome); this.bin.push(g, m); }
  update(cam: THREE.Vector3, eco: number) { for (const t of this.tiles) { const d = Math.max(Math.abs(t.x - cam.x), Math.abs(t.z - cam.z)) * eco, on = d < 820 ? 0 : d < 2100 ? 1 : 2; t.on = on; /* set all three every time: the hidden picture behind the loading screen turns everything on and off again, and once left holes in the ground */ for (let k = 0; k < 3; k++) t.m[k].visible = k === on; } if (this.water) this.water.position.set(Math.round(cam.x / 100) * 100, 0, Math.round(cam.z / 100) * 100); }
  dispose() { for (const b of this.bin) b.dispose(); }
}
