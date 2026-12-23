// The whole instrument as one sample-accurate object. It runs unchanged in the
// AudioWorklet, in the WAV export worker and in the tests.
import scale from '../model/scale.json';
import { FX, type Rig } from './fx.ts';

export const LOW = 28, KEYS = 73, MODES = 5; // four vertical bending modes, one horizontal
export type TineSpec = (typeof scale)[number];
export const tines: TineSpec[] = scale;
export type Voicing = { offset: number; gap: number; hardness: number };
/** kind 0 key up, 1 key down, 2 pedal. Time in seconds. */
export type Ev = { t: number; kind: 0 | 1 | 2; key: number; v: number };

/** Hammer tip zones from the service manual, in 73-key numbering. */
export const zoneOf = (midi: number) => { const k = midi - 20; return k <= 30 ? 0 : k <= 40 ? 1 : k <= 50 ? 2 : k <= 64 ? 3 : 4; };
const STIFF = [9e5, 4e6, 1.5e7, 7e7, 2.6e8];
const POWER = 1.8, HAMMER = 0.0045;

const wobble = (k: number, s: number) => { const x = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
export const strikeSpeed = (v: number) => 0.13 + 1.45 * Math.pow(v, 1.5);
/** Factory setting for each pickup, in metres: tine height above the pole and air gap. */
export const setting = (i: number) => {
  const u = i / 72;
  return { offset: (0.95 - 0.55 * u + 0.22 * wobble(i, 1) * (1 - 0.5 * u)) * 1e-3, gap: (2.35 - 0.85 * u + 0.12 * wobble(i, 2)) * 1e-3 };
};

const POLE = 1.05e-3;
/** Flux through one pickup for a tine tip at height u and sideways offset w (metres).
 *  The chisel pole is a charged strip; the field magnetises the tine, so flux goes as field squared. */
export function flux(u: number, w: number, gap: number) {
  const g = gap * gap + 0.35 * w * w, a = u + POLE, b = u - POLE;
  const h = a / Math.sqrt(a * a + g) - b / Math.sqrt(b * b + g);
  return 0.25 * h * h;
}

/** Decay rates per second for each mode, fitted to a 1977 Stage 73. */
export function losses(i: number) {
  const m = i + LOW, a = 1.45 * 2 ** ((m - 29) / 22) * (1 + Math.max(0, m - 88) / 8) * (1 + 0.12 * wobble(i, 3)), b = 14 * 2 ** ((m - 29) / 12.5);
  return [a, b, b * 2.6, b * 5, a * 1.35].map(x => x / 8.686);
}

/** Trim that evens out loudness from key to key, filled in by tools/voice.ts. */
import trim from '../model/trim.json';

const DEC = (() => { // half-band decimator
  const n = 47, h = new Float64Array(n); let s = 0;
  for (let i = 0; i < n; i++) { const x = i - 23, w = 0.42 + 0.5 * Math.cos(Math.PI * x / 24) + 0.08 * Math.cos(2 * Math.PI * x / 24); h[i] = (x ? Math.sin(Math.PI * x * 0.46) / (Math.PI * x) : 0.46) * w; s += h[i]; }
  return h.map(x => x / s);
})();

export class Engine {
  time = 0; pedal = 0; focus = 40; tap = 3;
  voicing: Voicing = { offset: 0, gap: 1, hardness: 0 };
  noise = 0.25;
  fx: FX;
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
  private kick = new Float64Array(KEYS * MODES);
  private last = new Float64Array(KEYS); private lift = new Float64Array(KEYS);
  private hx = new Float64Array(KEYS); private hv = new Float64Array(KEYS); private contact = new Int32Array(KEYS);
  private felt = new Float64Array(MODES);
  private off = new Float64Array(KEYS); private gap = new Float64Array(KEYS); private gain = new Float64Array(KEYS);
  private events: Ev[] = []; private next = 0; private base = 0; private ran = 0; private rate = 1; playing = false;
  private hist = new Float64Array(47 * 2); private hi = 0;
  private lp = [0, 0, 0, 0]; private thump = [0, 0, 0, 0, 0, 0]; private burst = 0; private burstTone = 0; private seed = 1;
  private over: number; private k1: number;

  constructor(readonly sr: number) {
    this.over = sr * 2;
    this.fx = new FX(sr);
    this.k1 = 1 - Math.exp(-2 * Math.PI * 7600 / this.over);
    for (let i = 0; i < KEYS; i++) {
      const t = tines[i], loss = losses(i);
      for (let m = 0; m < MODES; m++) {
        const o = i * MODES + m, src = m === 4 ? 0 : m;
        const f = m === 4 ? t.f0 * (1 + 0.00055 + 0.0004 * wobble(i, 4)) : t.f0 * t.ratio[m];
        const quiet = f > this.sr * 0.45 ? 0 : 1;
        for (const [n, c, s] of [[1, this.c, this.s], [4, this.c4, this.s4]] as const) {
          const w = 2 * Math.PI * f / (this.over * n), r = Math.exp(-loss[m] / (this.over * n));
          c[o] = r * Math.cos(w); s[o] = r * Math.sin(w);
        }
        this.kick[o] = quiet * t.hit[src] / (t.mass[src] * 2 * Math.PI * f) * (m === 4 ? 0.07 + 0.05 * wobble(i, 5) : 1);
      }
      this.last[i] = flux(setting(i).offset, 0, setting(i).gap);
    }
    for (let m = 0; m < MODES; m++) this.felt[m] = [55, 160, 320, 500, 70][m];
    this.revoice();
  }

  revoice() {
    for (let i = 0; i < KEYS; i++) {
      const s = setting(i);
      this.off[i] = s.offset + this.voicing.offset * 1e-3; this.gap[i] = s.gap * this.voicing.gap;
      this.gain[i] = (trim as number[])[i] ?? 1;
    }
  }
  setVoicing(v: Partial<Voicing>) { Object.assign(this.voicing, v); this.revoice(); }
  setRig(r: Partial<Rig>) { this.fx.set(r); }

  /** Load a performance. Playback time is separate from the audio clock. */
  load(events: Ev[]) { this.events = events; this.seek(0); }
  seek(t: number) {
    this.base = t; this.ran = 0; this.allOff();
    let i = 0; this.pedal = 0;
    while (i < this.events.length && this.events[i].t < t) { if (this.events[i].kind === 2) this.pedal = this.events[i].v; i++; }
    if (!this.playing) this.pedal = 0;
    this.next = i;
  }
  /** Counted in whole samples, so events land identically whatever the block size. */
  get position() { return this.base + this.ran * this.rate / this.sr; }
  setRate(r: number) { this.base = this.position; this.ran = 0; this.rate = r; }
  play(on: boolean) { this.playing = on; if (!on) this.allOff(); }
  allOff() { this.held.fill(0); this.pedal = 0; }
  /** Silence everything at once, for a hard stop. */
  hush() { this.allOff(); this.q.fill(0); this.p.fill(0); this.live.fill(0); }

  down(key: number, v: number) {
    const i = key - LOW; if (i < 0 || i >= KEYS) return;
    this.held[i] = 1; this.live[i] = 1; this.strikes[i]++; this.velocity[i] = v; this.force[i] = 0;
    this.hv[i] = strikeSpeed(v) * Math.min(1, 0.72 + i * 0.014);
    let y = 0; for (let m = 0; m < 4; m++) y += tines[i].hit[m] * this.q[i * MODES + m];
    this.hx[i] = Math.min(0, y); this.contact[i] = 1; this.focus = i;
    this.burst = Math.max(this.burst, 0.25 + v); this.burstTone = i / 72;
  }
  up(key: number) {
    const i = key - LOW; if (i < 0 || i >= KEYS || !this.held[i]) return;
    this.held[i] = 0; if (this.pedal < 0.5) this.burst = Math.max(this.burst, 0.16);
  }

  /** One struck tine, n oversampled steps, added into the bus. The hammer is integrated in quarter steps. */
  private strike(i: number, bus: Float64Array, n: number) {
    const { q, p, c4, s4, kick } = this, o = i * MODES, t = tines[i], K = STIFF[zoneOf(i + LOW)] * 2 ** (this.voicing.hardness * 1.6), dt = 1 / (this.over * 4);
    let x = 0;
    for (; x < n && this.contact[i]; x++) {
      for (let k = 0; k < 4; k++) {
        let y = 0;
        for (let m = 0; m < MODES; m++) {
          const a = q[o + m], b = p[o + m], c = c4[o + m], s = s4[o + m];
          q[o + m] = a * c + b * s; p[o + m] = b * c - a * s; if (m < 4) y += t.hit[m] * q[o + m];
        }
        this.hx[i] += this.hv[i] * dt;
        const d = this.hx[i] - y; this.push = 0;
        if (d > 0) {
          const F = K * Math.pow(d, POWER); this.push = F; if (F > this.force[i]) this.force[i] = F;
          this.hv[i] -= F / HAMMER * dt;
          for (let m = 0; m < MODES; m++) p[o + m] += kick[o + m] * F * dt;
        }
      }
      if (++this.contact[i] > this.over * 0.014 || (this.hv[i] < 0 && this.hx[i] < -0.004)) this.contact[i] = 0;
      this.ring(i, bus, x, x + 1, false);
    }
    if (x < n) this.ring(i, bus, x, n, true);
  }
  /** Free vibration, damper and pickup. */
  private ring(i: number, bus: Float64Array, from: number, to: number, turn: boolean) {
    const { q, p, c, s } = this, o = i * MODES, t = tines[i];
    let q0 = q[o], q1 = q[o + 1], q2 = q[o + 2], q3 = q[o + 3], q4 = q[o + 4], p0 = p[o], p1 = p[o + 1], p2 = p[o + 2], p3 = p[o + 3], p4 = p[o + 4];
    const c0 = c[o], c1 = c[o + 1], c2 = c[o + 2], c3 = c[o + 3], c4 = c[o + 4], s0 = s[o], s1 = s[o + 1], s2 = s[o + 2], s3 = s[o + 3], s4 = s[o + 4];
    const high = Math.abs(q2) + Math.abs(p2) + Math.abs(q3) + Math.abs(p3) > 1e-9;
    const target = this.held[i] ? 0 : Math.max(0, 1 - this.pedal * 1.6), k = 1 / this.over, F = this.felt;
    const off = this.off[i], gg = this.gap[i] ** 2, gain = this.gain[i], out = gain * this.over * 2.4e-4, bare = this.tap === 0;
    const v0 = t.f0 * 0.05 * Math.sqrt(gain), v1 = v0 * t.ratio[1], v2 = v0 * t.ratio[2];
    let lift = this.lift[i], last = this.last[i], z = 0;
    for (let x = from; x < to; x++) {
      if (turn) {
        z = q0 * c0 + p0 * s0; p0 = p0 * c0 - q0 * s0; q0 = z;
        z = q1 * c1 + p1 * s1; p1 = p1 * c1 - q1 * s1; q1 = z;
        z = q4 * c4 + p4 * s4; p4 = p4 * c4 - q4 * s4; q4 = z;
        if (high) { z = q2 * c2 + p2 * s2; p2 = p2 * c2 - q2 * s2; q2 = z; z = q3 * c3 + p3 * s3; p3 = p3 * c3 - q3 * s3; q3 = z; }
      }
      lift += (target - lift) * 0.0016;
      if (lift > 1e-4) {
        const d = lift * k; z = 1 - d * F[0]; q0 *= z; p0 *= z; z = 1 - d * F[1]; q1 *= z; p1 *= z; z = 1 - d * F[4]; q4 *= z; p4 *= z;
        if (high) { z = 1 - d * F[2]; q2 *= z; p2 *= z; z = 1 - d * F[3]; q3 *= z; p3 *= z; }
      }
      // flux(), inlined
      const tip = q0 + q1 + q2 + q3, u = tip + off, g = gg + 0.35 * q4 * q4, a = u + POLE, b = u - POLE, h = a / Math.sqrt(a * a + g) - b / Math.sqrt(b * b + g), f = 0.25 * h * h;
      const e = (f - last) * out; last = f;
      bus[x] += bare ? p0 * v0 + p1 * v1 + p2 * v2 : e;
    }
    this.lift[i] = lift; this.last[i] = last;
    q[o] = q0; q[o + 1] = q1; q[o + 2] = q2; q[o + 3] = q3; q[o + 4] = q4; p[o] = p0; p[o + 1] = p1; p[o + 2] = p2; p[o + 3] = p3; p[o + 4] = p4;
  }

  private bus = new Float64Array(512);
  render(L: Float32Array, R: Float32Array, n = L.length) {
    for (let at = 0; at < n;) {
      let m = Math.min(256, n - at);
      if (this.playing) {
        for (; this.next < this.events.length && this.events[this.next].t <= this.position + 1e-9; this.next++) {
          const e = this.events[this.next];
          if (e.kind === 1) this.down(e.key, e.v); else if (e.kind === 0) this.up(e.key); else this.pedal = e.v;
        }
        // Stop the block exactly where the next event falls.
        if (this.next < this.events.length) m = Math.max(1, Math.min(m, Math.ceil((this.events[this.next].t - this.position) * this.sr / this.rate - 1e-6)));
        this.ran += m;
      }
      this.chunk(L, R, at, m); at += m;
    }
  }
  private chunk(L: Float32Array, R: Float32Array, at: number, n: number) {
    const { hist, bus } = this, stages = this.tap >= 2, sr = this.sr;
    bus.fill(0, 0, n * 2);
    for (let i = 0; i < KEYS; i++) if (this.live[i]) { if (this.contact[i]) this.strike(i, bus, n * 2); else this.ring(i, bus, 0, n * 2, true); }
    for (let x = 0; x < n; x++) {
      for (let k = 0; k < 2; k++) {
        const l = this.lp; l[0] += (bus[x * 2 + k] - l[0]) * this.k1; l[1] += (l[0] - l[1]) * this.k1; // coil and cable
        hist[this.hi] = hist[this.hi + 47] = stages ? this.fx.drive(l[1]) : l[1]; this.hi = (this.hi + 1) % 47;
      }
      let y = 0; const base = this.hi; for (let j = 0; j < 23; j++) y += DEC[j] * (hist[base + j] + hist[base + 46 - j]); y += DEC[23] * hist[base + 23];
      // Keys, hammers and felt, heard through the case rather than the pickups.
      let knock = 0;
      if (this.burst > 1e-5) {
        this.seed = (this.seed * 1664525 + 1013904223) >>> 0; const w = (this.seed / 2147483648 - 1) * this.burst; this.burst *= 1 - 260 / sr;
        const t = this.thump, f = [115, 310, 980 + 900 * this.burstTone];
        for (let j = 0; j < 3; j++) { const g = 2 * Math.sin(Math.PI * f[j] / sr), a = j * 2; t[a] += g * (w - t[a] * 0.35 - t[a + 1]); t[a + 1] += g * t[a]; knock += t[a] * [0.05, 0.03, 0.012][j]; }
        knock *= this.noise;
      }
      if (this.tap >= 3) this.fx.run(y, knock, L, R, at + x);
      else L[at + x] = R[at + x] = Math.tanh((y + knock * 0.4) * 2.4 * this.fx.rig.volume);
    }
    this.time += n / sr;
    // Put tines to sleep once they are inaudible.
    for (let i = 0; i < KEYS; i++) if (this.live[i] && !this.contact[i] && this.amp(i) < 2e-8 * (1 + 40 * i / 72)) { this.live[i] = 0; for (let m = 0; m < MODES; m++) this.q[i * MODES + m] = this.p[i * MODES + m] = 0; }
  }
  /** Every mode's position and velocity, so the page can draw the motion at any speed. */
  state(out: Float32Array, at = 0) { out.set(this.q, at); out.set(this.p, at + KEYS * MODES); }
  /** Tip amplitude in metres for one mode. */
  mode(i: number, m: number) { const o = i * MODES + m; return Math.hypot(this.q[o], this.p[o]); }
  amp(i: number) { return this.mode(i, 0) + this.mode(i, 1); }
  tip(i: number) { const o = i * MODES; return this.q[o] + this.q[o + 1] + this.q[o + 2] + this.q[o + 3]; }
}

export type Trace = { dt: number; force: Float32Array; hammer: Float32Array; tip: Float32Array; second: Float32Array; volt: Float32Array; peak: number; contact: number; speed: number; swing: number };
/** One strike on a resting tine at 96 kHz, for the action view. */
export function trace(key: number, v: number, voicing: Voicing, span = 0.045): Trace {
  const sr = 48000, e = new Engine(sr), i = key - LOW, n = Math.round(span * sr * 2), bus = new Float64Array(1), x = e as unknown as { strike(i: number, b: Float64Array, n: number): void; ring(i: number, b: Float64Array, a: number, z: number, t: boolean): void; contact: Int32Array; hx: Float64Array };
  e.setVoicing(voicing); e.tap = 1; e.down(key, v);
  const o: Trace = { dt: 1 / (sr * 2), force: new Float32Array(n), hammer: new Float32Array(n), tip: new Float32Array(n), second: new Float32Array(n), volt: new Float32Array(n), peak: 0, contact: 0, speed: strikeSpeed(v) * Math.min(1, 0.72 + i * 0.014), swing: 0 };
  let last = 0;
  for (let k = 0; k < n; k++) {
    bus[0] = 0; if (x.contact[i]) x.strike(i, bus, 1); else { x.ring(i, bus, 0, 1, true); e.push = 0; }
    o.force[k] = e.push; if (e.push > 0) last = k; o.hammer[k] = x.hx[i]; o.tip[k] = e.tip(i); o.second[k] = e.q[i * MODES + 1]; o.volt[k] = bus[0];
    o.peak = Math.max(o.peak, e.push); o.swing = Math.max(o.swing, Math.abs(o.tip[k]));
  }
  o.contact = last * o.dt; return o;
}
