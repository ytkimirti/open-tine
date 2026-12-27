// What stands behind something else is not drawn. The insides of a piano are most of all there is to it, and from the keys, or with the lid shut, nobody sees them.
// The graphics card is asked, picture by picture, whether a box round each of them would show anywhere. Its answer comes a little later, so the boxes are roomier than what is in them.
import * as THREE from 'three';
type Box = { box: THREE.Mesh; things: THREE.Object3D[]; ask: WebGLQuery | null; asked: boolean; /** How many pictures in a row it was hidden. */ gone: number; hidden: boolean };
const ROOM = 0.09, PLAIN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
export class Unseen {
  private boxes: Box[] = []; /** Only the picture itself asks, not the shadows or the mirrors. */ on = false;
  constructor(private r: THREE.WebGLRenderer, private groups: THREE.Object3D[]) {}
  private make() {
    const gl = this.r.getContext() as WebGL2RenderingContext, m = new THREE.Matrix4(), b = new THREE.Box3(), c = new THREE.Box3();
    for (const g of this.groups) {
      g.updateWorldMatrix(true, true); const into = g.matrixWorld.clone().invert(), things: THREE.Object3D[] = []; b.makeEmpty();
      g.traverse(o => { const x = o as THREE.InstancedMesh; if (!x.isMesh && !(o as THREE.Line).isLine) return; things.push(o); if (x.isInstancedMesh || (x as unknown as THREE.BatchedMesh).isBatchedMesh) { x.computeBoundingBox(); if (x.boundingBox) c.copy(x.boundingBox); } else { if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); c.copy(x.geometry.boundingBox!); } if (!c.isEmpty()) b.union(c.applyMatrix4(m.multiplyMatrices(into, o.matrixWorld))); });
      if (b.isEmpty()) continue; b.expandByScalar(ROOM / g.getWorldScale(new THREE.Vector3()).x); const box = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray()).translate(...b.getCenter(new THREE.Vector3()).toArray()), PLAIN), it: Box = { box, things, ask: null, asked: false, gone: 0, hidden: false };
      box.renderOrder = 90; box.frustumCulled = false; box.onBeforeRender = () => { if (!this.on || it.asked) return; it.ask ??= gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, it.ask!); }; box.onAfterRender = () => { if (!this.on || it.asked) return; gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); it.asked = true; }; g.add(box); this.boxes.push(it);
    }
  }
  private hide(b: Box, hidden: boolean) { if (b.hidden === hidden) return false; b.hidden = hidden; for (const o of b.things) if (hidden) o.layers.disable(0); else o.layers.enable(0); return true; }
  /** Before a picture. Returns whether something came or went. */
  update(eye: THREE.Vector3, whole: boolean) {
    if (!this.boxes.length) this.make(); const gl = this.r.getContext() as WebGL2RenderingContext; let moved = false; const p = new THREE.Vector3();
    for (const b of this.boxes) {
      b.box.visible = whole; if (!whole) { b.gone = 0; moved = this.hide(b, false) || moved; continue; }
      if (b.asked && gl.getQueryParameter(b.ask!, gl.QUERY_RESULT_AVAILABLE)) { b.asked = false; b.gone = gl.getQueryParameter(b.ask!, gl.QUERY_RESULT) ? 0 : b.gone + 1; }
      const { min, max } = b.box.geometry.boundingBox ?? (b.box.geometry.computeBoundingBox(), b.box.geometry.boundingBox!); b.box.worldToLocal(p.copy(eye)); if (p.x > min.x && p.y > min.y && p.z > min.z && p.x < max.x && p.y < max.y && p.z < max.z) b.gone = 0;
      moved = this.hide(b, b.gone > 2) || moved;
    }
    return moved;
  }
  /** Shows everything while something else than the picture is taken. */
  all<T>(f: () => T): T { const was = this.boxes.filter(b => b.hidden); for (const b of was) this.hide(b, false); try { return f(); } finally { for (const b of was) this.hide(b, true); } }
}
