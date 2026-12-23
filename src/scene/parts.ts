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
export const root = (i: number) => STRIKE - Math.max(14, tines[i].strike / 0.46); // the hammer tip needs that much room beside the block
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
/** Cut on the slant, so its face lies flat against the tine when the hammer is up. */
export const hammerTip = () => prof([[753, 215.3], [775, 207], [775, 237], [751, 237]], 0.092, { at: PIVOT.hammer, bevel: 0.006 });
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

/** Loft a flat bar with softened edges through stations: height above the case floor, position along the harp, twist. */
function loft(st: { y: number; z: number; a: number }[], w: number, h: number, r: number) {
  const edge: P[] = []; for (const [cx, cy, from] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let k = 0; k <= 3; k++) { const t = (from + k * 30) * Math.PI / 180; edge.push([cx * (w / 2 - r) + r * Math.cos(t), cy * (h / 2 - r) + r * Math.sin(t)]); }
  const n = edge.length, pos: number[] = [], idx: number[] = [];
  for (const { y, z, a } of st) for (const [u, v] of edge) pos.push(u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), z);
  for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, p = i * n; idx.push(p + j, p + k, p + n + k, p + j, p + n + k, p + n + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  const cap = (at: number, flip: boolean) => { const c = new THREE.BufferGeometry(), q: number[] = [], v = (j: number) => pos.slice((at * n + j) * 3, (at * n + j) * 3 + 3); for (let j = 1; j + 1 < n; j++) q.push(...v(0), ...v(flip ? j + 1 : j), ...v(flip ? j : j + 1)); c.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); c.computeVertexNormals(); return c; };
  return merge([g, cap(0, true), cap(st.length - 1, false)]);
}
/** Tone bars, as long as tools/scale.ts found them to be. They start behind the root, over the rail. */
export const barStart = (i: number) => root(i) - 118, barEnd = (i: number) => root(i) + tines[i].front / 0.46;
/** Up to B above middle C the bar turns to stand on edge. Higher up it stays flat. */
export const twisted = (i: number) => i < 47;
const BAR_Y = 79.7, THICK = 3.4 / 0.46, UNDER = BAR_Y + THICK / 2, OVER = BAR_Y - THICK / 2;
export const MOUNTS = [-104, -44] as const, RAIL_TOP = 105;
/** Length of a mounting spring at rest, world units. */
export const COIL = (RAIL_TOP - UNDER) * K, COIL_Y = (RAIL_TOP + UNDER) / 2;
export function toneBar(i: number) {
  const r = root(i), e = barEnd(i), y = Y(BAR_Y), st: Parameters<typeof loft>[0] = [{ y, z: Z(barStart(i)), a: 0 }]; for (let k = 1; k <= 8; k++) st.push({ y, z: Z(barStart(i) + 118 * k / 8), a: 0 });
  if (twisted(i)) for (let k = 1; k <= 14; k++) { const t = k / 14; st.push({ y, z: Z(r + 27 * t), a: t * t * (3 - 2 * t) * Math.PI / 2 }); }
  const from = twisted(i) ? r + 27 : r; for (let k = 1; k <= 10; k++) st.push({ y, z: Z(from + (e - from) * k / 10), a: twisted(i) ? Math.PI / 2 : 0 });
  return loft(st, 0.111, THICK * K, 0.008);
}
/** The block that holds the tine, bolted up against the bar: the joint of the tuning fork. */
export function generator(i: number) {
  const r = root(i), foot = 146 - 7 * Math.min(1, Math.max(0, (i - 44) / 20)), w = 0.082; // shorter in the treble, where the hammer lands right beside it
  return {
    block: merge([prof([[r - 23, UNDER], [r, UNDER], [r, foot], [r - 23, foot]], w, { bevel: 0.008, round: 5 }), new THREE.CylinderGeometry(0.0165, 0.0165, 0.012, 18).rotateX(Math.PI / 2).translate(0, Y(TINE_Y), Z(r))]),
    // The wire is thickest where it leaves the block and thins over the first few millimetres.
    wire: rod(0.0155, 0.075, 16, 0.0107).rotateX(Math.PI / 2).translate(0, Y(TINE_Y), Z(r) - 0.0375),
    bolt: merge([rod(0.047, 0.008, 24).translate(0, Y(OVER) + 0.004, Z(r - 11.5)), rod(0.037, 0.03, 6).translate(0, Y(OVER) + 0.021, Z(r - 11.5)), rod(0.03, 0.006, 20, 0.036).translate(0, Y(OVER) + 0.038, Z(r - 11.5))]),
  };
}
/** Rubber grommets on top of the bar and the screws that hold them down onto the springs. */
export const grommets = (i: number) => ({
  rubber: merge(MOUNTS.map(m => new THREE.SphereGeometry(0.052, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, Y(OVER), Z(root(i) + m)))),
  screw: merge(MOUNTS.flatMap(m => [rod(0.024, 0.012, 18, 0.028).translate(0, Y(OVER) + 0.034, Z(root(i) + m)), box(0.04, 0.004, 0.005, 0, Y(OVER) + 0.041, Z(root(i) + m))])),
});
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
