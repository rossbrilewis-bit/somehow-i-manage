// npx vite-node dev/chapters.ts -- english1,huns3 [level of the player] [harder foes]
import { goals, MISSIONS } from '../src/play/story';
import { play } from './play';
const a = process.argv.slice(2).filter(q => q !== '--' && !q.includes('chapters')), ids = !a[0] || a[0] === 'all' ? MISSIONS.map(m => m.id) : a[0].split(','); for (const id of ids) { const r = play(id, +(a[1] ?? 3), +(a[2] ?? 0)); const g = goals(r.w, r.m).map(q => `${q.state > 0 ? '+' : q.state < 0 ? '-' : '.'}${q.extra ? '*' : ''}${q.text}`).join(' | '); console.log(`${r.won ? 'WON ' : 'LOST'} ${id} ${r.min.toFixed(1)}min ${r.ms.toFixed(2)}ms pop${r.w.s.players[0].pop} age${r.w.s.players[0].age} :: ${g}`); } 
