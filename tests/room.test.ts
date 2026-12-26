import { expect, test } from 'bun:test'; import { bloom, grow, make } from '../src/match/room.ts'; import { FFT } from '../src/match/fft.ts'; import { readFileSync } from 'node:fs';
test('a bloom colours nothing and only takes a while to arrive', () => {
  const h = bloom([10, 10, 8, 6, 5, 5, 5, 3, 2], [40, 9000], 48000), n = 16384, r = new Float64Array(n), i = new Float64Array(n); r.set(h); new FFT(n).run(r, i, -1);
  for (let f = 60; f < 12000; f *= 1.07) { const k = Math.round(f * n / 48000); expect(Math.abs(20 * Math.log10(Math.hypot(r[k], i[k])))).toBeLessThan(0.6); }
  let all = 0, at = 0; h.forEach(x => all += x * x); const by = (ms: number) => { let e = 0; for (at = 0; at < ms * 48; at++) e += h[at] ** 2; return e / all; }; expect(by(1)).toBeLessThan(0.75); expect(by(40)).toBeGreaterThan(0.98);
});
test('knocks climb with strength, without a jump, and not without end', () => { for (const p of [1.6, 7]) for (let v = 5; v < 127; v++) { const q = grow(v + 1, p) / grow(v, p); expect(q).toBeGreaterThan(1); expect(q).toBeLessThan(1.45 * (v < 20 ? 3 : 1)); } expect(grow(127, 7)).toBeLessThan(25); });
test('the room can be as loud in the far ear as in the near one', () => { const S = JSON.parse(readFileSync(new URL('../static/sounds/keepon.json', import.meta.url), 'utf8')), e = (x: Float64Array) => x.reduce((s, v) => s + v * v, 0); const a = make(S, 48000).echo, b = make({ ...S, far: 14 }, 48000).echo; expect(b[0]).toEqual(a[0]); expect(10 * Math.log10(e(b[1]) / e(a[1]))).toBeCloseTo(14, 1); });
