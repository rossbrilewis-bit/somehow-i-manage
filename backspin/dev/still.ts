// Stills of an empty hall. window.still(venue, camera, target)
import * as THREE from 'three'; import { Arena } from '../src/gfx/arena'; import { View } from '../src/gfx/view'; import { venue } from '../src/venues'; import { netMesh } from '../src/gfx/table';
const v = new View(document.getElementById('c') as HTMLCanvasElement);
(window as any).still = async (id: string, cam: number[], to: number[], W = 924, H = 427, fov = 56) => { const a = await Arena.load(v.R, id); v.use(a, venue(id).hall); const n = netMesh(venue(id)); v.scene.add(n.group); v.size(W, H, 1); v.cam.fov = fov; v.cam.updateProjectionMatrix(); a.update(3, 0.4); a.update(3, 0.4); v.shade(); v.cam.position.fromArray(cam); v.cam.lookAt(new THREE.Vector3().fromArray(to)); v.draw(); const u = v.canvas.toDataURL('image/png'); v.scene.remove(n.group); n.dispose(); return u; };
(window as any).ready = true;
