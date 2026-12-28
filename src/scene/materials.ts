// Materials worked out from where a point sits inside the solid, so grain runs through a part instead of being wrapped around it.
import * as THREE from 'three'; import { LATTICE, VALUE } from './noise.ts';
const NOISE = `${VALUE}
  float far(vec3 p){ return clamp(1.6-1.4*max(length(dFdx(p)),length(dFdy(p))),0.,1.); }`;
/** Adds `vObj`, `vObjN` and `vSeed` (which board it was cut from) to a standard material, then runs `color` and `surface` in the fragment shader. */
export function solid<T extends THREE.MeshStandardMaterial>(m: T, id: string, color: string, surface = '', head = '') {
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, LATTICE);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN; varying float vSeed;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position; vObjN=normal; vSeed=0.;
      #ifdef USE_BATCHING\n vSeed=batchingMatrix[3].x;\n #endif\n #ifdef USE_INSTANCING\n vSeed=instanceMatrix[3].x;\n #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; varying vec3 vObjN; varying float vSeed; float rough=1.; ${NOISE}\n${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ ${color} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=rough;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ ${surface} }`);
  };
  return m;
}
const v3 = (c: number) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
/** Growth rings about a distant heart: fine straight lines along the grain, arcs on the ends. `along` is the grain's axis. */
export const GRAIN = `vec3 board(vec3 p, vec3 n, float seed, float gap, vec3 pale, vec3 late, out float ring){
    vec3 q=p+vec3(fract(seed*3.71)*2.3,fract(seed*7.13)*1.9,seed*5.); float drift=solidNoise(vec3(q.xy*.9,q.z*.22))*.16+solidNoise(vec3(q.xy*4.,q.z*.7))*.012, r=length(q.xy-vec2(3.4,-3.9))+drift, k=r/gap+solidNoise(vec3(r*11.,seed,2.))*2.2, w=fwidth(k), f=fract(k);
    ring=mix(smoothstep(.25,.9,f)*(1.-smoothstep(.93,1.,f)),.32,clamp(w*1.7-.25,0.,1.)); float end=smoothstep(.55,.9,abs(n.z)); vec3 a=vec3(q.xy*88.,q.z*4.5), b=vec3(q.xy*150.,q.z*20.);
    float fibre=(solidNoise(a)-.5)*far(a), pore=(solidNoise(b)-.5)*far(b), tone=solidNoise(vec3(q.xy*1.7,q.z*.35))-.5;
    vec3 c=mix(pale,late,clamp(ring*.62+fibre*.42*(1.-end)+pore*.5*end+tone*.22+end*.1,0.,1.)); return c*(1.-.16*end); }`;
const TURN = { x: '.zyx', y: '.xzy', z: '' };
export const wood = (id: string, pale: number, late: number, gap: number, along: 'x' | 'y' | 'z' = 'z', roughness = 0.5) => solid(new THREE.MeshStandardMaterial({ roughness }), `wood-${id}`,
  `float g; vec3 p=vObj${TURN[along]}, n=vObjN${TURN[along]}; diffuseColor.rgb=board(p,n,vSeed,${gap.toFixed(4)},${v3(pale)},${v3(late)},g); rough=1.+.25*smoothstep(.55,.9,abs(n.z))-.12*g;`, '', GRAIN);
/** Wood that is stained black in front of `aStain` - 10, where that is given. */
export function stained<T extends THREE.MeshStandardMaterial>(m: T): T { const before = m.onBeforeCompile, id = m.customProgramCacheKey(); m.customProgramCacheKey = () => `stained-${id}`; m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aStain; varying float vStain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStain=aStain;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vStain;').replace('#include <roughnessmap_fragment>', 'if(vStain>1.) diffuseColor.rgb*=mix(vec3(1.),vec3(.03,.032,.036),smoothstep(-.02,.02,vObj.z+10.-vStain));\n#include <roughnessmap_fragment>'); }; return m; }
/** Birch plywood: thin sheets with the grain turned by a right angle each time, and a dark glue line between them. */
export const ply = (tint = 0xffffff) => solid(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.62 }), 'ply',
  `float g, y=vObj.y/.0192+.5, i=floor(y), f=fract(y), odd=mod(i,2.), w=fwidth(y); vec3 c=board(odd>.5?vObj.zyx+i:vObj.xyz+i,odd>.5?vObjN.zyx:vObjN,i*.37,.03,${v3(0xe2c79c)},${v3(0xb98f5c)},g); float side=1.-smoothstep(.5,.9,abs(vObjN.y)); c*=1.-side*(.22*odd+.5*(1.-smoothstep(0.,.1+w,min(f,1.-f)))*clamp(1.4-w*2.,0.,1.)); diffuseColor.rgb*=c;`, '', GRAIN);
/** Mill-finish extrusion: die lines run the length of it, and the sawn ends show the blade. */
export const extruded = (color: number, roughness: number, along: 'x' | 'z' = 'x', side: THREE.Side = THREE.FrontSide) => {
  const at = along === 'z' ? '.zyx' : '', lines = `vec3 p=vObj${at}, a=vec3(p.x*1.2,p.yz*70.), b=vec3(p.x*30.,(p.y*.86+p.z*.5)*110.,(p.z*.86-p.y*.5)*2.2); float cut=smoothstep(.6,.95,abs(vObjN${at}.x)), s=mix((solidNoise(a)-.5)*far(a),(solidNoise(b)-.5)*far(b),cut);`;
  return solid(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.9, side }), `extruded-${along}`, `${lines} diffuseColor.rgb*=1.+s*.07+cut*.06; rough=1.+s*.22+cut*.1;`, `${lines} normal=normalize(normal+(viewMatrix*vec4(0.,.8,.6,0.)).xyz*s*.022);`);
};
/** Pressed wool: matt, mottled, with loose fibres that catch the light at the edge. */
/** `fine` is how much finer its fibres are than on the pianos drawn in tenths of a metre. */
export const felt = (color: number, fine = 1) => solid(new THREE.MeshStandardMaterial({ color, roughness: 1 }), 'felt' + fine,
  `vec3 a=vObj*vec3(120.,210.,120.)*${fine.toFixed(1)}, b=${fine > 1 ? 'a*.4' : 'vObj*34.'}; float s=(solidNoise(a)-.5)*far(a)*${fine > 1 ? '.5' : '1.'}+(solidNoise(b)-.5)*${fine > 1 ? '.3*far(b)' : '.5'}; diffuseColor.rgb*=1.+s*.75; float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition))); diffuseColor.rgb*=1.+1.3*rim*rim*rim;`,
  `vec3 a=vObj*${(150 * fine).toFixed(1)}; float f=far(a); normal=normalize(normal+(vec3(solidNoise(a),solidNoise(a+7.3),solidNoise(a+15.1))-.5)*${fine > 1 ? '.35' : '.9'}*f);`);
