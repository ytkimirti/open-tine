// The shape of the grand piano, in millimetres. x runs along the keyboard, y is up from the keybed, z is towards the player
// from the line where the hammers land, 0 on x is the middle of the keyboard. It is a New York Steinway Model D, measured from
// photographs: 274 cm by 156 over the lid, with 243 strings.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASS, KEYS, LOW, SECTIONS } from './engine.ts';

/** World units per millimetre. */
export const K = 0.0058;
export const Y = (y: number) => (y - 60) * K, Z = (z: number) => (z + 780) * K, X = (x: number) => x * K;
export const isBlack = (i: number) => [1, 3, 6, 8, 10].includes((i + LOW) % 12);
export const FLOOR = -680, WHITE = 23.56, DAMPED = 71;
export type P = readonly [number, number];

const SIDE = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
const path = <T extends THREE.Path>(s: T, q: THREE.Vector2[], r: number) => { // corners rounded by r
  const n = q.length; q.forEach((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], s1 = p.clone().add(a.clone().sub(p).setLength(Math.min(r, p.distanceTo(a) / 2.05))), s2 = p.clone().add(b.clone().sub(p).setLength(Math.min(r, p.distanceTo(b) / 2.05))); if (i) s.lineTo(s1.x, s1.y); else s.moveTo(s1.x, s1.y); if (r > 0) s.quadraticCurveTo(p.x, p.y, s2.x, s2.y); }); s.closePath(); return s;
};
/** Moves a shape. What three.js has for it also works out every normal again, which moving does not change. */
export const shift = <G extends THREE.BufferGeometry>(g: G, x: number, y: number, z: number): G => { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i] += x; a[i + 1] += y; a[i + 2] += z; } return g; };
type Cut = { round?: number; bevel?: number; holes?: (readonly P[])[]; at?: P };
const solid = (q: THREE.Vector2[], depth: number, { round = 0, bevel = 0, holes = [] }: Cut, f: (p: P) => THREE.Vector2) => {
  const s = path(new THREE.Shape(), q, round * K); for (const h of holes) s.holes.push(path(new THREE.Path(), h.map(f), round * K)); const b = bevel * K;
  return shift(new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, depth * K - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }), 0, 0, b);
};
/** A side profile [z, y] cut out of a board `width` thick, centred on x. `at` is the point of the drawing that ends up at the origin. */
export function side(pts: readonly P[], width: number, x = 0, o: Cut = {}) { const f = ([z, y]: P) => o.at ? new THREE.Vector2(-(z - o.at[0]) * K, (y - o.at[1]) * K) : new THREE.Vector2(-Z(z), Y(y)); return shift(solid(pts.map(f), width, o, f), 0, 0, X(x - width / 2)).applyMatrix4(SIDE); }
/** A plan [x, z] cut out of a board that reaches from y0 to y1. */
export function plan(pts: readonly P[], y0: number, y1: number, o: Cut = {}) { const f = ([x, z]: P) => new THREE.Vector2(X(x), -Z(z)); return shift(solid(pts.map(f), y1 - y0, o, f).rotateX(-Math.PI / 2), 0, Y(y0), 0); }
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
export const block = (z0: number, y0: number, z1: number, y1: number): P[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
const rods = new Map<string, THREE.BufferGeometry>();
/** An upright round bar. Hundreds of pins are the same one. */
export const rod = (r: number, len: number, n = 20, top = r) => { const id = `${r},${len},${n},${top}`; let g = rods.get(id); if (!g) rods.set(id, g = new THREE.CylinderGeometry(top * K, r * K, len * K, n).toNonIndexed()); return g.clone(); };
/** A straight round bar between two points in millimetres. */
export function bar(a: readonly number[], b: readonly number[], r: number, n = 8, top = r) { const p = new THREE.Vector3(X(a[0]), Y(a[1]), Z(a[2])), q = new THREE.Vector3(X(b[0]), Y(b[1]), Z(b[2])), d = q.clone().sub(p); return new THREE.CylinderGeometry(top * K, r * K, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); }
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g))!;

// Keys. Whites share the octave evenly at the front; blacks sit where the gaps are.
const whites = (i: number) => { let n = 0; for (let k = 0; k < i; k++) if (!isBlack(k)) n++; return n; };
const NUDGE: Record<number, number> = { 1: -2.5, 3: 2.5, 6: -3, 8: 0, 10: 3 };
/** Middle of the part of the key you play. */
export const keyX = (i: number) => (whites(i) - 26) * WHITE + (isBlack(i) ? NUDGE[(i + LOW) % 12] : WHITE / 2);
export const FRONT = 554, FALL = 404, BALANCE: P = [265, 14];
const SHARP = 10.5, GAP = 0.9;
/** Down to where the white front of a key reaches. The slip before it leaves 19 mm of that in sight, and a key held down still stands above it. */
const LIP = 15; export const SLIP = 31;
/** A black top: narrower above than below, its long edges rounded and its front sloping back, as it is on a Steinway. */
function sharp() {
  // A flat front that leans back, a flat top, and a round edge of three millimetres between them.
  const lean = 21 * Math.PI / 180, R = 3.2, top = 61.6, foot = 50.4, turn = Math.PI / 2 - lean, z0 = (top - foot) * Math.tan(lean), cut = R * Math.tan(turn / 2), end = z0 + cut, arc = Array.from({ length: 11 }, (_, k): P => { const f = k / 10 * turn; return [end - R * Math.sin(turn - f), top - R + R * Math.cos(turn - f)]; }), up = arc[0];
  const slope = [...[0, 0.12, 0.3, 0.5, 0.7, 0.85, 0.95].map((t): P => [up[0] * t, foot + (up[1] - foot) * t]), ...arc, [end + 1.5, top], [end + 6, top]].map(([z, h]): P => [FRONT - 50.4 - z, h]), round = Array.from({ length: 9 }, (_, k) => k / 8);
  const rings = [...slope, [FALL - 6, 61.6]].map(([z, h]) => {
    const w = SHARP / 2 + 0.2 - (h - 50) * 0.1, r = Math.min(1.1, h - 50.2), half: P[] = [[SHARP / 2 + 0.2, 38], [SHARP / 2 + 0.2, 50], ...round.map((t): P => [w - r * (1 - Math.cos(t * Math.PI / 2)), h - r + r * Math.sin(t * Math.PI / 2)])]; return [...half, ...half.map(([u, y]): P => [-u, y]).reverse()].map(([u, y]) => [X(u), Y(y) - Y(BALANCE[1]), Z(z) - Z(BALANCE[0])]); }), pos: number[] = [], n = rings[0].length;
  for (let k = 1; k < rings.length; k++) for (let j = 0; j < n; j++) { const a = rings[k - 1][j], b = rings[k - 1][(j + 1) % n], c = rings[k][j], d = rings[k][(j + 1) % n]; pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
  for (const [r, back] of [[rings[0], false], [rings[rings.length - 1], true]] as const) for (let j = 1; j < n - 1; j++) pos.push(...r[0], ...r[back ? j + 1 : j], ...r[back ? j : j + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return soften(g);
}
/** The white or black top, relative to the balance pin. */
let black: THREE.BufferGeometry | null = null;
export function keyTop(i: number) {
  const at = BALANCE, x = keyX(i), s = lane(i);
  if (isBlack(i)) return shift((black ??= sharp()).clone(), X(x - s), 0, 0);
  const l = i > 0 && isBlack(i - 1) ? keyX(i - 1) + SHARP / 2 + 1.4 : x - WHITE / 2 + GAP / 2, r = i < KEYS - 1 && isBlack(i + 1) ? keyX(i + 1) - SHARP / 2 - 1.4 : x + WHITE / 2 - GAP / 2, a = x - WHITE / 2 + GAP / 2, b = x + WHITE / 2 - GAP / 2;
  const q: P[] = [[a, FRONT], [b, FRONT], [b, FRONT - 49], ...(r < b ? [[r, FRONT - 49] as P] : []), [r, FALL - 6], [l, FALL - 6], ...(l > a ? [[l, FRONT - 49] as P] : []), [a, FRONT - 49]];
  /* the front is a plate that hangs down before the wood, a hair ahead of the top so that no seam shows */ const g = merge([plan(q.map(([u, z]) => [u - s, z === FRONT ? z - 0.05 : z] as P), 38.2, 50, { bevel: 0.9 }), plan([[a - s, FRONT], [b - s, FRONT], [b - s, FRONT - 6], [a - s, FRONT - 6]], LIP, 49, { bevel: 0.6 })]);
  return shift(soften(g), 0, -Y(at[1]), -Z(at[0]));
}
/** The wooden lever under it, cranked across from the key you play to its own hammer. */
export function keyBody(i: number) {
  const x = keyX(i) - lane(i), w = isBlack(i) ? 5 : 9.6, t = 5.6, f = isBlack(i) ? FRONT - 52 : FRONT - 6.5;
  return plan([[x - w, f], [x + w, f], [x + w, FALL - 12], [t, 286], [t, TAIL], [-t, TAIL], [-t, 286], [x - w, FALL - 12]], BALANCE[1], 38.2, { bevel: 0.5 }).translate(0, -Y(BALANCE[1]), -Z(BALANCE[0]));
}
export const TAIL = -52;

// The strings, from above, where they lie on the real plate. The first 20 cross over the others to a bridge of their own.
const LEVEL = 211, HIGH = 246;
/** Where each string leaves the front of the plate: x of the first note and the step to the next, then z note by note. The last two sections start under the capo bar. */
const HEAD: [number, number, number[]][] = [[-654.6, 14.41, [201, 202, 202, 201, 200, 199, 197, 194, 191, 188, 184, 179, 174, 169, 164, 158, 152, 145, 138, 131]], [-279.8, 12.63, [195, 185, 176, 167, 158, 149, 141, 132, 124, 116, 109, 102, 95, 89, 84]], [-68.9, 13.22, [78, 73, 69, 65, 61, 57, 54, 51, 48, 46, 43, 41, 38, 36, 34, 31, 29, 27]], [190, 13.76, [12]], [457, 13.75, [10]]];
/** Where it meets the front row of pins on its bridge, x and z for each note. */
const MEET = [-340, -1788, -324, -1782, -309, -1775, -292, -1765, -275, -1752, -258, -1734, -241, -1710, -225, -1681, -209, -1649, -194, -1617, -181, -1582, -168, -1545, -156, -1504, -144, -1461, -133, -1416, -122, -1368, -112, -1320, -103, -1274, -94, -1232, -85, -1193, -469, -1618, -437, -1545, -407, -1473, -384, -1408, -363, -1347, -340, -1287, -316, -1225, -293, -1162, -269, -1101, -246, -1043, -223, -989, -201, -936, -180, -886, -158, -838, -136, -792, -115, -749, -97, -709, -79, -673, -62, -640, -45, -609, -28, -578, -11, -549, 5, -521, 22, -494, 38, -468, 54, -443, 70, -420, 85, -397, 100, -376, 115, -357, 129, -340, 145, -324, 161, -308, 195, -291, 209, -277, 224, -262, 238, -249, 251, -237, 265, -225, 279, -213, 292, -201, 306, -191, 320, -181, 333, -171, 347, -163, 361, -155, 374, -147, 388, -140, 402, -133, 416, -127, 429, -121, 459, -114, 472, -107, 486, -100, 500, -94, 514, -88, 527, -82, 541, -77, 555, -72, 569, -68, 583, -63, 596, -59, 610, -55, 624, -51, 638, -47, 651, -43, 665, -39, 679, -35];
/** Which stretch of the plate a note belongs to, 0 to 4. */
export const section = (i: number) => SECTIONS.findIndex(e => i < e);
const head = (i: number) => { const s = section(i), j = i - (SECTIONS[s - 1] ?? 0), [x, step, z] = HEAD[s]; return [x + step * j, z[j] ?? z[0]]; }, slope = (i: number) => { const [x, z] = head(i); return (MEET[2 * i] - x) / (z - MEET[2 * i + 1]); };
/** Ends of string i: where it leaves the front of the plate, and where it meets its bridge. Millimetres, x y z. */
export const near = (i: number) => { const [x, z] = head(i); return [x, LEVEL, z] as const; };
export const far = (i: number) => [MEET[2 * i], i < BASS ? HIGH : LEVEL, MEET[2 * i + 1]] as const;
/** A point of string i on the line from its front end through its bridge, at depth z. */
export const onLine = (i: number, z: number) => { const [x, z0] = head(i); return x + slope(i) * (z0 - z); };
export const turned = (i: number) => Math.atan(slope(i)), lane = (i: number) => onLine(i, 0), slot = (i: number) => X(lane(i));
/** How many strings a note has on this piano, 243 in all, how far apart they are, and how thick they are drawn. */
export const count = (i: number) => i < 8 ? 1 : i < 13 ? 2 : 3, SPACE = 4.2, thick = (i: number) => i < BASS ? 2.7 - 1.4 * i / BASS : 0.6 - 0.18 * (i - BASS) / (KEYS - BASS);
const mix = (k: readonly (readonly number[])[], t: number) => { let n = 1; while (n < k.length - 1 && t > k[n][0]) n++; const a = k[n - 1], b = k[n], f = (t - a[0]) / (b[0] - a[0]); return a.map((v, q) => v + (b[q] - v) * f); };
/** The steps of the back scale in the treble: note, how far behind the bridge its little bars stand. */
const STEPS = [[[35, 165], [52, 97]], [[53, 90], [55, 88]], [[56, 111], [62, 86]], [[63, 110], [70, 82]], [[71, 100], [81, 69]], [[82, 83], [87, 71]]];
export const aliquot = (i: number) => mix(STEPS.find(s => i <= s[1][0])!, i)[1];
const BASS_PINS = [[0, -312, -1964], [1, -297, -1952], [2, -283, -1940], [3, -269, -1926], [4, -254, -1911], [5, -239, -1895], [6, -224, -1879], [7, -211, -1862], [8, -198, -1847], [11, -175, -1808], [13.5, -154, -1771], [17, -130, -1722], [20, -113, -1678], [23, -96, -1626], [26, -79, -1558], [28.5, -66, -1497], [30.3, -55, -1442], [38, -42, -1360]], OVAL = [[-511, -1936], [-500, -1948], [-486, -1940], [-467, -1942], [-455, -1956], [-443, -1946]];
/** The pin at the back that string k of note i is hooked to. */
export function hitch(i: number, k: number): readonly [number, number, number] {
  const n = count(i), o = (k - (n - 1) / 2) * SPACE;
  if (i < BASS) { const q = mix(BASS_PINS, i < 8 ? i : i < 13 ? 8 + (i - 8) * 2 + k : 18 + (i - 13) * 3 + k); return [q[1], 231, q[2]]; }
  if (i < 22) { const [x, z] = OVAL[(i - 20) * 3 + k]; return [x, 203, z]; }
  const [x, , z] = far(i), d = i < 35 ? 150 + 4.2 * (i - 22) : aliquot(i) + (i < 53 ? 26 - 0.6 * (i - 35) : 19); return [x + (i < 35 ? 24 - 1.4 * (i - 22) : Math.max(1, 10 - 0.5 * (i - 35))) + o * 1.05, 204, z - d - (k === 1 ? 7 : 0)];
}
/** The tuning pin of string k of note i, x and z. */
export function tuner(i: number, k: number): P { const s = section(i), j = i - (SECTIONS[s - 1] ?? 0), row = 27 * k + 13 * (i % 2), z = i < 8 ? [252, 262, 275, 268, 280, 268, 280, 266][i] : s === 0 ? 236 - 3 * (i - 8) + (count(i) === 2 ? 20 * k * 1.3 + 13 * (i % 2) : row) : s === 1 ? 250 - 5.8 * j + row : s === 2 ? 158 - 2.4 * j + row : s === 3 ? 122 + row : 108 - 0.6 * j + row; return [onLine(i, z) + (k - (count(i) - 1) / 2) * SPACE * 1.5 + 3, z]; }

// Outline of the case, from above: the treble corner, the bent side, the tail and the straight bass side.
const RIGHT = 787, LEFT = -747, BEND: P[] = [[787, -190], [775, -289], [722, -371], [643, -432], [561, -488], [485, -553], [419, -628], [365, -712], [325, -803], [298, -899], [282, -997], [270, -1096], [257, -1195], [245, -1294], [234, -1393], [222, -1492], [210, -1591], [198, -1690], [185, -1789], [168, -1887], [132, -1980], [66, -2054], [-22, -2098], [-119, -2121], [-218, -2131], [-318, -2134], [-418, -2131], [-517, -2123], [-614, -2101], [-684, -2062], [-731, -1996], [-747, -1910]];
export const curve = (pts: readonly P[], n: number) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getSpacedPoints(n).map(p => [p.x, p.y] as P);
/** The outside of the rim from its right front end round the tail to the left one. */
export const NOSE = 406, RIM: P[] = [[RIGHT, NOSE], [RIGHT, 0], ...curve(BEND, 150), [LEFT, -900], [LEFT, NOSE]], EDGE = [LEFT, RIGHT] as const;
/** The same line moved inwards by d. */
export const inset = (d: number, line = RIM): P[] => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + (b[1] - a[1]) / l * d, p[1] - (b[0] - a[0]) / l * d]; });
/** A band that follows the rim, between two distances inwards from it. */
export const band = (d0: number, d1: number, y0: number, y1: number, bevel = 0, line = RIM) => plan([...inset(d0, line), ...inset(d1, line).reverse()], y0, y1, { bevel });
/** Top and bottom of the rim, the underside of the keybed, and the thickness of the rim. */
export const TOP = 342, BOTTOM = 36, BED = -40, SKIN = 37;
/** What string i ends on, cut out for the view of one string: a bit of bridge, of the soundboard, and the wire going on over it. */
export const bridge = (i: number) => { const f = far(i), low = f[1] - 34, s = Math.sin(turned(i)), c = Math.cos(turned(i)); return [side([[f[2] + 13, low], [f[2] + 9, f[1] - 1.5], [f[2] - 9, f[1] - 1.5], [f[2] - 13, low]], 44, f[0], { round: 1, bevel: 0.6 }), side([[f[2] + 70, low - 9], [f[2] + 70, low], [f[2] - 70, low], [f[2] - 70, low - 9]], 44, f[0], { bevel: 0.6 }), bar([f[0], f[1], f[2]], [f[0] + s * 34, f[1] - 3, f[2] - c * 34], 0.7)]; };
