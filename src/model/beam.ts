// Euler-Bernoulli finite elements for one tone generator: the tine, a tapered steel
// cantilever with the tuning spring as a point mass, and the tone bar it is pressed
// into, floating on two rubber grommets. Used by tools/scale.ts, not at runtime.
const E = 2.05e11, RHO = 7850;

export type Tine = { length: number; springAt: number; springMass: number; d0: number; root: number; taper: number };
/** `push` and `twist`: the force and moment on the root, per unit of tip acceleration. */
export type Mode = { f: number; mass: number; shape: number[]; push: number; twist: number };

const diameter = (t: Tine, x: number) => t.d0 + (t.root - t.d0) * Math.exp(-x / t.taper);

export function modes(t: Tine, count = 4, n = 28, samples = 17): Mode[] {
  const N = 2 * n, h = t.length / n;
  const K = Array.from({ length: N }, () => new Float64Array(N));
  const M = Array.from({ length: N }, () => new Float64Array(N));
  const add = (A: Float64Array[], e: number, m: number[][], s: number) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const a = 2 * e - 2 + i, b = 2 * e - 2 + j;
      if (a >= 0 && b >= 0) A[a][b] += m[i][j] * s;
    }
  };
  const k = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]];
  const m = [[156, 22 * h, 54, -13 * h], [22 * h, 4 * h * h, 13 * h, -3 * h * h], [54, 13 * h, 156, -22 * h], [-13 * h, -3 * h * h, -22 * h, 4 * h * h]];
  for (let e = 0; e < n; e++) {
    const d = diameter(t, (e + 0.5) * h), I = Math.PI * d ** 4 / 64, A = Math.PI * d * d / 4;
    add(K, e, k, E * I / h ** 3);
    add(M, e, m, RHO * A * h / 420);
  }
  const basis = (x: number) => {
    const e = Math.min(n - 1, Math.floor(x / h)), s = x / h - e, v = new Float64Array(N);
    const w = [1 - 3 * s * s + 2 * s ** 3, h * (s - 2 * s * s + s ** 3), 3 * s * s - 2 * s ** 3, h * (s ** 3 - s * s)];
    for (let i = 0; i < 4; i++) { const a = 2 * e - 2 + i; if (a >= 0) v[a] = w[i]; }
    return v;
  };
  const b = basis(t.springAt);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) M[i][j] += t.springMass * b[i] * b[j];

  const ones = new Float64Array(N), ramp = new Float64Array(N); for (let i = 0; i < n; i++) { ones[2 * i] = 1; ramp[2 * i] = (i + 1) * h; ramp[2 * i + 1] = 1; }
  // The clamped node's share of the first element's mass hardly moves, so it is left out of these sums.
  return eig(K, M, count).map(({ w2, v, mv }) => {
    const tip = v[N - 2], dot = (a: Float64Array, c: Float64Array) => a.reduce((s, x, i) => s + x * c[i], 0);
    const at = (x: number) => dot(basis(x), v) / tip;
    return { f: Math.sqrt(w2) / (2 * Math.PI), mass: 1 / (tip * tip), push: dot(ones, mv) / tip, twist: dot(ramp, mv) / tip, shape: Array.from({ length: samples }, (_, i) => at(t.length * i / (samples - 1))) };
  });
}

/** Lowest modes of K v = w2 M v, normalised to unit modal mass. */
function eig(K: Float64Array[], M: Float64Array[], count: number) {
  const N = K.length, out: { w2: number; v: Float64Array; mv: Float64Array }[] = [];
  // Inverse iteration with M-orthogonal deflation.
  const L = K.map(r => r.slice());
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) {
    let s = L[i][j];
    for (let q = 0; q < j; q++) s -= L[i][q] * L[j][q];
    L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
  }
  const solve = (r: Float64Array) => {
    const y = r.slice();
    for (let i = 0; i < N; i++) { for (let q = 0; q < i; q++) y[i] -= L[i][q] * y[q]; y[i] /= L[i][i]; }
    for (let i = N - 1; i >= 0; i--) { for (let q = i + 1; q < N; q++) y[i] -= L[q][i] * y[q]; y[i] /= L[i][i]; }
    return y;
  };
  const mul = (v: Float64Array) => { const o = new Float64Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) s += M[i][j] * v[j]; o[i] = s; } return o; };
  const dot = (a: Float64Array, c: Float64Array) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * c[i]; return s; };
  const found: { v: Float64Array; mv: Float64Array }[] = [];
  for (let c = 0; c < count; c++) {
    let v = new Float64Array(N); for (let i = 0; i < N; i++) v[i] = Math.sin((c + 1) * 1.7 * (i + 1) / N) + 0.1 * Math.cos(i * 2.3);
    let lam = 0;
    for (let it = 0; it < 80; it++) {
      for (const p of found) { const s = dot(p.mv, v); for (let i = 0; i < N; i++) v[i] -= s * p.v[i]; }
      const mv = mul(v), nrm = Math.sqrt(dot(v, mv)); for (let i = 0; i < N; i++) mv[i] /= nrm;
      const w = solve(mv); const next = nrm ? 1 / dot(mv, w) : 0; v = w;
      if (Math.abs(next - lam) < 1e-11 * next) { lam = next; break; } lam = next;
    }
    for (const p of found) { const s = dot(p.mv, v); for (let i = 0; i < N; i++) v[i] -= s * p.v[i]; }
    const mv = mul(v), nrm = Math.sqrt(dot(v, mv));
    for (let i = 0; i < N; i++) { v[i] /= nrm; mv[i] /= nrm; }
    found.push({ v, mv });
    out.push({ w2: lam, v, mv });
  }
  return out;
}

/** The tone bar in metres. `twist` is where it turns from flat to standing on edge. */
export type Bar = { length: number; screws: [number, number]; root: number; twist: [number, number] | null; width: number; thick: number; block: number; grommet: number; rubber: number };
export type BarMode = { f: number; loss: number; at: (x: number) => number; slope: (x: number) => number };
export function barModes(t: Bar, count = 8, n = 30): BarMode[] {
  const N = 2 * n + 2, h = t.length / n, K = Array.from({ length: N }, () => new Float64Array(N)), M = Array.from({ length: N }, () => new Float64Array(N));
  const k = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]];
  const m = [[156, 22 * h, 54, -13 * h], [22 * h, 4 * h * h, 13 * h, -3 * h * h], [54, 13 * h, 156, -22 * h], [-13 * h, -3 * h * h, -22 * h, 4 * h * h]];
  for (let e = 0; e < n; e++) {
    const x = (e + 0.5) * h, u = t.twist ? Math.min(1, Math.max(0, (x - t.twist[0]) / (t.twist[1] - t.twist[0]))) : 0, a = u * u * (3 - 2 * u) * Math.PI / 2, w = t.width, d = t.thick;
    const I = Math.cos(a) ** 2 * w * d ** 3 / 12 + Math.sin(a) ** 2 * d * w ** 3 / 12, A = w * d;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { K[2 * e + i][2 * e + j] += k[i][j] * E * I / h ** 3; M[2 * e + i][2 * e + j] += m[i][j] * RHO * A * h / 420; }
  }
  const basis = (x: number, d = false) => {
    const e = Math.min(n - 1, Math.floor(x / h)), s = x / h - e, v = new Float64Array(N);
    (d ? [(-6 * s + 6 * s * s) / h, 1 - 4 * s + 3 * s * s, (6 * s - 6 * s * s) / h, 3 * s * s - 2 * s] : [1 - 3 * s * s + 2 * s ** 3, h * (s - 2 * s * s + s ** 3), 3 * s * s - 2 * s ** 3, h * (s ** 3 - s * s)]).forEach((w, i) => { v[2 * e + i] = w; });
    return v;
  };
  const point = (A: Float64Array[], b: Float64Array, s: number) => { for (let i = 0; i < N; i++) if (b[i]) for (let j = 0; j < N; j++) A[i][j] += s * b[i] * b[j]; };
  for (const s of t.screws) point(K, basis(s), t.grommet); point(M, basis(t.root - 0.004), t.block);
  const dot = (a: Float64Array, c: Float64Array) => a.reduce((s, x, i) => s + x * c[i], 0);
  return eig(K, M, count).map(({ w2, v }) => {
    const w = Math.sqrt(w2), stretch = t.screws.reduce((s, x) => s + t.grommet * dot(basis(x), v) ** 2, 0) / w2; // share of the energy held in the rubber
    return { f: w / (2 * Math.PI), loss: w * (0.004 + t.rubber / 2 * stretch), at: x => dot(basis(x), v), slope: x => dot(basis(x, true), v) };
  });
}
