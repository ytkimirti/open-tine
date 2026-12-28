// The grand piano as one sample-accurate object, with the same outside as the electric pianos' Engine.
// A felt hammer meets one, two or three stiff strings. Every partial of the note is a swing of those strings; the bridge
// turns it into sound through the board, first quickly (all strings together) and then slowly (strings against each other).
import { EXTRAS, type Extras } from './extras.ts'; import data from '../model/strings.json'; import room from '../model/board.json'; import { GrandFX, type GrandRig } from './grandfx.ts'; import { swing } from './swing.ts'; import { Room, type Made } from '../match/room.ts'; import { Heard } from '../match/heard.ts'; import { curve, under, type Sound } from '../match/sound.ts';

export const LOW = 21, KEYS = 88, MODES = 8, WAYS = 3;
export type StringSpec = (typeof data.keys)[number];
export const strings: StringSpec[] = data.keys;
export type GrandVoicing = { offset: number; gap: number; hardness: number; age: number };
/** hardness: how hard the felt is, in doublings. age: how far the unisons have drifted. offset and gap belong to the electric pianos and do nothing here. */
export const GRAND: GrandVoicing = { offset: 0, gap: 1, hardness: 0, age: 0.3 };
/** A transcribed blow may also say how much brighter it was than its strength alone makes it (`lean`, dB an octave) how its tone was shaped besides (`shape`, dB at 80 Hz and every 1.17 octaves up), when its damper really fell (`end`, seconds), whatever key and pedal say, and how much louder than usual the hammer's noise was (`tap`, dB up to 3.2 kHz, up to 5 kHz and above). Kind 4 is the record being faded, dB over 127. One of kind 5 says how the tape machine's speed wandered: `curve` is how many seconds it was behind a steady one, every `v` seconds. */
export type Ev = { t: number; kind: 0 | 1 | 2 | 3 | 4 | 5; key: number; v: number; lean?: number; end?: number; shape?: number[]; tap?: number[]; curve?: number[] };
const shaped = (s: number[], f: number) => { const x = Math.min(s.length - 1.0001, Math.max(0, Math.log2(f / 80) / 1.17)), i = Math.floor(x); return s[i] + (s[i + 1] - s[i]) * (x - i); };
/** The slowest an overtone of a recorded piano may fade at 5.6 kHz: 12 dB a second. */
const LOSS = 12 / (20 * Math.log10(Math.E));
/** A tape machine whose speed wanders: what goes in comes out a little later, now more, now less. */
class Tape {
  static taps = 12; static fine = 2048; static table = (() => { const { taps: K, fine: F } = Tape, t = new Float32Array(K * (F + 1)); for (let i = 0; i <= F; i++) for (let k = 0; k < K; k++) { const x = k - K / 2 + 1 - i / F; t[i * K + k] = (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1) * Math.cos(Math.PI * x / (K + 1)) ** 2; } return t; })();
  private l: Float32Array; private r: Float32Array; private at = 0; private mask: number; private on = 0;
  constructor(readonly curve: number[], readonly step: number, private sr: number) { const n = 1 << Math.ceil(Math.log2((Math.max(...curve) + 0.1) * sr * 4)); this.l = new Float32Array(n); this.r = new Float32Array(n); this.mask = n - 1; }
  /** `t` is where in the piece the block starts, `by` how far it goes on per sample. Not running, it lets everything straight through, for playing by hand. */
  run(L: Float32Array, R: Float32Array, a: number, n: number, t: number, by: number, running: boolean) {
    const { l, r, mask, curve: c } = this, K = Tape.taps, F = Tape.fine, T = Tape.table, soft = 200 / this.sr;
    for (let z = a; z < a + n; z++, t += by) {
      const w = this.at++; l[w & mask] = L[z]; r[w & mask] = R[z]; this.on = Math.min(1, Math.max(0, this.on + (running ? soft : -soft))); if (!this.on) continue;
      const x = Math.min(c.length - 1.001, Math.max(0, t / this.step)), i = Math.floor(x), d = Math.max(K, (c[i] + (c[i + 1] - c[i]) * (x - i)) * by ** -1), q = w - d, b = Math.floor(q), f = Math.round((q - b) * F) * K; let y = 0, u = 0;
      for (let k = 0, s = b - K / 2 + 1; k < K; k++, s++) { y += l[s & mask] * T[f + k]; u += r[s & mask] * T[f + k]; }
      L[z] += (y - L[z]) * this.on; R[z] += (u - R[z]) * this.on;
    }
  }
}
/** Notes above this have no dampers, as on a real grand. */
export const UNDAMPED = 89;
const wobble = (k: number, s: number) => { const x = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const TAU = Math.PI * 2, BLOCK = 128, SUB = 4, TILT = 4.5, SEAT = 512, ROW = 36, FAINT = 4e-7, CALM = 0.003, RISE = 300; // SEAT: where the swings sit in the inner loop's memory
/** Speed of the hammer as it lands, m/s, for a key pressed this hard. */
export const hammerSpeed = (v: number) => { const x = Math.min(127, Math.max(1, v * 127)), S = data.speed; if (x <= S[0][0]) return S[0][1] * (0.35 + 0.65 * x / S[0][0]); let k = 1; while (k < S.length - 1 && S[k][0] < x) k++; const [a, y] = S[k - 1], [b, z] = S[k]; return Math.exp(Math.log(y) + (Math.log(z) - Math.log(y)) * (x - a) / (b - a)); };

/** Mixes a table with one row per measured strength, for a key pressed this hard. */
const between = (v: number) => { const x = Math.min(127, Math.max(16, v * 127)), S = data.speed; let k = 1; while (k < S.length - 1 && S[k][0] < x) k++; const t = (x - S[k - 1][0]) / (S[k][0] - S[k - 1][0]); return (rows: readonly number[]) => rows[k - 1] + (rows[k] - rows[k - 1]) * t; };
/** What one note is made of, ready to run. */
type Note = {
  P: number; own: number; w: Float64Array; hit: Float64Array; kick: Float64Array; // partials: rad/s, shape at the hammer, swing per newton second
  c: Float64Array; s: Float64Array; share: Float64Array; lv: Float64Array; lu: Float64Array; rv: Float64Array; ru: Float64Array; // WAYS swings per partial: rotation per sample, share of the whole, and what each ear hears of its velocity and position
  nl: Float64Array; ml: Float64Array; nr: Float64Array; mr: Float64Array; // the same for all of them together, while the hammer is on the string
  gl: Float64Array; gr: Float64Array; ch: Float64Array; sh: Float64Array;
};

export class GrandEngine {
  time = 0; focus = 39; voicing: GrandVoicing = { ...GRAND }; noise = 0.35; knock = 1; extras: Extras = { ...EXTRAS }; fx: GrandFX;
  held = new Uint8Array(KEYS); live = new Uint8Array(KEYS); strikes = new Uint32Array(KEYS); velocity = new Float32Array(KEYS); force = new Float32Array(KEYS); push = 0;
  struck = new Float64Array(KEYS).fill(-1e3);
  readonly notes: Note[] = [];
  /** Ringing swings: position and velocity over frequency, metres. And the fresh blow still under the hammer. */
  private q: Float64Array[] = []; private p: Float64Array[] = []; private hq: Float64Array[] = []; private hp: Float64Array[] = []; private top = new Int32Array(KEYS); private tone: Float64Array[] = [];
  private hx = new Float64Array(KEYS); private hv = new Float64Array(KEYS); private contact = new Int32Array(KEYS); private apart = new Int32Array(KEYS); private open = new Float64Array(KEYS);
  private landed = new Float64Array(KEYS).fill(-1); /** Samples left of a hammer quietening strings that still rang. */ private calm = new Float64Array(KEYS); private until = new Float64Array(KEYS).fill(-1); private clock = 0; private seed = 1; private fadeTo = 0; private fade = 0; private tape: Tape | null = null;
  // board: knock resonances
  private bq = new Float64Array(room.modes.length); private bp = new Float64Array(room.modes.length); private bc: Float64Array; private bs: Float64Array; private brush = new Float64Array(BLOCK); private boards = false; private inner = new Float64Array(BLOCK * room.modes.length); private weight: Float64Array; private blow = new Float64Array(BLOCK); private jolt = new Float64Array(BLOCK);
  // strings that only ring along
  private sq = new Float64Array(KEYS * room.along); private sp = new Float64Array(KEYS * room.along); private sc = new Float64Array(KEYS * room.along); private ss = new Float64Array(KEYS * room.along); private bridge = new Float64Array(BLOCK); private tug = new Float64Array(KEYS); private tugs = false; private presses = 0; private low = new Float64Array(8); private soft3 = 0;
  // lengthwise ringing of the long strings, which hears the square of the sideways motion
  private lq = new Float64Array(KEYS); private lp = new Float64Array(KEYS); private lc = new Float64Array(KEYS); private ls = new Float64Array(KEYS); private lg = new Float64Array(KEYS); private lm = new Float64Array(KEYS);
  /** How hard each string can push the bridge against middle C, and how easily the bridge moves it. */
  private stiff = Float64Array.from(strings, k => k.n * Math.sqrt(k.T * k.mu) / (strings[39].n * Math.sqrt(strings[39].T * strings[39].mu))); private light = Float64Array.from(strings, k => strings[39].mu * strings[39].L / (k.mu * k.L));
  private L: Float64Array = new Float64Array(BLOCK); private R: Float64Array = new Float64Array(BLOCK); private mono = new Float64Array(BLOCK);
  /** Notes played by hand skip the bloom of a recorded room, which comes several milliseconds after the hammer. Which keys were struck so, and their own sum. */ instant = false; private quick = new Uint8Array(KEYS); private now: [Float64Array, Float64Array] = [new Float64Array(BLOCK), new Float64Array(BLOCK)];
  private thuds: { at: number; n: number; peak: number; foot?: boolean }[] = [];
  private pedalAt = 0; private events: Ev[] = []; private next = 0; private base = 0; private ran = 0; private rate = 1; playing = false; private tapAt = 3; private due = new Uint8Array(KEYS);

  /** How loud each string rings along with the others. One number for a string comes from its lowest swing alone: its overtones are never louder for it. */
  private near = (ear: 0 | 1) => { const N = room.along, o = new Float64Array(KEYS * N), kin = (i: number, y: number) => { const k = this.sound?.kin?.[i] ?? 0; return typeof k === 'number' ? (y ? Math.min(0, k) : k) : k[y] ?? 0; }; for (let i = 0; i < KEYS; i++) for (let y = 0; y < N; y++) o[i * N + y] = 10 ** ((strings[i].board[Math.min(y, strings[i].board.length - 1)][ear] + (this.sound?.level[i][y]?.[ear] ?? 0) + kin(i, y) + (this.sound ? curve(this.sound.along, this.sound.hz, this.pitch(i, y + 1)) : 0)) / 20); return o; };
  private retune() { this.nearL = this.near(0); this.nearR = this.near(1); }
  private nearL = this.near(0); private nearR = this.near(1);

  constructor(readonly sr: number) {
    this.fx = new GrandFX(sr);
    for (let i = 0; i < KEYS; i++) { const P = this.size(i); this.q.push(new Float64Array(P * WAYS)); this.p.push(new Float64Array(P * WAYS)); this.hq.push(new Float64Array(P)); this.hp.push(new Float64Array(P)); this.tone.push(new Float64Array(P).fill(1)); this.notes.push(this.fit(i)); }
    this.weight = new Float64Array(KEYS * room.modes.length);
    this.bc = Float64Array.from(room.modes, m => Math.exp(-m[1] / sr) * Math.cos(TAU * m[0] / sr)); this.bs = Float64Array.from(room.modes, m => Math.exp(-m[1] / sr) * Math.sin(TAU * m[0] / sr));
  }
  /** Swings below this are dropped. */ faint = FAINT; sound: Sound | null = null; space: Room | null = null; private toned: Float64Array | null = null;
  /** Become the piano of a recording, or the measured grand again. */
  setSound(s: Sound | null, made?: Made) { this.sound = s; this.fx.gain = s?.gain ?? 0; this.space = s ? new Room(s, this.sr, made) : null; this.faint = s ? FAINT * 15 : FAINT; if (this.heard) this.space?.split(this.heard.head.top); this.toned = s ? Float64Array.from({ length: room.modes.length * 2 }, (_, k) => 10 ** (curve(s.tone[k & 1], s.hz, room.modes[k >> 1][0]) / 20)) : null; this.voicing.hardness = s ? s.hard : GRAND.hardness; this.hush(); for (let i = 0; i < KEYS; i++) { const P = this.size(i); this.q[i] = new Float64Array(P * WAYS); this.p[i] = new Float64Array(P * WAYS); this.hq[i] = new Float64Array(P); this.hp[i] = new Float64Array(P); if (this.tone) this.tone[i] = new Float64Array(P).fill(1); this.notes[i] = this.fit(i); } this.retune(); }
  private size(i: number) { return this.natural(i) + (this.sound?.sums?.[i].length ?? 0); }
  /** How many overtones a string has of its own. After them come the sums: twice a swing the string is pulled longer, and that pull shakes the bridge at the sum of any two overtones. The recording says which of those are heard. */
  private natural(i: number) { const k = strings[i]; let P = 0; while (P < k.board.length && this.pitch(i, P + 1) < Math.min(this.sr * 0.46, 15000)) P++; return Math.max(1, P); }
  /** Overtones `a` and `n - a` added up: a little flatter than the string's own n-th, most of all the two in the middle. */
  sum(i: number, n: number, a = n >> 1) { return this.pitch(i, a) + this.pitch(i, n - a); }
  private pitch(i: number, n: number) { const k = strings[i], s = this.sound; return s ? n * k.f0 * 2 ** (s.cents[i] / 1200) * Math.sqrt(1 + k.B * 2 ** s.stiff[i] * n * n) : n * k.f0 * Math.sqrt(1 + k.B * n * n); }
  private fit(i: number): Note {
    const k = strings[i], P = this.size(i), own = this.natural(i), sr = this.sr, A = () => new Float64Array(P), W = () => new Float64Array(P * WAYS), m = k.n * k.mu * k.L / 2, h = 1 / (sr * SUB);
    const n: Note = { P, own, w: A(), hit: A(), kick: A(), ch: A(), sh: A(), gl: A(), gr: A(), c: W(), s: W(), share: W(), lv: W(), lu: W(), rv: W(), ru: W(), nl: A(), ml: A(), nr: A(), mr: A() };
    const drift = (0.35 + 2.2 * this.voicing.age) / (0.35 + 2.2 * GRAND.age) * (this.sound?.drift[i] ?? 1), beat = this.sound?.beat?.[i]; // how far the strings of a note have wandered apart, against the measured piano
    for (let j = 0; j < P; j++) {
      const sum = this.sound?.sums?.[i][j - own], near = sum ? Math.min(own, sum[0]) - 1 : j; // a sum behaves like the overtone it lies next to, but the hammer does not feel it
      const f = sum ? this.sum(i, sum[0], sum[4]) : this.pitch(i, j + 1) + (this.sound?.stray?.[i][j] ?? 0), w = TAU * f, x = Math.PI * (j + 1) * k.width; n.w[j] = w; const y = Math.sin(Math.PI * (j + 1) * k.beta); n.hit[j] = (y < 0 ? -1 : 1) * Math.sqrt(y * y + 0.0144) * (x ? Math.sin(x) / x : 1); // felt is wide and the string gives, so no partial is missed altogether
      n.kick[j] = (sum ? 0.4 : n.hit[j]) / (m * w); if (sum) n.hit[j] = 0; n.ch[j] = Math.cos(w * h); n.sh[j] = Math.sin(w * h);
      const lift = sum ? [sum[1], sum[2]] : this.sound?.level[i][j] ?? [0, 0]; const cap = this.sound ? under(this.sound.top, f) : 1; const base = sum ? [0, 0] : k.board[j]; n.gl[j] = 10 ** ((base[0] + lift[0]) / 20) * w * cap; n.gr[j] = 10 ** ((base[1] + lift[1]) / 20) * w * cap;
      // A note's strings pull on each other through the bridge, so every partial is three swings a little apart in pitch, each with its own fade and its own way to the two ears.
      const W = this.sound ? this.heardWays(i, j, near, sum?.[3]) : k.ways[j]; if (sum) { W[4] = (W[0] + W[2]) / 2; W[5] = RISE; for (const o of [6, 7, 12, 13]) W[o + 4] = -W[o] - W[o + 2]; } // it grows out of nothing, as the overtones it comes from have to swing first
      const mid = (W[0] + W[2] + W[4]) / 3; let all = 0; for (let y = 0; y < WAYS; y++) all += Math.hypot(W[6 + 2 * y], W[7 + 2 * y]) + Math.hypot(W[12 + 2 * y], W[13 + 2 * y]) || 1e-9;
      for (let y = 0; y < WAYS; y++) {
        const o = j * WAYS + y, g = w / sr + TAU * (mid + (W[2 * y] - mid) * drift * (beat?.[j] ?? 1)) / sr, r = Math.exp(-W[2 * y + 1] / sr), [a, b, c, d] = [W[6 + 2 * y], W[7 + 2 * y], W[12 + 2 * y], W[13 + 2 * y]];
        n.c[o] = r * Math.cos(g); n.s[o] = r * Math.sin(g); n.share[o] = sum ? 0 : (Math.hypot(a, b) + Math.hypot(c, d)) / all; n.lv[o] = a * n.gl[j]; n.lu[o] = -b * n.gl[j]; n.rv[o] = c * n.gr[j]; n.ru[o] = -d * n.gr[j]; n.nl[j] += n.lv[o]; n.ml[j] += n.lu[o]; n.nr[j] += n.rv[o]; n.mr[j] += n.ru[o];
      }
    }
    for (let y = 0; y < room.along; y++) { const o = i * room.along + y, f = this.pitch(i, y + 1), r = Math.exp(-(Math.min(...[1, 3, 5].map(x => k.ways[Math.min(y, k.ways.length - 1)][x])) * room.linger) / sr), g = TAU * f / sr; const on = f < (y < 4 ? sr * 0.45 : 6000); this.sc[o] = on ? r * Math.cos(g) : 0; this.ss[o] = on ? r * Math.sin(g) : 0; }
    const [lf, ld, lg] = room.long[i] ?? [0, 0, 0]; if (lg) { const r = Math.exp(-ld / sr), tone = this.sound ? 10 ** ((curve(this.sound.tone[0], this.sound.hz, lf) + curve(this.sound.tone[1], this.sound.hz, lf)) / 40) : 1; this.lc[i] = r * Math.cos(TAU * lf / sr); this.ls[i] = r * Math.sin(TAU * lf / sr); this.lg[i] = lg * tone; }
    this.due[i] = 0; return n;
  }
  /** A partial's three swings with the recording's fades, and its phase between the microphones. */
  private heardWays(i: number, j: number, near = j, fade = 0) {
    const W = [...strings[i].ways[near]], s = this.sound!, a = (s.quick[i][near] ?? 0) + fade, b = (s.slow[i][near] ?? 0) + fade;
    // Steel loses the more the faster it swings: on every record the overtones above 5.6 kHz fall by 10 dB a second at the very least. A swing that the bridge hardly feels would go on without end, whatever the fades say, and be heard as a whistle.
    const least = LOSS * (this.pitch(i, near + 1) / 5600) ** 2; for (let y = 0; y < WAYS; y++) { const w = Math.max(W[2 * y + 1], least), u = 1 / (1 + Math.exp(-(Math.log(w) - 1.4) * 2)); W[2 * y + 1] = Math.max(least, w * 2 ** (a * u + b * (1 - u))); }
    const to = s.phase[i][j]; if (to != null) { let x = 0, z = 0; const sum = (o: number) => { x = z = 0; for (let y = 0; y < WAYS; y++) { x += W[o + 2 * y]; z += W[o + 1 + 2 * y]; } return Math.atan2(z, x); }, turn = sum(6) - to - sum(12), c = Math.cos(turn), d = Math.sin(turn); for (let y = 0; y < WAYS; y++) { const p = W[12 + 2 * y], q = W[13 + 2 * y]; W[12 + 2 * y] = p * c - q * d; W[13 + 2 * y] = p * d + q * c; } }
    const by = s.turn?.[i][j], mix = s.mix?.[i][j]; if (by) for (const [e, x] of by.entries()) {
      const c = Math.cos(x), d = Math.sin(x), o = 6 + e * 6; let m = 0; for (let y = 0; y < WAYS; y++) { const k = o + 2 * y, p = W[k], q = W[k + 1]; m += Math.hypot(p, q); W[k] = p * c - q * d; W[k + 1] = p * d + q * c; }
      if (mix) { const [a, b, g, h] = mix.slice(e * 4, e * 4 + 4); W[o] += a * m; W[o + 1] += b * m; W[o + 2] -= (a + g) * m; W[o + 3] -= (b + h) * m; W[o + 4] += g * m; W[o + 5] += h * m; }
    }
    return W;
  }
  /** The performance being played, as its record holds it below a certain pitch: its notes are then heard from there, and from the strings only above. */
  heard: Heard | null = null; private below = new Int32Array(KEYS); private whole = true;
  setHeard(f: ArrayBuffer | null) { this.heard = f ? new Heard(f, this.sr) : null; this.heard?.seek(this.position); if (this.heard) { this.space?.split(this.heard.head.top); this.heard.slow = this.slow; } }
  /** How fast an overtone fades between one and three seconds after its blow, per second. */
  private slow = (i: number, j: number) => { const { P, c, s, share } = this.notes[i]; if (j >= P) return Infinity; let a = 0, b = 0; for (let o = j * WAYS; o < (j + 1) * WAYS; o++) { const r = 2 * this.sr * Math.log(Math.hypot(c[o], s[o])), x = share[o] ** 2; a += x * Math.exp(r); b += x * Math.exp(3 * r); } return a > 0 && b > 0 ? Math.log(a / b) / 4 : Infinity; };
  /** Only on the piano it was fitted with, left as it was recorded, and where the whole of it is listened to. */
  private get fitted() { const s = this.space; return !!this.heard && !!s && this.tapAt >= 2 && s.wet === 1 && this.voicing.hardness === this.sound!.hard && this.voicing.age === GRAND.age; }
  setVoicing(v: Partial<GrandVoicing>) { const age = this.voicing.age; Object.assign(this.voicing, v); if (this.voicing.age !== age) for (let i = 0; i < KEYS; i++) if (this.live[i]) this.due[i] = 1; else this.notes[i] = this.fit(i); }
  revoice() { for (let i = 0; i < KEYS; i++) this.notes[i] = this.fit(i); }
  setRig(r: Partial<GrandRig>) { this.fx.set(r); if (!this.clock) this.fx.jump(); }
  get tap() { return this.tapAt; } set tap(v: number) { if (this.tapAt < 2) this.space?.hush(); /* knocks nobody heard */ this.tapAt = v; }
  get pedal() { return this.pedalAt; }
  set pedal(v: number) {
    const was = this.pedalAt > 0.5, on = v > 0.5; this.pedalAt = v; if (was === on) return;
    if (!on) for (let i = 0; i < KEYS; i++) if (this.live[i] && !this.held[i]) this.landed[i] = this.clock;
    const [n, peak] = on ? room.pedal.down : room.pedal.up; this.thuds.push({ at: this.clock + Math.round(this.sr * 0.01), n: Math.round(this.sr * n), peak, foot: true });
    // The dampers let go one after another, each leaving its string stirred.
    this.presses++; for (let i = 0; i < KEYS; i++) this.tug[i] = on && !this.held[i] && i + LOW < UNDAMPED ? this.clock + this.sr * (0.012 + 0.05 * (0.5 + 0.5 * wobble(i + 97 * this.presses, 12))) : 0; this.tugs = on;
  }
  /** The pedal has two feet on it: the song's while it plays, and yours, which `foot` moves. It is as far down as the lower of them. While yours is down, notes no longer stop where the record's dampers fell. */
  foot(v: number) { if (v > 0.5 && this.mine <= 0.5) for (let i = 0; i < KEYS; i++) if (this.until[i] > this.clock) this.until[i] = -1; this.mine = v; this.pedal = Math.max(v, this.song); } private mine = 0; private song = 0;
  load(events: Ev[]) {
    const c = events.find(e => e.kind === 5), w = c?.curve; this.tape = w ? new Tape(w, c.v, this.sr) : null;
    // Notes are given at the moment they are heard. The strings have to be struck as much earlier as the tape then runs behind.
    const early = (t: number) => { const x = Math.min(w!.length - 1.001, Math.max(0, t / c!.v)), i = Math.floor(x); return Math.max(0, t - w![i] - (w![i + 1] - w![i]) * (x - i)); };
    this.events = w ? events.map(e => e.kind > 3 ? e : { ...e, t: early(e.t), ...(e.end === undefined ? {} : { end: early(e.end) }) }).sort((a, b) => a.t - b.t) : events; this.seek(0);
  }
  seek(t: number) { this.base = t; this.ran = 0; this.allOff(); let i = 0, down = 0, fade = 0; while (i < this.events.length && this.events[i].t < t) { if (this.events[i].kind === 2) down = this.events[i].v; else if (this.events[i].kind === 4) fade = this.events[i].v * 127; i++; } if (this.playing) this.fadeTo = this.fade = fade; this.song = this.playing ? down : 0; this.pedal = Math.max(this.mine, this.song); this.next = i; this.heard?.seek(t); }
  get position() { return this.base + this.ran * this.rate / this.sr; }
  setRate(r: number) { this.base = this.position; this.ran = 0; this.rate = r; }
  play(on: boolean) { if (this.playing !== on) this.space?.tape(on); this.playing = on; if (!on) { this.allOff(); this.heard?.damp(); } }
  allOff() { this.fadeTo = this.fade = 0; this.until.fill(-1); for (let i = 0; i < KEYS; i++) if (this.held[i]) this.up(i + LOW); this.song = 0; this.pedal = this.mine; }
  hush() { this.space?.hush(); this.heard?.quiet(); this.held.fill(0); this.song = 0; this.pedalAt = this.mine; for (let i = 0; i < KEYS; i++) { this.q[i].fill(0); this.p[i].fill(0); this.hq[i].fill(0); this.hp[i].fill(0); } this.contact.fill(0); this.live.fill(0); this.bq.fill(0); this.bp.fill(0); this.sq.fill(0); this.sp.fill(0); this.lq.fill(0); this.lp.fill(0); this.thuds = []; }

  down(key: number, v: number, lean = 0, until = -1, shape?: number[], scored = false, tap?: number[]) {
    const i = key - LOW; if (i < 0 || i >= KEYS) return; const quick = this.instant && !scored && !!this.space?.soft; this.quick[i] = quick ? 1 : 0; if (this.sound) { v = Math.min(127, Math.max(3, this.sound.touch[0] + (v * 127 - 64) * this.sound.touch[1])) / 127; this.space!.blow(i, v * 127, this.knock, quick, scored && !this.whole, tap); }
    if (this.contact[i]) this.release(i);
    if (this.live[i] && this.strikes[i]) this.calm[i] = CALM * this.sr; // a hammer landing on ringing strings stops some of what they were doing: within a few milliseconds, as all at once would be a click
    this.below[i] = scored && this.heard ? this.heard.head.cut[i] : 0; this.held[i] = 1; this.live[i] = 1; this.landed[i] = -1; this.until[i] = until; this.strikes[i]++; this.velocity[i] = v; this.force[i] = 0; this.struck[i] = this.time; this.top[i] = this.notes[i].P;
    // How the measured piano's tone at this strength differs from what the hammer alone gives: level, slope and bend over the overtones, dB. Sums grow faster than the note up to a hard blow (88 of 127), and from there on only along with it.
    const mix = between(v), touch = strings[i].touch, [c0, c1, c2] = [0, 1, 2].map(k => mix(touch.map(t => t[k]))), tone = this.tone[i], bite = this.bite(i), far = v * 127 - 64, over = !this.sound?.edges ? far : far > 24 ? 24 + (far - 24) * 0.1 : Math.max(-36, far); const own = this.notes[i].own, grow = this.sound?.grow ?? 0; for (let j = 0; j < tone.length; j++) { const x = Math.min(TILT, Math.log2((j < own ? j : this.sound!.sums![i][j - own][0] - 1) + 1)); tone[j] = 10 ** ((c0 + c1 * x + c2 * x * x + (j < own ? 0 : grow * Math.min(far, 24) - Math.max(0, far - 24) * 0.3)) / 20); if (bite) tone[j] *= 10 ** (curve(bite, this.sound!.hz, this.notes[i].w[j] / TAU) * over / 400); if (lean) tone[j] *= 10 ** (lean * Math.min(3.4, Math.max(-3.5, Math.log2(this.notes[i].w[j] / TAU / 700))) / 20); if (shape) tone[j] *= 10 ** (shaped(shape, this.notes[i].w[j] / TAU) / 20); }
    const K0 = room.modes.length, hard = (hammerSpeed(v) / 3) ** 0.6, bands = Array.from({ length: 12 }, (_, b) => hard * mix(room.knock.map((_, k) => this.weigh(i, b, k)))); for (let m = 0; m < K0; m++) this.weight[i * K0 + m] = bands[room.modes[m][5]];
    this.hq[i].fill(0); this.hp[i].fill(0); this.hx[i] = 0; this.hv[i] = hammerSpeed(v) * (1 + 0.02 * wobble(i * 131 + this.strikes[i], 9)); this.contact[i] = 1; this.apart[i] = 0; this.open[i] = 0; this.focus = i;
    const [at, n, peak] = room.press; this.thuds.push({ at: this.clock + Math.round(this.sr * at * (1.4 - v)), n: Math.round(this.sr * n), peak: peak * v ** 1.6 });
  }
  /** How much brighter this key gets on the recording as it is played harder. */
  private bite(i: number) { const s = this.sound, E = s?.edges; if (!E) return s?.edge; const x = Math.min(E.length - 1.0001, Math.max(0, (i + LOW - 36) / 12)), a = Math.floor(x); return E[a].map((y, k) => y + (E[a + 1][k] - y) * (x - a)); }
  up(key: number) {
    const i = key - LOW; if (i < 0 || i >= KEYS || !this.held[i]) return; this.held[i] = 0; if (this.pedalAt <= 0.5) this.landed[i] = this.clock;
    const [n, peak] = room.lift; this.thuds.push({ at: this.clock + Math.round(this.sr * 0.012), n: Math.round(this.sr * n), peak: peak * (0.5 + 0.5 * this.velocity[i]) });
  }
  /** The hammer has left: the blow becomes free swings of the unison strings. */
  private release(i: number) {
    const q = this.q[i], p = this.p[i], a = this.hq[i], b = this.hp[i], t = this.tone[i];
    if (this.calm[i] > 0) { const e = room.again ** (this.calm[i] / CALM / this.sr); for (let o = 0; o < q.length; o++) { q[o] *= e; p[o] *= e; } this.calm[i] = 0; } // only what was there before
    for (let j = 0; j < a.length; j++) for (let y = 0; y < WAYS; y++) { q[j * WAYS + y] += a[j] * t[j]; p[j * WAYS + y] += b[j] * t[j]; }
    a.fill(0); b.fill(0); this.contact[i] = 0;
  }
  /** Hammer on string, in quarter steps. Returns how many samples it took of the n asked for. */
  private strike(i: number, n: number) {
    const N = this.notes[i], k = strings[i], q = this.hq[i], p = this.hp[i], tone = this.tone[i], P = N.P, dt = 1 / (this.sr * SUB), K = k.hard * 2 ** (this.voicing.hardness * 1.6), M = k.mass * 1e-3, lose = data.loss, { hit, kick, ch, sh, nl, ml, nr, mr, w } = N; let hx = this.hx[i], hv = this.hv[i], x = 0;
    let heard = this.sound ? Math.min(1, Math.max(0, (92 - i - LOW) / 6)) : 1; const shut = heard, open = this.sr * SUB * 0.0015, mute = this.whole ? 0 : this.below[i]; // the top strings swing faster than the hammer pushes, and that slow push would be heard as a tap on wood
    for (; x < n && this.contact[i]; x++) {
      let l = 0, r = 0, sum = 0, total = 0, last = 0;
      for (let z = 0; z < SUB; z++) {
        let y = 0, u = 0; for (let j = 0; j < P; j++) { const a = q[j], b = p[j], c = a * ch[j] + b * sh[j], d = b * ch[j] - a * sh[j]; q[j] = c; p[j] = d; y += hit[j] * c; u += hit[j] * d * w[j]; }
        hx += hv * dt; const d = hx - y; this.push = last = 0;
        if (d > 0) { const F = K * Math.pow(d, k.p) * Math.max(0, 1 + lose * (hv - u)), g = F * dt; this.push = last = F; total += g; if (F > this.force[i]) this.force[i] = F; hv -= g / M; for (let j = 0; j < P; j++) p[j] += kick[j] * g; this.apart[i] = 0; } else this.apart[i]++;
      }
      for (let j = 0; j < P; j++) { const t = tone[j], u = (q[j] - kick[j] * last / w[j]) * t, v = p[j] * t; if (j >= mute) { l += v * nl[j] + u * ml[j]; r += v * nr[j] + u * mr[j]; } if (j < N.own) sum += v * w[j]; } // a string merely held aside by the hammer is silent
      if (shut < 1) heard = Math.max(this.open[i], shut + (1 - shut) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, this.apart[i] / open)))), this.open[i] = heard; // they come in while the hammer leaves: all at once would be a click
      this.L[x] += l * heard; this.R[x] += r * heard; this.mono[x] += sum; this.blow[x] = total;
      if (++this.contact[i] > this.sr * 0.02 || hv < 0 && this.apart[i] > this.sr * SUB * 0.0015) { this.hx[i] = hx; this.hv[i] = hv; this.release(i); x++; break; }
    }
    this.hx[i] = hx; this.hv[i] = hv; const K0 = room.modes.length; for (let m = 0; m < K0; m++) { const g = this.weight[i * K0 + m], a = m * BLOCK; for (let y = 0; y < x; y++) this.inner[a + y] += this.blow[y] * g; } const joltBy = this.weigh(i, 2) / this.weigh(39, 2); for (let y = 0; y < x; y++) this.jolt[y] += this.blow[y] * joltBy; this.boards = true; return x;
  }
  /** How much of a key's blow reaches the board resonances of one band: the bridge is stiffer towards the treble. */
  private weigh(i: number, band: number, strength = 3) { const t = room.knock[strength].map(r => r[band]), x = i / (KEYS - 1) * (t.length - 1), a = Math.min(t.length - 2, Math.floor(x)); return t[a] + (t[a + 1] - t[a]) * (x - a); }
  /** Free swings, added to both ears from sample a to b. Those far below hearing are dropped. */
  private ring(i: number, a: number, b: number) {
    const N = this.notes[i], q = this.q[i], p = this.p[i], { c, s, share, lv, lu, rv, ru, w } = N, { ram, pick, mono } = this, mute = this.whole ? 0 : this.below[i]; let hush = 1, n = 0, last = 0;
    const known = this.until[i] >= 0, since = i + LOW >= UNDAMPED ? -1 : known ? (this.clock + a - this.until[i]) / this.sr : this.landed[i] >= 0 && !this.held[i] && this.pedalAt <= 0.5 ? (this.clock + a - this.landed[i]) / this.sr : -1;
    const [D0, D1, tau, tilt] = this.sound?.dampers ?? (this.sound ? [room.damper[0] * this.sound.damper, room.damper[1] * this.sound.damper, room.damper[2], room.damper[3]] : room.damper), lean = since < 0 ? 0 : (1 + 1.6 * i / (UNDAMPED - LOW)) * (D1 + D0 * Math.exp(-since / tau)) / this.sr;
    let calm = 1; if (this.calm[i] > 0) { const x = Math.min(b - a, this.calm[i]); calm = room.again ** (x / CALM / this.sr / (b - a)); this.calm[i] -= x; }
    for (let j = 0, P = this.top[i]; j < P; j++) {
      hush = since >= 0 ? calm * Math.exp(-lean * (1 + tilt * j)) : calm; let any = false;
      for (let y = 0; y < WAYS; y++) {
        const o = j * WAYS + y, z = Math.abs(q[o]) + Math.abs(p[o]), l = lv[o], r = rv[o], l2 = lu[o], r2 = ru[o]; if (z === 0) continue; if (z * (Math.abs(l) + Math.abs(r) + Math.abs(l2) + Math.abs(r2)) < this.faint) { q[o] = p[o] = 0; continue; }
        const k = SEAT + (n >> 2) * ROW + (n & 3); pick[n++] = o; ram[k] = q[o]; ram[k + 4] = p[o]; ram[k + 8] = c[o] * hush; ram[k + 12] = s[o] * hush; ram[k + 16] = l; ram[k + 20] = r; ram[k + 24] = share[o] * w[j]; ram[k + 28] = l2; ram[k + 32] = r2; any = true; if (j < mute) ram[k + 16] = ram[k + 20] = ram[k + 28] = ram[k + 32] = 0;
      }
      if (any) last = j + 1;
    }
    if (n) {
      let e = n; for (; e & 15; e++) { const k = SEAT + (e >> 2) * ROW + (e & 3); for (let y = 0; y < ROW; y += 4) ram[k + y] = 0; }
      ram.fill(0, 256 + a, 256 + b); this.wasm.ring(SEAT * 4, (SEAT + (e >> 2) * ROW) * 4, a * 4, b * 4); for (let x = a; x < b; x++) mono[x] += ram[256 + x];
      for (let k = 0; k < n; k++) { const o = pick[k], y = SEAT + (k >> 2) * ROW + (k & 3); q[o] = ram[y]; p[o] = ram[y + 4]; }
    }
    if (this.contact[i]) return; this.top[i] = last; if (!last) { this.live[i] = 0; if (this.due[i]) this.notes[i] = this.fit(i); }
  }
  private wasm = swing(); private ram = new Float32Array(this.wasm.memory.buffer); private pick = new Int32Array(1024);

  render(L: Float32Array, R: Float32Array, n = L.length) {
    for (let at = 0; at < n;) {
      let m = Math.min(BLOCK, n - at);
      if (this.playing) {
        for (; this.next < this.events.length && this.events[this.next].t <= this.position + 1e-9; this.next++) { const e = this.events[this.next]; if (e.kind === 1) this.down(e.key, e.v, e.lean, e.end === undefined || this.mine > 0.5 ? -1 : this.clock + Math.max(0, e.end - e.t) * this.sr / this.rate, e.shape, true, e.tap); else if (e.kind === 0) this.up(e.key); else if (e.kind === 2) { this.song = e.v; this.pedal = Math.max(this.mine, e.v); } else if (e.kind === 4) this.fadeTo = e.v * 127; }
        if (this.next < this.events.length) m = Math.max(1, Math.min(m, Math.ceil((this.events[this.next].t - this.position) * this.sr / this.rate - 1e-6)));
        this.ran += m;
      }
      const from = this.from = this.position - (this.playing ? m * this.rate / this.sr : 0); this.chunk(L, R, at, m); this.tape?.run(L, R, at, m, from, this.rate / this.sr, this.playing); if (this.whole) this.fading(L, R, at, m); at += m;
    }
  }
  private from = 0;
  /** The record being faded. What was fitted to it has faded already. */
  private fading(L: Float32Array, R: Float32Array, at: number, n: number) { if (!this.fade && !this.fadeTo) return; const k = 1 - Math.exp(-8 / this.sr); for (let x = at; x < at + n; x++) { this.fade += (this.fadeTo - this.fade) * k; const g = 10 ** (this.fade / 20); L[x] *= g; R[x] *= g; } }
  private chunk(outL: Float32Array, outR: Float32Array, at: number, n: number) {
    const { L, R, inner, brush, bridge } = this, sr = this.sr; this.whole = !this.fitted; L.fill(0, 0, n); R.fill(0, 0, n); brush.fill(0, 0, n); bridge.fill(0, 0, n); this.ram.fill(0, 0, 256); this.push = 0;
    const own = this.space && this.tapAt >= 2 ? this.now : null; let some = false; if (own) for (let i = 0; i < KEYS; i++) if (this.quick[i] && this.live[i]) some = true;
    if (own && some) { own[0].fill(0, 0, n); own[1].fill(0, 0, n); this.L = own[0]; this.R = own[1]; this.strings(n, 1); this.L = L; this.R = R; const { ram } = this; for (let x = 0; x < n; x++) { own[0][x] += ram[x]; own[1][x] += ram[128 + x]; } ram.fill(0, 0, 256); }
    this.strings(n, some ? 0 : -1);
    // Keys, pedal and dampers: short pushes on the board.
    if (this.thuds.length) { for (const t of this.thuds) for (let x = Math.max(0, t.at - this.clock), e = Math.min(n, t.at + t.n - this.clock); x < e; x++) { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; const y = Math.sin(Math.PI * (this.clock + x - t.at + 0.5) / t.n); brush[x] += t.peak * (t.foot ? this.extras.pedal : this.extras.keys) * y * (1 + 0.5 * (this.seed / 2147483648 - 1)) / sr; this.boards = true; } this.thuds = this.thuds.filter(t => t.at + t.n > this.clock + n); }
    if (this.boards) {
      let loud = 0; const amount = this.sound ? 0 : this.knock, mech = this.noise / 0.35;
      for (let k = 0; k < room.modes.length; k++) { const c = this.bc[k], s = this.bs[k], m = room.modes[k], T = this.toned, gl = m[2] * (T ? T[k * 2] : 1), gr = m[3] * (T ? T[k * 2 + 1] : 1), gb = m[4]; let u = this.bq[k], v = this.bp[k]; for (let x = 0; x < n; x++) { const z = u * c + v * s; v = v * c - u * s + inner[k * BLOCK + x] * amount + brush[x] * mech * gb; u = z; L[x] += u * gl; R[x] += u * gr; } this.bq[k] = u; this.bp[k] = v; inner.fill(0, k * BLOCK, k * BLOCK + n); loud += Math.abs(u) + Math.abs(v); }
      if (loud < 1e-9) { this.bq.fill(0); this.bp.fill(0); this.boards = false; }
    }
    // The bridge passes low notes on to other strings far more easily than high ones.
    const kj = 1 - Math.exp(-TAU * 150 / sr); let y3 = this.soft3; for (let x = 0; x < n; x++) { y3 += (this.jolt[x] - y3) * kj; bridge[x] += y3 * room.jolt; } this.soft3 = Math.abs(y3) < 1e-20 ? 0 : y3; this.jolt.fill(0, 0, n);
    this.sympathy(n); { const { ram } = this; for (let x = 0; x < n; x++) { L[x] += ram[x]; R[x] += ram[128 + x]; } }
    // Microphones hear nothing below the lowest note.
    const w0 = Math.tan(Math.PI * 24 / sr), h0 = 1 / (1 + Math.SQRT2 * w0 + w0 * w0), h1 = 2 * (w0 * w0 - 1) * h0, h2 = (1 - Math.SQRT2 * w0 + w0 * w0) * h0, m = this.low;
    for (const [e, y] of (own && some ? [L, R, ...own] : [L, R]).entries()) { let a = m[e * 2], b = m[e * 2 + 1]; for (let x = 0; x < n; x++) { const i = y[x], o = i * h0 + a; a = -2 * i * h0 - h1 * o + b; b = i * h0 - h2 * o; y[x] = o; } m[e * 2] = Math.abs(a) < 1e-20 ? 0 : a; m[e * 2 + 1] = Math.abs(b) < 1e-20 ? 0 : b; }
    const f = this.fx;
    if (this.space && this.tapAt >= 2) { this.space.run(L, R, outL, outR, at, n, some ? own : null); if (!this.whole) { this.fading(outL, outR, at, n); const h = this.heard!, x = this.extras; h.strike = x.thump * this.knock; h.haze = x.grain * this.space.noise; h.run(outL, outR, at, n, this.from, this.rate / sr, this.playing); } this.bend(outL, outR, at, n); f.after(outL, outR, at, n); } else if (this.tapAt >= 2) f.run(L, R, outL, outR, at, n); else { f.idle(n); for (let x = 0; x < n; x++) { outL[at + x] = L[x]; outR[at + x] = R[x]; } }
    this.clock += n; this.time = this.clock / sr;
  }
  private warm = [0, 0];
  /** Tape driven hard rounds off the tips of a loud chord, and its tones start to mix. The fitted notes are already as loud as they came off the tape, so what it takes off over 20 ms is given back: only the mixing is left. */
  private bend(outL: Float32Array, outR: Float32Array, at: number, n: number) {
    const a = 2 * (this.sound?.tape ?? 0) * this.extras.warm; if (!a) return;
    const k = 1 - Math.exp(-50 / this.sr);
    for (const [e, y] of [outL, outR].entries()) { let v = this.warm[e]; for (let x = at; x < at + n; x++) { const p = y[x] * y[x]; v += (p - v) * k; y[x] *= Math.sqrt((1 + 1.5 * a * v) / (1 + a * p)); } this.warm[e] = v < 1e-20 ? 0 : v; }
  }
  /** The struck strings: those that skip the bloom (1), the others (0) or all (-1). */
  private strings(n: number, quick: number) {
    const { L, R, mono, bridge, sr } = this;
    for (let i = 0; i < KEYS; i++) if (this.live[i] && (quick < 0 || this.quick[i] === quick)) {
      mono.fill(0, 0, n); this.ring(i, 0, n); if (this.contact[i]) { const m = this.strike(i, n); if (m < n) this.ring(i, m, n); }
      const g = this.lg[i];
      if (g) { let u = this.lq[i], v = this.lp[i], M = this.lm[i]; const c = this.lc[i], s = this.ls[i], k = 1 - Math.exp(-TAU * 200 / sr); for (let x = 0; x < n; x++) { const e = mono[x] * mono[x]; M += (e - M) * k; const z = u * c + v * s; v = v * c - u * s + (e - M) * g; u = z; L[x] += u; R[x] += u * 0.8; } this.lq[i] = Math.abs(u) < 1e-20 ? 0 : u; this.lp[i] = v; this.lm[i] = M; }
      const z = this.stiff[i]; for (let x = 0; x < n; x++) bridge[x] += mono[x] * z;
    }
  }
  /** Undamped strings that nobody struck, shaken through the bridge. */
  private sympathy(n: number) {
    const N = room.along, top = this.whole ? 0 : this.heard!.head.top, free = this.pedalAt > 0.5, { bridge, sq, sp, sc, ss } = this; const out = room.back * this.extras.ring;
    if (this.tugs) { let left = false; for (let i = 0; i < KEYS; i++) if (this.tug[i]) { if (this.tug[i] >= this.clock + n) { left = true; continue; } this.tug[i] = 0; if (!this.live[i]) for (let y = 0; y < N; y++) { const f = this.pitch(i, y + 1); sp[i * N + y] += room.pedal.stir * this.extras.pedal * this.noise / 0.35 * wobble(i * N + y + 31 * this.presses, 14) / (1 + (f / 90) ** 3.5); } } this.tugs = left; }
    const fade = Math.exp(-60 / this.sr), { nearL, nearR, ram, pick, give } = this; let m = 0;
    for (let i = 0; i < KEYS; i++) {
      const open = (free || this.held[i] === 1 || i + LOW >= UNDAMPED) && !this.live[i], e = open ? 1 : fade, by = this.live[i] ? 0.5 : 1;
      for (let A = i * N, end = A + N; A < end; A += 4) {
        if (!ss[A]) break; if (!open) { let z = 0; for (let y = A; y < A + 4; y++) z += Math.abs(sq[y]) + Math.abs(sp[y]); if (z < 1e-9) { if (z) for (let y = A; y < A + 4; y++) sq[y] = sp[y] = 0; continue; } }
        const k = SEAT + m * ROW; pick[m++] = A; for (let y = 0; y < 4; y++) { const o = A + y; ram[k + y] = sq[o] * by; ram[k + 4 + y] = sp[o] * by; ram[k + 8 + y] = sc[o] * e; ram[k + 12 + y] = ss[o] * e; ram[k + 16 + y] = nearL[o] * out; ram[k + 20 + y] = nearR[o] * out; if (top && this.pitch(i, y + A - i * N + 1) < top) ram[k + 16 + y] = ram[k + 20 + y] = 0; ram[k + 24 + y] = open ? give[o] : 0; }
      }
    }
    if (!m) return; let e = m; for (; e & 3; e++) ram.fill(0, SEAT + e * ROW, SEAT + e * ROW + ROW); for (let x = 0; x < n; x++) ram[384 + x] = bridge[x]; this.wasm.along(SEAT * 4, (SEAT + e * ROW) * 4, 0, n * 4);
    for (let j = 0; j < m; j++) { const A = pick[j], k = SEAT + j * ROW; for (let y = 0; y < 4; y++) { sq[A + y] = ram[k + y]; sp[A + y] = ram[k + 4 + y]; } }
  }
  /** How strongly the bridge shakes each partial of a string nobody struck: by its pitch, one number an octave from 60 Hz up, and by how light the string is. */
  private give = (() => { const N = room.along, o = new Float64Array(KEYS * N), G = room.give; for (let i = 0; i < KEYS; i++) for (let y = 0; y < N; y++) { const x = Math.min(G.length - 1.001, Math.max(0, Math.log2(this.pitch(i, y + 1) / 60))), k = Math.floor(x); o[i * N + y] = G[k] * (G[k + 1] / G[k]) ** (x - k) * this.light[i] * (i + LOW >= UNDAMPED ? room.top : 1); } return o; })();
  /** The first eight partials of every string as position and velocity in metres, then seconds since each blow. */
  state(out: Float32Array, at = 0) {
    const Q = KEYS * MODES; out.fill(0, at, at + Q * 2);
    for (let i = 0; i < KEYS; i++) {
      if (this.live[i]) { const q = this.q[i], p = this.p[i], a = this.hq[i], b = this.hp[i], N = this.notes[i]; for (let m = 0; m < Math.min(MODES, N.P); m++) { let u = a[m], v = b[m]; for (let y = 0; y < WAYS; y++) { const s = N.share[m * WAYS + y]; u += q[m * WAYS + y] * s; v += p[m * WAYS + y] * s; } out[at + i * MODES + m] = u; out[at + Q + i * MODES + m] = v; } }
      else for (let m = 0; m < Math.min(MODES, room.along); m++) { const w = 1 / (TAU * this.pitch(i, m + 1)); out[at + i * MODES + m] = this.sq[i * room.along + m] * w; out[at + Q + i * MODES + m] = this.sp[i * room.along + m] * w; }
      out[at + Q * 2 + i] = this.time - this.struck[i];
    }
  }
  /** Where the hammer that struck last is, metres above the resting string. */
  hammerAt(i: number) { return this.hx[i]; }
  amp(i: number) { let e = 0; for (let j = 0; j < Math.min(3, this.notes[i].P) * WAYS; j++) e += Math.hypot(this.q[i][j], this.p[i][j]); return e + Math.hypot(this.hq[i][0], this.hp[i][0]); }
}
