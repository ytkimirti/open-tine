// Cropped hair: some ten thousand short strips with three hairs on each, standing on his scalp, so that the skin shows between them. Where they grow, which way they are combed, how long and how grey they are comes from the scalp in his file (tools/pianist/rachmaninoff/hair.py).
import type * as THREE from 'three'; import type { Own } from '../locks.ts'; import { soft } from './man.ts';
/** His hair as one thick shell on the scalp. Nobody sees it: it only tells the lens how far away his hair is, which single hairs cannot, so that their outline is as sharp as he is and not as soft as the wall behind him. */
export function mass(g: THREE.BufferGeometry) {
  const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.tag, E = g.attributes.uv, to = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const full = T.getY(i) * 20, high = full * (0.4 + 0.6 * soft(-4, 14, E.getX(i))) * (0.95 - 0.47 * soft(6, 11, full)), l = Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) || 1; for (let c = 0; c < 3; c++) to[3 * i + c] = P.getComponent(i, c) + N.getComponent(i, c) / l * high; }
  return to;
}
/** What the scalp has for every point: `tag`: light, length (255 is 20 mm), how many of its hairs are grey; `uv.x`: how far inside the hairline, millimetres; `comb`. */
export function crop(g: THREE.BufferGeometry, /** Strips on a square millimetre. */ dense: number, points: number, /** Only where his hair is this long, millimetres. */ from: number, to: number): { short: Own; n: number; /** How broad each strip is: towards the hairline they are single fine hairs. */ thin: number[] } {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ix = g.index!, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.comb, T = g.attributes.tag, E = g.attributes.uv;
  const thin: number[] = [], pos: number[] = [], lit: number[] = [], up: number[] = [], tone: number[] = [], w = [0, 0, 0], at = [0, 0, 0], mix = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, c: number) => w[0] * a.getComponent(at[0], c) + w[1] * a.getComponent(at[1], c) + w[2] * a.getComponent(at[2], c); let owed = 0, n = 0;
  for (let t = 0; t < ix.count; t += 3) {
    for (let k = 0; k < 3; k++) at[k] = ix.getX(t + k); const e = (k: number, c: number) => P.getComponent(at[k], c) - P.getComponent(at[0], c), x = e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1), y = e(1, 2) * e(2, 0) - e(1, 0) * e(2, 2), z = e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0);
    for (owed += Math.hypot(x, y, z) / 2 * dense; owed >= 1; owed--) {
      const a = Math.sqrt(rnd()), b = rnd(); w[0] = 1 - a; w[1] = a * (1 - b); w[2] = a * b; const edge = mix(E, 0), r = [rnd(), rnd(), rnd()];
      if (r[0] > soft(-4, 34, edge) ** 1.2 * 0.9 + 0.1 * soft(-11, 2, edge)) continue; // the hairline is not a line: towards it they stand further and further apart
      const full = mix(T, 1) * 20; if (full < from || full >= to) continue;
      const long = full * (0.62 + 0.6 * r[1]) * (0.3 + 0.7 * soft(-4, 20, edge)), n_ = [mix(N, 0), mix(N, 1), mix(N, 2)], c_ = [mix(C, 0), mix(C, 1), mix(C, 2)], l = Math.hypot(...n_) || 1, m = Math.hypot(...c_) || 1, flat = soft(6, 11, full), rise = 0.62 - 0.42 * flat + 0.3 * r[2] * (1 - 0.5 * flat) - 0.22 * soft(16, 3, edge) * flat, d = [0, 1, 2].map(c => n_[c] / l * rise + c_[c] / m * (1.05 - rise) + (0.44 - 0.06 * flat) * (rnd() - 0.5)), q = Math.hypot(...d), light = mix(T, 0) + 0.42 * soft(22, 0, edge);
      for (let p = 0; p < points; p++) { const f = p / (points - 1), s = (f * long - 0.25) / q; for (let c = 0; c < 3; c++) pos.push(mix(P, c) + d[c] * s + (c_[c] / m - n_[c] / l * 0.45) * long * 0.2 * f * f); lit.push(255 * Math.min(1, Math.max(0, light)) * (0.62 + 0.38 * f)); }
      /* they do not all lie flat: seen along his scalp, every other one turns its broad side */ const turn = (rnd() - 0.5) * 2.4, D = d.map(v => v / q), u_ = n_.map(v => v / l), co = Math.cos(turn), si = Math.sin(turn); up.push(...[0, 1, 2].map(c => u_[c] * co + (D[(c + 1) % 3] * u_[(c + 2) % 3] - D[(c + 2) % 3] * u_[(c + 1) % 3]) * si)); tone.push(255 * mix(T, 2)); thin.push(0.3 + 0.7 * soft(-3, 20, edge)); n++;
    }
  }
  return { n, thin, short: { points, pos: Float32Array.from(pos), lit: Uint8Array.from(lit), up: Float32Array.from(up), tone: Uint8Array.from(tone) } };
}
