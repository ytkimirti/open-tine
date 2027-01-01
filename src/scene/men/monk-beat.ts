// Where the beat is in a song that nobody counted in: found from the notes his hands play, so that he can rock and stamp with it.
import type { Track } from '../hands.ts';
const RATE = 50;
export type Beat = { /** Seconds of every beat. */ at: number[]; /** How strongly the notes say so, 0 to 1, for each. */ firm: number[] };
/** The steady pulse that most of the strong notes fall on, allowed to drift: how long a beat is comes from how well the notes agree with themselves that much later, and then the best way through them is looked for. */
export function beats(tr: Track): Beat {
  const n = Math.ceil(tr.frames / tr.fps * RATE) + 1, hit = new Float32Array(n); for (const k of tr.touches) { const x = Math.min(n - 1, Math.max(0, k.b * RATE)), i = Math.floor(x), w = 0.3 + 0.7 * Math.min(1, Math.max(0, (0.075 - (k.b - k.s)) / 0.06)) + (k.hand ? 0 : 0.25); hit[i] += w * (1 - x + i); if (i + 1 < n) hit[i + 1] += w * (x - i); }
  const on = Float32Array.from(hit, (_, i) => Math.min(2.5, 0.25 * (hit[i - 2] ?? 0) + 0.7 * (hit[i - 1] ?? 0) + hit[i] + 0.7 * (hit[i + 1] ?? 0) + 0.25 * (hit[i + 2] ?? 0)));
  // As long as a beat can be, 0.36 to 1 s, and most likely somewhat over half a second.
  let long = 30, best = -1; for (let L = Math.round(0.36 * RATE); L <= RATE; L++) { let s = 0; for (let i = 0; i + 2 * L < n; i++) s += on[i] * (on[i + L] + 0.5 * on[i + 2 * L]); s *= Math.exp(-0.5 * (Math.log2(L / RATE / 0.56) / 0.6) ** 2); if (s > best) { best = s; long = L; } }
  const sum = new Float32Array(n), from = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) { let top = 0; for (let d = Math.round(long * 0.6); d <= long * 1.6; d++) { const j = i - d; if (j < 0) break; const s = sum[j] - 9 * Math.log(d / long) ** 2; if (s > top) { top = s; from[i] = j; } } sum[i] = on[i] + top; }
  let end = n - 1; for (let i = n - 1; i > Math.max(0, n - 1 - 1.5 * long); i--) if (sum[i] > sum[end]) end = i; const at: number[] = [], firm: number[] = []; for (let i = end; i >= 0; i = from[i]) { at.unshift(i / RATE); firm.unshift(Math.min(1, on[i] / 1.6)); } return { at, firm };
}
/** Which beat it is at a moment, and how far on to the next one: 3.25 is a quarter past the fourth. */
export function count(b: Beat, t: number) { const { at } = b; if (at.length < 2) return 0; let lo = 0, hi = at.length - 1; if (t <= at[0]) return (t - at[0]) / (at[1] - at[0]); if (t >= at[hi]) return hi + (t - at[hi]) / (at[hi] - at[hi - 1]); while (hi - lo > 1) { const m = lo + hi >> 1; if (at[m] <= t) lo = m; else hi = m; } return lo + (t - at[lo]) / (at[hi] - at[lo]); }

/** In which stretches of sixteen beats the music carries him along, 0 to 1 for each: the liveliest third of them, and none where it is quiet all the time. */
export function stretches(tr: Track, b: Beat): number[] {
  const n = Math.ceil(b.at.length / 16); if (b.at.length < 2) return []; const times = tr.touches.map(k => k.b).sort((x, y) => x - y), life = Array.from({ length: n }, (_, k) => { const from = b.at[k * 16], to = b.at[Math.min(b.at.length - 1, k * 16 + 16)]; let c = 0, last = -1; for (const t of times) if (t >= from && t < to && t - last > 0.045) { c++; last = t; } const f = b.firm.slice(k * 16, k * 16 + 16); return to > from ? c / (to - from) * (0.5 + 0.5 * f.reduce((a, x) => a + x, 0) / f.length) : 0; });
  const level = [...life].sort((x, y) => y - x)[Math.floor(n / 3)] ?? 0; return life.map(x => Math.min(1, Math.max(0, (x - level * 0.97) / (level * 0.06 + 1e-6))) * Math.min(1, Math.max(0, (x - 1.6) / 1.8)));
}
/** How far he goes with the beat just now, coming and going over four beats. */
export function carried(s: readonly number[], beat: number) { const x = Math.max(0, beat) / 16, k = Math.floor(x), f = Math.min(1, Math.max(0, (x - k - 0.75) * 4)), g = f * f * (3 - 2 * f); return (s[k] ?? 0) * (1 - g) + (s[k + 1] ?? 0) * g; }
