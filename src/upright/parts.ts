// Where things are in the upright piano, in the millimetres of ../string/parts.ts: x along the keys, y up from the keybed, z towards the player, white keys level at 50 and ending at 554.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { KEYS, LOW, strings } from '../string/engine.ts'; import { model } from './model.ts'; import type { Treadle } from '../scene/shoe.ts';
/** World units per millimetre. */
export const K = 0.0058, Y = (y: number) => (y - 60) * K, Z = (z: number) => (z - 270) * K, X = (x: number) => x * K, FLOOR = -706, FRONT = 554, DAMPED = 68, /** The notes whose strings are wrapped with copper. */ WRAPPED = 21;
export type P = readonly [number, number];
export const isBlack = (i: number) => [1, 3, 6, 8, 10].includes((i + LOW) % 12);
/** The keys lie as wide apart as on the grand, but their hammers stand closer together, in four banks. */
export const lane = (i: number) => model().lanes[i], slot = (i: number) => X(lane(i));
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l.every(g => g.index) ? l : l.map(g => g.index ? g.toNonIndexed() : g))!;
/** A straight round bar between two points in millimetres. */
export function bar(a: readonly number[], b: readonly number[], r: number, n = 8) { const p = new THREE.Vector3(X(a[0]), Y(a[1]), Z(a[2])), d = new THREE.Vector3(X(b[0]), Y(b[1]), Z(b[2])).sub(p); return new THREE.CylinderGeometry(r * K, r * K, d.length(), n).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(p.x, p.y, p.z); }
/** A block given by its middle and its size. */
export const block = (at: readonly number[], size: readonly number[]) => new THREE.BoxGeometry(size[0] * K, size[1] * K, size[2] * K).translate(X(at[0]), Y(at[1]), Z(at[2]));

export const count = (i: number) => model().strings[i].length, thick = (i: number) => model().strings[i][0][3], SPACE = 3.19;
const mid = (i: number) => { const w = model().strings[i]; return w.reduce((s, q) => s + q[1][0], 0) / w.length; };
/** Down to where a string can reach: an upright is lower than a grand is long, so its long strings are shorter and heavier. */
const LOWEST = -560, STAND = [336, 136.1];
/** How far a string goes sideways for each mm down: the wrapped ones cross over the others. */
const lean = (i: number) => i < WRAPPED ? 0.6 - 0.006 * i : -0.13 + 0.13 * (i - WRAPPED) / (KEYS - WRAPPED);
/** Ends of string i: under the bar over the hammers, and on its bridge. Below the keys all of it is behind the case. */
export const near = (i: number) => [mid(i), STAND[0], STAND[1]] as const;
export const far = (i: number) => { const L = strings[i].L * 1000, most = (STAND[0] - LOWEST) * Math.hypot(1, lean(i)) * (i < WRAPPED ? 1 : 1.02 - 0.0045 * (i - WRAPPED)), l = (L ** -5 + most ** -5) ** -0.2, down = l / Math.hypot(1, lean(i)); return [mid(i) + lean(i) * down, STAND[0] - down, STAND[1] + (i < WRAPPED ? 7 * Math.min(1, down / 150) : 0)] as const; };
/** What string i ends on, cut out for the view of one string: a bit of bridge, of the soundboard, and the wire going on over it. */
export const bridge = (i: number) => { const f = far(i); return [block([f[0], f[1] - 8, f[2] - 17], [44, 20, 31]), block([f[0], f[1] - 36, f[2] - 36.5], [44, 96, 8]), bar(f, [f[0] + lean(i) * 34, f[1] - 34, f[2] - 3], 0.7)]; };
/** A pedal, from its hinge behind the board to the round end under the foot. */
export function pedal() {
  const s = new THREE.Shape([[0, -6], [40, -8], [74, -2], [98, -1], [114, -6], [112, -13], [96, -10], [74, -11], [40, -17], [0, -13]].map(([z, y]) => new THREE.Vector2(-z * K, y * K))), g = new THREE.ExtrudeGeometry(s, { depth: 17 * K, bevelSize: K, bevelThickness: K, bevelSegments: 2 }).translate(0, 0, -8.5 * K).rotateY(Math.PI / 2);
  return merge([g, new THREE.SphereGeometry(1, 20, 12).scale(22 * K, 6 * K, 38 * K).translate(0, -4.4 * K, 88 * K)]);
}
/** The one that lifts the dampers, for the piano and for the foot on it. */
export const TREADLE: Treadle = { geo: pedal, at: [X(58), Y(FLOOR + 70), Z(204)], turn: p => p * 0.1 };
