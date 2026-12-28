// The iron plate of a Steinway Model D with everything bolted, pinned and woven to it, and the two bridges. Every line here was read off
// a photograph taken from straight above. Millimetres, as in parts.ts.
import * as THREE from 'three'; import { whole } from '../scene/slices.ts'; import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASS, KEYS } from './engine.ts';
import { K, SPACE, X, Y, Z, aliquot, bar, count, curve, far, hitch, inset, merge, near, onLine, plan, rod, shift, tuner, turned, type P } from './parts.ts';
import type { Finish } from './solo.ts'; import { cast, lyre, word } from './letters.ts';

export type Piece = { name: string; finish: Finish; geo: THREE.BufferGeometry };
type Spine = readonly (readonly [x: number, z: number, top: number, low: number, wide?: number])[];
const line = (pts: readonly P[]): P[] => curve(pts, pts.length * 5), at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => shift(g, X(x), Y(y), Z(z));
/** Half of what you see when a strut is cut across: a tall web with a rounded top that gets wider on the way down. Sideways as a part of the width, down from the top in millimetres. */
const WALL: P[] = [[0.3, 0], [0.4, -0.7], [0.45, -2.2], [0.47, -4.6], [0.46, -22], [0.5, -58]], SOFT: P[] = [[0.12, 0], [0.3, -1], [0.44, -3], [0.5, -6]], FLATTOP: P[] = [[0.4, 0], [0.48, -0.8], [0.5, -2]];
/** A strut cast along a line. `smooth` bends it through its points; the ends are closed. */
export function strut(spine: Spine, wide: number, smooth = true, shape = WALL): THREE.BufferGeometry {
  const pts = spine.map(p => new THREE.Vector3(p[0], p[1], p[2])), way = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = smooth ? (spine.length - 1) * 6 : spine.length - 1, ring: THREE.Vector3[][] = [], q = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n * (spine.length - 1), k = Math.min(spine.length - 2, Math.floor(u)), f = u - k, a = spine[k], b = spine[k + 1], w = ((a[4] ?? wide) + ((b[4] ?? wide) - (a[4] ?? wide)) * f), low = a[3] + (b[3] - a[3]) * f;
    if (smooth) { way.getPoint(i / n, q); way.getTangent(i / n, t); } else { q.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); const c = spine[Math.max(0, i - 1)], d = spine[Math.min(n, i + 1)]; t.set(d[0] - c[0], d[1] - c[1], 0); }
    const l = Math.hypot(t.x, t.y) || 1, sx = -t.y / l, sz = t.x / l, foot = shape[shape.length - 1][0], half = [...shape.map(([s, d]) => [s, Math.max(low + 0.2, q.z + d)] as P), [foot, low] as P];
    ring.push([...half.map(([s, y]) => new THREE.Vector3(X(q.x + sx * s * w), Y(y), Z(q.y + sz * s * w))), ...half.reverse().map(([s, y]) => new THREE.Vector3(X(q.x - sx * s * w), Y(y), Z(q.y - sz * s * w)))]);
  }
  const m = ring[0].length, pos: number[] = [], tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = ring[i][k], b = ring[i][(k + 1) % m], c = ring[i + 1][k], d = ring[i + 1][(k + 1) % m]; tri(a, b, c); tri(b, d, c); }
  for (let k = 1; k < m - 1; k++) { tri(ring[0][0], ring[0][k + 1], ring[0][k]); tri(ring[n][0], ring[n][k], ring[n][k + 1]); }
  return finish(pos, 0.75);
}
const finish = (pos: number[], crease: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const o = toCreasedNormals(g, crease); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return o; };
/** The raised lip and the soft swelling round a hole. */
const collar = (r: number, R: number) => new THREE.LatheGeometry(([[r, -38], [r, 1.6], [r + 0.8, 3.4], [r + 2.4, 4.4], [r + 4.4, 4.2], [r + 5.8, 2.6], [r + 7.4, 1.8], [r + 11, 2.2], [r + 13, 3.5], [r + 15.4, 4], [r + 18.4, 3.5], [r + 22, 2.4], [(r + 22 + R) / 2, 1.2], [R - 4, 0.3], [R, -0.8], [R, -18], [r + 6, -18], [r + 6, -38], [r, -38]] as P[]).map(([a, y]) => new THREE.Vector2(a * K, y * K)).reverse(), 40).toNonIndexed();
/** A nut on its washer with the end of the bolt standing up. */
const nut = (x: number, y: number, z: number, r = 10) => merge([at(rod(r * 1.45, 3, 18), x, y + 1.5, z), at(rod(r, r * 0.9, 6), x, y + 3 + r * 0.45, z), at(rod(r * 0.55, r * 0.7, 10, r * 0.4), x, y + 3 + r * 1.2, z)]);

/** How high the flat of the plate lies: under the plain strings, and round the tail where the wrapped ones end. */
export const FLAT = 200, TAIL_FLAT = 226, WEB = 196;
export const HOLES: readonly (readonly [number, number, number, number])[] = [[378, -390, 25, 50], [263, -506, 28, 55], [126, -777, 28, 60], [85, -984, 32, 69], [55, -1200, 33, 70], [20, -1473, 33, 71], [-3, -1660, 33, 72], [-70, -1836, 28, 55]];
const TREBLE_EDGE = line([[712, -150], [706, -262], [672, -308], [609, -345], [516, -401], [454, -457], [392, -516], [342, -581], [299, -646], [268, -711], [226, -880], [200, -1030], [186, -1120], [172, -1210], [142, -1418]]), TAIL_EDGE = line([[142, -1418], [112, -1540], [98, -1640], [81, -1756], [61, -1858], [30, -1913], [-31, -1960], [-120, -1994], [-325, -2011], [-427, -2001], [-543, -1981], [-611, -1960], [-634, -1940]]), WAIST = line([[-634, -1940], [-600, -1902], [-563, -1838], [-522, -1729], [-507, -1655]]), LEDGE = line([[-22, -1296], [3, -1323], [50, -1364], [100, -1403], [142, -1422]]);
/** The curved edge the wrapped strings pass before they reach their pins. */
const MOUTH = line([[-345, -1845], [-304, -1862], [-263, -1824], [-222, -1783], [-154, -1688], [-113, -1551], [-79, -1381], [-57, -1262]]), STEP = line([[-331, -1996], [-263, -1950], [-161, -1840], [-86, -1660], [-45, -1455], [-30, -1354], [-52, -1328]]);
const OPENING = line([[-505, -1890], [-498, -1930], [-484, -1955], [-455, -1964], [-428, -1952], [-416, -1925], [-420, -1878], [-440, -1836], [-467, -1820], [-492, -1840], [-505, -1890]]);
/** Where the plain strings cross onto the plate again behind their bridge. */
const SILL = (a: number, b: number): P[] => Array.from({ length: b - a + 1 }, (_, k) => [far(a + k)[0] + 4, far(a + k)[2] - aliquot(a + k) + 11]);
/** Struts, from the bass side to the treble: line, height of the top and of the underside. */
const BAR: Spine = [[-664, 99, 280, 222], [-505, 86, 284, 224], [-369, 70, 287, 224], [-296, 59, 287, 224], [-191, 41, 286, 224], [-86, 28, 286, 224], [19, 11, 286, 222], [105, 0, 286, 220], [173, 1, 286, 214], [262, 4, 286, 213], [442, 10, 286, 213], [577, 14, 284, 213], [716, 17, 280, 213]];
const STRUTS: [Spine, number][] = [
  [[[-664, 112, 278, 186], [-629, -148, 284, 214], [-560, -635, 288, 226], [-526, -808, 289, 232], [-495, -1031, 289, 240], [-478, -1186, 287, 244], [-473, -1219, 285, 244]], 17],
  [[[-317, 62, 288, 226, 22], [-323, 20, 291, 258, 21], [-330, -46, 291, 259, 21], [-344, -148, 290, 257], [-396, -635, 290, 248], [-421, -883, 290, 254], [-458, -1155, 288, 256], [-473, -1219, 285, 256]], 17],
  [[[-473, -1219, 285, 256], [-457, -1258, 283, 256], [-440, -1381, 274, 252], [-413, -1517, 262, 246], [-389, -1640, 250, 216], [-359, -1783, 240, 214], [-346, -1892, 236, 214], [-331, -2008, 231, 214]], 16],
  [[[-473, -1219, 285, 244], [-478, -1300, 280, 226], [-490, -1470, 262, 206], [-505, -1647, 246, 206], [-522, -1729, 241, 206], [-563, -1838, 236, 206], [-600, -1902, 232, 206], [-634, -1940, 229, 206]], 17],
  [[[-328, -46, 290, 259], [-302, -148, 288, 252], [-191, -635, 280, 219], [-148, -827, 268, 216], [-117, -957, 254, 186], [-95, -1056, 244, 186], [-61, -1155, 238, 186], [-36, -1217, 235, 186], [-22, -1296, 234, 186], [3, -1323, 234, 186], [50, -1364, 233, 186], [100, -1403, 232, 186], [142, -1422, 230, 186]], 17],
  [[[173, 6, 286, 206], [175, -104, 286, 206], [178, -376, 272, 206], [180, -480, 256, 186], [175, -593, 238, 186], [184, -667, 226, 186], [206, -729, 218, 186], [226, -800, 209, 186]], 15],
  [[[443, 14, 286, 206], [446, -104, 282, 206], [450, -221, 258, 200], [455, -330, 236, 186], [466, -400, 222, 186], [478, -442, 210, 186]], 14],
  [[[712, 20, 280, 186], [712, -140, 272, 186], [704, -262, 236, 186], [672, -308, 212, 186]], 14],
  // Fins that hold the bar down to the front of the plate, and the arched one between the dampers.
  [[[-664, 96, 280, 192], [-672, 200, 244, 192], [-680, 288, 206, 192]], 12], [[[173, 0, 286, 192], [171, 150, 246, 192], [168, 288, 206, 192]], 12], [[[442, 12, 286, 192], [437, 150, 246, 192], [432, 288, 206, 192]], 12], [[[716, 16, 280, 192], [708, 150, 244, 192], [700, 288, 206, 192]], 14],
  [[[-86, 26, 284, 236], [-86, 62, 274, 226], [-86, 92, 246, 196], [-86, 112, 216, 194], [-86, 128, 203, 194, 14]], 10],
];

export const plate = () => whole(plates());
export function* plates(): Generator<void, Piece[]> {
  const out: Piece[] = [], add = (name: string, finish: Finish, ...geo: THREE.BufferGeometry[]) => { out.push({ name, finish, geo: merge(geo) }); }, all = Array.from({ length: KEYS }, (_, i) => i), each = <T>(a: number, b: number, f: (i: number, k: number) => T) => all.slice(a, b).flatMap(i => Array.from({ length: count(i) }, (_, k) => f(i, k)));
  // The flat of the plate: the part under the pins, the tail with its oval window, the big field with the holes, and the ledge all round that is screwed to the rim.
  add('Web', 'gold', plan([[-690, 303], [-676, 118], [-660, 118], [-647, 140], [-615, 156], [-558, 153], [-474, 138], [-411, 117], [-374, 101], [-345, 95], [-293, 119], [-264, 132], [-212, 124], [-165, 106], [-112, 85], [-90, 76], [-80, 47], [-7, 34], [71, 26], [163, 16], [176, 43], [433, 27], [446, 41], [712, 38], [714, 303]], WEB - 11, WEB, { bevel: 2 }));
  yield;
  add('Field', 'gold', plan([...TREBLE_EDGE, ...LEDGE.slice(0, -1).reverse(), [-40, -1217], [-61, -1155], [-95, -1056], [-117, -957], ...SILL(35, 52), [178, -376], ...SILL(53, 70), [446, -170], ...SILL(71, 87), [712, -90]], FLAT - 18, FLAT, { bevel: 5, holes: HOLES.slice(0, 5).map(([x, z, r]) => around(x, z, r + 12)) }));
  yield;
  add('Tail', 'gold', plan([...LEDGE, ...TAIL_EDGE.slice(1), ...WAIST.slice(1), [-480, -1650], [-447, -1632], [-410, -1592], [-400, -1590], [-389, -1640], [-359, -1783], ...MOUTH], TAIL_FLAT - 12, TAIL_FLAT, { bevel: 3, holes: [OPENING.slice(1), ...HOLES.slice(5).map(([x, z, r]) => around(x, z, r + 12))] }));
  yield;
  add('Apron', 'gold', apron([...TREBLE_EDGE.filter((_, i) => i % 2 === 0)], FLAT), apron(TAIL_EDGE.filter((_, i) => i % 2 === 0), TAIL_FLAT, true), strut([[142, -1418, 226, 180], [170, -1432, 214, 180], [212, -1447, 200, 180]], 12, true, SOFT));
  yield;
  add('Holes', 'gold', ...HOLES.map(([x, z, r, R], i) => at(collar(r, R), x, i < 5 ? FLAT : TAIL_FLAT, z)));
  yield;
  add('Struts', 'gold', strut(BAR, 19), ...STRUTS.map(([s, w]) => strut(s, w)));
  yield;
  add('Ribs', 'gold', strut(STEP.filter((_, i) => i % 4 === 0 || i === STEP.length - 1).map(([x, z]) => [x, z, 233, 222] as const), 9, true, SOFT), strut(OPENING.filter((_, i) => i % 4 === 0).map(([x, z]) => [x, z, 229, 214] as const), 7, true, SOFT));
  yield;
  // The panel with the model letter rises from the pins to the crossing of the struts.
  add('Panel', 'gold', wedge([[-395, 300], [-290, 300], [-314, 74], [-352, 78]], [204, 204, 284, 284], 190), strut([[-353, 78, 287, 192], [-370, 190, 250, 192], [-396, 294, 211, 192]], 8), strut([[-314, 74, 287, 192], [-302, 190, 250, 192], [-289, 294, 211, 192]], 8));
  yield;
  add('Hitch rail', 'gold', plan([...all.slice(22, 35).map(i => [hitch(i, 0)[0] - 7, hitch(i, 1)[2] + 34] as P), ...all.slice(22, 35).reverse().map(i => [hitch(i, 2)[0] + 8, hitch(i, 1)[2] - 12] as P)], 184, 197, { bevel: 1.5 }), plan([[-530, -1925], [-425, -1925], [-425, -1985], [-530, -1985]], 184, 197, { bevel: 1.5 }));
  yield;
  add('Brace', 'gold', strut([[-318, 62, 294, 286, 19], [-300, 42, 294, 286, 18], [-284, 25, 301, 286, 15], [-262, 1, 303, 285, 14], [-80, -205, 297, 279, 14], [118, -430, 284, 266, 14], [136, -451, 262, 246, 15], [148, -465, 250, 241, 18], [166, -486, 249, 241, 19]], 15, false, FLATTOP), at(rod(13, 60, 16), 160, 215, -481), at(rod(17, 6, 20), 149, 203, -515), at(rod(17, 6, 20), -69, 203, -1008), at(rod(22, 44, 20), -473, 264, -1219), at(rod(18, 8, 20), -311, 284, 54));
  yield;
  // The model letter stands up from the slope; the piano's number is printed below it, towards the player.
  const slope = Math.atan(80 / 226), onPanel = (g: THREE.BufferGeometry, x: number, along: number) => g.rotateX(slope - Math.PI / 2).translate(X(x), Y(204 + along * Math.sin(slope)), Z(300 - along * Math.cos(slope)));
  add('Model letter on the panel', 'black', onPanel(cast('D', 23, 0, 1.8, 0.055), -335, 87)); add('Number on the panel', 'black', onPanel(cast('451176', 11.5, 0.13, 0.25, 0.01, 0), -341, 30));
  const arch = Array.from({ length: 13 }, (_, k): P => { const a = (-35 + k * 70 / 12) * Math.PI / 180; return [2 + 78 * Math.sin(a) * 1.0, -1062 - 78 * Math.cos(a) + 0]; }).map(([x, z]): P => [x - 8, z + 4]); arch.push([28, -1092]);
  // The crest in the treble, the smaller one half way, and the name on the back of the bar.
  const lean = 0.49, on = (u: number, v: number) => [578 + u * Math.cos(lean) - v * Math.sin(lean), -262 + u * Math.sin(lean) + v * Math.cos(lean)] as const, dome = Array.from({ length: 25 }, (_, k) => { const a = (-54 + k * 4.5) * Math.PI / 180; return [...on(121 * Math.sin(a), 93 - 121 * Math.cos(a)), 202.6, 196] as const; });
  add('Crest', 'gold', strut(dome, 3.6, true, SOFT), strut([dome[0], [...on(0, 26), 202.6, 196], dome[24]], 3.6, true, SOFT), strut([...arch.map(([x, z]) => [x, z, 202.6, 197] as const), [-38, -1092, 202.6, 197], [arch[0][0], arch[0][1], 202.6, 197]], 3, false, SOFT));
  yield;
  const crest = (g: THREE.BufferGeometry, v: number) => g.translate(0, 0, v * K).rotateY(-lean).translate(X(578), Y(FLAT + 0.4), Z(-262)); add('Name on the plate', 'black', crest(word('STEINWAY & SONS', 11.5, 2.1, 0, 109, true), 10.6), crest(word('NEW YORK', 11.5, 2.1, 0, 0, true), 13), ...(['REGISTERED', 'U S PAT OFF'] as const).map((s, k) => word(s, 7, 0.8).translate(X(-6), Y(FLAT + 0.4), Z(-1108 + k * 10))), lyre(30, 1).translate(X(-6), Y(FLAT + 0.4), Z(-1114)), cast('STEINWAY', 30, 0.2, 5, 0.06).rotateY(Math.PI + 0.16).translate(X(-51 - 7.5 * Math.sin(0.16)), Y(253), Z(22.3 - 7.5 * Math.cos(0.16))));
  // Screws, bolts and nuts.
  add('Bolts', 'steel', ...[[-608, 246], [-517, 288], [-159, 278], [-90, 281], [-53, 137], [-42, 247], [3, 133], [39, 123], [47, 243], [6, 273], [78, 273], [127, 245], [207, 243], [267, 216], [340, 211], [405, 225], [475, 215], [564, 196], [640, 186]].map(([x, z]) => at(rod(8, 4, 16, 7), x, WEB + 1.4, z)), ...[[-668, 295], [-408, 296], [-302, 296], [160, 295], [440, 295], [687, 291]].map(([x, z]) => nut(x, WEB, z, 8)), ...[[665, -335], [488, -461], [342, -620], [256, -807], [214, -1023], [188, -1233], [160, -1447], [136, -1630], [116, -1811], [40, -1971], [-132, -2037], [-319, -2049], [-500, -2037], [-660, -1968]].map(([x, z]) => nut(x, z < -1430 ? TAIL_FLAT - 6 : FLAT - 6, z, 9)), nut(149, 206, -515, 9), nut(-69, 206, -1008, 9), nut(-473, 286, -1219, 10), at(rod(6, 5, 12), -311, 295, 54), at(rod(6, 5, 12), 162, 252, -481));
  yield;
  add('Screw slots', 'black', ...[[-608, 246], [-517, 288], [-159, 278], [-90, 281], [-42, 247], [47, 243], [6, 273], [78, 273], [127, 245], [207, 243], [267, 216], [340, 211], [405, 225], [475, 215], [564, 196], [640, 186]].map(([x, z], n) => at(new THREE.BoxGeometry(13 * K, 0.4 * K, 1.8 * K).rotateY(n * 1.9), x, WEB + 3.4, z)));
  yield;
  // Agraffes hold the front ends of the first 53 notes; the rest pass under the bar.
  add('Agraffes', 'agraffe', ...all.slice(0, 53).flatMap(i => { const [x, y, z] = near(i), a = turned(i), w = count(i) * SPACE + 2.4; return [at(rod(5.6, 8, 12), x, WEB + 4, z), at(new THREE.BoxGeometry(w * K, 3.4 * K, 4.6 * K).rotateY(-a), x, y + 1.1, z)]; }));
  yield;
  // Red cloth under the strings in front, with steps in the last two sections and a little rail behind each step.
  const strip = (top: P[], low: P[]) => plan([...top, ...low.reverse()], WEB - 1, 209, { bevel: 2 }), saw: [number, number, number, number, number, number][] = [[181, 84, 265, 66, 22, 26], [265, 74, 348, 62, 22, 24], [346, 76, 430, 64, 22, 22], [446, 72, 531, 60, 22, 24], [528, 68, 611, 58, 22, 24], [608, 66, 705, 58, 22, 22]];
  add('Front cloth', 'red', strip([[-676, 210], [-558, 210], [-479, 199], [-411, 173], [-380, 150]], [[-680, 242], [-532, 240], [-453, 219], [-388, 183]]), strip(line([[-291, 221], [-243, 197], [-191, 166], [-138, 135], [-118, 123]]), line([[-289, 249], [-243, 224], [-191, 193], [-138, 162], [-118, 150]])), strip(line([[-80, 107], [19, 83], [108, 70], [165, 65]]), line([[-80, 133], [19, 109], [108, 96], [163, 91]])), ...saw.map(([a, b, c, d, e, f]) => strip([[a, b], [c, d]], [[a, b + e], [c, d + f]])));
  yield;
  add('Front bars', 'gold', ...saw.map(([a, b, c, d]) => strut([[a, b - 4, 210.2, 194], [c, d - 4, 210.2, 194]], 7, false, SOFT)), strut([[-662, 220 - 14, 203, 194], [-558, 204, 203, 194], [-479, 193, 203, 194], [-411, 168, 203, 194], [-382, 146, 203, 194]], 12, true, SOFT));
  yield;
  add('Tuning pins', 'pin', ...each(0, KEYS, (i, k) => { const [x, z] = tuner(i, k); return merge([at(rod(3.5, 26, 9), x, 206, z), at(rod(3.3, 9, 9, 3.2), x, 223.5, z), at(rod(3.2, 1.4, 9, 1.8), x, 228.7, z)]); }));
  yield;
  add('Coils', 'steel', ...each(0, KEYS, (i, k) => { const [x, z] = tuner(i, k); return at(rod(4.7, 4.6, 9), x, 209, z); }));
  yield;
  add('Hitch pins', 'steel', ...each(0, KEYS, (i, k) => { const [x, y, z] = hitch(i, k); return at(rod(2, 15, 6), x, y + 1, z - 2.6); }), ...all.slice(35).flatMap(i => { const [x, , z] = far(i), d = aliquot(i); return [at(new THREE.BoxGeometry((i < 53 ? 13 : 14.4) * K, 11 * K, (i < 53 ? 9 : 7) * K), hitch(i, 1)[0] * 0.5 + (x + 1) * 0.5, 203.6, z - d)]; }));
  yield;
  // Bridges: a maple rail, a dark cap cut into a step for every note, and two rows of pins that turn the strings.
  const rail = (a: number, b: number, y0: number, y1: number, f: number, r: number, ends = 9): THREE.BufferGeometry => { const l: P[] = [], q: P[] = []; for (let i = a; i <= b; i++) { const [x, , z] = far(i), t = turned(i), [u, , v] = far(i === a ? a + 1 : b - 1), e = i === a || i === b ? ends / Math.hypot(x - u, z - v) : 0, dx = (x - u) * e, dz = (z - v) * e; l.push([x + dx, z + dz + f]); q.push([x + dx + Math.sin(t) * r, z + dz - r]); } return plan([...line(l), ...line(q).reverse()], y0, y1, { bevel: 2 }); };
  add('Bridges', 'maple', rail(BASS, KEYS - 1, 157, 206.5, 9, 31), rail(0, BASS - 1, 157, 241.5, 14, 40, 17)); const deep = (i: number) => i < BASS ? 25 : i < 53 ? 23 : 18;
// The black lead on top: each note has its own cut square to its strings, so the band runs down the bridge in steps.
  const cuts = all.map(i => { const [x, , z] = far(i), t = turned(i), d = deep(i); return [x + Math.sin(t) * d / 2, z - d / 2, Math.sin(t), -Math.cos(t)]; });
  add('Bridge caps', 'graphite', ...all.map(i => { const [x, z, sx, sz] = cuts[i], to = (j: number, q: 0 | 1) => { const a = cuts[j]; return q ? (a[0] - x) * sx + (a[1] - z) * sz : (a[0] - x) * -sz + (a[1] - z) * sx; }, ends = [i - 1, i + 1].filter(j => cuts[j] && (j < BASS) === (i < BASS)), w = ends.length > 1 ? ends.map(j => to(j, 0) / 2) : [to(ends[0], 0) / 2, -to(ends[0], 0) / 2], h = Math.max(deep(i) / 2, Math.min(deep(i) / 2 + 5, ...ends.map(j => Math.abs(to(j, 1)) / 2 + 2))), c = (w[0] + w[1]) / 2; return at(new THREE.BoxGeometry((Math.abs(w[1] - w[0]) + 0.1) * K, 5 * K, 2 * h * K).rotateY(-turned(i)), x - sz * c, far(i)[1] - 3.3, z + sx * c); }),
    ...all.filter(i => i !== BASS - 1 && i !== KEYS - 1).flatMap(i => { const [a, b] = [cuts[i], cuts[i + 1]], l = Math.abs((b[0] - a[0]) * a[2] + (b[1] - a[1]) * a[3]); return l < 16 ? [] : [at(new THREE.BoxGeometry(6 * K, 4.8 * K, l * K).rotateY(-turned(i)), (a[0] + b[0]) / 2, far(i)[1] - 3.3, (a[1] + b[1]) / 2)]; }));
  add('Bridge pins', 'steel', ...each(0, KEYS, (i, k) => { const [x, y, z] = far(i), o = (k - (count(i) - 1) / 2) * SPACE, d = deep(i), t = Math.tan(turned(i)); return merge([at(rod(1, 6, 5), x + o + 1.7, y + 0.6, z), at(rod(1, 6, 5), x + o + t * d - 1.7, y + 0.6, z - d)]); }));
  yield;
  // Red braid woven through the lengths behind the bridges, over one note and under the next. Each point is a note and how far along it, bridge to pin; the braid is folded over where it turns.
  const mid = (n: number, f: number) => { const i = Math.min(KEYS - 2, Math.max(0, Math.floor(n))), [p, q] = [i, i + 1].map(j => { const a = far(j), b = hitch(j, count(j) >> 1); return a.map((v, k) => v + (b[k] - v) * f); }); return p.map((v, k) => v + (q[k] - v) * (n - i)); };
  const lace = (path: P[], w: number) => path.slice(1).map(([n1, f1], k) => { const [n0, f0] = path[k], m = Math.max(2, Math.ceil(Math.abs(n1 - n0) * 2)), l = Array.from({ length: m + 1 }, (_, j) => { const n = n0 + (n1 - n0) * j / m, [x, y, z] = mid(n, f0 + (f1 - f0) * j / m); return [x, z, y + 1.9 * Math.cos(Math.PI * n) + 0.7 + (k % 2) * 0.5, y + 1.9 * Math.cos(Math.PI * n) - 0.5 + (k % 2) * 0.5] as [number, number, number, number]; }), push = (a: number, b: number) => { const d = Math.hypot(l[a][0] - l[b][0], l[a][1] - l[b][1]) || 1, u = (l[a][0] - l[b][0]) / d * w * 0.4, v = (l[a][1] - l[b][1]) / d * w * 0.4; l[a][0] += u; l[a][1] += v; }; push(0, 1); push(m, m - 1); return strut(l, w, false, [[0.49, 0], [0.5, -0.3]]); });
  add('Back cloth', 'red', ...lace([[-0.4, 0.92], [6, 0.9], [13, 0.91], [19.3, 0.92]], 17), ...lace([[7, 0.85], [3, 0.62], [0, 0.4], [5, 0.38], [9, 0.46], [13, 0.72], [12, 0.44], [14.8, 0.74], [14, 0.44], [17, 0.62], [18.9, 0.9], [17.8, 0.55]], 16), ...lace([[21.6, 0.62], [28, 0.62], [34.3, 0.66], [33.2, 0.36], [34.6, 0.3]], 15), ...lace([[21.6, 0.33], [28, 0.35], [33.6, 0.36]], 15), ...lace([[34.4, 0.72], [35.7, 0.5], [34.6, 0.42], [36, 0.25]], 12),
    ...[[[-514, -1922], [-424, -1934], [-498, -1900], [-424, -1878], [-496, -1862]]].map(p => strut(p.map(([x, z], i) => [x, z, 206.5 + (i % 2), 205.3 + (i % 2)] as const), 14, false, [[0.49, 0], [0.5, -0.3]])));
  return out;
}
/** From the edge of the flat the plate rolls down to a ledge that runs out to the rim, where it is screwed down. `end` closes the corner beyond the last strut. */
function apron(edge: P[], y: number, end = false) {
  const rim = inset(36), l = edge.map(([x, z]) => { let best = rim[0], d = 1e9; for (const q of rim) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; best = q; } } return [x, z, best[0], best[1]]; }); if (end) l.push([-642, -1926, -711, -1900]);
  const fall = [[-9, 0.2], [0, 0.2], [8, -0.4], [18, -1.6], [28, -3.4], [38, -5.2], [48, -6.5], [56, -7]], rows = l.map(([x, z, u, v]) => { const d = Math.hypot(u - x, v - z) || 1; return [...fall.map(([o, q]) => [x + (u - x) / d * o * Math.min(1, d / 64), y + q, z + (v - z) / d * o * Math.min(1, d / 64)]), [u, y - 7.3, v], [u, y - 28, v], [x + (x - u) / d * 9, y - 28, z + (z - v) / d * 9]].map(([a, b, c]) => new THREE.Vector3(X(a), Y(b), Z(c))); }), pos: number[] = [], tri = (...t: THREE.Vector3[]) => { for (const q of t) pos.push(q.x, q.y, q.z); }, m = rows[0].length;
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < m; k++) { const a = rows[i - 1][k], b = rows[i - 1][(k + 1) % m], c = rows[i][k], d = rows[i][(k + 1) % m]; tri(a, b, c); tri(b, d, c); } for (let k = 1; k < m - 1; k++) { tri(rows[0][0], rows[0][k + 1], rows[0][k]); tri(rows[rows.length - 1][0], rows[rows.length - 1][k], rows[rows.length - 1][k + 1]); }
  return finish(pos, 0.7);
}
const around = (x: number, z: number, r: number): P[] => Array.from({ length: 36 }, (_, k) => [x + r * Math.cos(k / 18 * Math.PI), z + r * Math.sin(k / 18 * Math.PI)]);
/** A four-sided block with a sloping top. */
function wedge(q: P[], top: number[], low: number) { const a = q.map(([x, z], i) => new THREE.Vector3(X(x), Y(top[i]), Z(z))), b = q.map(([x, z]) => new THREE.Vector3(X(x), Y(low), Z(z))), pos: number[] = [], face = (...p: THREE.Vector3[]) => { for (let i = 1; i < p.length - 1; i++) for (const v of [p[0], p[i], p[i + 1]]) pos.push(v.x, v.y, v.z); }; face(...a); face(...[...b].reverse()); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(a[i], b[i], b[j], a[j]); } return finish(pos, 0.3); }

/** Everything of a string but the part that rings: tuning pin to the front end, over the bridge, and on to the hitch pin. */
export function ends(i: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], n = count(i), r = 0.62, [x, y, z] = near(i), [bx, by, bz] = far(i), d = i < BASS ? 25 : i < 53 ? 23 : 18, t = Math.tan(turned(i));
  for (let k = 0; k < n; k++) {
    const o = (k - (n - 1) / 2) * SPACE, [px, pz] = tuner(i, k), e = hitch(i, k), path: (readonly number[])[] = [[px - 4, 208.6, pz]], front = i < 53 ? z + 34 : z + 52; path.push([onLine(i, front) + o * 1.1, i < 53 ? 207 : 211, front], [x + o, y, z]); for (let q = 0; q < path.length - 1; q++) out.push(bar(path[q], path[q + 1], r, 5));
    const back: (readonly number[])[] = [[bx + o, by, bz], [bx + o + t * d, by, bz - d]]; if (i >= 35) { const s = aliquot(i); back.push([(bx + o) * 0.5 + e[0] * 0.5, 209.6, bz - s]); } else if (i >= BASS && i < 22) back.push([bx + o + t * 60, 206, bz - 60]); back.push([e[0] + 2, e[1], e[2]]); for (let q = 0; q < back.length - 1; q++) out.push(bar(back[q], back[q + 1], r, 5));
  }
  return out;
}

