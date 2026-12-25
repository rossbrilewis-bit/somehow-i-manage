// Plays a battle by itself: the Auto button, and the tests that check every stage can be won.
import { Battle, GATE, TOP, W, type Input } from './battle';
const LIKE: Record<string, number> = { front: 9, multi: 9, chain: 8, atk: 7, spd: 7, fan: 6, pierce: 6, meteor: 6, fire: 6, zap: 6, run: 5, crit: 5, spirit: 5, orb: 5, giant: 4, ice: 4, hp: 4, steal: 4, shield: 5, rage: 3, troop: 3, tower: 3, ultra: 3, thorn: 2, wallb: 3, rear: 2, side: 3, coin: 2, move: 2 };
export const choose = (b: Battle) => b.offer.map(o => ({ id: o.id, v: o.id === 'heal' ? (b.hero.hp < b.hero.max * 0.35 ? 12 : 3) : o.id === 'mend' ? (b.wall.hp < b.wall.max * 0.4 ? 12 : 3) : (LIKE[o.id] ?? 1) - b.has(o.id) * 0.4 })).sort((a, c) => c.v - a.v)[0].id;
export function drive(b: Battle, i: Input) {
  const h = b.hero; i.x = i.z = 0; i.ult = b.ult >= 1 && (b.foes.length >= 6 || b.bossUp || b.wall.hp < b.wall.max * 0.5); if (h.down > 0) return i; let fx = 0, fz = 0, risk = 0;
  const flee = (dx: number, dz: number, w: number) => { const l = Math.hypot(dx, dz) || 1; fx += (dx / l) * w; fz += (dz / l) * w; risk = Math.max(risk, w); };
  for (const s of b.shots) if (s.foe) { const rx = h.x - s.x, rz = h.z - s.z, v = Math.hypot(s.vx, s.vz), al = (rx * s.vx + rz * s.vz) / v, off = (rx * s.vz - rz * s.vx) / v; if (al > -0.2 && al < 3.2 && Math.abs(off) < 0.85) { const k = off >= 0 ? 1 : -1; flee((s.vz / v) * k, (-s.vx / v) * k, 1.6 - al * 0.3); } }
  for (const m of b.marks) if (!m.good) { if (m.line) { const dx = m.x2 - m.x, dz = m.z2 - m.z, l = Math.hypot(dx, dz), off = ((h.x - m.x) * dz - (h.z - m.z) * dx) / l; if (Math.abs(off) < m.r + 0.7) { const k = (off >= 0 ? 1 : -1) * (Math.abs(h.x) > W - 1.2 && Math.sign(off * dz) === Math.sign(h.x) ? -1 : 1); flee((dz / l) * k, (-dx / l) * k, 2); } } else if (Math.hypot(h.x - m.x, h.z - m.z) < m.r + 0.6) flee(h.x - m.x + 0.01, h.z - m.z, 2); }
  for (const f of b.foes) if (f.hp > 0) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < f.r + (f.k === 'bomber' ? 2.6 : f.k === 'boss' ? 2.6 : h.moving ? 2.2 : 1.4)) flee(h.x - f.x, h.z - f.z, 1.2); }
  if (risk > 0) { fx += (0 - h.x) * 0.12; fz += (3.5 - h.z) * 0.12; if (h.z > GATE - 1.5) fz -= 0.7; if (h.z < TOP + 5) fz += 0.7; const l = Math.hypot(fx, fz) || 1; i.x = fx / l; i.z = fz / l; return i; }
  const t = b.nearest(h.x, h.z, 30, true), any = t ?? b.nearest(h.x, h.z, 30), wantZ = 3.8; if (!t && any) { const dx = any.x - h.x; i.x = Math.abs(dx) > 0.5 ? Math.sign(dx) : (Math.floor(b.t / 1.5) % 2 ? 1 : -1); i.z = h.z > -2 ? -0.4 : 0.4; return i; } if (!any) { const c = b.coins.find(c => !c.heart || h.hp < h.max); const gx = c ? c.x : 0, gz = c ? c.z : wantZ, d = Math.hypot(gx - h.x, gz - h.z); if (d > 0.4) { i.x = (gx - h.x) / d; i.z = (gz - h.z) / d; } }
  return i;
}
/** the whole battle at once */
export function playOut(b: Battle, limit = 900) { const i: Input = { x: 0, z: 0, ult: false }; while (b.state !== 'won' && b.state !== 'lost' && b.t < limit) { if (b.state === 'pick') b.take(choose(b)); else b.step(drive(b, i)); b.ev.length = 0; } return b; }
