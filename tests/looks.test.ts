import { expect, test } from 'bun:test'; import { FIRST, LOOKS, Mood } from '../src/scene/looks.ts';
test('every light comes from above and leaves the room something to see by', () => { expect(FIRST in LOOKS).toBe(true); for (const [k, l] of Object.entries(LOOKS)) { expect(l.from[1]).toBeGreaterThan(0); expect(l.name.toLowerCase().split(' ').pop()).toBe(k); for (const x of [l.power, l.edge, l.soft, l.sky, l.lit, l.glow]) expect(x).toBeGreaterThan(0); } });
test('one light turns into another, arrives exactly, and then rests', () => {
  const a = new Mood(), b = new Mood(); a.choose('evening'); b.choose('evening', true); let n = 0; while (a.step(0.1)) expect(++n).toBeLessThan(400); expect(n).toBeGreaterThan(10); expect([...a.at]).toEqual([...b.at]); expect(a.lamp.getHex()).toBe(LOOKS.evening.lamp); const was = a.turn; a.step(0.1); expect(a.turn).toBe(was); a.choose('no such light'); expect(a.name).toBe(FIRST);
});
