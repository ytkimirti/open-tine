// What is particular about his head: hair as fine as it was, which does not glint like straw.
import type * as THREE from 'three';
/** The strands of `palette`, with less of the lamp thrown back off each single one: what shines on his head is a wave of it and not a hair. Seen from its edge a strip is lit as what lies round it. */
export const fine = <T extends Record<string, THREE.Material>>(all: T, /** How much of the hard glint is left, and of the soft one. */ hard = 0.32, soft = 0.62) => {
  for (const m of Object.values(all)) { const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + `-gould-${hard}-${soft}`; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('r*.050*gGlint+s*material.diffuseColor*.8', `r*${(0.05 * hard).toFixed(4)}*gGlint+s*material.diffuseColor*${(0.8 * soft).toFixed(3)}`).replace('reflectedLight.indirectSpecular*=gDeep*.5;', 'reflectedLight.indirectSpecular*=gDeep*.22;'); }; }
  return all;
};
