// A performance played from what its record holds: the file is read right, and it only takes over where it should.
import { expect, test } from 'bun:test'; import { GrandEngine } from '../src/audio/grand.ts'; import { Heard } from '../src/match/heard.ts'; import { EXTRAS } from '../src/audio/extras.ts';
const SR = 48000, TAU = Math.PI * 2, S = JSON.parse(await Bun.file(new URL('../static/sounds/evans-alone.json', import.meta.url)).text());
const rms = (a: Float32Array, i = 0, j = a.length) => { let s = 0; i = Math.round(i); j = Math.round(j); for (let k = i; k < j; k++) s += a[k] ** 2; return Math.sqrt(s / (j - i)); };
/** Middle C at 1 s with one overtone of one wave, its damper falling at 2 s, and a blow whose picture is empty but for one line. */
const file = (o: { noise?: number; haze?: number; end?: number; again?: number } = {}) => {
  const F = 13, B = 52, bands = [0, 5, 8, 10, 12, 14, 17, 20, 24, 29, 35, 42, 52], pic = new Uint8Array(F * B); if (o.noise) for (let f = 0; f < F; f++) pic[f * B + 12] = o.noise;
  const row = [39, 0, 440, 0.005, 0.01, 0, 0, 0, 0, 2, 2, 2, 2, 0.1, 0, 0, 0.05, ...Array(12).fill(0)], A: [string, string, ArrayBufferView & ArrayLike<number>][] = [['parts', 'f4', Float32Array.from(row)], ['at', 'f8', Float64Array.of(1)], ['end', 'f4', Float32Array.of(o.end ?? 2)], ['again', 'f4', Float32Array.of(o.again ?? 1e5)], ['key', 'u1', Uint8Array.of(39)], ['count', 'u1', Uint8Array.of(1)], ['index', 'u2', Uint16Array.of(0)], ['size', 'u1', Uint8Array.of(200, 64, 0, 0, 0, 0, 0, 0)],
    ['hits', 'f8', Float64Array.of(1)], ['level', 'u1', new Uint8Array(36).fill(100)], ['hkeys', 'u1', Uint8Array.of(1)], ['hkey', 'u1', Uint8Array.of(0)], ['hsize', 'u1', Uint8Array.of(200)], ['picture', 'u1', pic], ['ears', 'f4', new Float32Array(B * 2).fill(0.5)]];
  let at = 0; const parts: Record<string, [string, number, number]> = {}, body: [number, ArrayBufferView][] = []; for (const [n, t, a] of A) { at = Math.ceil(at / 8) * 8; parts[n] = [t, at, a.length]; body.push([at, a]); at += a.byteLength; }
  let h = JSON.stringify({ v: 1, ways: 4, row: row.length, cut: Array(88).fill(4), damp: [26, 6, 0.05, 0.02], haze: [o.haze ?? -200, 60], low: -60, bands, keys: 1, frames: F, bins: B, top: 1750, parts }); while ((h.length + 4) % 8) h += ' ';
  const out = new Uint8Array(4 + h.length + at); new DataView(out.buffer).setUint32(0, h.length, true); out.set(new TextEncoder().encode(h), 4); for (const [o, a] of body) out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), 4 + h.length + o); return out.buffer;
};
const alone = (f: ArrayBuffer, s: number, by = 1, sizes = [128], from = 0, slow?: number) => { const h = new Heard(f, SR); if (slow !== undefined) h.slow = () => slow; const n = s * SR, L = new Float32Array(n), R = new Float32Array(n); h.seek(from); for (let i = 0, k = 0; i < n; k++) { const m = Math.min(sizes[k % sizes.length], n - i); h.run(L, R, i, m, from + i * by / SR, by / SR, true); i += m; } return [L, R] as const; };
test('a wave comes out exactly as written, whatever the block size, and stops with its damper', () => {
  const [L, R] = alone(file(), 3), [M] = alone(file(), 3, 1, [128, 37, 5]); let off = 0, uneven = 0;
  for (let i = Math.round(1.03 * SR); i < 1.9 * SR; i++) { const t = i / SR - 1, e = Math.exp(-2 * t), p = TAU * 440 * t + Math.PI / 2; off = Math.max(off, Math.abs(L[i] - 0.1 * e * Math.cos(p)), Math.abs(R[i] + 0.05 * e * Math.sin(p))); uneven = Math.max(uneven, Math.abs(L[i] - M[i])); }
  expect(off).toBeLessThan(2e-4); expect(uneven).toBeLessThan(2e-4); expect(rms(L, 0, 1.004 * SR)).toBe(0); expect(rms(L, 2.45 * SR, 3 * SR)).toBeLessThan(rms(L, 1.7 * SR, 1.9 * SR) * 0.1);
});
test('a note whose damper falls before it sounds is already quiet by as much, and as evenly in any block size', () => {
  const D = (t: number) => (1 + 1.6 * 39 / 68) * (6 * t + 26 * 0.05 * (1 - Math.exp(-t / 0.05))); // the damper of the file above
  for (const end of [0.95, 1.01]) { const [L] = alone(file({ end }), 1.4), [M] = alone(file({ end }), 1.4, 1, [128, 37, 5]); let off = 0, uneven = 0; for (let i = Math.round(1.02 * SR); i < 1.3 * SR; i++) { const t = i / SR - 1; off = Math.max(off, Math.abs(L[i] - 0.1 * Math.exp(-2 * t - D(i / SR - end)) * Math.cos(TAU * 440 * t + Math.PI / 2))); uneven = Math.max(uneven, Math.abs(L[i] - M[i])); } expect(off).toBeLessThan(1.5e-3); expect(uneven).toBeLessThan(1.5e-3); }
});
test('a second after its blow a wave fades no faster than its string', () => {
  const [L] = alone(file({ end: 9 }), 5, 1, [128], 0, 0.5), at = (t: number) => rms(L, (1 + t) * SR, (1 + t) * SR + 4800); expect(at(0.8) / at(0.4)).toBeCloseTo(Math.exp(-0.8), 2); expect(at(3) / at(1.1)).toBeCloseTo(Math.exp(-0.95), 2);
  const [M] = alone(file({ end: 9 }), 5, 1, [128], 0, 9); expect(rms(M, 4 * SR, 4.1 * SR) / rms(M, 2.1 * SR, 2.2 * SR)).toBeCloseTo(Math.exp(-3.8), 2);
});
test('the next blow quietens a wave without a click', () => { const [L] = alone(file({ end: 9, again: 1.5 }), 2), bend = (a: number, b: number) => { let m = 0; for (let i = Math.round(a * SR); i < b * SR; i++) m = Math.max(m, Math.abs(L[i + 1] - 2 * L[i] + L[i - 1])); return m; }; expect(rms(L, 1.51 * SR, 1.53 * SR)).toBeLessThan(rms(L, 1.47 * SR, 1.49 * SR) * 0.6); expect(bend(1.495, 1.51)).toBeLessThan(bend(1.45, 1.49) * 2); });
test('at half speed it comes at twice the time and at the same pitch; past the blow nothing starts', () => { const [L] = alone(file(), 3, 0.5); expect(rms(L, 0, 2.004 * SR)).toBe(0); expect(rms(L, 2.05 * SR, 2.2 * SR)).toBeGreaterThan(0.03); expect(rms(alone(file(), 1, 1, [128], 1.5)[0])).toBe(0); });
test('the noise of a blow lies around it and in its band', () => { const [L] = alone(file({ noise: 200 }), 2), [M] = alone(file(), 2), d = L.map((x, i) => x - M[i]); expect(rms(d, 0, 0.98 * SR)).toBe(0); expect(rms(d, 0.99 * SR, 1.05 * SR)).toBeGreaterThan(1e-5); expect(rms(d, 1.2 * SR, 2 * SR)).toBeLessThan(1e-10); });
test('in the piano it takes over the low overtones of the piece and of nothing else', () => {
  const go = (f: ArrayBuffer | null, wet = 1, hand = false) => { const e = new GrandEngine(SR), L = new Float32Array(1.5 * SR), R = new Float32Array(1.5 * SR); e.setSound(S); e.space!.wet = wet; e.space!.extras = e.extras = { ...EXTRAS, hiss: 0, grain: 0, thump: 0, tick: 0, keys: 0, ring: 0 }; if (!hand) e.load([{ t: 1, kind: 1, key: 60, v: 0.6, end: 2 }]); e.setHeard(f); e.play(true); for (let i = 0; i < L.length; i += 128) { if (hand && i === 375 * 128) e.down(60, 0.6); e.render(L.subarray(i, i + 128), R.subarray(i, i + 128)); } return L; };
  const at = (x: Float32Array, f: number) => { let a = 0, b = 0; for (let i = Math.round(1.05 * SR); i < 1.45 * SR; i++) { a += x[i] * Math.cos(TAU * f * i / SR); b += x[i] * Math.sin(TAU * f * i / SR); } return Math.hypot(a, b) / (0.4 * SR) * 2; };
  const old = go(null), now = go(file()), f0 = 261.6; const peak = (x: Float32Array, f: number) => Math.max(...Array.from({ length: 41 }, (_, k) => at(x, f - 10 + k / 2)));
  expect(peak(now, 440)).toBeGreaterThan(0.02); expect(peak(old, 440)).toBeLessThan(peak(now, 440) * 0.05); expect(peak(now, f0)).toBeLessThan(peak(old, f0) * 0.1); expect(peak(now, f0 * 5)).toBeGreaterThan(peak(old, f0 * 5) * 0.8);
  expect(go(file(), 0.5)).toEqual(go(null, 0.5)); expect(peak(go(file(), 1, true), f0)).toBeGreaterThan(peak(old, f0) * 0.5);
}, 60000);
