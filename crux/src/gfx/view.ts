// Renderer, sun and haze. Everything else belongs to the place.
import * as THREE from 'three';
import { paintWith } from './athlete';
import type { Site } from './site';
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(52, 2, 0.08, 600); sun = new THREE.DirectionalLight(0xffffff, 3); site: Site | null = null; scale = 1; private w = 0; private h = 0;
  constructor(public canvas: HTMLCanvasElement, public fine = true) {
    this.R = new THREE.WebGLRenderer({ canvas, antialias: fine, powerPreference: 'high-performance' }); this.R.toneMapping = THREE.ACESFilmicToneMapping; this.R.shadowMap.enabled = true; this.R.shadowMap.type = THREE.PCFShadowMap; paintWith(this.R); this.scene.background = new THREE.Color(0x0b1016); const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(fine ? 2048 : 1024, fine ? 2048 : 1024); s.shadow.bias = -0.0005; s.shadow.normalBias = 0.025; s.shadow.radius = 2.5; this.scene.add(s, s.target);
  }
  size(w: number, h: number, dpr: number) { if (w === this.w && h === this.h && dpr === this.scale) return; this.w = w; this.h = h; this.scale = dpr; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  use(s: Site) { if (this.site) { this.scene.remove(this.site.group); this.site.dispose(); } this.site = s; this.scene.add(s.group); const L = s.look; this.scene.environment = s.env; this.scene.environmentIntensity = L.amb; this.sun.color.set(L.sun[0]); this.sun.intensity = L.sun[1]; this.R.toneMappingExposure = L.exposure; this.scene.fog = L.fog ? new THREE.FogExp2(s.fogCol, L.fog) : null; }
  /** fit the shadow map round the climber */
  follow(x: number, y: number, z: number, r = 4.6) { const s = this.sun, c = s.shadow.camera, d = this.site!.sunDir, q = (r * 2) / s.shadow.mapSize.x, k = (v: number) => Math.round(v / q) * q; s.target.position.set(k(x), k(y + 0.6), k(z)); s.position.copy(s.target.position).addScaledVector(d, 16); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 30; c.updateProjectionMatrix(); }
  draw() { this.R.render(this.scene, this.cam); }
}
