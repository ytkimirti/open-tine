// Geometry of the reed piano, from figure 2 of the Wurlitzer 200 series service manual. World units are 100 mm.
// Profiles are in that drawing's pixels, 0.495 mm each, with everything at rest. Reeds have the sizes in src/model/reeds.json.
import * as THREE from 'three';
import * as T from '../parts.ts';
import { reeds, setting, tines, KEYS, middle } from '../../audio/engine.ts';
import { BUTT, FLY, PIVOT, REED, SCREW, STOP, STRIKE, SWING, TILT, arc, spin, type P } from './linkage.ts';
export { PIVOT, STRIKE, SWING }; export { tines }; export const { box, rod, merge, isBlack, coil } = T;

export const K = 0.00495, PITCH = 0.13953, WHITE = PITCH * KEYS / 38, HALF = 5.08, WIDE = 9.24;
export const Y = (sy: number) => (843 - sy) * K, Z = (sx: number) => (825 - sx) * K, slot = (i: number) => (i - 31.5) * PITCH;
const S = K / T.K, sc = ([x, y]: readonly [number, number]): P => [x * S, y * S];
/** A side profile drawn out across the keyboard, centred on x = 0, with the drawing point `at` at the origin. */
export const prof = (pts: P[], width: number, o: { at?: readonly [number, number]; bevel?: number; round?: number; holes?: P[][] } = {}) => T.prof(pts.map(sc), width, { ...o, at: sc(o.at ?? [825, 843]), round: (o.round ?? 0) * S, holes: o.holes?.map(h => h.map(sc)) });
/** The same between two places along the keyboard. */
export const across = (pts: P[], a: number, b: number, o: Parameters<typeof prof>[2] = {}) => prof(pts, b - a, o).translate((a + b) / 2, 0, 0);
export const block = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** One solid between two others that pivot on it: a full-width body with a tongue, or a body with two ears. */
const pair = (pts: P[], a: number, b: number, o: Parameters<typeof prof>[2]) => [across(pts, a, b, o), across(pts, -b, -a, o)];
const pinned = ([x, y]: readonly number[], [ax, ay]: readonly number[], r: number, w: number) => rod(r, w, 12).rotateZ(Math.PI / 2).translate(0, (y - ay) * K, (x - ax) * K);

/** Clamped edge and tip of each reed along the drawing, and how much it leans so that its tip sits in its slot as the sound engine says. */
export const root = (i: number) => STRIKE - reeds[i].strike * 0.01 / K, tip = (i: number) => root(i) + reeds[i].L * 0.01 / K;
/** The plates sit this much above the reeds' clamped ends, about as far as the reeds rest below the middle of their slots, so most tips barely lean. */
const RAISED = 0.006;
export const lean = (i: number) => ((setting(i).offset - middle(i)) * 10 + RAISED) / (reeds[i].L / 100);
/** Middle of a reed's thickness at the clamp, and of the pickup plate. The plate is 1.55 mm thick. */
export const reedY = (i: number) => Y(REED) + reeds[i].thick[0] / 200, PLATE = 0.0155, PLATE_Y = Y(REED) + 0.0028 + RAISED;
/** Cast solder: 8.9 mg per cubic millimetre, a flat-topped pyramid as long as the engine says. */
export const solderTall = (i: number) => reeds[i].solder / 8.9 / (0.62 * reeds[i].width * reeds[i].pyramid) / 100;
/** Top of the reed where the damper sits. */
export const top = (i: number) => reedY(i) + reeds[i].thick[1] / 200 + (reeds[i].thick[0] - reeds[i].thick[1]) / 200 * (1 - reeds[i].strike / reeds[i].L) + lean(i) * reeds[i].strike / 100;

// Action.
export const W = 0.084;
export const butt = () => { const at = PIVOT.butt, o = { at, bevel: 0.004 }, all = BUTT.map(([x, y]): P => x === 1097 ? [1094.6, y + 1] : x === 1112 && y > 660 ? [1109.4, y + 1] : [x, y]), side = all.filter(([x]) => x < 1140); return merge([across(all, -0.023, 0.023, { at }), ...pair([...side.slice(0, 2), [1140, 623.6], [1140, 651], ...side.slice(2)], 0.0232, W / 2, o)]); };
export const buttFelt = () => { const at = PIVOT.butt; return { stop: prof(STOP, 0.05, { at, bevel: 0.003 }), tooth: across([[1094.7, 651], [1096.7, 649.9], [1111.5, 672.8], [1109.5, 674]], -0.035, 0.035, { at }) }; };
/** Drawn with the hammer up, its shank upright under the reed, then turned down to rest. */
const up = (g: THREE.BufferGeometry) => g.rotateX(SWING), HEAD = { at: PIVOT.butt };
export const shank = () => up(merge([prof([[1002.5, 646], [1004, 600], [1005.6, 573.5], [1007.4, 573.5], [1009, 600], [1010.5, 646]], 0.05, { ...HEAD, bevel: 0.004 })]));
export const hammerFelt = () => up(prof([[1006, REED], [1002.5, 567.4], [998.6, 571.5], [996.4, 578], [996, 587], [997.8, 596], [1001.4, 603.4], [1003.6, 603], [1004.4, 598], [1005.4, 575], [1007.6, 575], [1008.6, 598], [1009.4, 603], [1011.6, 603.4], [1015, 596], [1016.6, 587], [1016.2, 578], [1013.6, 571.5], [1009.6, 567.4]], 0.08, { ...HEAD, bevel: 0.006, round: 3 }));
export const flange = () => ({ wood: merge([across(block(1169, 621, 1196, 636), -0.06, 0.06, { bevel: 0.004 }), ...pair([[1149, 621], [1169.2, 621], [1169.2, 636], [1149, 636], [1146, 631], [1146, 626]], 0.026, 0.06, { bevel: 0.003, round: 2 })]), steel: merge([screwAt(1182.5, 621, 0.031), rod(0.009, 0.126, 12).rotateZ(Math.PI / 2).translate(0, Y(PIVOT.butt[1]), Z(PIVOT.butt[0]))]) });
/** Slotted screw with its head on the drawing point, going down, or back into a rail when `back` is set. */
function screwAt(x: number, y: number, r: number, back = 0, len = 0.09) {
  const head = new THREE.LatheGeometry([[0, -len], [r * 0.42, -len], [r * 0.42, 0], [r, 0], [r, r * 0.22], [r * 0.82, r * 0.5], [r * 0.45, r * 0.66], [0, r * 0.7]].map(([a, b]) => new THREE.Vector2(a, b)), 20); if (back) head.rotateX(-Math.PI / 2 * back); return head.translate(0, Y(y), Z(x));
}
/** Draw a counterclockwise outline in by d pixels, so parts that rest on each other do not share a surface. */
const inset = (q: P[], d: number): P[] => q.map((p, i) => { const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], l = Math.hypot(...u), m = Math.hypot(...v), n = [-u[1] / l - v[1] / m, u[0] / l + v[0] / m], k = 2 * d / Math.max(0.6, n[0] ** 2 + n[1] ** 2); return [p[0] + n[0] * k, p[1] + n[1] * k]; });
const FLYWOOD: P[] = inset(FLY, 0.25).map(([x, y], k) => k < 2 ? [x, y + 1.4] : [x, y]);
export const fly = () => { const at = PIVOT.fly, w = merge([prof(FLYWOOD, 0.04, { at, bevel: 0.003 })]), f = prof([[1088.4, 739.2], [1107.6, 739.7], [1107.6, 740.95], [1088.4, 740.45]], 0.036, { at }); return { wood: w, felt: f }; };
const SPRING = 0.129; export const jackSpring = () => coil(6, 0.0165, SPRING - 0.008, 0.0028, 10, 5).rotateX(Math.PI / 2).translate(0, -SPRING / 2, 0);
export const whip = () => {
  const at = PIVOT.whip, front: P[] = [[1020, 752.5], [1077.5, 751], [1081.5, 756], [1088, 782]], low: P[] = [[1072.5, 790], [1059, 763.5], [1020, 763.5]];
  return { wood: merge([across([...front, [1107, 782], [1108, 774], [1133, 774], [1136, 768.5], [1180, 768], [1185, 766.5], [1194, 766.5], [1199, 768], [1249, 768.5], [1249, 784.5], ...low], -0.021, 0.021, { at }), ...pair([...front, [1103, 782], [1106.5, 772], ...arc(1117.5, 761, 12.5, 200, 20, 10), [1132, 766], [1140, 768.5], [1171, 769], [1171, 787], ...low], 0.0212, W / 2, { at, bevel: 0.003 })]),
    steel: merge([rod(0.011, 0.128, 12).translate(0, (at[1] - 755) * K, (at[0] - 1039.5) * K), rod(0.034, 0.03, 6).translate(0, (at[1] - 767.4) * K, (at[0] - 1039.5) * K), new THREE.LatheGeometry([[0, 0], [0.014, 0.0015], [0.0245, 0.0054], [0.0265, 0.013], [0, 0.013]].map(([a, b]) => new THREE.Vector2(a, b)), 20).translate(0, (at[1] - 771.5) * K, (at[0] - 1039.5) * K), pinned(at, PIVOT.fly, 0.009, W - 0.002)]) };
};
export const whipFlange = () => ({ wood: merge([across(block(1183, 729.5, 1197, 761), -0.057, 0.057, { bevel: 0.003 }), ...pair([[1183, 761], [1197, 761], [1197, 781], [1194, 785], [1186, 785], [1183, 781]], 0.0235, 0.057, { bevel: 0.003 })]), steel: merge([screwAt(1197, 748, 0.03, 1, 0.12), rod(0.009, 0.119, 12).rotateZ(Math.PI / 2).translate(0, Y(PIVOT.whip[1]), Z(PIVOT.whip[0]))]) });
/** Damper connecting rod: wood below, forked on to the whip, a long screw above that passes through the lever's grommet. */
export const link = () => { const at = PIVOT.rod; return { wood: merge([prof(block(1235, 596, 1247, 764), 0.076, { at, bevel: 0.004 }), ...pair([[1235, 764], [1247, 764], [1247, 782], [1244, 786], [1238, 786], [1235, 782]], 0.0225, 0.038, { at })]), steel: merge([rod(0.0095, 0.3, 12).translate(0, (at[1] - 568) * K, 0), rod(0.026, 0.02, 18, 0.03).translate(0, (at[1] - 533.2) * K, 0), box(0.045, 0.004, 0.006, 0, (at[1] - 531) * K, 0), pinned(at, at, 0.0085, 0.078)]) }; };
const LEVER: P[] = [[986.5, 545], [987, 539], [1012, 530.5], [1230, 530.5], [1230, 556], [1196.5, 556], [1190, 550.5], [1124, 550.5], [1117.5, 544], [1080, 544], [1067, 539.8], [1050, 538], [1035, 539.8], [1024, 545]];
export const lever = () => { const at = PIVOT.damper, o = { at, bevel: 0.003 }; return merge([across(LEVER, -0.025, 0.025, { at }), ...pair([...LEVER.slice(0, 3), [1159, 530.5], [1159, 550.5], ...LEVER.slice(7)], 0.0252, 0.044, o), ...pair([[1189, 530.5], [1230, 530.5], [1230, 556], [1196.5, 556], [1190, 550.5], [1189, 550.5]], 0.0252, 0.044, o)]); };
/** Felt under the lever's front, as tall as the gap down to its own reed. */
export const damperFelt = (i: number) => prof([[996.4, 545], [Math.min(1019, STRIKE + 11.5), 545], [Math.min(1019, STRIKE + 11.5), 842.8 - top(i) / K], [996.4, 842.8 - top(i) / K]], 0.086 - 0.0003 * i, { at: PIVOT.damper, bevel: 0.004 });
export const leverFelt = () => prof([[1000, 529.8], [1013, 525.6], [1021, 525.6], [1021, 530.4], [1012.2, 530.4], [1001, 534.2]], 0.086, { at: PIVOT.damper, bevel: 0.003 });
export const grommet = () => new THREE.LatheGeometry([[0.0145, -0.018], [0.04, -0.018], [0.04, -0.007], [0.029, -0.004], [0.029, 0.004], [0.04, 0.007], [0.04, 0.018], [0.0145, 0.018], [0.0145, -0.018]].map(([a, b]) => new THREE.Vector2(a, b)), 22).translate(0, (PIVOT.damper[1] - 542) * K, (PIVOT.damper[0] - 1241) * K);
/** Wire clip that ties the grommet to the end of the lever. */
export const clip = () => { const at = PIVOT.damper, y = (at[1] - 542) * K, z = (x: number) => (at[0] - x) * K, bend = [[0.026, 1220], [0.026, 1231], [0.03, 1236], [0.033, 1241], [0.024, 1246.5], [0, 1248.6], [-0.024, 1246.5], [-0.033, 1241], [-0.03, 1236], [-0.026, 1231], [-0.026, 1220]].map(([x, s]) => new THREE.Vector3(x, y, z(s))); return capped(new THREE.CatmullRomCurve3(bend), 40, 0.0052, 7); };
/** A tube along a curve, closed at both ends. */
export function capped(c: THREE.Curve<THREE.Vector3>, n: number, r: number, m = 8) {
  const g = new THREE.TubeGeometry(c, n, r, m), p = g.attributes.position, end = (k: number, flip: boolean) => { const q: number[] = [], v = (j: number) => [p.getX(k * (m + 1) + j), p.getY(k * (m + 1) + j), p.getZ(k * (m + 1) + j)]; for (let j = 1; j + 1 < m; j++) q.push(...v(0), ...v(flip ? j + 1 : j), ...v(flip ? j : j + 1)); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); e.computeVertexNormals(); return e; };
  return merge([g, end(0, false), end(n, true)]);
}
export const damperFlange = () => ({ wood: merge([across(block(1166, 557, 1180, 584), -0.056, 0.056, { at: PIVOT.rail, bevel: 0.003 }), ...pair([[1166, 557], [1180, 557], [1180, 537], [1177, 533], [1169, 533], [1166, 537]], 0.0275, 0.056, { at: PIVOT.rail, bevel: 0.003 })]), steel: merge([screwAt(1180, 571, 0.03, 1, 0.1).translate(0, -Y(PIVOT.rail[1]), -Z(PIVOT.rail[0])), pinned(PIVOT.rail, PIVOT.damper, 0.009, 0.118)]) });

// Rails, all in one piece across the keyboard.
export const mainRail: P[] = [[1167.5, 636], [1197, 636], [1197, 729.5], [1183, 729.5], [1183, 761], [1170, 754], [1159, 745], [1159, 675], [1167.5, 675]];
export const hammerRail: P[] = [[1051.5, 699], [1084, 690.4], [1085, 697.5], [1107.5, 697.5], [1107.5, 715], [1051.5, 715]], hammerRailFelt: P[] = [[1051.5, 694.4], [1083, 686], [1084, 690.4], [1051.5, 699]];
export const damperRail: P[] = [[1126.5, 557.5], [1165.8, 557.5], [1165.8, 596], [1126.5, 596]], damperRailFelt: P[] = [[1127, 550.7], [1147, 550.7], [1147, 557.5], [1127, 557.5]];
export const casting: P[] = [[921, 566.5], [953, 566.5], [955, 578.5], [983.5, 578.5], [983.5, 661], [977, 661], [974, 606], [930, 606], [927.5, 661], [921, 661]];
export const letOff = () => ({ steel: merge([prof(SCREW, 0.052, { bevel: 0.006 }), rod(0.012, 0.16, 12).translate(0, Y(706), Z(1097.5)), rod(0.028, 0.026, 6).translate(0, Y(720.5), Z(1097.5))]) });
/** Pad under each reed, cast on to the bar and cut square where the reed is let go. */
export const pad = (i: number) => prof([[952, 566.5], [root(i), 566.5], [root(i), 572], [Math.min(root(i) - 1, 983), 580], [952, 580]], 0.092, {});
/** The part of a reed that does not move: the eye under its screw and the neck down to the clamped edge. */
export function reedBase(i: number) {
  const s = new THREE.Shape(), w = reeds[i].width / 200, e = 938.5, r = 0.052, z = (x: number) => (x - e) * K, a = 0.62;
  s.moveTo(r * Math.sin(a), r * Math.cos(a)); const n = z(966); s.bezierCurveTo(w * 1.5, r * 1.5, w, n * 0.7, w, n); s.lineTo(w, z(root(i))); s.lineTo(-w, z(root(i))); s.lineTo(-w, n); s.bezierCurveTo(-w, n * 0.7, -w * 1.5, r * 1.5, -r * Math.sin(a), r * Math.cos(a)); s.absarc(0, 0, r, Math.PI / 2 + a, Math.PI * 2.5 - a, false);
  return new THREE.ExtrudeGeometry(s, { depth: reeds[i].thick[0] / 100, bevelEnabled: false, curveSegments: 18 }).rotateX(-Math.PI / 2).translate(0, Y(REED), Z(e));
}
/** Flanged hex screw that clamps a reed. */
export const reedScrew = (y = REED - 1.7) => merge([new THREE.LatheGeometry([[0, -0.1], [0.017, -0.1], [0.017, 0], [0.05, 0], [0.05, 0.005], [0.036, 0.012], [0, 0.012]].map(([a, b]) => new THREE.Vector2(a, b)), 26).translate(0, Y(y), Z(938.5)), rod(0.032, 0.036, 6).translate(0, Y(y) + 0.028, Z(938.5)), rod(0.021, 0.004, 18).translate(0, Y(y) + 0.047, Z(938.5))]);
/** The free part of a reed as it stands still, and its solder. */
export function reedStill(i: number) {
  const q = reeds[i], w = q.width / 200, L = q.L / 100, s0 = L - q.pyramid / 100, h = solderTall(i), t = (s: number) => (q.thick[0] + (q.thick[1] - q.thick[0]) * s / L) / 200, hull = (st: [number, number, number, number, number][]) => loft(st.map(([s, a, b, lo, hi]) => ({ z: -s, pts: [[-a, lo], [a, lo], [b, hi], [-b, hi]] as P[] })));
  const set = (g: THREE.BufferGeometry) => g.rotateX(lean(i)).translate(0, reedY(i), Z(root(i)));
  return { reed: set(hull([[0, w, w, -t(0), t(0)], [L, w, w, -t(L), t(L)]])), solder: set(hull([[s0, w, w * 0.96, t(s0), t(s0) + 0.0004], [s0 + q.pyramid * 0.003, w, w * 0.5, t(L), t(L) + h], [L - q.pyramid * 0.0018, w, w * 0.5, t(L), t(L) + h], [L, w, w * 0.96, t(L), t(L) + 0.0004]])) };
}
/** A closed solid through four-sided sections. */
function loft(st: { z: number; pts: P[] }[]) {
  const pos: number[] = [], quad = (...v: number[][]) => { const [a, b, c, d] = v; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }, at = (k: number, j: number) => [...st[k].pts[j % 4], st[k].z];
  for (let k = 0; k + 1 < st.length; k++) for (let j = 0; j < 4; j++) quad(at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)); quad(at(0, 0), at(0, 1), at(0, 2), at(0, 3)); const n = st.length - 1; quad(at(n, 3), at(n, 2), at(n, 1), at(n, 0));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** Two pickup plates, one for each reed bar: a comb whose slots the reed tips swing through. */
export const HALVES = [[0, 31], [32, 63]] as const, SLOT_END = 1.3 / 0.495;
const FRONT = HALVES.map(([a, b]) => { const f = (i: number) => (tip(b) - tip(a)) / (b - a) * (i - a) + tip(a); let drop = 5.7; for (let i = a; i <= b; i++) drop = Math.max(drop, f(i) - tip(i) + 6.2); return (i: number) => f(i) - drop; });
export const BACK = [1125, 1096] as const, combFront = (i: number) => FRONT[i < 32 ? 0 : 1](i);
export function comb(h: 0 | 1, a: number = HALVES[h][0], b: number = HALVES[h][1], back: number = BACK[h]) {
  const s = new THREE.Shape(), x0 = slot(a) - PITCH / 2 + 0.006, x1 = slot(b) + PITCH / 2 - 0.006, f = FRONT[h], z = (sx: number) => (sx - 825) * K, line = (x: number) => z(f(x / PITCH + 31.5)); s.moveTo(x1, z(back)); s.lineTo(x0, z(back)); s.lineTo(x0, line(x0));
  for (let i = a; i <= b; i++) { const w = (reeds[i].width / 2 + reeds[i].side) / 100, x = slot(i); s.lineTo(x - w, line(x - w)); s.lineTo(x - w, z(tip(i) + SLOT_END)); s.lineTo(x + w, z(tip(i) + SLOT_END)); s.lineTo(x + w, line(x + w)); }
  s.lineTo(x1, line(x1)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: PLATE, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, PLATE_Y - PLATE / 2, 0);
}
/** The casting's back bar, which carries the plate on insulating posts. It keeps clear of the reeds above it. */
export const barFront = (h: 0 | 1, x: number) => { const k = Math.min(HALVES[h][1], Math.max(HALVES[h][0], x / PITCH + 31.5)), i = Math.floor(k), j = Math.min(HALVES[h][1], i + 1); return Math.max(tip(i) + (tip(j) - tip(i)) * (k - i) + 4, BACK[h] - 26); };
export function backBar(h: 0 | 1, x0: number, x1: number, top = 581, low = 604) {
  const s = new THREE.Shape(), z = (sx: number) => (sx - 825) * K; s.moveTo(x1, z(BACK[h] - 0.6)); s.lineTo(x0, z(BACK[h] - 0.6)); for (let k = 0; k <= 32; k++) { const x = x0 + (x1 - x0) * k / 32; s.lineTo(x, z(barFront(h, x))); } s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: (low - top) * K, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, Y(low), 0);
}
/** Where the plates are held down: between two keys, in the drawing's depth. */
export const POSTS: [number, number][] = [[5.5, 1115], [13.5, 1111], [21.5, 1110], [29.5, 1110], [34.5, 1083], [43.5, 1083], [52.5, 1083], [61.5, 1083]];
export const post = (k: number, sx: number) => { const x = slot(k), low = Y(581), t = PLATE_Y - PLATE / 2; return { white: merge([rod(0.045, t - low, 22).translate(x, (t + low) / 2, Z(sx)), rod(0.045, 0.006, 22).translate(x, PLATE_Y + PLATE / 2 + 0.003, Z(sx))]), steel: merge([rod(0.028, 0.024, 6).translate(x, PLATE_Y + PLATE / 2 + 0.018, Z(sx)), rod(0.038, 0.004, 22).translate(x, PLATE_Y + PLATE / 2 + 0.008, Z(sx))]) }; };

// Keys. They are drawn level and turned to the slope they rest at.
export const pivotOf = (i: number) => isBlack(i) ? PIVOT.black : PIVOT.white;
/** Height over the key's underside, in pixels. */
const STICK = 43, CAP = 3.2;
export function plan(i: number) {
  let w = 0; for (let k = 0; k < i; k++) if (!isBlack(k)) w++;
  const x0 = slot(i), left = -19 * WHITE + w * WHITE + 0.005 - x0, right = left + WHITE - 0.01, gap = 0.066;
  return { left, right, nl: i > 0 && isBlack(i - 1) ? Math.max(left, slot(i - 1) + gap - x0) : left, nr: i < KEYS - 1 && isBlack(i + 1) ? Math.min(right, slot(i + 1) - gap - x0) : right };
}
export const PIN = 0.0175, frontPin = (i: number): P => { const p = plan(i); return isBlack(i) ? [0, 540] : [(p.left + p.right) / 2, 455]; };
const slab = (p: P[], px: number, top: number, low: number, bevel = 0) => { const s = new THREE.Shape(); p.forEach(([x, sx], k) => k ? s.lineTo(x, (sx - px) * K) : s.moveTo(x, (sx - px) * K)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: (top - low) * K - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, low * K + bevel, 0); };
/** The spruce stick: wide under its cap, cranked over to line up with its whip, thin at the tail. `cut` opens the near side at both pins. */
export function keyBody(i: number, cut = false) {
  const half = 0.05, black = isBlack(i), e = 0.004, { left, right, nl, nr } = plan(i), px = pivotOf(i)[0], [fx, fz] = frontPin(i), d = 0.0245;
  const bite = (edge: number, x: number, z: number, r: number): P[] => cut ? [[edge, z - r - 4], [x, z - r - 4], [x, z - r], [x - d, z - r], [x - d, z + r], [x, z + r], [x, z + r + 5], [edge, z + r + 5]] : [], fr = 9;
  const p: P[] = black ? [[-half, 516], [half, 516], ...bite(half, fx, fz, fr), ...bite(half, 0, px, 8), [half, 889], [-half, 889]] : [[left + e, 405], [right - e, 405], ...bite(right - e, fx, fz, fr), [right - e, 505], [nr - e, 505], [nr - e, 699], [half, 733], ...bite(half, 0, px, 8), [half, 889], [-half, 889], [-half, 733], [nl + e, 699], [nl + e, 505], [left + e, 505]];
  return merge([slab(p, px, STICK, 0), prof([[889, 777 - STICK], [889, 777], [1058, 777], [1060, 774], [1060, 759], [965, 758]], 2 * half, { at: [px, 777] })]);
}
/** Pad at the tail that the capstan rests on. */
export const keyPad = (i: number) => { const p = pivotOf(i), q = ([[1022, 771.7], [1061.5, 771.7], [1061.5, 0], [1022, 0]] as P[]).map(v => spin(v, p, TILT)); return prof([q[0], q[1], [q[1][0], p[1] - 18], [q[0][0], p[1] - 18.6]], 0.088, { at: p, bevel: 0.003 }); };
/** Red bushing round the balance pin, on top of the key. */
export const bushing = (i: number) => { const s = new THREE.Shape(), h = new THREE.Path(); s.moveTo(-0.034, -0.05); s.lineTo(0.034, -0.05); s.lineTo(0.034, 0.05); s.lineTo(-0.034, 0.05); s.closePath(); h.absarc(0, 0, PIN + 0.002, 0, Math.PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, STICK * K, 0); };
export function keyTop(i: number) {
  const px = pivotOf(i)[0], z = (sx: number) => (px - sx) * K, top = STICK * K;
  if (isBlack(i)) { // a sharp: slanted front, softly rounded along its top
    const w = 0.052, h = 24 * K, st = ([[514.5, 0, 1], [515.5, 0, 1], [528, 0.86, 0.86], [536, 1, 0.8], [688, 1, 0.8], [691.5, 0.93, 0.8]] as const).map(([sx, u, n]) => ({ z: z(sx), pts: [[-w, top - 0.004], [w, top - 0.004], [w * n, top + 0.004 + h * u * 0.9], [w * n * 0.82, top + 0.004 + h * u], [-w * n * 0.82, top + 0.004 + h * u], [-w * n, top + 0.004 + h * u * 0.9]] as P[] }));
    return hull(st);
  }
  const { left, right, nl, nr } = plan(i), s = new THREE.Shape(), r = 0.014, f = -z(400), b = -z(697), n = -z(503);
  s.moveTo(left, f + r); s.quadraticCurveTo(left, f, left + r, f); s.lineTo(right - r, f); s.quadraticCurveTo(right, f, right, f + r); s.lineTo(right, n); if (nr < right) s.lineTo(nr, n); s.lineTo(nr, b); s.lineTo(nl, b); if (nl > left) s.lineTo(nl, n); s.lineTo(left, n); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: CAP * K - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelOffset: -0.004, bevelSegments: 2, curveSegments: 3 }).rotateX(-Math.PI / 2).translate(0, top + 0.0044, 0);
  return merge([g, box(WHITE - 0.016, STICK * K - 0.004, 0.012, (left + right) / 2, top / 2 + 0.002, z(405) + 0.0065)]);
}
/** A closed solid through convex sections of any one count, creased at every edge. */
function hull(st: { z: number; pts: P[] }[]) {
  const m = st[0].pts.length, pos: number[] = [], at = (k: number, j: number) => [...st[k].pts[(j + m) % m], st[k].z], tri = (...v: number[][]) => { const [a, b, c] = v.map(q => new THREE.Vector3(...q as [number, number, number])); if (b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-10) for (const q of v) pos.push(...q); };
  for (let k = 0; k + 1 < st.length; k++) for (let j = 0; j < m; j++) { tri(at(k, j), at(k + 1, j), at(k + 1, j + 1)); tri(at(k, j), at(k + 1, j + 1), at(k, j + 1)); }
  for (let j = 1; j + 1 < m; j++) { tri(at(0, 0), at(0, j), at(0, j + 1)); tri(at(st.length - 1, 0), at(st.length - 1, j + 1), at(st.length - 1, j)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}

// Keybed and the rails on it.
export const keybed: P[] = [[349, 811], [1301, 811], [1301, 843], [349, 843]], frontRim: P[] = [[371, 757], [391, 757], [391, 811], [371, 811]], backRim: P[] = [[1259, 755], [1282, 755], [1282, 778], [1299, 778], [1299, 811], [1259, 811]];
export const frontRail: P[] = [[401, 786], [484, 786], [494, 790], [563, 790], [563, 811], [401, 811]], balanceRail: P[] = [[712, 790], [735, 784], [806, 784], [813, 788], [813, 811], [712, 811]];
export const keyCloth: P[] = [[1021, 799.1], [1060, 799.1], [1060, 811], [1021, 811]], whipStop: P[] = [[1117.5, 804], [1148, 804], [1148, 811], [1117.5, 811]];
/** Felt punchings: under the front of the key, and the one the key rocks on. */
export const punching = (r: number, h: number) => { const s = new THREE.Shape(), o = new THREE.Path(); s.absarc(0, 0, r, 0, Math.PI * 2, false); o.absarc(0, 0, PIN + 0.001, 0, Math.PI * 2, true); s.holes.push(o); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2); };
export const pinAt = (top: number, low: number, sx: number) => merge([rod(PIN, (low - top - 2) * K, 16).translate(0, Y((top + 2 + low) / 2), Z(sx)), rod(PIN * 0.7, 2 * K, 16, PIN).translate(0, Y(top + 1), Z(sx))]);
export const keyAt = (x: number) => Math.min(KEYS - 1, Math.max(0, x / PITCH + 31.5));
/** End frames, which carry the action, the reed bars and the damper rail. Their shape is ours; the manual does not show it. */
export const frame: P[] = [[921, 566.5], [953, 566.5], [956, 578.5], [1120, 578.5], [1126, 562], [1168, 562], [1174, 600], [1197, 640], [1197, 765], [1212, 803], [1212, 811], [1010, 811], [1010, 803], [1058, 786], [1066, 760], [1046, 722], [1044, 690], [984, 640], [983.5, 661], [921, 661]];
export const frameHoles: P[][] = [[[1062, 626], [1140, 612], [1150, 680], [1078, 680]], [[1090, 732], [1148, 722], [1172, 780], [1092, 788]]];

/** Case parts beside the keys, moulded in one with the lid: the slip in front and a cheek at each end. */
export const slip: P[] = [[346, 779], [346, 753], [350, 746.5], [357, 744], [386, 744], [392, 747], [393, 753.5], [371, 753.5], [368, 756], [368, 779]];
export const cheek: P[] = [[348, 779], [348, 753], [352, 746.5], [360, 744], [398, 737], [560, 700], [690, 652], [738, 622], [775, 622], [775, 779]], CHEEK = [4.485, 5.06] as const;
/** Back of the key well: a felt-edged strip below the lid. */
export const nameFelt: P[] = [[699, 700], [702, 700], [702, 706], [699, 706]];
export const fixtures = () => ({ keybed: prof(keybed, 10), 'front rim': prof(frontRim, 10), 'back rim': prof(backRim, 10), 'front rail': prof(frontRail, 9), 'balance rail': prof(balanceRail, 9), slip: prof(slip, 9), 'name felt': prof(nameFelt, 8.96), cheeks: merge(pair(cheek, ...CHEEK, {})) });
