import { expect, test } from 'bun:test';
import { Engine, KEYS, LOW, flux, tines, trace, type Ev } from '../src/audio/engine.ts'; import { events, parse } from '../src/music/midi.ts'; import { wav } from '../src/audio/wav.ts'; import pieces from '../src/music/pieces.json';
const play = (e: Engine, s: number, block = 128) => { const n = Math.round(s * e.sr), L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i += block) e.render(L.subarray(i, Math.min(n, i + block)), R.subarray(i, Math.min(n, i + block))); return L; };
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);

test('73 tines, each tuned by its spring', () => { expect(tines.length).toBe(KEYS); tines.forEach((t, i) => { expect(t.midi).toBe(i + LOW); expect(Math.abs(1200 * Math.log2(t.f0 * t.ratio[0] / (440 * 2 ** ((t.midi - 69) / 12))))).toBeLessThan(1); expect(Math.abs(t.L - t.chart)).toBeLessThan(4); }); });
test('notes sound at the right pitch', () => {
  for (const k of [40, 60, 76, 93]) {
    const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(k, 0.3); play(e, 0.3); const x = play(e, 1), f = tines[k - LOW].f0; let best = 0, at = 0;
    for (let c = -30; c <= 30; c += 2) { const w = 2 * Math.PI * f * 2 ** (c / 1200) / 48000; let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / x.length); re += h * x[i] * Math.cos(w * i); im += h * x[i] * Math.sin(w * i); } const m = Math.hypot(re, im); if (m > best) { best = m; at = c; } }
    expect(Math.abs(at)).toBeLessThanOrEqual(4);
  }
});
test('harder strikes are louder and brighter', () => { const hi = (v: number) => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(52, v); const x = play(e, 0.4); let d = 0; for (let i = 1; i < x.length; i++) d += (x[i] - x[i - 1]) ** 2; return { r: rms(x), b: Math.sqrt(d / x.length) / rms(x) }; }; const a = hi(0.2), b = hi(0.9); expect(b.r).toBeGreaterThan(a.r * 2.5); expect(b.b).toBeGreaterThan(a.b * 1.3); });
test('dampers stop the tine, the pedal holds it', () => { const go = (ped: number) => { const e = new Engine(48000); e.noise = 0; e.tap = 1; e.pedal = ped; e.down(60, 0.6); play(e, 0.3); e.up(60); play(e, 0.4); return rms(play(e, 0.1)); }; expect(go(0)).toBeLessThan(go(1) * 0.01); });
test('silent tines go to sleep', () => { const e = new Engine(48000); e.down(80, 0.5); play(e, 0.1); e.up(80); play(e, 1); expect(e.live.reduce((a, b) => a + b, 0)).toBe(0); });
test('block size does not change the result', () => { const ev: Ev[] = pieces[0].ev.slice(0, 60).map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key, v: v / 127 })); const go = (b: number) => { const e = new Engine(48000); e.playing = true; e.load(ev); return play(e, 2, b); }; const a = go(128), b = go(4096); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); expect(d).toBeLessThan(2e-3); });
test('every rig extreme stays finite and in range', () => { for (const x of [0, 1]) for (const g of [0.55, 2.2]) { const e = new Engine(44100); e.setRig({ volume: 1, bass: 1, treble: 1, drive: x, vibrato: x, rate: 9, phaser: x, chorus: x, echo: x, room: 1, cabinet: x }); e.setVoicing({ gap: g, offset: x * 2, hardness: x * 2 - 1 }); for (let k = 0; k < 12; k++) e.down(30 + k * 6, 1); const y = play(e, 1.5); expect(y.every(v => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true); } });
test('flux peaks in front of the pole', () => { expect(flux(0, 0, 1.5e-3)).toBeGreaterThan(flux(1e-3, 0, 1.5e-3)); expect(flux(0, 0, 1e-3)).toBeGreaterThan(flux(0, 0, 2e-3)); expect(flux(1e-3, 0, 1e-3)).toBeCloseTo(flux(-1e-3, 0, 1e-3), 12); });
test('a strike trace has one short contact', () => { const t = trace(57, 0.6, { offset: 0, gap: 1, hardness: 0 }); expect(t.peak).toBeGreaterThan(1); expect(t.contact).toBeGreaterThan(2e-4); expect(t.contact).toBeLessThan(0.01); });
test('pieces are playable', () => { for (const p of pieces) { const on = new Set<number>(); let last = 0; for (const [t, kind, key] of p.ev) { expect(t).toBeGreaterThanOrEqual(last); last = t; if (kind === 1) { expect(key >= LOW && key < LOW + KEYS).toBe(true); expect(on.has(key)).toBe(false); on.add(key); } else if (kind === 0) on.delete(key); } expect(on.size).toBe(0); } });
test('MIDI import folds notes into range and rejects other files', () => {
  const b = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 19, 0, 0x90, 60, 100, 96, 60, 0, 0, 0x90, 21, 80, 96, 0x80, 21, 0, 0, 0xff, 0x2f, 0], a = new Uint8Array(b); a[21] = b.length - 22;
  const m = parse(a.buffer), e = events(m.notes); expect(m.notes.length).toBe(2); expect(m.notes[0].d).toBeCloseTo(0.5, 3); expect(e.filter(x => x.kind === 1).map(x => x.key)).toEqual([60, 33]); expect(() => parse(new ArrayBuffer(40))).toThrow('not a standard MIDI');
});
test('WAV header matches its data', () => { const d = new DataView(wav(new Float32Array(100), new Float32Array(100), 48000, 24)); expect(d.byteLength).toBe(644); expect(d.getUint32(40, true)).toBe(600); });
