// Renderer, the one shadow lamp, and nothing else.
import * as THREE from 'three';
import type { HallKind } from '../venues';
import type { Arena } from './arena';
import { paintWith } from './athlete';
export class View {
  R: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 2, 0.05, 90); sun = new THREE.DirectionalLight(0xffffff, 1.7); arena: Arena | null = null; scale = 1;
  private w = 0; private h = 0; private n = 0;
  constructor(public canvas: HTMLCanvasElement, public fine = true) {
    const R = (this.R = new THREE.WebGLRenderer({ canvas, antialias: fine, powerPreference: 'high-performance' }));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; paintWith(R);
    this.scene.background = new THREE.Color(0x050608); const s = this.sun, z = fine ? 2048 : 1024;
    s.castShadow = true; s.shadow.mapSize.set(z, z); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.02; s.shadow.radius = 3; this.scene.add(s, s.target);
  }
  size(w: number, h: number, dpr: number) { if (w === this.w && h === this.h && dpr === this.scale) return; this.w = w; this.h = h; this.scale = dpr; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  use(a: Arena, hall: HallKind) {
    if (this.arena) { this.scene.remove(this.arena.group); this.arena.dispose(); } this.arena = a; this.scene.add(a.group); this.scene.environment = a.env;
    const neon = hall === 'neon'; (this.scene.background as THREE.Color).set(hall === 'gym' ? 0xb9c4ca : 0x050608); this.scene.environmentIntensity = neon ? 1.5 : hall === 'gym' ? 0.85 : 1.25;
    this.sun.intensity = neon ? 1.5 : hall === 'arena' ? 2.6 : hall === 'gym' ? 1.35 : 1.7; this.sun.color.set(neon ? 0xbfd4ff : hall === 'warehouse' ? 0xffeedd : 0xffffff); this.R.toneMappingExposure = neon ? 1.55 : hall === 'arena' ? 1.3 : hall === 'gym' ? 1.02 : 1.15;
  }
  /** shadows over the whole court (or a small patch for close-ups) */
  shade(x = 0.4, z = 0, r = 11.4) { const s = this.sun, c = s.shadow.camera; s.position.set(x + 1.5, 12, z + 2.2); s.target.position.set(x, 0, z); const across = r > 8 ? 7.6 : r; if (c.top !== r) { c.left = -across; c.right = across; c.bottom = -r; c.top = r; c.near = 2; c.far = 16; c.updateProjectionMatrix(); } }
  /** on a slow phone shadows move every other picture */
  /** falling behind: save what can be saved */ eco = false;
  draw() { if ((this.fine && !this.eco) || ++this.n % 2 === 0) this.R.shadowMap.needsUpdate = true; this.R.render(this.scene, this.cam); }
}
