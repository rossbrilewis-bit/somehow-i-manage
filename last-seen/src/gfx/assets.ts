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
  gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); aniso = Math.min(8, r.capabilities.getMaxAnisotropy()); most = Number(new URLSearchParams(location.search).get('widest')) || r.capabilities.maxTextureSize;
}
const counted = <T>(p: Promise<T>) => { tally.asked++; return p.finally(() => { tally.done++; }); };
/** A compressed picture. `data` means it holds numbers (normals, roughness), not colours. */
export async function picture(name: string, o: { data?: boolean; repeat?: boolean; aniso?: number } = {}): Promise<THREE.CompressedTexture> {
  const t = (await counted(ktx.loadAsync(`${BASE}${name}.ktx2`))) as THREE.CompressedTexture;
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? aniso; t.needsUpdate = true; return t;
}
/** A picture too wide for this graphics chip (some stop at 4096), unpacked and made half as wide and high until it fits. Too wide a picture shows as black, with no error. */
let plain: KTX2Loader | null = null, most = 1e9;
export const fits = (w: number) => w <= most;
export async function shrunk(name: string): Promise<THREE.DataTexture> {
  if (!plain) { plain = new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').setWorkerLimit(1); (plain as unknown as { workerConfig: object }).workerConfig = { astcSupported: false, astcHDRSupported: false, etc1Supported: false, etc2Supported: false, dxtSupported: false, bptcSupported: false, pvrtcSupported: false }; }
  const t = (await counted(plain.loadAsync(`${BASE}${name}.ktx2`))) as THREE.CompressedTexture, im = t.mipmaps![0] as { data: Uint8Array; width: number; height: number }; let { data, width: w, height: h } = im; t.dispose();
  while (w > most) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const i = (y * 2 * w + x * 2) * 4 + c; o[(y * W + x) * 4 + c] = (data[i] + data[i + 4] + data[i + w * 4] + data[i + w * 4 + 4]) >> 2; } data = o; w = W; h = H; }
  const d = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); d.magFilter = THREE.LinearFilter; d.needsUpdate = true; return d;
}
export const model = (name: string): Promise<GLTF> => counted(gltf.loadAsync(`${BASE}${name}.glb`));
export const bytes = (name: string): Promise<ArrayBuffer> => counted(fetch(BASE + name).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }));
