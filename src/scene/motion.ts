// Turns the engine's modal state into motion you can see. Every mode keeps its real frequency, starting
// point and size; the picture just runs the clock slower. Each frame covers a window of time, so whatever
// is still too fast for the screen is blurred as it would be on film, never faked with a slower wobble.
import { BARS, KEYS, LOW, MODES, tines } from '../audio/engine.ts';
const TAU = Math.PI * 2, M = KEYS * MODES, N = MODES + BARS, ROOM = 0.012;
/** Frame layout, after the header: tine positions and velocities, tone bar positions and velocities, seconds since each strike. */
export const STATE = M * 2 + KEYS * BARS * 2 + KEYS;
const omega = new Float64Array(KEYS * N); tines.forEach((t, i) => { for (let m = 0; m < MODES; m++) omega[i * N + m] = TAU * (m === 4 ? t.f0 * 1.00055 : t.f0 * t.ratio[m]); for (let j = 0; j < BARS; j++) omega[i * N + MODES + j] = TAU * t.bar.f[j]; });

export class Motion {
  /** Share of real time, 1 is live speed. */
  speed = 1 / 30;
  /** Enlargement of small swings. Wide ones are held back so no part leaves its space. */
  zoom = 8;
  /** Size of each mode in metres, and its angle at the start and end of the frame. */
  size = new Float32Array(KEYS * N); from = new Float64Array(KEYS * N); to = new Float64Array(KEYS * N);
  /** World units per metre for each key. */
  scale = new Float32Array(KEYS).fill(80); private wide = new Float32Array(KEYS); private age = new Float32Array(KEYS).fill(1e3);

  /** Take in a new state from the engine. */
  read(s: Float32Array) {
    for (let i = 0; i < KEYS; i++) {
      const o = i * N, age = s[M * 2 + KEYS * BARS * 2 + i], hit = age < this.age[i] - 1e-4; this.age[i] = age; const rang = this.wide[i] > 2e-6;
      for (let m = 0; m < N; m++) {
        const a = m < MODES ? i * MODES + m : M * 2 + i * BARS + m - MODES, b = a + (m < MODES ? M : KEYS * BARS), q = s[a], p = s[b]; this.size[o + m] = Math.hypot(q, p);
        // A new strike starts the slow clock from the moment of the blow, when a resting tine sets off upward from zero.
        if (hit) this.to[o + m] = this.from[o + m] = m === 0 && !rang ? -Math.PI / 2 : m >= MODES ? -Math.PI / 2 : -Math.atan2(p, q) - omega[o + m] * age;
      }
    }
  }
  still() { this.size.fill(0); }
  update(dt: number) {
    const k = 1 - Math.exp(-dt / 0.16), t = Math.max(1e-4, dt) * this.speed;
    for (let i = 0; i < KEYS; i++) {
      const o = i * N, a = this.size[o] + this.size[o + 1]; this.wide[i] = a > this.wide[i] ? a : this.wide[i] + (a - this.wide[i]) * k; this.scale[i] = 10 * this.zoom / (1 + this.zoom * this.wide[i] / ROOM);
      if (this.wide[i] > 1e-9) for (let m = 0; m < N; m++) { const j = o + m, b = this.to[j] % TAU; this.from[j] = b; this.to[j] = b + omega[j] * t; }
    }
  }
  /** Average position of one mode over the frame, metres. */
  mean(i: number, m: number) { const j = i * N + m, a = this.from[j], b = this.to[j], d = b - a; return this.size[j] * (d < 1e-4 ? Math.cos(a) : (Math.sin(b) - Math.sin(a)) / d); }
  /** How much of a mode is lost in the blur, metres. */
  smear(i: number, m: number) { const j = i * N + m, d = this.to[j] - this.from[j], s = d < 1e-4 ? 1 : Math.sin(Math.min(Math.PI, d / 2)) / (d / 2); return this.size[j] * Math.sqrt(Math.max(0, 1 - s * s)); }
  /** Where the tip of the tine is, metres, averaged over the frame. */
  tip(i: number) { let y = 0; for (let m = 0; m < 4; m++) y += this.mean(i, m); return y; }
  /** How far the knock on the tone bar shifts the tip, metres. */
  shake(i: number) { let y = 0; for (let j = 0; j < BARS; j++) y += tines[i].bar.tip[j] * this.mean(i, MODES + j); return y; }
  /** Set one key by hand, for the action view. */
  hold(i: number, y: readonly number[], scale: number) { const o = i * N; for (let m = 0; m < N; m++) { this.size[o + m] = Math.abs(y[m] ?? 0); this.from[o + m] = this.to[o + m] = (y[m] ?? 0) < 0 ? Math.PI : 0; } this.scale[i] = scale; }
}
export const speedName = (s: number) => s > 0.98 ? 'Real time' : `1/${Math.round(1 / s)}`;
export { LOW, N as PARTS };
