// What the skin of the hands has to know of itself, worked out once from the scan: where it folds, where the picture on it is cut in two, and the net of fine lines all skin has. No page needed, see cloth.ts.
import * as THREE from 'three';
type Bone = { name: string; parent: number; at: number[] };
const sat = (x: number) => Math.min(1, Math.max(0, x)), soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, V = THREE.Vector3;
/** One square of the net is this wide, millimetres. */
export const TILE = 21, SIDE = 512;
/** Skin under a loupe, as a tile that repeats: small cells between fine furrows, bigger ones over them, a pore where furrows meet. Red and green hold the slope, blue how deep it is. */
export function weave(): Uint8Array<ArrayBuffer> {
  const rnd = (() => { let s = 77; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), cells = (n: number, wide: number) => { const p = Float32Array.from({ length: n * n * 2 }, rnd); return (x: number, y: number) => { const u = x * n, v = y * n, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let k = -1; k < 2; k++) { const c = ((j + q + n) % n * n + (i + k + n) % n) * 2, dx = i + k + p[c] * 0.86 - u, dy = (j + q + p[c + 1] * 0.86 - v) * wide, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [Math.sqrt(a), Math.sqrt(b)] as const; }; };
  const fine = cells(26, 1.25), big = cells(10, 1.4), pores = cells(17, 1), h = new Float32Array(SIDE * SIDE), out = new Uint8Array(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const u = x / SIDE, v = y / SIDE, w = 0.012 * Math.sin(2 * Math.PI * (v * 3 + 0.3 * Math.sin(2 * Math.PI * u * 2))), f = fine((u + w + 1) % 1, v), g = big((u + w + 1) % 1, v), p = pores(u, v)[0]; h[y * SIDE + x] = 0.5 * (1 - Math.exp(-(f[1] - f[0]) * 5)) + 0.5 * (1 - Math.exp(-(g[1] - g[0]) * 9)) - 0.5 * Math.exp(-((p / 0.13) ** 2)); }
  const at = (x: number, y: number) => h[(y + SIDE) % SIDE * SIDE + (x + SIDE) % SIDE]; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) out.set([128 + 210 * (at(x + 1, y) - at(x - 1, y)), 128 + 210 * (at(x, y + 1) - at(x, y - 1)), 255 * sat(at(x, y) * 0.8 + 0.25), 255].map(q => Math.min(255, Math.max(0, q))), (y * SIDE + x) * 4);
  return out;
}
const NAMES = ['thumb', 'index', 'middle', 'ring', 'little'];
/** For every point of the scanned hand: how far along its finger it lies from the nearest joint (mm), how much the skin creases there, how much blood shows, and how much hair grows. */
export function mapSkin(p: Float32Array, n: Float32Array, si: ArrayLike<number>, sw: ArrayLike<number>, bones: Bone[], tips: number[][]) {
  const N = p.length / 3, out = new Float32Array(N * 4), id = (s: string) => bones.findIndex(b => b.name === s), at = (i: number) => new V(...bones[i].at as [number, number, number]), of = new Int8Array(bones.length + 1).fill(-1);
  const F = NAMES.map((name, f) => { const J = [0, 1, 2].map(k => id(name + k)); for (const j of J) of[j] = f; const P = [...J.map(at), new V(tips[f][1], tips[f][2], tips[f][3])]; return P.map((q, k) => { const ax = (k < 3 ? P[k + 1] : q).clone().sub(k ? P[k - 1] : P[0]).normalize(), up = (f ? new V(0, 1, 0) : new V(0.62, 0.72, -0.3)).addScaledVector(ax, -(f ? ax.y : ax.dot(new V(0.62, 0.72, -0.3)))).normalize(); return { q, ax, up }; }); }), a = new V(), d = new V(), m = new V();
  for (let i = 0; i < N; i++) {
    a.fromArray(p, i * 3); m.fromArray(n, i * 3); let best = 0; for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + best]) best = k; const f = of[si[i * 4 + best]]; let s = 40, w = 0, red = 0, hair = 0.5 * soft(0.25, 0.75, m.y) * (0.55 + 0.45 * soft(-70, 10, a.z)) * (1 + 0.5 * soft(5, -30, a.x));
    F.forEach((J, g) => J.forEach(({ q, ax, up }, k) => { d.subVectors(a, q); const l = d.length(), back = soft(0.15, 0.75, m.dot(up)); red = Math.max(red, k === 3 ? soft(17, 5, l) * 0.95 : soft(k ? 13 : 17, 4, l) * back * (k ? 0.75 : 0.6)); if (g !== f || k === 3 || (!g && !k)) return; const x = d.dot(ax); if (k && Math.abs(x) < Math.abs(s)) { s = x; w = back * (k === 1 ? 1 : 0.7); } }));
    if (f >= 0) { const J = F[f], x = d.subVectors(a, J[0].q).dot(J[1].ax), len = J[1].q.distanceTo(J[0].q); hair = 0.62 * soft(0.25, 0.7, m.dot(J[1].up)) * soft(-6, len * 0.25, x) * soft(len * 0.95, len * 0.6, x) * (f ? 1 : 0.3); }
    out.set([s, w, red, hair], i * 4);
  }
  return out;
}
/** How close each point is to where the scan's picture is cut in two across the back of the wrist: its veins and folds end there as if with a knife. */
export function cutSkin(p: Float32Array, uv: Float32Array) {
  const N = p.length / 3, first = new Map<string, number>(), cut: number[] = [], out = new Float32Array(N), done = new Set<number>(); for (let i = 0; i < N; i++) { if (p[i * 3 + 2] < -60) continue; const k = p.slice(i * 3, i * 3 + 3).join(), f = first.get(k); if (f === undefined) first.set(k, i); else if (!done.has(f) && Math.hypot(uv[i * 2] - uv[f * 2], uv[i * 2 + 1] - uv[f * 2 + 1]) > 0.003) { done.add(f); cut.push(f); } }
  for (let i = 0; i < N; i++) { if (p[i * 3 + 2] < -90) continue; let d = 1e9; for (const c of cut) d = Math.min(d, (p[i * 3] - p[c * 3]) ** 2 + (p[i * 3 + 1] - p[c * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[c * 3 + 2]) ** 2); out[i] = soft(19, 4, Math.sqrt(d)); } return out;
}
