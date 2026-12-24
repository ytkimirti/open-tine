// One key's action cut out of the reed piano, with a slice of everything that carries it. Each part is a named, closed solid.
import * as THREE from 'three';
import * as G from './parts.ts';
import { K, Y, Z, PIVOT, across } from './parts.ts';
import { LETOFF, SWING, TILT, floor, pushed, spin, turns, type Turns } from './linkage.ts';

export type Finish = 'ply' | 'pine' | 'beech' | 'maple' | 'keyWood' | 'alu' | 'cast' | 'steel' | 'dark' | 'felt' | 'greenFelt' | 'cream' | 'ivory' | 'ebony' | 'rubber' | 'nylon' | 'reed';
/** What a part moves with. `rail` is the damper rail, which only the pedal turns. */
export type Rides = 'still' | 'key' | 'whip' | 'fly' | 'spring' | 'hammer' | 'rod' | 'damper' | 'rail';
export type Part = { name: string; geo: THREE.BufferGeometry; on: Rides; finish: Finish; /** Different from key to key. */ own?: boolean };
/** The cut faces nearest the viewer, the frame behind the mechanism and the far edge of the keybed, from the middle of the key. */
export const NEAR = 0.13, WALL = -0.2, BACK = -0.42;

const at = (p: readonly number[], a: number, m = new THREE.Matrix4()) => m.makeRotationX(a).setPosition(0, Y(p[1]), Z(p[0])), step = new THREE.Matrix4(), ride = (parent: THREE.Matrix4, from: readonly number[], to: readonly number[], a: number, m: THREE.Matrix4) => m.copy(parent).multiply(step.makeRotationX(a).setPosition(0, (from[1] - to[1]) * K, (from[0] - to[0]) * K));
const TOE = [1098.5, 757.4], SEAT = 782.2, blank = () => Object.fromEntries((['still', 'key', 'whip', 'fly', 'spring', 'hammer', 'rod', 'damper', 'rail'] as Rides[]).map(k => [k, new THREE.Matrix4()])) as Record<Rides, THREE.Matrix4>;
/** Where every moving part of a key is, relative to its slot. */
export function frames(t: Turns, black: boolean, m = blank()) {
  at(black ? PIVOT.black : PIVOT.white, (black ? t.black : t.white) - TILT, m.key); at(PIVOT.whip, t.whip, m.whip); ride(m.whip, PIVOT.whip, PIVOT.fly, t.fly, m.fly); at(PIVOT.butt, t.butt, m.hammer); at(PIVOT.rail, t.rail, m.rail); ride(m.rail, PIVOT.rail, PIVOT.damper, t.damper, m.damper);
  const toe = spin([TOE[0], TOE[1]], PIVOT.fly, t.fly); ride(m.whip, PIVOT.whip, toe, 0, m.spring); m.spring.multiply(step.makeScale(1, (SEAT - toe[1]) * K / 0.129, 1));
  const a = spin([...PIVOT.rod], PIVOT.whip, t.whip), g = spin(spin([...PIVOT.grommet], PIVOT.damper, t.damper), PIVOT.rail, t.rail); at(a, Math.atan2(a[0] - g[0], a[1] - g[1]), m.rod); return m;
}
export const frameOf = (on: Rides, press = 0, h = 0, _damp = 0, pedal = 0, i = 24) => frames(turns(press, h, pedal), G.isBlack(i))[on];
/** What the action view names: the reed's own parts first, then the action's, as the service manual calls them. */
export const LABELS = { near: ['Reed', 'Solder', 'Reed screw', 'Pickup plate', 'Insulator', 'Reed bar', 'Hammer', 'Damper'], core: ['Butt', 'Fly', 'Whip', 'Let-off screw', 'Damper lever', 'Connecting rod', 'Main rail', 'Capstan screw', 'Key', 'Balance pin'], rest: ['Hammer rail', 'Butt flange', 'Whip flange', 'Damper rail', 'Damper flange', 'Grommet', 'Jack spring', 'Front pin', 'Balance rail'], behind: ['Action frame', 'Keybed', 'Front rail'] };
/** What has to fit in the picture: the whole action, or the reed and its slot. */
export const view = (i: number, near: boolean, box: (xs: number[], zs: number[], ys: number[]) => THREE.Vector3[]) => near ? box([WALL, NEAR], [926, Math.max(1062, G.tip(i) + 16)], [541, 622]) : [...box([BACK, NEAR], [344, 1304], [815, 848]), ...box([WALL, NEAR], [900, 1290], [522, 560])];
/** How high the fly holds the hammer for a key pressed this far. */
export const lift = pushed;
/** Metres along the hammer tip's arc, and how fast it rises at the reed per unit of swing, world units. */
export const TRAVEL = 0.0268, RISE = 149.5 * SWING * K, CHECK = floor(1, true); export { LETOFF, floor };

const list = (own?: boolean) => { const out: Part[] = []; return { out, add: (name: string, finish: Finish, geo: THREE.BufferGeometry, on: Rides = 'still') => { out.push({ name, geo, on, finish, own }); } }; };
let fixed: Part[] | null = null;
/** Everything the piano does not already draw for this key. */
export const solids = (i: number): Part[] => [...fixed ??= common(), ...own(i)];
function common() {
  const { out, add } = list(), A = WALL, B = NEAR;
  add('Keybed', 'ply', across(G.keybed, BACK, 0.2, { bevel: 0.004 })); for (const r of [G.frontRim, G.backRim]) add('Keybed', 'pine', across(r, BACK, 0.2, { bevel: 0.003 }));
  add('Front rail', 'beech', across(G.frontRail, BACK, 0.17, { bevel: 0.003 })); add('Balance rail', 'beech', across(G.balanceRail, BACK, 0.17, { bevel: 0.003 }));
  add('Key cloth', 'greenFelt', across(G.keyCloth, A, B, { bevel: 0.004 })); add('Whip stop rail', 'greenFelt', across(G.whipStop, A, B, { bevel: 0.003 }));
  add('Action frame', 'cast', across(G.frame, WALL - 0.05, WALL, { bevel: 0.004, holes: G.frameHoles, round: 3 }));
  add('Main rail', 'maple', across(G.mainRail, A, B, { bevel: 0.003 })); add('Hammer rail', 'maple', across(G.hammerRail, A, B, { bevel: 0.002 })); add('Hammer rail felt', 'felt', across(G.hammerRailFelt, A, B));
  add('Reed bar', 'cast', across(G.casting, A, B, { bevel: 0.003 }));
  add('Damper rail', 'maple', across(G.damperRail, A, B, { at: PIVOT.rail, bevel: 0.003 }), 'rail'); add('Damper rail', 'greenFelt', across(G.damperRailFelt, A, B, { at: PIVOT.rail }), 'rail'); add('Damper rail pin', 'steel', G.rod(0.016, B - WALL + 0.07, 16).rotateZ(Math.PI / 2).translate((B + WALL - 0.05) / 2, Y(PIVOT.rail[1]), Z(PIVOT.rail[0])));
  return out;
}
function own(i: number) {
  const { out, add } = list(true), h = i < 32 ? 0 : 1, black = G.isBlack(i), [px, pz] = G.frontPin(i), bp = G.pivotOf(i), s = -G.slot(i);
  add('Pickup plate', 'alu', G.comb(h, i, i).translate(s, 0, 0));
  add('Reed bar', 'cast', G.backBar(h, G.slot(i) + WALL, G.slot(i) + NEAR).translate(s, 0, 0)); const w = G.post(i + 0.5, G.POSTS[h ? 5 : i < 12 ? 0 : 1][1]); add('Insulator', 'nylon', w.white.translate(s, 0, 0)); add('Pickup screw', 'steel', w.steel.translate(s, 0, 0));
  add('Reed', 'reed', G.reedBase(i)); add('Reed bar', 'cast', G.pad(i));
  add('Balance pin', 'steel', G.pinAt(black ? 729 : 726, 806, bp[0])); add('Balance rail felt', 'greenFelt', G.punching(0.038, (783 - bp[1]) * K).translate(0, Y(784), Z(bp[0])));
  add('Front pin', 'steel', G.pinAt(752, 806, pz).translate(px, 0, 0)); add('Front pin felt', 'greenFelt', G.punching(0.062, (black ? 5.4 : 6) * K).translate(px, Y(black ? 790 : 786), Z(pz)));
  add('Key', 'keyWood', G.keyBody(i, true), 'key'); add('Key', 'cream', G.keyPad(i), 'key'); add('Key cap', black ? 'ebony' : 'ivory', G.keyTop(i), 'key'); return out;
}
/** The parts every key has, which the piano draws itself. Here they are at rest, for labels and for checking what touches what. */
export function shared(i: number): Part[] {
  const { out, add } = list(), b = G.buttFelt(), f = G.flange(), y = G.fly(), w = G.whip(), v = G.whipFlange(), l = G.link(), d = G.damperFlange(), q = G.letOff(), r = G.reedStill(i);
  add('Reed', 'reed', r.reed); add('Solder', 'reed', r.solder); add('Reed screw', 'steel', G.reedScrew());
  add('Hammer', 'maple', G.shank(), 'hammer'); add('Hammer', 'cream', G.hammerFelt(), 'hammer'); add('Butt', 'maple', G.butt(), 'hammer'); add('Butt', 'felt', b.stop, 'hammer'); add('Butt', 'greenFelt', b.tooth, 'hammer'); add('Butt flange', 'maple', f.wood); add('Butt flange screw', 'steel', f.steel);
  add('Fly', 'maple', y.wood, 'fly'); add('Fly', 'dark', y.felt, 'fly'); add('Jack spring', 'steel', G.jackSpring(), 'spring'); add('Whip', 'maple', w.wood, 'whip'); add('Capstan screw', 'steel', w.steel, 'whip'); add('Whip flange', 'maple', v.wood); add('Whip flange screw', 'steel', v.steel); add('Let-off screw', 'steel', q.steel);
  add('Connecting rod', 'maple', l.wood, 'rod'); add('Damper screw', 'steel', l.steel, 'rod'); add('Damper lever', 'maple', G.lever(), 'damper'); add('Damper lever', 'felt', G.leverFelt(), 'damper'); add('Damper', 'cream', G.damperFelt(i), 'damper'); add('Grommet', 'rubber', G.grommet(), 'damper'); add('Grommet', 'steel', G.clip(), 'damper'); add('Damper flange', 'maple', d.wood, 'rail'); add('Damper flange screw', 'steel', d.steel, 'rail'); return out;
}
