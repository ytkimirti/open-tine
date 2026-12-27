import { expect, test } from 'bun:test'; import { Engine } from '../src/audio/engine.ts'; import { GrandEngine } from '../src/audio/grand.ts';
const sr = 48000, sound = (id: string) => Bun.file(new URL(`../static/sounds/${id}.json`, import.meta.url)).json(), dB = (e: { render(l: Float32Array, r: Float32Array): void }, seconds: number) => { const L = new Float32Array(128), R = new Float32Array(128), n = Math.round(seconds * sr / 128); let s = 0; for (let i = 0; i < n; i++) { e.render(L, R); for (const x of L) s += x * x; } return 10 * Math.log10(s / n / 128 + 1e-20); };
const song = [{ t: 0.1, kind: 1 as const, key: 60, v: 0.5 }, { t: 0.6, kind: 0 as const, key: 60, v: 0 }, { t: 30, kind: 1 as const, key: 60, v: 0.5 }];
for (const [name, id, make] of [['grand', 'evans-peacepiece', () => new GrandEngine(sr)], ['tine piano', 'keepon', () => new Engine(sr)]] as const) if (id !== 'keepon' || process.env.INSTRUMENT !== 'reed') test(`${name}: the tape stops when the player is paused, and runs again with it`, async () => {
  const e = make(); e.setSound(await sound(id)); e.space!.rest = 6; e.load(song); e.play(true); dB(e, 3); const tape = dB(e, 0.5); expect(tape).toBeGreaterThan(-75);
  e.play(false); dB(e, 1); expect(dB(e, 0.5)).toBeLessThan(tape - 25); e.play(true); dB(e, 0.3); expect(Math.abs(dB(e, 0.5) - tape)).toBeLessThan(4);
}, 90000);
test('a top note comes in with its hammer, not all at once', async () => {
  const e = new GrandEngine(sr); e.setSound(await sound('evans-peacepiece')); const n = sr / 10, out = new Float32Array(n), L = new Float32Array(1), R = new Float32Array(1); e.tap = 0; e.down(96, 0.6); for (let i = 0; i < n; i++) { e.render(L, R); out[i] = L[0]; }
  let jump = 0, swing = 0; for (let i = 1; i < n; i++) { const d = Math.abs(out[i] - out[i - 1]); if (i < sr * 0.006) jump = Math.max(jump, d); else if (i < sr * 0.03) swing = Math.max(swing, d); } expect(jump).toBeLessThan(swing * 1.5);
}, 90000);
