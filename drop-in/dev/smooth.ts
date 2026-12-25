// npx vite-node dev/smooth.ts : how smoothly each trick moves (see test/smooth.ts)
import { all } from '../test/smooth'; for (const s of ['bmx', 'skate', 'snow', 'ski'] as const) for (const { name, m } of all(s)) console.log(s.padEnd(6), name.padEnd(18), `jolt ${m.jolt.toFixed(2)} (${m.at})`.padEnd(40), `judder ${m.judder.toFixed(0)}%`, m.ok ? '' : 'FELL');
