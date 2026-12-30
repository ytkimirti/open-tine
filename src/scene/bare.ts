// A depth or a shadow asks where things are, not how light falls on them. So a piano has a bare shape for those two passes: nothing but points, shared by all sides that meet in one,
// fewer of them than its picture needs, and everything in it that stays where it is, a hundred small things, drawn as one.
import * as THREE from 'three'; import { away, type Batch, EYE, type Lists, same, tidy } from './coarse.ts';
/** The steps to choose from: how coarse each is, and where its triangles are in the list. */
type Steps = { size: number[]; at: number[]; count: number[] };
const MM = 0.0058, CELLS = [0.35, 0.7, 1.2, 2, 3.4, 5.5].map(c => c * MM), OFF = 31, eye = new THREE.Vector3();
/** The triangles of `ix` with one point in every little cube `cell` wide. */
export function crowd(P: ArrayLike<number>, ix: ArrayLike<number>, cell: number): Uint32Array {
  const n = P.length / 3, key = new Uint32Array(n * 3), miss = new Float32Array(n); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = P[i * 3 + c] / cell, f = Math.floor(v); key[i * 3 + c] = f; miss[i] += (v - f - 0.5) ** 2; }
  const { ix: of, keep } = same([key], [3], n), best = keep.slice(); for (let i = 0; i < n; i++) if (miss[i] < miss[best[of[i]]]) best[of[i]] = i;
  const out = new Uint32Array(ix.length); let m = 0; for (let i = 0; i < ix.length; i += 3) { const a = best[of[ix[i]]], b = best[of[ix[i + 1]]], c = best[of[ix[i + 2]]]; if (a !== b && b !== c && a !== c) { out[m++] = a; out[m++] = b; out[m++] = c; } } return out.slice(0, m);
}
const steps = (P: ArrayLike<number>, ix: ArrayLike<number>, cells: readonly number[]) => { const all = [ix], size = [0]; for (const c of cells) { const was = all[all.length - 1], now = crowd(P, was, c); if (now.length < was.length * 0.75) { all.push(now); size.push(c); } } return { all, size }; };
const listOf = (g: THREE.BufferGeometry): ArrayLike<number> => { const n = g.attributes.position.count; return !g.index ? Uint32Array.from({ length: n }, (_, i) => i) : g.userData.full ? g.index.array.subarray(0, g.userData.full as number) : g.index.array; };
/** The bare shape of some things together, each where `at` puts it. */
export function bare(all: readonly { g: THREE.BufferGeometry; at?: THREE.Matrix4 }[], cells: readonly number[] = CELLS): THREE.BufferGeometry {
  const lists = all.map(x => listOf(x.g)), n = all.reduce((s, x) => s + x.g.attributes.position.count, 0), P = new Float32Array(n * 3), ix = new Uint32Array(lists.reduce((s, l) => s + l.length, 0)), v = new THREE.Vector3(); let k = 0, m = 0;
  all.forEach(({ g, at }, j) => { const p = g.attributes.position, l = lists[j], turned = at && at.determinant() < 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (at) v.applyMatrix4(at); v.toArray(P, (k + i) * 3); } for (let i = 0; i < l.length; i += 3) { ix[m++] = k + l[i]; ix[m++] = k + l[i + (turned ? 2 : 1)]; ix[m++] = k + l[i + (turned ? 1 : 2)]; } k += p.count; });
  for (let i = 0; i < P.length; i++) P[i] += 0; /* minus nothing is nothing */ const { ix: of, keep } = same([new Uint32Array(P.buffer)], [3], n), Q = new Float32Array(keep.length * 3); keep.forEach((i, j) => { for (let c = 0; c < 3; c++) Q[j * 3 + c] = P[i * 3 + c]; }); const { all: q, size } = steps(Q, ix.map(i => of[i]), cells);
  const out = new THREE.BufferGeometry(), sum = q.reduce((s, l) => s + l.length, 0), to = keep.length > 65535 ? new Uint32Array(sum) : new Uint16Array(sum), s: Steps = { size, at: [], count: [] }; let at = 0; for (const l of q) { s.at.push(at); s.count.push(l.length); to.set(tidy(l, keep.length), at); at += l.length; }
  out.setAttribute('position', new THREE.BufferAttribute(Q, 3)); out.setIndex(new THREE.BufferAttribute(to, 1)); out.setDrawRange(0, s.count[0]); out.computeBoundingBox(); out.computeBoundingSphere(); out.userData.steps = s; return out;
}
/** Which of the steps will do: no coarser than half a point where depths are asked for, as the dark in a corner comes from comparing neighbours, and in a shadow than a point and a half of the picture or a point of its map. */
const step = (s: Steps, o: THREE.Object3D, box: THREE.Box3, from: THREE.Vector3, px: number, least = 0) => { const far = Math.max(away(o, from, box) * px, least / o.matrixWorld.getMaxScaleOnAxis()); let l = 0; while (l + 1 < s.size.length && s.size[l + 1] <= far) l++; return l; };
const hook = (o: THREE.Object3D, pick: (light: boolean, from: THREE.Vector3, px: number, least?: number) => void) => {
  const a = o.onBeforeRender, b = o.onBeforeShadow; o.onBeforeRender = (r, s, c, ...rest) => { const to = r.getRenderTarget(), light = !(s as THREE.Scene | null)?.overrideMaterial; pick(light, eye.setFromMatrixPosition(c.matrixWorld), 1 / (c.projectionMatrix.elements[5] * (to ? to.height : r.domElement.height))); a.call(o, r, s, c, ...rest); }; o.onBeforeShadow = (...x) => { pick(false, EYE.at, EYE.px * 1.5, EYE.shade); b.apply(o, x); };
};
type One = { o: THREE.Mesh; at: THREE.Matrix4; cast: boolean; up: THREE.Object3D[]; was: THREE.Matrix4[] };
type Set_ = { of: THREE.Object3D; all: One[]; mesh: THREE.Mesh };
export class Bare {
  private sets: Set_[] = []; private swaps: { o: THREE.Mesh; now: THREE.BufferGeometry }[] = []; private back: (() => void)[] = [];
  /** Makes them, a few at a time. What is in `own` can be hidden by itself, and is not put together with anything. */
  *make(groups: readonly THREE.Object3D[], own: (o: THREE.Object3D) => boolean, /** What is left out of the picture just now, but comes back. */ hid: (o: THREE.Object3D) => boolean, cells: readonly number[] = CELLS): Generator<void> {
    for (const g of groups) {
      g.updateWorldMatrix(true, true); const into = g.matrixWorld.clone().invert(), by = new Map<string, One[]>(), big: THREE.Mesh[] = [], batches: Batch[] = [];
      g.traverse(x => { const o = x as THREE.Mesh, m = o.material as THREE.MeshStandardMaterial; if (!o.isMesh || !(o.layers.mask & 1) && !hid(o) || (o as THREE.SkinnedMesh).isSkinnedMesh || o.userData.loose || o.userData.rough || o.customDepthMaterial || Array.isArray(m) || m.transparent || !m.depthWrite || m.alphaTest > 0 || m.alphaMap || Object.keys(o.geometry.morphAttributes).length || o.geometry.drawRange.start || o.geometry.drawRange.count !== Infinity && !o.geometry.userData.full) return;
        if ((x as THREE.BatchedMesh).isBatchedMesh) { batches.push(x as Batch); return; } const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3, many = (o as unknown as THREE.InstancedMesh).isInstancedMesh && (o as object) instanceof THREE.InstancedMesh; if (many || own(o)) { if (n > 60) big.push(o); return; }
        const up: THREE.Object3D[] = []; for (let p: THREE.Object3D = o; p !== g; p = p.parent!) up.push(p); const k = [m.side, m.shadowSide, o.castShadow, o.userData.front !== undefined].join(); by.set(k, [...by.get(k) ?? [], { o, at: into.clone().multiply(o.matrixWorld), cast: o.castShadow, up, was: up.map(p => p.matrix.clone()) }]); });
      for (const o of big) { const now = bare([{ g: o.geometry }], cells); if ((o as unknown as THREE.InstancedMesh).isInstancedMesh && (o as object) instanceof THREE.InstancedMesh) (o as unknown as THREE.InstancedMesh).computeBoundingBox(); this.swaps.push({ o, now }); hook(o, (light, from, px, least) => { if (o.geometry !== now) return; const s = now.userData.steps as Steps, l = step(s, o, (o as unknown as THREE.InstancedMesh).boundingBox ?? now.boundingBox!, from, px, least); now.setDrawRange(s.at[l], s.count[l]); }); yield; }
      for (const b of batches) { this.batch(b); yield; }
      for (const all of by.values()) { if (all.length < 2) continue; const m = all[0].o.material as THREE.Material, mesh = new THREE.Mesh(bare(all.map(x => ({ g: x.o.geometry, at: x.at })), cells), new THREE.MeshBasicMaterial({ side: m.side })); mesh.material.shadowSide = m.shadowSide; mesh.name = 'bare'; mesh.castShadow = all[0].cast; mesh.userData.front = 9; mesh.layers.set(OFF); g.add(mesh); mesh.updateMatrixWorld(true); this.sets.push({ of: g, all, mesh }); hook(mesh, (_, from, px, least) => { const q = mesh.geometry, s = q.userData.steps as Steps, l = step(s, mesh, q.boundingBox!, from, px, least); q.setDrawRange(s.at[l], s.count[l]); }); yield; }
    }
  }
  /** The coarser triangles of all shapes in it go behind the others in its list, step by step, so that each step is one stretch, and it is told which to take. */
  private batch(b: Batch) {
    const g = b.geometry, P = g.attributes.position.array, was = g.index!.array, list = b.userData.lists as Lists, all = b._geometryInfo.map(i => { const from = i.vertexStart, own = was.subarray(i.start, i.start + i.count); return { from, own, ...steps(P.slice(from * 3, (from + i.vertexCount) * 3), own.map(v => v - from), CELLS) }; }), size = [0];
    const more: number[][] = []; let end = was.length, last = end; for (const c of CELLS) { const q = all.map(x => { let l = 0; while (l + 1 < x.size.length && x.size[l + 1] <= c) l++; return l ? x.all[l] : x.own.map(v => v - x.from); }), n = q.reduce((s, l) => s + l.length, 0); if (n > last * 0.75) continue; last = n; size.push(c); const at: number[] = []; q.forEach((l, i) => { at.push(end); end += l.length; more.push(Array.from(l, v => v + all[i].from)); }); list.at.push(at); list.count.push(q.map(l => l.length)); }
    if (size.length < 2) return; const ix = g.attributes.position.count > 65535 ? new Uint32Array(end) : new Uint16Array(end); ix.set(was); let k = was.length; for (const l of more) { ix.set(l, k); k += l.length; } g.setIndex(new THREE.BufferAttribute(ix, 1)); b._visibilityChanged = true; b.computeBoundingBox(); const box = b.boundingBox!.clone(), s: Steps = { size, at: [], count: [] };
    hook(b, (light, from, px, least) => { list.now = light ? 0 : step(s, b, box, from, px, least); });
  }
  /** Does something that asks for nothing but where things are. */
  for(f: () => void) {
    const back = this.back; for (const { o, now } of this.swaps) if (o.visible && !(o.material as THREE.Material).transparent) { const was = o.geometry; o.geometry = now; back.push(() => { o.geometry = was; }); }
    for (const s of this.sets) {
      /* whatever turns out to move after all is on its own from then on */ const gone = s.all.filter(x => x.o.castShadow !== x.cast || (x.o.material as THREE.Material).transparent || x.up.some((p, i) => p.matrix.elements.some((v, k) => v !== x.was[i].elements[k]))); if (gone.length) { s.all = s.all.filter(x => !gone.includes(x)); s.mesh.geometry.dispose(); if (s.all.length) s.mesh.geometry = bare(s.all.map(x => ({ g: x.o.geometry, at: x.at }))); }
      if (!s.all.length || !s.all.every(x => x.o.layers.mask & 1 && x.up.every(p => p.visible))) continue; for (const x of s.all) x.o.layers.disable(0); s.mesh.visible = true; s.mesh.layers.set(0); back.push(() => { for (const x of s.all) x.o.layers.enable(0); s.mesh.layers.set(OFF); });
    }
    try { f(); } finally { for (const b of back) b(); back.length = 0; }
  }
}
