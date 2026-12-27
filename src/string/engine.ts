// What the shared page needs to know about the instrument, for the grand piano. tools/build.ts puts this file in the place of
// audio/engine.ts when it bundles INSTRUMENT=string, so the player, the worklet and the views are the same ones.
import { GrandEngine, GRAND, KEYS, LOW, MODES, hammerSpeed, strings, type GrandVoicing } from '../audio/grand.ts';
export { GrandEngine as Engine, KEYS, LOW, MODES, hammerSpeed, strings, type Ev } from '../audio/grand.ts';
export type Voicing = GrandVoicing;
export const STRING = true as boolean, REED = false as boolean, /** The same strings and hammers, standing up. */ UPRIGHT = process.env.INSTRUMENT === 'upright', FACTORY = GRAND, BAR = MODES, hears = (_: number) => 0;

/** The struts of the plate part the strings into five runs: the wrapped ones over the bass bridge, then four of plain wire. */
export const BASS = 20, SECTIONS = [BASS, 35, 53, 71, KEYS], ZONE_ENDS = SECTIONS;
export const zoneOf = (midi: number) => { const z = ZONE_ENDS.findIndex(e => midi - LOW < e); return z < 0 ? 4 : z; };
export const pitch = (i: number, n: number) => n * strings[i].f0 * Math.sqrt(1 + strings[i].B * n * n);
const LINE = 17, eight = (f: (m: number) => number) => Array.from({ length: MODES }, (_, m) => f(m));
/** Every string in the terms the views use: eight standing waves, each with its pitch, its shape and how hard the hammer meets it. */
export const tines = strings.map((s, i) => ({ midi: s.midi, f0: s.f0, L: s.L * 1000, spring: 0, springMass: 0, strike: s.beta * s.L * 1000, f: eight(m => pitch(i, m + 1)), hit: eight(m => Math.sin(Math.PI * (m + 1) * s.beta)), shape: eight(m => m).map(m => Array.from({ length: LINE }, (_, k) => Math.sin(Math.PI * (m + 1) * k / (LINE - 1)))) }));
export const reeds: { width: number; side: number; L: number; pyramid: number; solder: number; thick: number[]; blank: number }[] = [];

/** One blow in close-up, sample by sample. `volt` is what the microphone nearest the bass hears. */
export type Trace = { dt: number; tip: Float32Array; hammer: Float32Array; force: Float32Array; volt: Float32Array; modes: Float32Array; contact: number; speed: number; swing: number; peak: number };
export function trace(key: number, velocity: number, voicing: Voicing = FACTORY, knock = 1): Trace {
  const sr = 48000, n = Math.round(sr * 0.05), e = new GrandEngine(sr), i = key - LOW, one = new Float32Array(1), two = new Float32Array(1), s = new Float32Array(KEYS * (MODES * 2 + 1)), a = () => new Float32Array(n), t: Trace = { dt: 1 / sr, tip: a(), hammer: a(), force: a(), volt: a(), modes: new Float32Array(n * MODES), contact: 0, speed: hammerSpeed(velocity), swing: 0, peak: 0 };
  e.setVoicing(voicing); e.knock = knock; e.noise = 0; e.tap = 1; e.down(key, velocity);
  for (let x = 0; x < n; x++) {
    e.render(one, two); e.state(s); let y = 0; for (let m = 0; m < MODES; m++) { const q = t.modes[x * MODES + m] = s[i * MODES + m]; y += q * tines[i].hit[m]; }
    t.tip[x] = y; t.volt[x] = one[0]; t.force[x] = e.push; t.hammer[x] = e.hammerAt(i); if (e.push > 0) t.contact = (x + 1) / sr; t.swing = Math.max(t.swing, Math.abs(y)); t.peak = Math.max(t.peak, e.push);
  }
  return t;
}
