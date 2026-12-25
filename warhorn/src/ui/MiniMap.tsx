// The small map in the corner. Touch or drag on it to look somewhere else.
import { useEffect, useRef } from 'preact/hooks';
import type { Game } from '../app/game';
import { BI, BLDS, COLOURS, NODE, isWall } from '../sim/data';
import { GR } from '../sim/map';
import { Is } from '../sim/sim';
import { HX, HY } from '../gfx/view';
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], TEAM = COLOURS.map(c => hex(c[1])), SOIL: Record<number, number[]> = { [GR.grass]: [86, 112, 48], [GR.dirt]: [122, 98, 62], [GR.sand]: [196, 168, 116], [GR.water]: [44, 88, 112], [GR.ford]: [112, 146, 146], [GR.snow]: [206, 214, 224], [GR.dry]: [150, 134, 74] };
export function MiniMap(p: { game: Game; w: number }) {
  const ref = useRef<HTMLCanvasElement>(null), g = p.game, H = p.w / 2;
  useEffect(() => {
    const c = ref.current!, q = c.getContext('2d')!, off = document.createElement('canvas'), o = off.getContext('2d')!; let im: ImageData | null = null, stop = false; const draw = () => {
      const w = g.sim, v = g.view; if (!w || document.hidden) return; const W = w.W; if (!im || im.width !== W) { off.width = off.height = W; im = o.createImageData(W, W); } const d = im.data, m = w.map, S = v.sight, put = (i: number, r: number[], k = 1) => { d[i * 4] = r[0] * k; d[i * 4 + 1] = r[1] * k; d[i * 4 + 2] = r[2] * k; };
      for (let i = 0; i < W * W; i++) { const s = S[i], k = s === 2 ? 1 : 0.66; d[i * 4 + 3] = s ? 255 : 0; if (!s) continue; const r = m.res[i]; put(i, m.crag[i] ? [104, 98, 90] : r === NODE.tree ? [44, 66, 32] : r === NODE.gold ? [246, 200, 60] : r === NODE.stone ? [220, 222, 226] : SOIL[m.ground[i]] ?? SOIL[0], k); }
      for (const b of w.s.blds) { const wall = isWall(b.k); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = (b.y + y) * W + b.x + x; if (S[i]) put(i, b.o < 0 ? [240, 232, 214] : b.k === BI.farm ? TEAM[w.s.players[b.o].col].map(t => t * 0.7 + 50) : TEAM[w.s.players[b.o].col], wall ? 0.8 : 1); } } for (const u of w.s.units) if (u.hp > 0 && !u.home && u.o >= 0) { const i = Math.floor(u.y) * W + Math.floor(u.x); if (S[i] === 2) { const t = TEAM[w.s.players[u.o].col]; put(i, t); if (Is.soldier[u.k] && u.x > 1) { put(i - 1, t); put(i - W, t); } } }
      for (const r of w.s.relics) if (!r.by) { const i = Math.floor(r.y) * W + Math.floor(r.x); if (S[i]) for (const k of [0, 1, W, W + 1]) put(i + k, [255, 240, 150]); }
      o.putImageData(im, 0, 0); const R = c.width / W / 2; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); q.setTransform(R, R / 2, -R, R / 2, c.width / 2, 0); q.imageSmoothingEnabled = true; q.drawImage(off, 0, 0);
      const now = performance.now(), ring = (x: number, y: number, col: string, k: number) => { q.save(); q.setTransform(1, 0, 0, 1, (x - y) * R + c.width / 2, ((x + y) * R) / 2); q.strokeStyle = col; q.lineWidth = 2.5; q.beginPath(); q.ellipse(0, 0, 5 + k * 13, 3 + k * 7, 0, 0, 7); q.stroke(); q.restore(); }; for (const n of g.notes) if (n.x && n.kind === 'bad' && now - n.t < 6000) ring(n.x, n.y, '#ff4a34', (now / 700) % 1); for (const a of g.goals()) if (a.way && !a.extra) ring(a.way[0], a.way[1], '#ffd94a', (now / 1100) % 1);
      q.setTransform(1, 0, 0, 1, 0, 0); const z = 128 / v.tile, s = (R / HX), sy = R / 2 / HY; q.strokeStyle = '#fff'; q.lineWidth = 2; q.strokeRect((v.cx - (v.w / 2) * z) * s + c.width / 2, (v.cy - (v.h / 2) * z) * sy, v.w * z * s, v.h * z * sy);
    }; const loop = () => { if (stop) return; draw(); setTimeout(loop, 260); }; loop(); return () => { stop = true; };
  }, []);
  const go = (e: PointerEvent) => { const b = ref.current!.getBoundingClientRect(), w = g.sim; if (!w) return; const R = b.width / w.W / 2, a = (e.clientX - b.left - b.width / 2) / R, c = ((e.clientY - b.top) * 2) / R; g.view.goTo((a + c) / 2, (c - a) / 2); };
  return <canvas ref={ref} class="mini" width={Math.round(p.w * 2)} height={Math.round(H * 2)} style={{ width: p.w + 'px', height: H + 'px' }} aria-label="Map" onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); go(e); }} onPointerMove={e => { if (e.buttons) go(e); }} />; void BLDS;
}
