// One key's mechanism cut out of the piano, with a slice of everything that carries it. Each part is a named, closed solid.
import * as THREE from 'three';
import { setting } from '../audio/engine.ts';
import * as G from './parts.ts';
import { K, Y, Z, PIVOT, PIN, ROD, root, tip } from './parts.ts';

type P = [number, number]; type Finish = 'ply' | 'frame' | 'beech' | 'button' | 'maple' | 'keyWood' | 'alu' | 'aluLong' | 'sheet' | 'steel' | 'dark' | 'felt' | 'greenFelt' | 'card' | 'ivory' | 'ebony' | 'nylon';
/** What a part moves with. `bar` is the damper release bar, which only the pedal moves. */
export type Rides = 'still' | 'key' | 'hammer' | 'damper' | 'strap' | 'bar';
export type Part = { name: string; geo: THREE.BufferGeometry; on: Rides; finish?: Finish; /** Different from key to key. */ own?: boolean };
/** The cut faces nearest the viewer, the inner face of the harp support behind the mechanism, and the keybed's far edge, from the middle of the key. */
export const NEAR = 0.21, WALL = -0.32, BACK = -0.68;
const across = (pts: P[], a: number, b: number, o: Parameters<typeof G.prof>[2] = {}) => G.prof(pts, b - a, o).translate((a + b) / 2, 0, 0);
const block = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Screw or bolt standing on its thread, underside of the head at the origin. */
function screw(r: number, len: number, head: 'pan' | 'hex' = 'pan', wide = 2) {
  const n = Math.round(len / (r * 0.55)), v: THREE.Vector2[] = [new THREE.Vector2(0, -len), new THREE.Vector2(r * 0.7, -len)]; for (let k = 0; k < n; k++) v.push(new THREE.Vector2(r * (k % 2 ? 0.86 : 1), -len + (k + 0.6) / n * len)); v.push(new THREE.Vector2(r * 0.9, 0));
  if (head === 'pan') for (const [a, b] of [[wide, 0], [wide, 0.28], [wide * 0.86, 0.62], [wide * 0.5, 0.86], [0, 0.92]]) v.push(new THREE.Vector2(r * a, r * b)); else v.push(new THREE.Vector2(r * wide * 1.25, 0), new THREE.Vector2(r * wide * 1.25, r * 0.3), new THREE.Vector2(0, r * 0.3));
  const g = new THREE.LatheGeometry(v, 18); return head === 'pan' ? g : G.merge([g, G.rod(r * wide, r * 1.2, 6).translate(0, r * 0.9, 0)]);
}
/** A felt or card washer under a key, cut open towards the viewer so the pin shows. */
const washer = (r: number, top: number, low: number, sx: number, x: number, open: boolean) => { const a = open ? Math.PI / 3 : 0, s = new THREE.Shape(); if (open) { s.absarc(0, 0, r, a, Math.PI * 2 - a, false); s.absarc(0, 0, PIN + 0.001, Math.PI * 2 - a, a, true); s.closePath(); } else { s.absarc(0, 0, r, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, PIN + 0.001, 0, Math.PI * 2, true); s.holes.push(h); } return new THREE.ExtrudeGeometry(s, { depth: (low - top) * K, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(x, Y(low), Z(sx)); };
const pin = (top: number, low: number, sx: number, x: number) => G.merge([G.rod(PIN, (low - top - 2) * K, 18).translate(x, Y((top + 2 + low) / 2), Z(sx)), G.rod(PIN * 0.72, 2 * K, 18, PIN).translate(x, Y(top + 1), Z(sx))]);
/** Height of the pickup's bracket, which lies on the pickup rail. */
export const shelf = (i: number) => G.TINE_Y + (setting(i).offset * 10 - 0.018) / K;

/** Everything the piano does not already draw for this key. Coordinates are relative to the key's slot; moving parts are relative to their pivot. */
export function solids(i: number): Part[] {
  fixed ??= common(); let q = cut.get(i); if (!q) cut.set(i, q = own(i)); return [...fixed, ...q];
}
let fixed: Part[] | null = null; const cut = new Map<number, Part[]>();
const list = (own?: boolean) => { const out: Part[] = []; return { out, add: (name: string, finish: Finish, geo: THREE.BufferGeometry, on: Rides = 'still') => { out.push({ name, geo, on, finish, own }); } }; };
function common() {
  const { out, add } = list(), ped = G.pedestal();
  add('Keybed', 'ply', across(block(88, 446, 1290, 475), BACK, 0.3, { bevel: 0.004 }));
  // The key frame, notched on the near side to show the pin going down into it.
  add('Key frame', 'frame', G.merge([across(block(108, 420, 1070, 446), -NEAR, 0), across([[108, 420], [540, 420], [540, 442], [590, 442], [590, 420], [1070, 420], [1070, 446], [108, 446]], 0, NEAR)]));
  add('Front rail', 'beech', across([[108, 393.2], [250, 393.2], [262, 402], [262, 420], [108, 420]], -NEAR, NEAR, { bevel: 0.003 }));
  add('Balance rail', 'beech', G.merge([across([[530, 420], [530, 401], [533, 398.6], [649, 401], [652, 404], [652, 420]], -NEAR, 0), across([[530, 420], [530, 401], [533, 398.6], [540, 398.7], [540, 420]], 0, NEAR), across([[590, 399.8], [649, 401], [652, 404], [652, 420], [590, 420]], 0, NEAR)]));
  
  add('Balance pin', 'steel', pin(323, 440, 565, 0)); add('Balance rail felt', 'felt', washer(0.068, 391, 397.4, 565, 0, true)); add('Shim', 'card', washer(0.06, 397.4, 399.3, 565, 0, true));
  add('Back rail felt', 'felt', across(block(944, 413.8, 990, 420), -NEAR, NEAR, { bevel: 0.006 }));
  add('Action rail', 'alu', across(G.actionRail, WALL, NEAR, { bevel: 0.003, holes: G.actionHoles })); add('Action rail screw', 'steel', screw(0.021, 104 * K).translate(0.03, Y(338.5), Z(1049)));
  add('Harp support', 'aluLong', G.support(WALL, -1)); for (const z of [600, 1130]) add('Harp support screw', 'steel', screw(0.022, 24 * K, 'hex').translate(WALL - 0.22, Y(440), Z(z)));
  add('Harp support to action rail screw', 'steel', screw(0.0235, 0.24, 'hex').rotateZ(Math.PI / 2).translate(WALL - 0.035, Y(298), Z(1120)));
  add('Flange strip', 'dark', across([[1004, 266], [1033.4, 266], [1033.4, 287.4], [1004, 287.4]], -NEAR + 0.01, NEAR - 0.01, { bevel: 0.003 })); add('Flange screw', 'steel', screw(0.014, 40 * K).translate(0, Y(256.5), Z(1015)));
  add('Damper module', 'sheet', across(G.damperBand, -NEAR + 0.01, NEAR - 0.01)); add('Damper module screw', 'steel', screw(0.016, 14 * K).rotateX(0.49).translate(0.13, Y(262.4), Z(1179.7)));
  add('Release bar', 'alu', across(G.releaseBar, -0.28, NEAR, { bevel: 0.002, holes: G.releaseHole }), 'bar'); add('Release bar felt', 'greenFelt', across(G.releaseFelt, -0.28, NEAR), 'bar'); add('Pivot screw', 'steel', screw(0.014, 12 * K).translate(0.06, Y(187), Z(ROD[0])), 'bar');
  add('Pivot pin', 'steel', G.rod(ROD[2] * K, NEAR + 0.02 - WALL + 0.05, 24).rotateZ(Math.PI / 2).translate((NEAR + 0.02 + WALL - 0.05) / 2, Y(ROD[1]), Z(ROD[0]))); add('Pivot bushing', 'nylon', G.rod(0.066, 0.055, 28).rotateZ(Math.PI / 2).translate(WALL - 0.0175, Y(ROD[1]), Z(ROD[0])));
  
  
  
  add('Pedestal', 'keyWood', ped.block, 'key'); add('Pedestal felt', 'greenFelt', ped.felt, 'key');
  return out;
}
function own(i: number) {
  const { out, add } = list(true), r = root(i), t = tip(i), [px, pz] = G.pin(i), k = G.cutKey(i), rail = shelf(i), reach = setting(i).gap * 10 / K;
  add('Front pin', 'steel', pin(G.isBlack(i) ? 347 : 351, 414, pz, px));
  add('Front pin felt', 'greenFelt', washer(0.05, 388.9, 393.2, pz, px, false));
  add('Tone bar rail', 'maple', across(block(r - 124, G.RAIL_TOP, r - 30, 165), BACK + 0.04, NEAR, { bevel: 0.006 }));
  add('Pickup rail', 'maple', across(block(t + 78, rail, t + 172, 165), BACK + 0.04, NEAR, { bevel: 0.006 }));
  add('Harp screws', 'steel', G.merge([screw(0.022, 72 * K).translate(WALL - 0.19, Y(G.RAIL_TOP), Z(r - 77)), screw(0.022, (174 - rail) * K).translate(WALL - 0.19, Y(rail), Z(t + 125))]));
  add('Mounting screws', 'steel', G.merge(G.MOUNTS.map(m => G.rod(0.0135, 68 * K, 14).translate(0, Y(72) - 34 * K, Z(r + m)))));
  add('Pickup screw', 'steel', screw(0.016, 30 * K).translate(0, Y(rail) + 0.012, Z(t + reach + 0.62 / K)));
  add('Key', 'keyWood', k.wood, 'key');
  add('Key button', 'button', k.button, 'key');
  add('Bushing cloth', 'felt', k.cloth, 'key');
  add('Key cap', G.isBlack(i) ? 'ebony' : 'ivory', G.keyTop(i), 'key'); return out;
}
const made = new Map<string, THREE.BufferGeometry>(), once = (k: string, f: () => THREE.BufferGeometry) => { if (!made.has(k)) made.set(k, f()); return made.get(k)!.clone(); };
/** The parts every key has, which the piano draws itself. Here they are at rest, for labels and for checking what touches what. */
export function shared(i: number): Part[] {
  const g = G.generator(i), m = G.grommets(i), pu = G.pickup(), wide = armWidth(i), at = (geo: THREE.BufferGeometry) => geo.translate(0, Y(G.TINE_Y) - setting(i).offset * 10, Z(tip(i)) - setting(i).gap * 10), L = G.tines[i].L / 100, out: Part[] = [], add = (name: string, geo: THREE.BufferGeometry, on: Rides = 'still') => out.push({ name, geo, on });
  add('Tone bar', G.toneBar(i)); add('Tone generator', g.block); add('Tone generator bolt', g.bolt); add('Tine', G.merge([g.wire, G.rod(0.0105, L, 12).rotateX(Math.PI / 2).translate(0, Y(G.TINE_Y), Z(root(i)) - L / 2)])); add('Grommets', m.rubber); add('Grommet screws', m.screw);
  for (const c of G.MOUNTS) add('Mounting spring', once('mount', G.mountCoil).translate(0, Y(G.COIL_Y), Z(root(i) + c))); add('Tuning spring', once('tune', G.tuneCoil).translate(0, Y(G.TINE_Y), Z(root(i)) - G.tines[i].spring / 100));
  for (const p of [pu.pole, pu.bobbin, pu.winding, pu.arm]) add('Pickup', at(p));
  add('Hammer flange', once('flange', G.flange)); add('Hammer', once('hammer', G.hammer), 'hammer'); add('Hammer tip', once('tip', G.hammerTip), 'hammer'); add('Damper arm', once('arm', G.damperArm).scale(wide, 1, 1), 'damper'); add('Damper felt', once('felt', G.damperFelt).scale(wide, 1, 1), 'damper');
  add('Bridle strap', G.box(0.05, 1, 0.006), 'strap'); return out;
}
export const armWidth = (i: number) => (0.112 - 0.05 * i / 72) * 0.8;
/** The strap runs from the hammer's heel to the damper arm: its middle, slope and length for given turns of the two. */
export function strap(rh: number, drop: number) {
  const end = (p: readonly number[], [cx, cy]: readonly [number, number], a: number) => { const y = (cy - p[1]) * K, z = (cx - p[0]) * K; return [Y(cy) + y * Math.cos(a) - z * Math.sin(a), Z(cx) + z * Math.cos(a) + y * Math.sin(a)]; }, [y1, z1] = end([985, 257.5], PIVOT.hammer, rh), [y2, z2] = end([950, 187], PIVOT.damper, drop);
  return [(y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(z2 - z1, y2 - y1), Math.hypot(y2 - y1, z2 - z1)];
}
/** Where a moving part is, for a key pressed by `press`, a hammer `h` of the way up, a damper lowered by `damp` and the pedal. */
export function frameOf(on: Rides, press = 0, h = 0, damp = 0, pedal = 0) {
  const m = new THREE.Matrix4(), turn = (p: readonly number[], a: number) => m.makeRotationX(a).setPosition(0, Y(p[1]), Z(p[0]));
  if (on === 'key') return turn(PIVOT.key, G.REST + G.DIP * press); if (on === 'hammer') return turn(PIVOT.hammer, -G.SWING * h); if (on === 'damper') return turn(PIVOT.damper, G.CLEAR * damp);
  if (on === 'strap') { const [y, z, a, len] = strap(-G.SWING * h, G.CLEAR * damp); return m.makeRotationX(a).setPosition(0, y, z).multiply(new THREE.Matrix4().makeScale(1, len, 1)); }
  if (on === 'bar') return turn(ROD, pedal * G.TILT).multiply(new THREE.Matrix4().makeTranslation(0, -Y(ROD[1]), -Z(ROD[0]))); return m;
}
