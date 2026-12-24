// A strip of frames of the computer climber on a route, to look at how the body moves.
import * as THREE from 'three';
import { ClimbAnimator } from '../src/anim/climb';
import { Clips } from '../src/anim/pose';
import { build } from '../src/climb/build';
import { Climber, newClimb } from '../src/climb/climber';
import { RockWorld } from '../src/climb/wall';
import { Athlete, bytes } from '../src/gfx/athlete';
import { Site, type SiteId } from '../src/gfx/site';
import { View } from '../src/gfx/view';
import { Mover, S } from '../src/move/body';
import { evenSkills, tune } from '../src/move/tuning';
import { Bot } from '../src/play/bot';
import { placeById, routeById, tide } from '../src/play/routes';
const V = new View(document.getElementById('c') as HTMLCanvasElement, true); let site: Site | null = null, had = '', clips: Clips;
(window as any).film = async (id: string, times: number[], o: { W?: number; H?: number; cols?: number; cam?: number[]; fov?: number; pause?: number; look?: number[] } = {}) => {
  const W = o.W ?? 420, H = o.H ?? 420, cols = o.cols ?? 4, r = id === 'tide' ? null : routeById(id), wall = build(r?.plan ?? tide(5)), world = new RockWorld(wall), water = r ? placeById(r.place).water : -7; clips ??= new Clips(JSON.parse(new TextDecoder().decode(await bytes('a/moves.json'))), await bytes('a/moves.bin'));
  if (had !== id) { site = await Site.load(V.R, (r?.place ?? 'dusk') as SiteId, wall, { water }); V.use(site); had = id; } const S0 = site!, cl = new Climber(world, wall, new Mover(world, tune(evenSkills(7))), (r?.plan ?? tide(5)).safety, water), c = newClimb(wall), bot = new Bot(cl, { pause: o.pause ?? 0.15, doubt: 0 }), ath = await Athlete.load('mia', { shirt: '#19a7b5', legs: '#22262e', shoes: '#f2c14e', trim: '#ffffff' }); V.scene.add(ath.mesh); const an = new ClimbAnimator(clips, ath.rig);
  const sheet = document.createElement('canvas'); sheet.width = W * cols; sheet.height = H * Math.ceil(times.length / cols); const g = sheet.getContext('2d')!; V.size(W, H, 1); let t = 0, i = 0; const log: string[] = [];
  while (i < times.length && t < 200) { const p = bot.think(c, 1 / 60); cl.step(c, p, 1 / 60); t += 1 / 60; const pk = cl.peek(c, p), rp = cl.rope(c); an.climb(c.b, 1 / 60, world, {}, { c, cl, z: (x, y) => S0.cliff.z(x, y), stick: p, want: [pk.hands[0], pk.hands[1]], rope: rp });
    if (t >= times[i]) { ath.pose(); for (let k = 0; k < 8; k++) S0.update(1 / 60, V.cam.position, c.b.y, c, c.clip >= 0 || rp ? { ...an.tie, clip: c.clip, from: cl.safety === 'top' ? rp : null, tight: +(c.b.s === S.Rope) } : null, 3); const q = o.cam ?? [1.6, 0.6, 3.4], l = o.look ?? [0, 1.15, 0]; V.cam.fov = o.fov ?? 40; V.cam.position.set(c.b.x + q[0], c.b.y + q[1], c.b.z + q[2]); V.cam.lookAt(c.b.x + l[0], c.b.y + l[1], c.b.z + l[2]); V.cam.updateProjectionMatrix(); V.follow(c.b.x, c.b.y, c.b.z); V.draw(); g.drawImage(V.canvas, (i % cols) * W, Math.floor(i / cols) * H, W, H); g.fillStyle = '#fff'; g.font = '15px sans-serif'; g.fillText(`${t.toFixed(2)} ${S[c.b.s]} v${c.b.vx.toFixed(1)},${c.b.vy.toFixed(1)}`, (i % cols) * W + 6, Math.floor(i / cols) * H + 16); log.push(`${t.toFixed(2)} ${S[c.b.s]}`); i++; } }
  V.scene.remove(ath.mesh); ath.dispose(); return sheet.toDataURL('image/jpeg', 0.9);
};
void THREE; (window as any).ready = true;
