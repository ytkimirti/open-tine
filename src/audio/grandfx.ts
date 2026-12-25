// What the microphones' signal goes through: tone, tape, echo and a hall, all stereo.
export type GrandRig = { volume: number; bass: number; treble: number; drive: number; vibrato: number; rate: number; phaser: number; chorus: number; echo: number; room: number; cabinet: number };
export const grandFlat: GrandRig = { volume: 0.8, bass: 0, treble: 0, drive: 0.35, vibrato: 0, rate: 5, phaser: 0, chorus: 0, echo: 0, room: 0, cabinet: 0 };
export { grandFlat as flat, type GrandRig as Rig, GrandFX as FX }; // the names the shared page uses
const LINES = [29.7, 37.1, 41.1, 43.7, 53.3, 61.7, 71.9, 83.1], SOFTEN = [4.7, 3.6, 12.7, 9.3];
export class GrandFX {
  readonly rig: GrandRig = { ...grandFlat }; private now: GrandRig = { ...grandFlat }; volume = 0.8; level = 0; panL = 1; panR = 1;
  private lo = [0, 0]; private hi = [0, 0]; private lines: Float32Array[]; private at = new Int32Array(8); private damp = new Float32Array(8); private smear: Float32Array[]; private sat = new Int32Array(4); private ec: Float32Array[]; private ea = 0; private ed = [0, 0]; private wet = 0;
  constructor(readonly sr: number) { this.lines = LINES.map(m => new Float32Array(Math.round(m * sr / 1000))); this.smear = SOFTEN.map(m => new Float32Array(Math.round(m * sr / 1000))); this.ec = [0, 1].map(() => new Float32Array(Math.round(sr * 0.8))); }
  set(r: Partial<GrandRig>) { Object.assign(this.rig, r); } jump() { Object.assign(this.now, this.rig); this.volume = this.rig.volume; }
  private glide(n: number) { const k = 1 - Math.exp(-n / (this.sr * 0.03)); for (const j of Object.keys(this.now) as (keyof GrandRig)[]) this.now[j] += (this.rig[j] - this.now[j]) * k; this.volume = this.now.volume; }
  idle(n: number) { this.glide(n); }
  run(L: Float64Array, R: Float64Array, outL: Float32Array, outR: Float32Array, at: number, n: number) {
    this.glide(n); const { now, sr, lo, hi, lines, damp, smear, ec, ed } = this, kb = 1 - Math.exp(-Math.PI * 2 * 180 / sr), kt = 1 - Math.exp(-Math.PI * 2 * 3200 / sr), b = 10 ** (now.bass * 9 / 20) - 1, t = 10 ** (now.treble * 9 / 20) - 1;
    // Tape: about ten decibels of lift that leans over gently as it gets loud. All of the way up it squashes.
    const lift = 3.31 * now.volume / 0.8, bend = 0.12 + now.drive * 1.05, room = now.room, on = room > 1e-3 || this.wet > 1e-7, echo = now.echo; let peak = 0, wet = 0;
    for (let x = 0; x < n; x++) {
      let l = L[x], r = R[x]; lo[0] += (l - lo[0]) * kb; lo[1] += (r - lo[1]) * kb; hi[0] += (l - hi[0]) * kt; hi[1] += (r - hi[1]) * kt; l += lo[0] * b + (l - hi[0]) * t; r += lo[1] * b + (r - hi[1]) * t; l *= lift; r *= lift;
      if (echo > 1e-3) { const N = ec[0].length, d = Math.round(sr * 0.36), e = Math.round(sr * 0.27), a = ec[0][(this.ea - d + N) % N], c = ec[1][(this.ea - e + N) % N]; ed[0] += (a - ed[0]) * 0.35; ed[1] += (c - ed[1]) * 0.35; ec[0][this.ea] = l + ed[1] * 0.42; ec[1][this.ea] = r + ed[0] * 0.42; this.ea = (this.ea + 1) % N; l += ed[0] * echo * 0.6; r += ed[1] * echo * 0.6; }
      if (on) {
        let i = (l + r) * 0.5 * room; for (let k = 0; k < 4; k++) { const z = smear[k], j = this.sat[k], v = z[j], y = i - v * 0.62; z[j] = y; this.sat[k] = j + 1 === z.length ? 0 : j + 1; i = v + y * 0.62; }
        let sum = 0, a = 0, c = 0; const v = this.v; for (let k = 0; k < 8; k++) { v[k] = lines[k][this.at[k]]; damp[k] += (v[k] - damp[k]) * 0.42; sum += damp[k]; if (k & 1) a += k & 2 ? -damp[k] : damp[k]; else c += k & 2 ? -damp[k] : damp[k]; } sum *= 0.25;
        for (let k = 0; k < 8; k++) { lines[k][this.at[k]] = (damp[k] - sum) * 0.86 + i * (k & 1 ? 1 : -1); this.at[k] = this.at[k] + 1 === lines[k].length ? 0 : this.at[k] + 1; }
        l += a * 0.5; r += c * 0.5; wet += Math.abs(a) + Math.abs(c);
      }
      l = Math.abs(l) < 1e-9 ? l : Math.tanh(l * bend) / bend; r = Math.abs(r) < 1e-9 ? r : Math.tanh(r * bend) / bend; const y = l > 0.98 ? 0.98 : l < -0.98 ? -0.98 : l, z = r > 0.98 ? 0.98 : r < -0.98 ? -0.98 : r; outL[at + x] = y; outR[at + x] = z; const m = Math.abs(y) + Math.abs(z); if (m > peak) peak = m;
    }
    this.wet = wet; this.level = Math.max(peak / 2, this.level * Math.exp(-n / (sr * 0.12)));
  }
  /** After a recorded sound, which has its own room and tape: only the tone controls and the volume. */
  after(L: Float32Array, R: Float32Array, at: number, n: number) {
    this.glide(n); const { now, sr, lo, hi } = this, kb = 1 - Math.exp(-Math.PI * 2 * 180 / sr), kt = 1 - Math.exp(-Math.PI * 2 * 3200 / sr), b = 10 ** (now.bass * 9 / 20) - 1, t = 10 ** (now.treble * 9 / 20) - 1, g = now.volume / 0.8; let peak = 0;
    for (const [e, y] of [L, R].entries()) for (let x = at; x < at + n; x++) { const v = y[x]; lo[e] += (v - lo[e]) * kb; hi[e] += (v - hi[e]) * kt; const z = (v + lo[e] * b + (v - hi[e]) * t) * g, a = Math.abs(z); y[x] = a < 0.9 ? z : Math.sign(z) * (0.9 + 0.1 * Math.tanh((a - 0.9) * 10)); if (a > peak) peak = a; }
    this.level = Math.max(peak, this.level * Math.exp(-n / (sr * 0.12)));
  }
  private v = new Float64Array(8);
}
