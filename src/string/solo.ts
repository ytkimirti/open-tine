// The action of one note: key, wippen, jack, hammer and damper, as solids and as a linkage. The whole piano is 88 of these.
import * as THREE from 'three'; import { BALANCE, DAMPED, FALL, FRONT, K, TAIL, X, Y, Z, bar, block, far, isBlack, keyBody, keyTop, keyX, lane, merge, near, rod, side, slot, thick, turned, count, SPACE, type P } from './parts.ts';

export type Rides = 'still' | 'key' | 'wippen' | 'jack' | 'hammer' | 'damper' | 'lever';
export type Finish = 'key' | 'frame' | 'beech' | 'maple' | 'walnut' | 'ivory' | 'ebony' | 'steel' | 'brass' | 'felt' | 'red' | 'wine' | 'green' | 'leather' | 'gold' | 'wire' | 'ply' | 'black' | 'graphite' | 'pin' | 'plaque' | 'agraffe';
export type Part = { name: string; geo: THREE.BufferGeometry; on: Rides; finish: Finish; own?: boolean };

/** Turning points, [z, y]. */
export const PIN = { key: BALANCE, wippen: [12, 74] as P, jack: [118, 82] as P, hammer: [130, 158] as P, lever: [-160, 62] as P };
const DIP = 0.037, CAP = 105, HEEL = CAP - PIN.wippen[0], ARM = 130, SWING = 0.353, LIFT = 8.5;
/** How far the wippen turns, for a key pressed by p. */
const support = (p: number) => DIP * p * (BALANCE[0] - CAP) / HEEL;
/** How far of its way up the key alone carries the hammer: the jack lets go just before the string. */
export const lift = (p: number) => Math.min(0.96, Math.max(0, p) * 1.02);
const trip = (p: number) => 0.3 * Math.max(0, (p - 0.9) / 0.1) ** 1.5;

const side0 = (pts: readonly P[], w: number, at: P, x = 0, round = 1.5, bevel = 0.6) => side(pts, w, x, { at, round, bevel });
const disc = (z: number, y: number, r: number, w: number, at: P, x = 0) => rod(r, w, 24).rotateZ(Math.PI / 2).translate(X(x), (y - at[1]) * K, (z - at[0]) * K);
const post = (z: number, y0: number, y1: number, r: number, at: P, x = 0) => rod(r, y1 - y0, 14).translate(X(x), ((y0 + y1) / 2 - at[1]) * K, (z - at[0]) * K);
const FELT: P[] = [[-9, 176], [-13.5, 188], [-13, 199], [-7.5, 206.5], [0, 209.8], [7.5, 206.5], [13, 199], [13.5, 188], [9, 176], [4.6, 184], [0, 194], [-4.6, 184]];

let common: Part[] | null = null; const cut = new Map<number, Part[]>();
export function solids(i: number): Part[] { common ??= every(); let q = cut.get(i); if (!q) cut.set(i, q = only(i)); return [...common, ...q]; }
const list = (own = false) => { const out: Part[] = []; return { out, add: (name: string, finish: Finish, geo: THREE.BufferGeometry, on: Rides = 'still') => { out.push({ name, geo, on, finish, own }); } }; };
function every() {
  const { out, add } = list(), k = PIN.key, w = PIN.wippen, j = PIN.jack, h = PIN.hammer;
  add('Capstan', 'brass', merge([post(CAP, 38.2, 50, 2, k), post(CAP, 48, 57.4, 4.2, k)]), 'key');
  add('Backcheck wire', 'steel', merge([post(-34, 36, 96, 1.4, k)]), 'key');
  add('Backcheck', 'walnut', side0([[-39, 90], [-30, 90], [-27.4, 121], [-35.5, 124]], 9.6, k), 'key'); add('Backcheck leather', 'leather', side0([[-30, 91], [-27.2, 90.6], [-24.6, 120], [-27.4, 121]], 9.4, k, 0, 0.5, 0.2), 'key');
  // Wippen: hinged at the back, pushed up at its heel, carrying the jack and the repetition lever.
  add('Wippen', 'maple', side0([[6, 69], [18, 67], [92, 66], [94, 58.6], [116, 58.6], [117, 68], [126, 72], [126, 88.5], [111, 88.5], [110, 79], [96, 79], [94, 118], [84, 118], [82, 80], [18, 80], [6, 79]], 9.4, w), 'wippen');
  add('Heel felt', 'red', side0([[94, 57.4], [116, 57.4], [116, 58.8], [94, 58.8]], 9.2, w, 0, 0.2, 0.1), 'wippen');
  add('Repetition lever', 'beech', merge([side0([[56, 121], [84, 117], [94, 117], [107, 124], [107, 131.5], [94, 131.5], [56, 126]], 9.4, w), ...[-3.9, 3.9].map(x => side0([[106, 124], [127, 125], [127, 131.5], [106, 131.5]], 1.6, w, x, 0.4, 0.2))]), 'wippen');
  add('Repetition spring', 'brass', bar([0, 80 - w[1] + 60, 74 - w[0] - 780], [0, 123.4 - w[1] + 60, 62 - w[0] - 780], 0.55), 'wippen');
  add('Jack', 'beech', side0([[114.6, 78], [122, 78], [148, 80], [148, 86], [122, 88], [120.4, 138.6], [110.5, 138.6], [113.6, 86]], 5, j, 0, 1.2, 0.5), 'jack');
  // Hammer: drawn as it lands, with its shank level.
  add('Hammer shank', 'maple', merge([rod(2.9, 121, 12).rotateX(Math.PI / 2).translate(0, 0, -62 * K), side0([[136, 152.5], [136, 163.5], [118, 163], [104, 161], [104, 155], [118, 153]], 8.4, h)]), 'hammer');
  add('Knuckle', 'leather', disc(112, 149.6, 4.8, 9, h), 'hammer'); add('Hammer core', 'walnut', side0([[-5, 138], [6.5, 136], [7.5, 150], [6, 176], [0, 193], [-6, 176], [-7.5, 150]], 9.2, h), 'hammer'); add('Hammer felt', 'felt', side0(FELT, 10.6, h, 0, 5, 0.8), 'hammer');
  // Things that stay put.
  add('Balance pin', 'steel', post(BALANCE[0], 4, 45, 2, [0, 0]).translate(0, Y(0), Z(0)));
  add('Balance rail felt', 'red', post(BALANCE[0], 11.6, 14, 8, [0, 0]).translate(0, Y(0), Z(0)));
  return out;
}
/** Rails that run the whole width of the keyboard, `w` wide about x. */
export function rails(w: number, x = 0): Part[] {
  const { out, add } = list();
  add('Keybed', 'ply', side(block(-190, -34, FRONT + 6, 0), w, x, { bevel: 0.6 }));
  add('Key frame', 'frame', merge([side(block(245, 0, 285, 11.6), w, x, { bevel: 0.6 }), side(block(450, 0, 545, 2), w, x, { bevel: 0.6 }), side(block(-62, 0, 10, 8), w, x, { bevel: 0.6 })]));
  add('Back rail felt', 'green', side(block(-58, 8, 0, 14), w, x, { bevel: 0.8 })); add('Front rail felt', 'green', side(block(456, 2, 540, 3.8), w, x, { bevel: 0.6 }));
  add('Hammer rail', 'walnut', side([[141, 146], [176, 146], [176, 168], [141, 168]], w, x, { round: 3, bevel: 0.6 })); add('Let-off rail', 'beech', side([[138, 112], [158, 112], [158, 126], [138, 126]], w, x, { round: 2, bevel: 0.6 }));
  add('Rail bracket', 'gold', merge([side([[160, 8], [186, 8], [186, 134], [176, 146.5], [158, 146.5], [158, 60]], 7, x - w / 2 + 3.5, { round: 4, bevel: 0.8 }), side([[-24, 8], [2, 8], [2, 58], [-24, 58]], 7, x - w / 2 + 3.5, { round: 4, bevel: 0.8 })]));
  add('Wippen rail', 'beech', side([[-26, 56], [0, 56], [0, 68], [-26, 68]], w, x, { round: 2, bevel: 0.6 })); add('Damper rail', 'beech', side([[-186, 0], [-166, 0], [-166, 56], [-186, 56]], w, x, { round: 2, bevel: 0.6 }));
  return out;
}
/** Flanges and buttons that hold one note to those rails. */
export function flanges(): Part[] {
  const { out, add } = list();
  add('Hammer flange', 'maple', side([[125, 163.8], [134, 166.4], [141.4, 168], [174, 168], [174, 174], [134, 174], [125, 170]], 8.8, 0, { round: 1.2, bevel: 0.5 }));
  add('Let-off button', 'red', side([[141, 106], [153, 106], [153, 112.4], [141, 112.4]], 7, 0, { round: 1, bevel: 0.4 }));
  add('Wippen flange', 'maple', side([[-24, 68], [1, 68], [4, 70], [5.4, 74], [4, 80], [-4, 80], [-24, 74]], 8.6, 0, { round: 1.2, bevel: 0.5 })); add('Lever flange', 'maple', side([[-186, 56], [-166, 56], [-164, 66], [-186, 66]], 8.6, 0, { round: 1.2, bevel: 0.5 }));
  return out;
}
/** The damper and the lever that lifts it. The head lies along its string. */
export function damper(i: number): Part[] {
  const { out, add } = list(true), l = PIN.lever, z = -60, x = Math.tan(turned(i)) * -z, mid = i < 20 ? -52 : i < 40 ? -42 : i < 53 ? -48 : -40, w = i < 8 ? 7 : 11, tall = i < 44 ? 1 : 0.86, turn = (g: THREE.BufferGeometry) => g.translate(0, 0, Z(mid) - Z(z)).rotateY(-turned(i)).translate(X(x), 0, 0), long = i < 20 ? 84 : i < 40 ? 70 : i < 53 ? 64 : 54, a = near(i), b = far(i), B = a[1] + (b[1] - a[1]) * (z - a[2]) / (b[2] - a[2]) + thick(i) + 0.5, n = count(i), aside = n === 1 || SPACE - 2 * thick(i) < 1.8 ? (n - 1) / 2 * SPACE + thick(i) + 1.3 : n === 2 ? 0 : SPACE / 2; // the wire passes beside its strings
  add('Damper lever', 'maple', side0([[-164, 58], [-160, 57], [-50, 56], [-43, 58], [-43, 66], [-160, 68], [-164, 66]], 8.6, l), 'lever');
  const local = (pts: P[], width: number, b = 0.6) => turn(side(pts, width, 0, { at: [mid, 0], round: 1.5, bevel: b })).translate(0, Y(0), Z(z));
  add('Damper wire', 'steel', merge([bar([x * 0.55 + aside, 66, z], [x + aside, 188, z], 0.8), bar([x + aside, 186, z], [x + aside, B + 16, z], 0.8)]), 'damper');
  add('Damper head', 'black', local([[mid - long / 2, B + 7], [mid + long / 2, B + 7], [mid + long / 2 - 3, B + 7 + 21 * tall], [mid - long / 2 + 3, B + 7 + 21 * tall]], w), 'damper'); add('Damper felt', 'felt', local([[mid - long / 2, B], [mid + long / 2, B], [mid + long / 2, B + 7.1], [mid - long / 2, B + 7.1]], w - 0.6), 'damper');
  return out;
}
function only(i: number) {
  const { out, add } = list(true), pin = isBlack(i) ? FRONT - 86 : FRONT - 34;
  add('Key', 'key', keyBody(i), 'key'); add('Key cap', isBlack(i) ? 'ebony' : 'ivory', keyTop(i), 'key'); add('Front pin', 'steel', post(pin, 2, 26, 2.2, [0, 0], keyX(i) - lane(i)).translate(0, Y(0), Z(0)));
  if (i < DAMPED) out.push(...damper(i)); return out;
}
/** What the single key view borrows from the whole piano. The string itself is drawn by the piano, bent the way it is ringing. */
export function shared(i: number): Part[] {
  const a = near(i), b = far(i), x = lane(i), n = count(i), reach = Math.min(1, 330 / Math.hypot(b[0] - a[0], b[2] - a[2])), end = a.map((q, k) => q + (b[k] - q) * reach), out: Part[] = [];
  out.push({ name: 'String', on: 'still', finish: 'wire', geo: merge(Array.from({ length: n }, (_, k) => { const o = (k - (n - 1) / 2) * SPACE; return bar([a[0] - x + o, a[1], a[2]], [end[0] - x + o, end[1], end[2]], thick(i), 6); })) });
  out.push(...rails(44), ...flanges().map(p => ({ ...p })));
  out.push({ name: 'Plate', on: 'still', finish: 'gold', geo: side([[a[2] + 1, 200], [a[2] + 64, 200], [a[2] + 64, 209], [a[2] + 6, 209], [a[2] + 4, 216], [a[2] + 1, 216]], 44, a[0] - x, { round: 1.5, bevel: 0.6 }) }); return out;
}
const at = (p: P, turn: number) => new THREE.Matrix4().makeRotationX(turn).setPosition(0, Y(p[1]), Z(p[0]));
/** Where a moving part is, for a key pressed by `press`, a hammer `h` of the way up, and a damper lifted by `damp`. Turning about x by a positive angle lifts what lies towards the hammers. */
export function frameOf(on: Rides, press = 0, h = 0, damp = 0) {
  if (on === 'key') return at(PIN.key, DIP * press); if (on === 'hammer') return at(PIN.hammer, -SWING * (1 - h));
  if (on === 'wippen') return at(PIN.wippen, -support(press));
  if (on === 'jack') return at(PIN.wippen, -support(press)).multiply(new THREE.Matrix4().makeRotationX(trip(press)).setPosition(0, (PIN.jack[1] - PIN.wippen[1]) * K, (PIN.jack[0] - PIN.wippen[0]) * K));
  if (on === 'lever') return at(PIN.lever, -LIFT * damp / 100); if (on === 'damper') return new THREE.Matrix4().makeTranslation(0, LIFT * damp * K, 0); return new THREE.Matrix4();
}
type Box = (xs: number[], zs: number[], ys: number[]) => THREE.Vector3[];
/** What the action view needs to know: see KIT in views/action.ts. */
export const KIT = { Y, Z, slot, travel: DIP, rise: ARM * SWING * K, caught: 0.7, lift, solids, shared, metal: 'String', frameOf: (on: string, press: number, h: number, damp: number) => frameOf(on as Rides, press, h, damp),
  near: ['String', 'Hammer felt', 'Hammer core', 'Hammer shank', 'Knuckle', 'Jack', 'Repetition lever', 'Damper felt', 'Damper head', 'Backcheck'], core: ['Key', 'Wippen', 'Capstan', 'Balance pin'], rest: ['Damper lever', 'Damper wire', 'Hammer rail', 'Let-off button', 'Hammer flange', 'Wippen rail', 'Plate', 'Repetition spring', 'Front pin'], behind: ['Keybed', 'Key frame', 'Rail bracket', 'Hammer rail', 'Let-off rail'], plain: 'Rail bracket',
  view: (_: number, close: boolean, box: Box) => close ? box([-0.1, 0.1], [-110, 170], [62, 250]) : box([-0.12, 0.12], [-190, FRONT], [-30, 250]), from: [[0.95, 0.2, 0.27], [0.92, 0.24, 0.3], [0.66, 0.31, 0.68]] };
export { FALL, TAIL };
