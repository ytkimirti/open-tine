// Light gets lost between things: beside a black key, under a strut, down where the plate meets the rim. Seen from above the open piano is a landscape,
// so its heights are taken once and every place is asked how much of the sky it still sees. After that it costs one look into a texture.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const f = (v: number) => v < 0 ? `(${v.toFixed(5)})` : v.toFixed(5), W = 1024, H = 1792, HIGH = 8, DEEP = 14; type Field = { x0: number; x1: number; z0: number; z1: number };
const SKY = (AT: Field) => `varying vec2 u; uniform sampler2D tDepth; float high(vec2 p){ return ${f(HIGH)}-.1-texture2D(tDepth,vec2(p.x,1.-p.y)).x*${f(DEEP)}; }
  void main(){ vec2 size=vec2(${f(AT.x1 - AT.x0)},${f(AT.z1 - AT.z0)}); float h=high(u), open=0.; for(int a=0;a<16;a++){ float t=(float(a)+.5)*.39269908; vec2 d=vec2(cos(t),sin(t))/size; float top=0.; for(int k=1;k<=12;k++){ float r=.01*pow(1.45,float(k)); top=max(top,(high(u+d*r)-h-.002)/r); } open+=1./(1.+top*top); }
    vec3 l=normalize(vec3(-9.,17.,11.)); float dark=0.; for(int k=1;k<=40;k++){ float r=.006*float(k)+.0009*float(k*k); dark=max(dark,(high(u+l.xz*r/size)-h-l.y*r)/(.004+r*.09)); } // and whether the lamp reaches it, finer than a shadow map can tell
    gl_FragColor=vec4(open/16.,h,1.-clamp(dark,0.,1.),1.); }`;
/** One for all the parts of a piano, for the stretch of it given. `uSunk` stays 0 until the picture is there. */
export function hollow(AT: Field) {
  const map = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false }), u = { uHollow: { value: map.texture }, uSunk: { value: 0 }, /** How much of the light is the one lamp whose shadows were taken along: none once it has moved. */ uSun: { value: 1 }, /** How far the inside is left in the dark, 0 to 1: under a big window the desk and the lid shade it. */ uPit: { value: 0 } };
  return { u, at: AT, /** `show` leaves only what lies in the case while the heights are taken. */
    take(r: THREE.WebGLRenderer, scene: THREE.Scene, show: (on: boolean) => void) {
      const heights = new THREE.WebGLRenderTarget(W, H, { depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) }), cam = new THREE.OrthographicCamera(AT.x0, AT.x1, -AT.z0, -AT.z1, 0.1, 0.1 + DEEP), was = r.getRenderTarget(), need = r.shadowMap.needsUpdate; cam.position.set(0, HIGH, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      show(true); scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); r.shadowMap.needsUpdate = false; r.setRenderTarget(heights); r.clear(); r.render(scene, cam); scene.overrideMaterial.dispose(); scene.overrideMaterial = null; r.shadowMap.needsUpdate = need; show(false);
      const q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDepth: { value: heights.depthTexture } }, vertexShader: 'varying vec2 u; void main(){ u=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: SKY(AT) })); r.setRenderTarget(map); q.render(r); r.setRenderTarget(was); (q.material as THREE.Material).dispose(); q.dispose(); heights.depthTexture!.dispose(); heights.dispose(); u.uSunk.value = 1;
    } };
}
export type Hollow = ReturnType<typeof hollow>;
/** Lets a material know how deep it sits. `extra` runs after it, with `sky`, `sun` and `on` from 0 to 1. */
export function sunk<T extends THREE.MeshStandardMaterial>(m: T, a: Hollow, extra = ''): T {
  const AT = a.at, before = m.onBeforeCompile, id = m.customProgramCacheKey(), own = Object.hasOwn(m, 'customProgramCacheKey') ? id : ''; const pit = (m.userData.pit as [number, number, number] | undefined) ?? [0.6, 0.6, 0.6]; m.customProgramCacheKey = () => `sunk-${own}-${extra}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, a.u, { uPitOf: { value: new THREE.Vector3(...pit) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 at=vec4(transformed,1.);
      #ifdef USE_BATCHING\n at=batchingMatrix*at;\n #endif\n #ifdef USE_INSTANCING\n at=instanceMatrix*at;\n #endif\n vSpot=(modelMatrix*at).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; uniform sampler2D uHollow; uniform float uSunk; uniform float uSun; uniform float uPit; uniform vec3 uPitOf;').replace('#include <aomap_fragment>', `#include <aomap_fragment>
#ifndef KEY_TOP /* keys know better, see keyshade.ts */
      { vec2 q=(vSpot.xz+inverseTransformDirection(nonPerturbedNormal,viewMatrix).xz*.045-vec2(${f(AT.x0)},${f(AT.z0)}))/vec2(${f(AT.x1 - AT.x0)},${f(AT.z1 - AT.z0)}); vec3 g=texture2D(uHollow,vec2(q.x,1.-q.y)).rgb; float under=max(0.,g.g-vSpot.y-.012), on=uSunk*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.), over=smoothstep(.03,.12,vSpot.y-g.g), sky=mix(1.,mix(g.r/(1.+under*2.4),1.,over),on), sun=mix(1.,mix(g.b,1.,over),on*uSun);
        reflectedLight.indirectDiffuse*=sky; reflectedLight.indirectSpecular*=mix(sky,sky*sky,.5); reflectedLight.directDiffuse*=mix(1.,sky,.3)*mix(.3,1.,sun); reflectedLight.directSpecular*=mix(.25,1.,sky)*mix(.5,1.,sun); ${extra}
        vec3 pit=mix(vec3(1.),uPitOf*mix(.42,1.8,smoothstep(-.8,2.4,vSpot.x)),uPit*uSunk); /* the lid is open on the right, and that is where the light comes in */ reflectedLight.directDiffuse*=pit; reflectedLight.indirectDiffuse*=pit; reflectedLight.directSpecular*=pit; reflectedLight.indirectSpecular*=pit; }
#endif`); };
  return m;
}
