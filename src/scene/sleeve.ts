// What the hands wear: a shirt cuff and the sleeve of a jacket, in the millimetres of the scanned hand, along the forearm. The sleeve fades out towards the elbow.
import * as THREE from 'three';
/** The middle of the forearm at a depth: it leaves the wrist a little outwards and down. */
const mid = (z: number) => [-1.1 - 0.164 * (z - 4), -2.6 - 0.082 * (z - 4)] as const, soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridge = (x: number) => 1 - Math.abs(Math.sin(x)) ** 0.8;
/** How far the cloth stands out: rings pushed up behind the wrist, long slanted folds towards the elbow. */
const folds = (a: number, z: number) => 2.1 * Math.exp(-(((z - 78) / 40) ** 2)) * ridge(z * 0.062 + 0.9 * Math.sin(a + 0.7) + 0.5 * Math.sin(2 * a + z * 0.03)) * (0.45 + 0.55 * Math.sin(a * 1.5 + 0.4) ** 2)
  + 4.2 * soft(95, 210, z) * ridge(z * 0.031 + 1.5 * Math.cos(a - 2.1) + 0.35 * Math.sin(3 * a)) + 0.9 * Math.sin(2 * a + z * 0.045) * soft(34, 60, z) + 0.5 * Math.sin(5 * a - z * 0.07) * soft(40, 90, z);
/** A tube through rings, each a depth, half its width and height, and how much light gets there. */
function tube(rings: [z: number, w: number, h: number, lit: number][], drop: number, fold: boolean) {
  const N = 72, p: number[] = [], c: number[] = [], ix: number[] = [];
  rings.forEach(([z, w, h, lit], k) => { const [x, y] = mid(z); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, f = fold ? folds(a, z) : 0; p.push(x + Math.cos(a) * (w + f), y - drop * (z > 40 ? 1 : 0.6) + Math.sin(a) * (h + f), z); c.push(lit, lit, lit); if (k) { const q = (k - 1) * N + i, r = (k - 1) * N + (i + 1) % N; ix.push(q, r, q + N, r, r + N, q + N); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** From inside the opening, round its hem and back along the outside. */
const hem = (z: number, w: number, h: number, thick: number, deep: number): [number, number, number, number][] => [[z + deep, w - thick, h - thick, 0.05], [z + deep * 0.4, w - thick, h - thick, 0.12], [z + 1.2, w - thick, h - thick, 0.4], [z + 0.2, w - thick * 0.75, h - thick * 0.75, 0.8], [z, w - thick * 0.4, h - thick * 0.4, 1], [z + 0.3, w - thick * 0.1, h - thick * 0.1, 1], [z + 1.3, w, h, 1]];
export function sleeve(seen: { value: number }, /** How much of the jacket has to be made up for: none of it where its owner sits. */ alone: { value: number }): [THREE.BufferGeometry, THREE.Material][] {
  const cloth = (m: THREE.MeshPhysicalMaterial, id: string, weave: string) => { m.vertexColors = m.transparent = true; m.customProgramCacheKey = () => id; m.onBeforeCompile = s => { s.uniforms.uSeen = seen; s.uniforms.uAlone = id === 'wool' ? alone : { value: 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn; uniform float uSeen, uAlone;').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.a=uSeen*uAlone*(1.-smoothstep(150.,265.,vIn.z)); if(diffuseColor.a<.004) discard; ${weave}`); }; return m; };
  const wool = cloth(new THREE.MeshPhysicalMaterial({ color: 0x303239, roughness: 0.92, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x3a3f4c), envMapIntensity: 0.7 }), 'wool', 'float tw=(vIn.z+atan(vIn.y,vIn.x)*40.)*2.2, tf=1.-smoothstep(.3,1.2,fwidth(tw)); diffuseColor.rgb*=1.+tf*.28*sin(tw);');
  const linen = cloth(new THREE.MeshPhysicalMaterial({ color: 0xe9e6df, roughness: 0.78, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 0.62 }), 'linen', 'float sz=smoothstep(.35,.0,abs(vIn.z-20.)); diffuseColor.rgb*=1.-.16*sz;');
  const cuff = hem(14.5, 34.5, 27, 1.1, 24); for (const z of [17, 20, 24, 29, 35, 41]) cuff.push([z, 34.5 + (z - 14) * 0.05, 27 + (z - 14) * 0.05, z < 26 ? 1 : 1 - 0.75 * soft(24, 31, z)]);
  const coat = hem(27.5, 39.5, 32.5, 2, 30); for (let z = 31; z <= 268; z += 2.4) coat.push([z, 39.5 + 24 * ((z - 28) / 240) ** 0.85, 32.5 + 24 * ((z - 28) / 240) ** 0.85, 1]);
  const horn = new THREE.MeshPhysicalMaterial({ color: 0x120f0e, roughness: 0.34, transparent: true }); horn.customProgramCacheKey = () => 'horn'; horn.onBeforeCompile = s => { s.uniforms.uSeen = seen; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeen;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a=uSeen;'); };
  const at = (z: number) => { const [x, y] = mid(z), a = Math.PI * 0.93, w = 39.5 + 24 * ((z - 28) / 240) ** 0.85, f = folds(a, z); return new THREE.LatheGeometry([[0, 0.9], [3.6, 0.9], [4.2, 1.7], [5.4, 1.9], [6.2, 1.2], [6.3, 0], [5.6, -0.6]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 28).rotateZ(Math.PI / 2).rotateZ(a - Math.PI).translate(x + Math.cos(a) * (w + f + 0.6), y - 3 + Math.sin(a) * (w - 7 + f + 0.6), z); };
  return [[tube(cuff, 1, false), linen], [tube(coat, 3, true), wool], ...[42, 57, 72].map(z => [at(z), horn] as [THREE.BufferGeometry, THREE.Material])];
}
