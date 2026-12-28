import { STATE } from '../src/scene/motion.ts'; import { KEYS } from '../src/audio/engine.ts'; import { afterAll, expect, test } from 'bun:test';
// The page's player talking to the real worklet, with only the browser's audio classes stood in for.
const G = globalThis as Record<string, unknown>; let Piano: new () => { port: Port; process(i: unknown, o: Float32Array[][]): boolean }, now = 0; const nodes: { run(seconds: number): void }[] = [];
class Port { onmessage: ((e: { data: unknown }) => void) | null = null; other: Port | null = null; postMessage(data: unknown) { this.other!.onmessage?.({ data }); } }
Object.assign(G, { sampleRate: 48000, document: { documentElement: { dataset: {} } }, AudioWorkletProcessor: class { port = new Port(); }, registerProcessor: (_: string, c: typeof Piano) => { Piano = c; },
  AudioContext: class { state = 'running'; sampleRate = 48000; outputLatency = 0; audioWorklet = { addModule: async () => {} }; destination = {}; async resume() {} },
  AudioWorkletNode: class { port = new Port(); constructor() { const p = new Piano(), out = [[new Float32Array(128), new Float32Array(128)]]; p.port.other = this.port; this.port.other = p.port; nodes.push({ run(s) { for (let i = 0; i < s * 375; i++) { p.process([], out); now += 128 / 48; } } }); } connect() {} } });
afterAll(() => { delete G.document; }); // or the tests after this one take themselves for a page
await import('../src/audio/worklet.ts'); const { Player } = await import('../src/audio/player.ts');
const song = (key: number) => [{ t: 0.2, kind: 1 as const, key, v: 0.7 }, { t: 1.5, kind: 0 as const, key, v: 0 }];
test('keys go down with the music, however many pieces were chosen before the first sound', async () => {
  const real = performance.now; performance.now = () => now; try {
    for (const loads of [1, 2, 3]) { const p = new Player(); for (let i = 0; i < loads; i++) p.load(song(60 + i), 3); if (loads === 3) p.seek(0.1); await p.play(); for (let i = 0; i < 30; i++) { nodes.at(-1)!.run(1 / 60); p.update(1 / 60); } expect(p.position).toBeGreaterThan(0.4); expect(p.press[60 + loads - 1 - 28]).toBeGreaterThan(0.9); p.load(song(50), 3); await p.play(); for (let i = 0; i < 30; i++) { nodes.at(-1)!.run(1 / 60); p.update(1 / 60); } expect(p.press[50 - 28]).toBeGreaterThan(0.9); }
  } finally { performance.now = real; }
});
test('falling notes touch down when the engine strikes, at any tempo and after a jump', async () => {
  const { height, notesOf } = await import('../src/scene/fall.ts'), { KEYS, MODES } = await import('../src/audio/engine.ts'), real = performance.now; performance.now = () => now; try {
    const keys = [60, 61, 64, 66], ev = keys.flatMap((key, k) => [{ t: 1 + k * 0.4, kind: 1 as const, key, v: 0.7 }, { t: 1.3 + k * 0.4, kind: 0 as const, key, v: 0 }]);
    for (const rate of [1, 0.5]) for (const from of [0, 0.7]) {
      const p = new Player(); p.load(song(50), 3); p.load(ev, 5); p.setRate(rate); await p.play(); if (from) p.seek(from); const down = new Map<number, number>(), struck = new Map<number, number>(), pressed = new Map<number, number>(), age = new Map<number, number>();
      for (let i = 0; i < 260 / rate; i++) { nodes.at(-1)!.run(1 / 60); p.update(1 / 60); for (const n of notesOf(p.events)) { if (!down.has(n.i) && height(n.a, p.position) <= 0) down.set(n.i, now); const old = p.modes[KEYS * MODES * 2 + n.i]; if (old < (age.get(n.i) ?? 0) - 0.05) struck.set(n.i, now - old * 1000); age.set(n.i, old); if (!pressed.has(n.i) && p.press[n.i] > 0.9) pressed.set(n.i, now); } }
      expect(down.size).toBe(4); for (const [i, t] of down) { expect(Math.abs(t - struck.get(i)!)).toBeLessThan(26); expect(Math.abs(t - pressed.get(i)!)).toBeLessThan(40); }
    }
  } finally { performance.now = real; }
});
test('a stopped song run past by hand goes where it is taken, sounds what it passes and plays on from there', async () => {
  const { KEYS, MODES } = await import('../src/audio/engine.ts'), real = performance.now; performance.now = () => now; try {
    const p = new Player(); p.load([{ t: 1, kind: 1, key: 60, v: 0.7 }, { t: 1.2, kind: 0, key: 60, v: 0 }, { t: 6, kind: 1, key: 62, v: 0.7 }], 8); await p.start(); const n = nodes.at(-1)!; n.run(0.1); p.update(1 / 60); expect(p.position).toBe(0);
    for (let i = 1; i <= 30; i++) { p.scrub(p.position + 1 / 12); n.run(1 / 60); p.update(1 / 60); expect(p.position).toBeCloseTo(i / 12, 6); } expect(p.modes[KEYS * MODES * 2 + 32]).toBeLessThan(0.5); expect(p.modes[KEYS * MODES * 2 + 34]).toBeGreaterThan(5); expect(p.heldLive.some(v => v)).toBe(false);
    p.seek(p.position); n.run(0.1); p.update(1 / 60); expect(p.position).toBeCloseTo(2.5, 2); p.scrub(4); await p.play(); n.run(0.5); expect(p.position).toBeGreaterThan(4.3); expect(p.position).toBeLessThan(4.8);
  } finally { performance.now = real; }
});
test('with the pedal down only the notes that were hit light up', () => {
  const p = new Player(), all = new Float32Array(6 + STATE).fill(1e-3); all.fill(9, 6 + STATE - KEYS); const heard = (p as unknown as { take(f: Float32Array): void }).take.bind(p); p.sustain(1); (p as unknown as { blow(i: number): void }).blow(30);
  for (let n = 0; n < 60; n++) { heard(all.slice()); p.update(1 / 60); } expect(p.pedal).toBeGreaterThan(0.9); expect(p.glow[30]).toBeGreaterThan(0.1); expect(p.glow.filter(g => g > 0).length).toBe(1); expect(p.motion.size[31 * 8]).toBe(0);
  for (let n = 0; n < 120; n++) { heard(all.slice().fill(0, 6, 6 + STATE - KEYS)); p.update(1 / 60); } expect(p.glow[30]).toBe(0); for (let n = 0; n < 5; n++) { heard(all.slice()); p.update(1 / 60); } expect(p.glow[30]).toBe(0); // it has died away, so what stirs it now is the others
});
test('what is shown runs evenly and never back, though the sound tells its place in bursts and is heard late', async () => {
  const real = performance.now, late = [0.004, 0.031, 0, 0.018, 0.044, 0.009]; performance.now = () => now; try {
    const p = new Player(); p.load(song(60), 30); await p.play(); const c = (p as unknown as { ctx: { outputLatency: number } }).ctx; let was = 0, back = 0, uneven = 0, raw = 0, before = 0, owed = 0;
    for (let i = 0; i < 1200; i++) { c.outputLatency = i < 20 ? 0 : 0.15; /* a wireless one says so only once it plays */ owed += 1 / 120; const wait = late[i % late.length]; if (owed > wait) { nodes.at(-1)!.run(owed); owed = 0; } else now += 1000 / 120; p.update(1 / 120); if (p.clock < was) back++; if (p.position < before) raw++; if (i > 200) uneven = Math.max(uneven, Math.abs(p.clock - was - 1 / 120)); was = p.clock; before = p.position; if (i > 400) expect(Math.abs(p.clock - p.position)).toBeLessThan(0.08); }
    expect(raw).toBeGreaterThan(0); expect(back).toBe(0); expect(uneven).toBeLessThan(0.004); p.seek(12); expect(p.clock).toBe(12); await p.play(false); const at = p.position; p.update(1 / 60); expect(p.clock).toBe(at);
  } finally { performance.now = real; }
});
