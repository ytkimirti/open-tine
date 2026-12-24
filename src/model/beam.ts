// Euler-Bernoulli finite elements for one whole tone generator: the tine, a tapered steel wire with the
// tuning spring as a point mass, pressed into a block, bolted under a tone bar that floats on two rubber
// grommets. Tine and bar are one structure here, so every mode belongs to both and energy flows both ways.
// Used by tools/scale.ts, not at runtime.
const STEEL = { E: 2.05e11, rho: 7850 };

/** Metres and kilograms throughout. The wire flares from d0 to `root` where it leaves the block. */
export type Tine = { length: number; springAt: number; springMass: number; d0: number; root: number; taper: number };
/** `root` is where the tine leaves the block, measured along the bar. `twist` is where the bar turns from flat to standing on edge. */
export type Bar = { length: number; screws: [number, number]; root: number; twist: [number, number] | null; width: number; thick: number; block: number; turn: number; grommet: number };
/** Shapes are per unit of modal mass. `rubber` is the share of the mode's energy held in the grommets, `inTine` the share of its motion in the tine. */
export type Mode = { f: number; tine: (x: number) => number; bar: (x: number) => number; rubber: number; inTine: number };

const TN = 20, BN = 22;
type Mat = Float64Array[]; const square = (n: number): Mat => Array.from({ length: n }, () => new Float64Array(n));
const kEl = (h: number) => [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]];
const mEl = (h: number) => [[156, 22 * h, 54, -13 * h], [22 * h, 4 * h * h, 13 * h, -3 * h * h], [54, 13 * h, 156, -22 * h], [-13 * h, -3 * h * h, -22 * h, 4 * h * h]];
/** Beam stiffness and mass over n elements, both ends free. */
function beam(n: number, h: number, section: (x: number) => { I: number; A: number }) {
  const K = square(2 * n + 2), M = square(2 * n + 2), k = kEl(h), m = mEl(h);
  for (let e = 0; e < n; e++) { const { I, A } = section((e + 0.5) * h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { K[2 * e + i][2 * e + j] += k[i][j] * STEEL.E * I / h ** 3; M[2 * e + i][2 * e + j] += m[i][j] * STEEL.rho * A * h / 420; } }
  return { K, M };
}
/** Weights that read displacement, or slope, at x. */
function reader(n: number, h: number, x: number, slope = false) {
  const e = Math.min(n - 1, Math.max(0, Math.floor(x / h))), s = x / h - e, v = new Float64Array(2 * n + 2);
  (slope ? [(-6 * s + 6 * s * s) / h, 1 - 4 * s + 3 * s * s, (6 * s - 6 * s * s) / h, 3 * s * s - 2 * s] : [1 - 3 * s * s + 2 * s ** 3, h * (s - 2 * s * s + s ** 3), 3 * s * s - 2 * s ** 3, h * (s ** 3 - s * s)]).forEach((w, i) => { v[2 * e + i] = w; });
  return v;
}
const point = (A: Mat, b: Float64Array, s: number) => { for (let i = 0; i < b.length; i++) if (b[i]) for (let j = 0; j < b.length; j++) A[i][j] += s * b[i] * b[j]; };
const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

export function generator(t: Tine, b: Bar): Mode[] {
  const ht = t.length / TN, hb = b.length / BN, nb = 2 * BN + 2, N = nb + 2 * TN;
  const wire = beam(TN, ht, x => { const d = t.d0 + (t.root - t.d0) * Math.exp(-x / t.taper); return { I: Math.PI * d ** 4 / 64, A: Math.PI * d * d / 4 }; });
  point(wire.M, reader(TN, ht, t.springAt), t.springMass);
  const stock = beam(BN, hb, x => { const u = b.twist ? Math.min(1, Math.max(0, (x - b.twist[0]) / (b.twist[1] - b.twist[0]))) : 0, a = u * u * (3 - 2 * u) * Math.PI / 2, w = b.width, d = b.thick; return { I: Math.cos(a) ** 2 * w * d ** 3 / 12 + Math.sin(a) ** 2 * d * w ** 3 / 12, A: w * d }; });
  const screws = b.screws.map(x => reader(BN, hb, x)), at = reader(BN, hb, b.root), tilt = reader(BN, hb, b.root, true);
  for (const s of screws) point(stock.K, s, b.grommet); point(stock.M, reader(BN, hb, b.root - 0.005), b.block); point(stock.M, tilt, b.turn);
  // The wire's first node is held by the block, so it moves and turns with the bar there.
  const K = square(N), M = square(N), W = square(N), rows = Array.from({ length: 2 * TN + 2 }, (_, i) => { const r = new Float64Array(N); if (i < 2) r.set(i ? tilt : at); else r[nb + i - 2] = 1; return r; });
  for (let i = 0; i < nb; i++) { K[i].set(stock.K[i]); M[i].set(stock.M[i]); }
  for (let i = 0; i < rows.length; i++) for (let j = Math.max(0, i - 3); j < Math.min(rows.length, i + 4); j++) if (wire.M[i][j]) for (let p = 0; p < N; p++) if (rows[i][p]) for (let q = 0; q < N; q++) if (rows[j][q]) { const s = rows[i][p] * rows[j][q]; K[p][q] += s * wire.K[i][j]; W[p][q] += s * wire.M[i][j]; }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) M[i][j] += W[i][j];
  return eig(K, M).map(({ w2, v }) => {
    const vb = v.subarray(0, nb), vt = new Float64Array(2 * TN + 2); vt[0] = dot(at, vb); vt[1] = dot(tilt, vb); vt.set(v.subarray(nb), 2);
    let inTine = 0; for (let i = 0; i < N; i++) inTine += v[i] * dot(W[i], v);
    return { f: Math.sqrt(w2) / (2 * Math.PI), rubber: screws.reduce((s, r) => s + b.grommet * dot(r, vb) ** 2, 0) / w2, inTine, tine: (x: number) => dot(reader(TN, ht, x), vt), bar: (x: number) => dot(reader(BN, hb, x), vb) };
  });
}

/** A steel reed held at one end, thinner toward the tip, with a pyramid of solder on it. */
export type Reed = { length: number; width: number; base: number; tip: number; /** How far the thick part reaches, as a share of the length. */ reach: number; solder: number; pyramid: number };
/** Its upright modes, each with unit modal mass: frequency, shape, and the pull on the clamp per metre at unit modal swing. */
export function reed(r: Reed, modes: number) {
  const h = r.length / TN, { K, M } = beam(TN, h, x => { const d = r.tip + (r.base - r.tip) * Math.exp(-((x / r.length / r.reach) ** 2)); return { I: r.width * d ** 3 / 12, A: r.width * d }; });
  // The solder sits over the last few millimetres, heaviest in the middle of its foot.
  for (const [at, share] of [[0.2, 0.25], [0.5, 0.5], [0.8, 0.25]]) point(M, reader(TN, h, r.length - r.pyramid * at), r.solder * share);
  const cut = (A: Mat) => A.slice(2).map(a => a.slice(2));
  return eig(cut(K), cut(M)).slice(0, modes).map(({ w2, v }) => { const u = new Float64Array(2 * TN + 2); u.set(v, 2); let pull = 0; for (let j = 0; j < u.length; j++) pull += K[0][j] * u[j]; return { f: Math.sqrt(w2) / (2 * Math.PI), at: (x: number) => dot(reader(TN, h, x), u), pull }; });
}

/** Every mode of K v = w2 M v, lowest first, each with unit modal mass. */
function eig(K: Mat, M: Mat) {
  const N = K.length, L = M.map(r => r.slice());
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) { let s = L[i][j]; for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  const A = K.map(r => r.slice());
  for (let c = 0; c < N; c++) for (let i = 0; i < N; i++) { let s = A[i][c]; for (let q = 0; q < i; q++) s -= L[i][q] * A[q][c]; A[i][c] = s / L[i][i]; }
  for (let r = 0; r < N; r++) for (let i = 0; i < N; i++) { let s = A[r][i]; for (let q = 0; q < i; q++) s -= L[i][q] * A[r][q]; A[r][i] = s / L[i][i]; }
  // Householder to tridiagonal, then implicit QL, carrying the vectors along.
  const V = A, d = new Float64Array(N), e = new Float64Array(N);
  for (let j = 0; j < N; j++) d[j] = V[N - 1][j];
  for (let i = N - 1; i > 0; i--) {
    let scale = 0, h = 0; for (let k = 0; k < i; k++) scale += Math.abs(d[k]);
    if (scale === 0) { e[i] = d[i - 1]; for (let j = 0; j < i; j++) { d[j] = V[i - 1][j]; V[i][j] = V[j][i] = 0; } }
    else {
      for (let k = 0; k < i; k++) { d[k] /= scale; h += d[k] * d[k]; } let f = d[i - 1], g = Math.sqrt(h); if (f > 0) g = -g; e[i] = scale * g; h -= f * g; d[i - 1] = f - g; for (let j = 0; j < i; j++) e[j] = 0;
      for (let j = 0; j < i; j++) { f = d[j]; V[j][i] = f; g = e[j] + V[j][j] * f; for (let k = j + 1; k <= i - 1; k++) { g += V[k][j] * d[k]; e[k] += V[k][j] * f; } e[j] = g; }
      f = 0; for (let j = 0; j < i; j++) { e[j] /= h; f += e[j] * d[j]; } const hh = f / (h + h); for (let j = 0; j < i; j++) e[j] -= hh * d[j];
      for (let j = 0; j < i; j++) { f = d[j]; g = e[j]; for (let k = j; k <= i - 1; k++) V[k][j] -= f * e[k] + g * d[k]; d[j] = V[i - 1][j]; V[i][j] = 0; }
    }
    d[i] = h;
  }
  for (let i = 0; i < N - 1; i++) {
    V[N - 1][i] = V[i][i]; V[i][i] = 1; const h = d[i + 1];
    if (h !== 0) { for (let k = 0; k <= i; k++) d[k] = V[k][i + 1] / h; for (let j = 0; j <= i; j++) { let g = 0; for (let k = 0; k <= i; k++) g += V[k][i + 1] * V[k][j]; for (let k = 0; k <= i; k++) V[k][j] -= g * d[k]; } }
    for (let k = 0; k <= i; k++) V[k][i + 1] = 0;
  }
  for (let j = 0; j < N; j++) { d[j] = V[N - 1][j]; V[N - 1][j] = 0; } V[N - 1][N - 1] = 1; e[0] = 0;
  for (let i = 1; i < N; i++) e[i - 1] = e[i]; e[N - 1] = 0;
  let f = 0, tst = 0;
  for (let l = 0; l < N; l++) {
    tst = Math.max(tst, Math.abs(d[l]) + Math.abs(e[l])); let m = l; while (m < N && Math.abs(e[m]) > 2.2e-16 * tst) m++;
    if (m > l) do {
      let g = d[l], p = (d[l + 1] - g) / (2 * e[l]), r = Math.hypot(p, 1); if (p < 0) r = -r; d[l] = e[l] / (p + r); d[l + 1] = e[l] * (p + r); const dl1 = d[l + 1]; let h = g - d[l]; for (let i = l + 2; i < N; i++) d[i] -= h; f += h;
      p = d[m]; let c = 1, c2 = c, c3 = c, s = 0, s2 = 0; const el1 = e[l + 1];
      for (let i = m - 1; i >= l; i--) { c3 = c2; c2 = c; s2 = s; g = c * e[i]; h = c * p; r = Math.hypot(p, e[i]); e[i + 1] = s * r; s = e[i] / r; c = p / r; p = c * d[i] - s * g; d[i + 1] = h + s * (c * g + s * d[i]); for (let k = 0; k < N; k++) { h = V[k][i + 1]; V[k][i + 1] = s * V[k][i] + c * h; V[k][i] = c * V[k][i] - s * h; } }
      p = -s * s2 * c3 * el1 * e[l] / dl1; e[l] = s * p; d[l] = c * p;
    } while (Math.abs(e[l]) > 2.2e-16 * tst);
    d[l] += f; e[l] = 0;
  }
  return Array.from({ length: N }, (_, c) => c).sort((a, b) => d[a] - d[b]).map(c => { const v = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { let s = V[i][c]; for (let q = i + 1; q < N; q++) s -= L[q][i] * v[q]; v[i] = s / L[i][i]; } return { w2: d[c], v }; });
}
