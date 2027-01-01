// Has the long work on a man, on the hands and on their songs done by threads that are only there while there is some: see cloth.ts.
import { fileAt } from '../files.ts'; import type { Ask, Cloth, Glove, Order } from './cloth.ts'; import type { Track } from './track.ts'; import type { Body } from './hands.ts';
type Job = { ask: Ask; done: (a: unknown) => void; fail: (e: unknown) => void }; type Thread = { w: Worker; on: Job | null; bye: ReturnType<typeof setTimeout> | undefined };
/** Each piano comes with its own copy of this file, but they share the threads. */ const G = globalThis as { openTineSewing?: { threads: Thread[]; jobs: Job[]; most: number } }, shop = () => G.openTineSewing ??= { threads: [], jobs: [], most: Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1)) };
/** Where no thread can be had the page does it itself. */
const here = (j: Job) => { void import('./cloth.ts').then(c => c.answer(j.ask)).then(j.done, j.fail); };
function go() {
  const s = shop(); while (s.jobs.length) {
    let t = s.threads.find(t => !t.on); if (!t) { if (s.threads.length >= s.most) return; let w: Worker; try { w = new Worker(fileAt('sew-worker.js'), { type: 'module' }); } catch { s.jobs.splice(0).forEach(here); return; } const me: Thread = t = { w, on: null, bye: undefined }; s.threads.push(me);
      const next = () => { me.on = null; me.bye = setTimeout(() => { if (me.on) return; w.terminate(); s.threads = s.threads.filter(x => x !== me); }, 5000); go(); }; w.onmessage = ({ data }: MessageEvent<{ a?: unknown; e?: string }>) => { const j = me.on!; next(); if (data.e) j.fail(new Error(data.e)); else j.done(data.a); };
      w.onerror = () => { const j = me.on; s.threads = s.threads.filter(x => x !== me); w.terminate(); if (j) here(j); go(); }; }
    const j = t.on = s.jobs.shift()!; clearTimeout(t.bye); t.w.postMessage(j.ask); /* his file is copied, 5 ms at most: should the thread fail, the page still has it */
  }
}
const sew = <T>(ask: Ask) => new Promise<T>((done, fail) => { const j: Job = { ask, done: done as Job['done'], fail }; if (typeof Worker === 'undefined') here(j); else { shop().jobs.push(j); go(); } });
/** All four pianos have the same man, hands and songs, and share them for as long as one of them holds on to what came back from here. So nobody may write into these lists. */
const H = globalThis as { openTineShared?: Map<string, Promise<unknown> | WeakRef<object>> };
function shared<T extends object>(key: string, make: () => Promise<T>): Promise<T> {
  const all = H.openTineShared ??= new Map(), was = all.get(key), got = was instanceof Promise ? was as Promise<T> : was?.deref() as T | undefined; if (got) return Promise.resolve(got);
  const now = make(); all.set(key, now); now.then(o => { all.set(key, new WeakRef(o)); }, () => { all.delete(key); }); return now;
}
/** `name`: whose file it is, and what was asked of it. */
export const sewn = (name: string, o: () => Promise<Order>) => shared<Cloth>(name, async () => sew<Cloth>({ cloth: await o() })), gloves = (file: () => Promise<ArrayBuffer>, j: Body) => shared<Glove>('hands', async () => sew<Glove>({ glove: { file: await file(), j } })), unrolled = (name: string, file: () => Promise<ArrayBuffer>) => shared<Track>(name, async () => sew<Track>({ track: await file() }));
