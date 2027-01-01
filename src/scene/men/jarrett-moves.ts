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
  // From one strong note to the next: down on it, and back in between. The stronger the music, the sooner and the further.
  const keys: Key[] = [{ t: -1, x: 0 }]; let t = 0.4, q = 0;
  while (t < end) { const f = at(force, t), least = 2.3 - 1.25 * f + 0.5 * chance(q + 3), most = least + 1.5 - 0.6 * f; let best = t + least, top = -1; for (let s = t + least; s < Math.min(end, t + most); s += 1 / FPS) { const v = at(quick, s); if (v > top) { top = v; best = s; } } const g = at(force, best), wild = 0.55 + 0.45 * chance(q * 3 + 1), gap = best - t, back = best - Math.min(0.62, gap * 0.46); keys.push({ t: back, x: -(0.10 + 1.0 * g) * (0.5 + 0.55 * chance(q * 5 + 2)) * wild }, { t: best, x: (0.12 + 0.95 * g) * wild, k: 1.5 }); t = best; q++; }
  keys.push({ t: end + 1, x: 0 }, { t: end + 9, x: 0 });
  // He gets up where the music is strongest for a while, never twice within a few seconds, and not at all in a quiet song.
  const rises: Rise[] = [], order = Array.from({ length: Math.floor(n / 6) }, (_, i) => i * 6).filter(i => force[i] > 0.60 && i > 5 * FPS && i < n - 8 * FPS && force[i] >= force[i - 6] && force[i] >= (force[i + 6] ?? 0)).sort((a, b) => force[b] - force[a]), most = Math.ceil(end / 14);
  for (const i of order) { if (rises.length >= most) break; const c = i / FPS, r = { from: c - 1.1 - 0.5 * chance(i), to: c + 0.9 + 1.1 * chance(i + 1), high: force[i] > 0.80 && chance(i + 2) > 0.45 ? 2 : 1 }; if (rises.every(o => r.from > o.to + 5 || r.to < o.from - 5)) rises.push(r); }
  const m = Math.ceil(tr.frames / tr.fps * OFTEN) + 2, wrists = new Float32Array(m * 6), o = new Float32Array(64); for (let i = 0; i < m; i++) for (const h of [0, 1] as const) { hold(tr, h, Math.min(i / OFTEN, tr.frames / tr.fps), o); wrists.set([h ? -o[0] : o[0], o[1], o[2]], i * 6 + h * 3); }
  return { force, keys, rises: rises.sort((a, b) => a.from - b.from), lead, voice, wrists };
}
/** Where a line of keys is at a moment. */
function along(keys: Key[], t: number) { let a = 0, b = keys.length - 1; if (t <= keys[0].t) return keys[0].x; if (t >= keys[b].t) return keys[b].x; while (b - a > 1) { const m = a + b >> 1; if (keys[m].t <= t) a = m; else b = m; } const p = keys[a], q = keys[b]; return p.x + (q.x - p.x) * ease(((t - p.t) / (q.t - p.t)) ** (q.k ?? 1)); }
/** How far up he is, 0 to 2, and how the left foot is on its way: 0 in front, 1 behind, and how high it is lifted. */
function up(rises: Rise[], t: number) { for (const r of rises) if (t > r.from - 0.9 && t < r.to + 1) { const on = ease(sat((t - r.from + 0.25) / (r.high > 1 ? 0.75 : 0.55))), off = ease(sat((t - r.to) / 0.65)), step = ease(sat((t - r.from + 0.5) / 0.32)), home = ease(sat((t - r.to - 0.35) / 0.34)); return { u: r.high * on * (1 - off), foot: step * (1 - home), lift: Math.sin(Math.PI * step) + Math.sin(Math.PI * home), high: r.high }; } return { u: 0, foot: 0, lift: 0, high: 1 }; }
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
    const { f, u, lead } = s, rise = u < 1 ? u : 2 - u, stand = Math.max(0, u - 1), held = 1 - 0.55 * Math.min(1, u), w: [keyof typeof POSES, number][] = [['dive', dive * held], ['back', back * held], ['rise', rise], ['stand', stand]], { t, side, over } = m, sway = Math.sin(t * 0.53 + 1) * 0.7 + Math.sin(t * 0.31) * 0.8 + Math.sin(t * 0.97 + 2) * 0.35;
    p.shift = [34 * over, 0, 0]; p.hips = [0, 0, 0]; p.turn = {}; p.shoulder = { L: [0, 0, 0], R: [0, 0, 0] }; const knee = [[...POSES.sit.knee[0]], [...POSES.sit.knee[1]]];
    for (const [k, much] of w) { if (!much) continue; const o = POSES[k]; for (const c of [0, 1, 2] as const) { p.shift[c] += o.shift[c] * much; for (const h of [0, 1]) knee[h][c] += (o.knee[h][c] - POSES.sit.knee[h][c]) * much; } p.hips[0] += o.nod[0] * much; SPINE.forEach((b, i) => { if (i) add(p, b, o.nod[i] * much); }); p.shoulder.L[1] -= o.clav[0] * much; p.shoulder.L[2] -= o.clav[1] * much; p.shoulder.R[1] += o.clav[0] * much; p.shoulder.R[2] += o.clav[1] * much; }
    p.knee = { L: knee[0] as [number, number, number], R: knee[1] as [number, number, number] };
    // he leans and turns to where his hands are, and his shoulders go one after the other with the hand that leads
    const tw = lead * (1.2 + 6.5 * f), calm = 1 - f, breath = m.air.chest; add(p, 'spine05', -0.5 * calm + 0.2 * breath, side * -1.4, -over * 4.4 + sway * 0.5 * (0.5 + f)); add(p, 'spine04', -0.5 * calm, side * -1.4 + tw * 0.25, -over * 3.6 + sway * 0.4); add(p, 'spine03', 0.2 * breath, side * -1.2 + tw * 0.4, -over * 2.2 + sway * 0.3); add(p, 'spine02', 0.4 * breath, side * -1 + tw * 0.4, -over + tw * 0.25); add(p, 'spine01', 0, tw * 0.25, tw * 0.2);
    add(p, 'neck01', -1.2 * m.nod * (0.4 + f) - 2.2 * calm, side * -2.5 - tw * 0.3, over * 2.4 + sway * 0.9); add(p, 'neck02', -1.0 * m.nod * (0.4 + f) - 2 * calm, side * -2.5 - tw * 0.3, over * 2 + sway * 0.8); add(p, 'head', -1.0 * m.nod * (0.4 + f) - 2.5 * calm, side * -3 + sway * 1.2, over * 1.6 + sway * 0.8 + 3.5 * f * Math.sin(t * 1.9 + 3 * lead));
    p.shoulder.L[2] += -Math.max(0, -lead) * 7 * f; p.shoulder.R[2] += Math.max(0, lead) * 7 * f;
  };
  const move = (m: Moment, p: Pose) => {
    const s = state(m); /* in quiet music he sits back with long arms, and bows now and then */ const easy = 0.34 + 0.2 * Math.sin(m.t * 0.19 + 2) + 0.14 * Math.sin(m.t * 0.071); let dive = Math.max(0, s.x), back = Math.max(0, -s.x) + Math.max(0, easy) * (1 - s.f) ** 2 * (1 - 0.8 * sat(dive * 3)) * (1 - Math.min(1, s.u)); back = Math.min(1.1, back); pose(m, p, back, dive, s);
    // his arms have to reach, also where his hands are a moment before and after: as far as they do not, he leans back less, and then goes with them
    const W = now.wrists, last = W.length / 6 - 1; if (last > 0) for (let k = 0; k < 6; k++) { let far = 0, dx = 0, dz = 0; for (const S of ['L', 'R'] as const) { const o = S === 'L' ? 0 : 1, a = shoulder(p, S, s0); for (let j = -3; j <= 3; j++) { const x = Math.min(last - 1e-3, Math.max(0, (m.t + j * 0.09) * OFTEN)), i = Math.floor(x), f = x - i, n = (c: number) => W[i * 6 + o * 3 + c] * (1 - f) + W[i * 6 + 6 + o * 3 + c] * f, d = w0.set(n(0), n(1), n(2)).sub(a), l = d.length() / REACH[o] - 0.95 - 0.006 * Math.abs(j); if (l > far) { far = l; dx = d.x / d.length(); dz = d.z / d.length(); } } } if (far <= 0.001) break; if (back > 0.05) { back = Math.max(0, back - far * 3.2 - 0.04); pose(m, p, back, dive, s); } else { const g = far * REACH[0] * 1.15; p.shift[0] += dx * g; p.shift[2] += dz * g * 0.6; add(p, 'spine04', -g * 0.05); add(p, 'spine02', -g * 0.05); } }
    // and his head stays out of the piano: he bends less, most of it in the upper back and the neck
    for (let k = 0; k < 9; k++) { const deep = into(skull(p, s0)); if (deep < 0.5) break; const g = Math.min(12, deep * 0.07); add(p, 'spine04', g * 0.3); add(p, 'spine02', g * 0.35); add(p, 'spine01', g * 0.35); add(p, 'neck01', g * 0.4); add(p, 'neck02', g * 0.3); add(p, 'head', -g * 0.35); }
    const L = m.feet.L, to = s.high > 1 ? POSES.stand : POSES.rise; if (s.foot || s.lift) p.foot.L = { at: [L[0] + (to.foot[0] + 112) * s.foot, L[1] + 46 * s.lift, L[2] + (to.foot[2] - POSES.sit.foot[2]) * s.foot], turn: [-6 * s.lift, 10, 0], much: 1 };
    // no higher than his legs are long
    for (let k = 0; k < 2; k++) for (const S of ['L', 'R'] as const) { const foot = p.foot[S]?.at ?? m.feet[S], hip = w0.copy(bone0('upperleg01.' + S)).sub(bone0('root')).applyEuler(E0.set(p.hips[0] * D, p.hips[1] * D, p.hips[2] * D, 'YXZ')).add(s0.copy(bone0('root'))).add(s0.set(...p.shift)), dx = hip.x - foot[0], dz = hip.z - foot[2], dy = hip.y - foot[1] - m.floor, l = LEGS[S] * 0.988, over = Math.hypot(dx, dy, dz) - l; if (over > 0) { p.shift[1] -= over * 1.1; } }
    /* his head is held higher than it looks down: the keys are a little below straight ahead */ const g = p.gaze; g.set(g.x, -0.46 + 0.5 * (g.y + 0.9), -0.86).normalize();
    const shut = sat(0.15 + 1.5 * s.f + 0.5 * soft(0.4, 0.9, Math.sin(m.t * 0.23 + 1) * 0.5 + 0.5)); p.lid = Math.max(p.lid, 0.24 + 0.76 * ease(sat(shut * 1.25 - 0.12)));
  };
  /** What his face does: eyes shut, brows together, and singing. */
  const face = (m: Moment) => { const s = state(m), sing = sat(s.voice * (0.55 + 0.6 * s.f) + 0.25 * s.f * Math.max(0, -s.x)), pain = sat(s.f * 1.3 - 0.35) * (0.35 + 0.65 * Math.max(0, s.x)) * (1 - 0.6 * sing); return { frown: sat(0.12 + 0.95 * s.f), sing: sing * 0.95, wince: pain * 0.8 }; };
  const M = new THREE.Matrix4(), e = new THREE.Euler(), a = new V(), b = new V(), c = new V();
  /** How far his clothes are from how they hang when he sits, from how his back and arms are bent. */
  const shapes = (bone: (n: string) => THREE.Matrix4, m: Moment): Record<string, number> => {
    const lean = (n: string) => e.setFromRotationMatrix(bone(n), 'YXZ').x / D, flex = -(lean('spine01') - lean('root')), out: Record<string, number> = {}, set = (k: string, v: number, d: number, b: number) => { out['dive' + k] = Math.min(1.15, Math.max(0, v / d)); out['back' + k] = Math.min(1.15, Math.max(0, v / b)); }; set('', flex, POSES.dive.spine - POSES.sit.spine, POSES.back.spine - POSES.sit.spine);
    for (const s of ['L', 'R'] as const) { const U = bone('upperarm01.' + s), F = bone('lowerarm01.' + s); a.copy(bone0('upperarm01.' + s)).applyMatrix4(U); b.copy(bone0('lowerarm01.' + s)).applyMatrix4(F); c.copy(hand0(s)).applyMatrix4(F).sub(b); b.sub(a); set(s, b.angleTo(c) / D - POSES.sit.elbow, POSES.dive.elbow - POSES.sit.elbow, POSES.back.elbow - POSES.sit.elbow); }
    const { u } = up(now.rises, m.t); out.rise = u < 1 ? u : 2 - u; out.stand = Math.max(0, u - 1); return out;
  };
  /** His hair is a little late when his head is thrown, and is pushed up where it comes down on his collar. */
  const hair = (bone: (n: string) => THREE.Matrix4, m: Moment, w: Sway) => {
    const v = (along(now.keys, m.t + 0.02) - along(now.keys, m.t - 0.06)) / 0.08 * (at(now.force, m.t) + 0.2); w.uLag.value.set(0, -0.25 * Math.abs(v), 1).multiplyScalar(Math.max(-9, Math.min(9, v * 2.2))); w.uLag.value.y = -Math.abs(w.uLag.value.y) * 0.2;
    M.copy(bone('head')).invert().multiply(bone('spine01')); const at0 = a.set(0, AT.neck01[1] + 25, AT.neck01[2] + 42).applyMatrix4(M), n = b.set(0, 0.93, 0.36).normalize().transformDirection(M); w.uWall.value.set(n.x, n.y, n.z, n.dot(at0));
  };
  return { listen(tr: Track) { now = plan(tr); }, move, face, shapes, hair, get plan() { return now; } };
}
