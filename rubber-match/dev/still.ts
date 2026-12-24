// Stills of an empty hall. window.still(venue, camera, target)
import * as THREE from 'three'; import { Arena } from '../src/gfx/arena'; import { View } from '../src/gfx/view'; import { venue } from '../src/venues';
const v = new View(document.getElementById('c') as HTMLCanvasElement);
(window as any).still = async (id: string, cam: number[], to: number[], W = 900, H = 420, fov = 60) => { const a = await Arena.load(v.R, id); v.use(a, venue(id).hall); v.size(W, H, 1); v.cam.fov = fov; v.cam.updateProjectionMatrix(); a.update(3, 0.4); a.update(3, 0.4); v.shade(); v.cam.position.fromArray(cam); v.cam.lookAt(new THREE.Vector3().fromArray(to)); v.draw(); return v.canvas.toDataURL('image/png'); }; (window as any).ready = true;
