// Fetching pictures and models, with one count of how much has arrived for the loading bar.
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL + 'a/';
let ktx: KTX2Loader, gltf: GLTFLoader, aniso = 4;
export const tally = { asked: 0, done: 0 };
export function openAssets(r: THREE.WebGLRenderer) {
  ktx = new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').setWorkerLimit(4).detectSupport(r);
  gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
}
const counted = <T>(p: Promise<T>) => { tally.asked++; return p.finally(() => { tally.done++; }); };
/** A compressed picture. `data` means it holds numbers (normals, roughness), not colours. */
export async function picture(name: string, o: { data?: boolean; repeat?: boolean; aniso?: number } = {}): Promise<THREE.CompressedTexture> {
  const t = (await counted(ktx.loadAsync(`${BASE}${name}.ktx2`))) as THREE.CompressedTexture;
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? aniso; t.needsUpdate = true; return t;
}
export const model = (name: string): Promise<GLTF> => counted(gltf.loadAsync(`${BASE}${name}.glb`));
export const bytes = (name: string): Promise<ArrayBuffer> => counted(fetch(BASE + name).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }));
