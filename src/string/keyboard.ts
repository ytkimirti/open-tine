// What the tops of all the keys are drawn with, in one go, on every piano with strings.
import * as THREE from 'three';
/** Draws many shapes of one material at once, each with a place of its own. */
export const batch = (g: THREE.Object3D, geos: THREE.BufferGeometry[], m: THREE.Material) => { const q = geos.map(x => x.index ? x.toNonIndexed() : x), b = new THREE.BatchedMesh(q.length, q.reduce((n, x) => n + x.attributes.position.count, 0), 1, m); for (const x of q) b.addInstance(b.addGeometry(x)); Object.assign(b, { castShadow: true, receiveShadow: true, frustumCulled: false, perObjectFrustumCulled: false, sortObjects: false }); g.add(b); return b; };
export function keyboard(ivory: THREE.MeshStandardMaterial, ebony: THREE.MeshStandardMaterial) {
  const board = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, envMapIntensity: 0.6 }); board.onBeforeCompile = s => { // `vKeyUv.x` is 1 on a black key; alpha says how far a key is down, which makes it glow
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vKeyUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKeyUv=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vKeyUv;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,vKeyUv.x);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 still=mix(vec3(${ivory.color.toArray()}),vec3(${ebony.color.toArray()}),vKeyUv.x); totalEmissiveRadiance+=max(vec3(0.),vColor.rgb-still*(1.-.94*vColor.a))/.5828*mix(.16,.5,vKeyUv.x); }`); }; board.customProgramCacheKey = () => 'keyboard'; return board;
}
