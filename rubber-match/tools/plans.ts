// Writes each venue as JSON for the Python tools. vite-node tools/plans.ts OUTDIR
import { mkdirSync, writeFileSync } from 'fs'; import { COURT_D, COURT_W, ATTACK, D, VENUES, W, ballSpot } from '../src/venues';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const v of VENUES) writeFileSync(`${out}/${v.id}.json`, JSON.stringify({ ...v, w: W, d: D, cw: COURT_W, cd: COURT_D, attack: ATTACK, balls: Array.from({ length: 8 }, (_, i) => ballSpot(i, 8)), boxes: [], pipes: [], signs: [], eye: [1.5, 1.7, -4] }));
