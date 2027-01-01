// How he moves with what he plays. Nothing here runs by the clock: every circle of his trunk comes down on a strong note, he throws himself back after a chord that deserves it, and a hand with nothing to do beats time for the other one. All of it is planned once for a song (`hear`), and then asked for at any moment.
import { add, chance, soft, type Gap, type Moment, type Pose } from './man.ts'; import type { Track } from '../hands.ts';
const TAU = Math.PI * 2, { sin, cos, min, max, abs, floor } = Math;
/** A note or a chord: when, how strong (1 is a strong one of this song), and to which side. */ type Hit = { t: number; s: number; side: number };
/** Moments from a list and the turns between them: whole numbers at the moments, and no corner at any of them. */
class Rounds {
  constructor(private at: number[]) {}
  turn(t: number) {
    const a = this.at, n = a.length; let lo = 0, hi = n - 1; if (t <= a[0]) return (t - a[0]) / (a[1] - a[0]); if (t >= a[n - 1]) return n - 1 + (t - a[n - 1]) / (a[n - 1] - a[n - 2]);
    while (hi - lo > 1) { const m = lo + hi >> 1; if (a[m] <= t) lo = m; else hi = m; } const d = (i: number) => 1 / (a[i + 1] - a[i]), v = (i: number) => i <= 0 || i >= n - 1 ? d(min(max(i, 0), n - 2)) : 2 * d(i - 1) * d(i) / (d(i - 1) + d(i)), h = a[lo + 1] - a[lo], x = (t - a[lo]) / h, x2 = x * x, x3 = x2 * x;
    return lo + (3 * x2 - 2 * x3) + (x3 - 2 * x2 + x) * h * v(lo) + (x3 - x2) * h * v(lo + 1);
  }
}
export class Moves {
  private all: Hit[] = []; private of: [Hit[], Hit[]] = [[], []]; private body = new Rounds([0, 6]); private skull = new Rounds([0, 3]); /** When he throws himself back. */ private away: number[] = [];
  hear(song: Track) {
    const end = song.frames / song.fps, notes = song.touches.map(k => ({ t: k.b, s: 0.3 + Math.min(1, Math.max(0, (0.075 - (k.b - k.s)) / 0.06)), side: k.hand ? 1 : -1 })).sort((a, b) => a.t - b.t);
    const gather = (l: Hit[]) => { const o: Hit[] = []; for (const k of l) { const p = o[o.length - 1]; if (p && k.t - p.t < 0.06) { p.side = (p.side * p.s + k.side * k.s) / (p.s + k.s); p.s += k.s; } else o.push({ ...k }); } const top = o.map(k => k.s).sort((a, b) => a - b)[floor(o.length * 0.88)] || 1; for (const k of o) k.s = min(1.3, k.s / top); return o; };
    this.all = gather(notes); this.of = [gather(notes.filter(k => k.side < 0)), gather(notes.filter(k => k.side > 0))];
    // The strongest note in reach of where the last turn ended is where this one ends.
    const best = (from: number, to: number, mid: number, much = (k: Hit) => k.s) => { let o = -1, top = -1; for (const k of this.all) { if (k.t < from) continue; if (k.t > to) break; const v = much(k) * (1 - 0.35 * abs(k.t - mid) / (to - from)); if (v > top) { top = v; o = k.t; } } return o; };
    const rounds = (least: number, most: number, mid: number) => { const at = [-most]; while (at[at.length - 1] < end + most) { const l = at[at.length - 1], n = best(l + least, l + most, l + mid); at.push(n < 0 ? l + mid : n); } return new Rounds(at); };
    this.body = rounds(4.4, 7.6, 5.9); this.skull = rounds(2.3, 4.3, 3.1); this.away = [];
    const after = new Map(this.all.map((k, i) => [k, min(1.5, (this.all[i + 1]?.t ?? end) - k.t)])); for (let t = 12; t < end - 9;) { const n = best(t, t + 26, t + 8, k => k.s * (0.45 + after.get(k)!)); if (n < 0) { t += 20; continue; } if (n < end - 6) this.away.push(n); t = n + 24 + 12 * chance(n); }
  }
  /** How a string of notes pushes: down a little before each of them, lowest as it sounds, and slowly up again. To `side` also where from. */
  private push(l: Hit[], t: number, before = 0.17, up = 0.55, side = false) { let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m].t <= t - up - 0.05) a = m + 1; else b = m; } let o = 0; for (; a < l.length && l[a].t < t + before; a++) { const x = t - l[a].t; o += l[a].s * (side ? l[a].side : 1) * soft(-before, 0.03, x) * (1 - soft(0.03, up, x)); } return side ? 1.4 * Math.tanh(o / 1.4) : 1.5 * (1 - Math.exp(-o / 1.5)); }
  /** Thrown back: 0 to 1, and how far that swing has gone. */
  back(t: number) { let o = 0; for (const a of this.away) if (t > a && t < a + 5) o = max(o, soft(0.05, 1.6, t - a) * (1 - soft(2.1, 4.6, t - a))); return o; }
  move(m: Moment, p: Pose) {
    const { t, loud, side, over, z, apart } = m, wide = 1 - 0.4 * soft(560, 950, apart), far = this.back(t) * wide, k = 1 - far, LAG = 0.26;
    // His trunk goes round from the hips. His head goes after it a quarter of a second later, and round by itself on top of that.
    const round = (t: number) => { const a = TAU * this.body.turn(t); return [cos(a), sin(a)]; }, big = (0.60 + 0.5 * loud) * (1 - 0.3 * far), [fore, aside] = round(t), [fore2, aside2] = round(t - LAG), b = TAU * this.skull.turn(t - 0.12), hit = this.push(this.all, t), late = this.push(this.all, t - 0.07), to = this.push(this.all, t, 0.2, 0.7, true), reach = -0.012 * (625 - z);
    // Forward is down: nod below 0. On the strong note at the end of a turn he is furthest in and lowest.
    p.shift = [30 * over, 0, 0]; p.hips = [-0.8 * fore * big + 1.5 * far, 0, 0.9 * aside * big];
    for (const [bone, n, s, b_] of [['spine05', 1.7, 2.2, 10], ['spine04', 1.8, 2.0, 11], ['spine03', 1.6, 1.6, 11], ['spine02', 1.2, 1.0, 8], ['spine01', 0.8, 0.5, 3]] as const) add(p, bone, -n * fore * big + b_ * far + reach * k - (0.5 * loud + 0.55 * hit) * k, side * -1.3, s * aside * big - over * (s * 1.5) - 0.35 * to * k);
    const behind = 7.1 * big * (fore - fore2) / 3, aslant = 7.3 * big * (aside2 - aside) / 3, roll = far * sin(b);
    add(p, 'neck01', behind - 3.2 * cos(b) * big - 1.6 * late * k + 13 * far, side * -2.5 + 4 * sin(b) * big + 5 * roll, aslant + 4.2 * sin(b) * big + over * 2 + 4 * roll); add(p, 'neck02', behind - 1 * k - 2.6 * cos(b + 0.3) * big - 1.3 * late * k + 16 * far, 3.5 * sin(b + 0.3) * big + 5 * roll, aslant + 3.8 * sin(b + 0.3) * big + over * 1.6 + 4 * roll);
    add(p, 'head', behind - 2 * k - 2.2 * cos(b + 0.6) * big - 1.6 * late * k + 9 * far, side * -2.5 + 3 * sin(b + 0.5) * big, aslant + 2.6 * sin(b + 0.6) * big + over);
    // His eyes are shut for most of it. Now and then he looks at what his hands do.
    const look = soft(0.72, 0.8, chance(floor(t / 5.3) + 11)) * soft(0, 0.5, t % 5.3) * soft(5.3, 4.8, t % 5.3) * k; p.lid = p.lid + (0.6 - p.lid) * (1 - look);
    // And he sings, never quite what he plays: the mouth opens on the stronger notes and is never still.
    p.mouth = min(1, max(0, 0.14 + 0.34 * hit + 0.16 * sin(t * 4.3 + 2 * sin(t * 0.9)) * (0.4 + loud) + 0.12 * sin(t * 2.1 + 1) + 0.15 * far));
  }
  /** The free hand conducts: it goes up to where his face is, the forearm upright, one finger out, and comes down with every note of the other hand. */
  hand(g: Gap, q: Float32Array) {
    const long = g.since + g.until, w = g.up(0.8, 0.62) * soft(1.3, 2.1, long); if (w <= 0) return; const beat = this.push(this.of[1 - g.hand], g.t, 0.22, 0.6), s = sin(g.t * 1.3 + g.hand * 2), to = (i: number, v: number, k = w) => { q[i] += (v - q[i]) * k; };
    to(0, -205 + 16 * s - 18 * beat, w * 0.85); to(1, 372 + 12 * s - 92 * beat); to(2, 628 - 26 * beat); to(3, 0.12 + 0.1 * s); to(4, UP + 0.5 * beat); to(5, 0.30);
    for (const [f, v] of [[1, -10], [2, 12], [3, 34], [4, 36], [5, -4], [6, 14 + 10 * beat], [7, 22], [8, 12], [9, -4], [10, 46], [11, 58], [12, 30], [13, -6], [14, 58], [15, 66], [16, 34], [17, -8], [18, 62], [19, 64], [20, 34]] as const) to(6 + f, v * DEG);
  }
}
/** How far the hand points up, and degrees as the hand has them. */ const UP = 0.55, DEG = Math.PI / 180;
