// The net over the baked table: a real mesh you can see through, with its white tape. Drawn live so it can shiver when a ball clips it.
import * as THREE from 'three';
import { HW, NET, OVER, TH, type Venue } from '../venues';
export function netMesh(v: Venue) {
  const group = new THREE.Group(), w = (HW + OVER) * 2, neon = v.hall === 'neon', c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d')!;
  g.clearRect(0, 0, 1024, 128); g.strokeStyle = neon ? 'rgba(90,210,255,.9)' : 'rgba(16,24,30,.92)'; g.lineWidth = 1.7;
  for (let x = 0; x <= 1024; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } for (let y = 0; y <= 128; y += 9.1) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9, emissive: neon ? 0x2aa8ff : 0, emissiveMap: neon ? t : null, emissiveIntensity: 0.8 });
  const tape = new THREE.MeshStandardMaterial({ color: neon ? 0xff6aa8 : 0xf4f6f8, roughness: 0.7, side: THREE.DoubleSide, emissive: neon ? 0xff3d8b : 0, emissiveIntensity: 0.9 });
  const a = new THREE.PlaneGeometry(w, NET - 0.012, 24, 1), b = new THREE.BoxGeometry(w, 0.013, 0.006, 24, 1, 1), A = new THREE.Mesh(a, mesh), B = new THREE.Mesh(b, tape); A.position.y = TH + (NET - 0.012) / 2; B.position.y = TH + NET - 0.0065; A.renderOrder = 2; B.castShadow = true; group.add(A, B);
  const p0 = a.attributes.position.array.slice(), q0 = b.attributes.position.array.slice(); let shake = 0, at = 0, time = 0;
  return {
    group,
    /** a ball touched it here, this hard */ hit(x: number, v: number) { shake = Math.min(0.05, 0.008 + v * 0.006); at = x; time = 0; },
    tick(dt: number) { if (shake < 0.0005) return; time += dt; shake *= Math.exp(-dt * 6); for (const [m, o] of [[A, p0], [B, q0]] as const) { const P = m.geometry.attributes.position, r = P.array as Float32Array; for (let i = 0; i < P.count; i++) r[i * 3 + 2] = o[i * 3 + 2] + Math.sin(time * 42) * shake * Math.exp(-(((o[i * 3] - at) / 0.35) ** 2)) * (m === B ? 1 : o[i * 3 + 1] / NET + 0.5); P.needsUpdate = true; } },
    dispose() { a.dispose(); b.dispose(); mesh.dispose(); tape.dispose(); t.dispose(); },
  };
}
export type Net = ReturnType<typeof netMesh>;
