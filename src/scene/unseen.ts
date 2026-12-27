// What stands behind something else is not drawn. The insides of a piano are most of all there is to it, and from the keys, or with the lid shut, nobody sees them.
// The graphics card is asked, picture by picture, whether a box round each of them would show anywhere. Its answer comes a little later, so the boxes are roomier than what is in them.
import * as THREE from 'three';
type Box = { box: THREE.Mesh; of: THREE.Object3D; things: THREE.Object3D[]; ask: WebGLQuery | null; asked: boolean; /** How many pictures in a row it was hidden. */ gone: number; hidden: boolean };
/** A hammer flies this much higher than it lies. */
const LIFT = 0.3, ROOM = 0.09, PLAIN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
export class Unseen {
  private boxes: Box[] = []; private room = new THREE.Scene(); private turn = 0; private whole = false; private stood = new THREE.Vector3(1e9);
  constructor(private r: THREE.WebGLRenderer, private groups: THREE.Object3D[]) {}
  private make() {
    const gl = this.r.getContext() as WebGL2RenderingContext, m = new THREE.Matrix4(), b = new THREE.Box3(), c = new THREE.Box3();
    const own = (g: THREE.Object3D, things: THREE.Object3D[], high: number) => {
      const into = g.matrixWorld.clone().invert(); b.makeEmpty();
      for (const o of things) { const x = o as THREE.InstancedMesh; if (x.isInstancedMesh || (x as unknown as THREE.BatchedMesh).isBatchedMesh) { x.computeBoundingBox(); if (x.boundingBox) c.copy(x.boundingBox); } else { if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); c.copy(x.geometry.boundingBox!); } if (!c.isEmpty()) b.union(c.applyMatrix4(m.multiplyMatrices(into, o.matrixWorld))); }
      if (b.isEmpty()) return; const k = 1 / g.getWorldScale(new THREE.Vector3()).x; b.expandByScalar(ROOM * k); b.max.y += high * k; const box = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray()).translate(...b.getCenter(new THREE.Vector3()).toArray()), PLAIN), it: Box = { box, of: g, things, ask: null, asked: false, gone: 0, hidden: false };
      box.matrixAutoUpdate = box.matrixWorldAutoUpdate = box.frustumCulled = false; box.onBeforeRender = () => { it.ask ??= gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, it.ask!); }; box.onAfterRender = () => { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); it.asked = true; }; this.room.add(box); this.boxes.push(it);
    };
    for (const g of this.groups) { // whatever has many points gets a box of its own, the rest of the group shares one
      g.updateWorldMatrix(true, true); const small: THREE.Object3D[] = []; g.traverse(o => { const x = o as THREE.InstancedMesh; if (!x.isMesh && !(o as THREE.Line).isLine || o.userData.front !== undefined || !(o.layers.mask & 1)) return; const many = !!(x.isInstancedMesh || (x as unknown as THREE.BatchedMesh).isBatchedMesh); if ((x.geometry.index?.count ?? x.geometry.attributes.position?.count ?? 0) * (x.isInstancedMesh ? x.count : 1) > 4500) own(g, [o], many ? LIFT : 0); else small.push(o); });
      if (small.length) own(g, small, LIFT);
    }
  }
  private hide(b: Box, hidden: boolean) { if (b.hidden === hidden) return false; b.hidden = hidden; for (const o of b.things) if (hidden) o.layers.disable(0); else o.layers.enable(0); return true; }
  /** Asks about a third of them, once the depth of everything is in the render target, which is only half as large as the picture. */
  ask(c: THREE.Camera) { let any = false; this.turn = (this.turn + 1) % 3; this.boxes.forEach((b, i) => { b.box.visible = this.whole && !b.asked && i % 3 === this.turn; if (b.box.visible) { any = true; b.box.matrixWorld.copy(b.of.matrixWorld); } }); if (!any) return; const r = this.r, clear = r.autoClear; r.autoClear = false; r.render(this.room, c); r.autoClear = clear; }
  /** Before a picture. Returns whether something came or went. */
  update(eye: THREE.Vector3, whole: boolean) {
    if (!this.boxes.length) this.make(); const gl = this.r.getContext() as WebGL2RenderingContext; let moved = false; const p = new THREE.Vector3(), cut = this.stood.distanceTo(eye) > 0.6; this.stood.copy(eye); this.whole = whole;
    for (const b of this.boxes) {
      if (!whole || cut) { /* after a cut nothing is known */ b.gone = 0; moved = this.hide(b, false) || moved; continue; }
      if (b.asked && gl.getQueryParameter(b.ask!, gl.QUERY_RESULT_AVAILABLE)) { b.asked = false; b.gone = gl.getQueryParameter(b.ask!, gl.QUERY_RESULT) ? 0 : b.gone + 1; }
      const { min, max } = b.box.geometry.boundingBox ?? (b.box.geometry.computeBoundingBox(), b.box.geometry.boundingBox!); b.of.worldToLocal(p.copy(eye)); if (p.x > min.x && p.y > min.y && p.z > min.z && p.x < max.x && p.y < max.y && p.z < max.z) b.gone = 0;
      moved = this.hide(b, b.gone > 2) || moved;
    }
    return moved;
  }
  /** Shows everything while something else than the picture is taken. */
  all<T>(f: () => T): T { const was = this.boxes.filter(b => b.hidden); for (const b of was) this.hide(b, false); try { return f(); } finally { for (const b of was) this.hide(b, true); } }
}
