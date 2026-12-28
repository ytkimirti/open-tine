// The hands for the two electric pianos were solved when their black keys stood as evenly apart as the tines behind them, up to 9 mm from
// where they are now. This moves each finger over with its key: the hand goes along with the fingers that play, and each finger bends
// sideways for what is left. Frames are changed once each, when they are first shown. Tracks solved since then say so and stay as they are.
import * as THREE from 'three'; import { Skeleton, depth, type Body, type Touch, type Track } from './hands.ts'; import { sunk } from '../audio/touch.ts'; import { REED, STRING } from '../audio/engine.ts'; import { NUDGE } from './keytop.ts';
const V = THREE.Vector3, W = 23.56, ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); }, isBlack = (m: number) => m % 12 in NUDGE;
/** Lowest key, the key in the middle, whites left of the middle, and the old step from key to key. */
const OLD = { tine: [28, 64, 21.5, 13.8778], reed: [33, 64.5, 19, 13.9888] } as const;
/** Half a black key and the air beside it, and where the black keys begin. Millimetres. */
const HALF = 6.4, HEAD = 506;
export function keys(kind: keyof typeof OLD) {
  const [low, mid, off, step] = OLD[kind], whites = (m: number) => { let w = 0; for (let k = low; k < m; k++) if (!isBlack(k)) w++; return w; }, x = (m: number) => (whites(m) - off) * W + (isBlack(m) ? NUDGE[m % 12] : W / 2), was = (m: number) => isBlack(m) ? (m - mid) * step : x(m);
  /** The room a white key leaves a finger between its black neighbours. */
  const room = (m: number, x: (m: number) => number) => [isBlack(m - 1) ? x(m - 1) + HALF : x(m) - W / 2, isBlack(m + 1) ? x(m + 1) - HALF : x(m) + W / 2]; return { x, was, room };
}
/** Bends single fingers of a hand that is already posed, so that their tips move a little way. */
export function bender(body: Body, sk: Skeleton) {
  const names = body.bones.map(b => b.name), at = body.balls.map(([b, x, y, z]) => new V(x, y, z).sub(new V(...body.bones[b].at as [number, number, number]))), bone = body.balls.map(b => b[0]), tip = new V(), touch = (f: number) => tip.copy(at[f]).applyQuaternion(sk.R[bone[f]]).add(sk.P[bone[f]]);
  const chain = ['thumb', 'index', 'middle', 'ring', 'little'].map(n => { const b = names.indexOf(n + '0'); return { bones: [b, b + 1], dofs: [...new Set(body.bones[b].axes.concat(body.bones[b + 1].axes).map(a => a[3] + 6))] }; }), J = [new V(), new V(), new V()], turn = new THREE.Quaternion(), one = new THREE.Quaternion(), ax = new V(), arm = new V(), m3 = new THREE.Matrix3();
  /** How the fingertip moves with each of the finger's first three joints. */
  const slopes = (f: number, q: Float32Array) => { const { bones, dofs } = chain[f]; touch(f); for (const j of J) j.set(0, 0, 0); for (const b of bones) { turn.copy(sk.R[body.bones[b].parent]); arm.copy(tip).sub(sk.P[b]); for (const [x, y, z, d, g] of body.bones[b].axes) { ax.set(x, y, z).normalize(); one.setFromAxisAngle(ax, q[d + 6] * g); ax.applyQuaternion(turn).cross(arm); J[dofs.indexOf(d + 6)].addScaledVector(ax, g); turn.multiply(one); } } };
  return { touch, /** Changes the angles `q`, which `sk` shows, so that finger f moves by e, which is used up. */ solve(f: number, q: Float32Array, e: THREE.Vector3) {
    slopes(f, q); const [a, b, c] = J, k = 400, xy = a.x * a.y + b.x * b.y + c.x * c.y, xz = a.x * a.z + b.x * b.z + c.x * c.z, yz = a.y * a.z + b.y * b.z + c.y * c.z;
    m3.set(a.x * a.x + b.x * b.x + c.x * c.x + k, xy, xz, xy, a.y * a.y + b.y * b.y + c.y * c.y + k, yz, xz, yz, a.z * a.z + b.z * b.z + c.z * c.z + k).invert(); e.applyMatrix3(m3); chain[f].dofs.forEach((d, j) => { q[d] += J[j].dot(e); });
  } };
}
/** How a key turns: how far from its front edge, in the millimetres of the hands, a white and a black one balance, and how steep they get. */
const TURN = STRING ? [[265, 265], [0.037, 0.037]] : REED ? [[377.8, 358.9], [0.0544, 0.0628]] : [[341.4, 341.4], [0.046, 0.046]];
/** The hands were solved on keys that went down at an even pace. Real keys jolt, hang back and bounce, and the fingers on them have to go along. True if a finger was moved. */
export function ride(tr: Track, hand: 0 | 1, t: number, q: Float32Array, sk: Skeleton, bend: ReturnType<typeof bender>) {
  let any = false; const by = RODE.fill(0); for (const n of tr.touches) { if (n.s > t) break; if (n.u < t || n.hand !== hand) continue; const d = t < n.e ? sunk(n, t) - depth(n, t) : (sunk(n, n.e - 1e-6) - 1) * (1 - ease((t - n.e) / (n.u - n.e))), f = n.finger - 1; if (Math.abs(d) > Math.abs(by[f])) { by[f] = d; BLACK[f] = +isBlack(n.i + 21); any = true; } }
  if (any) for (let f = 0; f < 5; f++) if (Math.abs(by[f]) > 0.004) { const b = BLACK[f]; GO.set(0, -(bend.touch(f).z - TURN[0][b]) * TURN[1][b] * by[f], 0); bend.solve(f, q, GO); } return any;
}
const RODE = new Float64Array(5), BLACK = new Uint8Array(5), GO = new V();
/** Prepare a track. Fingers that lie on two keys at once go between them. */
export function reach(tr: Track, body: Body, kind: keyof typeof OLD) {
  if (tr.true || tr.fix) return; const K = keys(kind), sk = new Skeleton(body), D = tr.dims, tip = new V(), at = body.balls.map(([b, x, y, z]) => new V(x, y, z).sub(new V(...body.bones[b].at as [number, number, number]))), bone = body.balls.map(b => b[0]);
  const touch = (f: number) => tip.copy(at[f]).applyQuaternion(sk.R[bone[f]]).add(sk.P[bone[f]]), frame = (h: number, f: number) => tr.q[h].subarray(f * D, f * D + D);
  const paths = [0, 1].map(h => [0, 1, 2, 3, 4].map(f => {
    const own = tr.touches.filter(n => n.hand === h && n.finger === f + 1).sort((a, b) => a.s - b.s), sign = h ? -1 : 1;
    const by = own.map(n => { const m = n.i + 21; if (isBlack(m)) return K.x(m) - K.was(m); sk.set(frame(h, Math.min(tr.frames - 1, Math.round(n.b * tr.fps)))); touch(f); if (tip.z > HEAD) return 0; const [a, b] = K.room(m, K.was), [c, d] = K.room(m, K.x), x = tip.x * sign; return c + (d - c) * Math.min(1, Math.max(0, (x - a) / (b - a))) - Math.min(b, Math.max(a, x)); });
    return own.map((n, k) => { const two = [k - 1, k + 1].find(j => own[j] && Math.abs(own[j].s - n.s) < 0.05) ?? -1; return { ...n, by: sign * (two < 0 ? by[k] : (by[k] + by[two]) / 2) }; });
  }));
  const done = [0, 1].map(() => new Uint8Array(tr.frames)), next = [0, 1].map(() => new Int32Array(5)), by = new Float64Array(5), much = new Float64Array(5);
  /** How far finger f has to move at a moment, and how much it counts: a finger on its way counts little. */
  const want = (h: number, f: number, t: number) => {
    const l = paths[h][f]; much[f] = 0.06; by[f] = 0; if (!l.length) return; let k = next[h][f]; while (k > 0 && l[k].s > t) k--; while (k + 1 < l.length && l[k + 1].s <= t) k++; next[h][f] = k;
    const on = (n: Touch) => ease((t - n.s + 0.16) / 0.16) * ease((n.u + 0.16 - t) / 0.16), n = l[k], m = l[k + 1]; much[f] += Math.max(on(n), m ? on(m) : 0); if (!m || t < n.s) { by[f] = n.by; return; }
    const b = (m.s + m.b) / 2, a = Math.min((n.e + n.u) / 2, b - 0.06); by[f] = n.by + (m.by - n.by) * ease((t - a) / (b - a));
  };
  const { solve } = bender(body, sk);
  let q: Float32Array; const goal = Array.from({ length: 5 }, () => new V()), e = new V();
  tr.fix = (hand, n) => {
    if (done[hand][n]) return; done[hand][n] = 1; const t = n / tr.fps; let most = 0, sum = 0, all = 0; for (let f = 0; f < 5; f++) { want(hand, f, t); most = Math.max(most, Math.abs(by[f])); sum += by[f] * much[f]; all += much[f]; } if (most < 0.05) return;
    const palm = sum / all; q = frame(hand, n); sk.set(q); for (let f = 0; f < 5; f++) { goal[f].copy(touch(f)); goal[f].x += by[f]; } q[0] += palm;
    for (let pass = 0; pass < 2; pass++) { if (pass) sk.set(q); for (let f = 0; f < 5; f++) { e.copy(goal[f]).sub(touch(f)); if (!pass) e.x -= palm; /* the bones do not know yet that the hand has moved */ if (e.lengthSq() >= 0.01) solve(f, q, e); } }
  };
}
