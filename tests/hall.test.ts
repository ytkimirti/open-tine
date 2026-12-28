import { expect, test } from 'bun:test'; import * as THREE from 'three'; import { Hall, LONG, pleat, rail } from '../src/scene/hall.ts'; import { Mood } from '../src/scene/looks.ts';
test('the curtain hangs in one piece round the piano, its pleats turned inwards', () => {
  let was = rail(0); for (let s = 5; s < LONG; s += 5) { const r = rail(s); expect(Math.hypot(r[0] - was[0], r[1] - was[1])).toBeLessThan(5.01); expect(Math.hypot(r[2], r[3])).toBeCloseTo(1, 6); expect(r[2] * (390 - r[0]) + r[3] * (1500 - r[1])).toBeGreaterThan(0); const d = pleat(s, 1500); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(160); was = r; }
});
test('colour goes with the black and white light and comes back with any other', () => { const m = new Mood(); expect(m.grey).toBe(0); m.choose('kongsberg'); for (let i = 0; i < 400 && m.step(0.1); i++); expect(m.grey).toBeGreaterThan(0.99); m.choose('lamp', true); expect(m.grey).toBe(0); });
test('from inside the whole curtain is there, from beyond it only the far sides', () => {
  const h = new Hall(-660), all = h.group.children.filter(o => o.userData.rails) as THREE.Mesh[], count = () => all.filter(o => o.visible).reduce((n, o) => n + o.geometry.index!.count, 0); h.show(1);
  h.seen(new THREE.Vector3(500, 200, 1000)); const whole = count(); expect(whole).toBe(all.reduce((n, o) => n + o.geometry.index!.count, 0)); expect(whole).toBe(6 * (4 * Math.ceil(LONG / 12) + Math.ceil(LONG / 60)));
  h.seen(new THREE.Vector3(9000, -137, 1000)); expect(count()).toBeLessThan(whole * 0.8); expect(count()).toBeGreaterThan(whole * 0.5); h.seen(new THREE.Vector3(500, 200, 1000)); expect(count()).toBe(whole);
});
