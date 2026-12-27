// The whole instrument as one sample-accurate object. It runs unchanged in the
// AudioWorklet, in the WAV export worker and in the tests.
// Two instruments share it. INSTRUMENT=reed, set when a page is bundled or in the environment, picks the
// electrostatic reed piano; anything else is the tine piano.
import scale from '../model/scale.json'; import reedScale from '../model/reeds.json'; import tineSetup from '../model/setup.json'; import reedSetup from '../model/setup-reed.json'; import pedals from '../model/pedal.json';
import actions from '../model/action.json';
import { FX, type Rig } from './fx.ts'; import { Chain, type KeySound } from '../match/keys.ts'; import type { Made, Room } from '../match/room.ts';

export const REED = process.env.INSTRUMENT === 'reed', STRING = false as boolean; // the grand piano has its own engine, see tools/build.ts
export const LOW = REED ? 33 : 28, KEYS = REED ? 64 : 73, MODES = 8, BAR = 5; // Tine and tone bar move as one structure. Four modes live mostly in the wire, one is its sideways swing, and from BAR on three live mostly in the bar
export type TineSpec = (typeof scale)[number];
export const reeds = reedScale;
/** A reed has four upright modes and a sideways one. It is screwed to a heavy casting, so it has no tone bar and those slots stay silent. */
const asTine = (r: (typeof reedScale)[number]): TineSpec => { const eight = (a: number[], side: number, none: number) => [...a, side, none, none, none]; return { ...scale[0], midi: r.midi, f0: r.f0, L: r.L, chart: r.L, spring: 0, springMass: 0, strike: r.strike, front: 0, grommet: 0, f: eight(r.f, r.f[0] * 0.9 * r.width / r.thick[1], 1), mass: eight(r.mass, r.mass[0], 1), hit: eight(r.hit, r.hit[0], 0), rubber: Array(8).fill(0), push: eight(r.push, 0, 0), inTine: Array(8).fill(1), shape: [...r.shape, r.shape[0], ...Array(3).fill(r.shape[0].map(() => 0))], bar: Array(8).fill(r.shape[0].map(() => 0)) }; };
/** How each note is set up and what its parts really do. See src/model/setup.json for the tine piano and setup-reed.json for the reed piano. */
const setup = REED ? reedSetup : tineSetup;
type Setup = (typeof tineSetup.notes)[number];
const setupOf = (i: number): Setup => setup.notes[i] as Setup;
/** The solved tone generators, with the pitches their upper modes and bars turned out to have. */
const asMeasured = (t: TineSpec, i: number): TineSpec => { const n = setupOf(i), set = (a: number[], v: Record<number, number>) => a.map((x, j) => v[j] ?? x); return { ...t, f: set(t.f, { 1: n.bell * t.f0, 2: n.third * t.f0, 3: n.fourth * t.f0, 5: REED ? t.f[5] : n.bar }), hit: set(t.hit, { 1: t.hit[1] * n.bellHit, 2: t.hit[2] * n.thirdHit, 3: t.hit[3] * n.fourthHit }) }; };
export const tines: TineSpec[] = (REED ? reedScale.map(asTine) : scale).map(asMeasured);
/** Height in mm, gap as a factor, hammer hardness, and how far the instrument has drifted since it was last serviced. */
export type Voicing = { offset: number; gap: number; hardness: number; age: number };
export const FACTORY: Voicing = { offset: 0, gap: 1, hardness: 0, age: 0.3 };
/** kind 0 key up, 1 key down, 2 pedal, 3 pitch bend of a recorded sound, where v is cents over 127, 4 the player's hand on its volume, dB over 127. Time in seconds. */
export type Ev = { t: number; kind: 0 | 1 | 2 | 3 | 4 | 5; key: number; v: number; lean?: number; end?: number; shape?: number[]; curve?: number[] }; // kind 5, lean, end, shape and curve are the grand's, see there

/** Hammer tip zones from the service manual, in 73-key numbering. For reeds, the five blanks they are cut from. */
export const zoneOf = (midi: number) => { if (REED) return reedScale[midi - LOW]?.blank ?? 0; const k = midi - 20; return k <= 30 ? 0 : k <= 40 ? 1 : k <= 50 ? 2 : k <= 64 ? 3 : 4; };
/** How the push of the tip grows with its squeeze. Rubber is nearly even, about the power of one and a half that a ball pressed on a plate has: then every overtone comes out as strong as in the recordings
 *  at every loudness at once. The thick soft tips of the low notes stiffen more. DENT is a middling squeeze in metres. Reeds are struck by maple covered in felt. */
const STIFF = REED ? [3e5, 1.4e6, 5e6, 4e7, 2e8] : [9e5, 4e6, 1.5e7, 7e7, 2.6e8], POWER = REED ? [2.9, 2.9, 2.8, 2.7, 2.6] : [2.1, 1.95, 1.6, 1.45, 1.4], DENT = REED ? [7e-4, 6e-4, 4.5e-4, 3e-4, 2e-4] : [7.2e-4, 5.2e-4, 3.3e-4, 2e-4, 1.2e-4], HAMMER = REED ? 0.003 : 0.0065;
/** Felt and rubber give back less than they take: the share of the push that depends on speed, seconds per metre. */
const SOFT = REED ? 0.35 : 0.5;
/** How much of the bar's rocking the pickup hears. It hangs on the same harp and follows the rest. */
export const hears = (i: number) => REED ? 0.4 : setupOf(i).rock;

const wobble = (k: number, s: number) => { const x = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
/** Speed of the hammer as it lands, m/s, fitted to how far recorded notes swing. */
const SPEED = setup.speed, HOW = [0, 12, 25, 38, 50, 62, 74, 86, 98, 110, 120, 127];
/** Metres per second for a key pressed this hard, before each key's own touch. */
const pace = (v: number) => { const x = Math.min(127, Math.max(0, v * 127)); let k = 1; while (k < 11 && HOW[k] < x) k++; return SPEED[k - 1] + (SPEED[k] - SPEED[k - 1]) * (x - HOW[k - 1]) / (HOW[k] - HOW[k - 1]); };
export const strikeSpeed = (i: number, v: number) => setupOf(i).blow * Math.pow(pace(v), setupOf(i).touch);
/** How each pickup is set, in metres: height above the middle of the pole or slot, and the gap. Both wander further as the piano ages. */
export const setting = (i: number, age = FACTORY.age) => {
  const a = age * 1.5;
  if (REED) return { offset: (reedSetup.notes[i].height + 0.06 * wobble(i, 1) * a) * 1e-3, gap: reedSetup.notes[i].gap * 1e-3 * (1 + 0.07 * wobble(i, 2) * a) };
  return { offset: (setupOf(i).height + 0.12 * wobble(i, 1) * a) * 1e-3, gap: Math.max(0.45, tineSetup.gap + 0.12 * wobble(i, 2) * a) * 1e-3 };
};
/** How far each note has drifted out of tune, in cents. */
export const drift = (i: number, age: number) => 5 * age * wobble(i, 8);

/** How the flux falls off with distance from the pole: a sum of powers 1, 2, 3, 4 and 6 of gap over distance. Found by working backwards from recorded notes, where at every
 *  loudness and moment one swing has to explain every harmonic. One curve and one gap fit the whole keyboard. EDGE only sets the scale. */
const POLE = [0.846, 0.376, -0.027, -0.404, 0.21], EDGE = 5e-4;
/** What a reed's pickup is made of, per note: how far the reed rises until it fills its slot, how far it stays there, how far it takes to leave again, all in metres, how much the way out
 *  counts against the way in, how much rounder those last two corners are, and a slow slant from the plate reaching further on one side. SLANT is its width. */
const PLATE = REED ? reedSetup.notes.map(n => [n.plate[0] * 1e-3, n.plate[1] * 1e-3, n.plate[2] * 1e-3, n.plate[3], n.plate[4], n.plate[5]]) : [], SLANT = REED ? reedSetup.slant * 1e-3 : 1;
/** Height at which a reed sits in the middle of its slot, in metres. Reeds rest a little below it. High reeds never swing far enough to show where their slot ends, so there it is at most 0.8 mm up. */
export const middle = (i: number) => REED ? Math.min(PLATE[i][0] + PLATE[i][1] / 2, reedSetup.notes[i].height * 1e-3 + 8e-4) : 0;
/** What the pickup reads for a tip at height u and sideways offset w (metres).
 *  Tine: flux. The voltage only hears how this changes.
 *  Reed: capacitance. The reed's edges pass the edges of its slot one after another, and `gap` is how much that rounds every corner. */
export function flux(u: number, w: number, gap: number, i = 24, plate = PLATE, pole = POLE) {
  if (REED) { const [a, b, c, back, far, slant] = plate[i], g = gap * gap, h = g * far * far, y = u - a, z = y - b, v = z - c; return 0.5 * ((Math.sqrt(u * u + g) - Math.sqrt(y * y + g)) / a - back * (Math.sqrt(z * z + h) - Math.sqrt(v * v + h)) / c) + slant * u / Math.sqrt(u * u + SLANT * SLANT); }
  const [P1, P2, P3, P4, P6] = pole, r = gap / Math.sqrt(gap * gap + u * u + 0.35 * w * w); return EDGE / gap * r * (P1 + r * (P2 + r * (P3 + r * (P4 + r * r * P6))));
}

/** Lost per swing in the steel and in the rubber grommets. */
const STEEL = 0.004, ROCKING = 0.03;
/** Drag that grows with the swing, per metre: a wide swing dies faster than a small one. It follows the square of the speed, as air does. */
const drag = (i: number) => setupOf(i).drag * 2.356; // three quarters of pi, as the square is averaged over a swing
/** Decay rates per second for each mode. The note's own decay follows from how much of it reaches the rubber; the wire's upper modes are fitted to a 1977 Stage 73. */
export function losses(i: number) {
  if (REED) { const n = setupOf(i), a = n.fade * (1 + 0.12 * wobble(i, 3)); return [a, n.bellFade, n.thirdFade, n.fourthFade, a * 1.6, 1, 1, 1]; }
  const t = tines[i], n = setupOf(i), a = n.fade * (1 + 0.12 * wobble(i, 3)), rocks = (j: number) => Math.PI * t.f[j] * (STEEL + ROCKING * t.rubber[j]) * n.barsFade;
  return [a, n.bellFade, n.thirdFade, n.fourthFade, a * 1.35, n.barFade, rocks(6), rocks(7)];
}

/** The frame the pickups are bolted to: resonances that every key's blow sets ringing, found between the partials of the recordings (Hz, decay per second, how much the pickups feel).
 *  The first fifteen are its body, the rest the short bright knock of the hammer. */
const HARP = setup.frame;
/** What a microphone over the open lid hears of the wood, keys, hammers and felts: resonances fitted to recordings of the mechanism alone (Hz, decay per second, level). */
const ACTION = actions[REED ? 'reed' : 'tine'];
/** All of them together: Hz, decay per second, how much the pickups feel, how much the room hears. */
export const FRAME = [...HARP.map(r => [r[0], r[1], r[2], 0]), ...ACTION.room.map(r => [r[0], r[1], 0, r[2]])];
const AIR = 20, BODY = 15, BLOCK = 256;
/** Moving mass of the harp's rails, or of the cast reed bar, in kilograms, an estimate. It decides how much one tone generator shakes the others. */
const RAILS = REED ? 3 : 2.8;
/** Above this many hertz the tine piano's rails and rubber pass on less and less, each way. Set by a second piano recorded with the pedal down and up: its low neighbours
 *  ring 25 to 45 dB under the note, its high ones 50 to 90. */
const SHY = 170;
/** How much faster than a struck note a reed fades that only the pedal or its neighbours have stirred, per second. */
const IDLE = REED ? 1.27 : 0;
/** The share of a tone bar's push that gets past its own rubber. Next to nothing: played with the pedal down, low tines tuned near a struck key's bar stay as quiet in the recordings as all others. */
const PAST = REED ? 1 : 0.015;
const through = (f: number) => REED ? 1 : 1 / (1 + (f / SHY) ** 3);
/** Overall level of the knock through the pickups. */
const FELT = REED ? 0.5 : 1;
/** What the coils pick up from being shaken themselves, as much as a pickup whose flux changed this steeply per metre. */
const MICROPHONY = REED ? 0 : setup.microphony;
/** `way` 0 is a knock that reaches the pickups, 1 one that only the room hears, 2 a brush of felt that only the room hears, 3 one that reaches the pickups.
 *  Felt is soft, so its brush loses treble: `soft` is how far each sample moves towards the noise, `was` where it is. */
type Thud = { at: number; n: number; peak: number; key: number; way: number; soft?: number; was?: number };

/** How loud each reed's pickup is. The tines need none: they are as even as their set-up makes them. */
const trim: number[] = REED ? reedSetup.notes.map(n => n.level) : [];
/** The coil's resonance with its cable, and the preamp's tone, as analogue sections: a cut below (Hz, Q), a shelf (Hz, gain), a bell (Hz, Q, gain), two resonant corners above (Hz, Q each),
 *  the level, and another bell. */
/** Radians per swing and per metre of swing, for one cent. */
const FLAT = Math.LN2 / 1200 * 1e3;
/** Every other pickup is wound or magnetised the other way round, so hum and shaking that reach all of them cancel. */
const way = (i: number) => REED || i % 2 ? 1 : -1;
const COIL: number[] = REED ? new Array(15).fill(0) : tineSetup.coil;
/** Corner of the reed bar's own capacitance against the preamp's input, and then the preamp's. */
const CORNER = REED ? reedSetup.corner : [15000, 15000];
/** A blow is over when the hammer has left, or after this long. */
const LONGEST = REED ? 0.03 : 0.014;

/** What is left of the damper's hold on the smallest swings, and the share of the swing it lands on at which it has lost half. */
const GRIPS = REED ? 0.0179 : 0.0069, SLIPS = REED ? 0.102 : 0.272;

/** What the pedal alone does. As it goes down the felts let go one after another, and each tine, which its felt held a little to one side, is left ringing.
 *  As it comes up they land again, each with a small knock that dies in the felt. Per note: how far the tine is left swinging and how far the landing moves it, in micrometres. */
const PEDAL = pedals[REED ? 'reed' : 'tine'], PLUCK = PEDAL.leave.map(x => x * 1e-6), LAND = PEDAL.land.map(x => x * 1e-6);
/** How fast the felt quiets a tine that hardly moves, per second. */
const settles = (i: number) => PEDAL.settle[0] + (PEDAL.settle[1] - PEDAL.settle[0]) * i / (KEYS - 1);

const DEC = (() => { // half-band decimator
  const n = 47, h = new Float64Array(n); let s = 0;
  for (let i = 0; i < n; i++) { const x = i - 23, w = 0.42 + 0.5 * Math.cos(Math.PI * x / 24) + 0.08 * Math.cos(2 * Math.PI * x / 24); h[i] = (x ? Math.sin(Math.PI * x * 0.46) / (Math.PI * x) : 0.46) * w; s += h[i]; }
  return h.map(x => x / s);
})();

export class Engine {
  time = 0; focus = 40;
  voicing: Voicing = { ...FACTORY };
  /** Keys and felt heard through the air, and the hammer's knock through the pickups (1 matches the recordings). */
  noise = 0.35; knock = 1;
  fx: FX;
  sound: KeySound | null = null; space: Room | null = null; private chain: Chain | null = null; private ear = [new Float64Array(BLOCK), new Float32Array(BLOCK), new Float32Array(BLOCK)] as const;
  /** The pickups' shape: the measured one, or the recorded piano's. */
  private plate = PLATE; private pole = POLE;
  /** Become the piano of a recording, or the measured one again. */
  setSound(s: KeySound | null, made?: Made) { this.hush(); this.sound = s; this.fx.gain = s?.gain ?? 0; this.chain = s ? new Chain(s, this.sr, made) : null; this.space = this.chain?.room ?? null; this.voicing.offset = s ? s.offset : FACTORY.offset; this.voicing.gap = s ? s.gap : FACTORY.gap; this.voicing.hardness = s ? s.hard : FACTORY.hardness; const f = s?.plate; this.plate = f ? PLATE.map(p => p.map((x, j) => x * f[j])) : PLATE; this.pole = s?.pole ? POLE.map((x, j) => x + (j ? s.pole![j - 1] : 0)) : POLE; if (this.chain) this.chain.bends = this.events.some(e => e.kind === 3); this.revoice(); }
  /** Vibrato of a recorded sound, cents. */
  set vibrato(v: number) { if (this.chain) this.chain.vibrato = v; }
  held = new Uint8Array(KEYS);
  live = new Uint8Array(KEYS);
  strikes = new Uint32Array(KEYS); velocity = new Float32Array(KEYS);
  /** Peak contact force of the latest strike, newtons. */
  force = new Float32Array(KEYS);
  /** Contact force right now, for traces. */
  push = 0;
  q = new Float64Array(KEYS * MODES); p = new Float64Array(KEYS * MODES);
  private c = new Float64Array(KEYS * MODES); private s = new Float64Array(KEYS * MODES);
  private c4 = new Float64Array(KEYS * MODES); private s4 = new Float64Array(KEYS * MODES);
  private kick = new Float64Array(KEYS * MODES); private side = new Float64Array(KEYS); private turn = new Float64Array(KEYS * MODES); private worn = 0; private due = new Uint8Array(KEYS);
  private last = new Float64Array(KEYS); private lift = new Float64Array(KEYS);
  private hx = new Float64Array(KEYS); private hv = new Float64Array(KEYS); private contact = new Int32Array(KEYS);
  private felt = new Float64Array(MODES);
  /** Swing of each tine as the damper lands. Felt grips a wide swing well and a tiny one hardly at all, so a real note drops 40 dB at once and then lingers. */
  private grip = new Float64Array(KEYS); private drag = new Float64Array(KEYS); private bend = new Float64Array(KEYS); private hears = Float64Array.from({ length: KEYS }, (_, i) => hears(i));
  /** How strongly the ringing pickups feel the frame at each step, over what they feel at rest: a swinging tine passes through steeper and flatter field. */
  private steep = new Float64Array(BLOCK * 2); private steepWas = 0;
  private shaking = new Uint8Array(KEYS);
  /** Tines nobody struck, undamped by the pedal or a held key: the rails pass them a little of everything else that moves. */
  private hq = new Float64Array(KEYS); private hp = new Float64Array(KEYS); private hc = new Float64Array(KEYS); private hs = new Float64Array(KEYS); private hk = new Float64Array(KEYS); private hw = new Float64Array(KEYS); private give = new Float64Array(KEYS * MODES); private rail = new Float64Array(BLOCK); private open = false; private stirred = false;
  /** When the felt next leaves or lands on each tine, on this engine's clock, and whether the pedal has them all off. */
  private tug = new Float64Array(KEYS); private tugs = false; private freed = false; private presses = 0;
  /** When each key was last struck, on this engine's clock. */
  struck = new Float64Array(KEYS).fill(-1e3); private clock = 0;
  // Height, gap and knock glide to their settings: the value at the start of a block and its change per step.
  private now = [0, 1, 1]; private by = [0, 0, 0]; private gliding = false; private slope = 0; private slopeBy = 0;
  private off = new Float64Array(KEYS); private gap = new Float64Array(KEYS); private gain = new Float64Array(KEYS);
  private frame = new Float64Array(FRAME.length * 2); private fc = new Float64Array(FRAME.length); private fs = new Float64Array(FRAME.length); private into = new Float64Array(FRAME.length * BLOCK); private weight = new Float64Array(FRAME.length * KEYS); private force1 = new Float64Array(BLOCK + 1); private thuds: Thud[] = []; private rattle = 0; private air = new Float64Array(BLOCK); private shove = new Float64Array(BLOCK); private place = new Float64Array(BLOCK);
  private listen = 3; private wantTap = 3; private duck = 1; private pedalAt = 0;
  private events: Ev[] = []; private next = 0; private base = 0; private ran = 0; private rate = 1; playing = false;
  private hist = new Float64Array(47 * 2); private hi = 0;
  private lp = [0, 0, 0, 0]; private seed = 1;
  private over: number; private k1: number; private k2: number;
  /** The coil and preamp of the tine piano: six sections of five numbers and two memories. */
  private tone = new Float64Array(6 * 7);

  constructor(readonly sr: number) {
    this.over = sr * 2;
    this.fx = new FX(sr);
    [this.k1, this.k2] = CORNER.map(f => 1 - Math.exp(-2 * Math.PI * f / this.over));
    if (!REED) this.wind();
    for (let i = 0; i < KEYS; i++) FRAME.forEach((_, k) => { this.weight[k * KEYS + i] = k >= AIR ? (REED ? 0 : 1) : k < BODY ? setupOf(i).knock : setupOf(i).click; });
    FRAME.forEach(([f, d], k) => { const a = 2 * Math.PI * f / sr, e = Math.exp(-d / sr); this.fc[k] = e * Math.cos(a); this.fs[k] = e * Math.sin(a); });
    for (let m = 0; m < MODES; m++) this.felt[m] = (REED ? [404, 96.5, 193, 289, 485, 32.4, 64.7, 64.7] : [857, 379, 757, 1136, 1029, 9.4, 18.8, 18.8])[m];
    this.revoice();
  }

  private wind() {
    const t = COIL, two = (j: number, f: number, q: number, hp: number, bp: number, lp: number) => { const k = Math.tan(Math.PI * f / this.over); put(j, hp + bp * k / q + lp * k * k, 2 * (lp * k * k - hp), hp - bp * k / q + lp * k * k, 1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k); };
    const put = (j: number, b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) => this.tone.set([b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0], j * 7);
    two(0, t[0], t[1], 1, 0, 0); two(1, t[4], t[5], 1, t[6], 1); two(2, t[7], t[8], 0, 0, 1); two(3, t[9], t[10], 0, 0, 1); two(5, t[12], t[13], 1, t[14], 1);
    const k = Math.tan(Math.PI * t[2] / this.over); put(4, t[11] * (1 + k * t[3]), t[11] * (k * t[3] - 1), 0, 1 + k, k - 1, 0);
  }
  /** Everything that belongs to one key: its rotation per step for each mode, its pickup and its level. */
  private fit(i: number) {
    const t = tines[i], loss = losses(i), sr = this.sr, age = this.voicing.age, cents = 2 ** ((drift(i, age) + (this.sound?.cents[i] ?? 0)) / 1200), quick = 2 ** (this.sound?.fade[i] ?? 0), s = setting(i, age);
    for (let m = 0; m < MODES; m++) {
      const o = i * MODES + m, f = t.f[m] * cents, quiet = f > sr * 0.45 ? 0 : 1, w = 2 * Math.PI * f;
      const a = w / this.over, r = Math.exp(-loss[m] * quick / this.over), a4 = a / 4, r4 = Math.exp(-loss[m] * quick / (this.over * 4));
      this.c[o] = r * Math.cos(a); this.s[o] = r * Math.sin(a); this.c4[o] = r4 * Math.cos(a4); this.s4[o] = r4 * Math.sin(a4); this.turn[o] = w;
      this.kick[o] = quiet * t.hit[m] / (t.mass[m] * w);
      // The grommets push on the rails, and above a few hertz those move like a free mass.
      this.give[o] = m === 4 ? 0 : -quiet * (m > 4 ? PAST : 1) * t.push[m] / (RAILS * w ** 2) * through(t.f[m]);
    }
    const w = this.turn[i * MODES], e = Math.exp(-(loss[0] + IDLE) / sr); this.hc[i] = e * Math.cos(w / sr); this.hs[i] = e * Math.sin(w / sr); this.hk[i] = t.push[0] / (t.mass[0] * w * sr) * through(t.f[0]); this.hw[i] = w; this.side[i] = this.kick[i * MODES + 4];
    this.drag[i] = drag(i) * (this.sound?.drag ?? 1) / this.over; this.bend[i] = setupOf(i).flat * FLAT * w / this.over; this.off[i] = s.offset + (this.sound?.shift?.[i] ?? 0) * 1e-3; this.gap[i] = s.gap * (this.sound?.gaps?.[i] ?? 1); this.gain[i] = way(i) * 10 ** ((this.sound?.level[i] ?? 0) / 20) * (trim[i] ?? 1) * 10 ** (age * 2.5 * wobble(i, 7) / 20); this.due[i] = 0;
  }
  revoice() { for (let i = 0; i < KEYS; i++) this.fit(i); this.worn = this.voicing.age; this.settle(); }
  private quiet() { for (let i = 0; i < KEYS; i++) if (this.live[i]) return false; return true; }
  /** Put the gliding controls straight on their settings. */
  private settle() { this.now = [this.voicing.offset * 1e-3, this.voicing.gap, this.knock]; this.by = [0, 0, 0]; this.gliding = false; this.slope = this.rest(); this.slopeBy = 0; }
  setVoicing(v: Partial<Voicing>) {
    Object.assign(this.voicing, v);
    if (this.voicing.age !== this.worn) { this.worn = this.voicing.age; for (let i = 0; i < KEYS; i++) if (this.live[i]) this.due[i] = 1; else this.fit(i); this.gliding = true; } // a ringing key waits until it is quiet
    if (this.quiet()) this.settle();
  }
  /** How strongly all the pickups together feel the frame move. Every other tine pickup is turned round, so they nearly cancel and leave mostly the coils' own microphony. */
  private rest() { let s = MICROPHONY; const [o, g] = this.now, d = 2e-5; for (let i = 0; i < KEYS; i++) s += (flux(this.off[i] + o + d, 0, this.gap[i] * g, i, this.plate, this.pole) - flux(this.off[i] + o - d, 0, this.gap[i] * g, i, this.plate, this.pole)) / (2 * d) * this.gain[i]; return s; }
  /** Move the voicing a little closer to its setting over the next n steps, with no jumps. */
  private glide(n: number) {
    if (!this.gliding && this.now[0] === this.voicing.offset * 1e-3 && this.now[1] === this.voicing.gap && this.now[2] === this.knock) return;
    const to = [this.voicing.offset * 1e-3, this.voicing.gap, this.knock], tiny = [1e-8, 1e-5, 1e-4], k = 1 - Math.exp(-n / (this.over * 0.03)); this.gliding = false;
    for (let j = 0; j < 3; j++) { const d = to[j] - this.now[j], m = Math.abs(d) < tiny[j] ? d : d * k; this.by[j] = m / n; if (m) this.gliding = true; }
    if (this.gliding) { const a = this.slope, w = this.now; this.now = w.map((x, j) => x + this.by[j] * n); this.slope = this.rest(); this.now = w; this.slopeBy = (this.slope - a) / n; this.slope = a; } else this.slopeBy = 0;
  }
  /** Where the signal is taken from. Changing it dips the sound for a moment instead of cutting. */
  get tap() { return this.wantTap; }
  set tap(v: number) { this.wantTap = v; if (this.quiet()) this.listen = v; }
  get pedal() { return this.pedalAt; }
  set pedal(v: number) { const d = v - this.pedalAt; this.pedalAt = v; if (d < 0) for (let i = 0; i < KEYS; i++) if (this.live[i] && !this.held[i]) this.grip[i] = this.mode(i, 0); const down = v > 0.6; if (down === this.freed) return; this.freed = down;
    const [n, peak, ...when] = down ? PEDAL.down : PEDAL.up; this.thuds.push({ at: this.clock + Math.round(this.sr * when[2]), n: Math.round(this.sr * n), peak, key: 34, way: 0 });
    { const [at, n, peak, hz] = PEDAL.brush[down ? 0 : 1]; this.hear(at, n, peak, 3, hz); }
    ACTION.tread[down ? 0 : 1].forEach(([at, n, peak, hz], j) => this.hear(at, n, peak * (1 + 0.2 * wobble(this.presses, 13 + j)), j === 2 ? 2 : 1, hz));
    for (let i = 0; i < KEYS; i++) if (!this.held[i]) { this.tug[i] = this.clock + 1 + Math.round(this.sr * (when[0] + when[1] * (0.5 + 0.5 * wobble(i + 97 * this.presses, 12)))); this.tugs = true; } this.presses++; }
  /** Whoever sits at a real piano works the pedal themselves: from then on the song's own is left alone, until null gives it back. */
  foot(v: number | null) { const was = this.own; this.own = v !== null; if (v !== null) { this.pedal = v; return; } if (!was) return; let down = 0; for (let i = 0; i < this.next; i++) if (this.events[i].kind === 2) down = this.events[i].v; this.pedal = this.playing ? down : 0; } private own = false;
  setRig(r: Partial<Rig>) { this.fx.set(r); if (!this.clock) this.fx.jump(); }

  /** Load a performance. Playback time is separate from the audio clock. */
  load(events: Ev[]) { this.events = events; if (this.chain) this.chain.bends = events.some(e => e.kind === 3); this.seek(0); }
  seek(t: number) {
    this.base = t; this.ran = 0; this.allOff();
    let i = 0, down = 0;
    while (i < this.events.length && this.events[i].t < t) { if (this.events[i].kind === 2) down = this.events[i].v; i++; }
    if (!this.own) this.pedal = this.playing ? down : 0;
    this.next = i;
  }
  /** Counted in whole samples, so events land identically whatever the block size. */
  get position() { return this.base + this.ran * this.rate / this.sr; }
  setRate(r: number) { this.base = this.position; this.ran = 0; this.rate = r; }
  play(on: boolean) { if (this.playing !== on) this.space?.tape(on); this.playing = on; if (!on) this.allOff(); }
  allOff() { this.held.fill(0); if (!this.own) this.pedal = 0; if (this.chain) this.chain.bend = this.chain.swell = 0; }
  /** Silence everything at once, for a hard stop. */
  hush() { this.allOff(); this.q.fill(0); this.p.fill(0); this.hq.fill(0); this.hp.fill(0); this.frame.fill(0); this.thuds = []; this.rattle = 0; this.live.fill(0); this.shaking.fill(0); this.contact.fill(0); this.tug.fill(0); this.tugs = false; }

  down(key: number, v: number) {
    const i = key - LOW; if (i < 0 || i >= KEYS) return;
    let more = 1; // a player on a record goes softer and harder than the measured strengths
    if (this.sound) { const x = Math.min(150, Math.max(0.3, this.sound.touch[0] + (v * 127 - 64) * this.sound.touch[1] + (this.sound.force?.[i] ?? 0))); more = x < 3 ? x / 3 : x > 127 ? (x / 127) ** 2 : 1; v = Math.min(127, Math.max(3, x)) / 127; this.space!.blow(i, x, this.knock); }
    if (!this.live[i]) { const o = i * MODES; this.q[o] = this.hq[i]; this.p[o] = this.hp[i]; this.hq[i] = this.hp[i] = 0; this.last[i] = flux(this.off[i] + this.now[0] + this.q[o], 0, this.gap[i] * this.now[1], i, this.plate, this.pole); }
    this.held[i] = 1; this.live[i] = 1; this.grip[i] = this.lift[i] = 0; this.strikes[i]++; this.velocity[i] = v; this.force[i] = 0; this.struck[i] = this.time;
    // No two blows of a real hammer are quite the same.
    const again = i * 131 + this.strikes[i]; this.hv[i] = strikeSpeed(i, v) * more * (1 + 0.025 * wobble(again, 9)); this.kick[i * MODES + 4] = this.side[i] * (0.07 + 0.05 * wobble(i, 5) + 0.04 * wobble(again, 10));
    let y = 0; for (let m = 0; m < MODES; m++) if (m !== 4) y += tines[i].hit[m] * this.q[i * MODES + m];
    this.hx[i] = Math.min(0, y); this.contact[i] = 1; this.shaking[i] = 1; this.focus = i;
    // The key lands on its felt just after the hammer lands on the tine.
    this.thuds.push({ at: this.clock + Math.round(this.sr * (0.003 + 0.012 * (1 - v))), n: Math.round(this.sr * (0.0035 + 0.0035 * (1 - v))), peak: 5 + 38 * v * v, key: i, way: 0 });
    const [at, n, peak, power, lean] = ACTION.press; this.hear(at * (1.5 - v), n, peak * v ** power * Math.exp(-2 * lean * i / (KEYS - 1)), 1);
  }
  up(key: number) {
    const i = key - LOW; if (i < 0 || i >= KEYS || !this.held[i]) return;
    this.held[i] = 0; if (this.pedal < 0.5) this.grip[i] = this.mode(i, 0); const [when, long, hard, sway, soon] = ACTION.felt; // the felt landing shakes the harp and moves the tine a little
    if (this.pedal <= 0.6) { this.thuds.push({ at: this.clock + Math.round(this.sr * when), n: Math.round(this.sr * long), peak: hard, key: 34, way: 0 }); if (sway) { this.tug[i] = this.clock + 1 + Math.round(this.sr * soon); this.tugs = true; } }
    // The key comes up against its rail, and its damper lands a moment later. Louder after a harder blow.
    const [n, peak, least, power, at, share, lean] = ACTION.lift, F = peak * (least + (1 - least) * this.velocity[i] ** power) * Math.exp(-2 * lean * i / (KEYS - 1)); this.hear(0.0005, n, F, 1); this.hear(at, n * 1.6, F * share, 1);
  }
  /** A sound of the mechanism, `at` seconds from now and `n` seconds long. */
  private hear(at: number, n: number, peak: number, way: number, hz = 0) { this.thuds.push({ at: this.clock + Math.round(this.sr * at), n: Math.max(2, Math.round(this.sr * n)), peak: way > 1 ? peak * Math.sqrt(this.sr / 44100) : peak, key: 34, way, soft: hz ? 1 - Math.exp(-2 * Math.PI * hz / this.sr) : 1, was: 0 }); }

  /** One struck tine, n oversampled steps, added into the bus. The hammer is integrated in quarter steps. */
  private strike(i: number, bus: Float64Array, n: number) {
    const { q, p, c4, s4, kick, turn } = this, o = i * MODES, t = tines[i], zone = zoneOf(i + LOW), P = POWER[zone], K = STIFF[zone] * setupOf(i).hard * DENT[zone] ** (1.8 - P) * 2 ** (this.voicing.hardness * 1.6), dt = 1 / (this.over * 4);
    let x = 0, end = 0; const f1 = this.force1;
    for (; x < n && this.contact[i]; x++) {
      let push = 0;
      for (let k = 0; k < 4; k++) {
        let y = 0, u = 0;
        for (let m = 0; m < MODES; m++) {
          const a = q[o + m], b = p[o + m], c = c4[o + m], s = s4[o + m];
          q[o + m] = a * c + b * s; p[o + m] = b * c - a * s; if (m !== 4) { y += t.hit[m] * q[o + m]; u += t.hit[m] * turn[o + m] * p[o + m]; }
        }
        this.hx[i] += this.hv[i] * dt;
        const d = this.hx[i] - y; this.push = 0;
        if (d > 0) {
          const F = K * Math.pow(d, P) * Math.max(0, 1 + SOFT * (this.hv[i] - u)); this.push = F; push += F * dt; if (F > this.force[i]) this.force[i] = F;
          this.hv[i] -= F / HAMMER * dt;
          for (let m = 0; m < MODES; m++) p[o + m] += kick[o + m] * F * dt;
        }
      }
      // The blow also reaches the frame. The tone bar needs no help: every mode it shares with the tine was just struck.
      if (push) { f1[x >> 1] += push; end = (x >> 1) + 1; }
      if (++this.contact[i] > this.over * LONGEST || (this.hv[i] < 0 && this.hx[i] < -0.004)) this.contact[i] = 0;
      this.ring(i, bus, x, x + 1, false);
    }
    if (end) { this.rattle = 1; for (let k = 0; k < FRAME.length; k++) { const w = this.weight[k * KEYS + i], a = k * BLOCK; for (let y = 0; y < end; y++) this.into[a + y] += f1[y] * w; } f1.fill(0, 0, end); }
    if (x < n) this.ring(i, bus, x, n, true);
  }
  /** Free vibration, damper and pickup. */
  private ring(i: number, bus: Float64Array, from: number, to: number, turn: boolean) {
    const { q, p, c, s, give, rail } = this, o = i * MODES, t = tines[i];
    let q0 = q[o], q1 = q[o + 1], q2 = q[o + 2], q3 = q[o + 3], q4 = q[o + 4], q5 = q[o + 5], q6 = q[o + 6], q7 = q[o + 7], p0 = p[o], p1 = p[o + 1], p2 = p[o + 2], p3 = p[o + 3], p4 = p[o + 4], p5 = p[o + 5], p6 = p[o + 6], p7 = p[o + 7];
    let c0 = c[o], s0 = s[o]; const c1 = c[o + 1], c2 = c[o + 2], c3 = c[o + 3], c4 = c[o + 4], c5 = c[o + 5], c6 = c[o + 6], c7 = c[o + 7], s1 = s[o + 1], s2 = s[o + 2], s3 = s[o + 3], s4 = s[o + 4], s5 = s[o + 5], s6 = s[o + 6], s7 = s[o + 7];
    const high = Math.abs(q2) + Math.abs(p2) + Math.abs(q3) + Math.abs(p3) > 1e-9, shake = this.shaking[i] === 1, open = this.open, g0 = give[o], g5 = give[o + 5], g6 = give[o + 6], g7 = give[o + 7];
    const target = this.held[i] ? 0 : Math.max(0, 1 - this.pedal * 1.6), k = 1 / this.over, F = this.felt, glide = this.gliding;
    let off = this.off[i] + this.now[0] + this.by[0] * from, g1 = this.gap[i] * (this.now[1] + this.by[1] * from), gg = g1 * g1, kn = (this.now[2] + this.by[2] * from) * this.hears[i];
    const gain = this.gain[i], out = gain * this.over * 2.4e-4, bare = this.listen === 0;
    // A wide swing meets more of the magnet's pull and runs a little flat.
    if (turn && this.bend[i]) { const w = this.bend[i] * Math.hypot(q0, p0), a = c0; c0 = a + s0 * w; s0 -= a * w; }
    const steep = this.steep, level = REED || glide ? 0 : this.slopeAt(i, from), drag = this.drag[i], grip = this.grip[i];
    const v0 = t.f0 * 0.05 * Math.sqrt(Math.abs(gain)), v1 = v0 * t.f[1] / t.f0, v2 = v0 * t.f[2] / t.f0;
    const [pa, pb, pc, back, fa, slant] = REED ? this.plate[i] : [1, 1, 1, 0, 1, 0], far = fa * fa, [P1, P2, P3, P4, P6] = this.pole;
    let lift = this.lift[i], last = this.last[i], z = 0;
    for (let x = from; x < to; x++) {
      if (glide) { // moving the tine is not vibration, so take the flux it had a moment ago in the new position
        off += this.by[0]; g1 = this.gap[i] * (this.now[1] + this.by[1] * (x + 1)); gg = g1 * g1; kn += this.by[2] * this.hears[i];
        last = flux(q0 + q1 + q2 + q3 + (q5 + q6 + q7) * kn + off, q4, Math.sqrt(gg), i, this.plate, this.pole);
      }
      if (turn) {
        z = q0 * c0 + p0 * s0; p0 = p0 * c0 - q0 * s0; q0 = z; p0 -= drag * Math.abs(p0) * p0;
        z = q1 * c1 + p1 * s1; p1 = p1 * c1 - q1 * s1; q1 = z;
        z = q4 * c4 + p4 * s4; p4 = p4 * c4 - q4 * s4; q4 = z;
        if (high) { z = q2 * c2 + p2 * s2; p2 = p2 * c2 - q2 * s2; q2 = z; z = q3 * c3 + p3 * s3; p3 = p3 * c3 - q3 * s3; q3 = z; }
        if (shake) { z = q5 * c5 + p5 * s5; p5 = p5 * c5 - q5 * s5; q5 = z; z = q6 * c6 + p6 * s6; p6 = p6 * c6 - q6 * s6; q6 = z; z = q7 * c7 + p7 * s7; p7 = p7 * c7 - q7 * s7; q7 = z; }
      }
      lift += (target - lift) * 0.0016;
      if (lift > 1e-4) {
        const a = Math.abs(q0) + Math.abs(p0), d = lift * k * (grip ? GRIPS + (1 - GRIPS) * a / (a + SLIPS * grip) : 1); z = 1 - d * F[0]; q0 *= z; p0 *= z; z = 1 - d * F[1]; q1 *= z; p1 *= z; z = 1 - d * F[4]; q4 *= z; p4 *= z;
        if (high) { z = 1 - d * F[2]; q2 *= z; p2 *= z; z = 1 - d * F[3]; q3 *= z; p3 *= z; }
        if (shake) { z = 1 - d * F[5]; q5 *= z; p5 *= z; z = 1 - d * F[6]; q6 *= z; p6 *= z; q7 *= z; p7 *= z; }
      }
      if (open && x & 1) rail[x >> 1] += g0 * q0 + g5 * q5 + g6 * q6 + g7 * q7;
      // flux(), inlined
      const u = q0 + q1 + q2 + q3 + (q5 + q6 + q7) * kn + off; let f: number;
      if (REED) { const y = u - pa, z = y - pb, v = z - pc, h = gg * far; f = 0.5 * ((Math.sqrt(u * u + gg) - Math.sqrt(y * y + gg)) / pa - back * (Math.sqrt(z * z + h) - Math.sqrt(v * v + h)) / pc) + slant * u / Math.sqrt(u * u + SLANT * SLANT); }
      else { const d = 1 / (gg + u * u + 0.35 * q4 * q4), r = g1 * Math.sqrt(d), r2 = r * r, e = EDGE / g1 * r; f = e * (P1 + r * (P2 + r * (P3 + r * (P4 + r2 * P6)))); steep[x] -= gain * (e * u * d * (P1 + r * (2 * P2 + r * (3 * P3 + r * (4 * P4 + 6 * r2 * P6)))) + (glide ? this.slopeAt(i, x + 1) : level)); }
      const e = (f - last) * out; last = f;
      bus[x] += bare ? p0 * v0 + p1 * v1 + p2 * v2 : e;
    }
    this.lift[i] = lift; this.last[i] = last;
    q[o] = q0; q[o + 1] = q1; q[o + 2] = q2; q[o + 3] = q3; q[o + 4] = q4; q[o + 5] = q5; q[o + 6] = q6; q[o + 7] = q7; p[o] = p0; p[o + 1] = p1; p[o + 2] = p2; p[o + 3] = p3; p[o + 4] = p4; p[o + 5] = p5; p[o + 6] = p6; p[o + 7] = p7;
  }
  private slopeAt(i: number, end: number) { const o = this.off[i] + this.now[0] + this.by[0] * end, g = this.gap[i] * (this.now[1] + this.by[1] * end), d = 2e-5; return (flux(o + d, 0, g, i, this.plate, this.pole) - flux(o - d, 0, g, i, this.plate, this.pole)) / (2 * d); }
  /** Tines that were never struck, shaken through the rails. Their swing is far too small to leave the straight part of the flux curve. */
  private sympathy(bus: Float64Array, n: number) {
    const { hq, hp, rail } = this, bare = this.listen === 0; this.stirred = false;
    let later = false;
    for (let i = 0; i < KEYS; i++) {
      let nudge = -1; const by = (this.freed ? PLUCK[i] : LAND[i]) * (1 + 0.15 * wobble(i + 97 * this.presses, 11));
      if (this.tug[i]) { if (this.tug[i] < this.clock + n) { nudge = Math.max(0, this.tug[i] - this.clock); this.tug[i] = 0; } else later = true; }
      if (this.live[i]) { if (nudge >= 0) this.p[i * MODES] += by * (this.freed ? 1 : ACTION.felt[3]); continue; }
      const free = this.held[i] === 1 || this.pedal > 0.6; let u = hq[i], v = hp[i];
      if (nudge < 0 && !(free && this.open) && Math.abs(u) + Math.abs(v) < 1e-10) { hq[i] = hp[i] = 0; continue; }
      const felt = free ? 1 : 1 - settles(i) / this.sr, c = this.hc[i] * felt, s = this.hs[i] * felt, k = this.hk[i], g = Math.sqrt(Math.abs(this.gain[i])), a = bare ? tines[i].f0 * 0.05 * g : this.slopeAt(i, 0) * this.hw[i] * this.gain[i] * 2.4e-4, b = bare || !this.gliding ? 0 : (this.slopeAt(i, n * 2) * this.hw[i] * this.gain[i] * 2.4e-4 - a) / n;
      for (let x = 0; x < n; x++) { if (x === nudge) u += by; const z = u * c + v * s; v = v * c - u * s + rail[x] * k; u = z; const e = v * (a + b * x); bus[x * 2] += e; bus[x * 2 + 1] += e; }
      hq[i] = u; hp[i] = v; this.stirred = true;
    }
    this.tugs = later; rail.fill(0, 0, n);
  }

  private bus = new Float64Array(BLOCK * 2);
  render(L: Float32Array, R: Float32Array, n = L.length) {
    for (let at = 0; at < n;) {
      let m = Math.min(BLOCK, n - at);
      if (this.playing) {
        for (; this.next < this.events.length && this.events[this.next].t <= this.position + 1e-9; this.next++) {
          const e = this.events[this.next];
          if (e.kind === 1) this.down(e.key, e.v); else if (e.kind === 0) this.up(e.key); else if (e.kind === 2) { if (!this.own) this.pedal = e.v; } else if (this.chain) this.chain[e.kind === 3 ? 'bend' : 'swell'] = e.v * 127;
        }
        // Stop the block exactly where the next event falls.
        if (this.next < this.events.length) m = Math.max(1, Math.min(m, Math.ceil((this.events[this.next].t - this.position) * this.sr / this.rate - 1e-6)));
        this.ran += m;
      }
      this.chunk(L, R, at, m); at += m;
    }
  }
  private chunk(L: Float32Array, R: Float32Array, at: number, n: number) {
    const { hist, bus, into, frame, air, steep, shove, place } = this, stages = this.listen >= 2, sr = this.sr, B = FRAME.length;
    bus.fill(0, 0, n * 2); steep.fill(0, 0, n * 2); this.glide(n * 2); this.open = this.pedal > 0.6; for (let i = 0; i < KEYS && !this.open; i++) if (this.held[i] && !this.live[i]) this.open = true;
    for (let i = 0; i < KEYS; i++) if (this.live[i]) { if (this.contact[i]) this.strike(i, bus, n * 2); else this.ring(i, bus, 0, n * 2, true); }
    if (this.open || this.stirred || this.tugs) this.sympathy(bus, n);
    // Keys landing on felt, as short pushes on the frame.
    if (this.thuds.length) {
      for (const t of this.thuds) for (let x = Math.max(0, t.at - this.clock), e = Math.min(n, t.at + t.n - this.clock); x < e; x++) {
        let f = t.peak * Math.sin(Math.PI * (this.clock + x - t.at + 0.5) / t.n) / sr; this.rattle = 1;
        if (t.way > 1) { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; f *= t.was = t.was! + (this.seed / 2147483648 - 1 - t.was!) * t.soft!; }
        if (t.way % 3) for (let k = AIR; k < B; k++) into[k * BLOCK + x] += f; else for (let k = 0; k < AIR; k++) into[k * BLOCK + x] += f * this.weight[k * KEYS + t.key] * (k ? 1 : 2.5);
      }
      this.thuds = this.thuds.filter(t => t.at + t.n > this.clock + n);
    }
    // The frame: every pickup feels it a little, and the room hears it.
    let loud = 0; for (let k = 0; k < B * 2; k++) loud += Math.abs(frame[k]);
    air.fill(0, 0, n); shove.fill(0, 0, n); place.fill(0, 0, n);
    if (loud > 1e-9 || this.rattle) {
      for (let k = 0; k < B; k++) {
        const c = this.fc[k], s = this.fs[k], a = k * BLOCK, pick = FRAME[k][2] * 0.02 * 2.4e-4, room = FRAME[k][3], still = pick * sr / (Math.PI * FRAME[k][0]); let u = frame[k * 2], v = frame[k * 2 + 1];
        for (let x = 0; x < n; x++) { const z = u * c + v * s; v = v * c - u * s + into[a + x]; u = z; air[x] += v * room; if (pick) { shove[x] += v * pick; place[x] += u * still; } }
        frame[k * 2] = u; frame[k * 2 + 1] = v; into.fill(0, a, a + n);
      }
      for (let x = 0; x < n; x++) {
        const kn = (this.now[2] + this.by[2] * x * 2) * FELT * (this.sound?.wood ?? 1), rest = this.slope + this.slopeBy * x * 2;
        for (let j = x * 2; j < x * 2 + 2; j++) { bus[j] += kn * (shove[x] * (rest + steep[j]) + place[x] * (steep[j] - this.steepWas)); this.steepWas = steep[j]; }
      }
      this.rattle = 0;
    } else this.steepWas = steep[n * 2 - 1];
    const wood = 0.4 * (this.sound?.wood ?? 1), swap = this.wantTap !== this.listen, fade = 1 / (sr * 0.008);
    for (let x = 0; x < n; x++) {
      for (let k = 0; k < 2; k++) {
        const l = this.lp, T = this.tone; let z = bus[x * 2 + k];
        if (REED) { l[0] += (z - l[0]) * this.k1; l[1] += (l[0] - l[1]) * this.k2; z = l[1]; }
        else for (let j = 0; j < 42; j += 7) { const y = T[j] * z + T[j + 5]; T[j + 5] = T[j + 1] * z - T[j + 3] * y + T[j + 6]; T[j + 6] = T[j + 2] * z - T[j + 4] * y; z = y; }
        hist[this.hi] = hist[this.hi + 47] = stages && !this.chain ? this.fx.drive(z) : z; this.hi = (this.hi + 1) % 47;
      }
      let y = 0; const base = this.hi; for (let j = 0; j < 23; j++) y += DEC[j] * (hist[base + j] + hist[base + 46 - j]); y += DEC[23] * hist[base + 23];
      this.duck = swap ? Math.max(0, this.duck - fade) : Math.min(1, this.duck + fade);
      this.quietly += (this.noise - this.quietly) * 0.0008; const room = air[x] * this.quietly;
      if (this.chain && this.listen >= 3) { this.ear[0][x] = y + room * wood; this.ear[1][x] = this.duck; continue; }
      if (this.listen >= 3) this.fx.run(y, room, L, R, at + x);
      else { this.fx.step(); L[at + x] = R[at + x] = Math.tanh((y + room * 0.4) * 2.4 * this.fx.volume); }
      if (this.duck < 1) { const d = this.duck * this.duck * (3 - 2 * this.duck); L[at + x] *= d; R[at + x] *= d; }
    }
    if (this.chain && this.listen >= 3) { const [x, d] = this.ear, dip = d.slice(0, n); this.chain.run(x, L, R, at, n); this.fx.after(L, R, at, n); for (let k = 0; k < n; k++) if (dip[k] < 1) { const e = dip[k] * dip[k] * (3 - 2 * dip[k]); L[at + k] *= e; R[at + k] *= e; } }
    if (swap && this.duck === 0) this.listen = this.wantTap;
    for (let j = 0; j < 3; j++) { this.now[j] += this.by[j] * n * 2; this.by[j] = 0; } this.slope += this.slopeBy * n * 2; this.slopeBy = 0;
    this.clock += n; this.time = this.clock / sr;
    for (let i = 0; i < KEYS; i++) if (this.live[i] && !this.contact[i]) {
      const o = i * MODES; if (this.shaking[i]) { let e = 0; for (let m = o + BAR; m < o + MODES; m++) e += Math.abs(this.q[m]) + Math.abs(this.p[m]); if (e < 2e-9) { this.shaking[i] = 0; for (let m = o + BAR; m < o + MODES; m++) this.q[m] = this.p[m] = 0; } }
      // Put tines to sleep once they are inaudible.
      if (this.amp(i) < Math.max(2e-8 * (1 + 40 * i / (KEYS - 1)), this.held[i] || this.pedal > 0.6 ? 0 : 2e-4 * this.grip[i]) && !this.shaking[i]) { this.live[i] = 0; for (let m = o; m < o + MODES; m++) this.q[m] = this.p[m] = 0; if (this.due[i]) this.fit(i); }
    }
  }
  private quietly = 0.35;
  /** Every mode's position and velocity, so the page can draw the motion at any speed. */
  state(out: Float32Array, at = 0) {
    out.set(this.q, at); out.set(this.p, at + KEYS * MODES);
    for (let i = 0; i < KEYS; i++) { if (!this.live[i]) { out[at + i * MODES] = this.hq[i]; out[at + (KEYS + i) * MODES] = this.hp[i]; } out[at + KEYS * MODES * 2 + i] = this.time - this.struck[i]; } // seconds since the last strike
  }
  /** Tip amplitude in metres for one mode. */
  mode(i: number, m: number) { const o = i * MODES + m; return Math.hypot(this.q[o], this.p[o]); }
  amp(i: number) { return this.mode(i, 0) + this.mode(i, 1); }
  /** Where the end of the tine is, in metres: every upright mode moves it. */
  tip(i: number) { let y = 0; for (let m = 0; m < MODES; m++) if (m !== 4) y += this.q[i * MODES + m]; return y; }
  /** Swing of a tine nobody struck. */
  halo(i: number) { return Math.hypot(this.hq[i], this.hp[i]); }
}

export type Trace = { dt: number; force: Float32Array; hammer: Float32Array; tip: Float32Array; second: Float32Array; volt: Float32Array; modes: Float32Array; peak: number; contact: number; speed: number; swing: number };
/** One strike on a resting tine at 96 kHz, for the action view. */
export function trace(key: number, v: number, voicing: Partial<Voicing>, knock = 1, span = 0.045): Trace {
  const sr = 48000, e = new Engine(sr), i = key - LOW, n = Math.round(span * sr * 2), bus = new Float64Array(1), x = e as unknown as { strike(i: number, b: Float64Array, n: number): void; ring(i: number, b: Float64Array, a: number, z: number, t: boolean): void; contact: Int32Array; hx: Float64Array };
  e.knock = knock; e.setVoicing(voicing); e.tap = 1; e.down(key, v);
  const o: Trace = { dt: 1 / (sr * 2), force: new Float32Array(n), hammer: new Float32Array(n), tip: new Float32Array(n), second: new Float32Array(n), volt: new Float32Array(n), modes: new Float32Array(n * MODES), peak: 0, contact: 0, speed: strikeSpeed(i, v), swing: 0 };
  let last = 0;
  for (let k = 0; k < n; k++) {
    bus[0] = 0; if (x.contact[i]) x.strike(i, bus, 1); else { x.ring(i, bus, 0, 1, true); e.push = 0; }
    o.force[k] = e.push; if (e.push > 0) last = k; o.hammer[k] = x.hx[i]; o.tip[k] = e.tip(i); o.second[k] = e.q[i * MODES + 1]; o.volt[k] = bus[0]; for (let m = 0; m < MODES; m++) o.modes[k * MODES + m] = e.q[i * MODES + m];
    o.peak = Math.max(o.peak, e.push); o.swing = Math.max(o.swing, Math.abs(o.tip[k]));
  }
  o.contact = last * o.dt; return o;
}

/** Every constant and per-key number above, for tools/plugin-data.ts to hand to the C++ copy of this engine. */
export const spec = () => ({
  reed: REED, slant: SLANT, low: LOW, keys: KEYS, stiff: STIFF.map((k, z) => k * DENT[z] ** (1.8 - POWER[z])), power: POWER, hammer: HAMMER, soft: SOFT, longest: LONGEST, corner: CORNER, rails: RAILS, shy: REED ? 0 : 1 / SHY, past: PAST, idle: IDLE, felt: FELT, speed: SPEED,
  microphony: MICROPHONY, grips: GRIPS, slips: SLIPS, pickup: [...POLE, EDGE], coil: COIL, frame: FRAME, action: { press: ACTION.press, lift: ACTION.lift, felt: ACTION.felt, tread: ACTION.tread, down: PEDAL.down, up: PEDAL.up, settle: PEDAL.settle, brush: PEDAL.brush }, leave: PLUCK, land: LAND, weight: Array.from(new Engine(48000)['weight']), damp: Array.from(new Engine(48000)['felt']),
  key: tines.map((t, i) => { const a = setting(i, 0), b = setting(i, 1); return { f0: t.f0, f: t.f, mass: t.mass, hit: t.hit, push: t.push, loss: losses(i), zone: zoneOf(i + LOW), reach: setupOf(i).blow, touch: setupOf(i).touch, hears: hears(i), hard: setupOf(i).hard, drag: drag(i), offset: [a.offset, b.offset - a.offset], gap: [a.gap, REED ? b.gap - a.gap : 0.18e-3 * wobble(i, 2)], least: REED ? 0 : 0.45e-3, drift: drift(i, 1), level: 2.5 * wobble(i, 7), sway: 0.07 + 0.05 * wobble(i, 5), trim: trim[i] ?? 1, bend: setupOf(i).flat * FLAT, way: way(i), plate: REED ? PLATE[i] : [1, 1, 1, 0, 1, 0] }; }),
});
