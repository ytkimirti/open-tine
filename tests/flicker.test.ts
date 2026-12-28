// Two surfaces of different colours in one place take turns from point to point as the camera moves.
import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { body } from '../src/string/case.ts'; import { rails } from '../src/string/solo.ts'; import { FRONT, Y, Z } from '../src/string/parts.ts';
test('in front of the keys of the grand, black covers the wood of the keybed', () => {
  const ray = new THREE.Raycaster(), look = (parts: { name: string; geo: THREE.BufferGeometry }[]) => { const all = parts.map(p => new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); return Math.max(...[-300, 0, 300].map(x => { ray.set(new THREE.Vector3(x * 0.0058, Y(60), Z(FRONT + 1.5)), new THREE.Vector3(0, -1, 0)); const [hit] = ray.intersectObjects(all); return hit ? hit.point.y : -99; })); };
  const wood = look(rails(1340, 25).filter(p => p.name === 'Keybed')), black = look(body().filter(p => p.name === 'Keybed moulding')); expect(wood).toBeGreaterThan(-99); expect(black - wood).toBeGreaterThan(Y(0.5) - Y(0)); expect(black).toBeLessThan(Y(3));
});
