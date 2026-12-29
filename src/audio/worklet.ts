import { EXTRAS, type Extras } from './extras.ts'; import { Engine, KEYS, MODES, type Ev, type Voicing } from './engine.ts'; import type { Rig } from './fx.ts'; import type { Made } from '../match/room.ts'; import type { AnySound } from '../match/sounds.ts';
declare const sampleRate: number; declare const registerProcessor: (n: string, c: unknown) => void;
declare class AudioWorkletProcessor { port: MessagePort }
export type Msg = { k: 'down'; key: number; v: number } | { k: 'up'; key: number } | { k: 'pedal'; v: number } | { k: 'load'; ev: Ev[] } | { k: 'heard'; file: ArrayBuffer | null } | { k: 'seek'; t: number } | { k: 'play'; on: boolean } | { k: 'rate'; v: number } | { k: 'rig'; r: Partial<Rig> } | { k: 'voicing'; v: Partial<Voicing> } | { k: 'tap'; v: number } | { k: 'noise'; v: number } | { k: 'knock'; v: number } | { k: 'extras'; x: Extras } | { k: 'instant'; on: boolean } | { k: 'hush' } | { k: 'sound'; s: AnySound | null; made?: Made } | { k: 'space'; wet: number; noise: number; vibrato: number };
/** Sent once a second: ms of work and of sound since the last one, the longest single piece of work, and by how many ms the speakers have run dry. */
export type Load = { work: number; sound: number; worst: number; lost: number };
/** Frame layout: position, vibrato left, vibrato right, level, focus, seek serial, then the engine's modal state. */
export const HEAD = 6, FRAME = HEAD + KEYS * (MODES * 2 + 1);
class Piano extends AudioWorkletProcessor {
  e = new Engine(sampleRate); n = 0; serial = 0;
  constructor() {
    super();
    this.port.onmessage = ({ data: m }: MessageEvent<Msg>) => {
      const e = this.e;
      if (m.k === 'down') e.down(m.key, m.v); else if (m.k === 'up') e.up(m.key); else if (m.k === 'pedal') e.foot(m.v); else if (m.k === 'load') { e.load(m.ev); this.serial++; } else if (m.k === 'seek') { e.seek(m.t); this.serial++; }
      else if (m.k === 'play') e.play(m.on); else if (m.k === 'rate') e.setRate(m.v); else if (m.k === 'rig') e.setRig(m.r); else if (m.k === 'voicing') e.setVoicing(m.v); else if (m.k === 'tap') e.tap = m.v; else if (m.k === 'noise') e.noise = m.v; else if (m.k === 'knock') e.knock = m.v; else if (m.k === 'sound') { e.setSound(m.s as never, m.made); this.space(); e.space?.tape(e.playing, true); } else if (m.k === 'space') { this.wet = m.wet; this.hiss = m.noise; this.sway = m.vibrato; this.space(); } else if (m.k === 'extras') { this.extras = m.x; this.space(); } else if (m.k === 'heard') (e as { setHeard?: (f: ArrayBuffer | null) => void }).setHeard?.(m.file); else if (m.k === 'instant') { if ('instant' in e) e.instant = m.on; } else e.hush();
    };
  }
  private wet = 1; private hiss = 1; private sway = 0; private extras: Extras = EXTRAS; private space() { if ('extras' in this.e) this.e.extras = this.extras; if ('vibrato' in this.e) this.e.vibrato = this.sway; const s = this.e.space; if (s) { s.wet = this.wet; s.noise = this.hiss; s.extras = this.extras; s.rest = 6; } }
  private load: Load = { work: 0, sound: 0, worst: 0, lost: 0 }; private heard = 0; private last = 0; private lag = Infinity; private usual = Infinity;
  /** Most clocks here only count whole milliseconds, which evens out over the few hundred pieces of a second. When the clock on the wall runs ahead of the sound for good, there was a gap in it. */
  private weigh(from: number, n: number) {
    const to = clock(), l = this.load, ms = n / sampleRate * 1000; if (from - this.last > 500) this.lag = this.usual = Infinity; /* it had been stopped */ this.last = from; l.work += to - from; l.worst = Math.max(l.worst, to - from); l.sound += ms; this.heard += ms; this.lag = Math.min(this.lag, from - this.heard);
    if (l.sound < 1000) return; const more = this.lag - this.usual; if (more > 4) l.lost = more; this.usual = this.lag; this.lag = Infinity; this.port.postMessage(l); this.load = { work: 0, sound: 0, worst: 0, lost: 0 };
  }
  process(_: Float32Array[][], out: Float32Array[][]) {
    const [L, R = L] = out[0], from = clock(); this.e.render(L, R); this.weigh(from, L.length);
    if ((this.n += L.length) >= 1024) { this.n = 0; const f = new Float32Array(FRAME), e = this.e; f[0] = e.position; f[1] = e.fx.panL; f[2] = e.fx.panR; f[3] = e.fx.level; f[4] = e.focus; f[5] = this.serial; e.state(f, HEAD); this.port.postMessage(f, [f.buffer]); }
    return true;
  }
}
const clock = () => globalThis.performance?.now?.() ?? Date.now();
registerProcessor('open-tine', Piano);
