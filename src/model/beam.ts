// Euler-Bernoulli finite elements for one tine: a tapered steel cantilever with
// the tuning spring as a point mass. Used by tools/scale.ts, not at runtime.
const E = 2.05e11, RHO = 7850;

export type Tine = { length: number; springAt: number; springMass: number; d0: number; root: number; taper: number };
export type Mode = { f: number; mass: number; shape: number[] };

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
  const found: { v: Float64Array; mv: Float64Array }[] = [], out: Mode[] = [];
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
    const tip = v[N - 2];
    const at = (x: number) => dot(basis(x), v) / tip;
    out.push({ f: Math.sqrt(lam) / (2 * Math.PI), mass: 1 / (tip * tip), shape: Array.from({ length: samples }, (_, i) => at(t.length * i / (samples - 1))) });
  }
  return out;
}
