// Geometry, drawn from the side view in the 1979 Rhodes service manual (figure 2-1).
// Profile points are in that drawing's pixels; one pixel is 0.46 mm. World units are 100 mm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tines, KEYS, LOW } from '../audio/engine.ts';
export { tines };

export const K = 0.0046, PITCH = 0.1384, WHITE = PITCH * 73 / 43, HALF = 5.75;
export const Y = (sy: number) => (475 - sy) * K, Z = (sx: number) => (693.5 - sx) * K;
export const slot = (i: number) => (i - 36) * PITCH;
export const STRIKE = 802, TINE_Y = 135;
export const PIVOT = { key: [565, 397], hammer: [985, 278], damper: [1180, 266] } as const;
export const REST = -0.053, DIP = 0.046, SWING = 0.3625, CLEAR = 0.062;
/** Where each tine leaves its generator and where it ends, along the drawing's axis. */
export const root = (i: number) => STRIKE - tines[i].strike / 0.46;
export const tip = (i: number) => root(i) + tines[i].L / 0.46;
const BLACK = [1, 3, 6, 8, 10];
export const isBlack = (i: number) => BLACK.includes((i + LOW) % 12);

type P = [number, number];
const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
/** Extrude a side profile across the keyboard, centred on x = 0. `at` is the drawing point placed at the origin. */
export function prof(pts: P[], width: number, o: { at?: readonly [number, number]; bevel?: number; holes?: P[][]; round?: number } = {}) {
  const at = o.at ?? [693.5, 475], f = ([x, y]: P) => new THREE.Vector2((x - at[0]) * K, (at[1] - y) * K);
  const draw = (path: THREE.Shape | THREE.Path, q: P[], r: number) => {
    const v = q.map(f), n = v.length;
    v.forEach((p, i) => {
      const a = v[(i + n - 1) % n], b = v[(i + 1) % n], ra = Math.min(r, p.distanceTo(a) / 2.05), rb = Math.min(r, p.distanceTo(b) / 2.05);
      const s = p.clone().add(a.clone().sub(p).setLength(ra)), e = p.clone().add(b.clone().sub(p).setLength(rb));
      if (i === 0) path.moveTo(s.x, s.y); else path.lineTo(s.x, s.y);
      if (r > 0) path.quadraticCurveTo(p.x, p.y, e.x, e.y);
    });
    path.closePath();
  };
  const shape = new THREE.Shape(); draw(shape, pts, (o.round ?? 0) * K);
  for (const h of o.holes ?? []) { const p = new THREE.Path(); draw(p, h, 2 * K); shape.holes.push(p); }
  const b = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(width - 2 * b) / 2); g.applyMatrix4(M); return g;
}
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const rod = (r: number, h: number, seg = 14, r2 = r) => new THREE.CylinderGeometry(r, r2, h, seg);
export const merge = (g: THREE.BufferGeometry[]) => { const q = g.map(x => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); return y; }); return mergeGeometries(q)!; };

export const hammer = () => prof([[749, 236], [775, 236], [783, 298], [806, 304], [945, 256], [985, 252], [1003, 266], [1003, 288], [985, 300], [950, 309], [905, 316], [860, 328], [806, 338], [776, 334], [754, 318], [749, 280]], 0.088, {
  at: PIVOT.hammer, bevel: 0.006, round: 5, holes: [
    [[755, 243], [770, 243], [772, 262], [755, 262]], [[755, 268], [773, 268], [776, 292], [756, 292]], [[758, 299], [778, 301], [800, 311], [800, 329], [779, 327], [761, 314]],
    [[808, 311], [836, 302], [836, 325], [808, 330]], [[843, 299], [871, 289], [871, 318], [843, 324]], [[878, 287], [906, 277], [906, 309], [878, 316]], [[913, 274], [943, 264], [943, 303], [913, 308]]],
});
export const hammerTip = () => prof([[751, 216], [774, 219], [774, 237], [751, 237]], 0.092, { at: PIVOT.hammer, bevel: 0.006 });
export const flange = () => merge([prof([[965, 254], [1030, 254], [1036, 262], [1036, 288], [1000, 288], [992, 268], [965, 268]], 0.03, { bevel: 0.004 }).translate(0.052, 0, 0), prof([[1005, 256], [1036, 256], [1036, 290], [1005, 290]], PITCH * 0.98)]);
export const damperArm = () => {
  const top: P[] = [[1186, 262], [1120, 236], [1040, 206], [955, 186], [880, 166], [848, 158], [818, 155]], low = top.map(([x, y]) => [x - 1, y + 3] as P).reverse();
  return prof([...top, ...low], 1, { at: PIVOT.damper });
};
export const damperFelt = () => prof([[819, 139], [847, 139], [848, 157], [818, 155]], 1, { at: PIVOT.damper, bevel: 0.006 });
export const actionRail: P[] = [[998, 291], [1036, 291], [1040, 338], [1074, 338], [1160, 268], [1178, 262], [1202, 276], [1196, 287], [1174, 281], [1084, 352], [1084, 446], [1072, 446], [1072, 412], [1006, 412], [1016, 330], [998, 300]];
export const releaseBar: P[] = [[985, 184], [990, 183], [1105, 206], [1116, 186], [1128, 206], [1204, 208], [1212, 194], [1217, 194], [1217, 232], [1258, 240], [1258, 180], [1264, 180], [1264, 246], [1212, 238], [1204, 214], [1110, 214], [985, 190]];
export const support: P[] = [[533, 166], [1178, 166], [1178, 446], [1084, 446], [1084, 352], [1036, 300], [1000, 440], [975, 440], [975, 318], [735, 318], [735, 205], [650, 205], [650, 330], [533, 330]];

export function pedestal() {
  const at = PIVOT.key;
  return { block: prof([[918, 322], [988, 322], [988, 345], [918, 345]], 0.1, { at, bevel: 0.004 }), felt: prof([[916, 317], [990, 319], [990, 323], [916, 322]], 0.104, { at }) };
}
/** Plan of a white key, relative to its slot: the wide front, then the waist between its black neighbours. */
export function plan(i: number) {
  let w = 0; for (let k = 0; k < i; k++) if (!isBlack(k)) w++;
  const x0 = slot(i), left = -21.5 * WHITE + w * WHITE + 0.005 - x0, right = left + WHITE - 0.01, gap = 0.064;
  return { left, right, nl: i > 0 && isBlack(i - 1) ? Math.max(left, slot(i - 1) + gap - x0) : left, nr: i < KEYS - 1 && isBlack(i + 1) ? Math.min(right, slot(i + 1) - gap - x0) : right };
}
/** Front guide pin: under the middle of a white cap, further back on a black key. */
export const pin = (i: number): P => { const p = plan(i); return isBlack(i) ? [0, 232] : [(p.left + p.right) / 2, 170]; };
/** The wooden key under each cap. Whites are as wide as their cap, then crank across to line up with their hammer. */
export function keyBody(i: number) {
  const at = PIVOT.key, half = 0.05, black = isBlack(i), e = 0.004, { left, right, nl, nr } = plan(i), top = black ? 338 : 342.6;
  const p: P[] = black ? [[-half, 214], [half, 214], [half, 988], [-half, 988]] : [[left + e, 109.4], [right - e, 109.4], [right - e, 203], [nr - e, 203], [nr - e, 438], [half, 520], [half, 988], [-half, 988], [-half, 520], [nl + e, 438], [nl + e, 203], [left + e, 203]];
  const s = new THREE.Shape(); p.forEach(([x, sx], k) => k ? s.lineTo(x, (sx - at[0]) * K) : s.moveTo(x, (sx - at[0]) * K)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: (391 - top) * K, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, (at[1] - 391) * K, 0);
}
/** Key tops, cut to clear their neighbours. */
export function keyTop(i: number) {
  const at = PIVOT.key, z = (sx: number) => (at[0] - sx) * K, top = (at[1] - 334) * K;
  if (isBlack(i)) {
    const w = 0.062, h = 0.118, g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const up = p.getY(v) > 0, front = p.getZ(v) > 0; p.setXYZ(v, Math.sign(p.getX(v)) * (up ? w * 0.78 : w) * 0.88, up ? top + h : top - 0.02, front ? z(up ? 226 : 212) : z(438)); }
    g.computeVertexNormals(); return bevelBox(g);
  }
  const { left, right, nl, nr } = plan(i);
  const s = new THREE.Shape(), r = 0.014, f = -z(104), b = -z(438), n = -z(206);
  s.moveTo(left, f + r); s.quadraticCurveTo(left, f, left + r, f); s.lineTo(right - r, f); s.quadraticCurveTo(right, f, right, f + r); s.lineTo(right, n); if (nr < right) s.lineTo(nr, n); s.lineTo(nr, b); s.lineTo(nl, b); if (nl > left) s.lineTo(nl, n); s.lineTo(left, n); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelOffset: -0.005, bevelSegments: 2, curveSegments: 3 });
  g.rotateX(-Math.PI / 2).translate(0, top - 0.04, 0);
  const front = box(WHITE - 0.014, 0.17, 0.02, (left + right) / 2, top - 0.1, z(107));
  return merge([g, front]);
}
function bevelBox(g: THREE.BufferGeometry) { // soften the top edges of a sharp with a second, slightly smaller cap
  const a = g.toNonIndexed(), c = a.clone(), p = c.attributes.position; a.computeVertexNormals(); const bb = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute), m = bb.getCenter(new THREE.Vector3());
  for (let v = 0; v < p.count; v++) if (p.getY(v) > m.y) { p.setX(v, p.getX(v) * 0.8); p.setZ(v, m.z + (p.getZ(v) - m.z) * 0.985); p.setY(v, p.getY(v) + 0.007); }
  c.computeVertexNormals(); return merge([a, c]);
}

/** Loft a rectangle through stations: position, width, height, twist. */
function loft(st: { p: [number, number, number]; w: number; h: number; a: number }[]) {
  const pos: number[] = [], ring = st.map(({ p, w, h, a }) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([u, v]) => { const x = u * w / 2, y = v * h / 2, c = Math.cos(a), s = Math.sin(a); return [p[0] + x * c - y * s, p[1] + x * s + y * c, p[2]]; }));
  const q = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; q(ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j]); }
  const e = ring[ring.length - 1]; q(ring[0][3], ring[0][2], ring[0][1], ring[0][0]); q(e[0], e[1], e[2], e[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** Tone bar lengths step down in groups, like the factory's stamped blanks. */
export const barEnd = (i: number) => root(i) + [[8, 345], [16, 322], [24, 290], [32, 258], [41, 222], [50, 186], [59, 152], [73, 118]].find(g => i < g[0])![1];
export const barStart = (i: number) => root(i) - 118;
export function toneBar(i: number) {
  const r = root(i), e = barEnd(i), y = Y(79), st = [{ p: [0, y, Z(r - 118)], w: 0.1, h: 0.026, a: 0 }, { p: [0, y, Z(r + 2)], w: 0.1, h: 0.026, a: 0 }] as Parameters<typeof loft>[0];
  const high = i >= 59, end = high ? 0 : Math.PI / 2;
  for (let k = 1; k <= 7; k++) { const t = k / 7, s = t * t * (3 - 2 * t); st.push({ p: [0, y - s * 0.008, Z(r + 2 + 34 * t)], w: 0.1 + 0.022 * s, h: 0.026, a: end * s }); }
  for (let k = 1; k <= 6; k++) st.push({ p: [0, y - 0.008, Z(r + 36 + (e - r - 36) * k / 6)], w: 0.122, h: 0.026, a: end });
  return loft(st);
}
/** A rail that follows a curve across the harp. */
export function sweep(z: (x: number) => number, x0: number, x1: number, front: number, back: number, top: number, low: number, n = 48) {
  const st = Array.from({ length: n + 1 }, (_, k) => { const x = x0 + (x1 - x0) * k / n; return { x, a: Z(z(x) + front), b: Z(z(x) + back) }; });
  const pos: number[] = [], q = (...v: number[][]) => { const [a, b, c, d] = v; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }, t = Y(top), l = Y(low);
  for (let k = 0; k < n; k++) {
    const p = st[k], s = st[k + 1];
    q([p.x, t, p.a], [s.x, t, s.a], [s.x, t, s.b], [p.x, t, p.b]); q([p.x, l, p.b], [s.x, l, s.b], [s.x, l, s.a], [p.x, l, p.a]);
    q([p.x, l, p.a], [s.x, l, s.a], [s.x, t, s.a], [p.x, t, p.a]); q([p.x, t, p.b], [s.x, t, s.b], [s.x, l, s.b], [p.x, l, p.b]);
  }
  const a = st[0], b = st[n]; q([a.x, l, a.b], [a.x, l, a.a], [a.x, t, a.a], [a.x, t, a.b]); q([b.x, l, b.a], [b.x, l, b.b], [b.x, t, b.b], [b.x, t, b.a]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
export const keyAt = (x: number) => Math.min(KEYS - 1, Math.max(0, x / PITCH + 36));
export const smooth = (f: (i: number) => number) => (x: number) => { const k = keyAt(x), i = Math.min(KEYS - 2, Math.floor(k)); return f(i) + (f(i + 1) - f(i)) * (k - i); };

export function coil(turns: number, r: number, len: number, wire: number, seg = 9, tube = 4) {
  class Helix extends THREE.Curve<THREE.Vector3> { getPoint(t: number, o = new THREE.Vector3()) { const a = t * turns * Math.PI * 2; return o.set(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * len); } }
  return new THREE.TubeGeometry(new Helix(), turns * seg, wire, tube);
}
/** One pickup, pole tip at the origin, body running back along -z. */
export function pickup() {
  const pole = new THREE.CylinderGeometry(0.03, 0.03, 0.05, 16).rotateX(Math.PI / 2), p = pole.attributes.position;
  for (let v = 0; v < p.count; v++) if (p.getZ(v) > 0) p.setY(v, p.getY(v) * 0.16); // the chisel edge
  pole.computeVertexNormals(); pole.translate(0, 0, -0.025);
  const disc = (z: number) => new THREE.CylinderGeometry(0.063, 0.063, 0.014, 22).rotateX(Math.PI / 2).translate(0, 0, z);
  return {
    pole, bobbin: merge([disc(-0.052), disc(-0.186), box(0.05, 0.036, 0.09, 0, 0, -0.232)]),
    winding: new THREE.CylinderGeometry(0.052, 0.052, 0.122, 22).rotateX(Math.PI / 2).translate(0, 0, -0.119),
    arm: merge([box(0.05, 0.012, 0.46, 0, 0.024, -0.5), rod(0.034, 0.022, 12).translate(0, 0.036, -0.62), rod(0.007, 0.05, 6).translate(0.024, 0.05, -0.19), rod(0.007, 0.05, 6).translate(-0.024, 0.05, -0.19)]),
  };
}

/** Key bed: front rail with its felts, balance rail, back rail. */
export const bed: P[] = [[108, 393.2], [252, 393.2], [262, 420], [530, 420], [530, 402], [652, 404], [652, 420], [992, 420], [992, 447], [108, 447]];
export const nameRail: P[] = [[474, 300], [482, 240], [500, 232], [514, 236], [514, 304]], nameFelt: P[] = [[470, 298], [474, 298], [474, 306], [470, 306]], frontRail: P[] = [[57, 352], [66, 340], [98, 340], [98, 447], [57, 475]], cheek: P[] = [[96, 349], [500, 262], [500, 446], [96, 446]];
/** The parts that keys move past, for tools/collide.ts. */
export const fixtures = () => ({ 'key bed': prof(bed, 10.12), 'name rail': prof(nameRail, 10.24), 'name rail felt': prof(nameFelt, 10.2), 'front rail': prof(frontRail, 11), 'cheek blocks': merge([-1, 1].map(s => prof(cheek, 0.46).translate(s * (HALF - 0.44), 0, 0))) });
