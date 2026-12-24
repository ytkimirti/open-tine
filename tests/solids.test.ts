import { expect, test } from 'bun:test'; import * as THREE from 'three';
import * as G from '../src/scene/parts.ts'; import { shared, solids, frameOf, type Part } from '../src/scene/solo.ts'; import { KEYS } from '../src/audio/engine.ts';
const flat = (g: THREE.BufferGeometry) => g.index ? g.toNonIndexed() : g;
/** Splits a mesh into its separate shells and measures each: signed volume, how far it is from closed, and how much area has normals facing the wrong way. */
function shells(geo: THREE.BufferGeometry) {
  const g = flat(geo), p = g.attributes.position, nm = g.attributes.normal, ids = new Map<string, number>(), up: number[] = [], top = (a: number): number => up[a] === a ? a : up[a] = top(up[a]), at = (v: number) => { const k = [p.getX(v), p.getY(v), p.getZ(v)].map(x => Math.round(x * 2e5)).join(); let i = ids.get(k); if (i === undefined) { ids.set(k, i = up.length); up.push(i); } return i; };
  const v = Array.from({ length: p.count }, (_, i) => at(i)); for (let i = 0; i < p.count; i += 3) { up[top(v[i])] = top(v[i + 1]); up[top(v[i + 1])] = top(v[i + 2]); }
  const out = new Map<number, { volume: number; area: number; wrong: number; open: THREE.Vector3 }>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { const k = top(v[i]); let s = out.get(k); if (!s) out.set(k, s = { volume: 0, area: 0, wrong: 0, open: new THREE.Vector3() }); a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.clone().sub(a).cross(c.clone().sub(a)).multiplyScalar(0.5), w = f.length(); s.volume += a.dot(b.clone().cross(c)) / 6; s.area += w; s.open.add(f); n.set(0, 0, 0); for (let j = 0; j < 3; j++) n.add(new THREE.Vector3().fromBufferAttribute(nm, i + j)); if (n.dot(f) < 0) s.wrong += w; }
  return [...out.values()];
}
function sound(name: string, g: THREE.BufferGeometry) { for (const s of shells(g)) { if (s.volume <= 0) throw new Error(`${name} is inside out (volume ${s.volume})`); if (s.open.length() > 1e-3 * s.area) throw new Error(`${name} has a hole (${s.open.length() / s.area})`); if (s.wrong > 0.002 * s.area) throw new Error(`${name} is lit from the wrong side (${(s.wrong / s.area * 100).toFixed(1)}%)`); } }
test('every solid in the piano faces outward and is lit that way', () => {
  const at = G.smooth(G.root); for (const [k, g] of Object.entries({ ...G.fixtures(), 'tone bar rail': G.sweep(at, -5, 5, -124, -30, 105, 165), 'release bar': G.prof(G.releaseBar, 10, { holes: G.releaseHole }) })) sound(k, g);
  for (let i = 0; i < KEYS; i++) { sound(`key ${i}`, G.keyBody(i)); sound(`cap ${i}`, G.keyTop(i)); sound(`tone bar ${i}`, G.toneBar(i)); }
  for (const i of [0, 9, 21, 36, 50, 61, 72]) for (const p of [...solids(i), ...shared(i)]) sound(`${p.name} of key ${i}`, p.geo);
});
/** Points spread over a part, against the triangles of another. */
function touches(A: Part, B: Part, eps: number) {
  const box = [A, B].map(p => { p.geo.computeBoundingBox(); return p.geo.boundingBox!; }), shared = box[0].clone().expandByScalar(eps).intersect(box[1].clone().expandByScalar(eps)); if (shared.isEmpty()) return false;
  const tris = (p: Part) => { const q = flat(p.geo).attributes.position, o: THREE.Triangle[] = []; for (let i = 0; i < q.count; i += 3) { const t = new THREE.Triangle().setFromAttributeAndIndices(q, i, i + 1, i + 2); if (t.getArea() > 1e-12 && shared.intersectsBox(new THREE.Box3().setFromPoints([t.a, t.b, t.c]))) o.push(t); } return o; }, a = tris(A), b = tris(B), q = new THREE.Vector3(), near = new THREE.Vector3();
  for (const [s, t] of [[a, b], [b, a]]) for (const u of s) { const n = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(u.getArea()) / 0.02))); for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) { q.copy(u.a).addScaledVector(u.b, i / n).addScaledVector(u.c, j / n).addScaledVector(u.a, -(i + j) / n); if (!shared.containsPoint(q)) continue; for (const w of t) if (w.closestPointToPoint(q, near).distanceTo(q) < eps) return true; } }
  return false;
}
test('nothing floats: every part of the single key is carried down to the keybed', () => {
  for (const i of [2, 29, 34, 70]) {
    const all = [...solids(i), ...shared(i)].map(p => ({ ...p, geo: p.geo.clone().applyMatrix4(frameOf(p.on)) }));
    const held = new Set([all.find(p => p.name === 'Keybed')!]); for (let grew = true; grew;) { grew = false; for (const p of all) if (!held.has(p)) for (const q of held) if (touches(p, q, 0.004)) { held.add(p); grew = true; break; } }
    expect(all.filter(p => !held.has(p)).map(p => p.name)).toEqual([]);
  }
});
test('the key rocks on the felt of the balance pin and its pedestal carries the hammer', () => {
  const felt = solids(29).find(p => p.name === 'Balance rail felt')!.geo; felt.computeBoundingBox(); expect(felt.boundingBox!.max.y).toBeCloseTo(G.Y(G.PIVOT.key[1]), 6); expect((felt.boundingBox!.max.z + felt.boundingBox!.min.z) / 2).toBeCloseTo(G.Z(G.PIVOT.key[0]), 2);
  const key = G.cutKey(29).wood, low = (z: number) => { const p = key.attributes.position; let y = 9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < z) y = Math.min(y, p.getY(i)); return y; }; expect(low(0.1)).toBeCloseTo(0, 6); // its underside passes through the pivot, so it neither lifts nor sinks as it turns
  expect(G.lift(0)).toBeLessThan(0.01); for (let k = 1; k <= 10; k++) expect(G.lift(k / 10)).toBeGreaterThan(G.lift((k - 1) / 10)); expect(G.lift(1)).toBeGreaterThan(0.8); expect(G.lift(1)).toBeLessThan(0.97);
});
