// Whatever stands behind something else is not drawn, which goes by the room a thing says it takes. The strings are laid out on the graphics card, so they have to say so themselves.
import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { swinging, type Strung } from '../src/string/wires.ts'; import { KEYS } from '../src/audio/engine.ts';
test('the strings say how much room they take, from the first to the last and from end to end', () => {
  const o: Strung = { near: i => [i * 10, 200, 100], far: i => [i * 9 - 50, 190, -1500 + i * 12], count: () => 3, thick: () => 0.5, space: 2, wrapped: 20, K: 0.0058, at: p => p.map(x => x * 0.0058) }, into = new THREE.Group(), g = swinging(into, o); while (!g.next().done); expect(into.children.length).toBe(2);
  for (const m of into.children as THREE.Mesh[]) { const b = m.geometry.boundingBox!; expect(b).not.toBeNull(); for (const i of [0, 40, KEYS - 1]) for (const p of [o.near(i), o.far(i)]) expect(b.containsPoint(new THREE.Vector3(...o.at(p) as [number, number, number]))).toBe(true); expect(b.max.z - b.min.z).toBeLessThan(1700 * o.K); }
});
