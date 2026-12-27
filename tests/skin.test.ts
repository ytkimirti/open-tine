// The skin of the scanned hand, and the shape that stands in for things in the shade.
import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { cutSkin } from '../src/scene/skin.ts'; import { darn, rough } from '../src/scene/coarse.ts';
test('where the picture of the skin is cut across the wrist it fades out, and nowhere near the fingers', async () => {
  const j = await Bun.file('static/hands/hand.json').json() as { verts: number }, b = await Bun.file('static/hands/hand.bin').arrayBuffer(), n = j.verts, p = Float32Array.from(new Int16Array(b, 0, n * 3), x => x * 0.008), o = n * 9 + n * 9 % 2, uv = Float32Array.from(new Uint16Array(b, o, n * 2), x => x / 65535), c = cutSkin(p, uv);
  let on = 0; for (let i = 0; i < n; i++) { expect(c[i]).toBeGreaterThanOrEqual(0); expect(c[i]).toBeLessThanOrEqual(1); if (p[i * 3 + 2] < -82) expect(c[i]).toBe(0); if (c[i] === 1) on++; } expect(on).toBeGreaterThan(100); expect(on).toBeLessThan(n / 6);
});
test('a lining is left out of the rough shape', () => {
  const out = new THREE.PlaneGeometry(40, 40, 8, 8), g = new THREE.BufferGeometry(), n = out.attributes.position.count, p = [...out.attributes.position.array, ...Array.from(out.attributes.position.array, (v, i) => i % 3 === 2 ? v - 2 : v)], ix = Array.from(out.index!.array); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([...ix, ...ix.map(i => i + n)]);
  const r = rough(g, 6, Uint8Array.from({ length: 2 * n }, (_, i) => i < n ? 0 : 1)); expect(r.index!.count).toBeGreaterThan(0); expect(Array.from(r.index!.array).every(i => i < n)).toBe(true);
});
test('a hole in a cloth is darned, its edge is left alone', () => {
  const g = new THREE.PlaneGeometry(100, 100, 10, 10), all = Array.from(g.index!.array), ix = all.filter((_, i) => { const t = Math.floor(i / 6); return ![44, 45, 54, 55].includes(t); }), add = darn(ix, g.attributes.position, 150, () => true); expect(all.length - ix.length).toBe(24); expect(add.length).toBe(18);
  const p = g.attributes.position, size = (l: number[]) => { let s = 0; for (let t = 0; t < l.length; t += 3) { const [a, b, c] = [l[t], l[t + 1], l[t + 2]]; s += ((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))) / 2; } return s; }; expect(size(ix)).toBeCloseTo(9600, 3); expect(size(add)).toBeCloseTo(400, 3);
});
