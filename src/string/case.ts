// The case of a New York Model D: rim, arms, fallboard, legs, lyre, lid and music desk. Millimetres, as in parts.ts.
import * as THREE from 'three'; import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BED, BOTTOM, EDGE, FALL, FLOOR, FRONT, K, NOSE, RIM, SKIN, SLIP, TOP, X, Y, Z, band, bar, block, curve, inset, merge, plan, rod, side, soften, type P } from './parts.ts';
import type { Finish } from './solo.ts'; import type { Treadle } from '../scene/shoe.ts';

/** The flat part of the fallboard, which mirrors the keys: where it stands at its foot, from where to where it is flat, and how far it leans back for every millimetre up. */
export const BOARD = { z: FALL - 1.6, low: 53.4, high: 222, lean: -0.01, x0: EDGE[0] + 70, x1: EDGE[1] - 70 };
/** `paint` is whatever the case is finished in. */
export type Part = { name: string; finish: Finish | 'paint' | 'board'; geo: THREE.BufferGeometry };
const [LEFT, RIGHT] = EDGE, MID = (LEFT + RIGHT) / 2, ARM = 64, WIDE = RIGHT - LEFT, FLAP = -8;
const list = () => { const out: Part[] = []; return { out, add: (name: string, finish: Part['finish'], ...geo: THREE.BufferGeometry[]) => { out.push({ name, finish, geo: merge(geo) }); } }; };
type Ring = readonly [y: number, halfX: number, halfZ: number, x?: number, z?: number];
/** A square post that changes its size on the way down, with its corners taken off. Rings run from the bottom up. */
export function post(rings: readonly Ring[], cut = 2.5) {
  const pos: number[] = [], loop = ([y, a, b, x = 0, z = 0]: Ring) => ([[a - cut, b], [a, b - cut], [a, -b + cut], [a - cut, -b], [-a + cut, -b], [-a, -b + cut], [-a, b - cut], [-a + cut, b]] as P[]).map(([u, v]) => [X(x + u), Y(y), Z(z + v)]), l = rings.map(loop), n = l.length - 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) { const a = l[i][k], b = l[i][(k + 1) % 8], c = l[i + 1][k], d = l[i + 1][(k + 1) % 8]; pos.push(...a, ...b, ...c, ...b, ...d, ...c); } for (let k = 1; k < 7; k++) pos.push(...l[0][0], ...l[0][k + 1], ...l[0][k], ...l[n][0], ...l[n][k], ...l[n][k + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const o = toCreasedNormals(g, 0.5); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return o;
}
/** Round sides shaded as one surface, with the edges left sharp. */
const smooth = (g: THREE.BufferGeometry) => toCreasedNormals(g, 0.24);
const bend = (y0: number, y1: number, a: number, b: number, n = 9): [number, number][] => Array.from({ length: n + 1 }, (_, k) => { const t = k / n * Math.PI / 2; return [y0 + (y1 - y0) * Math.sin(t), a + (b - a) * (1 - Math.cos(t))]; });

export function body(): Part[] {
  const { out, add } = list(), arm: P[] = [[NOSE - 2, 32], [573, 32], [573, 98], [571.5, 103], [567, 105.5], [545, 106], ...curve([[532, 106.5], [508, 108.5], [484, 115], [462, 127], [443, 145], [428, 170], [418, 200], [411, 234], [405, 262], [398, 283]], 44), [NOSE - 2, 283]];
  add('Rim', 'paint', smooth(band(0, SKIN, BOTTOM, TOP, 1.6))); add('Inner rim', 'paint', band(SKIN - 1, 88, BOTTOM + 6, 149.5)); add('Liner', 'board', plan([[LEFT + 36, -170], [LEFT + 54, -170], [LEFT + 54, -1880], [LEFT + 36, -1880]], 157, 176));
  add('Arms', 'paint', ...[RIGHT - ARM / 2, LEFT + ARM / 2].map(x => smooth(side(arm, ARM, x, { bevel: 1.6 }))), ...[RIGHT - SKIN / 2, LEFT + SKIN / 2].map(x => side([[NOSE - 6, 30.5], [NOSE + 1, 30.5], [NOSE + 1, 284], [NOSE - 6, 284]], SKIN, x)));
  // The keybed with its two stepped mouldings, and the slip and blocks round the keys. Black covers the keybed's wood in front of the keys: level with it, the two would flicker.
  const wall = (x: number, s: number) => side([[-222, 8], [-218, -14], [-206, -40], [566, -40], [570, -14], [574, -12], [574, 37], [-222, 37]], 30, x - s * 15, { bevel: 1.2 });
  add('Keybed moulding', 'paint', wall(RIGHT - 1, 1), wall(LEFT + 1, -1), side([[544, -40], [567, -40], [570, -14], [574, -12], [574, 2.6], [573.6, 3], [FRONT + 3, 3], [FRONT + 3, 1], [544, 1]], WIDE - 40, MID, { round: 1, bevel: 1 }), ...[RIGHT - ARM / 2 - 10, LEFT + ARM / 2 + 10].map(x => side([[544, -10], [574, -10], [574, 31], [571, 34], [544, 34]], ARM - 20, x, { round: 1, bevel: 1 })), side(block(-222, -36, -206, 31), WIDE - 40, MID), side(block(-206, -39, 548, -35), WIDE - 40, MID));
  add('Key slip', 'paint', smooth(side([[FRONT + 3, 1], [FRONT + 3, SLIP + 0.6], ...roll(FRONT + 3.4, SLIP + 1.4, 12, 90, 4, 3, 10), [FRONT + 7.1, 1]], WIDE - 2 * ARM - 1, MID, { bevel: 0.4 }))); add('Key blocks', 'paint', ...[[617, RIGHT - ARM - 1], [LEFT + ARM + 1, -617]].map(([a, b]) => side([[FALL - 30, 0], [FRONT + 1, 0], [FRONT + 1, 58], [FRONT - 4, 63], [FALL - 30, 63]], b - a, (a + b) / 2, { bevel: 1.6 })));
  // The fallboard stands open: a flat board with the name on it that leans back a degree, a hollow at its upper end that mirrors the keys once more, and the round lip above that. Behind it lies the rail with the plate of the lock.
  add('Fallboard', 'paint', smooth(side([board(BOARD.low), /* two more points keep its reflection flat right up to the ends */ board(BOARD.low + 1.5), board(BOARD.high - 1.5), board(BOARD.high), ...curve([[FALL + 0.4, LOW - 8.6], [FALL + 1.1, LOW - 6.6], [FALL + 2.8, LOW - 3.6], [LIP.at(-1)![0] - 1, LOW - 1]], 14), ...LIP.slice().reverse(), [LIP[0][0], BOARD.low]], WIDE - 2 * ARM - 6, MID, { bevel: 0.6 })));
  add('Fallboard rail', 'paint', smooth(side([[RAIL.at(-1)![0], 206], ...RAIL.slice().reverse(), [FALL - 68, 255.3], [FALL - 68, 206]], WIDE - 2 * SKIN - 2, MID, { bevel: 0.6 })), side(block(308, 60, 337, 254), WIDE - 2 * SKIN - 2, MID), /* and nothing shows through between it and the board */ side(block(352, 207, FALL - 14, 210), WIDE - 2 * ARM - 6, MID)); add('Lock plates', 'plaque', onRail(lock(116, 13, 0, 0, 12.5))); add('Lock screws', 'brass', ...[-42, 42].map(x => onRail(rod(1.7, 0.4, 18).translate(X(12.5 + x), Y(1.1), Z(0))))); add('Key cloth', 'red', side([[FALL + 1.6, 50.4], [FALL + 1.6, 52.2], [FALL - 14, 52.2], [FALL - 14, 50.4]], 1228, 0, { round: 1, bevel: 0.4 })); /* it lies on the keys and closes the gap under the board */
  // What carries it all from below: the cross beam, five beams that spread towards the tail, and the ribs of the soundboard.
  add('Beams', 'frame', side(block(-230, 0, -198, 148), WIDE - 2 * SKIN - 60, MID), ...[[-560, -640, -1870], [-330, -470, -1990], [-60, -290, -2020], [190, -110, -1980], [420, 40, -1250]].map(([a, b, z]) => beam([a, -228], [b, z], 74, 44, 128)));
  add('Soundboard', 'board', soundboard()); add('Ribs', 'key', ...ribs());
  return out;
}
/** A round edge from (z, y): it turns from `a` to `b` degrees off the level, ever tighter. The rail's and the lip's were found by where a photograph shows the window in them. */
function roll(z: number, y: number, a: number, b: number, r: number, q: number, n = 16): P[] { const out: P[] = [[z, y]], d = (b - a) / n; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, w = (a + (b - a) * f) * Math.PI / 180, l = d * Math.PI / 180 * (r + (q - r) * f); z += l * Math.cos(w); y -= l * Math.sin(w); out.push([z, y]); } return out; }
/** Goes on from where a roll has got to. */
const join = (p: P[], a: number, b: number, r: number, q: number) => [...p, ...roll(...p.at(-1)!, a, b, r, q, 8).slice(1)];
const RAIL = join(roll(FALL - 64, 259.3, 6, 24, 18, 18), 24, 88, 29, 14), LIP = join(join(roll(FALL - 15.6, 246.5, 3, 44, 31, 27), 44, 56, 12, 12), 56, 92, 9, 3), LOW = LIP.at(-1)![1], LEAN = 27 * Math.PI / 180, onRail = (g: THREE.BufferGeometry) => g.translate(0, -Y(0), -Z(0)).rotateX(LEAN).translate(0, Y(257.1), Z(FALL - 57.1));
/** Where the front of the fallboard is at a height. */
export const board = (y: number): P => [BOARD.z - BOARD.lean * (y - BOARD.low), y];
/** A brass plate with round ends that lies on a rail. */
const lock = (w: number, d: number, y: number, z: number, x: number) => { const r = d / 2, end = (s: number) => Array.from({ length: 13 }, (_, k): P => { const t = (k / 12 - 0.5) * Math.PI; return [x + s * (w / 2 - r + r * Math.cos(t)), z + s * r * Math.sin(t)]; }); return plan([...end(1), ...end(-1)], y - 0.3, y + 1.1, { bevel: 0.4 }); };
const beam = (a: P, b: P, w: number, y0: number, y1: number) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * w / 2, nz = -(b[0] - a[0]) / l * w / 2; return plan([[a[0] + nx, a[1] + nz], [a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz]], y0, y1, { bevel: 2 }); };
const HALF = [[RIGHT - SKIN, -28], ...inset(SKIN).filter(p => p[1] < -190), [LEFT + SKIN, -78], [446, -78], [446, -28]] as P[]; // it reaches in under the treble bridge, past the last damper
/** The board is drawn turned by an eighth, so that its grain can run across the piano at an angle. */
export const TILT = Math.PI / 4; const soundboard = () => plan(HALF, 150, 157.5).rotateY(-TILT);
function ribs() { // across the grain, clipped to the board
  const inside = ([x, z]: P) => { let c = false; for (let i = 0, j = HALF.length - 1; i < HALF.length; j = i++) { const a = HALF[i], b = HALF[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }, out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 17; k++) { const s = -2000 + k * 150, p: P[] = []; for (let t = -1700; t < 1700; t += 10) { const q: P = [t * Math.SQRT1_2 - 0, s + (-t) * Math.SQRT1_2]; if (inside(q)) p.push(q); } if (p.length > 14) out.push(beam(p[4], p[p.length - 5], 24, 128, 150)); } return out;
}

/** Legs with their brackets and casters, and the lyre. The pedals are separate: they move. */
/** A twin wheel as on a concert grand, trailing behind the leg: two dished drums, the fork between them that comes down from the foot of the leg, and the brake on top. */
function caster() {
  const r = 47, w = 34, gap = 12, back = -46, mid = FLOOR + r, fork: P[] = [[8, -577], [8, FLOOR + 34], [-1, FLOOR + 34], [-1, -606], [-5, -597], [-12, -593], ...Array.from({ length: 34 }, (_, k): P => { const t = (62 - k * 9) * Math.PI / 180; return [back + 41 * Math.cos(t), mid + 41 * Math.sin(t)]; }), [-20, -577]];
  // The drum from its axle outwards: hub cap, the ring round it, the dish, the rim, the tread and the plain inner face.
  const drum = (s: number) => soften(new THREE.LatheGeometry(([[0, 27.6], [14.4, 27.3], [15.8, 26.5], [16.4, 25], [16.6, 21.5], [19.6, 21.2], [21.2, 20], [22, 17], [23.4, 13.5], [26, 11.2], [29.5, 10.6], [33.5, 12], [37, 15], [39.8, 19.6], [41.6, 25], [42.6, w - 1], [44.2, w], [45.8, w], [r, w - 1.2], [r, 1.4], [45.6, 0], [0, 0]] as const).map(([a, b]) => new THREE.Vector2(a * K, b * K)).reverse(), 44).rotateZ(-s * Math.PI / 2).translate(s * gap * K, Y(mid), back * K), 0.6);
  return [...[-1, 1].map(drum), side(fork, 2 * gap - 4, 0, { bevel: 1.2 }).translate(0, 0, -Z(0)), rod(15, 5, 24).translate(0, Y(-579), 0), rod(12, 2 * gap + 2, 20).rotateZ(Math.PI / 2).translate(0, Y(mid), back * K),
    ...([[[0, FLOOR + 82, -62], [0, FLOOR + 106, -96], 4.5], [[-19, FLOOR + 100, -84], [19, FLOOR + 100, -84], 5], [[-22, FLOOR + 100, -84], [-19, FLOOR + 100, -84], 7], [[19, FLOOR + 100, -84], [22, FLOOR + 100, -84], 7], [[0, FLOOR + 104, -93], [0, FLOOR + 110, -101], 6.5]] as const).map(([a, b, q]) => bar(a, b, q, 12).translate(0, 0, -Z(0)))];
}
export function legs(): Part[] {
  const { out, add } = list(), front: Ring[] = [[-578, 39, 39], [-573, 41, 41], [-502, 46, 46], [-492, 44, 44], [-484, 38, 38], [-170, 55, 55], [-164, 56, 56], [-160, 59, 59], [-154, 60, 60], ...bend(-154, -58, 60, 236).map(([y, b]) => [y, 60, b] as Ring), [-40, 61, 240]], tail: Ring[] = [...front.slice(0, 9), ...bend(-154, -58, 60, 128).map(([y, b]) => [y, b, 60 + (b - 60) * 0.45] as Ring), [-40, 132, 94]], move = (r: Ring[], x: number, z: number) => r.map(([y, a, b]) => [y, a, b, x, z] as const), spots = [[RIGHT - 66, 158, front], [LEFT + 66, 158, front], [-290, -1956, tail]] as const;
  add('Legs', 'paint', ...spots.map(([x, z, r]) => post(move(r, x, z))), post([[-40, 160, 112, -290, -1956], [-6, 160, 112, -290, -1956]]), post([[-6, 178, 128, -290, -1956], [40, 178, 128, -290, -1956]]));
  add('Casters', 'brass', ...spots.flatMap(([x, z], i) => caster().map(g => g.rotateY([3.1, 3.25, 2.95][i]).translate(X(x), 0, Z(z)))));
  // Lyre: two tapering posts between a block under the keybed and the box that holds the pedals, braced from behind.
  add('Lyre', 'paint', post([[-62, 112, 58, 0, 172], [-40, 118, 64, 0, 172]]), ...[-1, 1].map(s => post([[-566, 25, 23, s * 66, 168], [-552, 24, 22, s * 66, 168], [-548, 17, 16, s * 65, 168], [-74, 24, 22, s * 62, 168], [-62, 28, 26, s * 62, 168]])), post([[-642, 108, 40, 0, 164], [-636, 110, 42, 0, 164], [-590, 108, 40, 0, 164], [-584, 104, 37, 0, 164], [-578, 100, 34, 0, 164], [-568, 98, 32, 0, 164]]), ...[-1, 1].map(s => bar([s * 74, -520, 150], [s * 118, BED, -110], 10, 8)));
  add('Pedal plate', 'brass', side(block(203, -634, 206.5, -588), 214, 0, { round: 1, bevel: 0.6 })); add('Pedal rods', 'brass', ...[-28, 0, 28].map(x => bar([x, -575, 158], [x, BED, 158], 3.2, 10)));
  return out;
}
/** One pedal, drawn about the point where it leaves the box. */
export const pedal = () => merge([side([[0, -6], [40, -8], [74, -2], [98, -1], [114, -6], [112, -13], [96, -10], [74, -11], [40, -17], [0, -13]], 19, 0, { at: [0, 0], round: 4, bevel: 1.4 }), new THREE.SphereGeometry(1, 20, 12).scale(22 * K, 6 * K, 38 * K).rotateX(0.05).translate(0, -4.4 * K, 88 * K)]);

/** The one that lifts the dampers, for the piano and for the foot on it. */
export const TREADLE: Treadle = { geo: pedal, at: [X(58), Y(-610), Z(204)], turn: p => p * 0.1 };

/** The lid, lying flat with its hinge line at x 0 and its underside at y 0, and the front part folded back over it. */
export function lid(): Part[] {
  const { out, add } = list(), o = 14, off = (g: THREE.BufferGeometry) => g.translate(-X(LEFT), -Y(0), 0), line = inset(-o, RIM).filter(p => p[1] < FLAP), sheet: P[] = [[RIGHT + o, FLAP], ...line, [LEFT - o, FLAP]];
  add('Lid', 'paint', off(smooth(plan(sheet, 0, 20, { bevel: 4 })))); add('Folded front', 'paint', off(plan([[RIGHT + o, FLAP - 1], [RIGHT + o, FLAP - 424], [LEFT - o, FLAP - 424], [LEFT - o, FLAP - 1]], 22, 41, { bevel: 4 })));
  // Long hinge between the two, battens and rubber buttons underneath, hinge plates on the bass side.
  add('Lid hinges', 'brass', off(side(block(FLAP - 1, 10, FLAP + 1, 32), WIDE + 20, MID)), off(bar([LEFT - 8, 21, FLAP + 2], [RIGHT + 8, 21, FLAP + 2], 2.6, 8)), ...[-157, -1000, -1830].flatMap(z => [off(side(block(z - 26, -3, z + 26, 0), 36, LEFT + 19)), off(bar([LEFT + 1, -4, z - 26], [LEFT + 1, -4, z + 26], 4.5, 10)), off(side(block(z - 26, -10, z + 26, -7), 36, LEFT + 19))]));
  add('Prop socket', 'brass', off(side(block(-119, -3, -73, 0.5), 46, LEFT + 1150)));
  add('Battens', 'paint', ...([[-140, 640], [-670, 300], [-1190, 190], [-1710, 110]] as const).map(([z, x]) => off(side(block(z - 17, -13, z + 17, 0.5), x + 560, (x - 560) / 2, { bevel: 2 })))); add('Buttons', 'black', ...([[RIGHT - 25, -60], [RIGHT - 60, -290], [250, -1000], [195, -1600], [-290, -2106], [340, -700]] as const).map(([x, z]) => off(rod(9, 7, 14).translate(X(x), Y(-3), Z(z)))));
  return out;
}
/** The prop from the rim up to the lid: a flat stick, wider below a pair of shoulders, with the short prop lying in a slot of the wide part and a flared foot. */
export function prop(a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry {
  const l = a.distanceTo(b) / K, turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), o = { at: [0, 0] as P }, slot = 14, top = 288;
  const half: P[] = [[34, 0], [34, 64], ...curve([[33, 72], [28.5, 86], [25, 104], [23.6, 126]], 8), ...curve([[22.6, 330], [22.2, 352], [20.2, 368], [16.2, 384], [14.2, 398], [13.8, 414]], 12), [12, l - 14], [9, l - 3], [5, l]];
  return merge([side([...half, ...half.map(([z, y]): P => [-z, y]).reverse()], 20, 0, { ...o, bevel: 1.8, holes: [block(-slot, 20, slot, top)] }),
    side(block(-slot - 1, 18, slot + 1, top + 1), 9, 0, o), // the floor of the slot, seen from both sides
    side([[-10.8, 101], [10.8, 101], [10.8, top - 3], [-10.8, top - 3]], 18.4, 0, { ...o, bevel: 1 }), side(block(-7, 20, 7, 97), 17.4, 0, { ...o, bevel: 1 }), side(block(9, 232, 17.5, 250), 20.8, 0, { ...o, bevel: 1, round: 3 }), // the short prop, its foot and its catch
  ]).applyQuaternion(turn).translate(a.x, a.y, a.z);
}
/** The music desk with its scooped sides and arched top, leaning back, and the flat shelves beside it. */
export function desk(): Part[] {
  const { out, add } = list(), h = 250, right: P[] = [[400, 0], [400, 14], [389, 20], [372, 50], [361, 88], [356, 130], [356, 168], [360, 198], [354, 203], [352, 226]], top = curve([[352, 226], [218, 239], [0, h], [-218, 239], [-352, 226]], 20), outline: P[] = [...curve(right.slice(2, 8), 10), [354, 203], ...top, [-354, 203], ...curve(right.slice(2, 8), 10).reverse().map(([x, y]) => [-x, y] as P), [-400, 14], [-400, 0], [400, 0], [400, 14]], lean = (g: THREE.BufferGeometry) => g.translate(0, -Y(0), -Z(0)).rotateX(Math.PI / 2 - 0.46).translate(X(MID), Y(TOP + 3), Z(84));
  add('Music desk', 'paint', lean(plan(outline.map(([x, y]) => [x, -y] as P), -9, 9, { bevel: 2 })), lean(plan(inlaid(outline, 13).map(([x, y]) => [x, -y] as P), 8, 11.5, { bevel: 1.4 })));
  add('Desk ledge', 'paint', side([[74, TOP - 12], [130, TOP - 12], [130, TOP - 2], [126, TOP + 2], [74, TOP + 2]], 900, MID, { bevel: 1.4 }), ...[1, -1].map(s => { const x = s > 0 ? RIGHT - SKIN - 2 : LEFT + SKIN + 2, w = Math.abs(x - (MID + s * 444)); return plan([[x, -90], [x, 306], [x - s * w, 306], [x - s * w, 262], [x - s * (w - 34), 228], [x - s * (w - 34), -90]], TOP - 14, TOP - 1, { bevel: 2 }); }));
  /* its front board hangs down to just over the tuning pins */ add('Desk front', 'paint', side(block(155, 238.5, 167, TOP - 3), WIDE - 2 * SKIN - 60, MID, { bevel: 1 })); { const r = 2.7, end = (q: number) => Array.from({ length: 13 }, (_, k): P => { const t = (k / 12 - 0.5) * Math.PI; return [20 + q * (55 + r * Math.cos(t)), q * r * Math.sin(t)]; }), up = (g: THREE.BufferGeometry) => g.translate(0, -Y(0), -Z(0)).rotateX(Math.PI / 2).translate(0, Y(258), Z(167)); add('Strike', 'brass', up(plan([...end(1), ...end(-1)], -0.4, 1, { bevel: 0.4 }))); add('Strike slot', 'graphite', up(plan([[4, -1.4], [36, -1.4], [36, 1.4], [4, 1.4]], 0.6, 1.2))); add('Strike screws', 'steel', ...[-42, 42].map(x => up(rod(1.4, 0.5, 18).translate(X(20 + x), Y(1.1), Z(0))))); }
  add('Desk hinges', 'brass', ...[-250, 0, 250].map(x => side(block(95, TOP + 1, 121, TOP + 3.4), 46, MID + x))); add('Desk rail', 'paint', side(block(-86, TOP - 14, -62, TOP - 4), 1440, MID, { bevel: 1 }));
  return out;
}
const inlaid = (l: P[], d: number): P[] => { const cx = 0, cy = 118; return l.map(([x, y]) => [x - Math.sign(x - cx) * Math.min(d, Math.abs(x - cx)), y + (y > cy ? -d : d)] as P); };
