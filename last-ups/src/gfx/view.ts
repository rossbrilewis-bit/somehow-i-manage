// The renderer, the camera, the one lamp that throws shadows, and whichever ballpark we are in.
import * as THREE from 'three';
import { paintWith } from './athlete';
import type { Ballpark } from './park';
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 2, 0.1, 1600); sun = new THREE.DirectionalLight(0xffffff, 3); fill = new THREE.HemisphereLight(0xdfe6ff, 0x8a7a68, 0); park: Ballpark | null = null; eco = false; /** move everything, draw nothing */ mute = false; /** shadows in the next picture, whatever else */ fresh = false; /** the screen, in points. Asking the page can make it lay itself out again, so it is remembered */ w = innerWidth; h = innerHeight; q = 1; room = 1; private was = ''; private n = 0; private r = 0;
  constructor(public canvas: HTMLCanvasElement, public fine = true) {
    /* a picture you cannot see through: the phone can put it straight on the screen */ const o = { alpha: false, depth: true, stencil: false, antialias: fine, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' as const, failIfMajorPerformanceCaveat: false }, gl = canvas.getContext('webgl2', o) as WebGL2RenderingContext | null, R = (this.R = new THREE.WebGLRenderer({ canvas, ...(gl ? { context: gl } : {}), antialias: fine, powerPreference: 'high-performance' }));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.debug.checkShaderErrors = import.meta.env.DEV; /* asking after each shader makes the phone build them one by one */ R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.setClearColor(0x0c1512); paintWith(R); const s = this.sun, z = fine ? 2048 : 1024; s.castShadow = true; s.shadow.mapSize.set(z, z); s.shadow.bias = -0.0005; s.shadow.normalBias = 0.03; s.shadow.radius = 2; this.scene.add(s, s.target, this.fill); addEventListener('resize', () => { this.w = innerWidth; this.h = innerHeight; }); this.scene.matrixAutoUpdate = false;
  }
  /**
   * How sharply to draw. Making the picture itself smaller or bigger takes the phone a moment, and in play that is a freeze. So the picture stays the size it is,
   * the game draws in the bottom left part of it, and the page stretches that part over the screen: free, at any moment. `fit` makes real room, behind the loading screen.
   */
  size(dpr: number, q: number, fit = false) {
    if (fit) this.room = Math.min(1, q + 0.15); q = Math.min(q, this.room); const k = `${this.w} ${this.h} ${dpr} ${this.room}`, R = this.R; if (k !== this.was) { this.was = k; R.setDrawingBufferSize(this.w, this.h, dpr * this.room); this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); this.q = 0; } if (q === this.q) return; this.q = q;
    const W = this.canvas.width, H = this.canvas.height, f = q / this.room, w = Math.max(2, Math.round(W * f)), h = Math.max(2, Math.round(H * f)), p = R.getPixelRatio(); R.setViewport(0, 0, w / p, h / p); R.setScissor(0, 0, w / p, h / p); R.setScissorTest(f < 1); this.canvas.style.transform = f < 1 ? `scale(${W / (w - 1)}, ${H / (h - 1)})` : '';
  }
  use(b: Ballpark) { this.drop(); this.park = b; this.scene.add(b.group); const a = b.air; this.scene.environment = b.env; this.scene.environmentIntensity = a.amb; this.scene.fog = new THREE.FogExp2(new THREE.Color(a.fog[0]), a.fog[1]); this.sun.color.set(a.sun[0]); this.sun.intensity = a.sun[1]; this.fill.intensity = a.fill ?? 0; this.R.toneMappingExposure = a.exposure; this.r = 0; }
  drop() { if (!this.park) return; this.scene.remove(this.park.group); this.park.dispose(); this.park = null; }
  /** shadows round one spot, moved in steps so that they do not shimmer */
  shade(x: number, z: number, r = 18) { const s = this.sun, d = this.park?.sunDir; if (!d) return; const g = ((2 * r) / s.shadow.mapSize.x) * 8, X = Math.round(x / g) * g, Z = Math.round(z / g) * g; s.target.position.set(X, 0, Z); s.position.set(X + d.x * 70, d.y * 70, Z + d.z * 70); s.updateMatrixWorld(); s.target.updateMatrixWorld(); if (this.r !== r) { this.r = r; const c = s.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 140; c.updateProjectionMatrix(); } }
  fov(v: number) { if (Math.abs(this.cam.fov - v) > 0.02) { this.cam.fov = v; this.cam.updateProjectionMatrix(); } }
  draw(dt = 0) { if (this.mute) return; this.park?.tick(dt, this.cam.position); if (this.fresh || (this.fine && !this.eco) || ++this.n % 2 === 0) this.R.shadowMap.needsUpdate = true; this.fresh = false; this.R.render(this.scene, this.cam); }
}
