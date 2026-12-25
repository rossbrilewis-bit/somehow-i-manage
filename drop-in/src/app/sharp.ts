// How sharply to draw. Fewer pixels on a phone that cannot keep up, in the menus too.
export class Sharp {
  /** 1 is full sharpness */ quality = 1; fps = 60; private frames = 0; private slow = 0; private spent = 0; private crawls = 0;
  /** the fastest this screen has shown itself to be, and the sharpness it was last found to manage */
  private peak = 60; private roof = 1;
  /** a picture was drawn: dt is the time the game moved on by, whole is how long it really took */
  saw(dt: number, whole: number) {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
    // one long gap is loading; two with nothing quick between them is a device that cannot cope
    if (whole > 1.5) { this.frames = this.slow = this.spent = 0; if (++this.crawls > 1) this.quality = 0.3; return; } if (whole < 0.4) this.crawls = 0;
    this.frames++; this.spent += whole; if (dt > 1 / 48) this.slow++; if (this.spent < 2.5 && !(this.spent > 0.9 && this.frames < this.spent * 14)) return;
    const rate = this.frames / this.spent, r = this.slow / this.frames, q = this.quality; this.peak = Math.max(this.peak, rate); this.frames = this.slow = this.spent = 0;
    if (rate < 14) this.quality = Math.max(0.3, q * 0.55);
    else if (rate < 32) this.quality = Math.min(q, Math.max(0.45, q - 0.22));
    else if (r > 0.3) this.quality = Math.min(q, Math.max(0.55, q - 0.1));
    else if (this.peak > 100 && rate < 104) { if (q > 0.72) this.roof = this.quality = Math.max(0.72, q - 0.07); } // a 120 Hz screen: worth giving up a little sharpness for
    else if (r < 0.02 && q < 1 && rate > 58) { this.roof = Math.min(1, this.roof + 0.008); this.quality = Math.max(q, Math.min(this.roof, q + 0.04)); }
  }
}
