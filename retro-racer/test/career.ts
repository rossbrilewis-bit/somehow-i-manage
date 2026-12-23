// Plays whole careers with a simulated player to check pacing: how long to the top, does everyone get offers, do numbers stay sane.
import { ROUTES, type Route } from '../src/career/data'; import * as K from '../src/career/career'; import { rng } from '../src/sim/util';
let bad = 0; const fail = (m: string) => { bad++; console.log('FAIL', m); };
for (const route of ['f1', 'drift', 'derby'] as Route[]) for (const q of [0.95, 0.75, 0.5, 0.1]) {
  const sum: string[] = []; for (let seed = 1; seed <= 3; seed++) {
    const c = K.newCareer({ name: 'Test', num: 7, route, diff: 1, colour: '#f00' }, seed * 99), r = rng(seed); let top = 0;
    for (let y = 0; y < 22; y++) { while (c.phase === 'hub') { if (c.scene) K.choose(c, c.scene.s.choices[Math.floor(r() * c.scene.s.choices.length)]); while (c.actions > 0) K.act(c, c.energy < 35 ? { k: 'rest' } : { k: 'train', i: Math.floor(r() * 5) });
        const e = K.entrants(c); if (e.length !== ROUTES[route].divs[c.div].teams * ROUTES[route].divs[c.div].perTeam) fail('grid size ' + e.length); for (const x of e) for (const v of Object.values(x.mods)) if (!(v > 0.6 && v < 1.7)) fail(`mod ${v} ${x.name}`);
        const n = e.length, ids = c.drivers.slice().sort((a, b) => b.skill + r() * 0.5 - a.skill - r() * 0.5).map(d => d.id); ids.splice(Math.max(0, Math.min(n - 1, Math.round((1 - q) * n + (r() - 0.5) * 5))), 0, 'me'); K.finishRound(c, { order: ids, overtakes: Math.floor(r() * 7), hp: r(), wrecks: Math.floor(r() * 4) }); if (!(c.rep >= 0 && c.rep <= 100) || !isFinite(c.cash)) fail('rep/cash'); }
      if (!c.offers.length) fail('no offers'); if (c.div === ROUTES[route].divs.length - 1 && !top) top = c.year; K.sign(c, c.offers[0]); JSON.parse(JSON.stringify(c)); }
    sum.push(`top yr ${top || '-'} div${c.div} rep${c.rep.toFixed(0)} titles${c.titles.length} $${(c.cash / 1e6).toFixed(1)}m age${c.age} sk${Math.round(c.skills.reduce((a, b) => a + b) / 5)}`); }
  console.log(route.padEnd(6), 'level', q, sum.join(' | ')); }
process.exitCode = bad ? 1 : 0;
