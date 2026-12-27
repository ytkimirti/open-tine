// When a key goes down and up. How long it takes to go down hangs on how hard it is played: about 25 ms for a loud note and 160 for a soft one,
// as measured on three grands by Goebl, Bresin and Galembo (2005). tools/hands/move.py counts the same way for the hands.
import type { Ev } from './engine.ts';
/** One key going down once, in seconds: it starts down, lands, is let go of, and is up again. */
export type Stroke = { i: number; s: number; b: number; e: number; r: number };
const ease = (x: number) => x * x * (3 - 2 * x), sat = (x: number) => Math.min(1, Math.max(0, x));
/** Nothing but its own weight lifts a key, so it comes up more slowly than the finger does. */
export const RISE = 0.13;
/** How far down a key is at a moment of one stroke, 0 to 1. */
export const sunk = (n: Stroke, t: number) => sat((t - n.s) / (n.b - n.s)) ** 1.7 * (1 - ease(sat((t - n.e) / (n.r - n.e))));
/** When each of these keys is up again: `least` at the earliest, and in time to be struck again. */
export function risen<T extends Omit<Stroke, 'r'>>(all: T[], least: (n: T) => number): (T & Stroke)[] {
  const next = new Map<number, number>(), out = all as (T & Stroke)[]; for (const n of [...out].sort((a, b) => b.s - a.s)) { n.r = Math.max(least(n), Math.min(n.e + RISE, (next.get(n.i) ?? Infinity) - 0.002)); next.set(n.i, n.s); } return out;
}
const force = (v: number) => 2 ** ((v * 127 - 52) / 25), lead = (v: number) => Math.min(0.15, 0.0895 * force(v) ** -0.72), after = (v: number) => Math.min(0.03, Math.max(-0.003, 0.02 * force(v) ** -0.9 - 0.006));
/** The strokes of a score that no hands were worked out for, in order. */
export function strokes(ev: readonly Ev[], low: number): Stroke[] {
  const by = new Map<number, { on: number; off: number; v: number }[]>(), out: Omit<Stroke, 'r'>[] = []; for (const e of ev) if (e.kind === 1 || e.kind === 0) { const l = by.get(e.key) ?? []; by.set(e.key, l); const last = l[l.length - 1]; if (last && last.off === Infinity) last.off = e.t; if (e.kind === 1) l.push({ on: e.t, off: Infinity, v: e.v }); }
  for (const [key, l] of by) { let up = -Infinity; l.forEach((n, k) => { const m = l[k + 1], off = n.off === Infinity ? n.on + 0.5 : n.off, s = Math.max(n.on - lead(n.v), Math.min(up, n.on - 0.018)), b = Math.max(s + 0.018, n.on + after(n.v)), lim = m ? m.on - 0.03 : Infinity, e = Math.max(b + 0.008, Math.min(off - 0.025, lim - 0.03)); up = e + 0.05; out.push({ i: key - low, s, b, e }); }); }
  return risen(out.sort((a, b) => a.s - b.s), n => n.e + 0.02);
}
/** How far each key is down at a moment, and which are being held. The strokes come in the order they start. */
export function down(all: readonly Stroke[], t: number, shift: number, press: Float32Array, held: Uint8Array) { held.fill(0); press.fill(0); for (const n of all) { if (n.s > t) break; if (n.r < t) continue; const i = n.i + shift; if (i < 0 || i >= press.length) continue; press[i] = Math.max(press[i], sunk(n, t)); if (t < n.e) held[i] = 1; } }
