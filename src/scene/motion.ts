// Turns the engine's modal state into motion you can see. Every mode keeps its real frequency, starting
// point and size; the picture just runs the clock slower. Each frame covers a window of time, so whatever
// is still too fast for the screen is blurred as it would be on film, never faked with a slower wobble.
import { BAR, KEYS, LOW, MODES, REED, STRING, tines } from '../audio/engine.ts';
const TAU = Math.PI * 2, M = KEYS * MODES, N = MODES;
/** How far a swing may be shown, in metres, and how much small ones are enlarged. A reed has less room under its damper. */
export const ROOM = REED ? 0.005 : STRING ? 0.0085 : 0.012, ZOOM = REED ? 5 : 8;
/** Frame layout, after the header: every mode's position, then velocity, then seconds since each strike. */
export const STATE = M * 2 + KEYS;
const omega = new Float64Array(KEYS * N); tines.forEach((t, i) => t.f.forEach((f, m) => { omega[i * N + m] = TAU * f; }));

/** World units per metre for a swing this wide. A zoom of 1 shows it at its true size. */
export const enlarge = (wide: number, zoom = ZOOM, room = ROOM) => 10 * zoom / (1 + zoom * Math.min(1, Math.max(0, zoom - 1)) * wide / room);

export class Motion {
  /** Share of real time, 1 is live speed. */
  speed = 1 / 30;
  /** Enlargement of small swings. Wide ones are held back so no part leaves its space. */
  zoom = ZOOM; /** The most any swing is let out to, metres. */ room = ROOM;
  /** Size of each mode in metres, and its angle at the start and end of the frame. */
  size = new Float32Array(KEYS * N); from = new Float64Array(KEYS * N); to = new Float64Array(KEYS * N);
  /** World units per metre for each key. */
  scale = new Float32Array(KEYS).fill(80); private wide = new Float32Array(KEYS); private age = new Float32Array(KEYS).fill(1e3);

  /** Take in a new state from the engine. */
  read(s: Float32Array) {
    for (let i = 0; i < KEYS; i++) {
      const o = i * N, age = s[M * 2 + i], hit = age < this.age[i] - 1e-4; this.age[i] = age; const rang = this.wide[i] > 2e-6;
      for (let m = 0; m < N; m++) {
        const q = s[o + m], p = s[M + o + m]; this.size[o + m] = Math.hypot(q, p);
        // A new strike starts the slow clock from the moment of the blow, when a resting tine sets off upward from zero.
        if (hit) this.to[o + m] = this.from[o + m] = m === 0 && !rang ? -Math.PI / 2 : m >= BAR ? -Math.PI / 2 : -Math.atan2(p, q) - omega[o + m] * age;
      }
    }
  }
  still() { this.size.fill(0); }
  update(dt: number) {
    const k = 1 - Math.exp(-dt / 0.16), t = Math.max(1e-4, dt) * this.speed;
    for (let i = 0; i < KEYS; i++) {
      const o = i * N, a = this.size[o] + this.size[o + 1]; this.wide[i] = a > this.wide[i] ? a : this.wide[i] + (a - this.wide[i]) * k; this.scale[i] = enlarge(this.wide[i], this.zoom, this.room);
      if (this.wide[i] > 1e-9) for (let m = 0; m < N; m++) { const j = o + m, b = this.to[j] % TAU; this.from[j] = b; this.to[j] = b + omega[j] * t; }
    }
  }
  /** Average position of one mode over the frame, metres. */
  mean(i: number, m: number) { const j = i * N + m, a = this.from[j], b = this.to[j], d = b - a; return this.size[j] * (d < 1e-4 ? Math.cos(a) : (Math.sin(b) - Math.sin(a)) / d); }
  /** How much of a mode is lost in the blur, metres. */
  smear(i: number, m: number) { const j = i * N + m, d = this.to[j] - this.from[j], s = d < 1e-4 ? 1 : Math.sin(Math.min(Math.PI, d / 2)) / (d / 2); return this.size[j] * Math.sqrt(Math.max(0, 1 - s * s)); }
  /** Where the tip of the tine is, metres, averaged over the frame. `knock` weighs the modes that live in the tone bar. */
  tip(i: number, knock = 1) { let y = 0; for (let m = 0; m < N; m++) if (m !== 4 || STRING) y += this.mean(i, m) * (m < BAR ? 1 : knock); return y; }
  /** Set one key by hand, for the action view. */
  hold(i: number, y: readonly number[], scale: number) { const o = i * N; for (let m = 0; m < N; m++) { this.size[o + m] = Math.abs(y[m] ?? 0); this.from[o + m] = this.to[o + m] = (y[m] ?? 0) < 0 ? Math.PI : 0; } this.scale[i] = scale; }
}
export const speedName = (s: number) => s > 0.98 ? 'Real time' : `1/${Math.round(1 / s)}`;
export { LOW, N as PARTS };
