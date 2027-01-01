// Has the long work on a man, on the hands and on their songs done by threads that are only there while there is some: see cloth.ts.
import { fileAt } from '../files.ts'; import type { Ask, Cloth, Glove, Order } from './cloth.ts'; import type { Track } from './track.ts'; import type { Body } from './hands.ts';
type Job = { ask: Ask; done: (a: unknown) => void; fail: (e: unknown) => void }; type Thread = { w: Worker; on: Job | null; bye?: ReturnType<typeof setTimeout>; late?: ReturnType<typeof setTimeout> };
/** Each piano comes with its own copy of this file, but they share the threads. */ const G = globalThis as { openTineSewing?: { threads: Thread[]; jobs: Job[]; most: number } }, shop = () => G.openTineSewing ??= { threads: [], jobs: [], most: Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1)) };
/** Where no thread can be had, or one fails, the page does it itself. */
const here = (j: Job) => { void import('./cloth.ts').then(c => c.answer(j.ask)).then(j.done, j.fail); };
/** A thread not heard of for this long, ms, is given up as well, and no other is asked. He had better come late than not at all. */ const LONG = 10e3;
function hire(s: ReturnType<typeof shop>): Thread {
  const w = new Worker(fileAt('sew-worker.js'), { type: 'module' }), me: Thread = { w, on: null }; s.threads.push(me);
  w.onmessage = ({ data }: MessageEvent<{ a?: unknown; e?: string }>) => { const j = me.on!; clearTimeout(me.late); me.on = null; me.bye = setTimeout(() => quit(me), 5000); go(); if (data.e) here(j); else j.done(data.a); }; w.onerror = w.onmessageerror = () => { quit(me); go(); }; return me;
}
function quit(t: Thread) { const s = shop(), j = t.on; t.on = null; clearTimeout(t.bye); clearTimeout(t.late); s.threads = s.threads.filter(x => x !== t); t.w.terminate(); if (j) here(j); }
function go() {
  const s = shop(); while (s.jobs.length) {
    let t = s.threads.find(t => !t.on); if (!t) { if (!s.most) { s.jobs.splice(0).forEach(here); return; } if (s.threads.length >= s.most) return; try { t = hire(s); } catch { s.jobs.splice(0).forEach(here); return; } }
    const me = t, j = me.on = s.jobs.shift()!; clearTimeout(me.bye); me.late = setTimeout(() => { s.most = 0; quit(me); go(); }, LONG); try { me.w.postMessage(j.ask); /* his file is copied, 5 ms at most: should the thread fail, the page still has it */ } catch { quit(me); }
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
