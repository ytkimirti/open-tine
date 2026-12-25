import { expect, test } from 'bun:test';
// The page's player talking to the real worklet, with only the browser's audio classes stood in for.
const G = globalThis as Record<string, unknown>; let Piano: new () => { port: Port; process(i: unknown, o: Float32Array[][]): boolean }, now = 0; const nodes: { run(seconds: number): void }[] = [];
class Port { onmessage: ((e: { data: unknown }) => void) | null = null; other: Port | null = null; postMessage(data: unknown) { this.other!.onmessage?.({ data }); } }
Object.assign(G, { sampleRate: 48000, document: { documentElement: { dataset: {} } }, AudioWorkletProcessor: class { port = new Port(); }, registerProcessor: (_: string, c: typeof Piano) => { Piano = c; },
  AudioContext: class { state = 'running'; sampleRate = 48000; outputLatency = 0; audioWorklet = { addModule: async () => {} }; destination = {}; async resume() {} },
  AudioWorkletNode: class { port = new Port(); constructor() { const p = new Piano(), out = [[new Float32Array(128), new Float32Array(128)]]; p.port.other = this.port; this.port.other = p.port; nodes.push({ run(s) { for (let i = 0; i < s * 375; i++) { p.process([], out); now += 128 / 48; } } }); } connect() {} } });
await import('../src/audio/worklet.ts'); const { Player } = await import('../src/audio/player.ts');
const song = (key: number) => [{ t: 0.2, kind: 1 as const, key, v: 0.7 }, { t: 1.5, kind: 0 as const, key, v: 0 }];
test('keys go down with the music, however many pieces were chosen before the first sound', async () => {
  const real = performance.now; performance.now = () => now; try {
    for (const loads of [1, 2, 3]) { const p = new Player(); for (let i = 0; i < loads; i++) p.load(song(60 + i), 3); if (loads === 3) p.seek(0.1); await p.play(); for (let i = 0; i < 30; i++) { nodes.at(-1)!.run(1 / 60); p.update(1 / 60); } expect(p.position).toBeGreaterThan(0.4); expect(p.press[60 + loads - 1 - 28]).toBeGreaterThan(0.9); p.load(song(50), 3); await p.play(); for (let i = 0; i < 30; i++) { nodes.at(-1)!.run(1 / 60); p.update(1 / 60); } expect(p.press[50 - 28]).toBeGreaterThan(0.9); }
  } finally { performance.now = real; }
});
