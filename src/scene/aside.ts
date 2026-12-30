// Long work that a thread of its own does while the page goes on.
import { fileAt } from '../files.ts'; import { type Job, type Slim, work } from './slim.ts';
export type Ask = { slim: Job };
export const answer = (a: Ask) => work(a.slim);
type Wish = { ask: Ask; done: (a: Slim[] | null) => void }; const waiting: Wish[] = [], hired = new Set<{ w: Worker; on: Wish | undefined }>(); let held = false;
const next = () => held ? undefined : waiting.shift();
/** Null if there was a thread but it failed. */
export function aside(ask: Ask): Promise<Slim[] | null> { return new Promise(done => { if (typeof Worker === 'undefined') { done(answer(ask)); return; } waiting.push({ ask, done }); hire(); }); }
function hire() {
  if (hired.size > 1) return; const on = next(); if (!on) return; let w: Worker; try { w = new Worker(fileAt('aside-worker.js'), { type: 'module' }); } catch { on.done(null); hire(); return; } const me = { w, on: on as Wish | undefined }, go = () => { if (me.on) w.postMessage(me.on.ask); else { hired.delete(me); w.terminate(); } }; hired.add(me);
  w.onmessage = ({ data }: MessageEvent<Slim[]>) => { me.on!.done(data); me.on = next(); go(); }; w.onerror = () => { me.on?.done(null); hired.delete(me); w.terminate(); hire(); }; go();
}
/** While someone waits for a piano, whatever can wait as well is put down, and begun again later. */
export function hold(on: boolean) { held = on; if (on) for (const h of [...hired]) if (h.on) { h.w.terminate(); hired.delete(h); waiting.unshift(h.on); } hire(); hire(); }
/** Fewer triangles for things. Where that fails they keep all they have. */
export const slimmed = async (slim: Job): Promise<Slim[]> => await aside({ slim }) ?? [];
