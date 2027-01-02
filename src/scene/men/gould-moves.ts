// How he moves with what he plays. Nothing here runs by the clock: every circle of his trunk comes down on a strong note, he throws himself back after a chord that deserves it, and a hand with nothing to do beats time for the other one. All of it is planned once for a song (`hear`), and then asked for at any moment.
import { add, chance, soft, type Gap, type Moment, type Pose } from './man.ts'; import { pose, type Track } from '../hands.ts';
const TAU = Math.PI * 2, { sin, cos, min, max, abs, floor, hypot, sqrt } = Math;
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
/** Where his shoulder joint is as he sits, and how long his arm is. Millimetres, from his file. */ const SHOULDER = { x: 193, y: 203, z: 853 }, ARM = 531;
/** And where it is when he is thrown all the way back. */ const FAR = { x: 190, y: 278, z: 1106 };
export class Moves {
  private all: Hit[] = []; private of: [Hit[], Hit[]] = [[], []]; private body = new Rounds([0, 6]); private skull = new Rounds([0, 3]); /** When he throws himself back, and how far. */ away: [at: number, much: number][] = []; /** From when to when his ankles are crossed. */ crossed: [from: number, to: number][] = [];
  hear(song: Track) {
    const end = song.frames / song.fps, notes = song.touches.map(k => ({ t: k.b, s: 0.3 + min(1, max(0, (0.075 - (k.b - k.s)) / 0.06)), side: k.hand ? 1 : -1 })).sort((a, b) => a.t - b.t);
    const gather = (l: Hit[]) => { const o: Hit[] = []; for (const k of l) { const p = o[o.length - 1]; if (p && k.t - p.t < 0.06) { p.side = (p.side * p.s + k.side * k.s) / (p.s + k.s); p.s += k.s; } else o.push({ ...k }); } const top = o.map(k => k.s).sort((a, b) => a - b)[floor(o.length * 0.88)] || 1; for (const k of o) k.s = min(1.3, k.s / top); return o; };
    this.all = gather(notes); this.of = [gather(notes.filter(k => k.side < 0)), gather(notes.filter(k => k.side > 0))];
    // The strongest note in reach of where the last turn ended is where this one ends.
    const best = (from: number, to: number, mid: number, much = (k: Hit) => k.s) => { let o = -1, top = 0; for (const k of this.all) { if (k.t < from) continue; if (k.t > to) break; const v = much(k) * (1 - 0.35 * abs(k.t - mid) / (to - from)); if (v > top) { top = v; o = k.t; } } return o; };
    const rounds = (least: number, most: number, mid: number) => { const at = [-most]; while (at[at.length - 1] < end + most) { const l = at[at.length - 1], n = best(l + least, l + most, l + mid); at.push(n < 0 ? l + mid : n); } return new Rounds(at); };
    this.body = rounds(4.4, 7.6, 5.9); this.skull = rounds(2.3, 4.3, 3.1); this.away = [];
    // He throws himself back after a chord that deserves it, or where a phrase ends, and only as far as his arms still reach what they play.
    const o = new Float32Array(64), after = new Map(this.all.map((k, i) => [k, min(1.5, (this.all[i + 1]?.t ?? end) - k.t)])), known = new Map<number, number>();
    const reach = (at: number) => { let m = known.get(at); if (m !== undefined) return m; m = 1; for (let t = at + 0.3; t < at + 4.3; t += 0.1) { const up = soft(0.05, 1.7, t - at) * (1 - soft(2.0, 4.5, t - at)); for (const h of [0, 1] as const) { pose(song, h, t, o); while (m > 0.1 && hypot(SHOULDER.x + (FAR.x - SHOULDER.x) * m * up + o[0], SHOULDER.y + (FAR.y - SHOULDER.y) * m * up - o[1], SHOULDER.z + (FAR.z - SHOULDER.z) * m * up - o[2]) > ARM * 0.915) m -= 0.05; } } known.set(at, m); return m; };
    for (let t = 12; t < end - 9;) { const n = best(t, min(t + 26, end - 6), t + 8, k => { const r = reach(k.t); return r < 0.6 ? 0 : k.s * (0.45 + after.get(k)!) * r; }); if (n < 0) { t += 20; continue; } this.away.push([n, reach(n)]); t = n + 24 + 12 * chance(n); }
    // His ankles are crossed from the start of a song without pedal, and in some of the stretches between two swings in which it stays up.
    this.crossed = []; const down = song.pedal; if (!down) return; const swings = [-9, ...this.away.map(a => a[0]), end + 9]; for (let i = 0; i <= down.length; i += 2) { const a = i ? down[i - 1] + 0.5 : -9, b = (down[i] ?? end + 9) - 0.5; for (let j = 0; j + 1 < swings.length; j++) { const from = max(a, swings[j] + 5.5), to = min(b, swings[j + 1] - 0.5); if (to - from > 11 && (from < 0 || chance(from) > 0.4)) this.crossed.push([from < 0 ? -9 : from, to]); } }
  }
  /** How a string of notes pushes: down a little before each of them, lowest as it sounds, and slowly up again. To `side` also where from. */
  private push(l: Hit[], t: number, before = 0.17, up = 0.55, side = false) { let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m].t <= t - up - 0.05) a = m + 1; else b = m; } let o = 0; for (; a < l.length && l[a].t < t + before; a++) { const x = t - l[a].t; o += l[a].s * (side ? l[a].side : 1) * soft(-before, 0.03, x) * (1 - soft(0.03, up, x)); } return side ? 1.4 * Math.tanh(o / 1.4) : 1.5 * (1 - Math.exp(-o / 1.5)); }
  /** Thrown back, 0 to 1: up in one swing, a moment at the top, and down again with the next phrase. */
  back(t: number) { let o = 0; for (const [a, much] of this.away) if (t > a && t < a + 5) o = max(o, much * soft(0.05, 1.7, t - a) * (1 - soft(2.0, 4.5, t - a))); return o; }
  /** How far his ankles are crossed, 0 to 1. */
  legs(t: number) { let o = 0; for (const [a, b] of this.crossed) if (t > a && t < b) o = max(o, soft(0, 1.6, t - a) * (1 - soft(-1.6, 0, t - b))); return o; }
  move(m: Moment, p: Pose) {
    const { t, loud, side, over, x, z, apart } = m, far = this.back(t), k = 1 - far, LAG = 0.32, far2 = this.back(t - LAG), k2 = 1 - far2;
    // Loud, with both hands close together in front of him, he would go so far down that his elbows end in his lap: there he goes round less and stays higher.
    const calm = (1 - soft(170, 280, apart)) * soft(0.35, 1, loud), high = calm * (1 - soft(0, 0.45, far));
    // His trunk goes round from the hips. His head goes after it a quarter of a second later, and round by itself on top of that.
    const round = (t: number) => { const a = TAU * this.body.turn(t); return [cos(a), sin(a)]; }, big = (0.60 + 0.5 * loud) * (1 - 0.55 * far) * (1 - 0.5 * calm), [fore, aside] = round(t), [fore2, aside2] = round(t - LAG), b = TAU * this.skull.turn(t - 0.12), hit = this.push(this.all, t), late = this.push(this.all, t - 0.11), to = this.push(this.all, t, 0.2, 0.7, true);
    // A hand close under him needs room: an arm that is folded up cannot play. So he leans away from hands that are near, and in over those that are far out.
    const room = (hand: number, s: number) => sqrt(max(900, 270 ** 2 - (hand - s * SHOULDER.x - 36 * over) ** 2 - 100 ** 2)) - (SHOULDER.z - z), l = room(x - apart / 2, -1), r = room(x + apart / 2, 1), near = (Math.log(Math.exp(l / 18) + Math.exp(r / 18)) * 18), tight = soft(-15, 40, near) * k;
    // And where a hand lies close under him or comes over the middle, his forearm needs the place his belly has: he gives way, back and a little up, and sets down again.
    const arm = max(...[-1, 1].map(s => hypot(x + s * apart / 2 - s * SHOULDER.x - 36 * over, 100, z - SHOULDER.z))), cross = max(x - apart / 2, -x - apart / 2) + 36 * abs(over) * 0.5, give = (1 - (1 - soft(-25, 45, near)) * (1 - soft(-130, -10, cross) * (1 - soft(110, 230, cross)))) * (1 - soft(375, 450, arm)) * (1 - soft(0, 0.45, far)), lean = min(3.2, max(-1.4, near / 20)) * k + GIVE[0] * give + 1.7 * high;
    // Forward is down: a nod below 0. On the strong note at the end of a turn he is furthest in and lowest.
    p.shift = [36 * over, GIVE[1] * give + 10 * high, -64 * far + GIVE[2] * give]; p.knee = { L: [-KNEES, 1, -0.6], R: [-KNEES, 1, -0.6] };
    // His ankles crossed: the left foot goes back, behind the heel of the right one, and stands on its edge on the other side of it. Only where nothing needs the pedal for a while.
    const legs = this.legs(t); if (legs > 0) { const L = m.feet.L, R = m.feet.R, back = soft(0, 0.55, legs), across = soft(0.3, 1, legs), r = soft(0, 0.5, legs), up = sin(Math.PI * legs);
      p.foot.L = { at: [L[0] + (135 - L[0]) * across, L[1] + (126 - L[1]) * across + 34 * up, L[2] + (700 - L[2]) * back], turn: [-7 * across, 10 + 22 * across, 13 * across], bend: 26 * across }; p.foot.R = { at: [28, R[1] + 14 * up, 442], turn: [0, 3, 0], much: r }; p.knee.L = [-KNEES + (KNEES - 0.9) * across, 1, -0.6]; p.knee.R = [-KNEES + (KNEES + 0.4) * r, 1, -0.6]; }
    for (const [bone, n, s, b_] of [['spine05', 1.7, 2.2, 12], ['spine04', 1.8, 2.0, 12.5], ['spine03', 1.6, 1.6, 14], ['spine02', 1.2, 1.0, 9], ['spine01', 0.8, 0.5, 3]] as const) add(p, bone, -n * fore * big * (1 - 0.35 * tight) + b_ * far + lean - (0.5 * loud + 0.7 * hit) * k, side * -1.3, s * aside * big - over * (s * 1.5) - 0.4 * to * k);
    const behind = (7.1 * big * (1 - 0.35 * tight) * (fore - fore2) - 38 * (far - far2)) / 3, aslant = 7.3 * big * (aside2 - aside) / 3, roll = far2 * sin(b), low = -lean * 1.2;
    add(p, 'neck01', behind + low - 3.2 * cos(b) * big - 1.9 * late * k2 + 9 * far2, side * -2.5 + 4 * sin(b) * big + 6 * roll, aslant + 4.2 * sin(b) * big + over * 2 + 5 * roll); add(p, 'neck02', behind + low - 1 * k2 - 2.6 * cos(b + 0.3) * big - 1.6 * late * k2 + 11 * far2, 3.5 * sin(b + 0.3) * big + 6 * roll, aslant + 3.8 * sin(b + 0.3) * big + over * 1.6 + 5 * roll);
    add(p, 'head', behind + low - 2 * k2 - 2.2 * cos(b + 0.6) * big - 2 * late * k2 + 8 * far2, side * -2.5 + 3 * sin(b + 0.5) * big, aslant + 2.6 * sin(b + 0.6) * big + over);
    // An arm that is folded goes with a shoulder that is drawn up.
    const hunch = 12 * soft(660, 615, z) * (1 - soft(0, 0.45, far)), up = hypot(7 * tight, hunch); p.shoulder.L = [0, 0, -up]; p.shoulder.R = [0, 0, up];
    // Most of the time his eyes are shut. In between they are half open and see nothing, and now and then he looks at what his hands do.
    { const g = p.gaze, { y, z } = g; g.y = y * cos(0.36) - z * sin(0.36); g.z = y * sin(0.36) + z * cos(0.36); } /* from under lids that are half down, and not with the white of his eyes */
    const turn = 5.3, n = floor(t / turn), at = (i: number) => { const c = chance(i + 11); return c > 0.8 ? 0.13 : c > 0.45 ? 0.45 : SHUT; }, e = soft(0, 0.7, t - n * turn); p.lid = max(p.lid, (at(n - 1) * (1 - e) + at(n) * e) * k + SHUT * far);
    // And he sings, never quite what he plays: the mouth opens on the stronger notes and is never still.
    p.mouth = min(1, max(0, 0.14 + 0.36 * hit + 0.16 * sin(t * 4.3 + 2 * sin(t * 0.9)) * (0.4 + loud) + 0.12 * sin(t * 2.1 + 1) + 0.15 * far));
  }
  /** The free hand conducts: it goes up to where his face is, the forearm upright, one finger out, and comes down with every note of the other hand. */
  hand(g: Gap, q: Float32Array) {
    const long = g.since + g.until, other = this.of[1 - g.hand], from = g.t - g.since; if (long < 1.3 || g.until > 90 || other.filter(k => k.t > from && k.t < from + long).length < 2) return; const w = g.up(0.8, 0.62) * soft(1.3, 2.1, long); if (w <= 0) return; const beat = this.push(other, g.t, 0.22, 0.6), s = sin(g.t * 1.3 + g.hand * 2), to = (i: number, v: number, k = w) => { q[i] += (v - q[i]) * k; };
    to(0, -232 + 16 * s - 18 * beat, w * 0.85); to(1, 384 + 12 * s - 92 * beat); to(2, 606 - 26 * beat); to(3, 0.12 + 0.1 * s); to(4, UP + 0.5 * beat); to(5, 0.30);
    for (const [f, v] of [[1, -10], [2, 12], [3, 34], [4, 36], [5, -4], [6, 14 + 10 * beat], [7, 22], [8, 12], [9, -4], [10, 46], [11, 58], [12, 30], [13, -6], [14, 58], [15, 66], [16, 34], [17, -8], [18, 62], [19, 64], [20, 34]] as const) to(6 + f, v * DEG);
  }
}
/** How far the hand points up, degrees as the hand has them, and how far down his lids are when his eyes are shut. */ const GIVE = [1.8, 12, 23], KNEES = 0.04, UP = 0.55, DEG = Math.PI / 180, SHUT = 0.9;
