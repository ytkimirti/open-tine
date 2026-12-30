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
/* three.js draws the shapes of a batch one after another, and what a browser puts between a page and its graphics card makes a draw of its own of each: a keyboard costs eighty-eight, in every pass. Here every point knows which shape it belongs to, and shapes that follow each other in the list are drawn as one. */
/* once: every piano is a program of its own with this file in it, and they share three.js */
{ const C = THREE.ShaderChunk as Record<string, string>; if (!C.batching_pars_vertex.includes('batchAt')) { C.batching_pars_vertex += '\n#ifdef USE_BATCHING\nattribute float batchAt;\n#endif\n'; for (const k of ['batching_vertex', 'color_vertex']) C[k] = C[k].replace('getIndirectIndex( gl_DrawID )', 'batchAt'); } }
/** Where the triangles of each shape of a batch begin and how many corners they have, for every step of coarseness. */
export type Lists = { at: number[][]; count: number[][]; /** The step that is drawn. */ now: number };
export type Batch = THREE.BatchedMesh & { _geometryInfo: { start: number; count: number; vertexStart: number; vertexCount: number }[]; _instanceInfo: { visible: boolean; active: boolean }[]; _visibilityChanged: boolean; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _multiDrawBytesPerElement: number };
/** Draws many shapes of one material at once, each with a place of its own. */
export function batched(geos: THREE.BufferGeometry[], m: THREE.Material) {
  const q = geos.map((g, i) => { const { attributes, index } = g.index ? g : weld(g, true), x = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(attributes)) x.setAttribute(k, a); x.setIndex(index); return x.setAttribute('batchAt', new THREE.BufferAttribute(new Uint16Array(x.attributes.position.count).fill(i), 1)); });
  const sum = (f: (x: THREE.BufferGeometry) => number) => q.reduce((n, x) => n + f(x), 0), b = new THREE.BatchedMesh(q.length, sum(x => x.attributes.position.count), sum(x => x.index!.count), m) as Batch; for (const x of q) b.addInstance(b.addGeometry(x));
  const own: Lists = b.userData.lists = { at: [b._geometryInfo.map(x => x.start)], count: [b._geometryInfo.map(x => x.count)], now: 0 }; let was = -1;
  b.onBeforeRender = b.onBeforeShadow = () => {
    if (own.now === was && !b._visibilityChanged) return; was = own.now; b._visibilityChanged = false; const at = own.at[was], count = own.count[was], size = b.geometry.index!.array.BYTES_PER_ELEMENT; let n = 0, end = -1;
    for (let i = 0; i < at.length; i++) { const x = b._instanceInfo[i]; if (!x.visible || !x.active) continue; if (at[i] === end) b._multiDrawCounts[n - 1] += count[i]; else { b._multiDrawStarts[n] = at[i] * size; b._multiDrawCounts[n++] = count[i]; } end = at[i] + count[i]; } b._multiDrawCount = n; b._multiDrawBytesPerElement = size;
  };
  return Object.assign(b, { castShadow: true, receiveShadow: true, frustumCulled: false, perObjectFrustumCulled: false, sortObjects: false });
}
/** Where the picture is taken from, and how large a point of it is at a distance of one. */
export const EYE = { at: new THREE.Vector3(1e9), px: 1e-3, /** How wide a point of the shadow map is in the room. */ shade: 0 };
/** The triangles of a thing with one point in every little cube `cell` wide, for each side it faces and each place on its cloth: what is thinner than that keeps both its sides, and a seam stays a seam. `also` is what else must be alike. With `flat` it must face the same way more closely: the light on a wide smooth board comes from its corners, and one off its round edge would spoil all of it. */
export function sparse(g: THREE.BufferGeometry, cell: number, from: ArrayLike<number> = g.index!.array, also?: THREE.BufferAttribute, flat = false): Uint32Array {
  const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, n = P.count, key = new Uint32Array(n * 4), miss = new Float32Array(n), F = (v: number) => Math.floor(v / cell); let long = 0, wide = 0;
  if (T) for (let i = 0; i + 2 < from.length; i += Math.max(3, Math.floor(from.length / 3000) * 3)) { const a = from[i], b = from[i + 1]; long += Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)); wide += Math.hypot(T.getX(a) - T.getX(b), T.getY(a) - T.getY(b)); } const cloth = long && wide ? 6 * cell * wide / long : 0;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i), A = Math.abs(a), B = Math.abs(b), C = Math.abs(c), side = flat ? (Math.round(a * 3.4) + 4) * 81 + (Math.round(b * 3.4) + 4) * 9 + Math.round(c * 3.4) + 4 : A >= B && A >= C ? (a > 0 ? 0 : 1) : B >= C ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5; let more = side; if (cloth) more = Math.imul(more, 7919) + (Math.floor(T.getX(i) / cloth) & 1023) + 1024 * (Math.floor(T.getY(i) / cloth) & 1023); if (also) for (let k = 0; k < also.itemSize; k++) more = Math.imul(more, 31) + Math.round(also.getComponent(i, k) * 6);
    key.set([F(x), F(y), F(z), more], i * 4); miss[i] = (x / cell - F(x) - 0.5) ** 2 + (y / cell - F(y) - 0.5) ** 2 + (z / cell - F(z) - 0.5) ** 2;
  }
  const { ix, keep } = same([key], [4], n), best = keep.slice(); for (let i = 0; i < n; i++) if (miss[i] < miss[best[ix[i]]]) best[ix[i]] = i;
  const out = new Uint32Array(from.length); let m = 0; for (let i = 0; i < from.length; i += 3) { const a = best[ix[from[i]]], b = best[ix[from[i + 1]]], c = best[ix[from[i + 2]]]; if (a !== b && b !== c && a !== c) { out[m++] = a; out[m++] = b; out[m++] = c; } } return out.slice(0, m);
}
/** From far away nobody can tell a thousand triangles in one point of the picture from three. Gives a thing its shape again with fewer of them, a third less every time, and draws the one whose steps are no wider than most of a point. `cells` are in its own measure. All of them lie one after another in one list. Gives back what has to be told of every thing of that shape, and of the bone it goes with if it has one. */
export function afar(g: THREE.BufferGeometry, cells: readonly number[], lists?: readonly ArrayLike<number>[], also?: THREE.BufferAttribute, flat?: boolean) {
  const all: ArrayLike<number>[] = [g.index!.array], size = [0]; cells.forEach((c, k) => { const was = all[all.length - 1], now = lists?.[k] ?? sparse(g, c, was, also, flat); if (now.length < was.length * 0.7) { all.push(now); size.push(c); } }); if (all.length < 2) return () => {};
  const n = all.reduce((a, l) => a + l.length, 0), ix = g.attributes.position.count > 65535 ? new Uint32Array(n) : new Uint16Array(n), at: number[] = []; let k = 0; for (const l of all) { at.push(k); ix.set(l, k); k += l.length; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, all[0].length); g.userData.full = all[0].length; if (!g.boundingSphere) g.computeBoundingSphere();
  /* where it lies: a box if it keeps its shape, or a ball round the middle that has room for what its bones do */ if (!g.boundingBox) g.computeBoundingBox();
  return (o: THREE.Mesh, by?: THREE.Object3D) => { const bent = (o as THREE.SkinnedMesh).isSkinnedMesh, many = (o as object) instanceof THREE.InstancedMesh && (o as THREE.InstancedMesh).count > 1, before = o.onBeforeRender, pick = (e: THREE.Vector3, px: number, much = 0.75) => {
    const M = o.matrixWorld.elements, s = Math.hypot(M[0], M[1], M[2]); let far: number; if (bent) far = (by ? c1.setFromMatrixPosition(by.matrixWorld) : c1.copy(g.boundingSphere!.center)).applyMatrix4(o.matrixWorld).distanceTo(e) / s - g.boundingSphere!.radius * 1.6; else { const box = many ? (o as THREE.InstancedMesh).boundingBox ?? ((o as THREE.InstancedMesh).computeBoundingBox(), (o as THREE.InstancedMesh).boundingBox!) : g.boundingBox!; far = away(o, e, box); }
    far *= px * much; let l = 0; while (l + 1 < size.length && size[l + 1] <= far) l++; g.setDrawRange(at[l], all[l].length); };
  o.onBeforeRender = (r, s, e, ...rest) => { before.call(o, r, s, e, ...rest); const to = r.getRenderTarget(), m = e.matrixWorld.elements; pick(c2.set(m[12], m[13], m[14]), 2 / (e.projectionMatrix.elements[5] * (to ? to.height : r.domElement.height)), (s as THREE.Scene).overrideMaterial ? 1.5 : 0.75); }; /* a depth or a shadow has no light on it that would give it away */ o.onBeforeShadow = () => pick(EYE.at, EYE.px, 1.5); };
}
/** How far a thing is from the eye, in its own measure. */
export const away = (o: THREE.Object3D, eye: THREE.Vector3, box: THREE.Box3) => box.distanceToPoint(c1.copy(eye).applyMatrix4(inv.copy(o.matrixWorld).invert()));
const c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), inv = new THREE.Matrix4();
