// What a man wears on his wrists and hands. It goes with the hands and not with him, so that it meets them exactly and is there in the closest view.
import * as THREE from 'three'; import { sleeve, type Cloths } from './sleeve.ts';
/** How the skin of the scanned hand is tinted: what its colour is multiplied with, on the back, in the palm and on the nails. */
export type Tone = { back: readonly [number, number, number]; palm?: readonly [number, number, number]; nail?: readonly [number, number, number]; /** How strongly it shines against the scan. */ shine?: number; /** The fine hair on the back of the hand. */ hair?: readonly [number, number, number] };
/** One thing on an arm or a finger. Its points are in the millimetres of the scanned LEFT hand at rest: x towards the thumb's side, y up from the back of the hand, z from the knuckles to the elbow, the wrist at 0. The right hand wears it mirrored. */
export type Worn = { g: THREE.BufferGeometry; m: THREE.Material; /** Which bone carries it: `arm` if left out, or `ring1` and so on. */ bone?: string; /** Only on this hand: 0 left, 1 right. */ hand?: 0 | 1; /** Only where its owner is not there himself: a jacket's sleeve that he brings along otherwise. */ alone?: boolean };
/** What is known of the hand: `finger` tells how to lie round a finger: `at` turns a ring made in the xz plane round the y axis (the outer side up +y, the middle at 0) into its place, `wide` and `high` are half the finger's size there. `along`: 0 at the lower joint to 1 at the next one. */
export type Hand = { finger: (bone: string, along: number) => { at: THREE.Matrix4; wide: number; high: number }; /** Makes a material come and go with the hands. */ fades: (m: THREE.MeshPhysicalMaterial, id: string) => THREE.MeshPhysicalMaterial; /** Cuff, sleeve and buttons as Bill wears them, in other colours. */ cloths: (c?: Cloths) => Worn[] };
export type Wear = { tone?: Tone; on?: (h: Hand) => Worn[] };
/** The shirt cuff and the black sleeve that hands wear when they belong to nobody, or to somebody who says nothing about it. */
export const PLAIN: Wear = {};
export const fading = (seen: { value: number }): Hand['fades'] => (m, id) => { m.transparent = true; const before = m.onBeforeCompile; m.customProgramCacheKey = () => `worn-${id}`; m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uSeen = seen; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeen;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=uSeen;'); }; return m; };
export const cloths = (seen: { value: number }, alone: { value: number }, mm: { value: number }) => (c: Cloths = {}): Worn[] => sleeve(seen, alone, mm, c).map(([g, m, alone]) => ({ g, m, alone }));
/** Measures a finger of the scan: `P` are its points, `N` which bone holds each most, `at` where the bones are. */
export function measured(P: ArrayLike<number>, main: ArrayLike<number>, at: readonly (readonly number[])[], names: readonly string[]): Hand['finger'] {
  return (bone, along) => {
    const k = names.indexOf(bone), a = new THREE.Vector3(...at[k] as [number, number, number]), b = new THREE.Vector3(...at[k + 1] as [number, number, number]), y = b.clone().sub(a), long = y.length(); y.normalize(); const mid = a.clone().addScaledVector(y, long * along), up = new THREE.Vector3(0, 1, 0).addScaledVector(y, -y.y).normalize(), x = y.clone().cross(up).normalize(), v = new THREE.Vector3(); const d: [number, number][] = [];
    for (let i = 0; i < main.length; i++) { if (main[i] !== k && main[i] !== k - 1 && main[i] !== k + 1) continue; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(mid); if (Math.abs(v.dot(y)) < 1.6 && v.length() < 16) d.push([v.dot(x), v.dot(up)]); }
    const r = (q: 0 | 1) => { const l = d.map(p => p[q]).sort((m, n) => m - n); return [l[0] ?? -8, l[l.length - 1] ?? 8]; }, [x0, x1] = r(0), [y0, y1] = r(1); mid.addScaledVector(x, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2); return { at: new THREE.Matrix4().makeBasis(x, y, up).setPosition(mid), wide: (x1 - x0) / 2, high: (y1 - y0) / 2 };
  };
}
