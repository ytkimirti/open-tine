import { expect, test } from 'bun:test'; import { bloom, grow, Line, make } from '../src/match/room.ts'; import { FFT } from '../src/match/fft.ts'; import { readFileSync } from 'node:fs'; import { GrandEngine } from '../src/audio/grand.ts';
test('a bloom colours nothing and only takes a while to arrive', () => {
  const h = bloom([10, 10, 8, 6, 5, 5, 5, 3, 2], [40, 9000], 48000), n = 16384, r = new Float64Array(n), i = new Float64Array(n); r.set(h); new FFT(n).run(r, i, -1);
  for (let f = 60; f < 12000; f *= 1.07) { const k = Math.round(f * n / 48000); expect(Math.abs(20 * Math.log10(Math.hypot(r[k], i[k])))).toBeLessThan(0.6); }
  let all = 0, at = 0; h.forEach(x => all += x * x); const by = (ms: number) => { let e = 0; for (at = 0; at < ms * 48; at++) e += h[at] ** 2; return e / all; }; expect(by(1)).toBeLessThan(0.75); expect(by(40)).toBeGreaterThan(0.98);
});
test('knocks climb with strength, without a jump, and not without end', () => { for (const p of [1.6, 7]) for (let v = 5; v < 127; v++) { const q = grow(v + 1, p) / grow(v, p); expect(q).toBeGreaterThan(1); expect(q).toBeLessThan(1.45 * (v < 20 ? 3 : 1)); } expect(grow(127, 7)).toBeLessThan(25); });
test('the room can be as loud in the far ear as in the near one', () => { const S = JSON.parse(readFileSync(new URL('../static/sounds/keepon.json', import.meta.url), 'utf8')), e = (x: Float64Array) => x.reduce((s, v) => s + v * v, 0); const a = make(S, 48000).echo, b = make({ ...S, far: 14 }, 48000).echo; expect(b[0]).toEqual(a[0]); expect(10 * Math.log10(e(b[1]) / e(a[1]))).toBeCloseTo(14, 1); });
test('an echo is never late, whatever the size of the blocks', () => {
  const ir = Float64Array.from({ length: 9000 }, (_, k) => Math.sin(k * k * 0.37) * Math.exp(-k / 3000)), n = 12000, x = Float64Array.from({ length: n }, (_, k) => k % 1700 === 5 ? 1 : 0), y = new Float64Array(n), line = new Line(ir, new FFT(256), new FFT(4096));
  for (let at = 0, k = 0; at < n; k++) { const m = Math.min(n - at, [128, 1, 77, 128, 50][k % 5]); line.run(x.slice(at, at + m), y.subarray(at, at + m), m); at += m; }
  let off = 0; for (let z = 0; z < n; z++) { let want = 0; for (let a = 5; a <= z; a += 1700) want += ir[z - a] ?? 0; off = Math.max(off, Math.abs(y[z] - want)); } expect(off).toBeLessThan(1e-9);
});
test('keys played by hand can skip the bloom, and nothing else changes', () => {
  const S = JSON.parse(readFileSync(new URL('../static/sounds/a75-people.json', import.meta.url), 'utf8')), made = make(S, 48000);
  const go = (instant: boolean, act: (e: GrandEngine) => void) => { const e = new GrandEngine(48000), o = new Float32Array(48000), R = new Float32Array(48000); e.setSound(S, made); e.space!.noise = 0; e.instant = instant; act(e); for (let i = 0; i < o.length; i += 128) e.render(o.subarray(i, i + 128), R.subarray(i, i + 128)); return o; };
  const sum = (a: Float32Array, to: number) => a.subarray(0, to).reduce((s, v) => s + v * v, 0), hand = (e: GrandEngine) => e.down(60, 0.6), song = (e: GrandEngine) => { e.playing = true; e.load([{ t: 0, kind: 1, key: 60, v: 0.6 }]); };
  const now = go(true, hand), exact = go(false, hand); expect(sum(now, 144)).toBeGreaterThan(sum(exact, 144) * 3); expect(Math.abs(10 * Math.log10(sum(now, 48000) / sum(exact, 48000)))).toBeLessThan(2); expect(go(true, song)).toEqual(go(false, song));
}, 60000);
