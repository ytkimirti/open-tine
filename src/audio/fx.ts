// Preamp, stompboxes, cabinet and room, in the order you would plug them in.
export type Rig = {
  volume: number; bass: number; treble: number; drive: number;
  vibrato: number; rate: number; phaser: number; chorus: number; echo: number; room: number; cabinet: number;
};
export const flat: Rig = { volume: 0.8, bass: 0, treble: 0, drive: 0.12, vibrato: 0, rate: 5, phaser: 0, chorus: 0, echo: 0, room: 0.2, cabinet: 0.6 };

const NAMES = Object.keys(flat) as (keyof Rig)[];

const soft = (x: number) => { const a = Math.abs(x); return a < 0.72 ? x : Math.sign(x) * (0.72 + 0.26 * Math.tanh((a - 0.72) / 0.26)); };

class Biquad {
  a = [0, 0, 0, 0, 0]; x1 = 0; x2 = 0; y1 = 0; y2 = 0;
  constructor(readonly sr: number) { this.a[0] = 1; }
  put(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) { this.a = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]; return this; }
  shelf(f: number, db: number, high: boolean) {
    const A = 10 ** (db / 40), w = 2 * Math.PI * f / this.sr, c = Math.cos(w) * (high ? -1 : 1), s = Math.sin(w) / Math.SQRT2 * 2 * Math.sqrt(A), k = high ? -1 : 1;
    return this.put(A * (A + 1 - (A - 1) * c + s), 2 * k * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - s), A + 1 + (A - 1) * c + s, -2 * k * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - s);
  }
  pass(f: number, q: number, high: boolean) {
    const w = 2 * Math.PI * f / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), b = high ? (1 + c) / 2 : (1 - c) / 2;
    return this.put(b, high ? -2 * b : 2 * b, b, 1 + al, -2 * c, 1 - al);
  }
  peak(f: number, q: number, db: number) {
    const A = 10 ** (db / 40), w = 2 * Math.PI * f / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this.put(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
  }
  run(x: number) {
    const a = this.a, y = a[0] * x + a[1] * this.x1 + a[2] * this.x2 - a[3] * this.y1 - a[4] * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y + 1e-24; return y;
  }
}
class Line {
  b: Float32Array; i = 0;
  constructor(n: number) { this.b = new Float32Array(n); }
  push(x: number) { this.b[this.i] = x; this.i = (this.i + 1) % this.b.length; }
  at(d: number) { const n = this.b.length; let p = this.i - 1 - d; if (p < 0) p += n; const k = Math.floor(p), f = p - k; return this.b[k % n] * (1 - f) + this.b[(k + 1) % n] * f; }
}

export class FX {
  rig: Rig = { ...flat }; private now: Rig = { ...flat };
  private tick = 0; lfo = 0; panL = 1; panR = 1; level = 0; squash = 1; private ride = 1;
  private lo; private hi; private cab; private dc = 0;
  private ph = [new Float64Array(6), new Float64Array(6)]; private phase = 0; private fb = [0, 0];
  private chorus: Line; private cp = 0; private echoL: Line; private echoR: Line; private tone = [0, 0]; private wow = 0;
  private fdn: Line[]; private len: number[]; private damp = new Float64Array(8); private pre: Line; private env = 0;
  constructor(readonly sr: number) {
    this.lo = new Biquad(sr).shelf(180, 0, false); this.hi = new Biquad(sr).shelf(2100, 0, true);
    this.cab = [new Biquad(sr).pass(62, 0.8, true), new Biquad(sr).peak(115, 0.9, 2.5), new Biquad(sr).peak(2300, 1.1, 3.5), new Biquad(sr).pass(4900, 0.75, false)];
    this.chorus = new Line(Math.ceil(sr * 0.05)); this.echoL = new Line(Math.ceil(sr * 0.8)); this.echoR = new Line(Math.ceil(sr * 0.8)); this.pre = new Line(Math.ceil(sr * 0.1));
    this.len = [1423, 1777, 2039, 2411, 2749, 3067, 3499, 3907].map(n => Math.round(n * sr / 48000)); this.fdn = this.len.map(n => new Line(n + 64));
  }
  set(r: Partial<Rig>) { Object.assign(this.rig, r); this.moving = true; }
  private moving = true; private by = new Float64Array(NAMES.length);
  get volume() { return this.now.volume; }
  /** Put every control on its setting at once, before anything sounds. */
  jump() { Object.assign(this.now, this.rig); this.moving = false; this.lo.shelf(180, this.rig.bass * 12, false); this.hi.shelf(2100, this.rig.treble * 12, true); }
  /** Glide every control toward its setting, a little each sample, so nothing clicks when a knob is turned. */
  step() {
    if (!this.moving) return; const n = this.now, t = this.rig;
    if ((this.tick = this.tick + 1 & 15) === 0) {
      let on = false; for (let i = 0; i < NAMES.length; i++) { const k = NAMES[i], d = t[k] - n[k]; if (Math.abs(d) < 1e-6) { n[k] = t[k]; this.by[i] = 0; } else { this.by[i] = d * 0.0007; on = true; } }
      this.lo.shelf(180, n.bass * 12, false); this.hi.shelf(2100, n.treble * 12, true); if (!on) { this.moving = false; return; }
    }
    for (let i = 0; i < NAMES.length; i++) n[NAMES[i]] += this.by[i];
  }
  /** Germanium preamp and power stage, run at twice the sample rate. */
  drive(x: number) {
    const n = this.now, g = 1 + n.drive * n.drive * 14, b = 0.16 * n.drive;
    return (Math.tanh(x * g * 0.8 + b) - Math.tanh(b)) / (0.8 * Math.pow(g, 0.72));
  }
  run(x: number, knock: number, L: Float32Array, R: Float32Array, o: number) {
    this.step(); const n = this.now, sr = this.sr;
    this.dc += (x - this.dc) * 0.0008; x -= this.dc;
    x = this.hi.run(this.lo.run(x));
    const c = x * 0.94; let y = c; for (const f of this.cab) y = f.run(y);
    x = x + (y * 1.15 - x) * n.cabinet;
    // Phaser: six all-pass stages swept by a slow triangle.
    this.phase += 0.42 / sr; if (this.phase >= 1) this.phase--;
    let l = x, r = x;
    if (n.phaser > 0) for (let ch = 0; ch < 2; ch++) {
      const p = (this.phase + ch * 0.17) % 1, tri = Math.abs(p * 2 - 1), f = 260 * Math.pow(9, tri), a = (Math.tan(Math.PI * f / sr) - 1) / (Math.tan(Math.PI * f / sr) + 1);
      let s = x + this.fb[ch] * 0.45 * n.phaser; const z = this.ph[ch];
      for (let k = 0; k < 6; k++) { const y = a * s + z[k]; z[k] = s - a * y; s = y; }
      this.fb[ch] = s; const m = x + (x * 0.6 + s * 0.75 - x) * n.phaser; if (ch) r = m; else l = m;
    }
    this.chorus.push((l + r) * 0.5); this.cp += 0.62 / sr; if (this.cp >= 1) this.cp--;
    if (n.chorus > 0) {
      const a = Math.sin(2 * Math.PI * this.cp), d = sr * 0.0078, w = sr * 0.0021;
      const u = this.chorus.at(d + w * a), v = this.chorus.at(d * 1.13 - w * a);
      l = l * (1 - 0.3 * n.chorus) + (u - 0.35 * v) * 0.7 * n.chorus; r = r * (1 - 0.3 * n.chorus) + (v - 0.35 * u) * 0.7 * n.chorus;
    }
    // Suitcase vibrato: the lamps cross-fade the two speakers.
    this.lfo += n.rate / sr; if (this.lfo >= 1) this.lfo--;
    const s = Math.tanh(2.2 * Math.sin(2 * Math.PI * this.lfo)) / 0.976, gl = 1 - n.vibrato * (0.5 + 0.5 * s) * 0.86, gr = 1 - n.vibrato * (0.5 - 0.5 * s) * 0.86;
    this.panL = gl; this.panR = gr; l *= gl; r *= gr;
    { // always listening, so turning it up never plays back something old
      this.wow += 0.7 / sr; if (this.wow >= 1) this.wow--;
      const d = sr * 0.375 + Math.sin(2 * Math.PI * this.wow) * sr * 0.0005, a = this.echoL.at(d), b = this.echoR.at(d);
      this.tone[0] += (a - this.tone[0]) * 0.28; this.tone[1] += (b - this.tone[1]) * 0.28;
      this.echoL.push((l + r) * 0.35 + this.tone[1] * 0.42); this.echoR.push(this.tone[0] * 0.8); l += a * n.echo * 0.75; r += b * n.echo * 0.75;
    }
    // Plate-like reverb: eight delays through a Hadamard mix.
    this.pre.push((l + r) * 0.5 + knock); const w = this.pre.at(sr * 0.014) * 0.32, d = this.damp; let sum = 0;
    for (let k = 0; k < 8; k++) { d[k] += (this.fdn[k].at(this.len[k] - 1) - d[k]) * 0.42; }
    const e = d; for (let h = 1; h < 8; h *= 2) for (let i = 0; i < 8; i += h * 2) for (let j = i; j < i + h; j++) { const a = e[j], b = e[j + h]; e[j] = a + b; e[j + h] = a - b; }
    let rl = 0, rr = 0;
    for (let k = 0; k < 8; k++) { const v = e[k] * 0.35355; e[k] = v; this.fdn[k].push(v * 0.885 + (k & 1 ? -w : w)); if (k & 1) rl += v; else rr += v; sum += v; }
    l += rl * n.room * 0.9 + knock; r += rr * n.room * 0.9 + knock;
    const g = n.volume * n.volume * 3.1; l *= g; r *= g;
    // Limiter: a quick, smooth gain ride, with a soft ceiling for whatever slips past it.
    const m = Math.max(Math.abs(l), Math.abs(r)); this.env += (m - this.env) * (m > this.env ? 0.012 : 0.00012); const want = this.env > 0.7 ? 0.7 / this.env : 1; this.ride += (want - this.ride) * 0.02; this.squash = Math.min(this.squash, this.ride);
    L[o] = soft(l * this.ride); R[o] = soft(r * this.ride);
    this.level += ((l * l + r * r) * 0.5 - this.level) * 0.002;
  }
}
