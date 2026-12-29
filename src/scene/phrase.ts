// What he is playing around each moment, read from the notes: chords, a run and which way it goes, one hand alone, hands far apart, the same key over and over, or a sound that is left to ring. The film (cinema.ts) chooses its shots by it.
import type { Track } from './hands.ts';
/** `chords`: many keys at once. `run`: one hand, note after note. `left`, `right`: that hand does most of it. `wide`: hands far apart. `again`: the same keys over and over. `held`: nothing new is struck, what sounds goes on. */
export const PLAYS = ['chords', 'run', 'left', 'right', 'wide', 'again', 'held'] as const; export type Play = typeof PLAYS[number];
/** Something the film may want to begin a shot with: when, how long it goes on, and whose hand it is, 2 for both. */
export type Mark = { at: number; until: number; what: 'run' | 'chords' | 'held'; hand: 0 | 1 | 2 };
export type Phrase = { /** How much there is of each between two moments, 0 to 1. */ of: (a: number, b: number) => Record<Play, number>; marks: Mark[]; /** Where on the keyboard it is played, millimetres from its middle, for a camera that follows slowly. */ where: (t: number) => number };
/** Millimetres from the middle of the keyboard to a key, counted from the lowest A. */
export const across = (i: number) => (i - 43.5) * 13.7;
const sat = (x: number) => Math.min(1, Math.max(0, x)), first = (l: readonly { at: number }[], t: number) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].at < t) a = m + 1; else b = m; } return a; };
export function phrase(t: Track): Phrase {
  const end = t.frames / t.fps, all = [...t.touches].sort((a, b) => a.b - b.b).map(k => ({ at: k.b, i: k.i, hand: k.hand as 0 | 1 })), groups: { at: number; keys: typeof all }[] = [], marks: Mark[] = [];
  for (const k of all) { const l = groups[groups.length - 1]; if (l && k.at - l.at < 0.05) l.keys.push(k); else groups.push({ at: k.at, keys: [k] }); }
  // A run: eight notes or more of one hand, one after the other, that get somewhere.
  for (const h of [0, 1] as const) { const s = all.filter(k => k.hand === h); for (let a = 0, i = 1; i <= s.length; i++) { const gap = i < s.length ? s[i].at - s[i - 1].at : 9; if (gap < 0.3 && gap > 0.03) continue; if (i - a >= 8) { const x = s.slice(a, i).map(k => k.i); if (Math.max(...x) - Math.min(...x) >= 7) marks.push({ at: s[a].at, until: s[i - 1].at, what: 'run', hand: h }); } a = i; } }
  const full = groups.filter(g => g.keys.length >= 4); full.forEach((g, i) => { if (!i || g.at - full[i - 1].at > 4) { let j = i; while (j + 1 < full.length && full[j + 1].at - full[j].at < 2.5) j++; if (j > i) marks.push({ at: g.at, until: full[j].at, what: 'chords', hand: 2 }); } });
  groups.forEach((g, i) => { const next = groups[i + 1]?.at ?? end; if (next - g.at > 1.6) marks.push({ at: g.at, until: next, what: 'held', hand: 2 }); }); marks.sort((a, b) => a.at - b.at); const runs = marks.filter(m => m.what === 'run');
  const n = Math.max(2, Math.ceil(end * 10)), raw = new Float32Array(n); { let x = 0; for (let i = 0; i < n; i++) { const a = first(all, i / 10 - 0.7), b = first(all, i / 10 + 0.9); if (b > a) { let s = 0; for (let k = a; k < b; k++) s += across(all[k].i); x = s / (b - a); } raw[i] = Math.min(520, Math.max(-520, x)); } } let way = raw; for (let k = 0; k < 3; k++) { const c = new Float32Array(n), w = 8; let s = 0; for (let i = -w; i <= w; i++) s += way[Math.min(n - 1, Math.max(0, i))]; for (let i = 0; i < n; i++) { c[i] = s / (2 * w + 1); s += way[Math.min(n - 1, i + w + 1)] - way[Math.max(0, i - w)]; } way = c; }
  return { marks, where: x => { const f = Math.min(n - 1.001, Math.max(0, x * 10)), i = Math.floor(f); return way[i] + (way[i + 1] - way[i]) * (f - i); },
    of: (a, b) => {
      const long = Math.max(0.1, b - a), g = groups.slice(first(groups, a), first(groups, b)), k = g.flatMap(x => x.keys), l = k.filter(x => !x.hand), r = k.filter(x => x.hand), mid = (q: typeof k) => q.reduce((s, x) => s + across(x.i), 0) / q.length, count = new Map<number, number>(); for (const x of k) count.set(x.i, (count.get(x.i) ?? 0) + 1); let most = 0; for (const v of count.values()) most = Math.max(most, v); let quiet = 0, was = a; for (const x of g) { quiet = Math.max(quiet, x.at - was); was = x.at; } quiet = Math.max(quiet, b - was);
      const share = k.length ? l.length / k.length : 0.5; return { chords: sat(g.filter(x => x.keys.length >= 4).length / long / 0.9), run: sat(runs.reduce((s, m) => Math.max(s, Math.min(b, m.until) - Math.max(a, m.at)), 0) / long * 1.25), left: sat((share - 0.6) / 0.3), right: sat((0.4 - share) / 0.3), wide: l.length && r.length ? sat((mid(r) - mid(l) - 430) / 250) : 0, again: sat((most / long - 0.9) / 1.4), held: sat((quiet - 0.9) / Math.max(1, long - 1.4)) };
    } };
}
