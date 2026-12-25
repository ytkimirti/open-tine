// The shape of the grand piano, in millimetres. x runs along the keyboard, y is up from the keybed, z is towards the player
// from the line where the hammers land. The case, the plate and the way the strings are laid out are this project's own.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASS, KEYS, LOW, strings } from './engine.ts';

/** World units per millimetre. */
export const K = 0.0058;
export const Y = (y: number) => (y - 60) * K, Z = (z: number) => (z + 640) * K, X = (x: number) => x * K;
export const PITCH = 13.95, lane = (i: number) => (i - (KEYS - 1) / 2) * PITCH, slot = (i: number) => X(lane(i));
export const isBlack = (i: number) => [1, 3, 6, 8, 10].includes((i + LOW) % 12);
export const FLOOR = -650, WHITE = 23.5, DAMPED = 68;
export type P = readonly [number, number];

const SIDE = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
const path = <T extends THREE.Path>(s: T, q: THREE.Vector2[], r: number) => { // corners rounded by r
  const n = q.length; q.forEach((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], s1 = p.clone().add(a.clone().sub(p).setLength(Math.min(r, p.distanceTo(a) / 2.05))), s2 = p.clone().add(b.clone().sub(p).setLength(Math.min(r, p.distanceTo(b) / 2.05))); if (i) s.lineTo(s1.x, s1.y); else s.moveTo(s1.x, s1.y); if (r > 0) s.quadraticCurveTo(p.x, p.y, s2.x, s2.y); }); s.closePath(); return s;
};
type Cut = { round?: number; bevel?: number; holes?: (readonly P[])[]; at?: P };
const solid = (q: THREE.Vector2[], depth: number, { round = 0, bevel = 0, holes = [] }: Cut, f: (p: P) => THREE.Vector2) => {
  const s = path(new THREE.Shape(), q, round * K); for (const h of holes) s.holes.push(path(new THREE.Path(), h.map(f), round * K)); const b = bevel * K;
  return new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, depth * K - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, b);
};
/** A side profile [z, y] cut out of a board `width` thick, centred on x. `at` is the point of the drawing that ends up at the origin. */
export function side(pts: readonly P[], width: number, x = 0, o: Cut = {}) { const f = ([z, y]: P) => o.at ? new THREE.Vector2(-(z - o.at[0]) * K, (y - o.at[1]) * K) : new THREE.Vector2(-Z(z), Y(y)); return solid(pts.map(f), width, o, f).translate(0, 0, X(x - width / 2)).applyMatrix4(SIDE); }
/** A plan [x, z] cut out of a board that reaches from y0 to y1. */
export function plan(pts: readonly P[], y0: number, y1: number, o: Cut = {}) { const f = ([x, z]: P) => new THREE.Vector2(X(x), -Z(z)); return solid(pts.map(f), y1 - y0, o, f).rotateX(-Math.PI / 2).translate(0, Y(y0), 0); }
export const block = (z0: number, y0: number, z1: number, y1: number): P[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
export const rod = (r: number, len: number, n = 20, top = r) => new THREE.CylinderGeometry(top * K, r * K, len * K, n);
/** A straight round bar between two points in millimetres. */
export function bar(a: readonly number[], b: readonly number[], r: number, n = 8, top = r) { const p = new THREE.Vector3(X(a[0]), Y(a[1]), Z(a[2])), q = new THREE.Vector3(X(b[0]), Y(b[1]), Z(b[2])), d = q.clone().sub(p); return new THREE.CylinderGeometry(top * K, r * K, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); }
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g))!;

// Keys. Whites share the octave evenly at the front; blacks sit where the gaps are.
const whites = (i: number) => { let n = 0; for (let k = 0; k < i; k++) if (!isBlack(k)) n++; return n; };
const NUDGE: Record<number, number> = { 1: -2.5, 3: 2.5, 6: -3, 8: 0, 10: 3 };
/** Middle of the part of the key you play. */
export const keyX = (i: number) => (whites(i) - 26) * WHITE + (isBlack(i) ? NUDGE[(i + LOW) % 12] : WHITE / 2);
export const FRONT = 455, FALL = 305, BALANCE: P = [235, 14];
const SHARP = 10.5, GAP = 0.9;
/** The white or black top, relative to the balance pin. */
export function keyTop(i: number) {
  const at = BALANCE, x = keyX(i), s = lane(i);
  if (isBlack(i)) return side([[FRONT - 51, 50], [FRONT - 55, 61], [FALL - 6, 61.5], [FALL - 6, 38], [FRONT - 51, 38]], SHARP, x - s, { at, round: 2.5, bevel: 1.2 });
  const l = i > 0 && isBlack(i - 1) ? keyX(i - 1) + SHARP / 2 + 1.4 : x - WHITE / 2 + GAP / 2, r = i < KEYS - 1 && isBlack(i + 1) ? keyX(i + 1) - SHARP / 2 - 1.4 : x + WHITE / 2 - GAP / 2, a = x - WHITE / 2 + GAP / 2, b = x + WHITE / 2 - GAP / 2;
  const q: P[] = [[a, FRONT], [b, FRONT], [b, FRONT - 49], ...(r < b ? [[r, FRONT - 49] as P] : []), [r, FALL - 6], [l, FALL - 6], ...(l > a ? [[l, FRONT - 49] as P] : []), [a, FRONT - 49]];
  return plan(q.map(([u, z]) => [u - s, z] as P), 38.2, 50, { bevel: 0.9 }).translate(0, -Y(at[1]), -Z(at[0]));
}
/** The wooden lever under it, cranked across from the key you play to its own hammer. */
export function keyBody(i: number) {
  const x = keyX(i) - lane(i), w = isBlack(i) ? 5 : 9.6, t = 5.6, f = isBlack(i) ? FRONT - 52 : FRONT - 1.5;
  return plan([[x - w, f], [x + w, f], [x + w, FALL - 12], [t, 190], [t, TAIL], [-t, TAIL], [-t, 190], [x - w, FALL - 12]], BALANCE[1], 38.2, { bevel: 0.5 }).translate(0, -Y(BALANCE[1]), -Z(BALANCE[0]));
}
export const TAIL = -52;

// The strings, from above. Bass strings cross over the others, so the longest ones reach the middle of the soundboard.
const LEVEL = 211, rad = Math.PI / 180;
const slant = (i: number) => (i < BASS ? 14.5 - 1.5 * i / BASS : -8.5 + 7 * Math.min(1, (i - BASS) / 34)) * rad;
/** Ends of string i: where it leaves the front of the plate, and where it meets its bridge. Millimetres, x y z. */
export const near = (i: number) => { const s = strings[i], d = Math.max(16, s.beta * s.L * 1000), a = slant(i); return [lane(i) - Math.sin(a) * d, LEVEL, Math.cos(a) * d] as const; };
export const far = (i: number) => { const s = strings[i], d = (1 - s.beta) * s.L * 1000, a = slant(i); return [lane(i) + Math.sin(a) * d, i < BASS ? 246 : LEVEL, -Math.cos(a) * d] as const; };
export const along = (i: number, d: number, y?: number) => { const f = far(i), a = slant(i); return [f[0] + Math.sin(a) * d, y ?? f[1], f[2] - Math.cos(a) * d] as const; };
export const turned = slant;
/** How far apart the two or three strings of a note are, and how thick they are drawn. */
export const SPACE = 3.1, thick = (i: number) => i < BASS ? 2.6 - 1.2 * i / BASS : Math.max(0.55, strings[i].d * 0.62);

// Outline of the case, from above. The curve is a smooth line through a few points.
const curve = (pts: P[], n: number) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getSpacedPoints(n).map(p => [p.x, p.y] as P);
const WIDE = 742;
const bend = curve([[WIDE, -120], [716, -330], [590, -560], [404, -790], [262, -1060], [196, -1340], [146, -1600], [10, -1850], [-230, -1985], [-500, -1960], [-690, -1800], [-WIDE, -1580]], 96);
/** The outside of the rim from the right front corner round the tail to the left one. */
export const RIM: P[] = [[WIDE, 160], ...bend, [-WIDE, 160]];
/** The same line moved inwards by d. */
export const inset = (d: number, line = RIM): P[] => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + (b[1] - a[1]) / l * d, p[1] - (b[0] - a[0]) / l * d]; });
/** A band that follows the rim, between two distances inwards from it. */
export const band = (d0: number, d1: number, y0: number, y1: number, bevel = 0) => plan([...inset(d0), ...inset(d1).reverse()], y0, y1, { bevel });
export const TOP = 292, BOTTOM = -62, SKIN = 46;
