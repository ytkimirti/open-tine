// The room, the knock of the hammers and the tape's own noise, all made from a sound's curves when it is chosen.
import { EXTRAS, type Extras } from '../audio/extras.ts'; import { FFT } from './fft.ts'; import { curve, under, type Sound } from './sound.ts';
const TAU = Math.PI * 2, B = 128, HEAD = 32, T = 2048, STEP = T / B;
/** One channel through one long echo pattern, a block of 128 at a time: short blocks for the start and long ones for the rest, their work spread out evenly. */
class Blocks {
  private hr: Float64Array[] = []; private hi: Float64Array[] = []; private xr: Float64Array[] = []; private xi: Float64Array[] = []; private Hr: Float64Array[] = []; private Hi: Float64Array[] = []; private Xr: Float64Array[] = []; private Xi: Float64Array[] = [];
  private past = new Float64Array(B * 2); private long = new Float64Array(T * 2); private Sr = new Float64Array(T * 2); private Si = new Float64Array(T * 2); private out = new Float64Array(T); private at = 0; private AT = 0; private step = 0; private r = new Float64Array(B * 2); private i = new Float64Array(B * 2); private head: number;
  constructor(ir: Float64Array, private small: FFT, private big: FFT) { this.head = Math.min(HEAD, Math.max(1, Math.ceil(ir.length / B)));
    const cut = (from: number, len: number, f: FFT) => { const r = new Float64Array(len * 2), i = new Float64Array(len * 2); r.set(ir.subarray(from, Math.min(ir.length, from + len))); f.run(r, i, -1); return [r, i]; };
    for (let k = 0; k < this.head; k++) { const [r, i] = cut(Math.min(ir.length, k * B), B, small); this.hr.push(r); this.hi.push(i); this.xr.push(new Float64Array(B * 2)); this.xi.push(new Float64Array(B * 2)); }
    for (let a = HEAD * B; a < ir.length; a += T) { const [r, i] = cut(a, T, big); this.Hr.push(r); this.Hi.push(i); this.Xr.push(new Float64Array(T * 2)); this.Xi.push(new Float64Array(T * 2)); }
  }
  /** Puts the echo of a block of 128 in its place. */
  run(x: Float64Array) {
    const { past, r, i, small, big, step, head } = this, L = B * 2; past.copyWithin(0, B); past.set(x, B); const a = this.xr[this.at], b = this.xi[this.at]; a.set(past); b.fill(0); small.run(a, b, -1); r.fill(0); i.fill(0);
    for (let k = 0; k < head; k++) { const j = (this.at - k + head) % head, p = this.xr[j], q = this.xi[j], u = this.hr[k], v = this.hi[k]; for (let z = 0; z <= B; z++) { r[z] += p[z] * u[z] - q[z] * v[z]; i[z] += p[z] * v[z] + q[z] * u[z]; } }
    for (let z = 1; z < B; z++) { r[L - z] = r[z]; i[L - z] = -i[z]; } small.run(r, i, 1); this.at = (this.at + 1) % head; const K = this.Hr.length;
    this.long.set(x, T + step * B); const o = step * B; for (let z = 0; z < B; z++) x[z] = r[B + z] / L + this.out[o + z];
    if (K) { // one sixteenth of the long echo's sums
      const from = Math.floor(K * step / STEP), to = Math.floor(K * (step + 1) / STEP), { Sr, Si } = this; for (let k = from; k < to; k++) { const j = (this.AT - 1 - k + 2 * K) % K, p = this.Xr[j], q = this.Xi[j], u = this.Hr[k], v = this.Hi[k]; for (let z = 0; z <= T; z++) { Sr[z] += p[z] * u[z] - q[z] * v[z]; Si[z] += p[z] * v[z] + q[z] * u[z]; } }
      if (step === STEP - 1) {
        for (let z = 1; z < T; z++) { Sr[2 * T - z] = Sr[z]; Si[2 * T - z] = -Si[z]; } big.run(Sr, Si, 1); for (let z = 0; z < T; z++) this.out[z] = Sr[T + z] / (2 * T); Sr.fill(0); Si.fill(0);
        const p = this.Xr[this.AT], q = this.Xi[this.AT]; p.set(this.long); q.fill(0); big.run(p, q, -1); this.AT = (this.AT + 1) % K;
      }
    }
    if (step === STEP - 1) this.long.copyWithin(0, T); this.step = (step + 1) % STEP;
  }
}
/** The same for any number of samples, and nothing is late: the first 128 of the pattern are summed one by one, which is just as long as a block for the rest takes to fill. */
export class Line {
  private h = new Float64Array(B); private past = new Float64Array(B * 2); private rest: Blocks; private next = new Float64Array(B); private fill = 0;
  constructor(ir: Float64Array, small: FFT, big: FFT) { for (let k = 0; k < Math.min(B, ir.length); k++) this.h[B - 1 - k] = ir[k]; this.rest = new Blocks(ir.subarray(Math.min(B, ir.length)), small, big); }
  /** Adds the echo of the first n samples of x, times `much`, to `out`. */
  run(x: Float64Array, out: Float64Array, n: number, much = 1) {
    const { h, past, next } = this;
    for (let z = 0; z < n; z++) {
      const at = this.fill + 1; past[B + this.fill] = x[z]; let y = next[this.fill]; for (let k = 0; k < B; k++) y += h[k] * past[at + k]; out[z] += y * much;
      if (++this.fill === B) { this.fill = 0; next.set(past.subarray(B)); past.copyWithin(0, B); this.rest.run(next); }
    }
  }
}
const random = (s: number) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** The transforms take a while to set up and are the same for every sound. */
const sizes = new Map<number, FFT>(), fft = (n: number) => { let f = sizes.get(n); if (!f) sizes.set(n, f = new FFT(n)); return f; };
/** Two ears of noise, each with its own level for every frequency between two bounds, times what both have in common. A long transform's real and imaginary parts carry one ear each. */
const noise = (f: FFT, sr: number, rnd: () => number, lo: number, hi: number, both: (f: number) => number, level?: (f: number, e: number) => number): [Float64Array, Float64Array] => {
  const n = f.n, r = new Float64Array(n), i = new Float64Array(n);
  for (let k = Math.max(1, Math.ceil(lo * n / sr)), end = Math.min(n / 2, Math.floor(hi * n / sr) + 1); k < end; k++) {
    const z = k * sr / n, c = both(z), a = level ? c * level(z, 0) : c, b = level ? c * level(z, 1) : c, p = rnd() * TAU, q = rnd() * TAU, x = a * Math.cos(p), y = a * Math.sin(p), u = b * Math.cos(q), v = b * Math.sin(q);
    r[k] = x - v; i[k] = y + u; r[n - k] = x + v; i[n - k] = u - y;
  }
  f.run(r, i, 1); return [r, i];
};
/** How a knock grows with strength. A record rarely goes past 90, and a steep climb must not run on from there. */
export const grow = (v: number, power: number) => power > 3 && v > 90 ? (90 / 64) ** power * (v / 90) ** 2 : (v / 64) ** power;
/** A short burst that colours nothing but arrives over a while: noise that fades within the given milliseconds, reworked until every frequency passes at full strength. */
export function bloom(ms: number[], wide: [number, number], sr: number, n = 4096) {
  const f = fft(n), h = new Float64Array(n), r = new Float64Array(n), i = new Float64Array(n), rnd = random(77), S = 2 ** 0.5, end = Math.ceil(Math.log2(sr * 0.46 / 50) * 2);
  for (let k = 0; k <= end; k++) {
    const c = 50 * S ** k, d = 500 / Math.max(0.05, curve(ms, wide, c)) / sr; r.fill(0); i.fill(0);
    for (let q = 1; q < n / 2; q++) { const x = Math.log2(q * sr / n / 50) * 2 - k, g = k === 0 && x < 0 || k === end && x > 0 ? 1 : Math.abs(x) < 1 ? Math.cos(Math.PI / 2 * x) : 0; if (g) { const p = rnd() * TAU; r[q] = r[n - q] = g * Math.cos(p); i[q] = g * Math.sin(p); i[n - q] = -i[q]; } }
    f.run(r, i, 1); for (let z = 0, a = Math.sqrt(2 * d); z < n / 2; z++) h[z] += r[z] * a * Math.exp(-z * d);
  }
  const loud = Array.from({ length: n / 64 }, (_, b) => Math.exp(-b * 64 * 500 / Math.max(...ms) / sr / 1.5));
  for (let t = 0; t < 80; t++) {
    r.set(h); i.fill(0); f.run(r, i, -1); for (let q = 0; q < n; q++) { const a = Math.hypot(r[q], i[q]) || 1; r[q] /= a; i[q] /= a; }
    f.run(r, i, 1); for (let z = 0; z < n; z++) h[z] = z < n / 2 ? r[z] / n * Math.min(1, 1.5 * loud[z >> 6]) : 0;
  }
  return h.subarray(0, n / 2);
}
/** Adds an echo kept at a low rate to one at the full rate. */
function learned(code: string, rate: number, size: number, sr: number, out: Float64Array) {
  const raw = atob(code), n = raw.length >> 1, h = Float64Array.from({ length: n }, (_, z) => ((raw.charCodeAt(z * 2) | raw.charCodeAt(z * 2 + 1) << 8) << 16 >> 16) * size), step = rate / sr, gain = 48000 / sr, W = 24;
  // Where a sample falls between two of the slow ones repeats after a while, so the weights are worked out once for each such place.
  const turn = (a: number, b: number): number => b ? turn(b, a % b) : a, g = turn(rate, sr), places = sr / g, up = rate / g, all = Number.isInteger(places) && places < 2000 ? new Float64Array(places * W * 2) : null;
  const weight = (d: number) => { if (Math.abs(d) >= W) return 0; const u = Math.cos(Math.PI / 2 * d / W); return (d ? Math.sin(Math.PI * d) / (Math.PI * d) : 1) * u * u; }; if (all) for (let q = 0; q < places; q++) for (let k = 0; k < W * 2; k++) all[q * W * 2 + k] = weight(q / places + W - 1 - k);
  for (let z = 0; z < out.length && z * step < n + W; z++) { const x = z * step, i = all ? Math.floor(z * up / places) : Math.floor(x), o = i - W + 1, from = all ? (z * up - i * places) * W * 2 : 0; let y = 0; for (let k = Math.max(0, -o), end = Math.min(W * 2, n - o); k < end; k++) y += h[o + k] * (all ? all[from + k] : weight(x - o - k)); out[z] += y * gain; }
}
/** What a room needs worked out before it can play: the echo for each ear, the knocks by kind and third of the keyboard, the tape's noise, and on its own what the echo holds of the bloom. */
/** The knocks above a pitch, whole and divided in three. */
export type High = { f: number; all: Made['knocks']; thirds: Made['knocks'][] };
export type Made = { high?: High; bloom?: Float64Array; echo: [Float64Array, Float64Array]; knocks: [Float32Array, Float32Array][][]; hiss: [Float32Array, Float32Array] };
/** Where every record of a performance ends and the strings take over, Hz. One that ends elsewhere is only slower to get ready. */
export const HIGH = 2200;
/** What of a sound its room is made from. */
export type Plan = Pick<Sound, 'hz' | 'wide' | 'room' | 'knock' | 'floor' | 'grain' | 'top' | 'alike' | 'far' | 'bloom' | 'echo'> & { /** Records of a performance leave the knocks above this pitch to the room, Hz. */ high?: number };
/** The work comes in parts, so that several threads can share it: the echo in two halves, what was learned from the record with the tape's noise, and each kind of knock in two halves. */
export const parts = (s: Plan) => 3 + s.knock.length * 2;
export function part(s: Plan, sr: number, at: number): Partial<Made> {
  const n = 1 << 17, N = 16384, W2 = (8192 / 4) ** 2 * (sr / 48000) ** 2; // the fit measured with a Hann window of 8192 at 48 kHz, whose sum is half its length
  const S = 2 ** 0.4, bands = Array.from({ length: 25 }, (_, k) => 28 * S ** k).filter(f => f < sr * 0.46), end = bands.length - 1, lo = (k: number) => k ? bands[k] / S : 0, hi = (k: number) => k < end ? bands[k] * S : sr / 2;
  const hump = (f: number, k: number) => { const x = Math.log2(f / bands[0]) / 0.4 - k; return k === 0 && x < 0 || k === end && x > 0 ? 1 : Math.abs(x) < 1 ? Math.cos(Math.PI / 2 * x) : 0; };
  if (at > 2) { const kind = at - 3 >> 1, half = at - 3 & 1, K = s.knock[kind], short = fft(N), mid = Math.ceil(K.level.length / 2); const knocks: Made['knocks'] = [K.level.slice(half ? mid : 0, half ? undefined : mid).map((l, n) => { const third = half ? n + mid : n; const o: [Float32Array, Float32Array] = [new Float32Array(N), new Float32Array(N)]; bands.forEach((c, k) => { const d = curve(K.fade, s.wide, c) / sr, m = Math.exp(-d), g = Math.sqrt(W2 * 2 * d / N), rise = Math.max(30, sr * 1.2 / c), /* a low thump cannot start faster than its own swing */  x = noise(short, sr, random(7000 + kind * 1000 + third * 100 + k), lo(k), hi(k), f => hump(f, k) * g * under(s.top, f), (f, e) => 10 ** (curve(l[e], s.hz, f) / 20)); for (const e of [0, 1]) for (let z = 0, a = 1; z < N && a > 1e-6; z++, a *= m) o[e][z] += x[e][z] * a * (z < rise ? 0.5 - 0.5 * Math.cos(Math.PI * z / rise) : z > N - 2048 ? (N - z) / 2048 : 1); }); return o; })]; return { knocks, high: s.high ? high(knocks, s.high, sr) : undefined }; }
  const len = Math.round(Math.min(n / sr, 3.2) * sr), echo: Made['echo'] = [new Float64Array(len), new Float64Array(len)];
  if (at < 2) { bands.forEach((c, k) => { if (k % 2 !== at) return; const x = noise(fft(n), sr, random(k), lo(k), hi(k), f => hump(f, k) / Math.sqrt(n)); if (s.alike) for (let z = 0, q = s.alike, u = Math.sqrt(1 - q * q); z < len; z++) x[1][z] = x[0][z] * q + x[1][z] * u; // white at one per sample over the whole range
    for (const t of s.room) { const w = 10 ** (curve(t.level, s.wide, c) / 10), d = 6.9 / curve(t.seconds, s.wide, c) / sr, m = Math.exp(-d); for (const e of [0, 1]) { const o = echo[e], y = x[e]; for (let z = 0, a = Math.sqrt(w * 2 * d) * (e ? 10 ** ((s.far ?? 0) / 20) : 1); z < len && a > 1e-8; z++, a *= m) o[z] += y[z] * a; } } }); return { echo }; }
  const h = s.bloom && bloom(s.bloom, s.wide, sr); if (h) { for (const o of echo) for (let z = 0; z < h.length; z++) o[z] += h[z]; } // what comes straight from the piano is part of the echo then
  s.echo?.ears.forEach((c, e) => learned(c, s.echo!.rate, s.echo!.size, sr, echo[e]));
  const w2 = 8192 * 0.375, [a, b] = noise(fft(n * 2), sr, random(9000), 20, sr / 2, () => Math.sqrt(W2 / w2 / (n * 2)), (f, e) => 10 ** (curve(s.floor[e], s.hz, f) / 20));
  return { bloom: h, echo, hiss: [Float32Array.from(a), Float32Array.from(b)] };
}
/** All parts, in their order, make a room. */
export function join(all: Partial<Made>[]): Made {
  const [{ echo }, ...more] = all; for (const m of more) m.echo?.forEach((x, e) => { const o = echo![e]; for (let z = 0; z < o.length; z++) o[z] += x[z]; });
  const halves = (of: (m: Partial<Made>) => Made['knocks']) => Array.from({ length: (all.length - 3) / 2 }, (_, k) => [...of(all[3 + k * 2])[0], ...of(all[4 + k * 2])[0]]), up = all[3]?.high;
  return { bloom: all[2].bloom, echo: echo!, hiss: all[2].hiss!, knocks: halves(m => m.knocks!), high: up && { f: up.f, all: halves(m => m.high!.all), thirds: up.thirds.map((_, b) => halves(m => m.high!.thirds[b])) } };
}
export const make = (s: Plan, sr: number): Made => join(Array.from({ length: parts(s) }, (_, k) => part(s, sr, k)));
/** Where a recorded blow's noise is divided to be made louder or softer, Hz. */
const SPLIT = [3200, 5000];
/** The knocks without what lies below a pitch, for notes whose lower part is heard from elsewhere. */
const cut = (x: Float32Array, f: number, sr: number) => { const w = Math.tan(Math.PI * f / sr), y = Float32Array.from(x); for (const c of [2 * Math.cos(Math.PI / 8), 2 * Math.cos(3 * Math.PI / 8)]) { const h = 1 / (1 + c * w + w * w), b1 = 2 * (w * w - 1) * h, b2 = (1 - c * w + w * w) * h; let a = 0, b = 0; for (let i = 0; i < y.length; i++) { const v = y[i], o = v * h + a; a = -2 * v * h - b1 * o + b; b = v * h - b2 * o; y[i] = o; } } return y; };
const upper = (all: Made['knocks'], f: number, sr: number): Made['knocks'] => all.map(k => k.map(ears => ears.map(x => cut(cut(x, f, sr), f, sr)) as [Float32Array, Float32Array]));
/** There and back, so that what each cut leaves out is as steep on its own side and all three add up to the whole. */
function high(knocks: Made['knocks'], f: number, sr: number): High {
  const all = upper(knocks, f, sr), above = (x: Float32Array, f: number) => cut(cut(x, f, sr).reverse(), f, sr).reverse(), parts = all.map(k => k.map(e => e.map(x => { const mid = above(x, SPLIT[0]), top = above(mid, SPLIT[1]); return [x.map((v, i) => v - mid[i]), mid.map((v, i) => v - top[i]), top]; })));
  const short = (e: [Float32Array, Float32Array]) => { const least = 3e-4 * e.reduce((m, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0); let n = e[0].length; while (n > 1 && Math.abs(e[0][n - 1]) < least && Math.abs(e[1][n - 1]) < least) n--; return e.map(x => x.slice(0, n)) as [Float32Array, Float32Array]; }; // nobody hears the last of it, 70 dB down
  return { f, thirds: SPLIT.concat(0).map((_, b) => parts.map(k => k.map(e => short(e.map(x => x[b]) as [Float32Array, Float32Array])))), all: all.map(k => k.map(short)) };
}
export class Room {
  private lines: [Line, Line]; /** For notes that skip the bloom: takes it out of the echo again. */ private sharp: [Line, Line] | null = null; private left = 0; private knocks: Made['knocks']; private hiss: [Float32Array, Float32Array]; private hat = 0; private still = 0; private dice = 1; private gl = [0, 0, 0]; private gr = [0, 0, 0]; private blows: { at: number; p: [Float32Array, Float32Array]; kind: number; g: number; now: boolean }[] = []; private upper: High | null = null; private clock = 0; private outL = new Float64Array(B); private outR = new Float64Array(B); private nowL = new Float64Array(B); private nowR = new Float64Array(B); /** What is heard besides the notes, one by one. */ extras: Extras = { ...EXTRAS }; /** Tape noise, room and knock against the recording's. `rest`: seconds after the last note before the tape stops, for playing by hand. */ noise = 1; wet = 1; knock = 1; rest = Infinity; private hum = 1; private halt = false;
  constructor(readonly s: Plan, private sr: number, made = make(s, sr)) { const small = new FFT(B * 2), big = new FFT(T * 2); this.lines = [new Line(made.echo[0], small, big), new Line(made.echo[1], small, big)]; if (made.bloom) this.sharp = [new Line(made.bloom, small, big), new Line(made.bloom, small, big)]; this.knocks = made.knocks; this.hiss = made.hiss; this.upper = made.high ?? null; }
  /** A hammer lands now. Timed by the room's own clock: a room made while the piano was already running is younger than the piano. `now`: it skips the bloom, as its note does. `high`: only its upper part, the rest is heard from elsewhere. */
  /** `tap`: how much louder than usual a recorded blow's noise was up to 3.2 kHz, up to 5 kHz and above, dB. */
  blow(key: number, v: number, much = 1, now = false, high = false, tap?: number[]) { this.still = 0; this.halt = false; this.s.knock.forEach((k, kind) => {
      const n = k.level.length, g = grow(v, k.power) * much, add = (z: number, by: number) => { if (by > 0.05) if (tap && high && this.upper) tap.forEach((d, i) => this.blows.push({ at: this.clock, p: this.upper!.thirds[i][kind][z], kind, g: g * by * 10 ** (d / 20), now })); else this.blows.push({ at: this.clock, p: (high && this.upper?.all || this.knocks)[kind][z], kind, g: g * by, now }); };
      if (n === 3) return add(Math.min(2, Math.floor(key / 29)), 1); const x = key / 87 * (n - 1), z = Math.min(n - 2, Math.floor(x)); add(z, Math.sqrt(1 - x + z)); add(z + 1, Math.sqrt(x - z)); /* two noises that have nothing in common add up by their power */
    }); }
  hush() { this.blows = []; }
  /** Get the upper part of the knocks ready before it is needed. */
  split(f: number) { if (this.upper?.f !== f) this.upper = high(this.knocks, f, this.sr); }
  /** The tape runs while a performance plays and stops with it, until the next note played by hand. `now` skips the short fade. */
  tape(on: boolean, now = false) { if (this.rest === Infinity) return; this.still = on ? 0 : this.rest; this.halt = !on; if (now) this.hum = on ? 1 : 0; }
  /** Whether a blow takes a while to build up here. */ get soft() { return !!this.sharp; }
  /** The strings' sound in, what the tape holds out, up to 128 samples and none of them late. `now`: strings heard straight away, without the bloom that everything else goes through. */
  run(L: Float64Array, R: Float64Array, out: Float32Array, out2: Float32Array, at: number, n: number, now?: [Float64Array, Float64Array] | null) {
    const { outL, outR, nowL, nowR, sharp } = this; if (now) { nowL.set(now[0]); nowR.set(now[1]); this.left = 4096; } else if (this.left > 0) { nowL.fill(0); nowR.fill(0); }
    for (const b of this.blows) { const [p, q] = b.p, g = b.g * this.knock * (b.kind ? this.extras.tick : this.extras.thump); for (let x = Math.max(0, b.at - this.clock); x < n; x++) { const z = this.clock + x - b.at; if (z >= p.length) break; if (b.now) { nowL[x] += p[z] * g; nowR[x] += q[z] * g; } else { L[x] += p[z] * g; R[x] += q[z] * g; } } if (b.now) this.left = 4096; }
    this.blows = this.blows.filter(b => b.at + 16384 > this.clock + n); const { hiss: [h, k] } = this, H = h.length; const [gd, gf] = this.s.grain ?? [-200, 400], gk = 1 - Math.exp(-TAU * gf / this.sr), ga = 10 ** (gd / 20) * Math.sqrt(3 * (2 - gk) / gk) * this.noise * this.extras.grain; const far = 1 - Math.exp(-TAU * 2500 / this.sr), { gl, gr } = this; /* it stays near the overtone it belongs to, and never reaches the top on its own */ // white noise from -1 to 1 has a variance of a third, and the smoothing leaves k / (2 - k) of it
    this.still += n / this.sr; const hum = (this.hum += ((this.still < this.rest ? 1 : 0) - this.hum) * (this.rest === Infinity ? 1 : 1 - Math.exp(-n / this.sr / (this.still < this.rest ? 0.05 : this.halt ? 0.08 : 1.2)))) * this.noise * this.extras.hiss;
    // Where there is a bloom, what comes straight from the piano is part of the echo.
    const dry = sharp ? 0 : 1; for (let x = 0; x < n; x++) { outL[x] = L[x] * dry; outR[x] = R[x] * dry; }
    if (sharp && this.left > 0) { for (let x = 0; x < n; x++) { L[x] += nowL[x]; R[x] += nowR[x]; outL[x] += nowL[x]; outR[x] += nowR[x]; } sharp[0].run(nowL, outL, n, -this.wet); sharp[1].run(nowR, outR, n, -this.wet); this.left -= n; }
    this.lines[0].run(L, outL, n, this.wet); this.lines[1].run(R, outR, n, this.wet);
    for (let x = 0; x < n; x++) {
      this.dice = Math.imul(this.dice, 1664525) + 1013904223 | 0; gl[0] += (this.dice / 2147483648 - gl[0]) * gk; gl[1] += (gl[0] - gl[1]) * far; gl[2] += (gl[1] - gl[2]) * far; this.dice = Math.imul(this.dice, 1664525) + 1013904223 | 0; gr[0] += (this.dice / 2147483648 - gr[0]) * gk; gr[1] += (gr[0] - gr[1]) * far; gr[2] += (gr[1] - gr[2]) * far;
      out[at + x] = outL[x] * (1 + gl[2] * ga) + h[this.hat] * hum; out2[at + x] = outR[x] * (1 + gr[2] * ga) + k[this.hat] * hum; this.hat = this.hat + 1 === H ? 0 : this.hat + 1;
    }
    this.clock += n;
  }
}
