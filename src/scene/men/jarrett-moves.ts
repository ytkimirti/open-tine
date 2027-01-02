// How Keith Jarrett plays, after films of 1972 to 1974 (tools/pianist/jarrett/README.md). Loud and dense music throws him about: the head dives to the keys on a strong note and is flung back after it, the shoulders twist with the hands, and at the strongest moments his hips leave the bench, forwards, sometimes until he stands. In quiet music he only listens. All of it is worked out from the notes before the song begins.
import * as THREE from 'three'; import { add, chance, soft, type Moment, type Pose, type Side } from './man.ts'; import { pose as hold, type Track } from '../hands.ts'; import { AT, POSES, SKULL, SPINE, WRIST } from './jarrett-body.ts'; import type { Sway } from './jarrett-hair.ts';
type V3 = [number, number, number]; /** Where a bone lies in his file. */ const bone0 = (n: string) => new THREE.Vector3(...AT[n] as V3), hand0 = (s: Side) => new THREE.Vector3(...WRIST[s] as V3);
const sat = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => x * x * (3 - 2 * x), D = Math.PI / 180, FPS = 30, V = THREE.Vector3, Q = THREE.Quaternion;
/** Smoothed three times over, so many seconds wide. */
const blur = (a: Float32Array, s: number) => { let o = a; const n = a.length, w = Math.max(1, Math.round(s * FPS)); for (let r = 0; r < 3; r++) { const p = o; o = new Float32Array(n); let sum = 0; for (let i = -w; i < n; i++) { sum += (p[i + w] ?? 0) - (p[i - w - 1] ?? 0); if (i >= 0) o[i] = sum / (2 * w + 1); } } return o; };
type Key = { t: number; x: number; /** How fast he gets there: 1 is even, more waits first. */ k?: number };
/** When he is up: from, until, how far (1 off the bench, 2 standing). */
export type Rise = { from: number; to: number; high: number };
export type Plan = { /** How strong the music is, 0 to 1, by itself and not against the rest of the song. */ force: Float32Array; /** 1 is the head at the keys, -1 thrown back. */ keys: Key[]; rises: Rise[]; /** Which hand leads: -1 left, 1 right. */ lead: Float32Array; /** How much he sings along. */ voice: Float32Array; /** Where his wrists are, twelve times a second: three numbers for the left, three for the right. */ wrists: Float32Array };
const OFTEN = 12;
const at = (a: Float32Array, t: number) => { const x = Math.min(a.length - 2, Math.max(0, t * FPS)), i = Math.floor(x), f = ease(x - i); return a[i] * (1 - f) + a[i + 1] * f; };
export function plan(tr: Track): Plan {
  const n = Math.ceil(tr.frames / tr.fps * FPS) + 90, all = new Float32Array(n), L = new Float32Array(n), R = new Float32Array(n), put = (a: Float32Array, t: number, w: number) => { a[Math.min(n - 1, Math.max(0, Math.round(t * FPS)))] += w * FPS; };
  for (const k of tr.touches) { const w = 0.2 + 0.8 * sat((0.075 - (k.b - k.s)) / 0.06); put(all, k.b, w); put(k.hand ? R : L, k.b, w); }
  const slow = blur(all, 0.9), long = blur(all, 2.6), quick = blur(all, 0.09), lq = blur(L, 0.32), rq = blur(R, 0.32), mel = blur(R, 0.16), phrase = blur(R, 0.6), force = slow.map((x, i) => sat((0.6 * x + 0.4 * long[i] - 0.7) / 7.4) ** 1.45), lead = lq.map((l, i) => (rq[i] - l) / (rq[i] + l + 1.5)), voice = mel.map((m, i) => sat(m / (phrase[i] + 1.2) * 0.8 - 0.18) * soft(0.10, 0.45, force[i])), end = n / FPS - 3;
  // He gets up where the music is strongest for a while, never twice within a few seconds, and not at all in a quiet song.
  const rises: Rise[] = [], order = Array.from({ length: Math.floor(n / 6) }, (_, i) => i * 6).filter(i => force[i] > 0.60 && i > 5 * FPS && i < n - 8 * FPS && force[i] >= force[i - 6] && force[i] >= (force[i + 6] ?? 0)).sort((a, b) => force[b] - force[a]), most = Math.ceil(end / 14);
  for (const i of order) { if (rises.length >= most) break; const c = i / FPS, r = { from: c - 1.1 - 0.5 * chance(i), to: c + 0.9 + 1.1 * chance(i + 1), high: force[i] > 0.80 && chance(i + 2) > 0.45 ? 2 : 1 }; if (rises.every(o => r.from > o.to + 5 || r.to < o.from - 5)) rises.push(r); }
  // From one strong note to another, and never at one pace. In loud music he is flung back and dives again within a second or two, or stays where the last note threw him: down at the keys for a phrase, or back with long arms (Molde, 1972). Through quiet music he sits still, whole phrases long, and bows a little to their strongest note.
  const keys: Key[] = [{ t: -1, x: 0 }], strong = (from: number, to: number) => { let best = from, top = -1; for (let s = from; s < Math.min(end, to); s += 1 / FPS) { const v = at(quick, s); if (v > top) { top = v; best = s; } } return best; }; let t = 0.4, q = 0, x = 0, held = false as boolean;
  while (t < end) {
    const c = (i: number) => chance(q * 11 + i), f = at(force, t + 0.8), loud = soft(0.06, 0.42, f), dice = c(0), wild = 0.55 + 0.45 * c(1), go = 0.10 + 0.52 * loud, down = held || x < 0.3 || rises.some(r => r.from < t + 6 && r.to > t - 1) ? 0 : 0.20 * loud, back = held ? 0 : 0.13 + 0.07 * loud, d: number = held ? dice * go : dice;
    const kind = d < go ? 'throw' : d < go + down ? 'down' : d < go + down + back ? 'back' : 'rest', [from, wide] = kind === 'throw' ? [1.7 - 0.7 * f + 0.5 * c(2), 0.5 + 2.6 * c(3) ** 2] : kind === 'down' ? [2.2 + 2 * c(2), 2.2] : kind === 'back' ? [3.6 + 2.2 * c(2), 2.6] : [3.4 + 3 * c(2), 4], best = strong(t + from, t + from + wide), g = at(force, best), gap = best - t, low = (0.12 + 1.1 * g) * wild, high = (0.10 + 1.25 * g) * (0.5 + 0.55 * c(4));
    if (kind === 'throw') keys.push({ t: best - Math.min(0.62, gap * 0.5), x: -high * wild });
    else if (kind === 'down') keys.push({ t: best - 0.1, x: x = x * (0.7 + 0.3 * c(5)) });
    else { const far = kind === 'back' ? -(0.22 + 0.95 * g) * (0.75 + 0.35 * c(4)) : 0.05 * c(4); keys.push({ t: t + 0.9 + (kind === 'back' ? 0.5 : 1.2) * c(5) + 0.5 * (1 - loud), x: far }, { t: best - 0.72 - 0.55 * (1 - loud), x: far * (0.8 + 0.3 * c(6)) }); }
    held = kind === 'down'; if (!held) keys.push({ t: best, x: x = low, k: 1.3 }); t = best; q++;
  }
  keys.push({ t: end + 1, x: 0 }, { t: end + 9, x: 0 });
  const m = Math.ceil(tr.frames / tr.fps * OFTEN) + 2, wrists = new Float32Array(m * 6), o = new Float32Array(64); for (let i = 0; i < m; i++) for (const h of [0, 1] as const) { hold(tr, h, Math.min(i / OFTEN, tr.frames / tr.fps), o); wrists.set([h ? -o[0] : o[0], o[1], o[2]], i * 6 + h * 3); }
  return { force, keys, rises: rises.sort((a, b) => a.from - b.from), lead, voice, wrists };
}
/** Where a line of keys is at a moment. */
function along(keys: Key[], t: number) { let a = 0, b = keys.length - 1; if (t <= keys[0].t) return keys[0].x; if (t >= keys[b].t) return keys[b].x; while (b - a > 1) { const m = a + b >> 1; if (keys[m].t <= t) a = m; else b = m; } const p = keys[a], q = keys[b]; return p.x + (q.x - p.x) * ease(((t - p.t) / (q.t - p.t)) ** (q.k ?? 1)); }
/** How he gets up and sits down again, as filmed in Perugia: first his chest goes forward, then his hips slide off the bench, all in about a second. `hips` and `chest` are how far each of them is, 0 to 1; `bow` is how much further he bends while he is on his way; the left foot is lifted, goes back (`foot` 1), and is put down. */
const BOW = 0.2, /** How deep the pedal of the grand is. */ PEDAL = 324;
function up(rises: Rise[], t: number) {
  for (const r of rises) if (t > r.from - 1.4 && t < r.to + 1.6) {
    const long = r.high > 1 ? 1.15 : 1, go = (a: number, b: number) => ease(sat((t - a) / (b - a))), hips = go(r.from - 0.55, r.from - 0.55 + long) * (1 - go(r.to, r.to + long * 0.9)), chest = go(r.from - 0.55 - BOW, r.from - 0.55 - BOW + long) * (1 - go(r.to + BOW * 0.5, r.to + BOW * 0.5 + long * 0.9)), back = (t - r.from + 0.95) / 0.46, home = (t - r.to - 0.42) / 0.46, way = (x: number) => ease(sat((x - 0.2) / 0.6)), lift = (x: number) => soft(0, 0.34, x) * (1 - soft(0.66, 1, x));
    return { hips, chest, bow: go(r.from - 0.75, r.from - 0.2) * (1 - go(r.from - 0.2, r.from + 0.5)) + go(r.to - 0.1, r.to + 0.4) * (1 - go(r.to + 0.4, r.to + 1)), foot: way(back) * (1 - way(home)), lift: lift(back) + lift(home), high: r.high };
  }
  return { hips: 0, chest: 0, bow: 0, foot: 0, lift: 0, high: 1 };
}
/** What part of `rise` and of `stand` there is when he is so far up: standing, he comes by the lower pose on his way without stopping there. */
const parts = (x: number, high: number): [number, number] => high > 1 ? [2 * x * (1 - x), x * x] : [x, 0];
const REACH = (['L', 'R'] as const).map(s => bone0('upperarm01.' + s).distanceTo(bone0('lowerarm01.' + s)) + bone0('lowerarm01.' + s).distanceTo(hand0(s)));
const LEGS = { L: bone0('upperleg01.L').distanceTo(bone0('lowerleg01.L')) + bone0('lowerleg01.L').distanceTo(bone0('foot.L')), R: bone0('upperleg01.R').distanceTo(bone0('lowerleg01.R')) + bone0('lowerleg01.R').distanceTo(bone0('foot.R')) };
/** Where his shoulders are when he sits like this. */
function shoulder(p: Pose, s: Side, out: THREE.Vector3, r = new Q(), q = new Q(), e = new THREE.Euler(), v = new V()) {
  const set = (a: readonly number[]) => q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')); let was = 'root'; out.copy(bone0('root')).add(v.set(...p.shift)); r.copy(set(p.hips));
  for (const b of SPINE.slice(1, 6)) { out.add(v.copy(bone0(b)).sub(bone0(was)).applyQuaternion(r)); const a = p.turn[b]; if (a) r.premultiply(set(a)); was = b; }
  out.add(v.copy(bone0('clavicle.' + s)).sub(bone0(was)).applyQuaternion(r)); r.premultiply(set(p.shoulder[s])); return out.add(v.copy(bone0('upperarm01.' + s)).sub(bone0('clavicle.' + s)).applyQuaternion(r));
}
/** What his head must not go into: his hands on the keys, fallboards, the strings behind them and the upper panel of the upright, all pianos in one. Each line is a corner: everything further back than the first number and lower than the second is piano. */
const SOLID = [[640, 128], [324, 264], [244, 304], [164, 386], [124, 560]], HEAD = 152;
/** How deep his head is in the piano, in millimetres, hair and all. */
export function into(h: THREE.Vector3) { let deep = 0; for (const [z, y] of SOLID) { const a = h.z - z, b = h.y - y; deep = Math.max(deep, HEAD - (a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b))); } return deep; }
/** Where the middle of his skull is when he sits like this. */
function skull(p: Pose, out: THREE.Vector3, r = new Q(), q = new Q(), e = new THREE.Euler(), v = new V()) { const set = (a: readonly number[]) => q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')); out.copy(bone0('root')).add(v.set(...p.shift)); r.copy(set(p.hips)); SPINE.forEach((b, i) => { if (!i) return; out.add(v.copy(bone0(b)).sub(bone0(SPINE[i - 1])).applyQuaternion(r)); const a = p.turn[b]; if (a) r.premultiply(set(a)); }); return out.add(v.set(...SKULL).sub(bone0('head')).applyQuaternion(r)); }
export function moves() {
  let now: Plan = { force: new Float32Array(2), keys: [{ t: 0, x: 0 }, { t: 1, x: 0 }], rises: [], lead: new Float32Array(2), voice: new Float32Array(2), wrists: new Float32Array(0) }; const s0 = new V(), w0 = new V(), E0 = new THREE.Euler();
  const state = (m: Moment) => { const f = at(now.force, m.t), x = along(now.keys, m.t), u = up(now.rises, m.t); return { f, x, ...u, lead: at(now.lead, m.t), voice: at(now.voice, m.t) }; };
  const pose = (m: Moment, p: Pose, back: number, dive: number, s: ReturnType<typeof state>) => {
    const { f, hips, chest, bow, lead, high } = s, sink = dive * (1 - 0.5 * bow), [r0, s0_] = parts(hips, high), [r1, s1] = parts(chest, high), w: [keyof typeof POSES, number, number, number][] = [/* how much of each pose there is in his hips, his back and his neck. On his feet he bows and looks up with his neck, and his back hardly moves */ ['dive', sink * (1 - chest), sink * (1 - 0.85 * chest), dive * (1 - 0.3 * chest)], ['back', back * (1 - chest), back * (1 - 0.5 * chest), back * (1 - 0.35 * chest)], ['rise', r0, r1, r1], ['stand', s0_, s1, s1]], { t, side, over } = m, sway = Math.sin(t * 0.53 + 1) * 0.7 + Math.sin(t * 0.31) * 0.8 + Math.sin(t * 0.97 + 2) * 0.35;
    p.shift = [34 * over, 0, 0]; p.hips = [0, 0, 0]; p.turn = {}; p.shoulder = { L: [0, 0, 0], R: [0, 0, 0] }; const knee = [[...POSES.sit.knee[0]], [...POSES.sit.knee[1]]];
    for (const [k, low, mid, neck] of w) { if (!low && !mid && !neck) continue; const o = POSES[k]; for (const c of [0, 1, 2] as const) { p.shift[c] += (c === 1 ? /* never into the bench */ Math.max(0, o.shift[c]) : o.shift[c]) * low; for (const h of [0, 1]) knee[h][c] += (o.knee[h][c] - POSES.sit.knee[h][c]) * low; } p.hips[0] += o.nod[0] * mid; SPINE.forEach((b, i) => { if (i) add(p, b, o.nod[i] * (i < 6 ? mid : neck)); }); p.shoulder.L[1] -= o.clav[0] * mid; p.shoulder.L[2] -= o.clav[1] * mid; p.shoulder.R[1] += o.clav[0] * mid; p.shoulder.R[2] += o.clav[1] * mid; }
    /* where the pedal is nearer, his knees would come up into the case: he stands further back */ p.shift[2] += 0.22 * Math.max(0, m.treadle[1] - PEDAL) * Math.min(1, hips);
    if (bow) { p.hips[0] -= 4 * bow; add(p, 'spine05', -3 * bow); add(p, 'spine04', -4 * bow); add(p, 'spine03', -3 * bow); add(p, 'neck01', 3 * bow); }
    p.knee = { L: knee[0] as [number, number, number], R: knee[1] as [number, number, number] };
    // he leans and turns to where his hands are, and his shoulders go one after the other with the hand that leads
    const tw = lead * (1.2 + 6.5 * f), calm = 1 - f, breath = m.air.chest; add(p, 'spine05', -0.5 * calm + 0.2 * breath, side * -1.4, -over * 4.4 + sway * 0.5 * (0.5 + f)); add(p, 'spine04', -0.5 * calm, side * -1.4 + tw * 0.25, -over * 3.6 + sway * 0.4); add(p, 'spine03', 0.2 * breath, side * -1.2 + tw * 0.4, -over * 2.2 + sway * 0.3); add(p, 'spine02', 0.4 * breath, side * -1 + tw * 0.4, -over + tw * 0.25); add(p, 'spine01', 0, tw * 0.25, tw * 0.2);
    /* his head sits over his shoulders and does not hang from a long neck before them */ add(p, 'neck01', 8 - 1.2 * m.nod * (0.4 + f) - 2.2 * calm, side * -2.5 - tw * 0.3, over * 2.4 + sway * 0.9); add(p, 'neck02', -1.0 * m.nod * (0.4 + f) - 2 * calm, side * -2.5 - tw * 0.3, over * 2 + sway * 0.8); add(p, 'head', -6 - 1.0 * m.nod * (0.4 + f) - 2.5 * calm, side * -3 + sway * 1.2, over * 1.6 + sway * 0.8 + 3.5 * f * Math.sin(t * 1.9 + 3 * lead));
    /* thrown back, his face goes to the ceiling, however far his arms let him lean */ const toss = (Math.hypot(s.x, 0.2) - s.x) / 2; add(p, 'neck01', 4 * toss); add(p, 'neck02', 6 * toss); add(p, 'head', 11 * toss);
    p.shoulder.L[2] += -Math.max(0, -lead) * 7 * f; p.shoulder.R[2] += Math.max(0, lead) * 7 * f;
  };
  /** How far he wants to lean to the keys or back: in quiet music he sits back with long arms, and bows now and then. */
  const throws = (t: number, s: ReturnType<typeof state>) => { const i = Math.floor(t / 9), easy = 0.2 + 0.3 * (chance(i + 7) + (chance(i + 8) - chance(i + 7)) * ease(t / 9 - i)), over = (x: number) => (x + Math.hypot(x, 0.2)) / 2, dive = over(s.x); return { dive, back: Math.min(1.1, over(-s.x) + Math.max(0, easy) * (1 - s.f) ** 2 * (1 - 0.8 * sat(dive * 3)) * (1 - s.chest)) }; };
  /** The smaller of two, without a corner where they meet. */ const least = (a: number, b: number, k = 0.3) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
  /** He goes along with his hands, so many millimetres aside and forwards, and bends after them. */ const follow = (p: Pose, x: number, z: number, bend: number) => { p.shift[0] += x; p.shift[2] += z; add(p, 'spine04', -bend); add(p, 'spine02', -bend); };
  /** His arms have to reach. What that takes is worked out twelve times a second: how far back he may lean then, and if that is not enough, how far he goes along with his hands. What is drawn is the strictest of it within a third of a second, and that evened out over as long again: so he is there before his hand is, and nothing jerks. */
  let need = new Float32Array(0); const MANY = 5, NEAR = 4, /** No nearer to his hands than this, of the length of his arm: nobody's elbow folds further. */ TIGHT = 0.46, held0 = new Float32Array(MANY), sim = { air: { chest: 0 }, nod: 0 } as unknown as Moment, trial = { shift: [0, 0, 0], hips: [0, 0, 0], turn: {}, shoulder: { L: [0, 0, 0], R: [0, 0, 0] }, foot: {}, knee: {} } as unknown as Pose;
  const wrist = (o: 0 | 1, t: number, c: number) => { const W = now.wrists, x = Math.min(W.length / 6 - 1 - 1e-3, Math.max(0, t * OFTEN)), i = Math.floor(x), f = x - i; return W[i * 6 + o * 3 + c] * (1 - f) + W[i * 6 + 6 + o * 3 + c] * f; };
  const needs = (i: number) => {
    const n = need.length / MANY, k = Math.min(n - 1, Math.max(0, i)), o = k * MANY; if (need[o] > -1) return o; const t = k / OFTEN, s = state({ t } as Moment), raw = throws(t, s).dive;
    let x = 0, w = 0, mid = 0, much = 0; for (let j = -5; j <= 5; j++) { const g = Math.exp(-j * j / 9); x += g * (wrist(0, t + j * 0.22, 0) + wrist(1, t + j * 0.22, 0)) / 2; w += g; } for (let j = -4; j <= 4; j++) { const g = Math.exp(-j * j / 8); mid += g * (wrist(0, t + j * 0.7, 0) + wrist(1, t + j * 0.7, 0)); much += 2 * g; } sim.t = t; sim.side = Math.max(-1, Math.min(1, (x / w + 20) / 210)); sim.over = 1.15 * Math.tanh(mid / much / 95);
    let far = 0, dx = 0, dz = 0; const close = () => { let c = into(skull(trial, s0)) / 400; for (const S of ['L', 'R'] as const) { const h = S === 'L' ? 0 : 1; c = Math.max(c, TIGHT - shoulder(trial, S, s0).distanceTo(w0.set(wrist(h, t, 0), wrist(h, t, 1), wrist(h, t, 2))) / REACH[h]); } return c; }, look = () => { far = -1; for (const S of ['L', 'R'] as const) { const h = S === 'L' ? 0 : 1, a = shoulder(trial, S, s0), d = w0.set(wrist(h, t, 0), wrist(h, t, 1), wrist(h, t, 2)).sub(a), l = d.length() / REACH[h] - 0.945; if (l > far) { far = l; dx = d.x / d.length(); dz = d.z / d.length(); } } return far; };
    let dive = 1.1; if (raw > 0.25) { pose(sim, trial, 0, dive, s); if (close() > 0) { let a = 0, b = 1.1; for (let r = 0; r < 5; r++) { dive = (a + b) / 2; pose(sim, trial, 0, dive, s); if (close() > 0) b = dive; else a = dive; } dive = a; } } const low = dive; dive = least(raw, dive, 0.6);
    let back = 1.1, X = 0, Z = 0, B = 0; pose(sim, trial, back, dive, s); if (look() > 0) { pose(sim, trial, back = 0, dive, s); if (look() < 0) { let a = 0, b = 1.1; for (let r = 0; r < 5; r++) { back = (a + b) / 2; pose(sim, trial, back, dive, s); if (look() > 0) b = back; else a = back; } back = a; } else for (let r = 0; r < 5 && far > 0; r++) { const g = far * REACH[0] * 1.15 + 1; X += dx * g; Z += dz * g * 0.6; B += g * 0.05; pose(sim, trial, 0, dive, s); follow(trial, X, Z, B); look(); } }
    need[o] = back; need[o + 1] = X; need[o + 2] = Z; need[o + 3] = B; need[o + 4] = low; return o;
  };
  const reach = (t: number, out: Float32Array) => { out.fill(0); if (!need.length) out[0] = out[4] = 1.1; if (!need.length) return out; const x = t * OFTEN, W = NEAR; let all = 0; for (let j = Math.ceil(x - W); j <= x + W; j++) { const w = 0.5 + 0.5 * Math.cos(Math.PI * (j - x) / W); let back = 9, low = 9, top = -1, at = 0; for (let k = -NEAR; k <= NEAR; k++) { const o = needs(j + k); back = Math.min(back, need[o]); low = Math.min(low, need[o + 4]); if (need[o + 3] > top) { top = need[o + 3]; at = o; } } out[0] += back * w; out[4] += low * w; for (const c of [1, 2, 3]) out[c] += need[at + c] * w; all += w; } for (let c = 0; c < MANY; c++) out[c] /= all; return out; };
  const move = (m: Moment, p: Pose) => {
    if (sim.treadle?.[1] !== m.treadle[1]) { sim.treadle = [...m.treadle]; need.fill(-2); } const s = state(m), { dive, back } = throws(m.t, s), far = reach(m.t, held0); pose(m, p, least(back, far[0]), least(dive, far[4], 0.6), s); follow(p, far[1], far[2], far[3]);
    // he bends over what he watches: the keys lie steeply under his eyes
    const bow = watch(m.t).head * (1 - sat(1.3 * s.f)) * (1 - sat(-1.6 * s.x)) * (1 - sat(1.2 * s.x)); add(p, 'neck01', -4 * bow); add(p, 'neck02', -7 * bow); add(p, 'head', -11 * bow);
    // and his head stays out of the piano: he bends less, most of it in the upper back and the neck
    for (let k = 0; k < 9; k++) { const deep = into(skull(p, s0)); if (deep < 0.5) break; const g = Math.min(12, deep * 0.07); add(p, 'spine04', g * 0.3); add(p, 'spine02', g * 0.35); add(p, 'spine01', g * 0.35); add(p, 'neck01', g * 0.4); add(p, 'neck02', g * 0.3); add(p, 'head', -g * 0.35); }
    const L = m.feet.L, to = s.high > 1 ? POSES.stand : POSES.rise; if (s.foot || s.lift) p.foot.L = { at: [L[0] + (to.foot[0] + 112) * s.foot, L[1] + 46 * s.lift, L[2] + (to.foot[2] - POSES.sit.foot[2]) * s.foot], turn: [-6 * s.lift, 10, 0], much: 1 };
    // no higher than his legs are long
    for (let k = 0; k < 2; k++) for (const S of ['L', 'R'] as const) { const foot = p.foot[S]?.at ?? m.feet[S], hip = w0.copy(bone0('upperleg01.' + S)).sub(bone0('root')).applyEuler(E0.set(p.hips[0] * D, p.hips[1] * D, p.hips[2] * D, 'YXZ')).add(s0.copy(bone0('root'))).add(s0.set(...p.shift)), dx = hip.x - foot[0], dz = hip.z - foot[2], dy = hip.y - foot[1] - m.floor, l = LEGS[S] * 0.988, over = Math.hypot(dx, dy, dz) - l; if (over > 0) { p.shift[1] -= over * 1.1; } }
    const shut = sat(0.15 + 1.5 * s.f + 0.5 * soft(0.4, 0.9, Math.sin(m.t * 0.23 + 1) * 0.5 + 0.5)); p.lid = Math.max(p.lid, 0.05 + 0.95 * ease(sat(shut * 1.25 - 0.16)));
  };
  /** Whether he watches his hands, 0 to 1, for his head and for his eyes, which are quicker: nearly always. In one of seven spells he looks up, or at nothing. */
  const watch = (t: number) => { const u = t / 6.3, i = Math.floor(u), d = (u - i) * 6.3, on = (k: number) => k < 1 || chance(k + 911) > 0.15 ? 1 : 0, a = on(i - 1), b = on(i); return { head: a + (b - a) * soft(0, 1.1, d), eye: a + (b - a) * soft(0.05, 0.16, d), to: [(chance(i + 931) - 0.5) * 24, chance(i + 941) * 15 - 5] as const }; };
  const eye = new V(), goal = new V(), turned = new THREE.Quaternion();
  /** Where his eyes go, once his head is where it will be: to one hand, then to the other, as far down as eyes turn; `low` is how far down that is, 0 to 1. His upper lids go down with them. */
  const look = (bone: (n: string) => THREE.Matrix4, m: Moment, p: Pose, between: THREE.Vector3) => {
    const w = watch(m.t), M = bone('head'), x = m.t / 1.9, k = Math.floor(x), first = (k: number) => chance(k + 871) < 0.5 ? 0 : 1, f = soft(0.3, 0.35, x - k), much = first(k - 1) * (1 - f) + first(k) * f; let side = 0, down = 25;
    if (now.wrists.length) { eye.copy(between).applyMatrix4(M); for (const c of [0, 1, 2] as const) goal.setComponent(c, wrist(0, m.t, c) * (1 - much) + wrist(1, m.t, c) * much); goal.x *= 0.85; goal.y -= 20; goal.z -= 95; goal.sub(eye).applyQuaternion(turned.setFromRotationMatrix(M).invert()); side = Math.atan2(goal.x, -goal.z) / D; down = Math.atan2(-goal.y, Math.hypot(goal.x, goal.z)) / D; }
    /* what lies too far under him, with his head thrown back, he does not try to see */ down = Math.min(down, 33) * (1 - 0.7 * soft(52, 78, down)); side = 20 * Math.tanh(side / 20) * (1 - 0.6 * soft(50, 78, Math.abs(side))); down += (w.to[1] - down) * (1 - w.eye); side += (w.to[0] - side) * (1 - w.eye); side += p.gaze.x * 9;
    p.gaze.set(Math.sin(side * D) * Math.cos(down * D), -Math.sin(down * D), -Math.cos(side * D) * Math.cos(down * D)); const low = sat(down / 34); p.lid = Math.max(p.lid, 0.05 + 0.57 * low); return low * (1 - soft(0.68, 0.95, p.lid));
  };
  /** What his face does: eyes shut, brows together, and singing. */
  const face = (m: Moment) => { const s = state(m), sing = sat(s.voice * (0.55 + 0.6 * s.f) + 0.25 * s.f * Math.max(0, -s.x)), pain = sat(s.f * 1.3 - 0.35) * (0.35 + 0.65 * Math.max(0, s.x)) * (1 - 0.6 * sing); return { frown: sat(0.95 * s.f - 0.02), sing: sing * 0.78, wince: pain * 0.8 }; };
  const M = new THREE.Matrix4(), e = new THREE.Euler(), a = new V(), b = new V(), c = new V();
  /** How far his clothes are from how they hang when he sits, from how his back and arms are bent. */
  const shapes = (bone: (n: string) => THREE.Matrix4, m: Moment): Record<string, number> => {
    const lean = (n: string) => e.setFromRotationMatrix(bone(n), 'YXZ').x / D, flex = -(lean('spine01') - lean('root')), out: Record<string, number> = {}, set = (k: string, v: number, d: number, b: number) => { out['dive' + k] = Math.min(1.15, Math.max(0, v / d)); out['back' + k] = Math.min(1.15, Math.max(0, v / b)); }; set('', flex, POSES.dive.spine - POSES.sit.spine, POSES.back.spine - POSES.sit.spine);
    for (const s of ['L', 'R'] as const) { const U = bone('upperarm01.' + s), F = bone('lowerarm01.' + s); a.copy(bone0('upperarm01.' + s)).applyMatrix4(U); b.copy(bone0('lowerarm01.' + s)).applyMatrix4(F); c.copy(hand0(s)).applyMatrix4(F).sub(b); b.sub(a); set(s, b.angleTo(c) / D - POSES.sit.elbow, POSES.dive.elbow - POSES.sit.elbow, POSES.back.elbow - POSES.sit.elbow); }
    const u = up(now.rises, m.t); [out.rise, out.stand] = parts(u.hips, u.high); return out;
  };
  /** His hair is a little late when his head is thrown, and is pushed up where it comes down on his collar. */
  const hair = (bone: (n: string) => THREE.Matrix4, m: Moment, w: Sway) => {
    const v = (along(now.keys, m.t + 0.02) - along(now.keys, m.t - 0.06)) / 0.08 * (at(now.force, m.t) + 0.2); w.uLag.value.set(0, -0.25 * Math.abs(v), 1).multiplyScalar(Math.max(-9, Math.min(9, v * 2.2))); w.uLag.value.y = -Math.abs(w.uLag.value.y) * 0.2;
    M.copy(bone('head')).invert().multiply(bone('spine01')); const at0 = a.set(0, AT.neck01[1] + 25, AT.neck01[2] + 42).applyMatrix4(M), n = b.set(0, 0.93, 0.36).normalize().transformDirection(M); w.uWall.value.set(n.x, n.y, n.z, n.dot(at0));
  };
  return { listen(tr: Track) { now = plan(tr); need = new Float32Array(now.wrists.length / 6 * MANY).fill(-2); }, move, look, face, shapes, hair, get plan() { return now; } };
}
