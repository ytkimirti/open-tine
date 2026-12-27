// How keys go down and come up.
import { expect, test } from 'bun:test'; import { RISE, down, strokes, sunk } from '../src/audio/touch.ts'; import { KEYS, LOW } from '../src/audio/engine.ts';
const on = (t: number, key: number, v = 0.5) => ({ t, kind: 1 as const, key, v }), off = (t: number, key: number) => ({ t, kind: 0 as const, key, v: 0 });
test('a soft note takes its key down slowly and a loud one fast, as measured on real grands', () => {
  const ms = (v: number) => { const [n] = strokes([on(1, 60, v), off(2, 60)], LOW); return (n.b - n.s) * 1000; }; expect(ms(0.2)).toBeGreaterThan(140); expect(ms(0.2)).toBeLessThan(200); expect(ms(0.5)).toBeGreaterThan(70); expect(ms(0.5)).toBeLessThan(110); expect(ms(1)).toBeGreaterThan(18); expect(ms(1)).toBeLessThan(40);
});
test('a key comes up more slowly than it was let go of, but in time to be struck again', () => {
  const [n] = strokes([on(1, 60), off(2, 60)], LOW); expect(n.r - n.e).toBeCloseTo(RISE, 6); let was = 1; for (let t = n.e; t <= n.r; t += 1 / 120) { const d = sunk(n, t); expect(d).toBeLessThanOrEqual(was); expect(was - d).toBeLessThan(0.11); was = d; }
  const all = strokes(Array.from({ length: 20 }, (_, k) => [on(1 + k * 0.09, 60, 0.6), off(1.08 + k * 0.09, 60)]).flat(), LOW); expect(all.length).toBe(20); all.forEach((q, k) => { expect(q.b).toBeGreaterThan(q.s); expect(q.r).toBeGreaterThan(q.e); expect(Math.abs(q.b - (1 + k * 0.09))).toBeLessThan(0.03); if (k) expect(q.s).toBeGreaterThanOrEqual(all[k - 1].e); });
  const press = new Float32Array(KEYS), held = new Uint8Array(KEYS); down(all, 1.01, 0, press, held); expect(press[60 - LOW]).toBeGreaterThan(0.9); down(all, 9, 0, press, held); expect(Math.max(...press)).toBe(0);
});
