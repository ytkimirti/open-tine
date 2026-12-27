// Your own pedal takes the place of the song's, on the tines and on the strings.
import { describe, expect, test } from 'bun:test'; import { Engine as Tine, type Ev } from '../src/audio/engine.ts'; import * as strings from '../src/string/engine.ts'; import { Keyboard } from '../src/keyboard.ts';
const SR = 24000, note = (end?: number): Ev[] => [{ t: 0.05, kind: 1, key: 57, v: 0.7, ...(end === undefined ? {} : { end }) }, { t: 0.3, kind: 0, key: 57, v: 0 }], foot = (t: number, v: number): Ev => ({ t, kind: 2, key: 64, v });
const by = (ev: Ev[]) => ev.sort((a, b) => a.t - b.t);
for (const [name, make] of [['tine', () => new Tine(SR)], ['string', () => new strings.Engine(SR) as unknown as Tine]] as const) describe(name, () => {
  /** How loud it still is between 1.2 and 1.5 s, long after the key came up. `mine` says what my foot does, and when. */
  const late = (ev: Ev[], mine: [number, number | null][] = []) => { const e = make(); e.load(by(ev)); e.play(true); let sum = 0; for (let k = 0; k < 150; k++) { const t = k / 100; for (const [at, v] of mine) if (Math.round(at * 100) === k) e.foot(v); const L = new Float32Array(SR / 100), R = new Float32Array(SR / 100); e.render(L, R); if (t >= 1.2) for (const x of L) sum += x * x; } return Math.sqrt(sum); };
  const rings = late([...note(), foot(0.1, 1)]), stops = late(note());
  test('the song’s pedal works while mine has not been used', () => { expect(rings).toBeGreaterThan(stops * 8); });
  test('mine up stops what the song’s would have held', () => { expect(late([...note(), foot(0.1, 1)], [[0, 1], [0.02, 0]])).toBeLessThan(rings / 8); });
  test('taking over in the middle of a note stops it too', () => { expect(late([...note(), foot(0.1, 1)], [[0.5, 1], [0.6, 0]])).toBeLessThan(rings / 5); });
  test('mine down holds what the song’s would have stopped', () => { expect(late([...note(), foot(0.1, 1), foot(0.4, 0)], [[0, 1]])).toBeGreaterThan(rings / 2); });
  test('it stays mine through a seek, a pause and another song', () => { const e = make(); e.foot(1); e.load(by([...note(), foot(0, 0)])); e.play(true); e.seek(0.2); expect(e.pedal).toBe(1); e.play(false); expect(e.pedal).toBe(1); });
  test('given back, the song’s is where it would be', () => { const e = make(); e.load(by([...note(), foot(0.1, 1)])); e.play(true); e.foot(0.9); e.foot(0); e.render(new Float32Array(SR / 5), new Float32Array(SR / 5)); expect(e.pedal).toBe(0); e.foot(null); expect(e.pedal).toBe(1); });
  if (name === 'string') test('mine down also holds a note whose damper fell early on the record', () => { expect(late(note(0.32), [[0, 1]])).toBeGreaterThan(late(note(0.32)) * 8); expect(late(note(0.32), [[0.2, 1]])).toBeGreaterThan(late(note(0.32)) * 8); });
});
test('a piano that is unplugged gives the pedal back', () => {
  const did: (number | null)[] = [], k = new Keyboard({ down: () => {}, up: () => {}, pedal: v => did.push(v), wheel: () => {}, names: () => {}, log: () => {} }); k.hear('a', [0xb0, 64, 127]); (k as unknown as { bind: (m: unknown) => void }).bind({ inputs: new Map() }); expect(did).toEqual([1, null]);
});
