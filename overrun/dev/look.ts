// A photo studio: one car, one place, one sky. look.html?course=cedar&sky=mist&car=vela&s=300&cam=ref
import * as THREE from 'three';
import { progress, start } from '../src/gfx/assets';
import { Blobs } from '../src/gfx/blobs';
import { CarView, kit } from '../src/gfx/carview';
import { Edge } from '../src/gfx/edge';
import { Ground } from '../src/gfx/ground';
import { G, type Sky } from '../src/gfx/light';
import { Plants } from '../src/gfx/plants';
import { FINE, View } from '../src/gfx/view';
import { course } from '../src/sim/courses';
import { spec } from '../src/sim/specs';
import { Track, type Spot } from '../src/sim/track';
const P = new URLSearchParams(location.search), g = (k: string, d: string) => P.get(k) ?? d; (window as any).progress = progress;
(async () => {
  const t0 = performance.now(), mark = (s: string) => console.log(s, Math.round(performance.now() - t0)); const V = new View(document.getElementById('c') as HTMLCanvasElement); start(V.R); V.set(FINE[+g('fine', '2')]); V.size(1);
  const T = new Track(course(g('course', 'cedar'))); mark('track'); const gr = new Ground(T), pl = new Plants(T, gr); pl.plant(); mark(`plant ${pl.trees.length} trees ${pl.posts.length} posts ${pl.rocks.length} rocks`); await gr.build(async () => {}); mark('ground'); await pl.build(); mark('plants'); const ed = new Edge(T); await ed.build(async () => {}); mark('edge'); V.scene.add(ed.group); V.casters.add(ed.casters); V.scene.add(gr.group, pl.group); V.casters.add(pl.casters); V.cut = pl.cut; V.road = gr.roadMat; V.up.set(0, 1, 0); pl.cut.value = V.fine.trees;
  const id = g('car', 'vela'), S = spec(id), k = await kit(id), c = new CarView(id, k, { paint: P.get('paint') ? parseInt(P.get('paint')!, 16) : S.paint, plate: '20·27' }); V.scene.add(c.root); V.casters.add(c.cast); mark('car');
  const s = +g('s', '300'), lat = +g('lat', '0'), p = T.place(s, lat), sp: Spot = { i: p.i, s: 0, lat: 0, y: 0, nx: 0, ny: 1, nz: 0, kind: 0 }; T.under(p.x, p.z, sp); const up = new THREE.Vector3(sp.nx, sp.ny, sp.nz), f = new THREE.Vector3(Math.sin(p.yaw + +g('yaw', '0')), 0, Math.cos(p.yaw + +g('yaw', '0'))), l = new THREE.Vector3().crossVectors(up, f).normalize(); f.crossVectors(l, up); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(l, up, f)), W = [0, 1, 2, 3].map(i => ({ steer: i < 2 ? +g('steer', '0') : 0, roll: i * 0.4, s: 0 })); c.pose(p.x, sp.y, p.z, q, W); c.steer(+g('steer', '0') * 3.2);
  const bl = new Blobs(1); V.scene.add(bl.mesh); bl.set(0, c.root.matrix, c.info);
  c.lights(+g('head', '0'), +g('tail', '0.8'), +g('brake', '0')); V.focus.set(p.x, sp.y, p.z); V.up.copy(up); await V.place(T.c.look, g('sky', 'mist') as Sky, p.yaw + +g('turn', '0.9')); G.uFogY.value = sp.y; mark('sky'); c.u.uDirt.value = +g('dirt', '0.15');
  const cams: Record<string, number[]> = { ref: [2.6, 1.15, -5.2, -0.2, 0.62, 0.4, 42], chase: [0, 1.95, -6.0, 0, 0.95, 4, 60], side: [6.5, 1.1, 0.4, 0, 0.6, 0, 40], front: [2.4, 0.9, 5.4, 0, 0.55, 0, 40], high: [0, 40, -40, 0, 0, 30, 60], hood: [S.hood[0], S.hood[1], S.hood[2], S.hood[0], S.hood[1] - 0.35, 10, 68], road: [0, 1.4, -2, 0, 1.0, 12, 62], eye: [S.eye[0], S.eye[1], S.eye[2], S.eye[0], S.eye[1] - 1, 10, 70] }, C = P.get('at') ? P.get('at')!.split(',').map(Number) : cams[g('cam', 'ref')];
  const w = (a: number, b: number, d: number) => new THREE.Vector3(p.x, sp.y, p.z).addScaledVector(l, a).addScaledVector(up, b).addScaledVector(f, d); if (P.get('cab')) c.cabin(true, +P.get('cab')!); if (g('cam', '') === 'none') c.root.visible = false; V.cam.position.copy(w(C[0], C[1], C[2])); V.cam.lookAt(w(C[3], C[4], C[5])); V.cam.fov = C[6]; V.cam.updateProjectionMatrix(); V.cam.updateMatrixWorld(); pl.update(V.cam.position.x, V.cam.position.z); ed.update(V.cam.position, null); V.noBlur = true; V.cutTo();
  for (let i = 0; i < 7; i++) { V.draw(0.016); if (!i) mark('first'); } const gl = V.R.getContext() as WebGL2RenderingContext, px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); mark('drawn'); console.log(JSON.stringify(V.stats())); Object.assign(window, { V, T, gr, pl, c, THREE, G, done: true });
})().catch(e => { console.error('FAILED', e.stack ?? e); (window as any).done = true; });
