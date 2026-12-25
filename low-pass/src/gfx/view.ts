// The renderer, the lights the planes use, and the current course's land and scenery.
import * as THREE from 'three';
import type { Course } from '../sim/course';
import { Land } from './land';
import { haze, noiseTex } from './look';
import { Props } from './props';
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(62, 2, 1.2, 9000); sun = new THREE.DirectionalLight(0xffffff, 2.4); sky = new THREE.HemisphereLight(0xffffff, 0x667766, 1); land: Land | null = null; props: Props | null = null; scale = 1; eco = 1; private w = 0; private h = 0; private env: THREE.WebGLRenderTarget | null = null;
  constructor(public canvas: HTMLCanvasElement, public fine = true) { this.R = new THREE.WebGLRenderer({ canvas, antialias: fine, powerPreference: 'high-performance' }); this.R.toneMapping = THREE.NoToneMapping; haze.uNoise.value = noiseTex(); this.scene.add(this.sun, this.sun.target, this.sky); this.scene.matrixWorldAutoUpdate = true; }
  size(w: number, h: number, dpr: number) { if (w === this.w && h === this.h && dpr === this.scale) return; this.w = w; this.h = h; this.scale = dpr; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  async use(C: Course, breath: () => Promise<unknown>) {
    this.clear(); const l = await Land.make(C, this.fine, breath); await breath(); const p = new Props(C, l.mat, this.fine); this.land = l; this.props = p; this.scene.add(l.group, p.group);
    // what the planes' metal reflects
    const t = l.sky; const pm = new THREE.PMREMGenerator(this.R), s = new THREE.Scene(), g = new THREE.SphereGeometry(5, 32, 16), v = haze, m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uSky: { value: t }, uTurn: { value: l.look.turn }, g: { value: new THREE.Vector3(...l.look.ta) }, f: v.uFog }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform sampler2D uSky;uniform float uTurn;uniform vec3 g,f;void main(){vec3 n=normalize(d);float t=atan(n.z,n.x)-uTurn;vec3 c=texture2D(uSky,vec2(t/6.28318+.5,1.-(.5-asin(max(n.y,.01))/3.14159)/.53)).rgb;c*=c*1.15;c=n.y<0.?mix(f*f*.6,g*.8,smoothstep(0.,-.25,n.y)):c;gl_FragColor=vec4(c,1.);}' }); s.add(new THREE.Mesh(g, m)); /* The sky blurred for the shine on the planes. three.js never makes it smaller than 256, and that took longer than the rest of loading put together: most of a minute on an emulator. 64 looks the same on something this small. */ (pm as any)._setSize = function () { this._cubeSize = 64; }; this.env = pm.fromScene(s, 0); this.scene.environment = this.env.texture; pm.dispose(); g.dispose(); m.dispose();
    const c = haze.uSunC.value, a = haze.uAmb.value; this.sun.color.setRGB(c.x / 1.8, c.y / 1.8, c.z / 1.8); this.sun.intensity = 3.1; this.sun.position.copy(haze.uSun.value).multiplyScalar(100); this.sky.color.setRGB(a.x, a.y, a.z); this.sky.groundColor.setRGB(l.look.ta[0] * 0.6, l.look.ta[1] * 0.6, l.look.ta[2] * 0.6); this.sky.intensity = 0.9; this.scene.environmentIntensity = 0.85;
  }
  clear() { if (this.land) { this.scene.remove(this.land.group); this.land.dispose(); this.land = null; } if (this.props) { this.scene.remove(this.props.group); this.props.dispose(); this.props = null; } this.env?.dispose(); this.env = null; }
  draw(dt: number) { haze.uT.value += dt; this.land?.update(this.cam.position, this.eco * (this.fine ? 1 : 1.5)); this.props?.update(dt); this.R.render(this.scene, this.cam); }
}
