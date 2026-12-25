// Plays the economy the way a person might and says when each age arrives. Battles are assumed won when the power is there; test/battle.ts checks that is fair.
import * as E from '../src/play/econ'; import { fresh, type State } from '../src/play/state'; import { AGES, LINES, NLINE } from '../src/play/ages';
export interface Life { /** minutes per visit */ on: number; /** hours between visits */ off: number; /** taps a second while playing */ tps: number; fights: number }
export function live(s: State, life: Life, days: number, note = (_: string) => {}, stop = 99) {
  let t = 0, playing = 0; const end = days * 86400, marks: { age: number; day: number; hours: number }[] = []; let foughtAt = 0;
  const buys = () => { // spend like a sensible player: whatever pays back soonest, plus the army when a fight is out of reach
    for (let n = 0; n < 60; n++) {
      const inc = E.perSec(s), opts: { c: number; v: number; f: () => boolean }[] = [];
      for (let i = 0; i < NLINE; i++) if (E.open(s, i)) { const c = E.cost(s, i), nx = E.nextMark(s.lv[i]), need = s.lv[i] < E.NEED[s.age] ? 2 : 1; let d = E.lineEarn(s, i, s.lv[i] + 1) - E.lineEarn(s, i); if (nx) d = Math.max(d, ((E.lineEarn(s, i, nx) - E.lineEarn(s, i)) / E.cost(s, i, nx - s.lv[i])) * c); opts.push({ c, v: (d * need) / c, f: () => E.build(s, i, 1) }); }
      for (const q of E.TAPS) { const c = E.tapCost(s, q.id); if (c < Math.max(30, inc * 60)) opts.push({ c, v: 1, f: () => E.tapUp(s, q.id) }); }
      if (E.canWonder(s)) opts.push({ c: E.wonderCost(s), v: (inc * 0.5) / E.wonderCost(s) * 2, f: () => E.wonderUp(s) }); if (s.store < 10 && E.storeCost(s) < inc * 900) opts.push({ c: E.storeCost(s), v: 1, f: () => { if (!E.pay(s, E.storeCost(s))) return false; s.store++; return true; } });
      if (s.stage < (s.age + 1) * 5 && E.power(s) < E.asks(s.stage, s.world)) for (const a of E.ARMY) { const c = E.armyCost(s, a.id); if (c < Math.max(80, inc * 400)) opts.push({ c, v: 0.5 / c * inc, f: () => E.armyUp(s, a.id) }); }
      const can = opts.filter(o => o.c <= s.coins && o.v > 0).sort((a, b) => b.v - a.v); let did = false; for (const o of can) if (o.f()) { did = true; break; } if (!did) break;
    }
  };
  while (t < end) {
    for (let k = 0; k < life.on * 60; k += 5) { // five seconds at a time
      E.gain(s, E.perSec(s) * 5 + E.tapValue(s) * life.tps * 5 * 1.35 * ((k / 60) % 3 < 1.2 ? 1 : 0.15)); t += 5; playing += 5; foughtAt += 5;
      const saving = E.needs(s).slice(0, 3).every(n => n.done); if (!saving) buys();
      if (foughtAt >= 150 / life.fights) { foughtAt = 0; if (E.power(s) >= E.asks(s.stage, s.world) * 0.95 && s.stage < (s.age + 1) * 5) { E.gain(s, E.purse(s, s.stage)); s.stage++; } else E.gain(s, E.purse(s, Math.max(0, s.stage - 1))); }
      if (E.last(s)) { if (E.ready(s)) { marks.push({ age: 9, day: t / 86400, hours: playing / 3600 }); return marks; } }
      else if (s.age >= stop + 1) return marks;
      else if (E.ageUp(s)) { marks.push({ age: s.age, day: t / 86400, hours: playing / 3600 }); note(`${AGES[s.age].name.padEnd(14)} day ${(t / 86400).toFixed(2).padStart(6)}  played ${(playing / 3600).toFixed(1).padStart(5)} h   income ${E.fmt(E.perSec(s)).padStart(7)}/s  power ${E.fmt(E.power(s))}  levels ${s.lv.slice(0, LINES.filter(l => l.from <= s.age).length).join(' ')}`); }
    }
    t += life.off * 3600; s.last = 0; E.away(s, life.off * 3600e3); for (let i = 0; i < NLINE; i++) E.collect(s, i);
  }
  return marks;
}
