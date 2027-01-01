// Makes work for the graphics card smaller without anyone seeing it. A shadow, a reflection in a key or the dark in a corner does not need every point of a scanned hand.
import * as THREE from 'three'; import { type Job, tidy } from './slim.ts'; import { slimmed } from './aside.ts';
/** The same thing with fewer points, one in every little cube `cell` wide. They are still points of its surface, so it keeps its place and size to a fraction of that. */
export function rough(g: THREE.BufferGeometry, cell: number, /** Points to do without, with all that hangs on them: a lining would run into its cloth. */ not?: Uint8Array): THREE.BufferGeometry {
  const p = g.attributes.position, ix = g.index!, n = p.count, home = new Map<number, number>(), as = new Int32Array(n).fill(-1), used = new Uint8Array(n); const off = (i: number) => !!not && !!(not[ix.getX(i)] || not[ix.getX(i + 1)] || not[ix.getX(i + 2)]); for (let i = 0; i < ix.count; i += 3) if (!off(i)) for (let k = 0; k < 3; k++) used[ix.getX(i + k)] = 1; const c = (v: number) => Math.floor(v / cell) + 1024, key = (i: number) => (c(p.getX(i)) * 2048 + c(p.getY(i))) * 2048 + c(p.getZ(i)), far = (i: number) => { let d = 0; for (const v of [p.getX(i), p.getY(i), p.getZ(i)]) d += (v / cell - Math.floor(v / cell) - 0.5) ** 2; return d; };
  for (let i = 0; i < n; i++) if (used[i]) { const k = key(i), was = home.get(k); if (was === undefined || far(i) < far(was)) home.set(k, i); } for (let i = 0; i < n; i++) if (used[i]) as[i] = home.get(key(i))!;
  const keep: number[] = []; for (let i = 0; i < ix.count; i += 3) { if (off(i)) continue; const a = as[ix.getX(i)], b = as[ix.getX(i + 1)], d = as[ix.getX(i + 2)]; if (a !== b && b !== d && a !== d) keep.push(a, b, d); }
  const out = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a); Object.assign(out.morphAttributes, g.morphAttributes); out.morphTargetsRelative = g.morphTargetsRelative; out.setIndex(new THREE.BufferAttribute(tidy(keep, n), 1)); return out;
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
  let room = 1024; while (room < n * 2) room *= 2; const at = new Int32Array(room), ix = new Uint32Array(n), keep = new Uint32Array(n), wide = sizes.reduce((a, s) => a + s, 0), d = new Uint32Array(n * wide); let m = 0, on = 0; all.forEach((a, k) => { const s = sizes[k]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) d[i * wide + on + c] = a[i * s + c]; on += s; });
  for (let i = 0; i < n; i++) {
    const f = i * wide; let h = 0; for (let k = f; k < f + wide; k++) { h = Math.imul(h ^ d[k], 0x9e3779b1); h ^= h >>> 15; } h &= room - 1;
    for (;; h = h + 1 & room - 1) { const j = at[h] - 1; if (j < 0) { at[h] = m + 1; keep[m] = i; ix[i] = m++; break; } const o = keep[j] * wide; let k = 0; while (k < wide && d[f + k] === d[o + k]) k++; if (k === wide) { ix[i] = j; break; } }
  }
  return { ix, keep: keep.subarray(0, m) };
}
const rounded = (a: ArrayLike<number>) => { const o = new Int32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = Math.round(a[i] * 16384); return new Uint32Array(o.buffer); };
/** Joins the corners of a thing whose triangles each have three of their own, in place: a third of the work for the graphics card and of the room it takes. */
export function weld(g: THREE.BufferGeometry, always = false): THREE.BufferGeometry {
  const list = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = g.attributes.position?.count ?? 0; if (g.index || !always && n < 96 || Object.keys(g.morphAttributes).length || list.some(([, a]) => !(a instanceof THREE.BufferAttribute) || a instanceof THREE.InstancedBufferAttribute || a.count !== n || !(a.array instanceof Float32Array) || a.usage !== THREE.StaticDrawUsage)) return g;
  const { ix, keep } = same(list.map(([k, a]) => k === 'normal' ? /* worked out triangle by triangle, the same way comes out a hair different */ rounded(a.array) : new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), list.map(([, a]) => a.itemSize), n), m = keep.length; if (!always && m > n * 0.8) return g;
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
/** For every point the middle of the bones that hold it: where that changes along a sleeve, the sleeve bends, however straight it is now. */
function held(g: THREE.BufferGeometry, bones: readonly THREE.Vector3[]) { const I = g.attributes.skinIndex, W = g.attributes.skinWeight, o = new Float32Array(I.count * 3); for (let i = 0; i < I.count; i++) for (let k = 0; k < 4; k++) { const b = bones[I.getComponent(i, k)], w = W.getComponent(i, k); if (b && w) { o[i * 3] += b.x * w; o[i * 3 + 1] += b.y * w; o[i * 3 + 2] += b.z * w; } } return o; }
/** What `slim` has to know of a thing, or of the things in a batch: everything its points say. How fast that changes on the way from one to the next tells how far off it may be. */
export function toSlim(g: THREE.BufferGeometry, errors: readonly number[], parts: Job['parts'], /** Where its bones are, if it has any. */ bones?: readonly THREE.Vector3[]): Job {
  const flat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = a.getComponent(i, c); return o; }, P = flat(g.attributes.position), also: Job['also'] = [];
  for (const [k, x] of Object.entries(g.attributes)) { if (/^(position|normal|skin.*|batchAt)$/.test(k)) continue; const a = flat(x), size = x.itemSize; let long = 0, wide = 0; for (const { ix, from } of parts) for (let i = 0; i + 2 < ix.length; i += Math.max(3, Math.floor(ix.length / 3000) * 3)) { const p = ix[i] + from, q = ix[i + 1] + from; long += Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]); let d = 0; for (let c = 0; c < size; c++) d += (a[p * size + c] - a[q * size + c]) ** 2; wide += Math.sqrt(d); } if (wide) also.push({ a, size, per: 3 * wide / long }); }
  if (bones && g.attributes.skinIndex) also.push({ a: held(g, bones), size: 3, per: 4 }); return { P, N: flat(g.attributes.normal), errors, parts, also };
}
/** How much wider than its error a step of `slim` counts: no line in the picture is off by more than a third of a point. */
export const STEP = 2.5;
/** How far off the steps of a piano may be, in its own measure: from a tenth of a millimetre to three. */ export const ERRORS = [0.1, 0.2, 0.4, 0.8, 1.6, 3.2].map(c => c * 0.0058);
/** Gives a thing another list of triangles. The graphics card forgets the old one, and need not be sent the points again. */
export function relist(g: THREE.BufferGeometry, ix: THREE.BufferAttribute) { const all = g.attributes; g.attributes = {} as typeof all; g.dispose(); g.attributes = all; g.setIndex(ix); }
/** From far away nobody can tell a thousand triangles in one point of the picture from three. Gives a thing its `lists` with fewer and fewer of them, and draws the one whose `cells`, in its own measure, are no wider than most of a point. All of them lie one after another in one list. Gives back what has to be told of every thing of that shape, and of the bone it goes with if it has one. */
export function afar(g: THREE.BufferGeometry, cells: readonly number[], lists: readonly ArrayLike<number>[], /** A number that goes with each of them, kept as `userData.one` while it is drawn. */ ones?: readonly number[]) {
  const all: ArrayLike<number>[] = [g.index!.array], size = [0], one = [1]; cells.forEach((c, k) => { const was = all[all.length - 1], now = lists[k]; if (now.length < was.length * 0.7) { all.push(now); size.push(c); one.push(ones?.[k] ?? 1); } }); if (all.length < 2) return () => {};
  const n = all.reduce((a, l) => a + l.length, 0), ix = g.attributes.position.count > 65535 ? new Uint32Array(n) : new Uint16Array(n), at: number[] = []; let k = 0; for (const l of all) { at.push(k); ix.set(l, k); k += l.length; } relist(g, new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, all[0].length); g.userData.full = all[0].length; if (!g.boundingSphere) g.computeBoundingSphere();
  /* where it lies: a box if it keeps its shape, or a ball round the middle that has room for what its bones do */ if (!g.boundingBox) g.computeBoundingBox();
  return picked(g, size, at, all.map(l => l.length), ones && one);
}
/* on its own, or it would hold on to every list for as long as the thing is there */ const picked = (g: THREE.BufferGeometry, size: number[], at: number[], count: number[], one?: number[]) =>
  (o: THREE.Mesh, by?: THREE.Object3D) => { const bent = (o as THREE.SkinnedMesh).isSkinnedMesh, many = (o as object) instanceof THREE.InstancedMesh && (o as THREE.InstancedMesh).count > 1, before = o.onBeforeRender, pick = (e: THREE.Vector3, px: number, much = 0.75) => {
    const M = o.matrixWorld.elements, s = Math.hypot(M[0], M[1], M[2]); let far: number; if (bent) far = (by ? c1.setFromMatrixPosition(by.matrixWorld) : c1.copy(g.boundingSphere!.center)).applyMatrix4(o.matrixWorld).distanceTo(e) / s - g.boundingSphere!.radius * 1.6; else { const box = many ? (o as THREE.InstancedMesh).boundingBox ?? ((o as THREE.InstancedMesh).computeBoundingBox(), (o as THREE.InstancedMesh).boundingBox!) : g.boundingBox!; far = away(o, e, box); }
    far *= px * much; let l = 0; while (l + 1 < size.length && size[l + 1] <= far) l++; g.setDrawRange(at[l], count[l]); if (one) g.userData.one = one[l]; };
  o.onBeforeRender = (r, s, e, ...rest) => { before.call(o, r, s, e, ...rest); const to = r.getRenderTarget(), m = e.matrixWorld.elements; pick(c2.set(m[12], m[13], m[14]), 2 / (e.projectionMatrix.elements[5] * (to ? to.height : r.domElement.height)), (s as THREE.Scene).overrideMaterial ? 1.5 : 0.75); }; /* a depth or a shadow has no light on it that would give it away */ o.onBeforeShadow = () => pick(EYE.at, EYE.px, 1.5); };
/** The same for one thing with bones, in millimetres, once a thread of its own has found the lists. */
export async function afarBent(g: THREE.BufferGeometry, bones: readonly THREE.Vector3[], errors: readonly number[]) { const [s] = await slimmed(toSlim(g, errors, [{ ix: Uint32Array.from(g.index!.array), from: 0, n: g.attributes.position.count }], bones)); return s ? afar(g, s.size.slice(1).map(e => e * STEP), s.all.slice(1)) : () => {}; }
/** How far a thing is from the eye, in its own measure. */
export const away = (o: THREE.Object3D, eye: THREE.Vector3, box: THREE.Box3) => box.distanceToPoint(c1.copy(eye).applyMatrix4(inv.copy(o.matrixWorld).invert()));
const c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), inv = new THREE.Matrix4();
