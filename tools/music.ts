// Builds src/music/pieces.json: three public-domain scores with a performance shaped on top.
import { KEYS, LOW } from '../src/audio/engine.ts'; import { parse, events, type Note } from '../src/music/midi.ts';
import type { Rig } from '../src/audio/fx.ts';
type N = { t: number; d: number; key: number; v: number };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;

/** Shape a plain score: voice the top line, breathe with the phrase, pedal by the bar. */
async function score(file: string, o: { bar: number; bpm: number; pedal: number[]; tune: number; rest: number; swell: (u: number) => number; rubato: number; tempo?: (bar: number) => number; from?: number; top?: number }) {
  const m = parse(await Bun.file(new URL(`../assets/midi/${file}.mid`, import.meta.url).pathname).arrayBuffer()), div = m.div, end = Math.max(...m.notes.map(n => n.tick)), grid = div / 8, map = [0];
  for (let k = 0; k * grid <= end + div * 40; k++) { const beat = k / 8, bar = beat / o.bar, ph = (bar / 4) % 1; const v = o.bpm * (o.tempo?.(bar) ?? 1) * (1 + o.rubato * Math.sin(Math.PI * ph) - o.rubato * 0.6 * Math.max(0, ph - 0.85) / 0.15) * (beat * div > end - div * o.bar * 2 ? 0.78 : 1); map.push(map[k] + 60 / v / 8); }
  const sec = (tick: number) => { const k = Math.min(map.length - 2, Math.floor(tick / grid)); return map[k] + (map[k + 1] - map[k]) * (tick / grid - k); };
  const at = new Map<number, Note[]>(); for (const n of m.notes) at.set(n.tick, [...(at.get(n.tick) ?? []), n]);
  const len = (n: Note) => { const beats = n.d / 60 * tempoOf(n); return beats; }; const tempoOf = (n: Note) => { const same = m.notes.find(q => q.tick > n.tick); return same ? (same.tick - n.tick) / div / Math.max(1e-6, same.t - n.t) * 60 : 60; };
  const notes = m.notes.map(n => {
    const top = Math.max(...at.get(n.tick)!.map(q => q.key)), lead = n.key === top && n.key >= (o.top ?? 64), beat = (n.tick / div) % o.bar;
    const t = sec(n.tick) + (lead ? 0 : 0.012 + 0.006 * Math.abs(rnd())) + rnd() * 0.004, d = sec(n.tick + len(n) * div) - sec(n.tick);
    return { t: Math.max(0, t), d: Math.max(0.08, d * 0.98), key: n.key, v: Math.min(1, Math.max(0.08, ((lead ? o.tune : o.rest) + (beat === 0 ? 0.04 : 0) + rnd() * 0.025) * o.swell(n.tick / end))) };
  });
  const pedal: { t: number; v: number }[] = [];
  for (let bar = 0; bar * o.bar * div <= end; bar++) for (const p of o.pedal) { const t = sec((bar * o.bar + p) * div); pedal.push({ t: Math.max(0, t - 0.01), v: 0 }, { t: t + 0.09, v: 1 }); }
  if (o.pedal.length) pedal.push({ t: sec(end) + 6, v: 0 });
  return { notes, pedal };
}

const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
type Piece = { id: string; /** Where its small irregularities start, so that a piece stays the same whatever stands before it: its hands were worked out for exactly these notes. */ seed: number; title: string; by: string; note: string; rig: Partial<Rig>; make: () => Promise<{ notes: N[]; pedal: { t: number; v: number }[] }> | { notes: N[]; pedal: { t: number; v: number }[] } };
const list: Piece[] = [
  { id: 'gymnopedie', seed: 1272211184, title: 'Gymnopédie No. 1', by: 'Erik Satie', note: 'Slow, with every tine left ringing', rig: { vibrato: 0.3, rate: 2.8, chorus: 0.35, room: 0.45, drive: 0.08, cabinet: 0.5, bass: 0.1, treble: 0.05 }, make: () => score('gymnopedie', { bar: 3, bpm: 70, pedal: [0], tune: 0.5, rest: 0.27, swell: u => 0.92 + 0.22 * bump(u, 0.6, 0.18), rubato: 0.05, top: 64 }) },
  { id: 'clair', seed: 485334780, title: 'Clair de lune', by: 'Claude Debussy', note: 'The arpeggios run the full length of the harp', rig: { chorus: 0.4, room: 0.5, drive: 0.06, cabinet: 0.42, vibrato: 0.18, rate: 2.2, treble: 0.12 }, make: () => score('clair', { bar: 4.5, bpm: 60, pedal: [0], tune: 0.46, rest: 0.26, swell: u => 0.85 + 0.35 * bump(u, 0.52, 0.11) + 0.12 * bump(u, 0.3, 0.08), rubato: 0.07, tempo: b => b < 14 ? 1 : b < 26 ? 1.06 : b < 50 ? 1.32 : 1.05 }) },
  { id: 'prelude', seed: 318398051, title: 'Prelude in C minor', by: 'J. S. Bach', note: 'BWV 847, dry and driven', rig: { drive: 0.42, room: 0.14, cabinet: 0.75, phaser: 0.3, treble: 0.2 }, make: () => score('prelude', { bar: 4, bpm: 104, pedal: [], tune: 0.6, rest: 0.5, swell: u => 0.92 + 0.2 * bump(u, 0.8, 0.12), rubato: 0.015, top: 55 }) },
];
/** Two hands have to be able to play it. Where a chord is too wide for any way to share it out, a note in its middle is left out, or the left hand breaks it: the bass on time, the rest just after. */
function playable(notes: N[]) {
  const near = 0.06, reach = 16, fits = (k: number[]) => k.some((_, n) => [k.slice(0, n), k.slice(n)].every(h => h.length <= 5 && (!h.length || h[h.length - 1] - h[0] <= reach))), l = [...notes].sort((a, b) => a.t - b.t), gone = new Set<N>();
  for (let i = 0; i < l.length;) {
    const c = l.filter((n, j) => j >= i && n.t - l[i].t <= near).sort((a, b) => a.key - b.key), k = c.map(n => n.key); if (fits(k)) { i++; continue; }
    const drop = c.slice(1, -1).find(n => fits(k.filter(x => x !== n.key))); if (drop) gone.add(drop); else for (const n of c.slice(1, -1)) { n.t += 0.15; n.d -= 0.15; } i += c.length;
  }
  return notes.filter(n => !gone.has(n));
}
const out = [];
for (const { make, seed: from, ...p } of list) {
  seed = from;
  const { notes: all, pedal } = await make(), notes = playable(all), ev = events(notes, pedal, LOW, KEYS), end = Math.max(...ev.map(e => e.t)) + 3;
  out.push({ ...p, length: +end.toFixed(2), ev: ev.map(e => [Math.round(e.t * 1000), e.kind, e.key, Math.round(e.v * 127)]) });
  console.log(p.title.padEnd(20), notes.length, 'notes', end.toFixed(0) + ' s', 'velocity', Math.min(...notes.map(n => n.v)).toFixed(2), Math.max(...notes.map(n => n.v)).toFixed(2));
}
await Bun.write(new URL('../src/music/pieces.json', import.meta.url).pathname, JSON.stringify(out));
