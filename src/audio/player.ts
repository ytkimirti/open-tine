// Page side of the instrument: talks to the worklet and keeps a drawable copy of its state.
import { KEYS, LOW, MODES, tines, zoneOf, type Ev, type Voicing } from './engine.ts'; import { flat, type Rig } from './fx.ts'; import type { Msg } from './worklet.ts';
const HEAD = 6;
export class Player {
  ctx: AudioContext | null = null; node: AudioWorkletNode | null = null; private queue: Msg[] = []; private starting: Promise<void> | null = null;
  rig: Rig = { ...flat }; voicing: Voicing = { offset: 0, gap: 1, hardness: 0 }; tap = 3; noise = 0.25; rate = 1; playing = false; events: Ev[] = []; length = 0;
  /** Modal state: positions then velocities, metres. */
  modes = new Float32Array(KEYS * MODES * 2); focus = 32; level = 0; pan = [1, 1];
  press = new Float32Array(KEYS); hammer = new Float32Array(KEYS); amp = new Float32Array(KEYS); amp2 = new Float32Array(KEYS); glow = new Float32Array(KEYS); zones = new Float32Array(5); pedal = 0; time = 0;
  private want = new Uint8Array(KEYS); private live = new Uint8Array(KEYS); private pedalLive = 0; private pedalScore = 0; private pos = 0; private stamp = 0; private serial = 0; private seen = 0; private pre = 0; private hit = 0; private quiet = 0;
  freeze = false; onend: (() => void) | null = null; onstrike: ((i: number) => void) | null = null;

  async start() {
    if (this.starting) { await this.starting; if (this.ctx!.state === 'suspended') await this.ctx!.resume(); return; }
    return this.starting = (async () => {
      const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }); void c.resume();
      await c.audioWorklet.addModule('worklet.js' + (document.documentElement.dataset.v ?? ''));
      const n = this.node = new AudioWorkletNode(c, 'open-tine', { numberOfInputs: 0, outputChannelCount: [2] }); n.connect(c.destination);
      n.port.onmessage = ({ data: f }: MessageEvent<Float32Array>) => { if (f[5] >= this.serial) { this.pos = f[0]; this.stamp = performance.now(); this.seen = f[5]; } this.pan = [f[1], f[2]]; this.level = f[3]; this.focus = f[4]; this.modes.set(f.subarray(HEAD)); this.quiet = 0; };
      const init: Msg[] = [{ k: 'rig', r: this.rig }, { k: 'voicing', v: this.voicing }, { k: 'tap', v: this.tap }, { k: 'noise', v: this.noise }, { k: 'rate', v: this.rate }]; for (const m of [...init, ...this.queue]) n.port.postMessage(m); this.queue = [];
    })();
  }
  private send(m: Msg) { if (this.node) this.node.port.postMessage(m); else if (m.k === 'load' || m.k === 'seek' || m.k === 'play') { if (m.k === 'load') this.queue = []; this.queue.push(m); } }
  down(key: number, v: number) { const i = key - LOW; if (i < 0 || i >= KEYS) return; void this.start(); this.send({ k: 'down', key, v }); this.live[i] = 1; this.hammer[i] = 1; this.press[i] = Math.max(this.press[i], 0.7); this.onstrike?.(i); }
  up(key: number) { const i = key - LOW; if (i < 0 || i >= KEYS || !this.live[i]) return; this.send({ k: 'up', key }); this.live[i] = 0; }
  sustain(v: number) { this.pedalLive = v; this.send({ k: 'pedal', v }); }
  setRig(r: Partial<Rig>) { Object.assign(this.rig, r); this.send({ k: 'rig', r }); }
  setVoicing(v: Partial<Voicing>) { Object.assign(this.voicing, v); this.send({ k: 'voicing', v }); }
  setTap(v: number) { this.tap = v; this.send({ k: 'tap', v }); }
  setNoise(v: number) { this.noise = v; this.send({ k: 'noise', v }); }
  setRate(v: number) { this.pos = this.position; this.stamp = performance.now(); this.rate = v; this.send({ k: 'rate', v }); }
  load(ev: Ev[], length: number) { this.events = ev; this.length = length; this.serial++; this.send({ k: 'load', ev }); this.reset(0); }
  seek(t: number) { t = Math.max(0, Math.min(this.length, t)); this.serial++; this.send({ k: 'seek', t }); this.reset(t); }
  private reset(t: number) { this.pos = t; this.stamp = performance.now(); this.want.fill(0); this.pedalScore = 0; this.pre = this.hit = 0; for (const e of this.events) { if (e.t >= t) break; this.pre++; this.hit++; if (e.kind === 2) this.pedalScore = e.v; } }
  async play(on = true) { if (on) { await this.start(); if (this.position >= this.length - 0.05) this.seek(0); } this.pos = this.position; this.stamp = performance.now(); this.playing = on; this.send({ k: 'play', on }); if (!on) { this.want.fill(0); this.pedalScore = 0; } else this.reset(this.pos); }
  hush() { this.send({ k: 'hush' }); this.live.fill(0); this.pedalLive = 0; }
  get position() { return this.playing && this.seen >= this.serial ? Math.max(0, Math.min(this.length, this.pos + Math.min(0.25, (performance.now() - this.stamp) / 1000) * this.rate - (this.ctx?.outputLatency ?? 0) * this.rate)) : this.pos; }
  get heldLive() { return this.live; }

  /** Advance the drawable state. Keys in a score start moving just before the hammer lands. */
  update(dt: number) {
    this.time += dt;
    if (this.playing) {
      const p = this.position;
      while (this.pre < this.events.length && this.events[this.pre].t <= p + 0.04 * this.rate) { const e = this.events[this.pre++]; if (e.kind === 1) this.want[e.key - LOW] = 1; else if (e.kind === 2) this.pedalScore = e.v; else if (e.t <= p + 0.01) this.want[e.key - LOW] = 0; else this.want[e.key - LOW] = 0; }
      while (this.hit < this.events.length && this.events[this.hit].t <= p) { const e = this.events[this.hit++]; if (e.kind === 1) { this.hammer[e.key - LOW] = 1; this.onstrike?.(e.key - LOW); } }
      if (p >= this.length - 0.02) { this.playing = false; this.send({ k: 'play', on: false }); this.want.fill(0); this.pedalScore = 0; this.onend?.(); }
    }
    if ((this.quiet += dt) > 0.3 && !this.freeze) this.modes.fill(0);
    const pd = Math.max(this.pedalLive, this.pedalScore); this.pedal += (pd - this.pedal) * Math.min(1, dt * 16); this.zones.fill(0);
    const k = (tau: number) => 1 - Math.exp(-dt / tau), pu = k(0.018), rel = k(0.045), hu = k(0.02), M = KEYS * MODES;
    for (let i = 0; i < KEYS; i++) {
      const on = this.want[i] || this.live[i]; this.press[i] += ((on ? 1 : 0) - this.press[i]) * (on ? pu : rel); if (this.press[i] < 1e-3 && !on) this.press[i] = 0;
      this.hammer[i] += ((on ? 0.9 : 0) - this.hammer[i]) * (on ? hu : rel); if (this.hammer[i] < 1e-3 && !on) this.hammer[i] = 0;
      const o = i * MODES, a = Math.hypot(this.modes[o], this.modes[M + o]), b = Math.hypot(this.modes[o + 1], this.modes[M + o + 1]); this.amp[i] = a; this.amp2[i] = b;
      const g = Math.min(1, 1.2 * Math.pow(a / (0.0055 * Math.exp(-3.3 * i / 72)), 0.55)), s = g > this.glow[i] ? 1 : k(0.05); this.glow[i] += (g - this.glow[i]) * s; if (this.glow[i] < 2e-3) this.glow[i] = 0;
      const z = zoneOf(i + LOW); this.zones[z] = Math.min(1, this.zones[z] + this.glow[i] * 0.42);
    }
  }
  /** Displacement of key i's tip, metres, `t` seconds after the last frame, ignoring decay. */
  tip(i: number, t: number, m0 = 0, m1 = 4) { let y = 0; for (let m = m0; m < m1; m++) { const o = i * MODES + m, w = 2 * Math.PI * tines[i].f0 * tines[i].ratio[m] * t; y += this.modes[o] * Math.cos(w) + this.modes[KEYS * MODES + o] * Math.sin(w); } return y; }
}
