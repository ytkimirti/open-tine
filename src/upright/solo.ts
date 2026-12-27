// The action of one note of the upright: key, wippen, hammer and damper, and how they turn. The parts come from model.ts.
import * as THREE from 'three'; import { FRONT, K, Y, Z, isBlack, lane, slot, type P } from './parts.ts'; import { model, type Chunk, type Rides } from './model.ts';
export type { Rides };
export type Part = { name: string; geo: THREE.BufferGeometry; on: Rides; finish: string };
/** Turning points, [z, y]. Black keys turn further back than white ones. */
const WHITE: P = [FRONT - 215.6, 48], BLACK: P = [FRONT - 240.4, 48];
export const PIN = { wippen: [FRONT - 389, 112] as P, hammer: [FRONT - 357, 200] as P, damper: [FRONT - 386, 133] as P }, pivot = (i: number) => isBlack(i) ? BLACK : WHITE;
/** How far a key turns. The hands learnt to play on the grand, whose keys turn less but further back: with these the tops go down as far as there, to within 0.8 mm, where fingers land. */
export const dip = (i: number) => isBlack(i) ? 0.048 : 0.0516;
const CAP = FRONT - 332, SWING = 0.284, CLEAR = 0.03;
export const pinOf = (on: Rides, i: number): P => on === 'key' ? pivot(i) : on === 'still' ? [0, 0] : PIN[on];
/** How far of its way the key alone carries the hammer: the jack lets go just before the string. */
export const lift = (p: number) => Math.min(0.96, Math.max(0, p) * 1.02);
const turn = (on: Rides, press: number, h: number, damp: number, i: number) => on === 'key' ? dip(i) * press : on === 'wippen' ? -press * dip(i) * (pivot(i)[0] - CAP) / (CAP - PIN.wippen[0]) : on === 'hammer' ? -SWING * h : on === 'damper' ? CLEAR * damp : 0;
/** Where a part of key i is, for a key pressed by `press`, a hammer `h` of the way to its string, and a damper lifted by `damp`. */
export function frameOf(on: Rides, press = 0, h = 0, damp = 0, i = 0) { if (on === 'still') return new THREE.Matrix4().makeTranslation(0, Y(0), Z(0)); const [z, y] = pinOf(on, i); return new THREE.Matrix4().makeRotationX(turn(on, press, h, damp, i)).setPosition(0, Y(y), Z(z)); }
/** The shape of a part about its turning point and, along the keys, about `x`. */
export function shape(c: Chunk, x = 0, [z, y] = pinOf(c.on, c.key)) {
  const n = c.at.length / 3, g = new THREE.BufferGeometry(), at = new Float32Array(n * 3), skin = new Float32Array(n * 3), glint = new Float32Array(n * 3), look = model().finishes[c.finish]; for (let i = 0; i < n; i++) { at.set([(c.at[i * 3] - x) * K, (c.at[i * 3 + 1] - y) * K, (c.at[i * 3 + 2] - z) * K], i * 3); skin.set([look[0], look[1], look[2]], i * 3); glint.set([look[3], look[4], c.open[i]], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(skin, 3)); /* rough, metal, open */ g.setAttribute('glint', new THREE.BufferAttribute(glint, 3)); g.setIndex(new THREE.BufferAttribute(c.index, 1)); return g;
}
const cut = new Map<number, Part[]>(), part = (c: Chunk, x: number): Part => ({ name: c.name, on: c.on, finish: c.finish, geo: shape(c, x) });
export function solids(i: number): Part[] { let q = cut.get(i); if (!q) cut.set(i, q = model().chunks.filter(c => c.key === i).map(c => part(c, lane(i)))); return q; }
let rails: Part[] | null = null; /** What the single key borrows from the whole piano. */
export const shared = (_: number): Part[] => rails ??= model().chunks.filter(c => c.group === 'slice').map(c => part(c, 0));
type Box = (xs: number[], zs: number[], ys: number[]) => THREE.Vector3[];
/** What the action view needs to know: see KIT in views/action.ts. */
export const KIT = { Y, Z, slot, travel: 0.036, rise: 127 * SWING * K, caught: 0.7, lift, solids, shared, metal: 'String', frameOf: (on: string, press: number, h: number, damp: number, _: number, i: number) => frameOf(on as Rides, press, h, damp, i),
  near: ['Hammer felt', 'Hammer core', 'Hammer shank', 'Hammer butt', 'Catcher', 'Backcheck', 'Bridle strap', 'Jack', 'Damper felt', 'Damper head', 'Hammer rail'], core: ['Key', 'Wippen', 'Capstan', 'Balance pin'], rest: ['Damper wire', 'Backcheck wire', 'Jack spring', 'Let-off screw', 'Let-off rail', 'Butt cushion', 'Wippen flange', 'Top rail'], behind: ['Keybed', 'Hammer rail', 'Top rail', 'Wippen rail', 'Butt rail', 'Let-off rail'], plain: 'Butt rail',
  view: (_: number, close: boolean, box: Box) => close ? box([-0.1, 0.1], [140, 262], [105, 372]) : box([-0.1, 0.1], [136, FRONT], [10, 380]), from: [[0.95, 0.14, 0.3], [0.92, 0.16, 0.36], [0.66, 0.31, 0.68]] };
