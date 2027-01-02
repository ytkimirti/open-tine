// How Chopin moves: little, and never on a clock. Before the song begins he goes through its notes and marks where phrases begin and where the strongest notes are. There he breathes in, there his head moves, and sometimes he looks up; for the rest he bows over the keys and watches his hands.
// What is known: a still trunk, elbows hanging, supple wrists (his own notes for a method, Mikuli, Kleczyński). Götzenberger drew him in 1838 with a level head and eyes ahead; here he looks at what he plays, because from across a room that is what shows that he plays it. Where exactly he looks is made up.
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
/** Where his head is between two of his moments, degrees to his left, down and leaning; whether the new one begins with a look up from the keys, for how long, and how much he listens then. `x` and `y`: to where. */
type Held = { turn: number; nod: number; lean: number; up: number; stay: number; ear: number; x: number; y: number };
function held(p: Plan, n: number, end: number): Held {
  const c = (k: number) => chance(n * 1.7 + k), T = p.at[n] ?? 0, room = (p.at[n + 1] ?? end) - T - 1.3, up = n > 0 && !p.strong[n] && c(11) < 0.5 && room > 0.9 && T < end - 6 ? 1 : 0, ear = up && c(401) < 0.45 ? 1 : 0;
  return { turn: (c(31) - 0.5) * 4, nod: (c(77) - 0.5) * 3, lean: ear * (c(433) < 0.6 ? -2.6 : 2.6) + (c(91) - 0.5) * 1.6, up, stay: Math.min(1.1 + 1.5 * c(19), room), ear, x: c(57) - 0.5, y: c(63) };
}
/** Nobody holds quite still: from one place to another, none of them like the last, -1 to 1. */
const wander = (t: number, every: number, seed: number) => { const i = Math.floor(t / every), f = t / every - i, a = chance(i + seed), b = chance(i + 1 + seed); return 2 * (a + (b - a) * f * f * (3 - 2 * f)) - 1; };
/** His eyes when he bows his head, and the tips of his fingers seen from his wrists, millimetres. */
const EYES = [0, 530, 708] as const, KEYS = 22, TIPS = -118, D = 180 / Math.PI;
/** At a moment: how he sits, where he looks. */
export function still(plan: Plan, m: Moment, p: Pose) {
  const { t, loud, side, over, apart, end } = m, n = Math.max(0, last(plan.at, t + 0.3)), T = plan.at[n] ?? 0, strong = plan.strong[n] ?? 0, a = held(plan, n - 1, end), b = held(plan, n, end), lead = strong ? 0.02 : -0.3; /* before a phrase he moves ahead of it, a strong note moves him */
  const ease = n ? soft(T + lead, T + lead + 0.9 + 0.7 * chance(n + 5), t) : 1, mix = (k: keyof Held) => a[k] + (b[k] - a[k]) * ease, air = chest(plan, t), dip = strong * soft(-0.10, 0.03, t - T) * soft(0.9, 0.08, t - T);
  // At the beginning of some phrases he looks up from the keys, past them or to the side, more often to his right, where his listeners are, and listens; then his eyes go back, and his head after them.
  const up = b.up * soft(T - 0.3, T + 0.6, t) * soft(T + b.stay + 1.1, T + b.stay, t), away = b.up * soft(T - 0.32, T - 0.2, t) * soft(T + b.stay + 0.08, T + b.stay - 0.06, t);
  // Otherwise he watches what he plays: one hand, then the other, or what is between them. The eyes jump there, the head comes slowly.
  const every = 2.3, k = Math.floor(t / every), f = t / every - k - 0.5 * chance(k + 811), pick = (i: number) => { const c = chance(i + 801); return c < 0.36 ? -1 : c < 0.8 ? 1 : 0; }, from = pick(k), to = pick(k + 1), at = (g: number) => m.x + (from + (to - from) * g) * Math.min(apart, 700) * 0.46, near = at(soft(0.22, 0.52, f)), eye = at(soft(0.2, 0.22, f));
  // Right at the ends of the keyboard even he has to go along, from the hips and in one piece; without it his wrists would have to bend to the side. His head stays where it is a little longer.
  p.shift = [13 * over + 3 * wander(t, 1.9, 5001), 0, -2.6 * loud + 2.5 * wander(t, 2.3, 5503)]; p.hips = [0, 0, 0]; const roll = -1.25 * over, bow = 1 - 0.45 * up;
  for (const [s, k, round] of [['spine05', 1, 1.6], ['spine04', 1, 0.2], ['spine03', 0.8, -1.5], ['spine02', 0.6, -2.6], ['spine01', 0.3, -3]] as const) p.turn[s] = [(-0.55 * loud - 0.22 * dip + 0.15 * air) * k + round * bow, -0.4 * side * k, roll * k];
  add(p, 'spine02', 0.75 * air); add(p, 'spine01', 0.65 * air); p.shoulder.L = [0, 0, 0.95 * air]; p.shoulder.R = [0, 0, -0.95 * air];
  const level = -roll * 3.7, lean = mix('lean') * (0.4 + 0.6 * Math.max(up, 1 - b.up)), watch = -19 * Math.tanh(0.5 * Math.atan2(near - p.shift[0], 520) * D / 19), aside = -(b.x * 22 + 6) * up, turn = mix('turn') + watch * (1 - 0.75 * up) + aside + 1.1 * wander(t, 2.9, 6511), nod = mix('nod') - 16.5 * (1 - up) + (1.5 + 3 * b.y) * up + 0.8 * loud - 0.6 * air - 1.9 * dip + 1.0 * wander(t, 1.7, 6007);
  add(p, 'neck01', nod * 0.3, turn * 0.22, level * 0.45 + lean * 0.3); add(p, 'neck02', nod * 0.28, turn * 0.3, level * 0.35 + lean * 0.3); add(p, 'head', nod * 0.42, turn * 0.48, level * 0.2 + lean * 0.4);
  // Where that is from his skull, which has turned and bowed already. Eyes do not go down further than some 30 degrees: the rest is half closed lids.
  let tip = nod, yaw = turn; for (const s of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) { tip += p.turn[s]![0]; yaw += p.turn[s]![1]; }
  const hop = Math.floor(t / 0.9), jump = soft(0.5, 0.56, t / 0.9 - hop), spot = (i: number) => chance(hop + i) + (chance(hop + i + 1) - chance(hop + i)) * jump - 0.5, dx = eye + 44 * spot(841) - p.shift[0] - EYES[0], dz = EYES[2] - (m.z + TIPS + 40 * spot(871)), dy = EYES[1] - KEYS, c = Math.cos(yaw / D), s = Math.sin(yaw / D), x = dx * c + dz * s, z = Math.max(dz * c - dx * s, 60), low = Math.atan2(dy, z) * D + tip, down = 30 - 4 * Math.log1p(Math.exp((30 - low) / 4)), far = Math.hypot(dy, z), g = [Math.max(-0.5, Math.min(0.5, x / far * Math.sin(down / D) / Math.sin(low / D))), -Math.sin(down / D), -Math.cos(down / D)] as const, o = [0.25 * b.x + 0.08 + 0.05 * spot(891), -(0.03 + 0.10 * b.y), -1] as const;
  p.gaze.set(g[0] + (o[0] - g[0]) * away, g[1] + (o[1] - g[1]) * away, g[2] + (o[2] - g[2]) * away).normalize();
  // The lids go down with what they cover. He blinks when he wants to, and when his eyes go far.
  const beat = 4.3, i = Math.floor(t / beat), d = t - (i + 0.1 + 0.7 * chance(i + 90)) * beat, twice = chance(i + 171) < 0.2 ? soft(0.34, 0.41, d) - soft(0.43, 0.6, d) : 0, wink = (q: number) => soft(-0.02, 0.05, q) - soft(0.09, 0.26, q), go = b.up * Math.max(wink(t - T + 0.3), wink(t - T - b.stay)), rest = 0.06 * (1 - away) + 0.12 * b.ear * away; p.lid = rest + (0.53 - rest) * Math.max(soft(0, 0.07, d) - soft(0.1, 0.28, d), twice, 0.8 * go);
}
/** A hand with a moment to itself: the wrist goes up first and takes the hand with it, the fingers hang from it and are the last to leave; then it sinks back. A few centimetres, never a gesture. */
export function supple(g: Gap, q: Float32Array) { const first = g.up(0.25, 0.3), then = g.up(0.6, 0.35); q[1]! += 16 * first + 12 * then; q[2]! += 5 * then; q[4]! -= 0.085 * first + 0.015 * then; /* no more than that, or his fingertips would sink into the keys */ }
