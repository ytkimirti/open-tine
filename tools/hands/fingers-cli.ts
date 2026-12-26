// bun fingers-cli.ts take.json out.json [weights.json] [prior.json]: which finger plays what, for a take.
import { assign, P, type Note } from './finger.ts';
const [take, out, weights, prior] = Bun.argv.slice(2), d = await Bun.file(take).json(), notes: Note[] = [], held = new Map<number, Note>(), ped: [number, number][] = [];
for (const [ms, kind, key, v] of d.ev as number[][]) { const t = ms / 1000; if (kind === 2) ped.push([t, v]); else { const w = held.get(key); if (w) { w.off = Math.min(w.off, t); held.delete(key); } if (kind === 1) { const n = { on: t, off: t + 4, key, v: v / 127 }; held.set(key, n); notes.push(n); } } }
const pedal = (t: number) => { let a = 0, b = ped.length; while (a < b) { const m = (a + b) >> 1; if (ped[m][0] <= t) a = m + 1; else b = m; } return a > 0 && ped[a - 1][1] > 50; };
const w = weights ? { ...P, ...await Bun.file(weights).json() } : P, r = assign(notes, pedal, w, 240, prior ? await Bun.file(prior).json() : undefined);
await Bun.write(out, JSON.stringify(notes.map((n, i) => ({ ...n, hand: r.picks[i]?.hand ?? -1, finger: r.picks[i]?.finger ?? 0, off: r.picks[i]?.off ?? n.off, off0: n.off }))));
console.log(take.split('/').pop(), notes.length, 'notes', 'unplayed', r.lost, 'cost/note', (r.cost / notes.length).toFixed(2), 'left/right', r.picks.filter(p => p?.hand === 0).length, r.picks.filter(p => p?.hand === 1).length);
