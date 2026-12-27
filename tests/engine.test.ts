import { expect, test } from 'bun:test';
import { Engine, KEYS, LOW, flux, tines, trace, type Ev } from '../src/audio/engine.ts'; import { events, parse } from '../src/music/midi.ts'; import { wav } from '../src/audio/wav.ts'; import pieces from '../src/music/pieces.json';
import { Motion } from '../src/scene/motion.ts'; import { clashes } from '../tools/collide.ts'; import scale from '../src/model/scale.json';
import { readFileSync } from 'node:fs'; import type { KeySound } from '../src/match/keys.ts';
const play = (e: Engine, s: number, block = 128) => { const n = Math.round(s * e.sr), L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i += block) e.render(L.subarray(i, Math.min(n, i + block)), R.subarray(i, Math.min(n, i + block))); return L; };
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);

test('73 tines, each tuned by its spring', () => { expect(tines.length).toBe(KEYS); tines.forEach((t, i) => { expect(t.midi).toBe(i + LOW); expect(Math.abs(1200 * Math.log2(t.f[0] / (440 * 2 ** ((t.midi - 69) / 12))))).toBeLessThan(1); expect(Math.abs(t.L - t.chart)).toBeLessThan(4); }); });
test('notes sound at the right pitch', () => {
  for (const k of [40, 60, 76, 93]) {
    const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(k, 0.3); play(e, 0.3); const x = play(e, 1), f = tines[k - LOW].f0; let best = 0, at = 0;
    for (let c = -30; c <= 30; c += 2) { const w = 2 * Math.PI * f * 2 ** (c / 1200) / 48000; let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / x.length); re += h * x[i] * Math.cos(w * i); im += h * x[i] * Math.sin(w * i); } const m = Math.hypot(re, im); if (m > best) { best = m; at = c; } }
    expect(Math.abs(at)).toBeLessThanOrEqual(4);
  }
});
test('harder strikes are louder and brighter', () => { const hi = (v: number) => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(52, v); const x = play(e, 0.4); let d = 0; for (let i = 1; i < x.length; i++) d += (x[i] - x[i - 1]) ** 2; return { r: rms(x), b: Math.sqrt(d / x.length) / rms(x) }; }; const a = hi(0.2), b = hi(0.9); expect(b.r).toBeGreaterThan(a.r * 2.5); expect(b.b).toBeGreaterThan(a.b * 1.3); });
test('dampers stop the tine, the pedal holds it', () => { const go = (ped: number) => { const e = new Engine(48000); e.noise = 0; e.tap = 1; e.pedal = ped; e.down(60, 0.6); play(e, 0.3); e.up(60); play(e, 0.4); return rms(play(e, 0.1)); }; expect(go(0)).toBeLessThan(go(1) * 0.01); });
test('silent tines go to sleep', () => { const e = new Engine(48000); e.down(80, 0.5); play(e, 0.1); e.up(80); play(e, 2.5); expect(e.live.reduce((a, b) => a + b, 0)).toBe(0); });
test('block size does not change the result', () => { const ev: Ev[] = pieces[0].ev.slice(0, 60).map(([t, kind, key, v]) => ({ t: t / 1000, kind: kind as 0 | 1 | 2, key, v: v / 127 })); const go = (b: number) => { const e = new Engine(48000); e.playing = true; e.load(ev); return play(e, 2, b); }; const a = go(128), b = go(4096); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); expect(d).toBeLessThan(2e-3); });
test('every rig extreme stays finite and in range', () => { for (const x of [0, 1]) for (const g of [0.55, 2.2]) { const e = new Engine(44100); e.setRig({ volume: 1, bass: 1, treble: 1, drive: x, vibrato: x, rate: 9, phaser: x, chorus: x, echo: x, room: 1, cabinet: x }); e.setVoicing({ gap: g, offset: x * 2, hardness: x * 2 - 1 }); for (let k = 0; k < 12; k++) e.down(30 + k * 6, 1); const y = play(e, 1.5); expect(y.every(v => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true); } });
test('flux peaks in front of the pole', () => { expect(flux(0, 0, 1.5e-3)).toBeGreaterThan(flux(1e-3, 0, 1.5e-3)); expect(flux(0, 0, 1e-3)).toBeGreaterThan(flux(0, 0, 2e-3)); expect(flux(1e-3, 0, 1e-3)).toBeCloseTo(flux(-1e-3, 0, 1e-3), 12); });
test('a strike trace has one short contact', () => { const t = trace(57, 0.6, { offset: 0, gap: 1, hardness: 0 }); expect(t.peak).toBeGreaterThan(1); expect(t.contact).toBeGreaterThan(2e-4); expect(t.contact).toBeLessThan(0.01); });
test('pieces are playable', () => { for (const p of pieces) { const on = new Set<number>(); let last = 0; for (const [t, kind, key] of p.ev) { expect(t).toBeGreaterThanOrEqual(last); last = t; if (kind === 1) { expect(key >= LOW && key < LOW + KEYS).toBe(true); expect(on.has(key)).toBe(false); on.add(key); } else if (kind === 0) on.delete(key); } expect(on.size).toBe(0); } });
test('MIDI import folds notes into range and rejects other files', () => {
  const b = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 19, 0, 0x90, 60, 100, 96, 60, 0, 0, 0x90, 21, 80, 96, 0x80, 21, 0, 0, 0xff, 0x2f, 0], a = new Uint8Array(b); a[21] = b.length - 22;
  const m = parse(a.buffer), e = events(m.notes, [], LOW, KEYS); expect(m.notes.length).toBe(2); expect(m.notes[0].d).toBeCloseTo(0.5, 3); expect(e.filter(x => x.kind === 1).map(x => x.key)).toEqual([60, 33]); expect(() => parse(new ArrayBuffer(40))).toThrow('not a standard MIDI');
});
test('WAV header matches its data', () => { const d = new DataView(wav(new Float32Array(100), new Float32Array(100), 48000, 24)); expect(d.byteLength).toBe(644); expect(d.getUint32(40, true)).toBe(600); });

test('no key, hammer or damper passes through another part', () => { expect([...clashes()]).toEqual([]); }, 30000);
test('turning a control while notes ring makes no clicks', () => {
  // A click is energy above 9 kHz that a held chord does not have on its own.
  const top = (turn: (e: Engine, u: number) => void) => { const e = new Engine(48000); e.noise = 0; e.setRig({ room: 0 }); for (const k of [41, 53, 60]) e.down(k, 0.5); play(e, 0.8); const L = new Float32Array(48000), R = new Float32Array(48000); for (let i = 0, s = 0; i + 128 <= L.length; i += 128) { if (i % 768 < 128) turn(e, 0.5 - 0.5 * Math.cos(s++ / 10)); e.render(L.subarray(i, i + 128), R.subarray(i, i + 128)); } const y = Float64Array.from(L.subarray(0, 47872)); for (let p = 0; p < 6; p++) for (let i = y.length - 1; i > 0; i--) y[i] = (y[i] - y[i - 1]) / 2; let m = 0; for (let i = 50; i < y.length; i++) m = Math.max(m, Math.abs(y[i])); return m; };
  const quiet = 6e-5; // -84 dB
  expect(top((e, u) => e.setVoicing({ offset: 4.5 * u - 2 }))).toBeLessThan(quiet); expect(top((e, u) => e.setVoicing({ gap: 1.6 - 0.7 * u }))).toBeLessThan(quiet); expect(top((e, u) => e.setRig({ volume: u, treble: u, drive: u }))).toBeLessThan(quiet); expect(top((e, u) => { e.tap = Math.round(3 * u); })).toBeLessThan(quiet);
});
test('a key pressed after the tines were moved starts from silence', () => { const e = new Engine(48000); e.noise = 0; e.setVoicing({ offset: 2 }); play(e, 0.1); e.down(60, 0.01); expect(Math.max(...play(e, 0.0005).map(Math.abs))).toBeLessThan(0.01); });
test('the hammer’s knock reaches the pickups, below the note itself', () => { const at = (knock: number) => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.knock = knock; e.setVoicing({}); e.down(79, 0.5); return play(e, 0.07); }, a = at(1), b = at(0), r = rms(a.map((v, i) => v - b[i])) / rms(b); expect(r).toBeGreaterThan(0.005); expect(r).toBeLessThan(0.3); });
test('tine and tone bar are one tuning fork', () => {
  // Muenster and Pfeifle (ISMA 2014) saw the bar move against the tine on low notes and by far less than the tip.
  for (const t of tines) { expect(Math.abs(t.bar[0][16])).toBeLessThan(0.35); expect(t.inTine[0]).toBeGreaterThan(0.6); } expect(tines.filter(t => t.bar[0][16] < 0).length).toBeGreaterThan(60);
  // Lowest resonance of the bars as solved: the ends as they measured it, the middle as it rings on the 1977 recordings.
  for (const [key, hz] of [[12, 51], [18, 64], [28, 109], [32, 128], [35, 152], [38, 164], [44, 206], [61, 145]]) expect(Math.abs(scale[key - 1].f[5] / hz - 1)).toBeLessThan(0.03);
  // The tine starts where the block is.
  tines.forEach(t => { const u = 54.3 / (54.3 + t.front) * 16, k = Math.floor(u); t.shape.forEach((s, m) => { if (m === 0 || m === 5) expect(Math.abs(s[0] - (t.bar[m][k] + (t.bar[m][k + 1] - t.bar[m][k]) * (u - k)))).toBeLessThan(0.02); }); });
});
test('a struck note shakes undamped neighbours through the rails, and dampers stop that', () => {
  const far = (pedal: number) => { const e = new Engine(48000); e.pedal = pedal; e.down(45, 0.8); play(e, 0.5); let m = 0; for (let i = 0; i < KEYS; i++) if (i !== 45 - LOW) m = Math.max(m, e.halo(i)); return m / e.mode(45 - LOW, 0); };
  expect(far(1)).toBeGreaterThan(1e-3); expect(far(1)).toBeLessThan(0.1); expect(far(0)).toBe(0);
});
test('the picture follows the engine, slowed down', () => {
  const i = 45 - LOW, e = new Engine(48000); e.down(45, 0.7); play(e, 0.05); const s = new Float32Array(KEYS * 17), m = new Motion(); e.state(s); m.speed = 1 / 200; m.read(s);
  // One 60th of a second at 1/200 is 83 microseconds of real time: the tine should be where the engine has it that much later.
  m.from.set(m.to); let y = 0; for (const k of [0, 1, 2, 3, 5, 6, 7]) { const q = e.q[i * 8 + k], p = e.p[i * 8 + k]; m.to[i * 8 + k] = -Math.atan2(p, q); y += q; } m.update(1e-9); expect(m.tip(i)).toBeCloseTo(y, 6);
  for (let k = 0; k < 60; k++) m.update(1 / 60); const before = e.tip(i); play(e, 1 / 200); expect(Math.abs(m.tip(i) - e.tip(i))).toBeLessThan(0.12 * m.size[i * 8]); expect(Math.abs(before)).toBeLessThan(0.02);
  m.speed = 1; m.update(1 / 60); expect(Math.abs(m.tip(i))).toBeLessThan(0.25 * m.size[i * 8]); expect(m.smear(i, 0)).toBeGreaterThan(0.6 * m.size[i * 8]);
});
test('a key played again right after it was let go is as loud as the first time', () => { const e = new Engine(48000); e.tap = 1; e.noise = 0; e.down(60, 0.6); const a = rms(play(e, 0.1)); e.up(60); play(e, 0.06); e.down(60, 0.6); const b = rms(play(e, 0.1)); expect(Math.abs(20 * Math.log10(b / a))).toBeLessThan(1); });
test('a wide swing dies faster than a small one', () => { const rate = (v: number) => { const e = new Engine(48000), i = 62 - LOW; e.down(62, v); play(e, 0.1); const a = e.mode(i, 0); play(e, 0.4); return Math.log(a / e.mode(i, 0)); }; expect(rate(0.95)).toBeGreaterThan(rate(0.2) * 1.6); });
test('a released note drops at once, then lingers', () => {
  // On a real one, 20 to 35 dB down within a few hundredths of a second, and after that much slower.
  for (const k of [45, 53, 61]) { const e = new Engine(48000), i = k - LOW, db = (a: number) => 20 * Math.log10(e.mode(i, 0) / a); e.down(k, 0.7); play(e, 1); const a = e.mode(i, 0); e.up(k); play(e, 0.05); const first = db(a); expect(first).toBeLessThan(-20); play(e, 0.05); expect(db(a)).toBeGreaterThan(-65); expect(first - db(a)).toBeLessThan(-first * 0.5); }
});
test('the player’s hand on the volume turns the instrument down and back, and leaves others alone', () => {
  const S = JSON.parse(readFileSync(new URL('../static/sounds/keepon.json', import.meta.url), 'utf8')) as KeySound; S.floor = S.floor.map(e => e.map(() => -200)) as KeySound['floor']; S.room = S.room.map(r => ({ ...r, level: r.level.map(() => -90) })); S.knock = [];
  const go = (hand: Ev[]) => { const e = new Engine(48000); e.setSound(S); e.playing = true; e.load([{ t: 0, kind: 1, key: 57, v: 0.6 }, ...hand]); return play(e, 1.5); }, db = (a: Float32Array, b: Float32Array, s: number) => 20 * Math.log10(rms(a.subarray(s * 48000, (s + 0.2) * 48000)) / rms(b.subarray(s * 48000, (s + 0.2) * 48000)));
  const plain = go([]), hand = go([{ t: 0.5, kind: 4, key: 0, v: -12 / 127 }, { t: 1, kind: 4, key: 0, v: 0 }]); expect(db(hand, plain, 0.2)).toBeCloseTo(0, 3); expect(db(hand, plain, 0.7)).toBeCloseTo(-12, 0); expect(db(hand, plain, 1.2)).toBeCloseTo(0, 1);
});
