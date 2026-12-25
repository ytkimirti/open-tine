// The reed piano, which runs the same engine with INSTRUMENT=reed: bun run test does both.
import { describe, expect, test } from 'bun:test';
import { Engine, KEYS, LOW, REED, flux, middle, reeds, setting, tines, trace } from '../src/audio/engine.ts';
const play = (e: Engine, s: number, block = 128) => { const n = Math.round(s * e.sr), L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i += block) e.render(L.subarray(i, Math.min(n, i + block)), R.subarray(i, Math.min(n, i + block))); return L; };
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const tone = (x: Float32Array, f: number) => { let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / x.length), w = 2 * Math.PI * f / 48000 * i; re += h * x[i] * Math.cos(w); im += h * x[i] * Math.sin(w); } return Math.hypot(re, im); };
describe.if(REED)('reed piano', () => {
  test('64 reeds, each tuned by its solder', () => { expect([KEYS, LOW, tines.length, reeds.length]).toEqual([64, 33, 64, 64]); reeds.forEach((r, i) => { expect(r.midi).toBe(i + LOW); expect(Math.abs(1200 * Math.log2(r.f[0] / (440 * 2 ** ((r.midi - 69) / 12))))).toBeLessThan(0.01); expect(r.solder).toBeGreaterThan(5); }); });
  test('capacitance grows as a reed rises into its slot and evens out once it fills it', () => { for (const i of [0, 12, 24, 36]) { const { offset, gap } = setting(i, 0), m = middle(i), steep = (u: number) => (flux(u + 1e-5, 0, gap, i) - flux(u - 1e-5, 0, gap, i)) / 2e-5;
    expect(offset).toBeLessThan(m); expect(m - offset).toBeLessThan(1.1e-3); expect(flux(m, 0, gap, i)).toBeGreaterThan(flux(offset - 1e-3, 0, gap, i)); expect(steep(offset)).toBeGreaterThan(Math.abs(steep(m))); } });
  test('hard bass notes are mostly overtones, soft high notes mostly fundamental', () => {
    // Greg Sullivan's EP200: at A1 fortissimo the fundamental is 19 dB below the strongest harmonic, at C sharp 5 every harmonic is at least 15 dB below it.
    const go = (k: number, v: number) => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(k, v); play(e, 0.05); const x = play(e, 0.35), f = reeds[k - LOW].f0; return [1, 2, 3, 4, 5, 6].map(h => 20 * Math.log10(tone(x, f * h))); };
    const a = go(33, 1), b = go(73, 0.5); expect(Math.max(...a) - a[0]).toBeGreaterThan(8); expect(b[0] - Math.max(...b.slice(1))).toBeGreaterThan(15);
  });
  test('harder strikes are louder', () => { const go = (v: number) => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(60, v); return rms(play(e, 0.4)); }; expect(go(0.9)).toBeGreaterThan(go(0.25) * 2); });
  test('dampers stop the reed, the pedal holds it', () => { const go = (ped: number) => { const e = new Engine(48000); e.noise = 0; e.tap = 1; e.pedal = ped; e.down(60, 0.6); play(e, 0.3); e.up(60); play(e, 0.4); return rms(play(e, 0.1)); }; expect(go(0)).toBeLessThan(go(1) * 0.01); });
  test('stays finite and in range at every extreme', () => { for (const x of [0, 1]) for (const gap of [0.55, 2.2]) { const e = new Engine(44100); e.setRig({ volume: 1, bass: 1, treble: 1, drive: x, vibrato: x, phaser: x, chorus: x, echo: x, room: 1, cabinet: x }); e.setVoicing({ gap, offset: x * 2, hardness: x * 2 - 1, age: x }); for (let k = 0; k < 12; k++) e.down(34 + k * 5, 1); const y = play(e, 1); expect(y.every(v => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true); expect(rms(y)).toBeGreaterThan(0.01); } });
  test('one blow, one contact', () => { const t = trace(57, 0.6, {}); expect(t.peak).toBeGreaterThan(1); expect(t.contact).toBeGreaterThan(3e-4); expect(t.contact).toBeLessThan(0.02); });
});
