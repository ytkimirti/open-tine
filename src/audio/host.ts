// Inside the plugin there is no AudioWorklet: the plugin makes the sound, and this carries the same messages to it
// and brings back the same frames, with the keys the host is holding and the plugin's parameters added at the end.
import { FACTORY, KEYS, MODES, REED, type Voicing } from './engine.ts'; import { flat, type Rig } from './fx.ts'; import type { Msg } from './worklet.ts'; import { backend } from './hosted.ts';
const HEAD = 6, STATE = KEYS * (MODES * 2 + 1), NAMES = [...Object.keys(flat), ...Object.keys(FACTORY)];
export type Settings = { rig: Rig; voicing: Voicing; noise: number; knock: number };
export class Host {
  private asking = false; private version = -1; held = new Uint8Array(KEYS); pedal = 0;
  port = { postMessage: (m: Msg | { k: 'hello'; reed: boolean }) => backend!.emitEvent('msg', m) };
  private since = 0; private met = false;
  constructor(readonly onframe: (f: Float32Array) => void, readonly onsettings: (s: Settings) => void, readonly onother: () => void) { this.hello(); }
  /** Tell the host which piano is on the page. */
  hello() { this.port.postMessage({ k: 'hello', reed: REED }); this.version = -1; this.met = false; this.since = performance.now(); }
  /** Ask for the newest frame, once per drawn frame and never twice at a time. */
  poll() {
    if (this.asking) return; this.asking = true;
    fetch('live.bin').then(r => r.arrayBuffer()).then(b => {
      const f = new Float32Array(b), keys = HEAD + STATE, at = keys + KEYS + 1;
      if ((f[at + 1] === 1) !== REED || f.length < at + 2 + NAMES.length) { this.asking = false; if (this.met || performance.now() - this.since > 1000) { this.met = false; this.since = performance.now(); this.onother(); } return; } this.met = true; // the host has switched to the other piano, or has not switched to this one yet
      for (let i = 0; i < KEYS; i++) this.held[i] = f[keys + i]; this.pedal = f[keys + KEYS]; this.onframe(f.subarray(0, keys));
      if (f[at] !== this.version) { this.version = f[at]; const v = Object.fromEntries(NAMES.map((n, i) => [n, f[at + 2 + i]])), pick = (o: object) => Object.fromEntries(Object.keys(o).map(k => [k, v[k]])); this.onsettings({ rig: pick(flat) as Rig, voicing: pick(FACTORY) as Voicing, noise: f[at + 2 + NAMES.length], knock: f[at + 3 + NAMES.length] }); }
      this.asking = false;
    }).catch(() => { this.asking = false; });
  }
}
