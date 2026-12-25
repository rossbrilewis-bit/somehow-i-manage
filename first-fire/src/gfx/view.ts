// The one renderer, its sharpness, and the little pictures on the cards.
import * as THREE from 'three';
import { Herd, paint, U, type Kit } from './kit';
import { ark, building, hall, LOOK, tierOfThumb, wallPart, gate, wonder } from './build';
import { hero, tower, troop } from './people';
export const BASE_LOOK = LOOK.map(l => ({ ...l }));
/** each new world shifts the colours of the land, not of the buildings */
export function setWorld(hue: number) { const c = new THREE.Color(); LOOK.forEach((l, i) => { for (const k of ['ground', 'ground2', 'path', 'leaf', 'leaf2', 'hill', 'rock', 'sky', 'under'] as const) l[k] = hue ? c.set(BASE_LOOK[i][k]).offsetHSL(hue, k === 'path' || k === 'sky' ? -0.05 : 0, 0).getHex() : BASE_LOOK[i][k]; }); }
export class View {
  R: THREE.WebGLRenderer; w = 1; h = 1; /** 0.4 to 1: how much of full sharpness this phone can carry */ q = 1; cap = 2.25;
  constructor(public canvas: HTMLCanvasElement, public fine: boolean) {
    this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false }); const R = this.R; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.06; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; if (!fine) this.cap = 1.4; this.size(); addEventListener('resize', () => this.size());
  }
  size() { this.w = innerWidth || 1; this.h = innerHeight || 1; this.R.setPixelRatio(Math.min(devicePixelRatio || 1, this.cap) * this.q); this.R.setSize(this.w, this.h, false); }
  sharp(q: number) { q = Math.min(1, Math.max(0.35, q)); if (Math.abs(q - this.q) < 0.01) return; this.q = q; this.size(); }
  draw(s: THREE.Scene, c: THREE.Camera) { this.R.render(s, c); }
  /** compile, upload and draw once, so the first real frame is as quick as the rest */
  warm(s: THREE.Scene, c: THREE.Camera) { this.R.shadowMap.needsUpdate = true; this.R.compile(s, c); this.R.render(s, c); this.R.getContext().finish(); }

  // ---------------------------------------------------------------- card pictures
  private shots = new Map<string, string>(); private jobs = new Set<string>(); private box: { s: THREE.Scene; c: THREE.PerspectiveCamera; cv: HTMLCanvasElement } | null = null; onThumb = () => {};
  /** a picture for a card, or '' while it is being drawn */
  pic(key: string) { const p = this.shots.get(key); if (p) return p; this.jobs.add(key); return ''; }
  forget() { for (const u of this.shots.values()) URL.revokeObjectURL(u); this.shots.clear(); this.jobs.clear(); }
  /** draws at most one waiting picture, straight on the main canvas just before the real frame covers it */
  thumb() {
    const key = this.jobs.values().next().value; if (key === undefined) return false; this.jobs.delete(key); const [what, a, b, c] = key.split('-'), age = +a; if (!this.box) { const s = new THREE.Scene(), cv = document.createElement('canvas'); cv.width = cv.height = 168; const sun = new THREE.DirectionalLight(0xfff1dc, 2.7); sun.position.set(-4, 9, 7); s.add(sun, new THREE.HemisphereLight(0xe4f0ff, 0xb09878, 2.1)); this.box = { s, c: new THREE.PerspectiveCamera(24, 1, 0.1, 80), cv }; }
    const { s, c: cam, cv } = this.box, R = this.R, g = new THREE.Group(), drop: { dispose(): void }[] = []; const still = (k: Kit, x = 0, z = 0, sc = 1) => { const add = (q: Kit, px: number, py: number, pz: number) => { const m = new THREE.Mesh(q.geo(0.5), paint()); m.position.set(px, py, pz); m.scale.setScalar(sc); g.add(m); drop.push(m.geometry, m.material as THREE.Material); }; add(k, x, 0, z); for (const p of k.spins) add(p.kit, x + p.x * sc, p.y * sc, z + p.z * sc); };
    const fig = (f: { kit: Kit; pose: number; hover: number; size: number }, x = 0, yaw = 0.35, sc = 1) => { const h = new Herd(f.kit, 1, f.pose, f.hover, false); h.start(); h.put(x, 0, 0, yaw, sc); h.end(); g.add(h.mesh); drop.push(h); }; let far = 9.5, y = 0.75;
    if (what === 'b') { still(building(+b, age, tierOfThumb(+c)), 0, 0); far = 10.4; y = 0.62; } else if (what === 'hall') { still(hall(age)); far = 14; y = 1.4; } else if (what === 'wonder') { still(wonder(age)); far = 13.4; y = 1.4; } else if (what === 'ark') { still(ark()); far = 17; y = 2.6; } else if (what === 'wall') { still(wallPart(age), -1.6, 0); still(wallPart(age), 1.6, 0); still(gate(age)); far = 9.5; y = 0.7; } else if (what === 'hero') { fig(hero(age)); far = 4.7; y = 0.68; } else if (what === 'troop') { fig(troop(age), -0.36, 0.5, 0.95); fig(troop(age), 0.4, 0.2, 0.95); far = 5.3; y = 0.65; } else if (what === 'tower') { still(tower(age), 0, 0, 1.4); far = 6; y = 0.55; }
    const L = LOOK[age]; s.background = new THREE.Color(L.sky).lerp(new THREE.Color(L.ground), 0.35); s.add(g); g.rotation.y = what === 'hero' || what === 'troop' ? 0 : -0.5; cam.position.set(0, y + far * 0.5, far * 0.87); cam.lookAt(0, y, 0); const n = 168 / R.getPixelRatio(), night = U.night.value; U.night.value = 0.7; g.updateMatrixWorld(true); const v = new THREE.Vector4(); R.getViewport(v); R.setViewport(0, 0, n, n); R.setScissor(0, 0, n, n); R.setScissorTest(true); R.render(s, cam); const H = R.domElement.height; cv.getContext('2d')!.drawImage(R.domElement, 0, H - 168, 168, 168, 0, 0, 168, 168); R.setScissorTest(false); R.setViewport(v); U.night.value = night; s.remove(g); drop.forEach(d => d.dispose());
    cv.toBlob(b => { if (!b) return; this.shots.set(key, URL.createObjectURL(b)); this.onThumb(); }, 'image/webp', 0.9); return true;
  }
}
