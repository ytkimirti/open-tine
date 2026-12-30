// Makes work for the graphics card smaller without anyone seeing it. A shadow, a reflection in a key or the dark in a corner does not need every point of a scanned hand.
import * as THREE from 'three';
/** The same triangles in an order in which each point has to be worked out about once, and not once for every triangle it belongs to. After Sander, Nehab and Barczak: go round one point after another, next always the one that was seen last and will soon be forgotten. */
export function tidy(ix: ArrayLike<number>, points: number, room = 24): Uint16Array | Uint32Array {
  const n = ix.length, left = new Int32Array(points), from = new Int32Array(points + 1); for (let i = 0; i < n; i++) left[ix[i]]++; for (let v = 0; v < points; v++) from[v + 1] = from[v] + left[v]; const at = from.slice(), of = new Int32Array(n); for (let i = 0; i < n; i++) of[at[ix[i]]++] = i / 3 | 0;
  const out = points > 65535 ? new Uint32Array(n) : new Uint16Array(n), when = new Int32Array(points), done = new Uint8Array(n / 3), old: number[] = [], near: number[] = []; let o = 0, now = room + 1, next = 0, v = 0;
  while (v >= 0) {
    near.length = 0; for (let k = from[v]; k < from[v + 1]; k++) { const t = of[k]; if (done[t]) continue; done[t] = 1; for (let c = 0; c < 3; c++) { const p = ix[t * 3 + c]; out[o++] = p; old.push(p); near.push(p); left[p]--; if (now - when[p] > room) when[p] = now++; } }
    v = -1; let best = -1; for (const p of near) if (left[p] > 0) { const age = now - when[p], k = age + 2 * left[p] <= room ? age : 0; if (k > best) { best = k; v = p; } }
    while (v < 0 && old.length) { const p = old.pop()!; if (left[p] > 0) v = p; } while (v < 0 && next < points) { if (left[next] > 0) v = next; next++; }
  }
  return out;
}
/** The same thing with fewer points, one in every little cube `cell` wide. They are still points of its surface, so it keeps its place and size to a fraction of that. */
export function rough(g: THREE.BufferGeometry, cell: number, /** Points to do without, with all that hangs on them: a lining would run into its cloth. */ not?: Uint8Array): THREE.BufferGeometry {
  const p = g.attributes.position, ix = g.index!, n = p.count, home = new Map<number, number>(), as = new Int32Array(n).fill(-1), used = new Uint8Array(n); const off = (i: number) => !!not && !!(not[ix.getX(i)] || not[ix.getX(i + 1)] || not[ix.getX(i + 2)]); for (let i = 0; i < ix.count; i += 3) if (!off(i)) for (let k = 0; k < 3; k++) used[ix.getX(i + k)] = 1; const c = (v: number) => Math.floor(v / cell) + 1024, key = (i: number) => (c(p.getX(i)) * 2048 + c(p.getY(i))) * 2048 + c(p.getZ(i)), far = (i: number) => { let d = 0; for (const v of [p.getX(i), p.getY(i), p.getZ(i)]) d += (v / cell - Math.floor(v / cell) - 0.5) ** 2; return d; };
  for (let i = 0; i < n; i++) if (used[i]) { const k = key(i), was = home.get(k); if (was === undefined || far(i) < far(was)) home.set(k, i); } for (let i = 0; i < n; i++) if (used[i]) as[i] = home.get(key(i))!;
  const keep: number[] = []; for (let i = 0; i < ix.count; i += 3) { if (off(i)) continue; const a = as[ix.getX(i)], b = as[ix.getX(i + 1)], d = as[ix.getX(i + 2)]; if (a !== b && b !== d && a !== d) keep.push(a, b, d); }
  const out = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a); out.setIndex(new THREE.BufferAttribute(tidy(keep, n), 1)); return out;
}
/** Triangles that close the small holes in a cloth: every edge that has no other side is followed round, and what is no longer round than `most` is a hole and not where it ends. */
export function darn(ix: ArrayLike<number>, p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, most: number, where: (i: number) => boolean): number[] {
  const at = new Map<string, number>(), one = new Map<number, number>(), as = (i: number) => { let o = one.get(i); if (o === undefined) { const k = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`; o = at.get(k); if (o === undefined) at.set(k, o = i); one.set(i, o); } return o; }, n = p.count, edges = new Set<number>(), next = new Map<number, number>(), out: number[] = [];
  for (let t = 0; t < ix.length; t += 3) { const c = [0, 1, 2].map(k => as(ix[t + k])); for (let k = 0; k < 3; k++) edges.add(c[k] * n + c[(k + 1) % 3]); } for (const e of edges) { const a = Math.floor(e / n), b = e % n; if (a !== b && !edges.has(b * n + a) && where(a) && where(b)) next.set(b, a); }
  while (next.size) { const loop: number[] = [], first = next.keys().next().value!; let v: number | undefined = first, long = 0; while (v !== undefined && next.has(v)) { const to: number = next.get(v)!; next.delete(v); loop.push(v); long += Math.hypot(p.getX(v) - p.getX(to), p.getY(v) - p.getY(to), p.getZ(v) - p.getZ(to)); v = to; } if (v !== first || long > most || loop.length < 3) continue;
    let lo = 1, hi = loop.length - 1, up = true, a = loop[0]; let b = loop[lo], c = loop[hi]; out.push(a, b, c); while (hi - lo > 1) { if (up) { a = loop[++lo]; out.push(b, a, c); b = a; } else { a = loop[--hi]; out.push(b, a, c); c = a; } up = !up; } }
  return out;
}
/** Everything of `scene` that has a rough shape to stand in for it (`userData.rough`) takes it on, until the function given back is called. */
export function standIn(all: THREE.Mesh[]) { const was = all.map(m => m.geometry); for (const m of all) m.geometry = m.userData.rough; return () => all.forEach((m, i) => { m.geometry = was[i]; }); }
/** Points that say the same in everything are kept once: `ix` tells which of them each corner is, `keep` where each was found first. Not a bit of the picture changes. */
export function same(all: readonly Uint32Array[], sizes: readonly number[], n: number) {
  let room = 1024; while (room < n * 2) room *= 2; const at = new Int32Array(room), ix = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 0; for (let a = 0; a < all.length; a++) { const d = all[a], s = sizes[a]; for (let k = i * s, e = k + s; k < e; k++) { h = Math.imul(h ^ d[k], 0x9e3779b1); h ^= h >>> 15; } } h &= room - 1;
    search: for (;; h = h + 1 & room - 1) { const j = at[h] - 1; if (j < 0) { at[h] = m + 1; keep[m] = i; ix[i] = m++; break; } const o = keep[j]; for (let a = 0; a < all.length; a++) { const d = all[a], s = sizes[a]; for (let k = 0; k < s; k++) if (d[i * s + k] !== d[o * s + k]) continue search; } ix[i] = j; break; }
  }
  return { ix, keep: keep.subarray(0, m) };
}
/** Joins the corners of a thing whose triangles each have three of their own, in place: a third of the work for the graphics card and of the room it takes. */
export function weld(g: THREE.BufferGeometry, always = false): THREE.BufferGeometry {
  const list = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = g.attributes.position?.count ?? 0; if (g.index || !always && n < 96 || Object.keys(g.morphAttributes).length || list.some(([, a]) => !(a instanceof THREE.BufferAttribute) || a instanceof THREE.InstancedBufferAttribute || a.count !== n || !(a.array instanceof Float32Array) || a.usage !== THREE.StaticDrawUsage)) return g;
  const { ix, keep } = same(list.map(([, a]) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), list.map(([, a]) => a.itemSize), n), m = keep.length; if (!always && m > n * 0.8) return g;
  for (const [k, a] of list) { const s = a.itemSize, from = a.array, to = new Float32Array(m * s); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) to[i * s + c] = from[keep[i] * s + c]; g.setAttribute(k, new THREE.BufferAttribute(to, s, a.normalized)); }
  g.setIndex(new THREE.BufferAttribute(m > 65535 ? ix : new Uint16Array(ix), 1)); return g;
}
/** The same for all there is of something, before it is drawn for the first time. */
export function* welded(all: THREE.Object3D): Generator<void> { const it: THREE.BufferGeometry[] = []; all.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(o as THREE.BatchedMesh).isBatchedMesh) it.push(m.geometry); }); let n = 0; for (const g of new Set(it)) { n += g.index ? 0 : g.attributes.position?.count ?? 0; weld(g); if (n > 40000) { n = 0; yield; } } }
/** Whatever shares its material with something that is there many times is drawn like that too, once: the graphics card needs a program less, and three.js need not look for the other one at every picture. */
export function alike(all: THREE.Object3D) {
  const many = new Set<unknown>(); all.traverse(o => { if (o instanceof THREE.InstancedMesh) many.add(o.material); }); all.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(o instanceof THREE.InstancedMesh) && !(o as THREE.BatchedMesh).isBatchedMesh && many.has(m.material)) Object.assign(o, { isInstancedMesh: true, instanceMatrix: STILL, previousInstanceMatrix: null, instanceColor: null, morphTexture: null, count: 1 }); });
}
const STILL = new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Matrix4().elements), 16);
