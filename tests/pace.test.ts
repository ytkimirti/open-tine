import { expect, test } from 'bun:test'; import { Pace } from '../src/scene/pace.ts';
/** A screen and a graphics card that needs `fixed` ms, and `points` ms more for a picture of full size. Pictures come on a beat, up to two of them under way. */
function play(p: Pace, seconds: number, hz: number, fixed: number, points: number) {
  const beat = 1 / hz; let t = 0, free = 0, sizes = 0, shown = 0, lateFrom = 0; const end = seconds; while (t < end) { free = Math.max(free, t) + (fixed + points * p.scale ** 2) / 1000; let next = t + beat; while (free - next > beat * 0.999) next += beat; const dt = next - t; t = next; shown++; if (p.next(dt)) sizes++; if (t > end - 2 && !lateFrom) { lateFrom = shown; } } return { fps: (shown - lateFrom) / 2, sizes };
}
test('a quick machine keeps every point', () => { const p = new Pace(), r = play(p, 20, 120, 2, 4); expect(p.scale).toBe(1); expect(r.sizes).toBe(0); expect(Math.abs(p.beat - 1 / 120)).toBeLessThan(1e-4); });
test('one that is a little too slow gives up a few points and gets there', () => { const p = new Pace(), r = play(p, 12, 120, 3, 8); expect(p.scale).toBeLessThan(1); expect(p.scale).toBeGreaterThan(0.7); expect(r.fps).toBeGreaterThan(112); });
test('they come back when there is less to do, and it does not go back and forth all the time', () => { const p = new Pace(); play(p, 12, 120, 3, 8); expect(p.scale).toBeLessThan(1); play(p, 60, 120, 2, 3); expect(p.scale).toBe(1); const q = new Pace(); play(q, 20, 120, 3, 8); expect(play(q, 60, 120, 3, 8).sizes).toBeLessThan(14); });
test('one that never makes the beat shows every second one, sharp', () => { const p = new Pace(), r = play(p, 18, 120, 9, 6); expect(p.every).toBe(2); expect(p.scale).toBe(1); expect(r.fps).toBeGreaterThan(57); });
test('lateness that size does not help is left alone', () => { const p = new Pace(); play(p, 14, 60, 40, 0.5); expect(p.scale).toBe(1); });
test('a slower screen is noticed while nothing moves', () => { const p = new Pace(); play(p, 5, 120, 2, 2); for (let i = 0; i < 200; i++) p.idle(1 / 60); expect(Math.abs(p.beat - 1 / 60)).toBeLessThan(1e-4); play(p, 10, 60, 6, 6); expect(p.scale).toBe(1); });
