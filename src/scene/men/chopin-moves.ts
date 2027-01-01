// How Chopin moves: hardly, and never on a clock. Before the song begins he goes through its notes and marks where phrases begin and where the strongest notes are. There he breathes in, there his head and his eyes go somewhere else; in between he is still.
// What is known: a still trunk, a level head, eyes ahead, elbows hanging, supple wrists (Götzenberger's drawing of 1838, his own notes for a method, Mikuli, Kleczyński). How exactly a head turns in a pause is made up.
import type { Gap, Moment, Pose } from './man.ts'; import { add, chance, soft } from './man.ts'; import type { Track } from '../hands.ts';
/** `at`: the moments something in him changes; `strong`: how much each of them is a strong note and not the beginning of a phrase, 0 or 1. `air`: when each breath begins, how long it is, how deep. */
export type Plan = { at: number[]; strong: number[]; air: [number, number, number][] };
const sat = (x: number) => Math.min(1, Math.max(0, x)), last = (l: number[], t: number) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m]! <= t) a = m + 1; else b = m; } return a - 1; };
export function plan(tr: Track): Plan {
  const hits: [number, number][] = [], end = tr.frames / tr.fps; for (const k of [...tr.touches].sort((a, b) => a.b - b.b)) { const w = 0.25 + 0.6 * sat((0.075 - (k.b - k.s)) / 0.06), l = hits.at(-1); if (l && k.b - l[0] < 0.07) l[1] += w; else hits.push([k.b, w]); }
  // A phrase begins after a wait that is long for the place; a strong note is stronger than all around it.
  const wait = hits.map((h, i) => i ? h[0] - hits[i - 1]![0] : 9), marks: { t: number; worth: number; strong: number }[] = []; hits.forEach(([t, w], i) => { const a = Math.max(0, i - 12), b = Math.min(hits.length, i + 13), mid = wait.slice(a, b).sort((x, y) => x - y)[(b - a) >> 1]!, mean = hits.slice(a, b).reduce((s, h) => s + h[1], 0) / (b - a); if (wait[i]! > Math.max(0.5, 1.9 * mid)) marks.push({ t, worth: 1 + wait[i]! / mid * 0.3, strong: 0 }); else if (w > 1.5 * mean && hits.slice(a, b).every(h => Math.abs(h[0] - t) > 1.2 || h[1] <= w)) marks.push({ t, worth: w / mean * 0.7, strong: 1 }); });
  const got: typeof marks = [{ t: 0, worth: 9, strong: 0 }]; for (const m of marks.sort((a, b) => b.worth - a.worth || a.t - b.t)) if (got.every(g => Math.abs(g.t - m.t) > 2.2)) got.push(m); got.sort((a, b) => a.t - b.t);
  // Where the music goes on and on, something happens on one of its notes all the same.
  for (let i = 0; i < got.length; i++) { const next = got[i + 1]?.t ?? end, far = next - got[i]!.t; if (far > 6) { const want = got[i]!.t + 3.6 + 2.8 * chance(i + 51), h = hits.find(h => h[0] >= want && h[0] < next - 2); if (h || next - want > 2) got.splice(i + 1, 0, { t: h ? h[0] : want, worth: 0, strong: 0 }); } }
  const starts = got.filter(g => !g.strong && g.worth).map(g => g.t), air: Plan['air'] = []; let t = -1 - chance(3); for (let i = 0; t < end + 8; i++) { const long = 3.6 + 2.4 * chance(i + 211), after = 3.6 + 2.4 * chance(i + 212), p = starts.find(s => s - 0.36 * after > t + 3.2 && s - 0.36 * after < t + 6.4), to = p === undefined ? long : p - 0.36 * after - t; air.push([t, to, 0.62 + 0.4 * chance(i + 307)]); if (p !== undefined) air.at(-1)![2] *= 0.9; t += to; }
  return { at: got.map(g => g.t), strong: got.map(g => g.strong), air };
}
/** How full his chest is, 0 to 1: in faster than out, and no breath like the one before. */
function chest({ air }: Plan, t: number) { const a = air[Math.max(0, last(air.map(x => x[0]), t))]; if (!a) return 0; const u = (t - a[0]) / a[1], up = 0.33 + 0.1 * chance(a[0]); return a[2] * (soft(0, up, u) - soft(up + 0.03, 0.96, u)); }
/** Where his head and his eyes are between two of his moments: degrees to his left, down and leaning, then whether he looks at the keys, and how much he listens. */
type Held = { turn: number; nod: number; lean: number; down: number; ear: number; x: number; y: number };
function held(p: Plan, n: number, end: number): Held {
  const c = (k: number) => chance(n * 1.7 + k), ear = c(401) < 0.24 ? 1 : 0, down = !ear && (n < 1 || c(11) < 0.3 || (p.at[n] ?? 0) > end - 5) ? 1 : 0; return { turn: (c(31) - 0.5) * 9, nod: (c(77) - 0.5) * 2.2 - 1.1 * ear, lean: ear * (c(433) < 0.6 ? -2.6 : 2.6) + (c(91) - 0.5) * 1.1, down, ear, x: c(57) - 0.5, y: c(63) };
}
/** Nobody holds quite still: from one place to another, none of them like the last, -1 to 1. */
const wander = (t: number, every: number, seed: number) => { const i = Math.floor(t / every), f = t / every - i, a = chance(i + seed), b = chance(i + 1 + seed); return 2 * (a + (b - a) * f * f * (3 - 2 * f)) - 1; };
/** At a moment: how he sits, where he looks. */
export function still(plan: Plan, m: Moment, p: Pose) {
  const { t, loud, side, over, apart, end } = m, n = Math.max(0, last(plan.at, t + 0.3)), T = plan.at[n] ?? 0, strong = plan.strong[n] ?? 0, a = held(plan, n - 1, end), b = held(plan, n, end), lead = strong ? 0.02 : -0.3; /* before a phrase he moves ahead of it, a strong note moves him */
  const ease = n ? soft(T + lead, T + lead + 0.9 + 0.7 * chance(n + 5), t) : 1, eye = n ? soft(T + lead - 0.02, T + lead + (a.down !== b.down ? 0.15 : 0.06), t) : 1, mix = (k: keyof Held, f: number) => a[k] + (b[k] - a[k]) * f, air = chest(plan, t), dip = strong * soft(-0.10, 0.03, t - T) * soft(0.9, 0.08, t - T);
  // Right at the ends of the keyboard even he has to go along, from the hips and in one piece; without it his wrists would have to bend to the side. His head stays where it is a little longer and stays upright.
  p.shift = [13 * over + 3 * wander(t, 1.9, 5001), 0, -2.6 * loud + 2.5 * wander(t, 2.3, 5503)]; p.hips = [0, 0, 0]; const roll = -1.25 * over;
  for (const [s, k] of [['spine05', 1], ['spine04', 1], ['spine03', 0.8], ['spine02', 0.6], ['spine01', 0.3]] as const) p.turn[s] = [(-0.55 * loud - 0.22 * dip + 0.15 * air) * k, -0.4 * side * k, roll * k];
  add(p, 'spine02', 0.75 * air); add(p, 'spine01', 0.65 * air); p.shoulder.L = [0, 0, 0.95 * air]; p.shoulder.R = [0, 0, -0.95 * air];
  const level = -roll * 3.7, lean = mix('lean', ease), turn = mix('turn', ease) - 4 * side + 1.1 * wander(t, 2.9, 6511), down = mix('down', ease), nod = mix('nod', ease) + 1.5 * loud - 0.8 * air - 1.9 * dip - 5.6 * down + 1.0 * wander(t, 1.7, 6007);
  add(p, 'neck01', nod * 0.3, turn * 0.22, level * 0.45 + lean * 0.3); add(p, 'neck02', nod * 0.3, turn * 0.3, level * 0.35 + lean * 0.3); add(p, 'head', nod * 0.4, turn * 0.48, level * 0.2 + lean * 0.4);
  // His eyes: mostly ahead, over the piano; now and then down to the keys. They go first, the head follows. Between its moments they still find another spot now and then.
  const hop = Math.floor(t / 1.7), jump = soft(0.5, 0.54, t / 1.7 - hop), spot = (chance(hop + 801) + (chance(hop + 802) - chance(hop + 801)) * jump - 0.5) * 0.09, look = (h: Held) => h.down ? [0.20 * side + 0.22 * h.x * Math.min(1, apart / 500), 0.40 + 0.08 * h.y] as const : [0.06 * side + 0.26 * h.x, 0.09 + 0.12 * h.y + 0.06 * h.ear] as const, A = look(a), B = look(b); p.gaze.set(A[0] + (B[0] - A[0]) * eye + spot, -(A[1] + (B[1] - A[1]) * eye), -1).normalize();
  const every = 4.3, i = Math.floor(t / every), d = t - (i + 0.1 + 0.7 * chance(i + 90)) * every, twice = chance(i + 171) < 0.2 ? soft(0.34, 0.41, d) - soft(0.43, 0.6, d) : 0, go = n && a.down !== b.down ? soft(-0.02, 0.05, t - T - lead) - soft(0.09, 0.26, t - T - lead) : 0, rest = 0.10 * mix('down', eye) + 0.16 * mix('ear', ease); p.lid = rest + (0.43 - rest) * Math.max(soft(0, 0.07, d) - soft(0.1, 0.28, d), twice, 0.8 * go);
}
/** A hand with a moment to itself: the wrist goes up first and takes the hand with it, the fingers hang from it and are the last to leave; then it sinks back. A few centimetres, never a gesture. */
export function supple(g: Gap, q: Float32Array) { const first = g.up(0.25, 0.3), then = g.up(0.6, 0.35); q[1]! += 16 * first + 12 * then; q[2]! += 5 * then; q[4]! -= 0.085 * first + 0.015 * then; /* no more than that, or his fingertips would sink into the keys */ }
