// Everything around the action: moulded lid, control panel, amplifier and speakers, legs and pedal. Shapes and proportions
// follow photographs of 200 series pianos; the outside dimensions (40 by 18 9/16 by 7 1/8 inches, 33 high) are from the service manual.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HALF, K, Y, Z, across, block, box, capped, merge, prof, rod } from './parts.ts';
import type { P } from './linkage.ts'; import type { Treadle } from '../shoe.ts';

/** Where the lid's front leans back, from the keys up to its shoulder. The panel, the grilles and the speakers lie along it. */
const LOW: P = [714, 672], SHOULDER: P = [784, 512];
export const LEAN = Math.atan2(SHOULDER[0] - LOW[0], LOW[1] - SHOULDER[1]), FACE = Math.hypot(SHOULDER[0] - LOW[0], LOW[1] - SHOULDER[1]) * K;
/** A point on the lid's front: across, up the slope as a share of it, and out from it in world units. */
export const onFace = (x: number, t: number, out = 0) => new THREE.Vector3(x, Y(LOW[1] + (SHOULDER[1] - LOW[1]) * t) + out * Math.sin(LEAN), Z(LOW[0] + (SHOULDER[0] - LOW[0]) * t) + out * Math.cos(LEAN));
const RECESS = 2.62, DEEP = 13, R = 0.36;

/** Rounded outline of the lid from behind the keys, over the top and down the back, with a normal at each step. */
const outline = (() => {
  const c: [P, number][] = [[[702, 700], 0], [LOW, 14], [SHOULDER, 46], [[900, 480], 90], [[1190, 482], 90], [[1288, 512], 52], [[1303, 779], 0]], q: P[] = [];
  c.forEach(([p, r], k) => { if (!r) { q.push(p); return; } const a = c[k - 1][0], b = c[k + 1][0], cut = (e: P): P => { const d = Math.hypot(e[0] - p[0], e[1] - p[1]), t = Math.min(r, d * 0.49) / d; return [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t]; }, s = cut(a), e = cut(b); for (let j = 0; j <= 9; j++) { const t = j / 9, u = 1 - t; q.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); } });
  const out: P[] = [q[0]]; for (let k = 1; k < q.length; k++) { const a = q[k - 1], b = q[k], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7)); for (let j = 1; j <= n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
  let s = 0; return out.map((p, k) => { const a = out[Math.max(0, k - 1)], b = out[Math.min(out.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (k) s += Math.hypot(p[0] - a[0], p[1] - a[1]); return { p, n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as P, s }; });
})();
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Control panel recess: a tray sunk into the front that runs up over the shoulder. */
const sunk = (x: number, s: number) => DEEP * ease(RECESS + 0.05, RECESS - 0.02, Math.abs(x)) * ease(40, 50, s) * ease(338, 322, s);
/** The lid as a closed 3 mm shell. */
export function lid() {
  const xs: number[] = []; for (let k = 0; k <= 12; k++) xs.push(HALF - R * (1 - Math.sin(k / 12 * Math.PI / 2))); for (const x of [4.2, 3.6, 3, RECESS + 0.05, RECESS + 0.032, RECESS + 0.015, RECESS - 0.002, RECESS - 0.02, 2.2, 1.2, 0]) xs.push(x); xs.sort((a, b) => a - b); const line = [...xs.slice(1).map(x => -x).reverse(), ...xs], m = outline.length, n = line.length;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], skin = (t: number) => { const from = pos.length / 3; for (const x of line) { const e = Math.max(0, Math.abs(x) - (HALF - R)), d = (R - Math.sqrt(Math.max(0, R * R - e * e))) / K; for (const { p, n: v, s } of outline) { const g = d + t + sunk(x, s); pos.push(x * (1 - t * K / HALF), Y(p[1] - v[1] * g), Z(p[0] - v[0] * (d * 0.16 + t + sunk(x, s)))); uv.push(x, s * K); } } return from; };
  const A = skin(0), B = skin(6); for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + m; idx.push(A + a, A + b, A + b + 1, A + a, A + b + 1, A + a + 1, B + a, B + b + 1, B + b, B + a, B + a + 1, B + b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // Ends, and the rim that joins the outside to the inside.
  const flat: number[] = [], at = (o: number, i: number, j: number) => pos.slice((o + i * m + j) * 3, (o + i * m + j) * 3 + 3), tri = (...v: number[][]) => { for (const q of v) flat.push(...q); };
  for (const [i, s] of [[0, 1], [n - 1, 0]] as const) for (const [o, w] of [[A, s], [B, 1 - s]] as const) { const pts = outline.map((_, j) => at(o, i, j)), foot = [pts[0][0], pts[m - 1][1], pts[0][2]], ring = [foot, ...pts], t = THREE.ShapeUtils.triangulateShape(ring.map(q => new THREE.Vector2(-q[2], q[1])), []); for (const [a, b, c] of t) { const u = [ring[a], ring[b], ring[c]], area = (u[1][1] - u[0][1]) * (u[2][2] - u[0][2]) - (u[1][2] - u[0][2]) * (u[2][1] - u[0][1]); tri(...(area > 0 === (w === 0) ? u : [u[0], u[2], u[1]])); } }
  const rim = (a: number[], b: number[], c: number[], d: number[]) => tri(a, b, c, a, c, d); for (let i = 0; i + 1 < n; i++) { rim(at(A, i, 0), at(B, i, 0), at(B, i + 1, 0), at(A, i + 1, 0)); rim(at(A, i, m - 1), at(A, i + 1, m - 1), at(B, i + 1, m - 1), at(B, i, m - 1)); }
  for (const [i, s] of [[0, 1], [n - 1, 0]] as const) { const f = (o: number) => [at(o, i, 0)[0], at(o, i, m - 1)[1], at(o, i, 0)[2]], a = [at(A, i, 0), f(A), at(A, i, m - 1)], b = [at(B, i, 0), f(B), at(B, i, m - 1)]; for (const k of [0, 1]) if (s) rim(a[k], a[k + 1], b[k + 1], b[k]); else rim(a[k], b[k], b[k + 1], a[k + 1]); }
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.length / 3 * 2), 2)); e.computeVertexNormals(); return merge([g, e]);
}
/** Brushed panel at the bottom of the recess. */
export const PANEL = { w: 5.02, h: 0.6, t: 0.52, out: -DEEP * K } as const, panel = () => new RoundedBoxGeometry(PANEL.w, PANEL.h, 0.03, 2, 0.008);
export const place = (o: THREE.Object3D, x: number, t: number, out = 0) => { o.position.copy(onFace(x, t, out)); o.rotation.x = -LEAN; return o; };
/** Oval speaker, 4 by 8 inches, facing +z: pressed frame, paper cone with its surround, dust cap and magnet. */
export function speaker() {
  const oval = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 44).rotateX(Math.PI / 2).scale(1.98, 1, 1);
  return {
    frame: merge([oval([[0.13, -0.25], [0.4, -0.012], [0.47, -0.012], [0.47, 0.012], [0.42, 0.012], [0.42, 0.002], [0.4, 0.002], [0.13, -0.235], [0.13, -0.25]]), rod(0.24, 0.12, 28).rotateX(Math.PI / 2).translate(0, 0, -0.31), ...[-1, 1].flatMap(a => [-1, 1].map(b => rod(0.03, 0.02, 6).rotateX(Math.PI / 2).translate(a * 0.7, b * 0.345, 0.02)))]),
    cone: oval([[0, -0.232], [0.12, -0.232], [0.39, -0.022], [0.418, -0.018], [0.418, -0.012], [0.39, -0.012], [0.375, -0.034], [0.36, -0.02], [0.34, -0.045], [0.13, -0.214], [0.12, -0.2], [0, -0.2]]), cap: new THREE.LatheGeometry([[0, 0], [0.125, 0], [0.112, 0.028], [0.08, 0.049], [0.04, 0.06], [0, 0.063]].map(([a, b]) => new THREE.Vector2(a, b)), 28).rotateX(Math.PI / 2).translate(0, 0, -0.198),
  };
}
/** The amplifier's chassis: a bent aluminium tray over the back of the keys. */
export const tray: P[] = [[708, 690], [903, 690], [903, 520], [907, 520], [907, 694], [708, 694]];
/** Transformer, board, capacitors, transistors, and the two controls on their bracket. */
export function electronics() {
  const f = Y(690), can = (x: number, sx: number, r: number, h: number) => rod(r, h, 18).translate(x, f + 0.05 + h / 2, Z(sx)), lying = (x: number, sx: number, r: number, l: number) => rod(r, l, 14).rotateZ(Math.PI / 2).translate(x, f + 0.05 + r, Z(sx)), many = Array.from({ length: 34 }, (_, k) => [-0.72 + ((k * 7) % 34) / 34 * 2.5, 772 + (Math.sin(k * 12.9898) * 43758.5 % 1 + 1) % 1 * 70] as const);
  return {
    board: box(2.7, 0.012, 0.56, 0.55, f + 0.044, Z(820)), standoff: merge([-0.72, 0.55, 1.82].flatMap(x => [772, 868].map(s => rod(0.02, 0.038, 8).translate(x, f + 0.019, Z(s))))),
    iron: merge([box(0.62, 0.46, 0.4, 2.42, f + 0.25, Z(826)), box(0.7, 0.02, 0.48, 2.42, f + 0.01, Z(826))]), coil: box(0.4, 0.34, 0.6, 2.42, f + 0.25, Z(826)),
    cans: merge([can(-0.45, 852, 0.085, 0.32), can(-0.24, 852, 0.085, 0.32), lying(0.5, 856, 0.06, 0.32), lying(0.95, 858, 0.06, 0.3)]), parts: merge([...many.filter((_, k) => k % 3 === 0).map(([x, s]) => lying(x, s, 0.016, 0.09))]), silver: merge([...many.filter((_, k) => k % 3 === 1).map(([x, s]) => can(x, s, 0.03, 0.06)), ...[1.35, 1.62].map(x => box(0.16, 0.2, 0.012, x, f + 0.15, Z(850)))]), disc: merge(many.filter((_, k) => k % 3 === 2).map(([x, s]) => new THREE.SphereGeometry(0.034, 10, 6).scale(1, 1, 0.4).translate(x, f + 0.075, Z(s)))),
    bracket: merge([across([[776, 690], [806, 690], [806, 687], [779, 687], [779, 575], [776, 575]], -2.35, -1.2)]), wires: [[0, 0xd9d4c4], [1, 0x2f6b46], [2, 0x9a2b22]].map(([k, c]) => ({ c, g: capped(new THREE.CatmullRomCurve3([[-1.9 + k * 0.05, f + 0.4, Z(790)], [-1.5, f + 0.5 + k * 0.05, Z(850)], [-1, f + 0.3, Z(880 - k * 9)], [-0.6 + k * 0.1, f + 0.12, Z(862 - k * 20)]].map(v => new THREE.Vector3(...v as [number, number, number]))), 40, 0.011, 6) })),
  };
}
/** Chrome-ringed knob on its shaft, pointing out along +z. */
export const knob = () => ({ skirt: rod(0.118, 0.05, 32, 0.105).rotateX(Math.PI / 2).translate(0, 0, 0.045), body: merge([rod(0.088, 0.1, 32, 0.094).rotateX(Math.PI / 2).translate(0, 0, 0.115), rod(0.03, 0.34, 12).rotateX(Math.PI / 2).translate(0, 0, -0.13)]), cap: rod(0.07, 0.008, 32).rotateX(Math.PI / 2).translate(0, 0, 0.168), mark: box(0.012, 0.075, 0.004, 0, 0.034, 0.1735) });
/** Black tray under everything, with the chrome line where the lid sits on it. */
export const pan = () => merge([across(block(344, 781, 349, 846), -HALF, HALF, { bevel: 0.006 }), across(block(1301, 781, 1306, 846), -HALF, HALF, { bevel: 0.006 }), ...[-1, 1].map(s => across(block(344, 781, 1306, 846), s < 0 ? -HALF : 5, s < 0 ? -5 : HALF, { bevel: 0.006 })), across(block(344, 843.2, 1306, 848), -HALF + 0.01, HALF - 0.01)]);
/** Two half-round beads along the front and both sides. Round, because the light then lies on all of their height: on a flat strip it sits only on the edge, finer than a point of the picture, and breaks up into dashes. */
export const trim = () => merge([784, 792].map(y => {
  const n = 8, tall = 1.7 * K, out = 0.013, back = Z(1306), front = Z(344), path: [number, number, number, number][] = [[-HALF, back, -1, 0], [-HALF, front, -1, 1], [HALF, front, 1, 1], [HALF, back, 1, 0]], pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const at = (k: number, i: number, [nx, nz]: number[]) => { const [x, z, ax, az] = path[k], t = (i / n - 0.5) * Math.PI, c = Math.cos(t) * out, l = Math.hypot(Math.cos(t) / out, Math.sin(t) / tall); pos.push(x + ax * c, Y(y) + Math.sin(t) * tall, z + az * c); nor.push(nx * Math.cos(t) / out / l, Math.sin(t) / tall / l, nz * Math.cos(t) / out / l); uv.push(0, 0); };
  for (const [k, to] of [[0, [-1, 0]], [1, [0, 1]], [2, [1, 0]]] as const) for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(k + a, i + b, to as unknown as number[]);
  // Its flat back against the tray, and both ends.
  const flat = (n: number[], ...v: [number, number][]) => { for (const [k, i] of v) { at(k, i, [0, 0]); nor.splice(-3, 3, ...n); } }; for (const [k, m] of [[0, [1, 0, 0]], [1, [0, 0, -1]], [2, [-1, 0, 0]]] as const) flat([...m], [k, n], [k + 1, n], [k + 1, 0], [k, n], [k + 1, 0], [k, 0]); for (let i = 1; i < n; i++) { flat([0, 0, -1], [0, 0], [0, i], [0, i + 1]); flat([0, 0, -1], [3, 0], [3, i + 1], [3, i]); }
  const g = new THREE.BufferGeometry(); for (const [name, a, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(a, w)); return g;
}));
export const FLOOR = -6.55;
/** One tapered steel leg between two points, with its collar and glide. */
export function leg(a: THREE.Vector3, b: THREE.Vector3) {
  const len = a.distanceTo(b), g = new THREE.LatheGeometry([[0, 0], [0.105, 0], [0.105, 0.04], [0.088, 0.06], [0.088, 0.12], [0.1, 0.12], [0.178, len * 0.62], [0.2, len * 0.9], [0.2, len - 0.12], [0.26, len - 0.12], [0.26, len], [0, len]].map(([x, y]) => new THREE.Vector2(x, y)), 34), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize())).setPosition(b); return g.applyMatrix4(m);
}
/** Cast pedal housing, wider at its foot, and the treadle's outline from the side. */
export const housing = () => { const g = new RoundedBoxGeometry(1, 0.86, 1.2, 4, 0.09).translate(0, 0.45, 0), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = 1 - 0.26 * p.getY(k); p.setX(k, p.getX(k) * t); p.setZ(k, p.getZ(k) * t); } g.computeVertexNormals(); return g; };
export const treadle = () => prof([[0, 0], [150, -4], [212, 8], [218, 16], [212, 17], [150, 6], [0, 10]], 0.42, { at: [0, 5], bevel: 0.012, round: 6 }).rotateY(Math.PI);
/** Where it is and how it turns, and the plate on the floor on which his heel stands: for the piano and for the foot on it. */
export const TREADLE: Treadle = { geo: treadle, at: [-0.5, FLOOR + 0.36, 0.92], turn: p => 0.02 + p * 0.13, plate: [-1.03, 0.03, FLOOR + 0.03, -0.35, 3.25] };
