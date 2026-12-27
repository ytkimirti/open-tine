// Your own pedal works beside the song's while it plays, and is the only one while it does not. On the tines and on the strings.
import { describe, expect, test } from 'bun:test'; import { Engine as Tine, type Ev } from '../src/audio/engine.ts'; import * as strings from '../src/string/engine.ts'; import { stay, type Note } from '../src/scene/fall.ts';
const SR = 24000, note = (end?: number): Ev[] => [{ t: 0.05, kind: 1, key: 57, v: 0.7, ...(end === undefined ? {} : { end }) }, { t: 0.3, kind: 0, key: 57, v: 0 }], foot = (t: number, v: number): Ev => ({ t, kind: 2, key: 64, v }), by = (ev: Ev[]) => ev.sort((a, b) => a.t - b.t);
for (const [name, make] of [['tine', () => new Tine(SR)], ['string', () => new strings.Engine(SR) as unknown as Tine]] as const) describe(name, () => {
  const run = (e: Tine, s: number) => { const L = new Float32Array(Math.round(SR * s)); e.render(L, new Float32Array(L.length)); return L; };
  /** How loud it still is between 1.2 and 1.5 s, long after the key came up. `mine` says what my foot does, and when. */
  const late = (ev: Ev[], mine: [number, number][] = []) => { const e = make(); e.load(by(ev)); e.play(true); let sum = 0; for (let k = 0; k < 150; k++) { for (const [at, v] of mine) if (Math.round(at * 100) === k) e.foot(v); for (const x of run(e, 0.01)) if (k >= 120) sum += x * x; } return Math.sqrt(sum); };
  const rings = late([...note(), foot(0.1, 1)]), stops = late(note());
  test('the song’s pedal still works, also after mine was used', () => { expect(rings).toBeGreaterThan(stops * 8); expect(late([...note(), foot(0.1, 1)], [[0, 1], [0.05, 0]])).toBeGreaterThan(rings / 2); });
  test('mine holds what the song lets go', () => { expect(late(note(), [[0.1, 1]])).toBeGreaterThan(rings / 2); expect(late([...note(), foot(0.1, 1), foot(0.4, 0)], [[0.2, 1]])).toBeGreaterThan(rings / 2); });
  test('and lets it go when I do', () => { expect(late(note(), [[0.1, 1], [0.6, 0]])).toBeLessThan(rings / 5); });
  test('when the song stops, the pedal is exactly mine', () => { for (const v of [0, 0.3, 1]) { const e = make(); e.load(by([...note(), foot(0.1, 1)])); e.play(true); e.foot(v); run(e, 0.2); expect(e.pedal).toBe(1); e.play(false); expect(e.pedal).toBe(v); e.foot(1); expect(e.pedal).toBe(1); e.foot(0); expect(e.pedal).toBe(0); } });
  if (name === 'string') test('mine also holds a note whose damper fell early on the record', () => { expect(late(note(0.32), [[0, 1]])).toBeGreaterThan(late(note(0.32)) * 8); expect(late(note(0.32), [[0.2, 1]])).toBeGreaterThan(late(note(0.32)) * 8); });
});
describe('a note under the pedal is drawn as long as the hand can stay', () => {
  const n = (i: number, a: number, b: number): Note => ({ i, a, b, v: 0.5 }), ends = (l: Note[], ev: Ev[], hand = l.map(() => 0)) => stay(l, hand, ev).map(x => +x.b.toFixed(2));
  test('without the pedal nothing changes', () => { expect(ends([n(30, 1, 1.2)], [])).toEqual([1.2]); expect(ends([n(30, 1, 1.2)], [foot(0.5, 1), foot(1.1, 0)])).toEqual([1.2]); });
  test('until the pedal comes up', () => { expect(ends([n(30, 1, 1.2), n(34, 1, 1.25)], [foot(1.1, 1), foot(2.5, 0)])).toEqual([2.5, 2.5]); });
  test('until the same hand is needed, sooner if it has far to go, but not for the other hand', () => { const p = [foot(1.1, 1), foot(9, 0)]; expect(ends([n(30, 1, 1.2), n(32, 2, 2.1)], p)[0]).toBe(1.91); expect(ends([n(30, 1, 1.2), n(50, 2, 2.1)], p)[0]).toBeLessThan(1.8); expect(ends([n(30, 1, 1.2), n(50, 2, 2.1)], p, [0, 1])[0]).toBeGreaterThan(5); });
  test('until the string is struck again, whoever does it', () => { expect(ends([n(30, 1, 1.2), n(30, 2, 2.1)], [foot(1.1, 1), foot(9, 0)], [0, 1])[0]).toBe(1.88); });
});
