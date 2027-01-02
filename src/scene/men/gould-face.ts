// What is particular about his head: hair as fine as it was, which does not glint like straw, and eyes with a light in them.
import * as THREE from 'three';
// Light from all sides falls on a strand as on a thread: most where it lies across it, and in a ring where it turns. So a wave shows in the shade too, and the front of his hair is as brown as the back.
const RINGS = `{ vec3 t_=normalize(normalize(vComb)+normal*gShift), up_=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), h_=normalize(up_+normalize(vViewPosition)); float u_=dot(t_,up_), r_=dot(t_,h_);
  reflectedLight.indirectSpecular*=gDeep*.10; reflectedLight.indirectDiffuse*=2.2*(.62+.38*sqrt(max(0.,1.-u_*u_)))+3.4*gDeep*pow(max(0.,1.-r_*r_),9.); }`;
/** Locks are in no map of how deep things lie, and where his head under them ends in that map they would get a black line: they ask the lamp itself. */
const OWN = THREE.ShaderChunk.shadowmap_pars_fragment.replace('if(uMask.on>.5)', 'if(false)');
/** The strands of `palette`, with less of the lamp thrown back off each single one: what shines on his head is a wave of it and not a hair. Seen from its edge a strip is lit as what lies round it. */
export const fine = <T extends Record<string, THREE.Material>>(all: T, /** How much of the hard glint is left, and of the soft one. */ hard = 0.32, soft = 0.62) => {
  for (const m of Object.values(all)) { /* light from all sides gets into it as into everything else */ (m as THREE.MeshPhysicalMaterial).envMapIntensity = 1.75; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + `-gould-${hard}-${soft}`; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', OWN).replace('*material.diffuseColor*.40;', '*material.diffuseColor*.115;').replace('r*.050*gGlint+s*material.diffuseColor*.8', `r*${(0.05 * hard).toFixed(4)}*gGlint+s*material.diffuseColor*${(0.8 * soft).toFixed(3)}`).replace('reflectedLight.indirectSpecular*=gDeep*.5;', RINGS); }; }
  return all;
};
/** His eyes: grey blue, the black in them wide, as it is in lamplight, a darker ring round the iris, and the lamp in each. On the ball itself the lamp would mostly be mirrored under his lid, so it is drawn towards the iris, as bright as the light he sits in. */
export function alive(m: THREE.MeshPhysicalMaterial) {
  m.envMapIntensity = 0.45; m.specularIntensity = 0.6; const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('varying vec3 vWay;', 'uniform vec3 uGaze; varying vec3 vWay, vLook;').replace('vWay=normal;', 'vWay=normal; vLook=normalize(normalMatrix*uGaze);');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vWay;', 'varying vec3 vWay, vLook;').replace('smoothstep(.175,.2,an)', 'smoothstep(.20,.235,an)').replace('float a=vTag.x;', 'diffuseColor.rgb*=1.-.45*smoothstep(.07,.0,abs(an-.50)); float a=.66+.34*vTag.x;').replace('#include <opaque_fragment>', `{ float lit_=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))); vec3 v_=normalize(vViewPosition), at_=normalize(normalize(v_+vec3(-.28,.30,0.))*.42+normalize(vLook)*.58); outgoingLight+=vec3(1.,.96,.9)*min(.6,lit_*.9)*smoothstep(.9972,.9992,dot(normal,at_)); }\n#include <opaque_fragment>`); };
  return m;
}
