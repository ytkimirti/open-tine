import { expect, test } from 'bun:test'; import { LONG, pleat, rail } from '../src/scene/hall.ts'; import { Mood } from '../src/scene/looks.ts';
test('the curtain hangs in one piece round the piano, its pleats turned inwards', () => {
  let was = rail(0); for (let s = 5; s < LONG; s += 5) { const r = rail(s); expect(Math.hypot(r[0] - was[0], r[1] - was[1])).toBeLessThan(5.01); expect(Math.hypot(r[2], r[3])).toBeCloseTo(1, 6); expect(r[2] * (390 - r[0]) + r[3] * (1500 - r[1])).toBeGreaterThan(0); const d = pleat(s, 1500); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(160); was = r; }
});
test('colour goes with the black and white light and comes back with any other', () => { const m = new Mood(); expect(m.grey).toBe(0); m.choose('kongsberg'); for (let i = 0; i < 400 && m.step(0.1); i++); expect(m.grey).toBeGreaterThan(0.99); m.choose('lamp', true); expect(m.grey).toBe(0); });
