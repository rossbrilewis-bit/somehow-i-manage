// Renderer, the one shadow lamp, and nothing else.
import * as THREE from 'three';
import type { Arena } from './arena';
import { paintWith, type Athlete } from './athlete';
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(52, 2, 0.08, 90); sun = new THREE.DirectionalLight(0xffffff, 1.7); arena: Arena | null = null; scale = 1; private w = 0; private h = 0;
  constructor(public canvas: HTMLCanvasElement, public fine = true) {
    this.R = new THREE.WebGLRenderer({ canvas, antialias: fine, powerPreference: 'high-performance', preserveDrawingBuffer: false }); this.R.toneMapping = THREE.ACESFilmicToneMapping; this.R.toneMappingExposure = 1.12; this.R.shadowMap.enabled = true; this.R.shadowMap.type = THREE.PCFShadowMap; paintWith(this.R); this.scene.background = new THREE.Color(0x050608); const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(fine ? 1536 : 1024, fine ? 1536 : 1024); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.02; s.shadow.radius = 3; this.scene.add(s, s.target);
  }
  size(w: number, h: number, dpr: number) { if (w === this.w && h === this.h && dpr === this.scale) return; this.w = w; this.h = h; this.scale = dpr; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  use(a: Arena, hall: string) { if (this.arena) { this.scene.remove(this.arena.group); this.arena.dispose(); } this.arena = a; this.scene.add(a.group); this.scene.environment = a.env; (this.scene.background as THREE.Color).set(hall === 'gym' || hall === 'training' ? 0xb9c4ca : 0x050608); this.scene.environmentIntensity = hall === 'neon' ? 1.5 : 1.15; this.sun.intensity = hall === 'neon' ? 1.5 : hall === 'arena' ? 2.3 : 1.7; this.sun.color.set(hall === 'neon' ? 0xbfd4ff : hall === 'warehouse' ? 0xffeedd : 0xffffff); this.R.toneMappingExposure = hall === 'neon' ? 1.35 : 1.12; }
  /** fit the shadow map round whoever is on court */
  follow(who: Athlete[], at: { x: number; y: number; z: number }[]) { void who; if (!at.length) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of at) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } const x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.max(x1 - x0, z1 - z0) / 2 + 2.4, s = this.sun, c = s.shadow.camera; s.position.set(x + 1.5, 12, z + 2.2); s.target.position.set(x, 0, z); c.left = c.bottom = -r; c.right = c.top = r; c.near = 2; c.far = 16; c.updateProjectionMatrix(); }
  draw() { this.R.render(this.scene, this.cam); }
}
