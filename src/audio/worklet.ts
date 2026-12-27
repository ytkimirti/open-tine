import { EXTRAS, type Extras } from './extras.ts'; import { Engine, KEYS, MODES, type Ev, type Voicing } from './engine.ts'; import type { Rig } from './fx.ts'; import type { Made } from '../match/room.ts'; import type { AnySound } from '../match/sounds.ts';
declare const sampleRate: number; declare const registerProcessor: (n: string, c: unknown) => void;
declare class AudioWorkletProcessor { port: MessagePort }
export type Msg = { k: 'down'; key: number; v: number } | { k: 'up'; key: number } | { k: 'pedal'; v: number } | { k: 'load'; ev: Ev[] } | { k: 'heard'; file: ArrayBuffer | null } | { k: 'seek'; t: number } | { k: 'play'; on: boolean } | { k: 'rate'; v: number } | { k: 'rig'; r: Partial<Rig> } | { k: 'voicing'; v: Partial<Voicing> } | { k: 'tap'; v: number } | { k: 'noise'; v: number } | { k: 'knock'; v: number } | { k: 'extras'; x: Extras } | { k: 'instant'; on: boolean } | { k: 'hush' } | { k: 'sound'; s: AnySound | null; made?: Made } | { k: 'space'; wet: number; noise: number; vibrato: number };
/** Frame layout: position, vibrato left, vibrato right, level, focus, seek serial, then the engine's modal state. */
export const HEAD = 6, FRAME = HEAD + KEYS * (MODES * 2 + 1);
class Piano extends AudioWorkletProcessor {
  e = new Engine(sampleRate); n = 0; serial = 0;
  constructor() {
    super();
    this.port.onmessage = ({ data: m }: MessageEvent<Msg>) => {
      const e = this.e;
      if (m.k === 'down') e.down(m.key, m.v); else if (m.k === 'up') e.up(m.key); else if (m.k === 'pedal') e.pedal = m.v; else if (m.k === 'load') { e.load(m.ev); this.serial++; } else if (m.k === 'seek') { e.seek(m.t); this.serial++; }
      else if (m.k === 'play') e.play(m.on); else if (m.k === 'rate') e.setRate(m.v); else if (m.k === 'rig') e.setRig(m.r); else if (m.k === 'voicing') e.setVoicing(m.v); else if (m.k === 'tap') e.tap = m.v; else if (m.k === 'noise') e.noise = m.v; else if (m.k === 'knock') e.knock = m.v; else if (m.k === 'sound') { e.setSound(m.s as never, m.made); this.space(); e.space?.tape(e.playing, true); } else if (m.k === 'space') { this.wet = m.wet; this.hiss = m.noise; this.sway = m.vibrato; this.space(); } else if (m.k === 'extras') { this.extras = m.x; this.space(); } else if (m.k === 'heard') (e as { setHeard?: (f: ArrayBuffer | null) => void }).setHeard?.(m.file); else if (m.k === 'instant') { if ('instant' in e) e.instant = m.on; } else e.hush();
    };
  }
  private wet = 1; private hiss = 1; private sway = 0; private extras: Extras = EXTRAS; private space() { if ('extras' in this.e) this.e.extras = this.extras; if ('vibrato' in this.e) this.e.vibrato = this.sway; const s = this.e.space; if (s) { s.wet = this.wet; s.noise = this.hiss; s.extras = this.extras; s.rest = 6; } }
  process(_: Float32Array[][], out: Float32Array[][]) {
    const [L, R = L] = out[0]; this.e.render(L, R);
    if ((this.n += L.length) >= 1024) { this.n = 0; const f = new Float32Array(FRAME), e = this.e; f[0] = e.position; f[1] = e.fx.panL; f[2] = e.fx.panR; f[3] = e.fx.level; f[4] = e.focus; f[5] = this.serial; e.state(f, HEAD); this.port.postMessage(f, [f.buffer]); }
    return true;
  }
}
registerProcessor('open-tine', Piano);
