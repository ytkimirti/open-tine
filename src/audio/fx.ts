import { Finish } from '../match/finish.ts';
// Preamp, stompboxes, cabinet and room, in the order you would plug them in.
export type Rig = {
  volume: number; bass: number; treble: number; drive: number;
  vibrato: number; rate: number; phaser: number; chorus: number; echo: number; room: number; cabinet: number;
};
const REED = process.env.INSTRUMENT === 'reed';
export const flat: Rig = REED ? { volume: 0.8, bass: 0, treble: 0, drive: 0.25, vibrato: 0.35, rate: 5.75, phaser: 0, chorus: 0, echo: 0, room: 0.22, cabinet: 0.8 } : { volume: 0.8, bass: 0, treble: 0, drive: 0.05, vibrato: 0, rate: 5, phaser: 0, chorus: 0, echo: 0, room: 0.14, cabinet: 0 };

/** Loudspeakers as a microphone hears them: [kind, Hz, sharpness, dB]. Four twelve-inch speakers in a suitcase, or two small oval ones in the lid of the reed piano.
 *  Drawn after typical published response curves: cone resonance, the dip where the box takes over, break-up peaks at 2 to 4 kHz and a steep fall after them. */
const CAB: [0 | 1 | 2, number, number, number][] = REED
  ? [[0, 165, 0.9, 0], [2, 250, 1.2, 3.5], [2, 640, 1.1, -2], [2, 1150, 1.4, 2.5], [2, 2450, 1.6, 4], [2, 3300, 3, -4], [2, 4300, 2.2, 3], [1, 5800, 0.8, 0], [1, 9000, 0.6, 0]]
  : [[0, 66, 0.85, 0], [2, 108, 1.1, 3], [2, 420, 0.8, -2.5], [2, 1450, 1.4, 1.5], [2, 2650, 1.7, 4.5], [2, 3500, 3.5, -3.5], [2, 4300, 2.4, 2.5], [1, 5200, 0.85, 0], [1, 7800, 0.6, 0]];
/** First reflections off the walls for each ear, milliseconds and level. */
const WALLS = [[[7.1, 0.46], [13.7, 0.36], [22.9, 0.27], [31.3, 0.2]], [[9.3, 0.44], [16.1, 0.34], [25.7, 0.26], [36.7, 0.19]]];
/** Tail: eight delay lines, and four short all-pass loops that blur the way in, milliseconds. */
const TAIL = [23.3, 29.7, 34.1, 40.3, 46.9, 54.7, 63.1, 73.9], BLUR = [1.9, 3.1, 5.3, 8.3];

/** How unevenly the first stage bends, and how abruptly the vibrato switches: lamps for the tine piano, a smooth oscillator for the reeds. */
const LEAN = REED ? 0.6 : 0.72, BLINK = REED ? 0.7 : 2.2;
/** For tools/plugin-data.ts. */
export const fxSpec = { cab: CAB, lean: LEAN, blink: BLINK, flat: Object.values(flat) };
const NAMES = Object.keys(flat) as (keyof Rig)[];

const soft = (x: number) => { const a = Math.abs(x); return a < 0.72 ? x : Math.sign(x) * (0.72 + 0.26 * Math.tanh((a - 0.72) / 0.26)); };

class Biquad {
  b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; x1 = 0; x2 = 0; y1 = 0; y2 = 0;
  constructor(readonly sr: number) {}
  put(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) { this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this; }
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
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y + 1e-24; return y;
  }
}
/** A delay line, a power of two long so that wrapping round is cheap. */
class Line {
  b: Float32Array; i = 0; m: number;
  constructor(n: number) { this.m = 2 ** Math.ceil(Math.log2(n + 2)) - 1; this.b = new Float32Array(this.m + 1); }
  push(x: number) { this.b[this.i] = x; this.i = (this.i + 1) & this.m; }
  /** `d` samples before the newest one. */
  at(d: number) { const p = this.i + this.m - d, k = Math.floor(p), f = p - k; return this.b[k & this.m] * (1 - f) + this.b[(k + 1) & this.m] * f; }
  whole(d: number) { return this.b[(this.i + this.m - d) & this.m]; }
}

export class FX {
  rig: Rig = { ...flat }; private now: Rig = { ...flat };
  private tick = 0; lfo = 0; panL = 1; panR = 1; level = 0; squash = 1; private ride = 1;
  private lo; private hi; private cab: Biquad[][]; private dc = 0; private cap = 0; private capK: number;
  private ph = [new Float64Array(6), new Float64Array(6)]; private phase = 0; private fb = [0, 0];
  private chorus: Line; private cp = 0; private echoL: Line; private echoR: Line; private tone = [0, 0]; private wow = 0;
  private fdn: Line[]; private len: number[]; private fade = new Float64Array(8); private drift = new Float64Array(8); private damp = new Float64Array(8); private pre: Line; private walls: number[][][]; private wall = [0, 0]; private blur: Line[]; private blurAt: number[]; private low = 0; private wait: number; private env = 0;
  constructor(readonly sr: number) {
    this.lo = new Biquad(sr).shelf(180, 0, false); this.hi = new Biquad(sr).shelf(2100, 0, true); this.capK = 1 - Math.exp(-2 * Math.PI * 22 / (sr * 2));
    // Two microphones never sit in quite the same place in front of a cone.
    this.cab = [0, 1].map(ear => CAB.map(([kind, f, q, db], k) => { const at = f * (ear && f > 300 ? k & 1 ? 1.045 : 0.965 : 1); return kind === 2 ? new Biquad(sr).peak(at, q, db) : new Biquad(sr).pass(at, q, kind === 0); }));
    this.chorus = new Line(Math.ceil(sr * 0.05)); this.echoL = new Line(Math.ceil(sr * 0.8)); this.echoR = new Line(Math.ceil(sr * 0.8)); this.pre = new Line(Math.ceil(sr * 0.1)); this.wait = Math.round(sr * 0.012);
    this.walls = WALLS.map(e => e.map(([ms, g]) => [Math.round(ms * sr / 1000), g])); this.blurAt = BLUR.map(ms => Math.round(ms * sr / 1000)); this.blur = this.blurAt.map(n => new Line(n + 2));
    this.len = TAIL.map(ms => Math.round(ms * sr / 1000)); this.fdn = this.len.map(n => new Line(n + 64)); this.size();
  }
  /** The more of the room you ask for, the bigger it gets: from a small studio to a hall. */
  private size() { const t = 0.4 + 2.6 * this.now.room * this.now.room; for (let k = 0; k < 8; k++) this.fade[k] = 10 ** (-3 * this.len[k] / (t * this.sr)); }
  set(r: Partial<Rig>) { Object.assign(this.rig, r); this.moving = true; }
  private moving = true; private by = new Float64Array(NAMES.length);
  get volume() { return this.now.volume; }
  /** Put every control on its setting at once, before anything sounds. */
  jump() { Object.assign(this.now, this.rig); this.moving = false; this.size(); this.lo.shelf(180, this.rig.bass * 12, false); this.hi.shelf(2100, this.rig.treble * 12, true); }
  private finish: Finish | null = null; /** Of a recorded sound, dB. */ gain = 0;
  private end() { const f = this.finish ??= new Finish(this.sr); f.gain = 10 ** (this.gain / 20); return f; }
  /** After a recorded sound, in place of the preamp, the cabinet and the effects. */
  after(L: Float32Array, R: Float32Array, at: number, n: number) { this.panL = this.panR = 1; this.level = Math.max(this.end().run(this.rig, L, R, at, n), this.level * Math.exp(-n / (this.sr * 0.12))); }
  /** Glide every control toward its setting, a little each sample, so nothing clicks when a knob is turned. */
  step() {
    if (!this.moving) return; const n = this.now, t = this.rig;
    if ((this.tick = this.tick + 1 & 15) === 0) {
      let on = false; for (let i = 0; i < NAMES.length; i++) { const k = NAMES[i], d = t[k] - n[k]; if (Math.abs(d) < 1e-6) { n[k] = t[k]; this.by[i] = 0; } else { this.by[i] = d * 0.0007; on = true; } }
      this.size(); this.lo.shelf(180, n.bass * 12, false); this.hi.shelf(2100, n.treble * 12, true); if (!on) { this.moving = false; return; }
    }
    for (let i = 0; i < NAMES.length; i++) n[NAMES[i]] += this.by[i];
  }
  /** Transistor preamp, run at twice the sample rate. The first stage bends sooner one way than the other, and the capacitor after it lets
   *  a loud note push the second stage off centre for a moment, which is where the growl on hard low notes comes from. */
  drive(x: number) {
    const n = this.now, g = 1 + n.drive * n.drive * 14, z = x * g * 0.8; let y = z > 0 ? Math.tanh(z) : Math.tanh(z * LEAN) / LEAN;
    this.cap += (y - this.cap) * this.capK; y -= this.cap; const h = 1 + n.drive * 0.8;
    return Math.tanh(y * h) / (h * 0.8 * Math.pow(g, 0.72));
  }
  run(x: number, knock: number, L: Float32Array, R: Float32Array, o: number) {
    this.step(); const n = this.now, sr = this.sr;
    this.dc += (x - this.dc) * 0.0008; x -= this.dc;
    x = this.hi.run(this.lo.run(x));
    let cl = x, cr = x; for (const f of this.cab[0]) cl = f.run(cl); for (const f of this.cab[1]) cr = f.run(cr);
    const xl = x + (cl * 1.1 - x) * n.cabinet, xr = x + (cr * 1.1 - x) * n.cabinet;
    // Phaser: six all-pass stages swept by a slow triangle.
    this.phase += 0.42 / sr; if (this.phase >= 1) this.phase--;
    let l = xl, r = xr;
    if (n.phaser > 0) for (let ch = 0; ch < 2; ch++) {
      const p = (this.phase + ch * 0.17) % 1, tri = Math.abs(p * 2 - 1), f = 260 * Math.pow(9, tri), a = (Math.tan(Math.PI * f / sr) - 1) / (Math.tan(Math.PI * f / sr) + 1);
      const x = ch ? xr : xl; let s = x + this.fb[ch] * 0.45 * n.phaser; const z = this.ph[ch];
      for (let k = 0; k < 6; k++) { const y = a * s + z[k]; z[k] = s - a * y; s = y; }
      this.fb[ch] = s; const m = x + (x * 0.6 + s * 0.75 - x) * n.phaser; if (ch) r = m; else l = m;
    }
    this.chorus.push((l + r) * 0.5); this.cp += 0.62 / sr; if (this.cp >= 1) this.cp--;
    if (n.chorus > 0) {
      const a = Math.sin(2 * Math.PI * this.cp), d = sr * 0.0078, w = sr * 0.0021;
      const u = this.chorus.at(d + w * a), v = this.chorus.at(d * 1.13 - w * a);
      l = l * (1 - 0.3 * n.chorus) + (u - 0.35 * v) * 0.7 * n.chorus; r = r * (1 - 0.3 * n.chorus) + (v - 0.35 * u) * 0.7 * n.chorus;
    }
    // Suitcase vibrato: the lamps cross-fade the two speakers. The reed piano's works on its one preamp, so both sides swell together.
    this.lfo += n.rate / sr; if (this.lfo >= 1) this.lfo--;
    const s = Math.tanh(BLINK * Math.sin(2 * Math.PI * this.lfo)) / Math.tanh(BLINK), gl = 1 - n.vibrato * (0.5 + 0.5 * s) * 0.86, gr = REED ? gl : 1 - n.vibrato * (0.5 - 0.5 * s) * 0.86;
    this.panL = gl; this.panR = gr; l *= gl; r *= gr;
    { // always listening, so turning it up never plays back something old
      this.wow += 0.7 / sr; if (this.wow >= 1) this.wow--;
      const d = sr * 0.375 + Math.sin(2 * Math.PI * this.wow) * sr * 0.0005, a = this.echoL.at(d), b = this.echoR.at(d);
      this.tone[0] += (a - this.tone[0]) * 0.28; this.tone[1] += (b - this.tone[1]) * 0.28;
      this.echoL.push((l + r) * 0.35 + this.tone[1] * 0.42); this.echoR.push(this.tone[0] * 0.8); l += a * n.echo * 0.75; r += b * n.echo * 0.75;
    }
    // The room: a few separate echoes off the walls, then a tail of eight delay lines through a Hadamard mix. The lines breathe a little so the tail never rings on one note.
    this.pre.push((l + r) * 0.5 + knock); const d = this.damp, near = [0, 0];
    for (let ch = 0; ch < 2; ch++) { let e = 0; for (const [at, g] of this.walls[ch]) e += this.pre.whole(at) * g; this.wall[ch] += (e - this.wall[ch]) * 0.5; near[ch] = this.wall[ch]; }
    let w = this.pre.whole(this.wait); this.low += (w - this.low) * 0.012; w = (w - this.low) * 0.34; // no rumble in the tail
    for (let k = 0; k < 4; k++) { const b = this.blur[k], a = b.whole(this.blurAt[k] - 1), v = w - a * 0.62; b.push(v); w = a + v * 0.62; }
    for (let k = 0; k < 8; k++) {
      let y: number; if (k & 1) { this.drift[k] += (0.31 + 0.11 * k) / sr; if (this.drift[k] >= 1) this.drift[k]--; y = this.fdn[k].at(this.len[k] - 1 + 9 * Math.sin(2 * Math.PI * this.drift[k])); } else y = this.fdn[k].whole(this.len[k] - 1);
      d[k] += (y * this.fade[k] - d[k]) * 0.5;
    }
    for (let h = 1; h < 8; h *= 2) for (let i = 0; i < 8; i += h * 2) for (let j = i; j < i + h; j++) { const a = d[j], b = d[j + h]; d[j] = a + b; d[j + h] = a - b; }
    let rl = 0, rr = 0;
    for (let k = 0; k < 8; k++) { const v = d[k] * 0.35355; d[k] = v; this.fdn[k].push(v + (k & 1 ? -w : w)); if (k & 1) rl += k & 2 ? -v : v; else rr += k & 2 ? -v : v; }
    l += (near[0] * 0.8 + rl * 0.95) * n.room + knock; r += (near[1] * 0.8 + rr * 0.95) * n.room + knock;
    const g = n.volume * n.volume * 3.1; l *= g; r *= g;
    // Limiter: a quick, smooth gain ride, with a soft ceiling for whatever slips past it.
    const m = Math.max(Math.abs(l), Math.abs(r)); this.env += (m - this.env) * (m > this.env ? 0.012 : 0.00012); const want = this.env > 0.7 ? 0.7 / this.env : 1; this.ride += (want - this.ride) * 0.02; this.squash = Math.min(this.squash, this.ride);
    L[o] = soft(l * this.ride); R[o] = soft(r * this.ride);
    this.level += ((l * l + r * r) * 0.5 - this.level) * 0.002;
  }
}
