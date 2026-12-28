// The lower half of a performance as its record holds it. For every overtone below `top`: four slowly fading waves a little apart in pitch, how fast it comes in, and for every
// blow how strong and at what turn each wave starts. On top, what a blow sounds like besides its notes in its first moments: a picture per key, 47 Hz by 5 ms, and the blow's own level in bands.
// All of it was solved for against the record itself, room and all, so none of it goes through the room again.
import { swing } from '../audio/swing.ts'; import { FFT } from './fft.ts';
const TAU = Math.PI * 2, SEAT = 512, ROW = 36, N = 1024; // SEAT: where the waves sit in the inner loop's memory, four to a row group
type Head = { ways: number; row: number; cut: number[]; damp: [number, number, number, number]; haze: [number, number]; low: number; bands: number[]; keys: number; frames: number; bins: number; top: number; parts: Record<string, [string, number, number]> };
const KINDS = { f4: Float32Array, f8: Float64Array, u1: Uint8Array, u2: Uint16Array };
/** A note under way: when it starts, when its damper falls and when it is struck again, in samples of the piano's clock. */
type Voice = { key: number; from: number; end: number; again: number; stop: number; /** Samples left of its being quietened by the next blow. */ calm: number; /** How fast its damper works, against the others'. */ fall: number };
/** A picture is noise in windows of 21 ms, and such a window reaches to before the blow it belongs to, where the record has nothing: the hammer's landing is over in 2 ms. So it opens with the blow, and frames that lose by it are louder for what is left. */
const OPEN = 0.002, LEFT = Float64Array.from({ length: 16 }, (_, f) => { let a = 0, b = 0; for (let x = 0; x < N; x++) { const w = (0.5 - 0.5 * Math.cos(TAU * x / N)) ** 2; b += w; if (x - N / 2 + f * 256 - 192 > OPEN * 24000) a += w; } return Math.sqrt(b / Math.max(a, b * 0.12)); });
/** From here on, seconds after its blow, a wave fades no faster than its string does. The waves were solved for over the first moments of many notes, which say little about how the few long ones end. */
const LATE = 1;
export class Heard {
  readonly head: Head; private a: Record<string, Float32Array | Float64Array | Uint8Array | Uint16Array> = {}; private first: Uint32Array; private firstKey: Uint32Array;
  private wasm = swing(); private ram: Float32Array; private room: number; private voices: Voice[] = []; private n = 0; private of: Voice[] = []; private c: Float64Array; private s: Float64Array; private j: Uint8Array; private late: Float64Array;
  private next = 0; private hit = 0; private clock = 0;
  private coming: { v: Voice; at: number; len: number; z: Float64Array; turn: Float64Array; w: Float64Array; ways: number; j: number; x: number; late: Float64Array }[] = [];
  private pictures: { at: number; f: number; p: Float32Array }[] = []; private L = new Float64Array(4096); private R = new Float64Array(4096); private fft = new FFT(N); private re = new Float64Array(N); private im = new Float64Array(N); private win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(TAU * i / N)); private seed = 1; private gl = 0; private gr = 0; private soft: number[][]; private kept = new Float64Array(24);
  /** How much of the blows' noise and of the tape's roughness is heard, against the record's own. */ strike = 1; haze = 1;
  /** How fast an overtone of the piano's own strings fades once its first moments are over, per second. */ slow: (key: number, j: number) => number = () => Infinity;
  constructor(file: ArrayBuffer, private sr: number) {
    const n = new DataView(file).getUint32(0, true), h = this.head = JSON.parse(String.fromCharCode(...new Uint8Array(file, 4, n))) as Head; for (const [k, [t, at, len]] of Object.entries(h.parts)) this.a[k] = new KINDS[t as keyof typeof KINDS](file, 4 + n + at, len);
    const sum = (c: ArrayLike<number>) => { const o = new Uint32Array(c.length + 1); for (let i = 0; i < c.length; i++) o[i + 1] = o[i] + c[i]; return o; }; this.first = sum(this.a.count); this.firstKey = sum(this.a.hkeys);
    const w = Math.tan(Math.PI * (h.top - 50) / sr); this.soft = [15, 45, 75].map(x => { const c = 2 * Math.cos(x * Math.PI / 180), g = 1 / (1 + c * w + w * w); return [w * w * g, 2 * (w * w - 1) * g, (1 - c * w + w * w) * g]; }); this.wasm.memory.grow(3); this.ram = new Float32Array(this.wasm.memory.buffer); this.room = Math.floor((this.ram.length - SEAT) / ROW / 4) * 16; this.c = new Float64Array(this.room); this.s = new Float64Array(this.room); this.j = new Uint8Array(this.room); this.late = new Float64Array(this.room);
  }
  /** Everything stops, and the piece goes on from here. */
  seek(t: number) { this.quiet(); this.next = this.after(this.a.at, t); this.hit = this.after(this.a.hits, t); }
  private after(a: ArrayLike<number>, t: number) { let i = 0, j = a.length; while (i < j) { const m = i + j >> 1; if (a[m] < t) i = m + 1; else j = m; } return i; }
  quiet() { this.n = 0; this.kept.fill(0); this.ram.fill(0); this.of = []; this.coming = []; this.pictures = []; this.voices = []; this.L.fill(0); this.R.fill(0); }
  /** The dampers fall on everything that rings. */
  damp() { for (const v of this.voices) v.end = Math.min(v.end, this.clock); this.coming = this.coming.filter(c => c.at < this.clock); this.pictures = this.pictures.filter(p => p.at < this.clock + N); }
  get busy() { return this.n; }
  private random() { this.seed = Math.imul(this.seed, 1664525) + 1013904223 | 0; return this.seed / 4294967296 + 0.5; }
  /** Adds n samples to both ears. `t` is where in the piece they begin and `by` how much of it each sample covers; not `running`, nothing new starts. */
  run(outL: Float32Array, outR: Float32Array, at: number, n: number, t: number, by: number, running: boolean) {
    const { ram, sr, clock } = this; if (running) { this.begin(t, by, n); this.strikes(t, by, n); }
    ram.fill(0, 0, 384); if (this.n) this.ring(n); this.rise(n); this.paint(n);
    const [gd, gf] = this.head.haze, k = 1 - Math.exp(-TAU * gf / sr), g = 10 ** (gd / 20) * Math.sqrt(3 * (2 - k) / k) * this.haze, { L, R } = this;
    for (let x = 0; x < n; x++) {
      const q = clock + x & 4095, l = ram[x] + L[q] * this.strike, r = ram[128 + x] + R[q] * this.strike; L[q] = R[q] = 0;
      this.seed = Math.imul(this.seed, 1664525) + 1013904223 | 0; this.gl += (this.seed / 2147483648 - this.gl) * k; this.seed = Math.imul(this.seed, 1664525) + 1013904223 | 0; this.gr += (this.seed / 2147483648 - this.gr) * k;
      outL[at + x] += l + this.under(l * this.gl * g, 0); outR[at + x] += r + this.under(r * this.gr * g, 12);
    }
    this.clock += n;
  }
  /** The roughness of loud low notes must not spill into the treble, where the strings and the room have their own. */
  private under(x: number, o: number) { const m = this.kept; for (const [b, a1, a2] of this.soft) { const y = x * b + m[o]; m[o] = 2 * x * b - a1 * y + m[o + 1]; m[o + 1] = x * b - a2 * y; x = Math.abs(y) < 1e-20 ? 0 : y; o += 2; } return x; }
  /** How far a note's damper has quietened it by then, as a natural logarithm. A very short note may begin after its damper has fallen. */
  private fallen(v: Voice, at: number) { const [D0, D1, DT] = this.head.damp, t = (at - v.end) / this.sr; return t > 0 && v.key + 21 < 89 ? v.fall * (1 + 1.6 * v.key / 68) * (D1 * t + D0 * DT * (1 - Math.exp(-t / DT))) : 0; }
  /** Blows that land within the next n samples. */
  private begin(t: number, by: number, n: number) {
    const { a, sr, head: { ways: K, row: W, damp: [, , , DL] } } = this, P = a.parts, pair = K * 2;
    for (; this.next < a.at.length && a.at[this.next] < t + by * n; this.next++) {
      const b = this.next, from = this.clock + (a.at[b] - t) / by, v: Voice = { key: a.key[b], from, end: from + (a.end[b] - a.at[b]) / by, again: from + (a.again[b] - a.at[b]) / by, stop: 0, calm: 0.003 * sr, fall: a.fall ? 2 ** ((a.fall[b] - 128) / 32) : 1 }; v.stop = Math.min(from + 20 * sr, v.end + 0.5 * sr / Math.min(1, v.fall), v.again + 0.4 * sr); this.voices.push(v);
      for (let q = this.first[b]; q < this.first[b + 1]; q++) {
        const p = a.index[q] * W, f = P[p + 2], o = P[p + 3], r = P[p + 4], start = Math.ceil(from + o * sr), z = new Float64Array(K * 2), turn = new Float64Array(K * 2), w = new Float64Array(K * 4), late = new Float64Array(K), slow = this.slow(v.key, P[p + 1]) / sr; let m = 0;
        for (let k = 0; k < K; k++) {
          const s = a.size[q * pair + k * 2]; if (!s) continue; const size = 10 ** ((s / 2 - 100) / 20), ph = a.size[q * pair + k * 2 + 1] * Math.PI / 128, w0 = TAU * (f + P[p + 5 + k]) / sr, d = P[p + 5 + K + k] / sr, u = start - from, e = Math.exp(-d), g = size * Math.exp(-d * u - this.fallen(v, start) * (1 + DL * P[p + 1])), y = ph + w0 * u;
          z[m * 2] = g * Math.cos(y); z[m * 2 + 1] = g * Math.sin(y); turn[m * 2] = e * Math.cos(w0); turn[m * 2 + 1] = e * Math.sin(w0); for (let x = 0; x < 4; x++) w[m * 4 + x] = P[p + 5 + 2 * K + k * 4 + x]; late[m++] = d > slow ? Math.exp(d - slow) : 1;
        }
        if (m) this.coming.push({ v, at: start, len: Math.max(1, Math.round(r * sr)), z, turn, w, ways: m, j: P[p + 1], x: 0, late });
      }
    }
  }
  /** Overtones on their way in. Once there, they join the others. */
  private rise(n: number) {
    const { ram, clock } = this; let kept = 0;
    for (const c of this.coming) {
      const a = Math.max(0, c.at - clock); if (a >= n) { this.coming[kept++] = c; continue; }
      const { z, turn, w, ways } = c, q = Math.PI / c.len, hush = Math.exp((this.fallen(c.v, clock + a) - this.fallen(c.v, clock + n)) * (1 + this.head.damp[3] * c.j) / (n - a));
      for (let y = 0; y < ways; y++) {
        let p = z[y * 2], s = z[y * 2 + 1]; const tc = turn[y * 2] * hush, ts = turn[y * 2 + 1] * hush, a0 = w[y * 4], a1 = w[y * 4 + 1], b0 = w[y * 4 + 2], b1 = w[y * 4 + 3];
        for (let x = a, i = c.x; x < n; x++, i++) { const g = i < c.len ? 0.5 - 0.5 * Math.cos(q * i) : 1; ram[x] += g * (p * a0 - s * a1); ram[128 + x] += g * (p * b0 - s * b1); const t = p * tc - s * ts; s = s * tc + p * ts; p = t; }
        z[y * 2] = p; z[y * 2 + 1] = s;
      }
      c.x += n - a; if (c.x < c.len) { this.coming[kept++] = c; continue; }
      for (let y = 0; y < ways && this.n < this.room; y++) { const i = this.n++, k = SEAT + (i >> 2) * ROW + (i & 3), tc = turn[y * 2], ts = turn[y * 2 + 1], e = tc * tc + ts * ts; /* the inner loop turns first and is heard then */ ram[k] = (z[y * 2 + 1] * tc - z[y * 2] * ts) / e; ram[k + 4] = (z[y * 2] * tc + z[y * 2 + 1] * ts) / e; ram[k + 16] = w[y * 4]; ram[k + 20] = w[y * 4 + 2]; ram[k + 24] = 0; ram[k + 28] = -w[y * 4 + 1]; ram[k + 32] = -w[y * 4 + 3]; this.c[i] = turn[y * 2]; this.s[i] = turn[y * 2 + 1]; ram[k + 8] = this.c[i]; ram[k + 12] = this.s[i]; this.of[i] = c.v; this.j[i] = c.j; this.late[i] = c.late[y]; }
    }
    this.coming.length = kept;
  }
  /** Those that ring freely, and what the dampers do to them. */
  private ring(n: number) {
    const { ram, clock, sr, c, s, of, j, late, head: { damp: [D0, D1, DT, DL] } } = this, hush = new Map<Voice, number>(); let m = this.n;
    for (const v of this.voices) { let x = 0; if (clock > v.end && v.key + 21 < 89) x += v.fall * (1 + 1.6 * v.key / 68) * (D1 + D0 * Math.exp(-(clock - v.end) / sr / DT)) / sr; if (clock > v.again) { x += 8 / sr; if (v.calm > 0) { const y = Math.min(n, v.calm); x += Math.LN2 * y / (0.003 * sr) / n; v.calm -= y; } /* not all at once, that would be a click */ } if (x) hush.set(v, x); }
    for (let i = 0; i < m;) {
      const k = SEAT + (i >> 2) * ROW + (i & 3), v = of[i], dead = clock > v.stop || (Math.abs(ram[k]) + Math.abs(ram[k + 4])) * (Math.abs(ram[k + 16]) + Math.abs(ram[k + 20]) + Math.abs(ram[k + 28]) + Math.abs(ram[k + 32])) < 2e-7;
      if (dead) { m--; const e = SEAT + (m >> 2) * ROW + (m & 3); if (e !== k) { for (let y = 0; y < ROW; y += 4) ram[k + y] = ram[e + y]; c[i] = c[m]; s[i] = s[m]; of[i] = of[m]; j[i] = j[m]; late[i] = late[m]; } for (let y = 0; y < ROW; y += 4) ram[e + y] = 0; continue; }
      if (late[i] !== 1 && clock > v.from + LATE * sr) { ram[k + 8] = c[i] *= late[i]; ram[k + 12] = s[i] *= late[i]; late[i] = 1; }
      const h = hush.get(v); if (h) { const g = Math.exp(-h * (1 + DL * j[i])); ram[k + 8] = c[i] * g; ram[k + 12] = s[i] * g; } i++;
    }
    this.n = m; of.length = m; this.voices = this.voices.filter(v => clock <= v.stop); if (m) this.wasm.ring(SEAT * 4, (SEAT + (Math.ceil(m / 16) * 4) * ROW) * 4, 0, n * 4);
  }
  /** Blows whose noise begins soon: the picture's first frame starts before the blow itself. */
  private strikes(t: number, by: number, n: number) {
    const { a, sr, head: h } = this, F = h.frames, B = h.bins, bin = 48000 / N, ahead = (N / 2 + 192) * sr / 48000 + N;
    for (; this.hit < a.hits.length && a.hits[this.hit] < t + by * (n + ahead); this.hit++) {
      const i = this.hit, p = new Float32Array(F * B); for (let q = this.firstKey[i]; q < this.firstKey[i + 1]; q++) { const g = 10 ** ((a.hsize[q] / 2 - 100) / 10), o = a.hkey[q] * F * B; for (let x = 0; x < F * B; x++) if (a.picture[o + x]) p[x] += g * 10 ** ((a.picture[o + x] / 2 + h.low) / 10); }
      for (let b = 0; b + 1 < h.bands.length; b++) for (let f = 0; f < F; f++) { const g = 10 ** ((a.level[(i * 3 + (f < 3 ? 0 : f < 6 ? 1 : 2)) * (h.bands.length - 1) + b] / 2 - 50) / 10); for (let x = h.bands[b]; x < h.bands[b + 1]; x++) p[f * B + x] *= g * Math.min(1, Math.max(0, (h.top + 60 - x * bin) / 120)); }
      this.pictures.push({ at: Math.round(this.clock + (a.hits[i] - t) / by), f: 0, p });
    }
  }
  /** The pictures, frame by frame, as noise of just that colour. */
  private paint(n: number) {
    const { sr, clock, head: { frames: F, bins: B }, re, im, win, L, R } = this, ear = this.a.ears, bin = 48000 / sr; let kept = 0;
    for (const c of this.pictures) {
      for (; c.f < F; c.f++) {
        const start = Math.round(c.at + (c.f * 256 - 192) * sr / 48000 - N / 2); if (start >= clock + n) break; if (start < clock - 2048) continue; re.fill(0); im.fill(0);
        for (let q = 1; q < N / 2; q++) { const x = q / bin, y = Math.floor(x), r = x - y; if (y + 1 >= B) break; const o = c.f * B + y, e = c.p[o] * (1 - r) + c.p[o + 1] * r; if (!(e > 0)) continue;
          const a = Math.sqrt(e * ear[y * 2] * sr / 48000), b = Math.sqrt(e * ear[y * 2 + 1] * sr / 48000), f = this.random() * TAU, g = this.random() * TAU, ar = a * Math.cos(f), ai = a * Math.sin(f), br = b * Math.cos(g), bi = b * Math.sin(g); re[q] += ar - bi; im[q] += ai + br; re[N - q] += ar + bi; im[N - q] += br - ai; }
        this.fft.run(re, im, 1); for (let x = 0; x < N; x++) { const z = start + x; if (z < clock) continue; const y = (z - c.at) / sr / OPEN; if (y <= 0) continue; const g = win[x] * 1.28 / N * LEFT[c.f] * (y < 1 ? 0.5 - 0.5 * Math.cos(Math.PI * y) : 1); L[z & 4095] += re[x] * g; R[z & 4095] += im[x] * g; }
      }
      if (c.f < F) this.pictures[kept++] = c;
    }
    this.pictures.length = kept;
  }
}
