// Pictures of the places, without the game round them.
import { build } from '../src/climb/build';
import { Site, type SiteId } from '../src/gfx/site';
import { View } from '../src/gfx/view';
import { placeById, routeById, tide } from '../src/play/routes';
const V = new View(document.getElementById('c') as HTMLCanvasElement, true); let had = '';
(window as any).still = async (id: string, cam: number[], to: number[], W: number, H: number, fov = 52) => {
  const r = id === 'tide' ? null : routeById(id), plan = r?.plan ?? tide(5), wall = build(plan), site = (r?.place ?? 'dusk') as SiteId; if (had !== id) { V.use(await Site.load(V.R, site, wall, { water: r ? placeById(r.place).water : -7 })); had = id; } V.size(W, H, 1); V.cam.fov = fov; V.cam.position.set(cam[0], cam[1], cam[2]); V.cam.lookAt(to[0], to[1], to[2]); V.cam.updateProjectionMatrix();
  const S = V.site!, B = S.wall.bolts, k = B.findIndex(b => b.y > to[1]) - 1; for (let i = 0; i < 14; i++) S.update(0.3, V.cam.position, to[1], { weight: {}, broke: [] }, k > 0 ? { x: to[0], y: to[1], z: to[2], clip: k, tight: 0 } : null, 3); V.follow(to[0], to[1], to[2], 7); V.draw(); return { u: V.canvas.toDataURL('image/png'), calls: V.R.info.render.calls, tris: V.R.info.render.triangles };
};
(window as any).ready = true;
