// The graphics card has to build a program for every kind of surface before it can draw it. Asked for one after another, while drawing, the page stands still for each;
// asked for all together and ahead of time, they are built side by side while the page goes on.
import * as THREE from 'three'; import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
/** Asks for the programs of `all`, each drawn into `to` with its own material or with what `as` gives for it. Resolves when they are there. */
export function ahead(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null, scene: THREE.Scene, camera: THREE.Camera, all: readonly THREE.Object3D[], as?: (o: THREE.Mesh) => THREE.Material | undefined): Promise<unknown> {
  const list = as ? all.flatMap(o => { const m = as(o as THREE.Mesh); return m ? [Object.create(o, { material: { value: m } }) as THREE.Object3D] : []; }) : all, none = () => {};
  const was = r.getRenderTarget(); r.setRenderTarget(to); const done = r.compileAsync({ traverse: (f: (o: THREE.Object3D) => void) => list.forEach(f), traverseVisible: none } as unknown as THREE.Object3D, camera, scene); r.setRenderTarget(was); return done;
}
const FLAT = new THREE.OrthographicCamera();
/** The same for a step that fills a whole picture. */
export function quadAhead(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null, q: FullScreenQuad): Promise<unknown> { const o = new THREE.Mesh(PLANE, q.material as THREE.Material), was = r.getRenderTarget(); r.setRenderTarget(to); const done = r.compileAsync(o, FLAT); r.setRenderTarget(was); return done; }
const PLANE = new THREE.PlaneGeometry();
/** What three.js draws a thing with into a shadow map, which it keeps to itself: a program is shared by all materials that would make the same one. */
export function shades() {
  const other = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, made = new Map<string, THREE.MeshDepthMaterial>();
  return (o: THREE.Mesh) => { const m = [o.material].flat()[0]; if (!o.castShadow || !m) return; if (o.customDepthMaterial) return o.customDepthMaterial; const side = m.shadowSide ?? other[m.side], map = (m as THREE.MeshStandardMaterial).map, holes = m.alphaTest > 0 && map ? map.uuid : '', key = `${side} ${holes}`; let d = made.get(key); if (!d) { made.set(key, d = new THREE.MeshDepthMaterial({ side })); if (holes) { d.map = map; d.alphaTest = m.alphaTest; } } return d; };
}
