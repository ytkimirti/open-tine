// Keeps up with the screen. When pictures come late they are made with fewer points, just until they are on time again, and with more as soon as that works too.
// How long the graphics card was busy says little: it slows down by itself when there is not much to do, and other apps use it as well. So only what can be seen counts: whether each picture is there when the screen wants it.
const STEP = 0.88, SOME = 24, LATE = 1.2, NOW_AND_THEN = 1.05;
export class Pace {
  /** Points of the picture for one of the screen, each way. */ scale = 1; /** The least that is still worth looking at. */ least = 0.55; /** What the screen leaves for one picture, seconds. */ beat = 1 / 60;
  /** 2 when a picture for every second beat is all this machine can do: better sharp than hopelessly late. */ every = 1; private hope = 0; private rest = 20; /** What size did for every second one. */ private half = 1;
  private seen: number[] = []; private slower = 0; private took: number[] = []; private long: number[] = []; private skip = 0; private fine = 0; private wait = 2; private grown = 0; private top = 0;
  /** While nothing has to be drawn, the screen's own beat shows. */
  idle(dt: number) { this.learn(dt, true); this.took = []; }
  /** Something else is going to be looked at: what was too much before may not be now. */
  anew() { this.wait = 2; this.fine = 0; this.took = []; this.skip = 8; this.hope = Math.min(this.hope, 2); }
  /** Goes on from where another piano was. */
  take(o: Pace) { this.scale = o.scale; this.beat = o.beat; this.every = o.every; this.hope = o.hope; this.half = o.half; this.skip = 30; }
  /** Late pictures do not make a screen slow, so the quickest few tell. */
  private learn(dt: number, idle: boolean) { if (dt < 0.003 || dt > 0.05) return; const s = this.seen; s.push(dt); if (s.length < 40) return; s.sort((a, b) => a - b); const q = Math.max(1 / 144, (s[2] + s[3] + s[4]) / 3); this.seen = []; if (q < this.beat * 0.85) this.beat = q; this.slower = idle && q > this.beat * 1.2 ? this.slower + 1 : 0; if (this.slower > 2) { this.beat = q; this.slower = 0; } }
  /** After every picture, `dt` seconds after the one before. Returns whether the size has changed. */
  next(dt: number): boolean {
    if (dt > 0.095) { this.took = []; this.skip = 4; return false; } this.learn(dt, false);
    if (this.every > 1 && (this.hope -= dt) < 0) { this.every = 1; this.half = this.scale; this.top = 0; return this.to(this.least); }
    if (this.skip > 0) { this.skip--; return false; } this.took.push(dt); this.fine += dt; this.grown = Math.max(0, this.grown - dt); const n = this.took.length, sum = this.took.reduce((a, b) => a + b); if (n < SOME && (n < 8 || sum < 0.5)) return false;
    const mean = sum / n, goal = this.beat * this.every; this.took = []; this.long.push(mean); if (mean > goal * LATE) return this.late(mean, goal); if (this.long.length > 4) this.long.shift(); if (this.long.length === 4 && this.long.reduce((a, b) => a + b) / 4 > goal * NOW_AND_THEN) return this.late(mean, goal);
    if (this.every === 1 && this.fine > 2) this.rest = 8; /* it can be done, so what comes in between will pass */ this.top = 0; if (this.scale === 1 || this.fine < this.wait) return false; this.grown = 3; return this.to(this.scale / STEP);
  }
  private late(mean: number, goal: number) {
    if (this.grown) { this.grown = 0; this.wait = Math.min(60, this.wait * 2.5); } this.top ||= mean; if (this.scale > this.least) return this.to(this.scale * Math.min(STEP, Math.max(0.7, Math.sqrt(goal / mean)))); const top = this.top; this.top = 0;
    if (this.every === 1) { this.every = 2; this.hope = this.rest; this.rest = Math.min(300, this.rest * 2); return this.to(this.half); }
    if (mean > top * 0.85) { this.skip = 1200; return this.to(1); } return false; // it is not the size that takes so long
  }
  private to(x: number) { const s = x > 0.97 ? 1 : Math.max(this.least, x); this.took = []; this.long = []; this.fine = 0; this.skip = Math.max(this.skip, 6); if (s === this.scale) return false; this.scale = s; return true; }
}
