// Writes each venue as JSON for the Python tools. vite-node tools/plans.ts OUTDIR
import { mkdirSync, writeFileSync } from 'fs'; import { D, HL, HW, TH, VENUES, W } from '../src/venues';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const v of VENUES) writeFileSync(`${out}/${v.id}.json`, JSON.stringify({ ...v, w: W, d: D, hl: HL, hwid: HW, th: TH, eye: [1.2, 1.5, -2.6] }));
