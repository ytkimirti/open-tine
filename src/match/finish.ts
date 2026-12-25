// After a recorded sound, which has its own room and tape: only the tone controls, the volume and a soft ceiling.
export class Finish {
  private lo = [0, 0]; private hi = [0, 0]; private volume = 0.8; private bass = 0; private treble = 0;
  /** How much louder than its record this sound is played, so that every sound is about as loud as the next. */
  gain = 1;
  constructor(private sr: number) {}
  /** Works on samples `at` to `at + n` in place and returns the peak. */
  run(rig: { volume: number; bass: number; treble: number }, L: Float32Array, R: Float32Array, at: number, n: number) {
    const { sr, lo, hi } = this, k = 1 - Math.exp(-n / (sr * 0.03)); this.volume += (rig.volume - this.volume) * k; this.bass += (rig.bass - this.bass) * k; this.treble += (rig.treble - this.treble) * k;
    const kb = 1 - Math.exp(-Math.PI * 2 * 180 / sr), kt = 1 - Math.exp(-Math.PI * 2 * 3200 / sr), b = 10 ** (this.bass * 9 / 20) - 1, t = 10 ** (this.treble * 9 / 20) - 1, g = this.volume / 0.8 * this.gain; let peak = 0;
    for (let e = 0; e < 2; e++) { const y = e ? R : L; for (let x = at; x < at + n; x++) { const v = y[x]; lo[e] += (v - lo[e]) * kb; hi[e] += (v - hi[e]) * kt; const z = (v + lo[e] * b + (v - hi[e]) * t) * g, a = Math.abs(z); y[x] = a < 0.9 ? z : Math.sign(z) * (0.9 + 0.1 * Math.tanh((a - 0.9) * 10)); if (a > peak) peak = a; } }
    return peak;
  }
}
