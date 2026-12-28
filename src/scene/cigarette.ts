// The cigarette in the corner of his mouth, and what his lips do round it. Both are made here from the head as it comes out of tools/pianist, so that they fit whatever face he has.
import * as THREE from 'three';
type V3 = [number, number, number]; const V = THREE.Vector3, sat = (x: number) => Math.min(1, Math.max(0, x)), soft = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Millimetres from his lips: where the cork ends, where it burns, where the ash ends. And how thick it is. */
export const CORK = 17, BURN = 59.5, END = 68, R = 3.95;
/** Across it: two directions at right angles to `along`. */
const across = (along: THREE.Vector3) => { const x = new V().crossVectors(along, new V(0, 1, 0)).normalize(); return [x, new V().crossVectors(along, x)] as const; };
/** Paper, cork, ember and ash as one closed skin, faces outwards. `spot`: across, across and along it, in millimetres. */
export function cigarette(mouth: THREE.Vector3, along: THREE.Vector3): THREE.BufferGeometry {
  const N = 48, [x, y] = across(along), p = new V();
  const pos: number[] = [], spot: number[] = [], tag: number[] = [], ix: number[] = [];
  // Cross sections through the crimped filter, paper overlap and curling ash.
  const profile = [[-7, 0], [-7, R - .35], [-6.6, R], [-2, R], [3, R], [8, R], [CORK - 2, R],
    [CORK - 1.8, R + .075], [CORK - 1.4, R + .075], [CORK, R + .04], [CORK + .09, R]];
  for (let h = CORK + 3; h < BURN - 2; h += 3) profile.push([h, R]);
  profile.push([BURN - 1.5, R], [BURN - .4, R - .08], [BURN, R - .18]);
  for (let i = 1; i <= 21; i++) {
    const t = i / 22;
    profile.push([BURN + t * (END - BURN), (R - .22 - .28 * t) * Math.sqrt(1 - soft(.78, 1, t))]);
  }
  profile.push([END, 0]);
  profile.forEach(([s, radius], row) => {
    const burnt = soft(BURN - 1, BURN + 2, s), droop = Math.max(0, s - BURN);
    for (let j = 0; j < N; j++) {
      const a = j * 2 * Math.PI / N;
      const flake = .19 * Math.cos(5 * a + s * .97) + .13 * Math.sin(9 * a - 2.4 * s) + .089 * Math.sin(15 * a + .46 * s);
      const r = radius * (1 + burnt * flake * .29 + .003 * Math.sin(8 * a + s * .26));
      const h = s + .32 * burnt * Math.sin(4 * a + .42 * s) * radius / R;
      const u = r * Math.cos(a), v = r * Math.sin(a) * (1 - .036 * soft(4, -4, s));
      p.copy(mouth).addScaledVector(along, h).addScaledVector(x, u).addScaledVector(y, v);
      p.y -= .018 * droop * droop;
      pos.push(p.x, p.y, p.z);
      spot.push(u, v, h);
      tag.push(.34 + .66 * soft(-1, 7, s), 0, 0);
      if (row === 0) continue;
      const b = (row - 1) * N + j, c = (row - 1) * N + (j + 1) % N;
      ix.push(b, c, b + N, b + N, c, c + N);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('spot', new THREE.Float32BufferAttribute(spot, 3)); g.setAttribute('tag', new THREE.Float32BufferAttribute(tag, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(spot.filter((_, i) => i % 3 < 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Moves `mouth` up or down until the cigarette goes in where his lips meet, at the bottom of the groove between them. `face`: which way he looks. Gives back the place in the groove. */
export function meet(g: THREE.BufferGeometry, mouth: THREE.Vector3, along: THREE.Vector3, face: THREE.Vector3): THREE.Vector3 {
  const p = g.attributes.position as THREE.BufferAttribute, ix = g.index!, up = new V(0, -face.z, face.y), aside = -5.5 * along.x / along.dot(face), q = [new V(), new V(), new V()], near: V3[][] = []; for (let i = 0; i < ix.count; i += 3) { const t = q.map((v, k) => { v.fromBufferAttribute(p, ix.getX(i + k)).sub(mouth); return [v.x - aside, v.dot(up), v.dot(face)] as V3; }); if (t.every(v => Math.abs(v[0]) < 12 && Math.abs(v[1]) < 14 && v[2] > -14)) near.push(t); }
  const front = (h: number) => { let f = -99; for (const [a, b, c] of near) { const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-6) continue; const u = (-a[0] * (c[1] - a[1]) - (h - a[1]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (h - a[1]) + (b[1] - a[1]) * a[0]) / d; if (u >= 0 && v >= 0 && u + v <= 1) f = Math.max(f, a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])); } return f; };
  let best = 0, deep = 1e9; for (let h = -6; h <= 6; h += 0.2) { const f = front(h); if (f > -90 && f < deep) { deep = f; best = h; } } if (deep > 1e8) deep = -5.5; else mouth.addScaledVector(up, Math.max(-3, Math.min(3, best - deep * along.dot(up) / along.dot(face)))); return mouth.clone().addScaledVector(along, deep / along.dot(face));
}
/** Four faces for one near `at`, on the curve its corners' normals ask for. Edges are cut by where they are, so that both sides of a seam agree. */
export function finer(g: THREE.BufferGeometry, at: THREE.Vector3, far: number) {
  const names = Object.keys(g.attributes), from = names.map(k => g.attributes[k] as THREE.BufferAttribute), add = names.map(() => [] as number[]), P = g.attributes.position as THREE.BufferAttribute, M = g.attributes.normal as THREE.BufferAttribute, n = P.count, mid = new Map<number, number>(), out: number[] = [], [a, b, na, nb, m] = Array.from({ length: 5 }, () => new V()); let count = n; const off = new Uint8Array(n); for (let i = 0; i < n; i++) off[i] = +(m.fromBufferAttribute(P, i).distanceTo(at) > far + 12);
  const cut = (i: number, j: number) => { const lo = Math.min(i, j), hi = Math.max(i, j), key = lo * n + hi, was = mid.get(key); if (was !== undefined) return was; a.fromBufferAttribute(P, lo); b.fromBufferAttribute(P, hi); m.copy(a).add(b).multiplyScalar(0.5); if (m.distanceTo(at) > far) { mid.set(key, -1); return -1; }
    na.fromBufferAttribute(M, lo).normalize(); nb.fromBufferAttribute(M, hi).normalize(); const u = na.dot(m) - na.dot(a), v = nb.dot(m) - nb.dot(b), k = na.dot(nb) > 0.2 ? 0.375 * soft(far, far * 0.8, m.distanceTo(at)) : 0; m.addScaledVector(na, -u * k).addScaledVector(nb, -v * k); na.add(nb).normalize();
    from.forEach((t, c) => { for (let e = 0; e < t.itemSize; e++) { const x = t.array[lo * t.itemSize + e], y = t.array[hi * t.itemSize + e]; add[c].push(names[c] === 'position' ? m.getComponent(e) : names[c] === 'normal' ? na.getComponent(e) * 127 : names[c].startsWith('skin') ? x : (x + y) / 2); } }); mid.set(key, count); return count++; };
  const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (off[v[0]] && off[v[1]] && off[v[2]]) { out.push(...v); continue; } const c = [cut(v[0], v[1]), cut(v[1], v[2]), cut(v[2], v[0])], k = c.filter(x => x >= 0).length; if (!k) out.push(...v); else if (k === 3) out.push(v[0], c[0], c[2], c[0], v[1], c[1], c[2], c[1], v[2], c[0], c[1], c[2]); else { const poly: number[] = []; v.forEach((x, e) => { poly.push(x); if (c[e] >= 0) poly.push(c[e]); }); /* start where no straight edge makes a flat face */ const s = k === 1 ? c.findIndex(x => x >= 0) : c.findIndex(x => x < 0), first = k === 1 ? poly.indexOf(c[s]) : poly.indexOf(v[(s + 1) % 3]) + 1; for (let e = 1; e + 1 < poly.length; e++) out.push(poly[first % poly.length], poly[(first + e) % poly.length], poly[(first + e + 1) % poly.length]); } }
  const h = new THREE.BufferGeometry(); from.forEach((t, c) => { const T = t.array.constructor as Float32ArrayConstructor, o = new T(count * t.itemSize); o.set(t.array as Float32Array); add[c].forEach((x, i) => { o[n * t.itemSize + i] = o instanceof Float32Array ? x : Math.round(x); }); h.setAttribute(names[c], new THREE.BufferAttribute(o, t.itemSize, t.normalized)); }); h.setIndex(new THREE.BufferAttribute(count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); return h;
}
/** His lips closed round it: what lies within its width goes outwards, most of it close by, and pushes forward a little. `middle` is a point on its axis, between the lips. Gives back what puts them as they were (true) and round it again. */
export function hold(g: THREE.BufferGeometry, middle: THREE.Vector3, along: THREE.Vector3): (free: boolean) => void {
  const P = g.attributes.position as THREE.BufferAttribute, M = g.attributes.normal as THREE.BufferAttribute, A = g.attributes.tag as THREE.BufferAttribute, n = P.count, p = new V(), was = [P, M, A].map(a => a.array.slice()), moved = new Set<number>(), r = R - 0.12;
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).sub(middle); const s = p.dot(along); if (s < -14 || s > 22 || p.length() > 26) continue; p.addScaledVector(along, -s); const d = Math.max(1e-3, p.length()), wide = soft(-14, -8, s) * soft(22, 12, s) * Math.exp(-((d / 9) ** 2)), to = Math.sqrt(d * d + r * r * wide); if (to - d < 0.01) continue;
    moved.add(i); const out = 0.9 * wide * soft(0, 4, d); p.multiplyScalar(to / d).addScaledVector(along, s + out).add(middle); P.setXYZ(i, p.x, p.y, p.z); A.setX(i, A.getX(i) * (0.42 + 0.58 * soft(R - 0.4, R + 3.2, to))); }
  // Which way they face now, for all points in one place together.
  const sum = new Map<string, THREE.Vector3>(), id = (i: number) => `${P.getX(i).toFixed(2)},${P.getY(i).toFixed(2)},${P.getZ(i).toFixed(2)}`, ix = g.index!, q = [new V(), new V(), new V()]; for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map(k => ix.getX(i + k)); if (!t.some(v => moved.has(v))) continue; t.forEach((v, k) => q[k].fromBufferAttribute(P, v)); const f = new V().crossVectors(q[1].clone().sub(q[0]), q[2].clone().sub(q[0])); for (const v of t) { const k = id(v), o = sum.get(k); if (o) o.add(f); else sum.set(k, f.clone()); } }
  for (const i of moved) { const f = sum.get(id(i)); if (f && f.lengthSq() > 1e-12) { f.normalize(); M.setXYZ(i, f.x, f.y, f.z); } }
  const now = [P, M, A].map(a => a.array.slice()); return free => [P, M, A].forEach((a, k) => { (a.array as Float32Array).set((free ? was : now)[k] as Float32Array); a.needsUpdate = true; });
}
