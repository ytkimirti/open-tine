// Page side of the instrument: talks to the worklet and keeps a drawable copy of its state.
import { EXTRAS, type Extras } from './extras.ts'; import { BAR, FACTORY, KEYS, LOW, MODES, REED, STRING, tines, hears, zoneOf, type Ev, type Voicing } from './engine.ts'; import { flat, type Rig } from './fx.ts'; import { down, strokes, type Stroke } from './touch.ts'; import type { Load, Msg } from './worklet.ts'; import { Host, type Settings } from './host.ts'; import { hosted } from './hosted.ts'; import { rooms } from '../match/rooms.ts'; import { fileAt } from '../files.ts'; import type { AnySound } from '../match/sounds.ts'; import { Motion, STATE } from '../scene/motion.ts';
const HEAD = 6, HOME = STRING ? 'string/' : REED ? 'reed/' : ''; // where this piano's own sound engine is
export class Player {
  /** `ctx` can be made beforehand: a browser only lets it sound if that happened in a click. */
  constructor(public ctx: AudioContext | null = null) {}
  node: { port: { postMessage: (m: Msg) => void } } | null = null; private host: Host | null = null; onsettings: ((s: Settings) => void) | null = null; private ages = new Float32Array(KEYS).fill(1e3); private queue: Msg[] = []; private starting: Promise<void> | null = null; /** The sound engine, or the sound it starts with, is on its way. */ waking = false;
  rig: Rig = { ...flat }; voicing: Voicing = { ...FACTORY }; tap = 3; noise = 0.35; knock = 1; rate = 1; sound: AnySound | null = null; wet = 1; hiss = 1; vibrato = 0; extras: Extras = { ...EXTRAS }; instant = true; private asked = 0; playing = false; events: Ev[] = []; length = 0;
  /** Modal state from the engine: every mode's position, then velocity, in metres. */
  modes = new Float32Array(STATE); motion = new Motion(); focus = 32; level = 0; pan = [1, 1];
  press = new Float32Array(KEYS); hammer = new Float32Array(KEYS); damp = new Float32Array(KEYS); amp = new Float32Array(KEYS); amp2 = new Float32Array(KEYS); glow = new Float32Array(KEYS); zones = new Float32Array(5); pedal = 0; time = 0;
  private pv = new Float32Array(KEYS); private hv = new Float32Array(KEYS); private dv = new Float32Array(KEYS); private want = new Uint8Array(KEYS); /** Above zero for a note its hammer has hit, until that has faded. With the pedal down all the others ring along, which is heard but not shown. */ private struck = new Float32Array(KEYS); private live = new Uint8Array(KEYS); private pedalLive = 0; private pedalScore = 0; private pos = 0; private stamp = 0; private serial = 0; private seen = 0; private pre = 0; private hit = 0; private quiet = 0;
  freeze = false; onend: (() => void) | null = null; onstrike: ((i: number) => void) | null = null; /** The music program has changed to the other piano. */ onother: (() => void) | null = null; /** While hands play the piece, keys go down and up exactly under their fingers. */ hands: { on: boolean; keys: (t: number, press: Float32Array, held: Uint8Array) => void } | null = null; private under = new Float32Array(KEYS); private led = false; /** The strokes of the score itself, for when there are no hands to follow. */ private score: Stroke[] = []; private of: unknown = null; private mine = new Uint8Array(KEYS);

  /** Someone wants to hear it, so it may sound. Before that it only gets ready. */ awake = false;
  async start() {
    if (hosted) { if (!this.host) this.attach(); return; }
    if (!('AudioWorkletNode' in globalThis)) return;
    const nav = navigator as { audioSession?: { type: string } }; if (nav.audioSession) nav.audioSession.type = 'playback'; /* an iPhone set to silent would mute it */
    this.awake = true; const there = !!this.node; this.waking = !there; try { const c = this.ctx ??= new AudioContext({ latencyHint: 'interactive' }), on = c.state === 'running' ? null : c.resume(); void on?.catch(() => {}); await this.ready(); if (there && c.state === 'suspended') await on; } finally { this.waking = false; }
  }
  /** Everything up to the first sound, done before anyone asks for it. A browser lets that go on in silence, and only the click that follows makes it sound. */
  async prepare() { if (hosted || this.starting || !('AudioWorkletNode' in globalThis)) return; const c = this.ctx ??= new AudioContext({ latencyHint: 'interactive' }); if (!this.awake) void c.suspend().catch(() => {}); await this.ready().catch(() => {}); }
  private ready() {
    return this.starting ??= (async () => {
      if (this.node) { if (this.sound) await this.setSound(this.sound); return; }
      const c = this.ctx!; await c.audioWorklet.addModule(fileAt(HOME + 'worklet.js'));
      const n = new AudioWorkletNode(c, 'open-tine', { numberOfInputs: 0, outputChannelCount: [2] }); n.connect(c.destination); this.node = n;
      n.port.onmessage = ({ data }: MessageEvent<Float32Array | Load>) => { if (data instanceof Float32Array) this.take(data); else this.weigh(data); };
      const init: Msg[] = [{ k: 'rig', r: this.rig }, { k: 'voicing', v: this.voicing }, { k: 'tap', v: this.tap }, { k: 'noise', v: this.noise }, { k: 'knock', v: this.knock }, { k: 'rate', v: this.rate }, { k: 'space', wet: this.wet, noise: this.hiss, vibrato: this.vibrato }, { k: 'extras', x: this.extras }, { k: 'instant', on: this.instant }, { k: 'heard', file: this.heard }, { k: 'pedal', v: this.pedalLive }]; for (const m of init) n.port.postMessage(m); this.flush(); if (this.sound) await this.setSound(this.sound);
    })().catch(e => { this.starting = null; if (!this.node) { void this.ctx?.close(); this.ctx = null; } /* so that it can be tried again: a context remembers a file it could not get */ throw e; });
  }
  /** How hard the sound engine has worked since this was last read (src/measure.ts). */
  private load_ = { work: 0, sound: 0, worst: 0, slips: 0, lost: 0 }; private weigh(l: Load) { const o = this.load_; o.work += l.work; o.sound += l.sound; o.worst = Math.max(o.worst, l.worst); if (l.lost) { o.slips++; o.lost += l.lost; } } strain() { const o = this.load_; this.load_ = { work: 0, sound: 0, worst: 0, slips: 0, lost: 0 }; return o; }
  private take(f: Float32Array) { if (f[5] >= this.serial && !this.byHand) { this.pos = f[0]; this.stamp = performance.now(); this.seen = f[5]; } this.pan = [f[1], f[2]]; this.level = f[3]; this.focus = f[4]; this.modes.set(f.subarray(HEAD)); this.motion.read(this.modes); for (let i = 0; i < KEYS; i++) if (!this.struck[i]) this.motion.mute(i); this.quiet = 0; }
  /** Inside the plugin: the host plays too, so keys follow what the plugin says is held. */
  attach() {
    if (this.host) { this.host.hello(); return; } const o = KEYS * MODES * 2;
    this.host = this.node = new Host(f => { this.take(f); for (let i = 0; i < KEYS; i++) { const age = this.modes[o + i]; if (age < this.ages[i] - 1e-4 && age < 0.2 && !this.playing) this.blow(i); this.ages[i] = age; if (!this.playing) this.live[i] = this.host!.held[i]; } if (!this.playing) this.pedalLive = this.host!.pedal; }, s => { Object.assign(this.rig, s.rig); Object.assign(this.voicing, s.voicing); this.noise = s.noise; this.knock = s.knock; this.onsettings?.(s); }, () => this.onother?.());
    this.flush();
  }
  /** Hand over what was asked for before there was sound. Of several pieces only the last is still waiting, and both sides must count the same. */
  private flush() { this.serial = this.queue.filter(m => m.k === 'load' || m.k === 'seek').length; for (const m of this.queue) this.node!.port.postMessage(m); this.queue = []; }
  private send(m: Msg) { if (this.node) this.node.port.postMessage(m); else if (m.k === 'load' || m.k === 'seek' || m.k === 'play') { if (m.k === 'load') this.queue = []; this.queue.push(m); } }
  down(key: number, v: number) { const i = key - LOW; if (i < 0 || i >= KEYS) return; this.start().catch(() => {}); this.send({ k: 'down', key, v }); this.live[i] = 1; this.blow(i); this.press[i] = Math.max(this.press[i], 0.35); }
  /** Show note i as ringing. */
  light(i: number) { this.struck[i] = 0.5; }
  private blow(i: number) { this.struck[i] = 0.5; this.hammer[i] = 1; this.hv[i] = -9; this.onstrike?.(i); }
  up(key: number) { const i = key - LOW; if (i < 0 || i >= KEYS || !this.live[i]) return; this.send({ k: 'up', key }); this.live[i] = 0; }
  /** Your own pedal. It works beside the song's, and is the only one while no song plays. */
  sustain(v: number) { this.pedalLive = v; this.send({ k: 'pedal', v }); }
  setRig(r: Partial<Rig>) { Object.assign(this.rig, r); this.send({ k: 'rig', r }); }
  setVoicing(v: Partial<Voicing>) { Object.assign(this.voicing, v); this.send({ k: 'voicing', v }); }
  /** Become a recorded instrument, or the measured one again with null. Its room is worked out on another thread first. */
  async setSound(s: AnySound | null) {
    this.sound = s; const ask = ++this.asked; this.voicing.hardness = s && 'hard' in s ? s.hard : FACTORY.hardness; if (!this.node || !this.ctx) return; if (!s) { this.send({ k: 'sound', s: null }); this.again(); return; }
    const made = await rooms().get(s, this.ctx.sampleRate);
    if (ask === this.asked) { this.send({ k: 'sound', s, made }); this.again(); }
  }
  /** The engine forgets what was held and its rig when it changes: say it again. */
  private again() { this.send({ k: 'voicing', v: this.voicing }); this.live.fill(0); if (this.playing) this.send({ k: 'seek', t: this.position }); }
  setSpace(wet: number, hiss: number, vibrato = this.vibrato) { this.wet = wet; this.hiss = hiss; this.vibrato = vibrato; this.send({ k: 'space', wet, noise: hiss, vibrato }); }
  setTap(v: number) { this.tap = v; this.send({ k: 'tap', v }); }
  setExtras(x: Partial<Extras>) { this.extras = { ...this.extras, ...x }; this.send({ k: 'extras', x: this.extras }); }
  /** Whether notes played by hand skip the slow start a recorded room gives them. */
  setInstant(on: boolean) { this.instant = on; if (STRING) this.send({ k: 'instant', on }); }
  setNoise(v: number) { this.noise = v; this.send({ k: 'noise', v }); }
  setKnock(v: number) { this.knock = v; this.send({ k: 'knock', v }); }
  setRate(v: number) { this.pos = this.position; this.stamp = performance.now(); this.rate = v; this.send({ k: 'rate', v }); }
  load(ev: Ev[], length: number) { this.byHand = false; this.resume(); this.events = ev; this.length = length; this.serial++; this.send({ k: 'load', ev }); this.reset(0); }
  /** What the record of this very performance holds of it, or null. */
  heard: ArrayBuffer | null = null; setHeard(file: ArrayBuffer | null) { if (file === this.heard) return; this.heard = file; if (this.node) this.send({ k: 'heard', file }); }
  seek(t: number) { this.byHand = false; t = Math.max(0, Math.min(this.length, t)); this.serial++; this.send({ k: 'seek', t }); this.resume(); this.reset(t); }
  /** Move the song by hand without a sound. If it plays it is held meanwhile, and `seek` to where it ends up lets it play on. */
  swipe(t: number) { if (this.playing && !this.swiping) this.send({ k: 'play', on: false }); this.swiping = this.byHand = true; this.reset(Math.max(0, Math.min(this.length, t))); }
  swiping = false; private resume() { if (this.swiping && this.playing) this.send({ k: 'play', on: true }); this.swiping = false; }
  /** Run a stopped piece past by hand, sounding the notes on the way. `seek` to where it ends up when done. */
  scrub(t: number) {
    t = Math.max(0, Math.min(this.length, t)); const a = Math.min(this.pos, t), b = Math.max(this.pos, t); void this.start();
    for (const e of this.events) { if (e.t >= b) break; if (e.kind !== 1 || e.t < a) continue; const { key, v } = e, i = key - LOW; this.send({ k: 'down', key, v }); this.blow(i); setTimeout(() => { if (!this.live[i]) this.send({ k: 'up', key }); }, 160); } this.byHand = true; this.reset(t);
  }
  /** While true the engine does not know yet where the song has got to. */ private byHand = false;
  private reset(t: number) { this.pos = this.clock = t; this.lean = 0; this.behind = true; this.stamp = performance.now(); this.want.fill(0); this.pedalScore = 0; this.pre = this.hit = 0; for (const e of this.events) { if (e.t >= t) break; this.pre++; this.hit++; if (e.kind === 2) this.pedalScore = e.v; } }
  async play(on = true) { if (this.byHand) this.seek(this.pos); if (on) { await this.start(); if (this.position >= this.length - 0.05) this.seek(0); } this.pos = this.position; this.stamp = performance.now(); this.playing = on; this.send({ k: 'play', on }); if (!on) { this.want.fill(0); this.pedalScore = 0; } else this.reset(this.pos); }
  hush() { this.send({ k: 'hush' }); this.live.fill(0); }
  /** The moment the picture shows. The sound says where it is in small bursts, a little early or late, and what lies between it and the ear is only known once it plays: shown as it comes, that shakes whatever is looked at closely. So this runs evenly beside it, leans towards it, and never goes back. */
  clock = 0; private lean = 0; private behind = true;
  private tick(dt: number) {
    if (!this.playing || this.byHand || this.seen < this.serial) { this.clock = this.pos; this.lean = 0; this.behind = true; return; }
    const t = this.pos + (Math.min(0.25, (performance.now() - this.stamp) / 1000) - (this.ctx?.outputLatency ?? 0)) * this.rate, off = t - this.clock; if (Math.abs(off) > 0.3 * Math.max(1, this.rate)) { this.clock = Math.max(0, Math.min(this.length, t)); this.lean = 0; return; }
    if (this.behind && off < 0) return; /* not heard yet */ this.behind = false; this.lean += (off - this.lean) * Math.min(1, dt * 12); this.clock = Math.min(this.length, this.clock + dt * Math.max(0, this.rate + 3 * this.lean));
  }
  get position() { return this.playing && !this.byHand && this.seen >= this.serial ? Math.max(0, Math.min(this.length, this.pos + Math.min(0.25, (performance.now() - this.stamp) / 1000) * this.rate - (this.ctx?.outputLatency ?? 0) * this.rate)) : this.pos; }
  get heldLive() { return this.live; }

  /** Advance the drawable state. Keys in a score start moving just before the hammer lands. */
  update(dt: number) {
    this.time += dt; this.host?.poll(); this.tick(dt);
    if (this.playing) {
      const p = this.clock;
      while (this.pre < this.events.length && this.events[this.pre].t <= p + 0.04 * this.rate) { const e = this.events[this.pre++]; if (e.kind === 1) this.want[e.key - LOW] = 1; else if (e.kind === 2) this.pedalScore = e.v; else if (e.kind === 0) this.want[e.key - LOW] = 0; }
      while (this.hit < this.events.length && this.events[this.hit].t <= p) { const e = this.events[this.hit++]; if (e.kind === 1) this.blow(e.key - LOW); }
      if (p >= this.length - 0.02 && !this.byHand) { this.playing = false; this.send({ k: 'play', on: false }); this.want.fill(0); this.pedalScore = 0; this.onend?.(); }
    }
    const led = this.hands?.on || !!this.events.length; if (this.hands?.on) this.hands.keys(this.clock, this.under, this.want); else if (led) { if (this.of !== this.events) this.score = strokes(this.of = this.events, LOW); down(this.score, this.clock, 0, this.under, this.want); } else if (this.led) this.want.fill(0); this.led = led;
    if ((this.quiet += dt) > 0.3 && !this.freeze) { this.modes.fill(0); this.motion.still(); }
    this.motion.update(dt);
    const pd = Math.max(this.pedalLive, this.pedalScore); this.pedal += (pd - this.pedal) * Math.min(1, dt * 16); this.zones.fill(0);
    const k = (tau: number) => 1 - Math.exp(-dt / tau), M = KEYS * MODES, sub = Math.max(1, Math.ceil(dt / 0.004)), h = dt / sub;
    for (let i = 0; i < KEYS; i++) {
      const on = this.want[i] || this.live[i] ? 1 : 0;
      // Key, hammer and damper as weights on springs: the key lands, the hammer rebounds and rests on its pedestal, the damper flutters as it settles.
      if (on || this.press[i] || this.hammer[i] || this.damp[i] || this.dv[i] || this.pedal > 1e-3) for (let n = 0; n < sub; n++) {
        const wp = on ? 120 : 34, wh = on ? 95 : 52, wd = 150, drop = Math.max(this.hammer[i] > 0.35 ? 1 : this.hammer[i] / 0.35, this.pedal);
        this.pv[i] += (wp * wp * (on - this.press[i]) - 1.7 * wp * this.pv[i]) * h; this.press[i] += this.pv[i] * h; if (this.press[i] > 1) { this.press[i] = 1; this.pv[i] *= -0.22; } if (this.press[i] < 0) { this.press[i] = 0; this.pv[i] *= -0.25; }
        const rest = Math.min(on * 0.88, this.press[i] * 0.88); this.hv[i] += (wh * wh * (rest - this.hammer[i]) - 1.1 * wh * this.hv[i]) * h; this.hammer[i] += this.hv[i] * h; if (this.hammer[i] > 1) { this.hammer[i] = 1; this.hv[i] = Math.min(0, this.hv[i]); } if (this.hammer[i] < 0) { this.hammer[i] = 0; this.hv[i] *= -0.25; }
        this.dv[i] += (wd * wd * (drop - this.damp[i]) - 0.55 * wd * this.dv[i]) * h; this.damp[i] += this.dv[i] * h; if (this.damp[i] < 0) { this.damp[i] = 0; this.dv[i] *= -0.35; }
      }
      if (!on && this.press[i] < 1e-3 && this.hammer[i] < 2e-3 && Math.abs(this.hv[i]) < 0.05) this.press[i] = this.hammer[i] = this.pv[i] = this.hv[i] = 0; if (this.pedal < 1e-3 && !this.hammer[i] && this.damp[i] < 2e-3 && Math.abs(this.dv[i]) < 0.1) this.damp[i] = this.dv[i] = 0;
      if (this.live[i]) this.mine[i] = 1; else if (this.press[i] <= this.under[i] + 1e-3) this.mine[i] = 0; if (led && !this.mine[i]) { this.press[i] = this.under[i]; this.pv[i] = 0; } /* a key you let go of comes up by itself */
      const o = i * MODES, a = Math.hypot(this.modes[o], this.modes[M + o]), b = Math.hypot(this.modes[o + 1], this.modes[M + o + 1]); this.amp[i] = a; this.amp2[i] = b;
      const g = !this.struck[i] ? 0 : Math.min(1, 1.2 * Math.pow(a / ((STRING ? 0.0011 : 0.0055) * Math.exp((STRING ? -4.6 : -3.3) * i / (KEYS - 1))), 0.55)), s = g > this.glow[i] ? 1 : k(0.05); this.glow[i] += (g - this.glow[i]) * s; if (this.glow[i] < 2e-3) this.glow[i] = 0; if (this.struck[i] && g < 0.06) this.struck[i] = Math.max(0, this.struck[i] - dt);
      const z = zoneOf(i + LOW); this.zones[z] = Math.min(1, this.zones[z] + this.glow[i] * 0.42);
    }
  }
  /** Displacement of key i's tip in metres, tone bar included, `t` seconds after the last frame, ignoring decay. */
  tip(i: number, t: number) {
    let y = 0; const M = KEYS * MODES, T = tines[i];
    for (let m = 0; m < MODES; m++) if (m !== 4 || STRING) { const o = i * MODES + m, w = 2 * Math.PI * T.f[m] * t; y += (m < BAR ? 1 : this.knock * hears(i)) * (this.modes[o] * Math.cos(w) + this.modes[M + o] * Math.sin(w)); }
    return y;
  }
}
