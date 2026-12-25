// Finding a way round trees, walls and houses. Whole numbers only, so every phone finds the same way.
export class Paths {
  /** 0 open, 1 blocked, 2 + n a gate that lets player n and friends through */ blk: Uint8Array; private g: Int32Array; private from: Int32Array; private mark: Int32Array; private done: Int32Array; private run = 0; private heap: Int32Array; private key: Int32Array; private n = 0; /** how many tiles were looked at this turn */ spent = 0; /** did the last search get there? */ there = false;
  constructor(public W: number) { const N = W * W; this.blk = new Uint8Array(N); this.g = new Int32Array(N); this.from = new Int32Array(N); this.mark = new Int32Array(N); this.done = new Int32Array(N); this.heap = new Int32Array(N * 2); this.key = new Int32Array(N * 2); }
  open(i: number, friends: number) { const b = this.blk[i]; return b === 0 || (b > 1 && ((friends >> (b - 2)) & 1) === 1); }
  private push(i: number, f: number) { let c = this.n++; if (c >= this.heap.length) { this.n--; return; } const H = this.heap, K = this.key; while (c > 0) { const p = (c - 1) >> 1; if (K[p] <= f) break; H[c] = H[p]; K[c] = K[p]; c = p; } H[c] = i; K[c] = f; }
  private pop() { const H = this.heap, K = this.key, top = H[0], n = --this.n; if (n > 0) { const i = H[n], f = K[n]; let c = 0; for (;;) { let k = 2 * c + 1; if (k >= n) break; if (k + 1 < n && K[k + 1] < K[k]) k++; if (K[k] >= f) break; H[c] = H[k]; K[c] = K[k]; c = k; } H[c] = i; K[c] = f; } return top; }
  /** The way from a tile to within `reach` tiles of the block x0..x1, y0..y1. Gives the corners to walk by, or the way to the nearest place it could get to. */
  find(sx: number, sy: number, x0: number, y0: number, x1: number, y1: number, reach: number, friends: number, most = 9000): number[] {
    const W = this.W, run = ++this.run, G = this.g, F = this.from, M = this.mark, D = this.done, s = sy * W + sx; this.n = 0; const h = (x: number, y: number) => { let dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; return dx > dy ? 10 * dx + 4 * dy : 10 * dy + 4 * dx; }; const R = reach * 10;
    G[s] = 0; F[s] = -1; M[s] = run; this.push(s, h(sx, sy)); let best = s, bh = h(sx, sy), count = 0; this.there = false;
    while (this.n > 0) {
      const i = this.pop(); if (D[i] === run) continue; D[i] = run; const x = i % W, y = (i / W) | 0, hh = h(x, y); if (hh < bh || (hh === bh && G[i] < G[best])) { bh = hh; best = i; } if (hh <= R) { best = i; this.there = true; break; } if (++count > most) break; const g = G[i];
      for (let d = 0; d < 8; d++) {
        const dx = d === 0 || d === 4 || d === 7 ? 1 : d === 1 || d === 5 || d === 6 ? -1 : 0, dy = d === 2 || d === 4 || d === 5 ? 1 : d === 3 || d === 6 || d === 7 ? -1 : 0, nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const j = ny * W + nx; if (D[j] === run || !this.open(j, friends)) continue; if (d > 3 && (!this.open(y * W + nx, friends) || !this.open(ny * W + x, friends))) continue;
        const ng = g + (d > 3 ? 14 : 10); if (M[j] !== run || ng < G[j]) { G[j] = ng; F[j] = i; M[j] = run; this.push(j, ng + h(nx, ny)); }
      }
    }
    this.spent += count; const raw: number[] = []; for (let i = best; i >= 0; i = F[i]) raw.push(i); raw.reverse(); return this.straighten(raw, friends);
  }
  /** keep only the corners that matter */
  private straighten(p: number[], friends: number) { if (p.length < 3) return p.slice(1); const out: number[] = [], W = this.W; let a = 0; while (a < p.length - 1) { let b = Math.min(p.length - 1, a + 24); while (b > a + 1 && !this.clear((p[a] % W) + 0.5, ((p[a] / W) | 0) + 0.5, (p[b] % W) + 0.5, ((p[b] / W) | 0) + 0.5, friends)) b = b - a > 6 ? a + ((b - a) >> 1) : b - 1; out.push(p[b]); a = b; } return out; }
  /** can somebody walk straight from here to there? */
  clear(ax: number, ay: number, bx: number, by: number, friends: number) {
    const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy); if (L < 0.01) return true; const n = Math.ceil(L * 2.5), px = (-dy / L) * 0.28, py = (dx / L) * 0.28, W = this.W; for (let k = 0; k <= n; k++) { const x = ax + (dx * k) / n, y = ay + (dy * k) / n; if (!this.open(((y + py) | 0) * W + ((x + px) | 0), friends) || !this.open(((y - py) | 0) * W + ((x - px) | 0), friends)) return false; } return true;
  }
  /** the nearest open tile, searching outwards */
  nearest(x: number, y: number, friends: number, far = 12): number { const W = this.W; for (let r = 0; r <= far; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(i < 0 ? -i : i, j < 0 ? -j : j) !== r) continue; const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W || b >= W) continue; if (this.open(b * W + a, friends)) return b * W + a; } return -1; }
}
