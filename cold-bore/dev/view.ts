import * as T from 'three'; import { View, QUALITY } from '../src/gfx/view'; import { World } from '../src/gfx/world'; import { Person } from '../src/gfx/people'; import { G } from '../src/gfx/core';
const Q = new URLSearchParams(location.search), num = (k: string, d: string) => (Q.get(k) || d).split(',').map(Number);
(async () => {
  const v = new View(document.getElementById('c') as HTMLCanvasElement); v.setQuality(QUALITY[Q.get('q') || 'high']); const w = await World.load(v.R, Q.get('map') || 'ironworks'); v.scene.add(w.scene);
  const [x, y, z] = num('p', '-40,1.7,12'), [a, b, c] = num('t', '0,3,0'); v.cam.position.set(x, y, z); v.cam.lookAt(a, b, c); v.cam.fov = num('f', '62')[0]; v.cam.updateProjectionMatrix();
  for (const s of (Q.get('who') || '').split(';').filter(Boolean)) { const [n, px, py, pz, yaw, clip, t] = s.split(':'); const o = await Person.make(n); o.root.position.set(+px, +py, +pz); o.root.rotation.y = +yaw * Math.PI / 180; o.cur = { clip: clip || 'idle', t: +(t || 0) }; o.update(0); o.light(w, 1, undefined, true); v.scene.add(o.root); }
  const f = v.cam.getWorldDirection(new T.Vector3()); v.shadowAt(v.cam.position.clone().addScaledVector(f, num('sd', '14')[0]), num('sh', '16')[0]); G.uTime.value = 1; if (Q.get('scope')) v.scope = 1; v.adapt(w, 9); v.render(); console.log('calls', v.R.info.render.calls, 'tris', v.R.info.render.triangles, JSON.stringify(v.R.getContext().getError())); (window as any).done = 1;
})().catch(e => { console.log('FAIL', e.stack); (window as any).done = 1; });
