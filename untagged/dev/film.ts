// Film strips of any move on a real athlete: film({...}) draws N frames side by side.
import * as THREE from 'three';
import { Athlete, bytes, paintWith } from '../src/gfx/athlete';
import { Animator } from '../src/anim/animator';
import { Clips } from '../src/anim/pose';
import { play, GROUND, type Frame } from '../test/kit';
import { World } from '../src/move/world';
import { SCRIPTS } from './scripts';
const cv = document.getElementById('c') as HTMLCanvasElement, R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.setScissorTest(true); R.autoClear = false; paintWith(R);
const [mj, mb] = await Promise.all([fetch('/a/moves.json').then(r => r.json()), bytes('/a/moves.bin')]), clips = new Clips(mj, mb);
const KIT = { shirt: '#e8452c', legs: '#20242c', shoes: '#f4f4f4', trim: '#ffffff', name: 'Lewis', num: 7, style: 0 };
(window as any).lineup = async (ids: string[], W = 260, H = 520, face = 0) => {
  R.setSize(ids.length * W, H); const sc = new THREE.Scene(); sc.background = new THREE.Color('#8a94a0'); sc.add(new THREE.HemisphereLight(0xffffff, 0x777066, 1.6)); const s = new THREE.DirectionalLight(0xffffff, 2.6); s.position.set(2, 4, face ? -3 : 3); sc.add(s); R.clear(); const w = new World([GROUND]);
  for (let i = 0; i < ids.length; i++) { const a = await Athlete.load(ids[i], { ...KIT, style: i % 5, shirt: ['#e8452c', '#1b6fd8', '#f2b705', '#19a974', '#7b3ff2'][i % 5] }), an = new Animator(clips, a.rig), f = play([], [], () => ({}), 0.3)[9].b; for (let k = 0; k < 6; k++) an.update(f, 1 / 60, w, { mood: 'stand' }); a.pose(); sc.add(a.mesh); const c = new THREE.PerspectiveCamera(22, W / H, 0.1, 30); c.position.set(0.8, 1.2, face ? -5.2 : 5.2); c.lookAt(0, 0.95, 0); R.setViewport(i * W, 0, W, H); R.setScissor(i * W, 0, W, H); R.render(sc, c); sc.remove(a.mesh); } return ids.length;
};
(window as any).film = async (name: string, o: { n?: number; from?: number; to?: number; W?: number; H?: number; side?: number; up?: number; dist?: number; id?: string } = {}) => {
  const sr = SCRIPTS[name], { n = 12, W = 170, H = 210, side = 1.45, up = 0.6, dist = 4.6 } = o, from = o.from ?? sr.from, to = o.to ?? sr.to, a = await Athlete.load(o.id || 'leo', KIT), an = new Animator(clips, a.rig), w = new World([GROUND, ...sr.boxes], sr.pipes), fr: Frame[] = play(sr.boxes, sr.pipes, sr.script, to + 0.05, { yaw: sr.yaw || 0, y: sr.y || 0 }); a.mesh.castShadow = true;
  R.setSize(n * W, H); const sc = new THREE.Scene(); sc.background = new THREE.Color('#aab2ba'); sc.add(new THREE.HemisphereLight(0xffffff, 0x99908a, 1.5), a.mesh); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sc.add(sun, sun.target); const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#7f8a94' })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; sc.add(g); const gh = new THREE.GridHelper(80, 160, 0x666666, 0x8d98a2); gh.position.y = 0.003; sc.add(gh);
  for (const b of sr.boxes) { const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardMaterial({ color: '#c9a36a' })); m.position.set(b.x, b.y + b.h / 2, b.z); m.rotation.y = b.yaw || 0; m.castShadow = m.receiveShadow = true; sc.add(m); }
  for (const p of sr.pipes) { const A = new THREE.Vector3(...p.a), B = new THREE.Vector3(...p.b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, A.distanceTo(B)), new THREE.MeshStandardMaterial({ color: '#d33' })); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; sc.add(m); }
  R.clear(); let k = 0; const slip: number[] = []; let lf: number[] | null = null;
  for (let i = 0; i < fr.length && k < n; i++) { const b = fr[i].b; an.update(b, 1 / 60, w, { mood: 'ready' }); const P = a.rig.p, now = [P[17 * 3], P[17 * 3 + 1], P[17 * 3 + 2], P[21 * 3], P[21 * 3 + 1], P[21 * 3 + 2]]; if (lf && fr[i].t > from) for (const q of [0, 3]) if (now[q + 1] < 0.045 + b.y && lf[q + 1] < 0.045 + b.y && b.on) slip.push(Math.hypot(now[q] - lf[q], now[q + 2] - lf[q + 2]) * 60); lf = now;
    if (fr[i].t >= from + (k / (n - 1)) * (to - from) - 1e-6) { a.pose(); sun.position.set(b.x + 3, b.y + 7, b.z + 2); sun.target.position.set(b.x, b.y, b.z); const c = new THREE.PerspectiveCamera(32, W / H, 0.1, 60), y = (sr.yaw || 0) + (sr.cam ?? 0) + side; c.position.set(b.x + Math.sin(y) * dist, b.y + 1 + up, b.z + Math.cos(y) * dist); c.lookAt(b.x, b.y + 0.95, b.z); R.setViewport(k * W, 0, W, H); R.setScissor(k * W, 0, W, H); R.render(sc, c); k++; } }
  slip.sort((x, y) => x - y); return { name, slipMedian: +(slip[slip.length >> 1] || 0).toFixed(2), slip90: +(slip[Math.floor(slip.length * 0.9)] || 0).toFixed(2) };
};
(window as any).ready = true;
