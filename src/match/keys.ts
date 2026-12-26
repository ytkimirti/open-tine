// A recorded electric piano: how its reeds or tines were set up, and the amplifier, room and tape it was heard through. Only numbers, no audio.
import { FFT } from './fft.ts'; import { Line, Room, type Made } from './room.ts'; import { curve, under, type Sound } from './sound.ts';
export type KeySound = Pick<Sound, 'name' | 'touch' | 'hz' | 'wide' | 'knock' | 'room' | 'floor' | 'grain' | 'top' | 'alike' | 'far' | 'gain'> & {
  /** How high the reeds or tines sit against their pickups, mm. Per key: tuning in cents, level in dB and how much faster it fades, in doublings. */
  offset: number; gap: number; hard: number; cents: number[]; level: number[]; fade: number[];
  /** Per key: how much further its reed or tine sits from its pickup's middle than on the measured piano, mm, and how much harder its hammer lands, in steps of strength. */
  shift?: number[]; force?: number[];
  /** Against the measured pianos: each gap, the six numbers of a reed's slot, how much faster a wide swing dies, and how much of the instrument's own wood and frame is heard beside the knock found in the recording. */
  gaps?: number[]; plate?: number[]; /** Added to the last four numbers of a tine pickup's field. */ pole?: number[]; drag?: number; wood?: number;
  /** What the amplifier, speaker and microphones do to each ear, dB over frequency, and how far the amplifier leans over. */
  tone: [number[], number[]]; drive: number;
};
/** The shortest filter with this loudness at every frequency. */
export function filter(level: (f: number) => number, sr: number, n = 4096, keep = 1500) {
  const f = new FFT(n), r = new Float64Array(n), i = new Float64Array(n); for (let k = 0; k <= n / 2; k++) r[k] = r[(n - k) % n] = Math.LN10 / 20 * level(Math.max(20, k * sr / n));
  f.run(r, i, 1); for (let k = 0; k < n; k++) { const w = k === 0 || k === n / 2 ? 1 : k < n / 2 ? 2 : 0; r[k] = r[k] / n * w; i[k] = 0; }
  f.run(r, i, -1); for (let k = 0; k < n; k++) { const a = Math.exp(r[k]), p = i[k]; r[k] = a * Math.cos(p); i[k] = a * Math.sin(p); } f.run(r, i, 1);
  return Float64Array.from({ length: keep }, (_, k) => r[k] / n * (k < keep - 300 ? 1 : (keep - k) / 300));
}
/** Everything after the pickup. */
export class Chain {
  readonly room: Room; private tone: [Line, Line]; private L = new Float64Array(128); private R = new Float64Array(128); private a = new Float64Array(128); private b = new Float64Array(128); private fill = 0; private l = new Float64Array(128); private r = new Float64Array(128);
  level = 0;
  /** Vibrato, in cents either way: how far the pitch swings, `rate` times a second. The player on the record works it by hand, note by note. */
  vibrato = 0; rate = 5.5;
  /** The bend the player on the record gives the whole instrument, cents, as it plays along; `bends` when a performance has any. */
  bend = 0; bends = false; private bow = 0; private slide = 0; private wide = 0; private turn = 0; private late = new Float64Array(1024); private pen = 0;
  constructor(readonly s: KeySound, private sr: number, made?: Made) { const small = new FFT(256), big = new FFT(4096), ear = (e: 0 | 1) => new Line(filter(f => curve(s.tone[e], s.hz, f) + 20 * Math.log10(under(s.top, f)), sr), small, big); this.tone = [ear(0), ear(1)]; this.room = new Room(s, sr, made); }
  /** How far the player on the record turns the instrument up or down, dB, ahead of the room. */
  swell = 0; private lift = 1;
  private bent = new Float64Array(128);
  /** One channel in, up to 128 samples, both ears out. */
  run(x: Float64Array, outL: Float32Array, outR: Float32Array, at: number, n: number, volume = 1) {
    const { L, R, a, b, l, r, late } = this, d = this.s.drive;
    // A delay that swings bends the pitch: one and a bit milliseconds make half a semitone.
    if (this.vibrato || this.wide > 1e-3 || this.bends) {
      const soft = 1 - Math.exp(-1 / (this.sr * 0.012)), home = this.sr * 0.005, tie = 0.4 / this.sr, k = 1 - Math.exp(-n / (this.sr * 0.06)), w = 2 * Math.PI * this.rate / this.sr, from = this.wide, to = this.wide += (this.vibrato - this.wide) * k, deep = Math.LN2 / 1200 / w; let y = x === this.bent ? x : this.bent; if (y.length < n) y = this.bent = new Float64Array(n);
      for (let j = 0; j < n; j++) { late[this.pen] = x[j]; this.turn = (this.turn + w) % (2 * Math.PI); if (this.bends) { if (!this.slide) this.slide = home; this.bow += (this.bend - this.bow) * soft; this.slide += (home - this.slide) * tie - this.bow * Math.LN2 / 1200; } const back = Math.min(1018, Math.max(0, this.slide) + 3 + (from + (to - from) * j / n) * deep * (1 + Math.sin(this.turn))), i = Math.floor(back), u = back - i, at = (q: number) => late[(this.pen - i - q + 2048) & 1023], p = at(-1), q = at(0), s = at(1), t = at(2); y[j] = q + 0.5 * u * (s - p + u * (2 * p - 5 * q + 4 * s - t + u * (3 * (q - s) + t - p))); this.pen = (this.pen + 1) & 1023; }
      x = y;
    }
    if (this.swell || this.lift !== 1) { const to = 10 ** (this.swell / 20), soft = 1 - Math.exp(-1 / (this.sr * 0.01)); let y = x === this.bent ? x : this.bent; if (y.length < n) y = this.bent = new Float64Array(n); for (let j = 0; j < n; j++) y[j] = x[j] * (this.lift += (to - this.lift) * soft); if (!this.swell && Math.abs(this.lift - 1) < 1e-5) this.lift = 1; x = y; }
    for (let k = 0; k < n; k++) { l[k] = a[this.fill]; r[k] = b[this.fill]; const y = d > 1e-3 ? Math.tanh(x[k] * d + 0.08 * d) / d - Math.tanh(0.08 * d) / d : x[k]; L[this.fill] = R[this.fill] = y; if (++this.fill === 128) { this.fill = 0; a.set(L); b.set(R); this.tone[0].run(a); this.tone[1].run(b); } }
    this.room.run(l, r, outL, outR, at, n); let m = 0; for (let k = 0; k < n; k++) { outL[at + k] *= volume; outR[at + k] *= volume; m = Math.max(m, Math.abs(outL[at + k])); } this.level = Math.max(m, this.level * Math.exp(-n / 5760));
  }
}
