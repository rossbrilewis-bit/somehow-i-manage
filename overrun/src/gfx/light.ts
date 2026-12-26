// The sky, the weather and the light, shared by everything that is drawn.
import * as THREE from 'three';
export type Sky = 'noon' | 'gold' | 'dusk' | 'mist' | 'grey' | 'rain' | 'night';
export const SKIES: Sky[] = ['noon', 'gold', 'dusk', 'mist', 'grey', 'rain', 'night'];
export interface Mood { name: string; /** colour and strength of the sun */ sun: [number, number, number]; /** how high it stands, if not where the picture has it */ el?: number; /** the sky's own strength */ sky: number; /** how bright the finished picture is */ gain: number; /** haze: how thick, and how quickly it thins with height */ fog: number; fogH: number; wet: number; rain: number; /** lamps lit */ lamps: number; /** the finished picture's colour: shadows, lights, strength of colour, contrast */ low: [number, number, number]; high: [number, number, number]; sat: number; con: number; soft: number }
export const MOODS: Record<Sky, Mood> = {
  noon: { name: 'Clear noon', sun: [11, 10.2, 8.8], sky: 1, gain: 0.44, fog: 0.0011, fogH: 0.012, wet: 0, rain: 0, lamps: 0, low: [0.98, 1, 1.04], high: [1.02, 1, 0.97], sat: 1.04, con: 1.04, soft: 1 },
  gold: { name: 'Low sun', sun: [17, 9.2, 4.0], el: 13, sky: 0.8, gain: 0.42, fog: 0.0026, fogH: 0.01, wet: 0, rain: 0, lamps: 0, low: [0.95, 0.99, 1.08], high: [1.06, 1, 0.9], sat: 1.06, con: 1.05, soft: 1.2 },
  dusk: { name: 'Sunset', sun: [5, 2.1, 1.1], el: 8, sky: 0.62, gain: 0.66, fog: 0.0024, fogH: 0.01, wet: 0, rain: 0, lamps: 0.6, low: [0.96, 0.97, 1.08], high: [1.05, 0.99, 0.95], sat: 1.06, con: 1.05, soft: 2 },
  mist: { name: 'Morning mist', sun: [8.4, 6.7, 4.4], el: 36, sky: 1, gain: 0.98, fog: 0.0052, fogH: 0.02, wet: 0.12, rain: 0, lamps: 0.25, low: [1.02, 1, 0.96], high: [1.03, 1.01, 0.95], sat: 1.16, con: 1.3, soft: 1.5 },
  grey: { name: 'Overcast', sun: [1.5, 1.5, 1.45], el: 48, sky: 1.05, gain: 0.88, fog: 0.0024, fogH: 0.008, wet: 0, rain: 0, lamps: 0, low: [0.98, 1, 1.02], high: [1.01, 1, 0.98], sat: 1.02, con: 1.07, soft: 4 },
  rain: { name: 'Heavy rain', sun: [0.7, 0.72, 0.76], el: 50, sky: 0.95, gain: 0.95, fog: 0.0062, fogH: 0.006, wet: 1, rain: 1, lamps: 0.8, low: [0.96, 1, 1.05], high: [0.99, 1, 1.01], sat: 0.95, con: 1.08, soft: 5 },
  night: { name: 'Night', sun: [0.16, 0.2, 0.28], el: 40, sky: 0.034, gain: 2.3, fog: 0.0028, fogH: 0.012, wet: 0, rain: 0, lamps: 1, low: [0.95, 0.99, 1.08], high: [1.04, 1, 0.94], sat: 1.05, con: 1.05, soft: 2 },
};
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** numbers every shader can read */
export const G = {
  uSun: { value: v3(0.3, 0.8, 0.4) }, uSunC: { value: v3(3, 3, 3) }, uSH: { value: Array.from({ length: 9 }, () => v3()) }, uEnv: { value: null as THREE.Texture | null }, uLive: { value: null as THREE.Texture | null },
  uFogC: { value: v3(1, 1, 1) }, uFogS: { value: v3(1, 1, 1) }, uFog: { value: 0.002 }, uFogH: { value: 0.01 }, uFogY: { value: 0 }, uShadow: { value: null as THREE.Texture | null }, uShadowM: { value: new THREE.Matrix4() }, uShadowS: { value: 1 / 2048 }, uSoft: { value: 1 },
  uT: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uLamps: { value: 0 }, uNoise: { value: null as THREE.Texture | null }, uFine: { value: 1 },
  /** the player's headlights: where, which way, how strong */ uBeam: { value: v3() }, uBeamD: { value: v3(0, 0, 1) }, uBeamP: { value: 0 },
  /** street lamps near the camera */ uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uLampC: { value: v3(1, 0.72, 0.42) },
};
export const HEAD = /* glsl */`
precision highp sampler2DShadow;
uniform vec3 uSun,uSunC,uSH[9],uFogC,uFogS,uBeam,uBeamD,uLampC;uniform float uFog,uFogH,uFogY,uShadowS,uSoft,uT,uWet,uRain,uLamps,uBeamP,uFine;
uniform samplerCube uEnv,uLive;uniform sampler2DShadow uShadow;uniform mat4 uShadowM;uniform sampler2D uNoise;uniform vec4 uLamp[6];
vec3 sky9(vec3 n){return max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y));}
vec3 env(vec3 d,float r){return textureLod(uEnv,d,r*(2.-r)*6.5).rgb;}
vec3 live(vec3 d,float r){return textureLod(uLive,d,r*(2.-r)*5.5).rgb;}
vec3 unmap(vec2 c){vec3 n=vec3(c*2.-1.,0.);n.z=sqrt(max(.02,1.-dot(n.xy,n.xy)));return n;}
float shade(vec3 p,vec3 n){vec4 q=uShadowM*vec4(p+n*.035,1.);vec3 c=q.xyz;vec2 e=abs(c.xy-.5);float m=max(e.x,e.y);if(m>.498||c.z>1.)return 1.;float s=uShadowS*min(uSoft,1.7);c.z-=.0006;float v=texture(uShadow,c)*2.+texture(uShadow,vec3(c.xy+vec2(s,s*.4),c.z))+texture(uShadow,vec3(c.xy+vec2(-s*.4,s),c.z))+texture(uShadow,vec3(c.xy+vec2(-s,-s*.4),c.z))+texture(uShadow,vec3(c.xy+vec2(s*.4,-s),c.z));return mix(v/6.,1.,smoothstep(.44,.498,m));}
float dggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.14159*d*d);}
/* a lamp's light on a rough thing */
vec3 lampOn(vec3 p,vec3 n,vec3 v,vec3 alb,float r,float s0){vec3 o=vec3(0.);
#ifndef NO_LAMPS
if(uBeamP>0.){vec3 l=p-uBeam;float d2=dot(l,l),d=sqrt(d2);l/=d;float c=dot(l,uBeamD);float side=smoothstep(.72,.97,c)*.35+smoothstep(.955,.995,c);float up=smoothstep(.075,-.02,l.y-uBeamD.y*.6);float pw=uBeamP*side*mix(.16,1.,up)/(1.+d2*.0042)*smoothstep(150.,40.,d);float nl=max(dot(n,-l),0.);vec3 h=normalize(v-l);o+=pw*(alb*nl*.32+s0*nl*dggx(max(dot(n,h),0.),max(r*r,.03))*.4)*vec3(1.,.95,.86);}
if(uLamps>0.)for(int i=0;i<6;i++){vec3 l=uLamp[i].xyz-p;float d2=dot(l,l);if(d2>1600.)continue;float d=sqrt(d2);l/=d;float nl=max(dot(n,l),0.);float pw=uLamp[i].w/(1.+d2*.035)*smoothstep(1600.,600.,d2);vec3 h=normalize(v+l);o+=pw*uLampC*(alb*nl*.32+s0*nl*dggx(max(dot(n,h),0.),max(r*r,.02))*.5);}
#endif
return o;}
vec3 haze(vec3 c,vec3 p,vec3 cam){vec3 d=p-cam;float l=length(d);d/=l;float hy=cam.y-uFogY;float t=max(-20.,d.y*l*uFogH);float k=exp(-max(0.,hy)*uFogH)*(abs(t)<.01?1.:(1.-exp(-t))/t);float f=1.-exp(-l*uFog*k*(1.+l*uFog*.35));float s=pow(max(dot(d,uSun),0.),5.);return mix(c,mix(uFogC,uFogS,s*.8),f);}
/* everything ordinary: light from the sky, the sun and the lamps */
vec3 lit(vec3 alb,vec3 n,vec3 v,vec3 p,float r,float metal,float ao,float sh){float nv=max(dot(n,v),.02),nl=max(dot(n,uSun),0.);vec3 f0=mix(vec3(.04),alb,metal),dif=alb*(1.-metal);vec3 h=normalize(uSun+v);float a=max(r*r,.012),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);vec3 F=f0+(1.-f0)*pow(clamp(1.-vh,0.,1.),5.);float k=a*.5+.0;float vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 o=(dif*.3183+F*dggx(nh,a)*vis)*uSunC*nl*sh;vec3 Fe=f0+(max(vec3(1.-r),f0)-f0)*pow(clamp(1.-nv,0.,1.),5.);vec3 rd=reflect(-v,n);o+=dif*sky9(n)*ao+env(rd,r)*Fe*ao*mix(.35,1.,ao);return o+lampOn(p,n,v,dif,r,.04+metal*.5)*mix(.5,1.,ao);}
`;
/** what all of our materials share */
export function make(name: string, vs: string, fs: string, u: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) { const m = new THREE.ShaderMaterial({ name, uniforms: { ...G, ...u }, vertexShader: vs, fragmentShader: HEAD + fs, ...o }); return m; }
const h = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
/** soft random numbers that join up at the edges: four different patterns in r, g, b, a */
export function noiseTex() { const n = 256, d = new Uint8Array(n * n * 4); for (let c = 0; c < 4; c++) { const a = new Float32Array(n * n); let amp = 1, tot = 0; for (let o = c === 3 ? 6 : 3 + (c === 1 ? 1 : 0); o < 8; o++) { const g = 2 ** o, q = n / g; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / q, v = y / q, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), p = (a: number, b: number) => h(((a + g) % g) + ((b + g) % g) * 57 + o * 311 + c * 1013); a[y * n + x] += amp * ((p(i, j) * (1 - sx) + p(i + 1, j) * sx) * (1 - sy) + (p(i, j + 1) * (1 - sx) + p(i + 1, j + 1) * sx) * sy); } tot += amp; amp *= 0.55; } let lo = 9, hi = -9; for (const v of a) { lo = Math.min(lo, v / tot); hi = Math.max(hi, v / tot); } for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, (a[i] / tot - lo) / (hi - lo) * 255)); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
const half = (h: number) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024)); };
/** Light from every side, boiled down to nine colours. `bins` holds the small bright skies; `cover` is how much of the low sky is hidden behind trees or houses, `ground` and `wall` what colours those are. */
export function ambient(bins: Uint16Array, k: number, m: Mood, turn: number, ground: number[], cover: number, wall: number[], sunY: number) {
  const W = 64, H = 32, at = k * W * H * 3, sh = Array.from({ length: 9 }, () => [0, 0, 0]), Y = (x: number, y: number, z: number) => [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], mean = [0, 0, 0]; let mw = 0;
  for (let j = 0; j < H / 2; j++) for (let i = 0; i < W; i++) { const w = Math.sin((j + 0.5) / H * Math.PI); for (let c = 0; c < 3; c++) mean[c] += half(bins[at + (j * W + i) * 3 + c]) * w * m.sky; mw += w; } for (let c = 0; c < 3; c++) mean[c] /= mw;
  const gl = ground.map((g, c) => g * (mean[c] * 0.8 * (1 - cover * 0.5) + m.sun[c] * sunY * 0.3183 * (1 - cover * 0.75)));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = (j + 0.5) / H * Math.PI, st = Math.sin(t), y = Math.cos(t), ph = ((i + 0.5) / W - 0.5) * Math.PI * 2 + turn, x = Math.sin(ph) * st, z = Math.cos(ph) * st, dw = 2 * Math.PI / W * Math.PI / H * st, b = Y(x, y, z), hide = y < 0 ? 0 : cover * Math.max(0, Math.min(1, (0.75 - y) / 0.45)); for (let c = 0; c < 3; c++) { const sky = half(bins[at + (j * W + i) * 3 + c]) * m.sky, L = y < 0 ? gl[c] : sky * (1 - hide) + mean[c] * wall[c] * hide; for (let q = 0; q < 9; q++) sh[q][c] += L * b[q] * dw; } }
  const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25], B = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274]; sh.forEach((c, q) => G.uSH.value[q].set(c[0], c[1], c[2]).multiplyScalar(A[q] * B[q])); return { mean, ground: gl };
}
export const SKY_GLSL = /* glsl */`uniform sampler2D uSky;uniform float uTurn,uSkyP,uSunLift;vec3 skyAt(vec3 d){float t=atan(d.x,d.z)-uTurn;float y=asin(clamp(d.y,-1.,1.));vec2 q=vec2(.5-t/6.2831853,1.-(1.5707963-y)/3.1415927*(2048./1100.));vec2 dx=dFdx(q),dy=dFdy(q);dx.x=fract(dx.x+.5)-.5;dy.x=fract(dy.x+.5)-.5;vec3 c=textureGrad(uSky,vec2(q.x,max(q.y,.004)),dx,dy).rgb;return pow(c,vec3(2.2))*6.*uSkyP;}`;
/** a cube of the sky, the ground and a dark line of trees or roofs: what shiny things show until the real reflections are ready, and what everything else always uses */
export function envCube(R: THREE.WebGLRenderer, skyU: Record<string, THREE.IUniform>, ground: number[], cover: number, wall: number[]) {
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...G, ...skyU, g: { value: v3(...ground) }, w: { value: v3(...wall) }, k: { value: cover } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 g,w,uFogC,uFogS,uSun,uSunC;uniform float k;uniform sampler2D uNoise;${SKY_GLSL}void main(){vec3 n=normalize(d);vec3 s=min(skyAt(normalize(vec3(n.x,max(n.y,.0),n.z))),vec3(12.));float a=atan(n.x,n.z)/6.2831853;float tr=texture2D(uNoise,vec2(a*7.,.3)).a*.5+texture2D(uNoise,vec2(a*2.,.6)).r*.5;float top=k*(.25+tr*.75);vec3 f=mix(uFogC,uFogS,pow(max(dot(n,uSun),0.),5.)*.8);float in_=smoothstep(top+.03,top-.03,n.y)*k;float st=smoothstep(.35,.75,texture2D(uNoise,vec2(a*24.,n.y*.15)).a);s=mix(s,mix(w*(.4+st)*1.4,f,.3),in_*step(.001,k));s=n.y<0.?mix(f,g,smoothstep(0.,-.12,n.y)):s;s+=uSunC*.8*pow(max(dot(n,uSun),0.),900.);gl_FragColor=vec4(s,1.);}` }), b = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), m); s.add(b); const c = new THREE.CubeCamera(0.1, 20, rt); c.update(R, s); b.geometry.dispose(); m.dispose(); return rt;
}
