// Geometry, drawn from the side view in the 1979 Rhodes service manual (figure 2-1).
// Profile points are in that drawing's pixels; one pixel is 0.46 mm. World units are 100 mm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'; import type { Treadle } from './shoe.ts';
import { tines, KEYS, LOW } from '../audio/engine.ts'; import { NUDGE, sharpTop, whiteFront, whiteTop, type Plan } from './keytop.ts';
export { tines };

export const K = 0.0046, PITCH = 0.1384, WHITE = PITCH * 73 / 43, HALF = 5.75;
export const Y = (sy: number) => (475 - sy) * K, Z = (sx: number) => (693.5 - sx) * K;
/** Tines, hammers and the backs of the keys are evenly spaced. What you play is not: see `keyX`. */
export const slot = (i: number) => (i - 36) * PITCH;
export const STRIKE = 802, TINE_Y = 135;
/** The key turns where it sits on the balance pin's felt, the hammer on its axle, the damper where its spring arm leaves the clamp. */
export const PIVOT = { key: [565, 391], hammer: [967.5, 278], damper: [1172, 260] } as const;
export const REST = -0.053, DIP = 0.046, SWING = 0.4262, CLEAR = 0.062, TILT = 0.08;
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

const CAM: P[] = [[890, 310], [902, 311], [914, 313.7], [922, 314.5], [932, 312.6], [987.5, 294]];
export const hammer = () => prof([[749, 238], [774, 240], [780, 264], [789, 299], [797, 305], [806, 306], [885, 278], [962.5, 251], [975, 251], [986, 257.5], [980, 276], ...[...CAM].reverse(), [806, 335], [766, 330], [757, 326], [752, 318], [748, 263], [745.5, 258]], 0.088, {
  at: PIVOT.hammer, bevel: 0.006, round: 4, holes: [
    [[754, 245], [768.5, 246], [773, 265], [754, 264]], [[754.5, 270], [774, 271], [779, 291], [756.5, 291]], [[757, 297], [780.5, 297], [787, 307], [798, 312], [787, 326], [768, 324.5], [759, 317]],
    [[805, 313], [830, 305], [834, 320.5], [807, 328.5], [796, 326.5]], [[837, 302.5], [860, 294.5], [865, 311.5], [841, 318.5]], [[867, 292], [891, 283.5], [897, 304], [889, 304.5], [872, 309.5]], [[898, 281], [928, 270.5], [934, 288], [905, 304]]],
});
/** Drawn at the top of its swing, where its face lies flat against the tine, then turned back down to rest. */
const down = ([x, y]: P): P => { const a = SWING, u = x - PIVOT.hammer[0], v = y - PIVOT.hammer[1]; return [PIVOT.hammer[0] + u * Math.cos(a) + v * Math.sin(a), PIVOT.hammer[1] + v * Math.cos(a) - u * Math.sin(a)]; };
export const hammerTip = () => prof([down([791.5, 137.45]), down([812.5, 137.45]), [774.5, 240.4], [748.5, 238.4]], 0.09, { at: PIVOT.hammer, bevel: 0.006 });
const side: P[] = [[960, 270], [975, 268.7], [988.7, 258], [996, 255.5], [1025, 255], [1032.5, 258], [1033.6, 287.4], [960, 286]];
/** Moulded in strips of twelve: two cheeks and an axle for each hammer. */
export const flange = () => merge([...[-1, 1].map(s => prof(side, 0.015, { bevel: 0.002, round: 3 }).translate(s * 0.0545, 0, 0)), prof([[1004, 256.5], [1025, 256.5], [1031, 259], [1033.6, 287.4], [1004, 287.4]], PITCH * 0.985), rod(0.0115, 0.13, 12).rotateZ(Math.PI / 2).translate(0, Y(PIVOT.hammer[1]), Z(PIVOT.hammer[0]))]);
/** One finger of the damper module, a strip of springy aluminium. The module's band is clamped to the action rail. */
const lay: P[] = [[1174, 259.4], [1165, 254.6], [1112, 229], [1030, 203], [950, 185], [880, 166], [848, 157], [818, 154]];
export const damperArm = () => prof([...lay, ...lay.map(([x, y]) => [x - 0.6, y + 3] as P).reverse()], 1, { at: PIVOT.damper });
export const damperFelt = () => prof([[818, 137.5], [848, 137.5], [848, 157], [818, 154]], 1, { at: PIVOT.damper, bevel: 0.006 });
export const damperBand: P[] = [[1166.2, 254.6], [1193.2, 269], [1191.4, 272.5], [1164.4, 258.1]];
const round = (cx: number, cy: number, r: number, n = 14): P[] => Array.from({ length: n }, (_, k) => [cx + r * Math.cos(k / n * Math.PI * 2), cy + r * Math.sin(k / n * Math.PI * 2)]);
/** The action rail's section: ledge and lip for the hammer flange, a boxed foot that straddles the key frame, an arm up to the damper seat with a boss for the harp support's screw. */
export const actionRail: P[] = [[1002.5, 287.5], [1033.7, 287.5], [1034, 275], [1038, 275], [1037, 290], [1031.5, 338.5], [1072.5, 338.5], [1105, 314.5], [1109, 297], [1114, 289], [1123, 286], [1138.5, 292.5], [1163.5, 275], [1160, 264], [1164.5, 257.9], [1191.4, 272.2], [1197.5, 269], [1203.7, 272.5], [1192.5, 286], [1175, 277.5], [1077, 343], [1077, 440], [1100, 441], [1104.5, 446], [1070.5, 446], [1070.5, 420], [997.5, 420], [997.5, 416], [1007.5, 413.5], [1028.5, 297], [1024, 294], [1002.5, 293]];
export const actionHoles: P[][] = [[[1027.5, 348], [1070, 348], [1070, 414.5], [1017, 414.5]], round(1120, 298, 5.2)];
export const ROD = [1122, 203, 8] as const;
/** Damper release bar: felt lip over the arms, a boss that turns on its pivot pin, and the tray the pedal's push rod lifts. */
export const releaseBar: P[] = [[987.5, 185], [1100, 206], [1105, 203], [1111, 187], [1132, 187], [1138, 209], [1203.7, 208.7], [1208.7, 196], [1214.5, 196], [1215.5, 228.7], [1232.5, 235.5], [1258, 235.5], [1258.7, 190.5], [1245.5, 190], [1245.5, 183.5], [1264, 182.8], [1265, 243.7], [1240, 243.7], [1210, 235], [1203.7, 217.5], [1117.5, 218], [986.5, 191]];
export const releaseHole = [round(ROD[0], ROD[1], ROD[2] + 0.3, 20)], releaseFelt: P[] = [[987, 191.2], [1030, 200], [1030, 202.8], [987, 193.1]];
/** Harp support: a heavy extrusion that runs front to back. Section across the keyboard, x in world units. `[533, 1178]` long. */
export const support = (inner: number, out: number) => { const w = inner + out * 0.035, e = inner + out * 0.32; return run([[inner, 165], [inner, 446], [e, 446], [e, 440], [w, 440], [w, 246], [inner + out * 0.06, 246], [inner + out * 0.06, 237], [w, 237], [w, 172], [e, 172], [e, 165]], 533, 1178); };
export function run(pts: P[], from: number, to: number) { const s = new THREE.Shape(); pts.forEach(([x, y], k) => k ? s.lineTo(x, Y(y)) : s.moveTo(x, Y(y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: (to - from) * K, bevelEnabled: false }).translate(0, 0, Z(to)); }

const PAD: P[] = [[917, 295.9], [924, 295.7], [935, 295.7], [945, 299.5], [989, 300.9]];
export function pedestal() {
  const at = PIVOT.key;
  return { block: prof([[918, 298.8], [924, 298.7], [934.5, 298.7], [944.5, 302.4], [988, 303.6], [988, 342.6], [918, 342.6]], 0.1, { at, bevel: 0.003 }), felt: prof([...PAD, [989, 303.6], [944.5, 302.4], [934.5, 298.7], [924, 298.7], [917, 298.8]], 0.104, { at }) };
}
/** Turn a drawing point about a pivot, as rotation.x = r would. */
const spin = ([x, y]: P, [cx, cy]: readonly [number, number], r: number): P => { const u = x - cx, v = y - cy, c = Math.cos(r), s = Math.sin(r); return [cx + u * c + v * s, cy + v * c - u * s]; };
/** How far the key's pedestal has pushed the hammer round, as a share of its swing: the smallest turn that keeps the cam out of the felt. */
const pushed = Array.from({ length: 33 }, (_, n) => {
  const rk = REST + DIP * n / 32, pts = CAM.slice(0, -1).flatMap((a, k) => Array.from({ length: 12 }, (_, j) => [a[0] + (CAM[k + 1][0] - a[0]) * j / 12, a[1] + (CAM[k + 1][1] - a[1]) * j / 12] as P));
  const sunk = (h: number) => pts.some(q => { const [x, y] = spin(spin(q, PIVOT.hammer, -SWING * h), PIVOT.key, -rk), k = PAD.findIndex((p, j) => j < PAD.length - 1 && x >= p[0] && x <= PAD[j + 1][0]); return k >= 0 && y > PAD[k][1] + (PAD[k + 1][1] - PAD[k][1]) * (x - PAD[k][0]) / (PAD[k + 1][0] - PAD[k][0]); });
  let a = 0, b = 1; if (!sunk(0)) return 0; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (sunk(m)) a = m; else b = m; } return b;
});
export const lift = (press: number) => { const k = Math.min(1, Math.max(0, press)) * 32, i = Math.min(31, Math.floor(k)); return pushed[i] + (pushed[i + 1] - pushed[i]) * (k - i); };
/** Middle of the part of key i that you play, when the first white begins at `from`: the whites share the front evenly, the blacks sit where every piano has them. */
export const played = (i: number, from: number, white: number) => { let w = 0; for (let k = 0; k < i; k++) if (!isBlack(k)) w++; return from + white * (w + (isBlack(i) ? NUDGE[(i + LOW) % 12] / 23.56 : 0.5)); };
/** The outline of key i between its neighbours, from its own `at`. `room` is how far the whites keep from the middle of a black key. */
export function outline(i: number, x: (i: number) => number, white: number, at: number, room: number, half: number): Plan {
  const m = x(i) - at; if (isBlack(i)) return { left: m - half, right: m + half, nl: m - half, nr: m + half };
  const left = m - white / 2 + 0.005, right = m + white / 2 - 0.005; return { left, right, nl: i > 0 && isBlack(i - 1) ? x(i - 1) + room - at : left, nr: i < KEYS - 1 && isBlack(i + 1) ? x(i + 1) - room - at : right };
}
export const keyX = (i: number) => played(i, -21.5 * WHITE, WHITE);
/** Plan of a key, relative to its slot. A black key's is that of its wooden stick. */
export const plan = (i: number) => outline(i, keyX, WHITE, slot(i), 0.064, 0.05);
/** Front guide pin: under the middle of the cap, further back on a black key. */
export const pin = (i: number): P => [keyX(i) - slot(i), isBlack(i) ? 232 : 170];
/** The wooden key under each cap. Whites are as wide as their cap. Behind it all of them crank across to line up with their hammer. */
export function keyBody(i: number) {
  const half = 0.05, black = isBlack(i), e = 0.004, { left, right, nl, nr } = plan(i), top = black ? 338 : 342.6;
  const p: P[] = black ? [[left, 214], [right, 214], [right, 438], [half, 520], [half, 988], [-half, 988], [-half, 520], [left, 438]] : [[left + e, 109.4], [right - e, 109.4], [right - e, 203], [nr - e, 203], [nr - e, 438], [half, 520], [half, 988], [-half, 988], [-half, 520], [nl + e, 438], [nl + e, 203], [left + e, 203]];
  return board(p, top, 391);
}
/** A plan of [x, drawing x] points, thick from one drawing height to another, relative to the key's pivot. */
function board(p: P[], top: number, low: number) {
  const at = PIVOT.key, s = new THREE.Shape(); p.forEach(([x, sx], k) => k ? s.lineTo(x, (sx - at[0]) * K) : s.moveTo(x, (sx - at[0]) * K)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: (low - top) * K, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, (at[1] - low) * K, 0);
}
/** The same key cut open down the middle at both pins: the mortises, their bushing cloth, and the tight hole at the foot that the key rocks on. */
export function cutKey(i: number) {
  const half = 0.05, black = isBlack(i), e = 0.004, { left, right, nl, nr } = plan(i), top = black ? 338 : 342.6, d = 0.0245, [px, pz] = pin(i), T = 575, B = 555;
  const bite = (edge: number, x: number, a: number, s: number, t: number, b: number): P[] => [[edge, a], [x, a], [x, s], [x - d, s], [x - d, t], [x, t], [x, b], [edge, b]], mid = bite(half, 0, 537, B, T, 593);
  const front: P[] = black ? [[left, 214], [right, 214], ...bite(right, px, pz - 11, pz - 6, pz + 6, pz + 13), [right, 438], [half, 520]] : [[left + e, 109.4], [right - e, 109.4], ...bite(right - e, px, pz - 15, pz - 6, pz + 6, pz + 15), [right - e, 203], [nr - e, 203], [nr - e, 438], [half, 520]], back: P[] = black ? [[-half, 520], [left, 438]] : [[-half, 520], [nl + e, 438], [nl + e, 203], [left + e, 203]];
  const r = PIN + 0.001, arc = Array.from({ length: 13 }, (_, k) => { const a = -Math.PI / 2 - k / 12 * Math.PI; return [r * Math.cos(a), PIVOT.key[0] + r * Math.sin(a) / K] as P; }), lined = (x: number, z: number, wide: number, a: number, b: number) => box(0.006, (b - a) * K, wide * K, x - d + 0.003, (PIVOT.key[1] - (a + b) / 2) * K, (PIVOT.key[0] - z) * K);
  return {
    wood: merge([board([...front, ...mid, [half, 735], [-half, 735], ...back], top, 391), prof([[735, top], [742, top], [752, top + 14], [832, top + 14], [842, top], [988, top], [988, 391], [735, 391]], 2 * half, { at: PIVOT.key }), board([[-d, B], [0, B], ...arc, [0, T], [-d, T]], 380, 391)]),
    button: board([[-half, 531], [half, 531], ...mid, [half, 645], [-half, 645]], 329, top), cloth: merge([lined(0, 565, T - B, 329.5, 357), lined(px, pz, 12, 361, 390)]),
  };
}
export const PIN = 0.0175;
/** Key tops, cut to clear their neighbours. */
export function keyTop(i: number) {
  const at = PIVOT.key, z = (sx: number) => (at[0] - sx) * K, top = (at[1] - 334) * K, x = keyX(i) - slot(i);
  if (isBlack(i)) return sharpTop({ half: [5.45, 4.4], low: top * 100 - 2, foot: top * 100, top: top * 100 + 11.8, front: z(212) * 100, back: z(438) * 100, lean: 25, nose: 2.8, side: 1.3 }, (u, y, z) => [x + u / 100, y / 100, z / 100]);
  const p = plan(i); return merge([whiteTop(p, -z(104), -z(206), -z(438), 0.046, 0.0075).translate(0, top - 0.046, 0), whiteFront(p.left + 0.002, p.right - 0.002, top - 0.185, top - 0.015, z(107) - 0.01, z(107) + 0.01)]);
}

/** Loft a flat bar with softened edges through stations: height above the case floor, position along the harp, twist. */
function loft(st: { y: number; z: number; a: number }[], w: number, h: number, r: number) {
  const edge: P[] = []; for (const [cx, cy, from] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let k = 0; k <= 3; k++) { const t = (from + k * 30) * Math.PI / 180; edge.push([cx * (w / 2 - r) + r * Math.cos(t), cy * (h / 2 - r) + r * Math.sin(t)]); }
  const n = edge.length, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const { y, z, a } of st) edge.forEach(([u, v], j) => { const t = (-90 + Math.floor(j / 4) * 90 + j % 4 * 30) * Math.PI / 180 + a; pos.push(u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), z); nor.push(Math.cos(t), Math.sin(t), 0); });
  for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, p = i * n; idx.push(p + j, p + n + k, p + k, p + j, p + n + j, p + n + k); } // stations run away from the viewer, so this order faces out
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const cap = (at: number, flip: boolean) => { const c = new THREE.BufferGeometry(), q: number[] = [], v = (j: number) => pos.slice((at * n + j) * 3, (at * n + j) * 3 + 3); for (let j = 1; j + 1 < n; j++) q.push(...v(0), ...v(flip ? j + 1 : j), ...v(flip ? j : j + 1)); c.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); c.computeVertexNormals(); return c; };
  return merge([g, cap(0, false), cap(st.length - 1, true)]);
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
  rubber: merge(MOUNTS.map(m => new THREE.LatheGeometry([[0, 0], [0.052, 0], [0.052, 0.006], [0.047, 0.017], [0.037, 0.026], [0.02, 0.0318], [0, 0.0325]].map(([x, y]) => new THREE.Vector2(x, y)), 24).translate(0, Y(OVER), Z(root(i) + m)))),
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
  const c = new Helix(), n = turns * seg, g = new THREE.TubeGeometry(c, n, wire, tube), p = g.attributes.position, end = (k: number, flip: boolean) => { const q: number[] = [], v = (j: number) => [p.getX(k * (tube + 1) + j), p.getY(k * (tube + 1) + j), p.getZ(k * (tube + 1) + j)]; for (let j = 1; j + 1 < tube; j++) q.push(...v(0), ...v(flip ? j + 1 : j), ...v(flip ? j : j + 1)); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); e.computeVertexNormals(); return e; };
  return merge([g, end(0, false), end(n, true)]);
}
export const mountCoil = () => coil(5, 0.037, COIL - 0.0155, 0.0072, 14, 6).rotateX(Math.PI / 2), tuneCoil = () => coil(8, 0.0165, 0.075, 0.0055, 9, 5);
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
export const bed: P[] = [[108, 393.2], [252, 393.2], [262, 420], [530, 420], [530, 398.5], [652, 401], [652, 420], [1070, 420], [1070, 447], [108, 447]];
export const nameRail: P[] = [[474, 300], [482, 240], [500, 232], [514, 236], [514, 304]], nameFelt: P[] = [[469, 299], [474, 299], [474, 332], [469, 332]], frontRail: P[] = [[57, 352], [66, 340], [98, 340], [98, 447], [57, 475]], cheek: P[] = [[96, 349], [500, 262], [500, 446], [96, 446]];
/** The parts that keys move past, for tools/collide.ts. */
export const fixtures = () => ({ 'key bed': prof(bed, 10.12), 'action rail': prof(actionRail, 10.3, { holes: actionHoles }), 'release bar': prof(releaseBar, 10.3, { holes: releaseHole }), 'name rail': prof(nameRail, 10.24), 'name rail felt': prof(nameFelt, 10.2), 'front rail': prof(frontRail, 11), 'cheek blocks': merge([-1, 1].map(s => prof(cheek, 0.46).translate(s * (HALF - 0.44), 0, 0))) });
/** The pedal on its plate, and how it turns: for the piano and for the foot on it. */
export const FLOOR = -6.2, TREADLE: Treadle = { geo: () => new RoundedBoxGeometry(0.42, 0.055, 1.35, 3, 0.025).translate(0, 0, 0.6), at: [0.9, FLOOR + 0.3, 0.9], turn: p => 0.1 + p * 0.1, plate: [0.425, 1.375, FLOOR + 0.1, 0.35, 2.45] };
