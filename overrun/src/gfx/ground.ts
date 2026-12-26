// The road and the land around it, built from the course, in pieces that are only drawn when they can be seen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smooth } from '../sim/num';
import { spot, type Track } from '../sim/track';
import { tex } from './assets';
import { make } from './light';
/** which pictures the land is made of: three kinds, and the road */
const SETS: Record<string, { a: string; b: string; c: string; road: string; size: [number, number, number, number]; look: number }> = {
  forest: { a: 'leaves', b: 'moss', c: 'dirt', road: 'road', size: [2.6, 2.8, 3.4, 4.2], look: 0 }, ring: { a: 'grass', b: 'gravel', c: 'dirt', road: 'track', size: [2.6, 2.2, 3.2, 4.6], look: 1 },
  desert: { a: 'sand', b: 'scrub', c: 'cliff', road: 'tar', size: [3.6, 3.2, 9, 3.4], look: 2 }, town: { a: 'pave', b: 'pave', c: 'wall', road: 'road', size: [3, 3, 4, 4.4], look: 3 },
};
/** the plain colour of the land, for light that bounces off it */
export const GROUND: Record<string, number[]> = { forest: [0.075, 0.06, 0.036], ring: [0.09, 0.115, 0.04], desert: [0.32, 0.21, 0.13], town: [0.1, 0.1, 0.1] };
const LAND = /* glsl */`
uniform sampler2D tA,tAn,tB,tBn,tC,tCn;uniform vec4 uSize;
struct Bit{vec3 c;vec3 n;float r;float ao;float h;};
Bit pick(sampler2D t,sampler2D q,vec2 u,vec3 g){vec4 c=texture2D(t,u);vec4 m=texture2D(q,u);Bit b;b.c=c.rgb*c.rgb;b.h=c.a;vec3 n=unmap(m.xy);b.n=normalize(vec3(n.x,n.z*1.0,-n.y));b.r=m.z;b.ao=m.w;return b;}
Bit side3(vec3 p,vec3 g){/* cliffs: from the side, the two ways across blended, with the bumps in the frame tilt() expects */vec2 w=abs(g.xz);w=smoothstep(.36,.64,w/(w.x+w.y+1e-4));w/=w.x+w.y;Bit a=pick(tC,tCn,p.zy/uSize.z,g),b=pick(tC,tCn,p.xy/uSize.z,g),o;vec3 W=w.x*vec3(0.,-a.n.z,a.n.x)+w.y*vec3(b.n.x,-b.n.z,0.),x=normalize(vec3(g.y,-g.x,0.)),z=cross(x,g);o.c=a.c*w.x+b.c*w.y;o.r=a.r*w.x+b.r*w.y;o.ao=a.ao*w.x+b.ao*w.y;o.h=a.h*w.x+b.h*w.y;o.n=normalize(vec3(dot(W,x),max(.2,a.n.y*w.x+b.n.y*w.y),dot(W,z)));return o;}
Bit mixB(Bit a,Bit b,float w){float ha=a.h+(1.-w)*1.0,hb=b.h+w*1.0;float t=smoothstep(-.12,.12,hb-ha);t=w<=0.?0.:w>=1.?1.:t;Bit o;o.c=mix(a.c,b.c,t);o.n=mix(a.n,b.n,t);o.r=mix(a.r,b.r,t);o.ao=mix(a.ao,b.ao,t);o.h=mix(a.h,b.h,t);return o;}
/* the land at a point. e: metres from the edge of the road, sh: how much the trees hide the sky */
Bit land(vec3 p,vec3 g,float e,float sh){vec4 N=texture2D(uNoise,p.xz/70.);vec4 M=texture2D(uNoise,p.xz/11.);Bit o;
#if LOOK==0
Bit a=pick(tA,tAn,p.xz/uSize.x,g),b=pick(tB,tBn,p.xz/uSize.y,g),c=pick(tC,tCn,p.xz/uSize.z,g);float wb=smoothstep(.42,.7,N.r*.6+M.g*.4);o=mixB(a,b,wb);float wc=smoothstep(3.4,.4,e+(M.r-.5)*3.)*.86;wc=max(wc,smoothstep(.62,.8,N.b*.55+M.b*.45)*.8);wc=max(wc,smoothstep(.86,.72,g.y));o=mixB(o,c,wc);o.c*=mix(vec3(.72,.74,.7),vec3(1.18,1.1,.98),N.g*.6+M.a*.4);
#elif LOOK==1
Bit a=pick(tA,tAn,p.xz/uSize.x,g);vec3 far=a.c;float cut=sin((p.x*.8+p.z*.6)*.52)*.5+.5;a.c*=mix(vec3(.82,.88,.74),vec3(1.12,1.1,1.),smoothstep(.3,.7,cut)*.6+N.g*.4);o=a;if(trapW>0.){Bit b=pick(tB,tBn,p.xz/uSize.y,g);b.c=mix(b.c,vec3(dot(b.c,vec3(.33))),.45)*1.5;o=mixB(o,b,trapW);}float wc=smoothstep(.72,.9,N.b*.5+M.b*.5)*.5;Bit c=pick(tC,tCn,p.xz/uSize.z,g);o=mixB(o,c,wc);
#elif LOOK==2
Bit a=pick(tA,tAn,p.xz/uSize.x,g),b=pick(tB,tBn,p.xz/uSize.y,g);a.c*=vec3(1.16,.9,.68);b.c*=vec3(1.1,.85,.62);o=mixB(a,b,smoothstep(.45,.7,N.r*.6+M.g*.4));float wc=smoothstep(.86,.7,g.y+(M.r-.5)*.1);if(wc>0.){Bit c=side3(p,g);float band=texture2D(uNoise,vec2(p.y*.045+N.r*.12,.37)).r;c.c*=mix(vec3(.92,.6,.42),vec3(1.32,1.0,.74),band);o=mixB(o,c,wc);}o.c*=.8+.4*N.g;
#else
Bit a=pick(tA,tAn,p.xz/uSize.x,g);o=a;o.c*=.55+.3*N.g;
#endif
o.ao*=mix(1.,.5,sh);return o;}
vec3 tilt(vec3 g,vec3 t){/* lay a flat bump over sloping land */vec3 x=normalize(vec3(g.y,-g.x,0.)),z=cross(x,g);return normalize(x*t.x+g*t.y+z*t.z);}
`;
const FIN = `gl_FragColor=vec4(haze(c,vP,cameraPosition),1.);`;
export class Ground {
  group = new THREE.Group(); mats: THREE.ShaderMaterial[] = []; private geos: THREE.BufferGeometry[] = []; roadMat!: THREE.ShaderMaterial; landMat!: THREE.ShaderMaterial;
  /** 0 to 1 on the same grid as the heights: how dark it is under the trees */ dark: Float32Array;
  constructor(readonly T: Track) { this.dark = new Float32Array(T.gw * T.gh); }
  async build(breath: () => Promise<unknown>) {
    const { T } = this, S = SETS[T.c.look], N = [S.a, S.b, S.c, S.road], got = await Promise.all(N.flatMap(n => [tex('g_' + n, { aniso: 8 }), tex('g_' + n + '_n', { aniso: 4 })])), u = { tA: { value: got[0] }, tAn: { value: got[1] }, tB: { value: got[2] }, tBn: { value: got[3] }, tC: { value: got[4] }, tCn: { value: got[5] }, tR: { value: got[6] }, tRn: { value: got[7] }, uSize: { value: new THREE.Vector4(...S.size) } }; const D = { LOOK: S.look };
    this.landMat = make('land', `attribute vec3 aux;varying vec3 vP,vN,vA;void main(){vP=position;vN=normal;vA=aux;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `varying vec3 vP,vN,vA;float trapW;${LAND}void main(){vec3 g=normalize(vN),v=normalize(cameraPosition-vP);trapW=vA.z;Bit b=land(vP,g,vA.x,vA.y);vec3 n=tilt(g,b.n);float s=shade(vP,g)*mix(1.,.16,vA.y);b.r=mix(b.r,b.r*.45,uWet);b.c*=mix(1.,.62,uWet);vec3 c=lit(b.c,n,v,vP,b.r,0.,b.ao,s);${FIN}}`, u, { defines: { ...D } });
    this.roadMat = make('road', `attribute vec4 a0;attribute vec4 a1;varying vec3 vP,vN;varying vec4 v0,v1;void main(){vP=position;vN=normal;v0=a0;v1=a1;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `varying vec3 vP,vN;varying vec4 v0,v1;uniform sampler2D tR,tRn;uniform vec4 uRoad;uniform vec2 uDirt;float trapW;${LAND}
void main(){float lat=v0.x,s=v0.y,line=v0.z,kerb=v0.w,hw=uRoad.x,e=abs(lat)-hw;trapW=v1.y;vec3 g=normalize(vN),v=normalize(cameraPosition-vP);vec4 N=texture2D(uNoise,vP.xz/37.),M=texture2D(uNoise,vP.xz/5.3);
Bit R=pick(tR,tRn,vP.xz/uSize.w,g);vec4 R2=texture2D(tR,vP.zx/(uSize.w*2.7));R.c*=mix(.75,1.3,R2.g*.7+N.g*.5);
#if LOOK==0
R.c*=vec3(1.02,.98,.92);
#elif LOOK==2
R.c=mix(R.c,vec3(.24,.17,.12),.22)*1.05;
#elif LOOK==3
R.c*=.72;
#endif

#if LOOK==1
R.c=mix(vec3(dot(R.c,vec3(.3333))),R.c,.18)*vec3(.98,1.,1.03);
#endif
/* rubber laid where everybody drives, and a paler middle where they do not */float w=abs(lat-line);float wheel=exp(-pow((w-.8)*2.4,2.))*.8+exp(-pow(w*1.1,2.))*.5;R.c*=1.-wheel*.34*(.7+.6*N.b);R.r=mix(R.r,R.r*.78,wheel);
/* paint */float wear=smoothstep(.2,.62,R.h*.5+N.a*.35+M.a*.3);float P=0.;vec3 pc=vec3(.62);float fw=fwidth(lat)*.7+.004;
#if LOOK==1
P=smoothstep(.075+fw,.075-fw,abs(abs(lat)-(hw-.12)));wear=max(wear,.72);
#elif LOOK==3
P=smoothstep(.06+fw,.06-fw,abs(abs(lat)-(hw-.32)));P=max(P,smoothstep(.06+fw,.06-fw,abs(lat))*step(.5,fract(s/8.)));
#else
P=smoothstep(.055+fw,.055-fw,abs(abs(lat)-(hw-.34)));float mid=smoothstep(.05+fw,.05-fw,abs(lat))*smoothstep(.02,.06,.38-abs(fract(s/9.)-.5));if(mid>P){pc=vec3(.62,.42,.07);P=mid;}
#endif
/* the start: chequers, and boxes for the grid */float S0=s>uRoad.y*.5?s-uRoad.y:s;if(e<0.&&S0>-.1&&S0<1.7&&uRoad.z>0.){vec2 q=floor(vec2((lat+hw)/.55,S0/.533));pc=vec3(mod(q.x+q.y,2.)>.5?.7:.02);P=1.;wear=max(wear,.8);}if(uRoad.z>0.&&S0<-3.&&S0>-66.&&e<0.){float q=floor((-S0-3.)/7.);float lx=mod(q,2.)<.5?1.:-1.;vec2 b=vec2(abs(lat-lx*hw*.45),fract((-S0-3.)/7.)*7.);float L=step(b.x,1.15)*step(b.y,.13)+step(abs(b.x-1.1),.06)*step(b.y,1.1);if(L>0.){P=1.;pc=vec3(.6);}}
P*=wear*(1.-.45*uWet);R.c=mix(R.c,pc,P*.88);R.r=mix(R.r,.6,P*.5);
/* kerbs */if(kerb>.25&&e>-.06&&e<1.1){float st=step(.5,fract(s/2.4));vec3 k=mix(vec3(.55,.55,.53),vec3(.42,.025,.02),st);k*=.62+.5*R2.g;k=mix(k,vec3(.03),wheel*.4+smoothstep(.55,.9,M.a)*.3);float in_=smoothstep(-.06,-.02,e)*smoothstep(1.1,1.05,e);R.c=mix(R.c,k,in_);R.r=mix(R.r,.62,in_);R.n=mix(R.n,vec3(0.,1.,0.),in_*.7);e=min(e,-.5+e*.1);}
Bit o=R;
#if LOOK<3
if(e>-uDirt.x-.2){Bit L=land(vP,g,e,v1.x);float edge=e+(M.g-.5)*uDirt.y+(N.r-.5)*uDirt.y*1.4;o=mixB(R,L,smoothstep(-uDirt.x*.75,uDirt.x*.35,edge));}
#endif
#if LOOK==0
/* leaves blown across, thickest at the edges */{float lf=smoothstep(.55,.82,M.r*.45+N.r*.55+smoothstep(-2.8,.2,e)*.34-wheel*.3);if(lf>0.&&e<1.){vec4 lc=texture2D(tA,vP.xz/uSize.x*1.15);float m=smoothstep(.62,.72,lc.a)*lf;o.c=mix(o.c,mix(vec3(dot(lc.rgb*lc.rgb,vec3(.33))),lc.rgb*lc.rgb,.72)*vec3(.92,.8,.68),m);o.r=mix(o.r,.75,m);}}
#endif
float wet=uWet,pud=0.;if(e<1.){float dip=N.a*.5+N.r*.5;pud=smoothstep(.56,.72,dip+smoothstep(.5,1.,abs(lat)/hw)*.12-R.h*.12)*smoothstep(.25,1.,wet);o.c*=mix(1.,.5,wet);o.r=mix(o.r,o.r*.3,wet);o.r=mix(o.r,.05,pud);o.n=mix(o.n,vec3(0.,1.,0.),max(pud,wet*.35));if(uRain>0.&&pud>.1){vec2 rp=vP.xz*2.2;vec2 id=floor(rp);float ph=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5+uT*1.6);vec2 f=fract(rp)-.5;float d=length(f);float rg=sin((d-ph*.5)*50.)*smoothstep(.08,.0,abs(d-ph*.5))*(1.-ph);o.n=normalize(o.n+vec3(f.x,0.,f.y)/max(d,.01)*rg*.35*pud);}}
vec3 n=tilt(g,o.n);float sh=shade(vP,g)*mix(1.,.22,v1.x);vec3 c=lit(o.c,n,v,vP,o.r,0.,o.ao*mix(1.,.75,v1.x),sh);
#ifdef MIRROR
if(uMir.z>0.&&e<1.6){vec2 q=gl_FragCoord.xy*uMir.xy;q.x=1.-q.x;vec2 of=n.xz*vec2(.1,.22);of-=g.xz*vec2(.1,.22);float lod=1.+o.r*5.;vec3 m=textureLod(tMir,q+of,lod).rgb*.4+textureLod(tMir,q+of+vec2(0.,.012+.03*o.r),lod).rgb*.3+textureLod(tMir,q+of-vec2(0.,.012+.03*o.r),lod).rgb*.3;float fr=.03+(1.-o.r*.75)*.97*pow(clamp(1.-max(dot(n,v),0.),0.,1.),5.);vec3 F0=.04+(max(1.-o.r,.04)-.04)*vec3(pow(clamp(1.-max(dot(n,v),0.),0.,1.),5.));c+=(m*fr*1.25-env(reflect(-v,n),o.r)*F0*o.ao)*uMir.z*mix(.6,1.,pud);}
#endif
${FIN}}`.replace('uniform sampler2D tR,tRn;', '\n#ifdef MIRROR\nuniform sampler2D tMir;uniform vec4 uMir;\n#endif\nuniform sampler2D tR,tRn;'), { ...u, uRoad: { value: new THREE.Vector4(T.hw, T.len, 1, 0) }, uDirt: { value: new THREE.Vector2(...(T.c.look === 'forest' ? [0.75, 1.5] : T.c.look === 'desert' ? [1.0, 2.0] : [0.12, 0.25]) as [number, number]) }, tMir: { value: null }, uMir: { value: new THREE.Vector4() } }, { defines: { ...D, MIRROR: 1 } });
    this.mats.push(this.landMat, this.roadMat); await breath(); this.strip(); await breath(); await this.chunks(breath);
  }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, order = 0) { g.computeBoundingSphere(); g.computeBoundingBox(); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; this.geos.push(g); this.group.add(o); return o; }
  private strip() {
    const { T } = this, h = T.hw, half = [0, h * 0.3, h * 0.62, h - 0.5, h - 0.06, h + 0.25, h + 0.62, h + 1.1, h + 1.7, h + 2.6, h + 3.7, h + 5, h + 7], cols = T.c.look === 'town' ? half.slice(0, 9) : half, L = [...cols.slice(1).reverse().map(v => -v), ...cols], C = L.length, seg = 56, sp = spot();
    for (let a = 0; a < T.n; a += seg) { const m = Math.min(seg, T.n - a), nv = (m + 1) * C, P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), A0 = new Float32Array(nv * 4), A1 = new Float32Array(nv * 4), I = new Uint16Array(m * (C - 1) * 6); let k = 0, q = 0;
      for (let i = 0; i <= m; i++) { const j = (a + i) % T.n; for (let c = 0; c < C; c++) { const lat = L[c], x = T.x[j] + T.tz[j] * lat, z = T.z[j] - T.tx[j] * lat; sp.i = j; T.under(x, z, sp); const e = Math.abs(lat) - h; P[k * 3] = x; P[k * 3 + 1] = sp.y - (c === 0 || c === C - 1 ? (T.c.look === 'town' ? 0 : 0.12) : e > 4.5 ? 0.01 : 0); P[k * 3 + 2] = z; Nn[k * 3] = sp.nx; Nn[k * 3 + 1] = sp.ny; Nn[k * 3 + 2] = sp.nz; A0[k * 4] = lat; A0[k * 4 + 1] = (a + i) * T.ds; A0[k * 4 + 2] = T.line[j]; A0[k * 4 + 3] = lat > 0 ? T.kerbL[j] : T.kerbR[j]; A1[k * 4] = this.shadeAt(x, z); A1[k * 4 + 1] = T.c.look === 'ring' && T.trap(j, lat) ? smooth(1.6, 3.4, e) : 0; k++; } }
      for (let i = 0; i < m; i++) for (let c = 0; c < C - 1; c++) { const v = i * C + c; I[q++] = v; I[q++] = v + C; I[q++] = v + 1; I[q++] = v + 1; I[q++] = v + C; I[q++] = v + C + 1; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('a0', new THREE.BufferAttribute(A0, 4)); g.setAttribute('a1', new THREE.BufferAttribute(A1, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); this.mesh(g, this.roadMat, 1); }
  }
  shadeAt(x: number, z: number) { const { T } = this, u = clamp((x - T.gx) / T.cell, 0, T.gw - 1.01), v = clamp((z - T.gz) / T.cell, 0, T.gh - 1.01), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, D = this.dark, k = j * T.gw + i; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + T.gw] * (1 - a) + D[k + T.gw + 1] * a) * b; }
  private async chunks(breath: () => Promise<unknown>) {
    const { T } = this, w = 24; let n = 0; for (let J = 0; J < T.gh - 1; J += w) { for (let I = 0; I < T.gw - 1; I += w) { const a = Math.min(w, T.gw - 1 - I), b = Math.min(w, T.gh - 1 - J); let near = 99; for (let j = 0; j <= b; j += 2) for (let i = 0; i <= a; i += 2) near = Math.min(near, T.far[(J + j) * T.gw + I + i]); /* far from the road, half as many points will do */ const st = near > 60 ? 2 : 1, A = Math.floor(a / st), B = Math.floor(b / st); if (A < 1 || B < 1) continue; const nv = (A + 1) * (B + 1), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), X = new Float32Array(nv * 3), ix: number[] = []; let k = 0; const H = (i: number, j: number) => T.grid[clamp(j, 0, T.gh - 1) * T.gw + clamp(i, 0, T.gw - 1)];
        for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const gi = I + i * st, gj = J + j * st, y = H(gi, gj), dx = (H(gi + 1, gj) - H(gi - 1, gj)) / 8, dz = (H(gi, gj + 1) - H(gi, gj - 1)) / 8, l = Math.hypot(dx, 1, dz), x = T.gx + gi * T.cell, z = T.gz + gj * T.cell; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; N[k * 3] = -dx / l; N[k * 3 + 1] = 1 / l; N[k * 3 + 2] = -dz / l; X[k * 3] = T.far[gj * T.gw + gi]; X[k * 3 + 1] = this.dark[gj * T.gw + gi]; if (T.c.look === 'ring' && X[k * 3] > 2 && X[k * 3] < 26) { const q = T.nearest(x, z, 40); if (q >= 0) { const lat = (x - T.x[q]) * T.tz[q] - (z - T.z[q]) * T.tx[q], wl = lat > 0 ? T.wallL[q] : T.wallR[q]; if (T.trap(q, lat)) X[k * 3 + 2] = smooth(wl + 1, wl - 3, Math.abs(lat)); } } k++; }
        for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const v = j * (A + 1) + i; ix.push(v, v + A + 1, v + 1, v + 1, v + A + 1, v + A + 2); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aux', new THREE.BufferAttribute(X, 3)); g.setIndex(ix); this.mesh(g, this.landMat, 2); if (++n % 24 === 0) await breath(); } }
  }
  dispose() { this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); }
}
export { mergeGeometries };
