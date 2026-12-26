// When to draw, and how sharply. Even beats fast: a phone with a 120 Hz screen that can only manage 80 pictures a second shows some for one refresh and some for two, and that looks like stopping and starting. So a picture is drawn on every refresh, or on every second one, but never a mixture.
const KNOWN = [60, 90, 120, 144, 165];
export interface Kept { every: number; q: number; /** how often a try at every refresh has failed */ no?: number }
export class Pace {
  /** seconds between refreshes of the screen */ period = 1 / 60; /** draw on every one of these, or every second one */ every = 1; /** sharpness, 0.4 to 1 */ q = 1; /** never change the sharpness */ fixed = false; /** at most about 60 a second (menus) */ calm = false; /** never more than about 60 a second in play either */ steady = false;
  /** for the read-out */ worst = 0; rate = 60; private seen: number[] = []; private at = 0; private drawn = 0; private n = 0; private late = 0; private done = 0; private asked = 0; private behind = 0; private nudged = 0; private sum = 0; private big = 0; private good = 0; private tried = 0; private fell = false; private known = false;
  constructor(kept?: Partial<Kept> | null) { if (kept && kept.q! >= 0.4 && kept.q! <= 1) this.q = kept.q!; if (kept?.every === 1) this.keen = true; this.no = Math.max(0, Math.min(9, Math.floor(kept?.no ?? 0) || 0)); }
  /** half a second of drawing on every refresh, to see whether it holds */ private trial = false; private no = 0;
  /** it managed every refresh last time */ private keen = false;
  get hz() { return Math.round(1 / this.period); }
  get quick() { return this.hz >= 100; }
  get kept(): Kept { return { every: this.trial ? 2 : this.every, q: this.q, no: this.no }; }
  /** the sharpest there is room for: see `size` in gfx/view.ts */ cap = 1; private roof = 1; private back = 0; private busy = 0;
  /** how long the page itself worked on the last picture, in milliseconds */ worked(ms: number) { this.busy += ms / 1000; this.own = ms; } private own = 0;
  /** waits of a tenth of a second or more in this flight: how many, the longest, and how much of that one was the page's own work, in milliseconds */ froze = { n: 0, ms: 0, page: 0 };
  /** forget the clock: the game was stopped, or something was loading */
  rest() { this.at = this.drawn = 0; this.clear(); if (this.trial) { this.trial = false; this.every = 2; } }
  private huge = 0;
  /** One picture timed behind the loading screen, in milliseconds: a slow phone begins as sharp as it can manage, not at full and then down. */
  measured(ms: number) { if (!this.fixed && ms > 80) { this.q = Math.max(0.4, Math.min(this.q, +(this.q * Math.sqrt(16 / ms)).toFixed(2))); this.fell = true; } }
  /** A new flight: make room to be sharper. */
  fresh() { if (!this.fell && this.good > 3 && this.q < 1) this.q = Math.min(1, +(this.q + 0.15).toFixed(2)); this.fell = false; this.roof = 1; this.back = 0; this.froze = { n: 0, ms: 0, page: 0 }; if (!this.quick) this.every = 1; this.good = this.nudged = 0; this.tried = Math.max(0, this.tried - 1); this.rest(); }
  private clear() { this.busy = this.n = this.late = this.done = this.asked = this.behind = this.sum = this.big = 0; }
  /** The screen's own rate, from the shortest gaps between refreshes. It can change: phones slow the screen down to save power. */
  private learn(d: number) {
    if (d < 0.004 || d > 0.2) return; this.seen.push(d); if (this.seen.length < 40) return; const s = this.seen.sort((a, b) => a - b), g = s[8]; this.seen = []; let k = 60; for (const h of KNOWN) if (Math.abs(1 / g - h) < Math.abs(1 / g - k)) k = h; if (k === this.hz && this.known) return;
    this.period = 1 / k; this.every = k >= 100 && (this.steady || !this.keen) ? 2 : 1; this.known = true; this.clear();
  }
  /** Call at every refresh, with the browser's time in milliseconds. Gives the seconds to move the game on by, or 0 to leave this refresh alone. `ready`: the last picture is already finished. */
  tick(ms: number, ready: boolean): number {
    const t = ms / 1000; if (!this.at) { this.at = this.drawn = t; return this.period; } const d = t - this.at; this.at = t; this.learn(d); const P = this.period, every = (this.calm || this.steady) && this.quick ? 2 : this.every, gap = t - this.drawn;
    if (gap < (every - 0.4) * P) { this.asked++; if (ready) this.done++; return 0; } this.drawn = t; if (gap > 0.1 && gap < 6) { const F = this.froze; F.n++; if (gap * 1000 > F.ms) { F.ms = Math.round(gap * 1000); F.page = Math.round(this.own); } } if (gap > 6) { /* once is a pause; again and again is a chip that cannot do it */ this.clear(); if (++this.huge > 1 && !this.fixed) this.q = 0.4; return P; } this.huge = 0;
    this.n++; this.sum += gap; this.big = Math.max(this.big, gap); if (gap > (every + 0.5) * P) this.late++; if (!ready) this.behind++; if (this.sum > (this.trial ? 0.5 : 1.5) && this.n > 8 || this.n > 2 && this.sum > 2.4 && this.big < this.sum * 0.6) /* the second is for pictures of a second and more: nine of those are too long to wait for help */ this.judge(every);
    const k = Math.max(1, Math.round(gap / P)); return Math.min(0.1, Math.abs(gap - k * P) < P * 0.35 ? k * P : gap);
  }
  private judge(every: number) {
    const late = this.late / this.n, behind = this.behind / this.n, mean = this.sum / this.n, early = this.asked ? this.done / this.asked : 0, hard = this.busy / this.sum; this.worst = this.big; this.rate = 1 / mean; this.clear(); const down = (by: number) => { this.fell = true; this.good = 0; this.roof = Math.max(0.4, this.q - 0.05); if (!this.fixed) this.q = Math.max(0.4, +(this.q - by).toFixed(2)); };
    if (this.quick && every === 1) { if (late > 0.05 || (behind > 0.03 && behind < 0.97)) { this.every = 2; this.keen = false; this.tried += 2; this.good = 0; if (this.trial) this.no++; } else this.good++; this.trial = false; return; }
    if (late > 0.12) { /* the graphics chip is waiting for the page: a blurrier picture would not help */ if (hard > 0.75 && behind < 0.3) { this.good = 0; return; } if (this.q <= 0.55 && !this.fixed && this.every < 2) this.every = 2; down(mean > 1 / 32 ? 0.3 : 0.15); return; }
    /* on time to start but not to finish: pictures land now on one refresh, now on the next. A little less sharp settles it. Always late is fine: that is just as even. Twice at most, since not every phone reports this well */ if (behind > 0.06 && behind < 0.94 && this.nudged < 2 && this.q > 0.75) { this.nudged++; down(0.12); return; } if (late > 0.03) { this.good = 0; return; }
    /* down to every second refresh on an ordinary screen, and every picture is finished with time to spare: that was one hard moment, so go back. It used to stay at 30 a second until the game was closed */ if (!this.quick && every === 2 && early > 0.97 && this.good >= 3 && this.back < 3) { this.every = 1; this.good = 0; this.back++; return; }
    this.good++; /* all well for a while: a little sharper, but not back to what was too much, unless that was long ago */ if (this.good % 20 === 0) this.roof = Math.min(1, this.roof + 0.05); if (!this.fixed && !this.calm && (this.quick || every === 1) && this.good >= 4 && this.q < Math.min(this.cap, this.roof) && behind < 0.03) this.q = Math.min(1, +(this.q + 0.05).toFixed(2));
    /* always finished by the refresh in between: every refresh will do. Not always? It may still hold, because the processor and the graphics chip work side by side. Try it, but only twice ever if it fails */ if (this.quick && !this.calm && !this.steady && (early > 0.97 || this.no < 2) && this.good >= 3 && this.tried < 2 && this.q >= 1) { this.every = 1; this.trial = true; this.good = 0; }
  }
}
