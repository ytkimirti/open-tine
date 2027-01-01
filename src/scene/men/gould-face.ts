// What is particular about his head: hair as fine as it was, which does not glint like straw.
import type * as THREE from 'three';
// Light from all sides falls on a strand as on a thread: most where it lies across it, and in a ring where it turns. So a wave shows in the shade too, and the front of his hair is as brown as the back.
const RINGS = `{ vec3 t_=normalize(normalize(vComb)+normal*gShift), up_=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), h_=normalize(up_+normalize(vViewPosition)); float u_=dot(t_,up_), r_=dot(t_,h_);
  reflectedLight.indirectSpecular*=gDeep*.10; reflectedLight.indirectDiffuse*=2.2*(.62+.38*sqrt(max(0.,1.-u_*u_)))+3.4*gDeep*pow(max(0.,1.-r_*r_),9.); }`;
/** The strands of `palette`, with less of the lamp thrown back off each single one: what shines on his head is a wave of it and not a hair. Seen from its edge a strip is lit as what lies round it. */
export const fine = <T extends Record<string, THREE.Material>>(all: T, /** How much of the hard glint is left, and of the soft one. */ hard = 0.32, soft = 0.62) => {
  for (const m of Object.values(all)) { /* light from all sides gets into it as into everything else */ (m as THREE.MeshPhysicalMaterial).envMapIntensity = 1.75; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + `-gould-${hard}-${soft}`; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('*material.diffuseColor*.40;', '*material.diffuseColor*.115;').replace('r*.050*gGlint+s*material.diffuseColor*.8', `r*${(0.05 * hard).toFixed(4)}*gGlint+s*material.diffuseColor*${(0.8 * soft).toFixed(3)}`).replace('reflectedLight.indirectSpecular*=gDeep*.5;', RINGS); }; }
  return all;
};
