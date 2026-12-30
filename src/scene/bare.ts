// A depth or a shadow asks where things are, not how light falls on them. So a piano has a bare shape for those two passes: nothing but points, shared by all sides that meet in one,
// fewer of them than its picture needs, and everything in it that stays where it is, a hundred small things, drawn as one.
import * as THREE from 'three'; import { away, type Batch, ERRORS, EYE, type Lists, relist, same, STEP } from './coarse.ts'; import { type Slim, tidy } from './slim.ts'; import { slimmed } from './aside.ts';
/** The steps to choose from: how coarse each is, and where its triangles are in the list. */
type Steps = { size: number[]; at: number[]; count: number[] };
const OFF = 31, eye = new THREE.Vector3();
const listOf = (g: THREE.BufferGeometry): ArrayLike<number> => { const n = g.attributes.position.count; return !g.index ? Uint32Array.from({ length: n }, (_, i) => i) : g.userData.full ? g.index.array.subarray(0, g.userData.full as number) : g.index.array; };
/** Points in the same place are one: the places there are, and which of them every corner in `ix` is. */
const joined = (P: Float32Array, ix: Uint32Array) => { for (let i = 0; i < P.length; i++) P[i] += 0; /* minus nothing is nothing */ const { ix: of, keep } = same([new Uint32Array(P.buffer, P.byteOffset, P.length)], [3], P.length / 3), Q = new Float32Array(keep.length * 3); keep.forEach((i, j) => { for (let c = 0; c < 3; c++) Q[j * 3 + c] = P[i * 3 + c]; }); return { P: Q, ix: ix.map(i => of[i]) }; };
/** The bare shape of some things together, each where `at` puts it. */
export function bare(all: readonly { g: THREE.BufferGeometry; at?: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const lists = all.map(x => listOf(x.g)), n = all.reduce((s, x) => s + x.g.attributes.position.count, 0), P = new Float32Array(n * 3), ix = new Uint32Array(lists.reduce((s, l) => s + l.length, 0)), v = new THREE.Vector3(); let k = 0, m = 0;
  all.forEach(({ g, at }, j) => { const p = g.attributes.position, l = lists[j], turned = at && at.determinant() < 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (at) v.applyMatrix4(at); v.toArray(P, (k + i) * 3); } for (let i = 0; i < l.length; i += 3) { ix[m++] = k + l[i]; ix[m++] = k + l[i + (turned ? 2 : 1)]; ix[m++] = k + l[i + (turned ? 1 : 2)]; } k += p.count; });
  const q = joined(P, ix), out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(q.P, 3)); out.setIndex(new THREE.BufferAttribute(tidy(q.ix, q.P.length / 3), 1)); out.setDrawRange(0, ix.length); out.computeBoundingBox(); out.computeBoundingSphere(); out.userData.steps = { size: [0], at: [0], count: [ix.length] } satisfies Steps; return out;
}
/** Its coarser steps, once a thread of its own has found them. */
export const fewer = (g: THREE.BufferGeometry): Promise<void> => { const P = Float32Array.from(g.attributes.position.array), n = P.length / 3; return slimmed({ P, N: new Float32Array(P.length), also: [], errors: ERRORS, parts: [{ ix: Uint32Array.from(g.index!.array), from: 0, n }] }).then(([l]) => {
  if (!l || l.all.length < 2) return; const s: Steps = { size: l.size.map(e => e * STEP), at: [], count: [] }, all = [g.index!.array, ...l.all.slice(1)], to = new (n > 65535 ? Uint32Array : Uint16Array)(all.reduce((s, l) => s + l.length, 0)); let at = 0; for (const l of all) { s.at.push(at); s.count.push(l.length); to.set(l, at); at += l.length; } relist(g, new THREE.BufferAttribute(to, 1)); g.userData.steps = s; }); };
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
  *make(groups: readonly THREE.Object3D[], own: (o: THREE.Object3D) => boolean, /** What is left out of the picture just now, but comes back. */ hid: (o: THREE.Object3D) => boolean, /** A string is as thin as it gets. */ thin = true): Generator<void> {
    const less = (g: THREE.BufferGeometry) => { if (thin) this.jobs.push(fewer(g)); };
    for (const g of groups) {
      g.updateWorldMatrix(true, true); const into = g.matrixWorld.clone().invert(), by = new Map<string, One[]>(), big: THREE.Mesh[] = [], batches: Batch[] = [];
      g.traverse(x => { const o = x as THREE.Mesh, m = o.material as THREE.MeshStandardMaterial; if (!o.isMesh || !(o.layers.mask & 1) && !hid(o) || (o as THREE.SkinnedMesh).isSkinnedMesh || o.userData.loose || o.userData.rough || o.customDepthMaterial || Array.isArray(m) || m.transparent || !m.depthWrite || m.alphaTest > 0 || m.alphaMap || Object.keys(o.geometry.morphAttributes).length || o.geometry.drawRange.start || o.geometry.drawRange.count !== Infinity && !o.geometry.userData.full) return;
        if ((x as THREE.BatchedMesh).isBatchedMesh) { batches.push(x as Batch); return; } const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3, many = (o as unknown as THREE.InstancedMesh).isInstancedMesh && (o as object) instanceof THREE.InstancedMesh; if (many || own(o)) { if (n > 60) big.push(o); return; }
        const up: THREE.Object3D[] = []; for (let p: THREE.Object3D = o; p !== g; p = p.parent!) up.push(p); const k = [m.side, m.shadowSide, o.castShadow, o.userData.front !== undefined].join(); by.set(k, [...by.get(k) ?? [], { o, at: into.clone().multiply(o.matrixWorld), cast: o.castShadow, up, was: up.map(p => p.matrix.clone()) }]); });
      for (const o of big) { const now = bare([{ g: o.geometry }]); less(now); if ((o as unknown as THREE.InstancedMesh).isInstancedMesh && (o as object) instanceof THREE.InstancedMesh) (o as unknown as THREE.InstancedMesh).computeBoundingBox(); this.swaps.push({ o, now }); hook(o, (light, from, px, least) => { if (o.geometry !== now) return; const s = now.userData.steps as Steps, l = step(s, o, (o as unknown as THREE.InstancedMesh).boundingBox ?? now.boundingBox!, from, px, least); now.setDrawRange(s.at[l], s.count[l]); }); yield; }
      for (const b of batches) { this.batch(b); yield; }
      for (const all of by.values()) { if (all.length < 2) continue; const m = all[0].o.material as THREE.Material, mesh = new THREE.Mesh(bare(all.map(x => ({ g: x.o.geometry, at: x.at }))), new THREE.MeshBasicMaterial({ side: m.side })); mesh.material.shadowSide = m.shadowSide; less(mesh.geometry); mesh.name = 'bare'; mesh.castShadow = all[0].cast; mesh.userData.front = 9; mesh.layers.set(OFF); g.add(mesh); mesh.updateMatrixWorld(true); this.sets.push({ of: g, all, mesh }); hook(mesh, (_, from, px, least) => { const q = mesh.geometry, s = q.userData.steps as Steps, l = step(s, mesh, q.boundingBox!, from, px, least); q.setDrawRange(s.at[l], s.count[l]); }); yield; }
    }
  }
  /** Done when all of them have their coarser steps. */ readonly jobs: Promise<void>[] = [];
  /** The batches there are, and what gives each of them fewer triangles for the picture too, once those are known. */
  readonly batches: { b: Batch; add: (l: Slim[]) => void }[] = [];
  /** The coarser triangles of all shapes in it go behind the others in its list, step by step, so that each step is one stretch, and it is told which to take. */
  private batch(b: Batch) {
    const g = b.geometry, P = g.attributes.position.array, list = b.userData.lists as Lists, all = b._geometryInfo.map(i => ({ from: i.vertexStart, n: i.vertexCount, own: Uint32Array.from(g.index!.array.subarray(i.start, i.start + i.count), v => v - i.vertexStart) })), full = b._geometryInfo.reduce((s, i) => s + i.count, 0); b.computeBoundingBox(); const box = b.boundingBox!.clone();
    const add = (l: Slim[], s: Steps) => {
      if (!l.length) return; const was = g.index!.array, more: ArrayLike<number>[] = []; let end = was.length, last = full; for (const e of ERRORS) { const q = l.map(x => { let l = 0; while (l + 1 < x.size.length && x.size[l + 1] <= e) l++; return x.all[l]; }), n = q.reduce((s, l) => s + l.length, 0); if (n > last * 0.75) continue; last = n; s.size.push(e * STEP); s.at.push(list.at.length); const at: number[] = []; q.forEach((l, i) => { at.push(end); end += l.length; more.push(Uint32Array.from(l, v => v + all[i].from)); }); list.at.push(at); list.count.push(q.map(l => l.length)); }
      if (more.length) { const ix = g.attributes.position.count > 65535 ? new Uint32Array(end) : new Uint16Array(end); ix.set(was); let at = was.length; for (const l of more) { ix.set(l, at); at += l.length; } relist(g, new THREE.BufferAttribute(ix, 1)); b._visibilityChanged = true; }
    }, deep: Steps = { size: [0], at: [0], count: [] }, lit: Steps = { size: [0], at: [0], count: [] }; this.batches.push({ b, add: l => add(l, lit) }); this.jobs.push(slimmed({ P: Float32Array.from(P), N: new Float32Array(P.length), also: [], errors: ERRORS, parts: all.map(x => ({ ix: x.own, from: x.from, n: x.n })) }).then(l => add(l, deep)));
    hook(b, (light, from, px, least) => { const s = light ? lit : deep; list.now = s.at[step(s, b, box, from, light ? px * 1.5 : px, least)]; });
  }
  /** Does something that asks for nothing but where things are. */
  for(f: () => void) {
    const back = this.back; for (const { o, now } of this.swaps) if (o.visible && !(o.material as THREE.Material).transparent) { const was = o.geometry; o.geometry = now; back.push(() => { o.geometry = was; }); }
    for (const s of this.sets) {
      /* whatever turns out to move after all is on its own from then on */ const gone = s.all.filter(x => x.o.castShadow !== x.cast || (x.o.material as THREE.Material).transparent || x.up.some((p, i) => p.matrix.elements.some((v, k) => v !== x.was[i].elements[k]))); if (gone.length) { s.all = s.all.filter(x => !gone.includes(x)); s.mesh.geometry.dispose(); if (s.all.length) void fewer(s.mesh.geometry = bare(s.all.map(x => ({ g: x.o.geometry, at: x.at })))); }
      if (!s.all.length || !s.all.every(x => x.o.layers.mask & 1 && x.up.every(p => p.visible))) continue; for (const x of s.all) x.o.layers.disable(0); s.mesh.visible = true; s.mesh.layers.set(0); back.push(() => { for (const x of s.all) x.o.layers.enable(0); s.mesh.layers.set(OFF); });
    }
    try { f(); } finally { for (const b of back) b(); back.length = 0; }
  }
}
