// Poses the action and reports any two moving parts that pass through each other: bun tools/collide.ts
import * as THREE from 'three';
import * as G from '../src/scene/parts.ts';
import { KEYS, REED } from '../src/audio/engine.ts';
import { Y, Z, slot, PIVOT } from '../src/scene/parts.ts'; import * as R from '../src/scene/reed/parts.ts'; import { frames, shared, solids, floor, lift, LETOFF } from '../src/scene/reed/solo.ts'; import { turns } from '../src/scene/reed/linkage.ts';
type T = Float64Array[]; // triangles, nine numbers each
export const tri = (g: THREE.BufferGeometry, m: THREE.Matrix4): T => { const q = (g.index ? g.toNonIndexed() : g).attributes.position, v = new THREE.Vector3(), o: T = []; for (let i = 0; i < q.count; i += 3) { const t = new Float64Array(9); for (let k = 0; k < 3; k++) { v.fromBufferAttribute(q as THREE.BufferAttribute, i + k).applyMatrix4(m); t.set([v.x, v.y, v.z], k * 3); } o.push(t); } return o; };
const seg = (a: Float64Array, i: number, j: number, t: Float64Array) => { // segment against triangle, returns how far along
  const ox = a[i], oy = a[i + 1], oz = a[i + 2], dx = a[j] - ox, dy = a[j + 1] - oy, dz = a[j + 2] - oz, e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) return false; const inv = 1 / det, tx = ox - t[0], ty = oy - t[1], tz = oz - t[2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 1e-6 || u > 1 - 1e-6) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 1e-6 || u + v > 1 - 1e-6) return false; const w = (e2x * qx + e2y * qy + e2z * qz) * inv; return w > 1e-6 && w < 1 - 1e-6;
};
const lo = (t: Float64Array, k: number) => Math.min(t[k], t[k + 3], t[k + 6]), hi = (t: Float64Array, k: number) => Math.max(t[k], t[k + 3], t[k + 6]);
const bounds = new WeakMap<T, number[]>(), around = (t: T) => { let b = bounds.get(t); if (!b) { b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const q of t) for (let k = 0; k < 9; k++) { const c = k % 3 * 2; if (q[k] < b[c]) b[c] = q[k]; if (q[k] > b[c + 1]) b[c + 1] = q[k]; } bounds.set(t, b); } return b; };
export function clash(a: T, b: T) {
  // Only triangles inside the space both parts share can meet.
  const p = around(a), q = around(b), l = [0, 2, 4].map(c => Math.max(p[c], q[c])), h = [1, 3, 5].map(c => Math.min(p[c], q[c])); if (l.some((x, k) => x > h[k])) return null;
  const near = (t: T) => t.filter(s => [0, 1, 2].every(k => hi(s, k) >= l[k] && lo(s, k) <= h[k])); a = near(a); b = near(b); if (!a.length || !b.length) return null;
  const bb = b.map(t => [lo(t, 0), hi(t, 0), lo(t, 1), hi(t, 1), lo(t, 2), hi(t, 2)]); let n = 0; const at = [0, 0, 0];
  for (const s of a) { const A = [lo(s, 0), hi(s, 0), lo(s, 1), hi(s, 1), lo(s, 2), hi(s, 2)]; b.forEach((t, k) => { const B = bb[k]; if (A[0] > B[1] || B[0] > A[1] || A[2] > B[3] || B[2] > A[3] || A[4] > B[5] || B[4] > A[5]) return; if (seg(s, 0, 3, t) || seg(s, 3, 6, t) || seg(s, 6, 0, t) || seg(t, 0, 3, s) || seg(t, 3, 6, s) || seg(t, 6, 0, s)) { n++; for (let q = 0; q < 3; q++) at[q] += (s[q] + s[q + 3] + s[q + 6]) / 3; } }); }
  return n ? { n, at: at.map(q => q / n) } : null;
}
const place = (p: readonly number[], x: number, r: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, Y(p[1]), Z(p[0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(r, 0, 0)), new THREE.Vector3(1, 1, 1));
/** Names every pair of parts that touch anywhere in their travel, with a count. */
export function clashes() {
  const box = new THREE.Matrix4(), REST = G.REST, seen = new Map<string, number>(); const note = (k: string) => seen.set(k, (seen.get(k) ?? 0) + 1);
  const ped = G.pedestal(), ham = G.hammer(), tipG = G.hammerTip(), arm = G.damperArm(), felt = G.damperFelt(), body = Array.from({ length: KEYS }, (_, i) => G.keyBody(i)), cap = Array.from({ length: KEYS }, (_, i) => G.keyTop(i));
  const posed = new Map<string, Record<string, T>>(), key = (i: number, press: number) => { const id = `${i} ${press}`; let k = posed.get(id); if (!k) posed.set(id, k = keyAt(i, press)); return k; };
  const keyAt = (i: number, press: number) => { const m = place(PIVOT.key, slot(i), REST + G.DIP * press); return { cap: tri(cap[i], m), body: tri(body[i], m), pedestal: tri(ped.block, m) }; };
  const strike = (i: number, h: number, drop: number) => { const m = place(PIVOT.hammer, slot(i), -G.SWING * h), w = 0.112 - 0.05 * i / 72, d = place(PIVOT.damper, slot(i), drop * G.CLEAR).multiply(new THREE.Matrix4().makeScale(w * 0.8, 1, 1)); return { hammer: tri(ham, m), tip: tri(tipG, m), arm: tri(arm, d), felt: tri(felt, d) }; };
  const still = Object.fromEntries(Object.entries(G.fixtures()).map(([k, g]) => [k, tri(g, box)]));
  const pair = (A: Record<string, T>, B: Record<string, T>, name: string) => { for (const [a, p] of Object.entries(A)) for (const [b, q] of Object.entries(B)) if (clash(p, q)) note(`${a} into ${name}${b}`); };
  // Tine holder, tone bar and mounts, which must clear the hammers, the dampers, the rail and each other's neighbours.
  const fork = (i: number) => { const at = new THREE.Matrix4().makeTranslation(slot(i), 0, 0), g = G.generator(i), m = G.grommets(i); return { 'tine holder': tri(g.block, at), bolt: tri(g.bolt, at), 'tone bar': tri(G.toneBar(i), at), grommet: tri(m.rubber, at) }; };
  const coilAt = (i: number, j: number) => tri(G.coil(5, 0.037, G.COIL - 0.018, 0.0072, 14, 6).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(slot(i), Y(G.COIL_Y), Z(G.root(i) + G.MOUNTS[j])));
  for (let i = 0; i < KEYS; i++) { const f = fork(i); if (i + 1 < KEYS) pair(f, fork(i + 1), 'a neighbour’s '); pair({ 'mounting spring': coilAt(i, 1) }, { 'tine holder': f['tine holder'], 'tone bar': f['tone bar'] }, 'its '); pair({ 'tine holder': f['tine holder'], bolt: f.bolt }, { grommet: f.grommet }, 'its '); }
  // Neighbouring keys in every combination of up, half way and down.
  for (let i = 0; i + 1 < KEYS; i++) for (const j of [i + 1, i + 2]) if (j < KEYS) for (const [a, b] of [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0, 1], [1, 1], [0.5, 1], [1, 0.5]]) pair(key(i, a), key(j, b), 'a neighbour’s ');
  for (let i = 0; i < KEYS; i++) for (const a of [0, 0.5, 1]) pair(key(i, a), still, 'the ');
  // One key's own train: the hammer swings past the damper on its way to the tine.
  for (const i of [0, 12, 24, 36, 48, 60, 66, 72]) { const t = { tine: tri(G.rod(0.0105, G.tines[i].L / 100, 8).rotateX(Math.PI / 2).translate(slot(i), Y(G.TINE_Y), Z(G.root(i)) - G.tines[i].L / 200), box), ...fork(i) }; for (const h of [0, 0.2, 0.4, 0.6, 0.8, 0.9, 0.995]) { const s = strike(i, h, h), k = key(i, Math.min(1, h * 1.1)); pair({ hammer: s.hammer, tip: s.tip }, { arm: s.arm, felt: s.felt }, 'its '); pair(s, t, 'its '); pair({ hammer: s.hammer, tip: s.tip }, { 'action rail': still['action rail'], 'release bar': still['release bar'] }, 'the '); pair({ arm: s.arm, felt: s.felt }, { 'release bar': still['release bar'] }, 'the '); pair({ pedestal: k.pedestal }, { hammer: s.hammer }, 'its '); } }
  return seen;
}
/** Hinge pins and screws sit inside the part that turns on them, pins inside the keys they guide. */
const JOINED = [['Butt', 'Butt flange screw'], ['Whip', 'Whip flange screw'], ['Fly', 'Capstan screw'], ['Damper lever', 'Damper flange screw'], ['Whip', 'Damper screw'], ['Key', 'Balance pin'], ['Key', 'Front pin'], ['Key cap', 'Front pin'], ['Damper rail', 'Damper rail pin']].map(p => p.join());
/** The reed piano's action through a soft key stroke, a blow, the check, the release and the pedal. */
export function reedClashes(keys = [0, 1, 4, 13, 27, 31, 32, 46, 63]) {
  const seen = new Map<string, number>(), note = (k: string) => seen.set(k, (seen.get(k) ?? 0) + 1), still = new THREE.Matrix4();
  // Every state is a key position, a hammer height and the pedal.
  const states: [number, number, number][] = []; for (let k = 0; k <= 16; k++) { const p = k / 16; states.push([p, lift(p), 0], [p, 1, 0], [p, Math.max(floor(p, true), 0), 0]); } for (const h of [0.6, 0.7, 0.8, 0.9]) states.push([1, h, 0], [LETOFF, Math.max(h, lift(1)), 0]); states.push([0, 0, 0.5], [0, 0, 1], [1, 0.9, 1], [0.5, lift(0.5), 1]);
  for (const i of keys) {
    const parts = [...solids(i), ...shared(i)].filter(p => p.finish !== 'reed' || p.own || p.name === 'Reed'), rest = parts.map(p => p.on === 'still' ? tri(p.geo, still) : null), black = R.isBlack(i);
    for (const [press, h, pedal] of states) {
      const m = frames(turns(press, h, pedal), black), at = parts.map((p, k) => rest[k] ?? tri(p.geo, m[p.on]));
      for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) { const A = parts[a], B = parts[b]; if (A.on === B.on || JOINED.includes([A.name, B.name].join()) || JOINED.includes([B.name, A.name].join())) continue; if (clash(at[a], at[b])) note(`${A.name} into ${B.name} (${A.on}, ${B.on})`); }
    }
  }
  // Neighbouring keys in every combination of up and down, and against everything fixed around them.
  const cap = Array.from({ length: KEYS }, (_, i) => R.keyTop(i)), body = Array.from({ length: KEYS }, (_, i) => R.keyBody(i)), at = (i: number, press: number) => { const m = frames(turns(press, 0, 0), R.isBlack(i)).key; m.elements[12] = R.slot(i); return { cap: tri(cap[i], m), key: tri(body[i], m) }; }, around = Object.entries(R.fixtures()).map(([k, g]) => [k, tri(g, still)] as const);
  for (let i = 0; i < KEYS; i++) for (const p of [0, 0.5, 1]) { const a = at(i, p); for (const [k, g] of around) for (const [n, t] of Object.entries(a)) if (clash(t, g)) note(`${n} into the ${k}`); for (const j of [i + 1, i + 2]) if (j < KEYS) for (const r of [0, 1]) { const b = at(j, r); for (const [n, t] of Object.entries(a)) for (const [o, u] of Object.entries(b)) if (clash(t, u)) note(`${n} into a neighbour's ${o}`); } }
  return seen;
}
if (import.meta.main) { const seen = REED ? reedClashes() : clashes(); for (const [k, n] of seen) console.log(k, n); if (seen.size) process.exit(1); console.log('no part passes through another'); }
