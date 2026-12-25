// A page for looking at one place or plane at a time: still.html?at=fjord&s=0.1&up=45 or ?jets=1
import '@fontsource/sofia-sans-extra-condensed/900.css';
import * as THREE from 'three';
import { Course } from '../src/sim/course';
import { PAINTS, PLANES } from '../src/sim/planes';
import { Jet } from '../src/gfx/jet';
import { View } from '../src/gfx/view';
import { haze } from '../src/gfx/look';
const q = new URLSearchParams(location.search), V = new View(document.getElementById('c') as HTMLCanvasElement, q.get('low') === null), n = (k: string, d: number) => +(q.get(k) ?? d);
(async () => {
  await document.fonts.load('900 40px "Sofia Sans Extra Condensed"'); const t0 = performance.now(), C = new Course(q.get('at') ?? 'fjord', q.get('rev') !== null), t1 = performance.now(); await V.use(C, async () => 0); (window as any).ms = [t1 - t0, performance.now() - t1]; V.size(innerWidth, innerHeight, 1); const J: Jet[] = [];
  (window as any).look = (s: number, up: number, lat = 0, yaw = 0, pitch = 0) => { const a = C.at(s * C.len, lat * C.at(s * C.len).w), h = Math.max(a.y, C.top(a.x, a.z)); V.cam.position.set(a.x, h + up, a.z); const y = Math.atan2(a.tx, a.tz) + yaw; V.cam.lookAt(a.x + Math.sin(y) * 100, h + up + pitch * 100, a.z + Math.cos(y) * 100); const f = C.at(s * C.len + 34, lat * a.w); if (!J.length) J.push(new Jet(q.get('plane') ?? 'gannet', q.get('paint') ?? 'signal', 27)), V.scene.add(J[0].group, J[0].shadow); const j = J[0]; j.pose(f.x, h + up - 9, f.z, y - 0.1, 0.03, 0.35); j.burn(1, 1, 1); j.cast(C.top(f.x, f.z), C.slope(f.x, f.z), haze.uSun.value, C.ground(f.x, f.z) < 0); V.draw(0.016); const i = V.R.info.render; return [i.calls, i.triangles]; };
  (window as any).jets = (yaw: number, pitch: number) => { const a = C.at(200), y = 420; PLANES.forEach((p, i) => { const j = (J[i] ??= new Jet(p.id, PAINTS[(i * 3 + n('p', 0)) % PAINTS.length].id, 11 + i * 9)); V.scene.add(j.group); const c = i % 5, r = Math.floor(i / 5); j.pose(a.x + (c - 2 + r * 0.25) * 19, y - r * 13, a.z, yaw, pitch, 0); j.burn(0.8, 1, 1); }); const W = n("wide", 1) ? 1 : 0; V.cam.position.set(a.x + (W ? 0 : 19), y - 4, a.z - (W ? 128 : 62)); V.cam.lookAt(a.x + (W ? 0 : 19), y - (W ? 6 : 1), a.z); V.cam.fov = 26; V.cam.updateProjectionMatrix(); V.draw(0.016); };
  /* the new ones, close: from the front quarter, from behind and above */ (window as any).near = (ids: string[], yaw: number, pitch: number) => { const a = C.at(200), y = 420; ids.forEach((id, i) => { const j = (J[i] ??= new Jet(id, PAINTS[(i * 3) % PAINTS.length].id, 27)); V.scene.add(j.group); j.pose(a.x + (1 - i) * 17, y, a.z, yaw, pitch, 0); j.burn(0.9, 1 + i, 1); }); V.cam.position.set(a.x, y, a.z - 46); V.cam.lookAt(a.x, y, a.z); V.cam.fov = 28; V.cam.updateProjectionMatrix(); V.draw(0.016); };
  (window as any).V = V; (window as any).ready = true;
})(); void THREE;
