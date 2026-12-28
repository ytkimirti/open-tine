// The rooms of recorded instruments, worked out by a few threads that share the parts of each. There is one of these for all pianos.
import { fileAt } from '../files.ts'; import { HIGH, join, parts, type Made, type Plan } from './room.ts';
type Job = { s: Plan; sr: number; /** Nobody waits for it yet. */ early: boolean; next: number; got: Partial<Made>[]; left: number; made: Promise<Made>; done: (m: Made) => void; fail: (e: Error) => void };
type Hand = { w: Worker; on: { job: Job; at: number } | null };
/** How many finished rooms are kept, 5 MB each, and how many that were only hinted at may wait their turn. */
const KEEP = 6, HINTS = 2, /** Threads that may work on hints at a time: the rest stay free, and so does the page, which is busy itself when it opens. */ SPARE = 2;
export class Rooms {
  private hands: Hand[] = []; private jobs: Job[] = []; private kept = new Map<Plan, Job>();
  constructor(private hire = () => new Worker(fileAt('room-worker.js'), { type: 'module' }), private most = Math.max(1, Math.min(6, (globalThis.navigator?.hardwareConcurrency ?? 3) - 2))) {}
  /** Get the threads ready before there is work for them. */
  near() { while (this.hands.length < this.most) this.add(); }
  private add() {
    const h: Hand = { w: this.hire(), on: null }; this.hands.push(h);
    h.w.onmessage = ({ data }: MessageEvent<Partial<Made>>) => { const { job, at } = h.on!; h.on = null; job.got[at] = data; if (!--job.left) { this.drop(job); job.done(join(job.got)); job.got = []; } this.go(); };
    h.w.onerror = () => { this.hands = this.hands.filter(x => x !== h); h.w.terminate(); if (h.on) this.lose(h.on.job, 'The room could not be worked out.'); };
  }
  private drop(j: Job) { this.jobs = this.jobs.filter(x => x !== j); }
  private lose(j: Job, why: string) { this.drop(j); if (this.kept.get(j.s) === j) this.kept.delete(j.s); j.fail(new Error(why)); }
  /** The room of a recorded instrument. With `early` it is only a hint: whatever someone waits for goes first, and of many hints only the last few are followed. */
  get(s: Plan, sr: number, early = false): Promise<Made> {
    const had = this.kept.get(s); if (had?.sr === sr) { this.kept.delete(s); this.kept.set(s, had); if (!early) had.early = false; this.go(); return had.made; }
    let done!: Job['done'], fail!: Job['fail']; const made = new Promise<Made>((a, b) => { done = a; fail = b; }), n = parts(s), j: Job = { s, sr, early, next: 0, got: Array(n), left: n, made, done, fail }; made.catch(() => {}); this.jobs.push(j); this.kept.set(s, j);
    const idle = this.jobs.filter(x => x.early && !x.next); for (const x of idle.slice(0, Math.max(0, idle.length - HINTS))) this.lose(x, 'Something else was asked for since.');
    for (const [k, x] of this.kept) { if (this.kept.size <= KEEP) break; if (!x.left) this.kept.delete(k); } this.near(); this.go(); return made;
  }
  private go() {
    for (const h of this.hands) { if (h.on) continue; const open = this.jobs.filter(j => j.next < j.got.length), job = open.filter(j => !j.early).pop() ?? (this.hands.filter(x => x.on?.job.early).length < SPARE ? open.pop() : undefined); if (!job) return;
      const at = job.next++, { hz, wide, room, knock, floor, grain, top, alike, far, bloom, echo } = job.s; h.on = { job, at }; h.w.postMessage({ s: { hz, wide, room, knock, floor, grain, top, alike, far, bloom, echo, high: 'stiff' in job.s ? HIGH : undefined }, sr: job.sr, at }); }
  }
}
const G = globalThis as { openTineRooms?: Rooms };
/** Each piano comes with its own copy of this file, but they share the rooms. */
export const rooms = () => G.openTineRooms ??= new Rooms();
