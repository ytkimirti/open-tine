// The falling notes: over their own keys, and down exactly when the key is struck.
import { describe, expect, test } from 'bun:test'; import * as THREE from 'three'; import { KEYS, LOW } from '../src/audio/engine.ts'; import { AHEAD, SPEED, height, landing, notesOf, seen } from '../src/scene/fall.ts'; import { FLIGHT, along, flight, steps } from '../src/scene/flight.ts';
import * as tine from '../src/scene/parts.ts'; import * as grand from '../src/string/parts.ts';
const on = (t: number, key: number, v = 0.5) => ({ t, kind: 1 as const, key, v }), off = (t: number, key: number) => ({ t, kind: 0 as const, key, v: 0 });
describe('falling notes', () => {
  test('each lasts as long as its key is held', () => { expect(notesOf([on(1, 60), on(1.2, 64), off(1.5, 60), off(3, 64), on(4, 60), on(4.5, 60), off(5, 60)])).toEqual([{ i: 60 - LOW, a: 1, b: 1.5, v: 0.5 }, { i: 64 - LOW, a: 1.2, b: 3, v: 0.5 }, { i: 60 - LOW, a: 4, b: 4.5, v: 0.5 }, { i: 60 - LOW, a: 4.5, b: 5, v: 0.5 }]); });
  test('each touches down at its own time, whatever the tempo and wherever the piece was started', () => { for (const rate of [0.5, 1, 1.6]) for (const from of [0, 7.3]) { const a = 9.1, wall = (a - from) / rate; expect(height(a, from + wall * rate)).toBeCloseTo(0, 9); expect(height(a, from + (wall - 0.1) * rate)).toBeCloseTo(0.1 * rate * SPEED, 9); } });
  test('only what is in sight is drawn', () => { const notes = notesOf(Array.from({ length: 400 }, (_, k) => [on(k, 60), off(k + 0.9, 60)]).flat()); for (const now of [0, 0.95, 200]) for (const n of seen(notes, now)) { expect(n.b).toBeGreaterThan(now); expect(n.a).toBeLessThan(now + AHEAD); } expect(seen(notes, 200).length).toBe(4); });
  test('each is over the key that plays it, and on its top', () => {
    for (const [G, n] of [[tine, KEYS], [grand, 88]] as const) for (let i = 0; i < n; i++) { const g = G.keyTop(i), l = landing(g, G.isBlack(i)), b = g.boundingBox!; expect(l.w).toBeCloseTo(b.max.x - b.min.x, 6); expect(l.at.x).toBeCloseTo((b.min.x + b.max.x) / 2, 6); expect(l.at.z).toBeLessThan(b.max.z); expect(l.at.z).toBeGreaterThan(b.min.z); expect(b.max.y - l.at.y).toBeLessThan((b.max.y - b.min.y) * 0.4); }
  });
});
describe('taking the piano apart', () => {
  test('starts whole, ends with one key, and is the same film backwards', () => { expect(flight(0)).toEqual({ grow: 0, open: 0, away: 0, light: 0, notes: 1 }); expect(flight(1)).toEqual({ grow: 1, open: 1, away: 1, light: 1, notes: 0 }); for (let t = 0; t <= 1; t += 0.1) steps(t, 1).forEach((v, k) => expect(v).toBeCloseTo(1 - steps(1 - t, -1)[k], 9)); });
  test('the camera never jumps', () => { const V = (...v: number[]) => new THREE.Vector3(...v), eye = V(), to = V(); for (const way of [1, 0, -1]) { const m = { a: V(-14, 9, 19), b: V(9, 3, 3), ta: V(0, -2, 0), tb: V(0, 1, 0.5), fa: 28, fb: 22, la: [], lb: [], t: 0, d: FLIGHT, way }; along(m, eye, to); expect(eye.distanceTo(m.a)).toBeLessThan(1e-6); for (let k = 1; k <= 200; k++) { const was = eye.clone(); m.t = k / 200; along(m, eye, to); expect(eye.distanceTo(was)).toBeLessThan(0.8); } expect(eye.distanceTo(m.b)).toBeLessThan(1e-6); } });
});
