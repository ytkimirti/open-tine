// How keys go down and come up.
import { expect, test } from 'bun:test'; import { RISE, down, strokes, sunk } from '../src/audio/touch.ts'; import { KEYS, LOW } from '../src/audio/engine.ts';
const on = (t: number, key: number, v = 0.5) => ({ t, kind: 1 as const, key, v }), off = (t: number, key: number) => ({ t, kind: 0 as const, key, v: 0 });
test('a soft note takes its key down slowly and a loud one fast, as measured on real grands', () => {
  const ms = (v: number) => { const [n] = strokes([on(1, 60, v), off(2, 60)], LOW); return (n.b - n.s) * 1000; }; expect(ms(0.2)).toBeGreaterThan(140); expect(ms(0.2)).toBeLessThan(200); expect(ms(0.5)).toBeGreaterThan(70); expect(ms(0.5)).toBeLessThan(110); expect(ms(1)).toBeGreaterThan(18); expect(ms(1)).toBeLessThan(40);
});
test('a key moves unevenly: a jolt, a hang, a fall, a bounce at both ends', () => {
  const all = strokes(Array.from({ length: 40 }, (_, k) => [on(1 + k, 40 + k, 0.35), off(1.5 + k, 40 + k)]).flat(), 0); for (const n of all) {
    const at = (t: number) => { const d = sunk(n, t); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(1); return d; }, T = n.b - n.s, speed = (x: number) => at(n.s + (x + 0.01) * T) - at(n.s + (x - 0.01) * T); expect(at(n.s)).toBe(0); expect(at(n.b)).toBeGreaterThan(0.97); expect(speed(0.26)).toBeGreaterThan(speed(0.45) * 1.15); expect(speed(0.95)).toBeGreaterThan(speed(0.45) * 2);
    const held = Array.from({ length: 40 }, (_, k) => at(n.b + 0.001 + k * 0.002)); expect(Math.min(...held)).toBeGreaterThan(0.9); expect(held.some((d, k) => k && d > held[k - 1] + 1e-4)).toBe(true); const up = Array.from({ length: 80 }, (_, k) => at(n.e + (n.r - n.e) * k / 80)); expect(up.some((d, k) => k && d > up[k - 1] + 1e-3)).toBe(true); expect(at(n.r)).toBe(0);
    for (let t = n.s; t < n.r; t += 1 / 1000) expect(Math.abs(at(t + 1 / 1000) - at(t))).toBeLessThan(0.06); }
});
test('a key comes up more slowly than it was let go of, but in time to be struck again', () => {
  const [n] = strokes([on(1, 60), off(2, 60)], LOW); expect(n.r - n.e).toBeCloseTo(RISE, 6); let was = 1; for (let t = n.e; t <= n.r; t += 1 / 120) { const d = sunk(n, t); if (t < n.e + RISE * 0.7) expect(d).toBeLessThanOrEqual(was); expect(was - d).toBeLessThan(0.15); expect(d).toBeLessThan(was + 0.07); was = d; }
  const all = strokes(Array.from({ length: 20 }, (_, k) => [on(1 + k * 0.09, 60, 0.6), off(1.08 + k * 0.09, 60)]).flat(), LOW); expect(all.length).toBe(20); all.forEach((q, k) => { expect(q.b).toBeGreaterThan(q.s); expect(q.r).toBeGreaterThan(q.e); expect(Math.abs(q.b - (1 + k * 0.09))).toBeLessThan(0.03); if (k) expect(q.s).toBeGreaterThanOrEqual(all[k - 1].e); });
  const press = new Float32Array(KEYS), held = new Uint8Array(KEYS); down(all, 1.01, 0, press, held); expect(press[60 - LOW]).toBeGreaterThan(0.9); down(all, 9, 0, press, held); expect(Math.max(...press)).toBe(0);
});
