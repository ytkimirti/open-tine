// What polished keys show: the hands above them, upside down. They are drawn once more, from under the keyboard, and every key looks its own reflection up in that picture.
import * as THREE from 'three'; import { GOLD, LATTICE, VALUE } from './noise.ts'; import { WEAR, wearMap } from './wear.ts';
/** Whatever is on this layer is seen in the keys. */
export const SHEEN = 3;
const BLANK = new THREE.DataTexture(new Uint8Array(4), 1, 1); BLANK.needsUpdate = true;
export class Mirror {
  readonly u = { uMirror: { value: BLANK as THREE.Texture }, uMirrorAt: { value: new THREE.Matrix4() }, uPolish: { value: 0 }, uUnit: { value: 0.0058 }, /** A dark board behind the keys: where, and how high it reaches. */ uWall: { value: new THREE.Vector2(0, -1e3) }, /** How much of the light is one big window, 0 to 1: it burns out the front of the keys and leaves whatever turns away from it in the shade. */ uShow: { value: 0 } };
  private map = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter }); private eye = new THREE.PerspectiveCamera(); private n = new THREE.Vector3(0, 1, 0); private at = new THREE.Vector3(); private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private back = new THREE.Color();
  constructor() { this.eye.layers.set(SHEEN); this.map.texture.name = 'keys mirror'; }
  /** The tops of the white keys: a point on them and which way is up from there. */
  lie(at: [number, number, number], up: THREE.Vector3, unit: number) { this.at.set(...at); this.n.copy(up).normalize(); this.u.uUnit.value = unit; }
  size(w: number, h: number) { this.map.setSize(Math.max(4, Math.ceil(w / 4)), Math.max(4, Math.ceil(h / 4))); }
  draw(r: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.PerspectiveCamera, near: number) {
    const { eye, n, at, a, b } = this; this.u.uPolish.value = 0; if (near < 0.004) return; c.updateMatrixWorld(); a.setFromMatrixPosition(c.matrixWorld); if (a.clone().sub(at).dot(n) <= 0) return;
    const e = a.clone(), ahead = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld).add(e); eye.position.copy(at.clone().sub(e).reflect(n).negate().add(at)); eye.up.set(0, 1, 0).transformDirection(c.matrixWorld).reflect(n); eye.lookAt(b.copy(at).sub(ahead).reflect(n).negate().add(at)); eye.near = c.near; eye.far = c.far; eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.copy(c.projectionMatrix);
    this.u.uMirrorAt.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    // Nothing below the keys may be seen: the nearest thing the camera can see becomes their surface.
    this.plane.setFromNormalAndCoplanarPoint(n, at).applyMatrix4(eye.matrixWorldInverse); const { clip, q } = this, P = eye.projectionMatrix, m = P.elements; clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant); q.set((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); clip.multiplyScalar(2 / clip.dot(q)); m[2] = clip.x; m[6] = clip.y; m[10] = clip.z + 1; m[14] = clip.w; eye.projectionMatrixInverse.copy(P).invert();
    const back = scene.background, was = r.getRenderTarget(), need = r.shadowMap.needsUpdate, alpha = r.getClearAlpha(); r.getClearColor(this.back); this.u.uMirror.value = BLANK; scene.background = null; r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(this.map); r.clear(); r.render(scene, eye);
    r.setRenderTarget(was); r.setClearColor(this.back, alpha); scene.background = back; r.shadowMap.needsUpdate = need; this.u.uMirror.value = this.map.texture; this.u.uPolish.value = near;
  }
}
const VN = VALUE + GOLD + 'float kh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }';
/** A key that has been played: no two whites quite the same, hair scratches along it, the dullness fingers leave behind, and what stands over it mirrored in its top. */
export function polish<T extends THREE.MeshStandardMaterial>(m: T, mirror: Mirror): T {
  const before = m.onBeforeCompile, id = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `polish-${id}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, mirror.u, LATTICE, { uWear: { value: wearMap() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aWear; varying vec3 vWear; varying vec3 vKeyAt; varying vec3 vKeyIn; varying float vKeyId;').replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 at=vec4(transformed,1.); mat4 M=modelMatrix;
      #ifdef USE_BATCHING\n M=M*batchingMatrix;\n #endif\n vWear=aWear; vKeyIn=position; vKeyAt=(M*at).xyz; vKeyId=M[3].x; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vKeyAt; varying vec3 vKeyIn; varying float vKeyId; uniform sampler2D uMirror; uniform mat4 uMirrorAt; uniform float uPolish, uUnit, uShow; uniform vec2 uWall; float ebony, worn; ${VN} ${WEAR}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ebony=1.-smoothstep(.02,.07,diffuseColor.g); wear(); rub*=1.-.92*uShow; cut*=1.-.92*uShow; vec2 q=vKeyIn.xz/uUnit; float id=kh(vec2(floor(vKeyId*40.)+floor(vWear.z),3.)), fine=1.-smoothstep(.5,1.6,fwidth(q.x)*3.); worn=flatNoise(q*vec2(.11,.05)+id*70.)*.6+flatNoise(q*vec2(.5,.31)+id*31.)*.4;
        vec3 ivory=vec3(1.)+(id-.5)*vec3(.03,.045,.08)-vec3(.0,.012,.04)*worn+(flatNoise(q*vec2(1.6,.09)+id*9.)-.5)*fine*vec3(.012,.018,.03); diffuseColor.rgb*=mix(vec3(1.),mix(ivory,vec3(1.+.5*(worn-.5)),ebony),uPolish);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-rub.r*vec3(.33,.37,.42))*(1.-rub.g*vec3(.55,.64,.74))*(1.-rub.b*vec3(.05,.065,.09)),diffuseColor.rgb+rub.r*vec3(.05,.048,.045)+rub.g*vec3(.2,.19,.175)+rub.b*.006,ebony); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.15+.2*worn,.24+.2*worn,ebony),uPolish); roughnessFactor=min(1.,roughnessFactor+.28*rub.b+.3*rub.r+.4*rub.g);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec2 q=vKeyIn.xz/uUnit; float fine=(1.-smoothstep(.3,1.1,fwidth(q.x)*4.))*uPolish, a=flatNoise(q*vec2(5.2,.13)), b=flatNoise(q*vec2(5.2,.13)+vec2(.5,0.)); normal=normalize(normal+(viewMatrix*vec4((a-b)*fine*mix(.016,.05,ebony),0.,0.,0.)).xyz); normal=normalize(normal+(viewMatrix*vec4(-cut*mix(.35,.5,ebony),0.,0.,0.)).xyz); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n{ vec3 to=reflect(normalize(vKeyAt-cameraPosition),inverseTransformDirection(normal,viewMatrix)); if(uWall.y>-1e2&&to.z<-.01){ float at=vKeyAt.y+to.y*(uWall.x-vKeyAt.z)/to.z, soft=.15+.3*(vKeyAt.z-uWall.x); reflectedLight.indirectSpecular*=mix(.12,1.,smoothstep(-soft,soft,at-uWall.y)); }
        #if NUM_DIR_LIGHTS > 0
        /* black ones shine: their flanks mirror the whites beside them, their front edge the window */ if(uWall.y>-1e2&&ebony>.5){ vec3 face=inverseTransformDirection(nonPerturbedNormal,viewMatrix); float F=.045+.955*pow(1.-max(0.,dot(normal,geometryViewDir)),5.); reflectedLight.indirectSpecular+=directionalLights[0].color*F*(.065*smoothstep(.05,-.35,to.y)+mix(1.1*smoothstep(.5,.72,to.y)*smoothstep(-.15,.15,to.z),.5*smoothstep(.06,.2,face.z)*(1.-smoothstep(.3,.5,face.z))*(1.-smoothstep(.1,.4,abs(face.x))),uShow)); }
        #endif
      }`)
      .replace('#include <opaque_fragment>', `{ vec3 up=inverseTransformDirection(normal,viewMatrix), see=normalize(vKeyAt-cameraPosition), back=reflect(see,up); float flat_=smoothstep(.86,.97,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)*uPolish;
        if(flat_>0.){ vec4 g=uMirrorAt*vec4(vKeyAt+back*uUnit*mix(4.,38.,ebony),1.); vec2 at=g.xy/g.w*.5+.5; float edge=smoothstep(0.,.03,min(min(at.x,1.-at.x),min(at.y,1.-at.y))); vec4 m=vec4(0.); float turn=kh(gl_FragCoord.xy)*6.2831853, wide=mix(1.3,2.1,ebony)*(1.+worn+1.5*rub.b); vec2 px=wide/vec2(textureSize(uMirror,0)); vec2 o=vec2(cos(turn),sin(turn)); for(int i=0;i<8;i++){ m+=textureLod(uMirror,at+o*sqrt((float(i)+.5)/8.)*px,0.)*.125; o=GOLD*o; } m*=edge; float f=.045+.8*pow(1.-max(0.,dot(up,-see)),4.6); outgoingLight+=flat_*(m.rgb*f*mix(1.15,1.7,ebony)-min(m.a,1.)*reflectedLight.indirectSpecular); } }
        if(uShow>0.&&uWall.y>-1e2){ /* Measured on a photograph of a grand under such a window: the board and its lip keep the light off the keys' far ends, and little of it reaches the fronts. */
          vec3 way=inverseTransformDirection(nonPerturbedNormal,viewMatrix), lit; float z=max(0.,(vKeyAt.z-uWall.x)/uUnit), top=smoothstep(.55,.9,way.y)*(1.-smoothstep(149.,150.5,z)), front=smoothstep(.5,.8,way.z);
          if(ebony<.5) lit=mix(vec3(.26,.236,.2),mix(vec3(1.,.98,.92),vec3(1.22,1.2,1.12),smoothstep(60.,110.,z))*(.065+.935*pow(smoothstep(8.,76.,z),1.8)),top);
          else lit=vec3(1.06,1.,.88)*mix(mix(.12+pow(z/85.,2.2),.17+.68*pow(z/95.,1.6),smoothstep(.75,.95,way.y)),1.2,front); lit=mix(vec3(1.),lit,uShow);
          float gap=smoothstep(.5,.8,abs(way.x))*smoothstep(140.,149.,z)*(1.-step(.5,ebony)); lit=mix(lit,mix(lit,vec3(2.4,1.75,1.3)*smoothstep(33.,46.,vKeyAt.y/uUnit+60.)*(1.-.75*smoothstep(47.5,49.5,vKeyAt.y/uUnit+60.)),gap),uShow);
          outgoingLight=(outgoingLight-totalEmissiveRadiance)*lit+totalEmissiveRadiance; }
        #include <opaque_fragment>`); };
  return m;
}
