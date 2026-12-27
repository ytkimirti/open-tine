// How the instrument comes apart round one key, as a function of one number: 0 is the whole piano, 1 is that key alone. The way back is the same film in reverse.
import * as THREE from 'three';
/** Seconds the whole way takes. */
export const FLIGHT = 3.4;
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (6 * t - 15) + 10); };
/** `grow` widens the cut-out key from nothing inside the piano, `open` lifts the layers apart, `away` carries them off, `light` turns the room into the plain backdrop, `notes` is what is left of the falling notes. */
export const flight = (s: number) => ({ grow: smooth(0, 0.1, s), open: smooth(0.02, 0.44, s), away: smooth(0.2, 0.74, s), light: smooth(0.3, 0.86, s), notes: 1 - smooth(0, 0.16, s) });
export type Move = { a: THREE.Vector3; b: THREE.Vector3; ta: THREE.Vector3; tb: THREE.Vector3; fa: number; fb: number; la: number[]; lb: number[]; t: number; d: number; /** 1 flies in to the key, -1 back out, 0 circles round it, none goes in a straight line. */ way?: number };
const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, A = new THREE.Spherical(), B = new THREE.Spherical(), v = new THREE.Vector3();
/** How far round and how far in the camera is. It circles first and closes in once the parts are out of its way. */
export const steps = (t: number, way?: number) => way === 1 ? [smooth(0, 0.94, t), smooth(0.24, 1, t)] : way === -1 ? [1 - smooth(0, 0.94, 1 - t), 1 - smooth(0.24, 1, 1 - t)] : [ease(t), ease(t)];
/** Puts the camera where it is at this point of a move. */
export function along(m: Move, eye: THREE.Vector3, target: THREE.Vector3) {
  const [turn, near] = steps(m.t, m.way); if (m.way === undefined) { target.lerpVectors(m.ta, m.tb, near); eye.lerpVectors(m.a, m.b, near); return near; }
  A.setFromVector3(v.subVectors(m.a, m.ta)); B.setFromVector3(v.subVectors(m.b, m.tb)); let d = B.theta - A.theta; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  A.theta += d * turn; A.phi += (B.phi - A.phi) * turn; const ra = A.radius, r = A.radius = Math.exp(Math.log(ra) + Math.log(B.radius / ra) * near); // Whatever the camera closes in on drifts evenly to the middle of the picture, and out of it on the way back.
  if (ra > B.radius) target.lerpVectors(m.tb, m.ta, r / ra * (1 - near)); else target.lerpVectors(m.ta, m.tb, r / B.radius * near); eye.setFromSpherical(A).add(target); return near;
}
/** Between a camera in the room and one so far away that nothing gets smaller with distance: it backs off as it zooms in, and what it looks at keeps its size on the way. Returns how wide it sees, in degrees, and how far it has come. */
export function flatten(m: Move, eye: THREE.Vector3, target: THREE.Vector3): [number, number] {
  const k = ease(m.t), high = (r: number, f: number) => r * Math.tan(f * Math.PI / 360), mix = (a: number, b: number) => Math.exp(Math.log(a) + Math.log(b / a) * k); A.setFromVector3(v.subVectors(m.a, m.ta)); B.setFromVector3(v.subVectors(m.b, m.tb)); let d = B.theta - A.theta; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  const f = mix(m.fa, m.fb), h = mix(high(A.radius, m.fa), high(B.radius, m.fb)); A.theta += d * k; A.phi += (B.phi - A.phi) * k; A.radius = h / Math.tan(f * Math.PI / 360); target.lerpVectors(m.ta, m.tb, k); eye.setFromSpherical(A).add(target); return [f, k];
}
/** Takes key i out of the row, so that it does not leave with the others. Anything drawn once per key is found by its count. */
export function omit(all: THREE.Object3D, i: number, keys: number) {
  all.traverse(o => { if (o.userData.key === i) o.visible = false; else if (o instanceof THREE.BatchedMesh) { if (i < o.instanceCount) o.setVisibleAt(i, false); } else if (o instanceof THREE.InstancedMesh && o.count % keys === 0) { for (let k = i; k < o.count; k += keys) o.setMatrixAt(k, NONE); o.instanceMatrix.needsUpdate = true; } });
}
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Where each layer goes: up in the order they lie on each other, and the case with its legs down. `rise` is how far it stands off when the piano is taken apart. */
export const fling = (g: THREE.Object3D, rise: number, n: number, away: number) => { g.position.y += away * (rise > 0.3 ? 9 + rise * 2.6 : -11); g.position.z -= away * (rise > 0.3 ? rise * 0.5 : 0); g.rotation.z = away * (n % 2 ? 0.1 : -0.13); };
