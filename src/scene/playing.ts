// Who plays what, in colour: blue for the left hand, orange for the right. A note, the key it lands on and the finger that plays it all have the same colour.
// For the white keys it is a light one, for the black keys a deep one.
import * as THREE from 'three'; import { HANDS } from '../palette.ts'; import type { Note } from './fall.ts'; import type { Touch } from './hands.ts';
const C = HANDS.map(h => [new THREE.Color(h.white), new THREE.Color(h.black)]);
/** The colour of a hand, 0 left and 1 right, on a white or a black key. */
export const hueOf = (hand: number, black: boolean) => C[hand][black ? 1 : 0];
/** Which hand plays each note: as worked out for the hands, where every key is struck as often as in the score. A file that nobody worked out hands for is split at middle C. `low` is the number of the lowest key. */
export function whose(notes: readonly Note[], touches: readonly Touch[] | null, low: number): Uint8Array {
  const by = new Map<number, Touch[]>(); if (touches && touches.length === notes.length) for (const t of touches) { const k = t.i + 21 - low, l = by.get(k); if (l) l.push(t); else by.set(k, [t]); } for (const l of by.values()) l.sort((a, b) => a.b - b.b);
  const nth = new Map<number, number>(); return Uint8Array.from(notes, n => { const k = nth.get(n.i) ?? 0; nth.set(n.i, k + 1); return by.get(n.i)?.[k]?.hand ?? (n.i + low < 60 ? 0 : 1); });
}
/** How strongly each key shows its colour, and which. */
export type Sung = { level: Float32Array; hue: THREE.Color[] };

const BONES = 21, PARTS = ['thumb', 'index', 'middle', 'ring', 'little'], /** The finger is coloured from its tip to its root, and none of the hand behind it. */ SHARE = [1, 1, 1], THUMB = [0, 1, 1];
export const fingers = () => ({ /** 1 where fingers look like fingers: up close the notes light them, and paint would hide the skin. */ uPlain: { value: 0 }, uPlay: { value: Array.from({ length: BONES * 2 }, () => new THREE.Vector4()) } });
/** Colours the fingers that hold a key down, each of their bones. `depth` is how far down a touch is at that moment. */
export function point(u: ReturnType<typeof fingers>, bones: readonly { name: string }[], touches: readonly Touch[], t: number, depth: (n: Touch, t: number) => number, black: (i: number) => boolean) {
  const all = u.uPlay.value; for (const v of all) v.set(0, 0, 0, 0);
  for (const n of touches) { if (n.s > t) break; if (n.u < t) continue; const d = Math.min(1, depth(n, t) * 1.3), c = hueOf(n.hand, black(n.i)); for (let k = 0; k < 3; k++) { const at = bones.findIndex(b => b.name === PARTS[n.finger - 1] + k), v = all[n.hand * BONES + at], a = d * (n.finger === 1 ? THUMB : SHARE)[k]; if (at >= 0 && a > v.w) v.set(c.r * a, c.g * a, c.b * a, a); } }
}
/** Lets the skin be coloured finger by finger. The right hand is the left one mirrored, which is how the two are told apart. */
export function dyed(m: THREE.MeshPhysicalMaterial, u: ReturnType<typeof fingers>) {
  const before = m.onBeforeCompile, id = m.customProgramCacheKey(); m.customProgramCacheKey = () => `played-${id}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uPlay = u.uPlay; s.uniforms.uPlain = u.uPlain;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uPlay[${BONES * 2}]; varying vec4 vPlay; varying float vPart;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{ int o=determinant(mat3(modelMatrix))<0.?${BONES}:0; vPlay=vec4(0.); vPart=0.; for(int k=0;k<4;k++){ vec4 c=uPlay[o+int(skinIndex[k])]; vPlay+=skinWeight[k]*c; vPart+=skinWeight[k]*step(1e-4,c.a); } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPlay; varying float vPart; uniform float uPlain;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n/* how much of this is the finger, and how far down it is */ float played=smoothstep(.36,.8,vPart)*clamp(vPlay.a/max(vPart,1e-3),0.,1.)*(1.-uPlain); vec3 playedIn=vPlay.rgb/max(vPlay.a,1e-3); { float grey=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,playedIn*(.3+2.1*grey),played*.97); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=playedIn*played*.3;'); };
  m.needsUpdate = true;
}
