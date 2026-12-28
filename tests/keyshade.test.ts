// The light between the keys is worked out from where they are, so that has to be right.
import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { Hands } from '../src/scene/hands.ts'; import { KeyShade } from '../src/scene/keyshade.ts'; import * as tine from '../src/scene/parts.ts'; import { KEYS } from '../src/audio/engine.ts';
const { PIVOT, REST, DIP, Y, Z, slot, isBlack } = tine;
function stand() {
  const keys = Array.from({ length: KEYS }, (_, i) => { const m = new THREE.Mesh(tine.keyTop(i)); m.position.set(slot(i), Y(PIVOT.key[1]), Z(PIVOT.key[0])); m.rotation.x = REST; new THREE.Group().add(m); m.updateMatrixWorld(); return m; }), hands = new Hands(); hands.place(keys, isBlack); hands.group.updateMatrixWorld(true);
  const k = new KeyShade(keys, isBlack, hands.group.matrixWorld, [404, 26]), data = k.data, n = data.length / 4; return { keys, k, data, n, at: k.u.uKeyAt.value };
}
const whites = Array.from({ length: KEYS }, (_, i) => i).filter(i => !isBlack(i)), before = (i: number) => whites.filter(w => w < i).length;
test('every black key is where the light thinks it is, in the crack between its neighbours', () => {
  const { keys, k, data, n, at } = stand(), box = new THREE.Box3(), [left] = [k.u.uKeyRun.value.y]; expect(n).toBe(whites.length + 1); let blacks = 0;
  keys.forEach((m, i) => { box.setFromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(m.matrixWorld).applyMatrix4(at); const c = before(i); if (isBlack(i)) { blacks++; expect(data[c * 4] + left + c * 23.56).toBeCloseTo((box.min.x + box.max.x) / 2, 1); expect(Math.abs(data[c * 4])).toBeLessThan(6); } else { expect(box.min.x).toBeGreaterThan(left + c * 23.56); expect(box.max.x).toBeLessThan(left + (c + 1) * 23.56); } });
  expect(Array.from({ length: n }, (_, c) => data[c * 4]).filter(x => x < 1e3).length).toBe(blacks); const b = k.u.uKeyBar.value; expect(b.x).toBeGreaterThan(b.y); expect(b.z).toBeGreaterThan(58); expect(b.z).toBeLessThan(65);
});
test('a key that goes down is down in the light too, at its front more than at its back, and no other is', () => {
  const { keys, k, data, n } = stand(); for (const i of [30, 31, 32, 33]) { keys[i].rotation.x = REST + DIP; keys[i].updateMatrix(); keys[i].updateMatrixWorld(true); k.pose(); const at = before(i) * 4 + (isBlack(i) ? 1 : 2);
    expect(data[at]).toBeGreaterThan(7); expect(data[at]).toBeLessThan(13); const part = k.u.uKeyBack.value; expect(part).toBeGreaterThan(0.2); expect(part).toBeLessThan(0.9); for (let c = 0; c < n - 1; c++) for (const q of [c * 4 + 1, c * 4 + 2]) if (q !== at) expect(Math.abs(data[q])).toBeLessThan(0.02); keys[i].rotation.x = REST; keys[i].updateMatrix(); keys[i].updateMatrixWorld(true); k.pose(); expect(Math.abs(data[at])).toBeLessThan(0.02); }
});
