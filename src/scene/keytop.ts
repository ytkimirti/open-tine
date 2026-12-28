// What the keys of all four pianos have in common: where the black ones sit between the whites, their shape, and light that rolls over small round edges.
import * as THREE from 'three';
/** How far the middle of a black key is from the crack between its two whites, in millimetres on whites 23.56 wide. The two and the three stand apart, so that the whites between them keep room for a finger. */
export const NUDGE: Record<number, number> = { 1: -2.5, 3: 2.5, 6: -3, 8: 0, 10: 3 };
/** Normals that keep the flats flat and roll over the small bevels between them: every face counts by its size, up to `most` radians apart. */
export function soften(g: THREE.BufferGeometry, most = 0.88) {
  const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position.array, n = q.attributes.position.count, N = new Float32Array(n * 3), F = new Float32Array(n), limit = Math.cos(most);
  // Corners in the same place are strung together, in their order, by a table of places.
  let size = 16; while (size < n * 2) size *= 2; const table = new Int32Array(size).fill(-1), at = new Int32Array(n * 3), home = new Int32Array(n), last = new Int32Array(n), next = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i += 3) {
    const o = i * 3, ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3] - ax, by = P[o + 4] - ay, bz = P[o + 5] - az, cx = P[o + 6] - ax, cy = P[o + 7] - ay, cz = P[o + 8] - az;
    let x = by * cz - bz * cy, y = bz * cx - bx * cz, z = bx * cy - by * cx; const s = Math.sqrt(x * x + y * y + z * z); if (s) { const l = 1 / s; x *= l; y *= l; z *= l; } F[i / 3] = s;
    for (let k = i; k < i + 3; k++) {
      const e = k * 3; N[e] = x; N[e + 1] = y; N[e + 2] = z; const u = at[e] = Math.round(P[e] * 2e4), v = at[e + 1] = Math.round(P[e + 1] * 2e4), w = at[e + 2] = Math.round(P[e + 2] * 2e4);
      let h = Math.imul(u, 0x9e3779b1) ^ Math.imul(v, 0x85ebca6b) ^ Math.imul(w, 0xc2b2ae35); h = (h ^ h >>> 15) & size - 1; for (; ;h = h + 1 & size - 1) { const f = table[h]; if (f < 0) { table[h] = home[k] = last[k] = k; break; } if (at[f * 3] === u && at[f * 3 + 1] === v && at[f * 3 + 2] === w) { home[k] = f; next[last[f]] = k; last[f] = k; break; } }
    }
  }
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const o = i * 3, X = N[o], Y = N[o + 1], Z = N[o + 2]; for (let j = home[i]; j >= 0; j = next[j]) { const e = j * 3; if (X * N[e] + Y * N[e + 1] + Z * N[e + 2] < limit) continue; const s = F[j / 3 | 0]; x += N[e] * s; y += N[e + 1] * s; z += N[e + 2] * s; } const l = Math.hypot(x, y, z) || 1; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l; }
  q.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return q;
}
type Sharp = { /** half its width at the foot and at the top */ half: [number, number]; /** where it ends out of sight, where it leaves the whites, and its top */ low: number; foot: number; top: number; /** the front edge at the foot, and the far end */ front: number; back: number; /** degrees */ lean: number; /** how round the front edge and the long edges are */ nose: number; side: number; /** how far a thin foot stands out round it, where it sits on its wood */ skirt?: number };
/** A black top: narrower above than below, a flat front that leans back, a flat top, and round edges between them. Millimetres, further from the player as z falls. */
export function sharpTop({ half: [wide, slim], low, foot, top, front, back, lean, nose: R, side, skirt = 0 }: Sharp, to: (x: number, y: number, z: number) => number[]) {
  const a = lean * Math.PI / 180, base = foot + 0.4, turn = Math.PI / 2 - a, end = (top - base) * Math.tan(a) + R * Math.tan(turn / 2), arc = Array.from({ length: 11 }, (_, k) => { const f = k / 10 * turn; return [end - R * Math.sin(turn - f), top - R + R * Math.cos(turn - f)]; }), up = arc[0];
  const slope = [...[0, 0.12, 0.3, 0.5, 0.7, 0.85, 0.95].map(t => [up[0] * t, base + (up[1] - base) * t]), ...arc, [end + 1.5, top], [end + 6, top]].map(([z, h]) => [front - z, h]), round = Array.from({ length: 9 }, (_, k) => k / 8);
  const rings = [...slope, [back, top]].map(([z, h]) => {
    const w = wide - (h - foot) * (wide - slim) / (top - foot), r = Math.min(side, h - foot - 0.2), half = [[wide, low], [wide, foot], ...round.map(t => [w - r * (1 - Math.cos(t * Math.PI / 2)), h - r + r * Math.sin(t * Math.PI / 2)])]; return [...half, ...half.map(([u, y]) => [-u, y]).reverse()].map(([u, y]) => to(u, y, z)); }), pos: number[] = [], n = rings[0].length;
  for (let k = 1; k < rings.length; k++) for (let j = 0; j < n; j++) { const a = rings[k - 1][j], b = rings[k - 1][(j + 1) % n], c = rings[k][j], d = rings[k][(j + 1) % n]; pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
  for (const [r, back] of [[rings[0], false], [rings[rings.length - 1], true]] as const) for (let j = 1; j < n - 1; j++) pos.push(...r[0], ...r[back ? j + 1 : j], ...r[back ? j : j + 1]);
  if (skirt) { /* a thin plate of its own, three loops from below up: straight, then in to the flank */ const tan = Math.tan(a), loops = ([[foot + 0.1, skirt], [foot + 0.75, skirt], [foot + 1.5, -0.15]] as const).map(([y, o]) => { const w = wide - (y - foot) * (wide - slim) / (top - foot) + o, f = front - (o < 0 ? (y - base) * tan : 0) + o; return [[-w, back], [-w, f], [w, f], [w, back]].map(([u, z]) => to(u, y, z)); });
    for (let k = 1; k < 3; k++) for (let j = 0; j < 4; j++) { const n = (j + 1) % 4, p = loops[k - 1][j], q = loops[k - 1][n], r = loops[k][j], s = loops[k][n]; pos.push(...p, ...q, ...r, ...q, ...s, ...r); } const [d, u] = [loops[0], loops[2]]; pos.push(...d[0], ...d[2], ...d[1], ...d[0], ...d[3], ...d[2], ...u[0], ...u[1], ...u[2], ...u[0], ...u[2], ...u[3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return soften(g);
}
/** What a white key shows from above: its two edges at the front, then those of the waist between its black neighbours. */
export type Plan = { left: number; right: number; nl: number; nr: number };
/** The top of a white key, `thick` high from y = 0 up, its edges rounded. f, n and b are where it begins, narrows and ends, away from the player. */
export function whiteTop({ left, right, nl, nr }: Plan, f: number, n: number, b: number, thick: number, edge: number, corner = 0.014) {
  const s = new THREE.Shape(); s.moveTo(left, f + corner); s.quadraticCurveTo(left, f, left + corner, f); s.lineTo(right - corner, f); s.quadraticCurveTo(right, f, right, f + corner); s.lineTo(right, n); if (nr < right) s.lineTo(nr, n); s.lineTo(nr, b); s.lineTo(nl, b); if (nl > left) s.lineTo(nl, n); s.lineTo(left, n); s.closePath();
  return soften(new THREE.ExtrudeGeometry(s, { depth: thick - 2 * edge, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelOffset: -edge, bevelSegments: 3, curveSegments: 4 }).rotateX(-Math.PI / 2).translate(0, edge, 0));
}
/** The plate that hangs down in front of it, its upright edges rounded. */
export function whiteFront(left: number, right: number, low: number, top: number, z0: number, z1: number, edge = 0.005) {
  const s = new THREE.Shape(); s.moveTo(left, low); s.lineTo(right, low); s.lineTo(right, top); s.lineTo(left, top); s.closePath();
  return soften(new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * edge, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelOffset: -edge, bevelSegments: 2 }).translate(0, 0, z0 + edge));
}
