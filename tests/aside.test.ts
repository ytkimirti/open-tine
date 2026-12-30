// Work that a thread of its own does.
import { expect, test } from 'bun:test'; import { aside, hold } from '../src/scene/aside.ts'; import type { Job } from '../src/scene/slim.ts';
test('while someone waits, shapes are put down and begun again later, but the wear of the keys goes on', async () => {
  const all: Fake[] = [], told = (w: Fake) => w.asked.map(a => 'slim' in (a as object) ? 'slim' : 'worn').join(); class Fake { asked: unknown[] = []; gone = false; onmessage!: (e: { data: unknown }) => void; onerror!: () => void; constructor() { all.push(this); } postMessage(a: unknown) { this.asked.push(a); } terminate() { this.gone = true; } }
  const { Worker } = globalThis; globalThis.Worker = Fake as never; try {
    const job = { P: new Float32Array(0), N: new Float32Array(0), also: [], parts: [], errors: [] } as Job, shape = aside({ slim: job }); expect(all.map(told)).toEqual(['slim']); hold(true); expect(all[0].gone).toBe(true); const wear = aside({ worn: true }); expect(all.length).toBe(2); expect(told(all[1])).toBe('worn');
    all[1].onmessage({ data: new Uint8Array(1) }); expect((await wear)!.length).toBe(1); expect(all[1].gone).toBe(true); hold(false); expect(told(all[2])).toBe('slim'); all[2].onmessage({ data: [] }); expect(await shape).toEqual([]); expect(all.length).toBe(3);
    const lost = aside({ slim: job }); all[3].onerror(); expect(await lost).toBe(null); globalThis.Worker = class { constructor() { throw new Error('not here'); } } as never; expect(await aside({ worn: true })).toBe(null);
  } finally { globalThis.Worker = Worker; }
});
