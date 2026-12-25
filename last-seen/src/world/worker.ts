import { buildChunk } from './chunk';
onmessage = (e: MessageEvent<{ k: number; lod: number }>) => { const b = buildChunk(e.data.k, e.data.lod), t: Transferable[] = []; for (const p of [b.solid, b.marks]) for (const a of Object.values(p)) t.push((a as Float32Array).buffer); (postMessage as (m: unknown, t: Transferable[]) => void)(b, t); };
