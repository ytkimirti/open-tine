// Strings that swing: every one of a piano, each bent the way the sound engine says it is bending, and the blur of those too fast to be seen.
import * as THREE from 'three'; import { KEYS, LOW, MODES, zoneOf } from './engine.ts'; import { ZONES } from '../palette.ts';
const zoneColor = ZONES.map(c => new THREE.Color(c));
/** The ends of note i in millimetres, how many strings it has, how far apart and how thick they are, how many notes are wrapped with copper, and which way is off the soundboard: up on a grand, `out` towards the player on an upright. */
export type Strung = { near: (i: number) => readonly number[]; far: (i: number) => readonly number[]; count: (i: number) => number; thick: (i: number) => number; space: number; wrapped: number; K: number; at: (p: readonly number[]) => number[]; out?: boolean };
export function* swinging(into: THREE.Object3D, o: Strung) {
  const UP = o.out ? 'vec3(0.,0.,1.)' : 'vec3(0.,1.,0.)';
  const total = Array.from({ length: KEYS }, (_, i) => o.count(i)).reduce((a, b) => a + b), A = new Float32Array(total * 3), B = new Float32Array(total * 3), who = new Float32Array(total * 2), hue = new Float32Array(total * 3); let at = 0; const copper = new THREE.Color(0x866750), steel = new THREE.Color(0xa9abad);
  for (let i = 0; i < KEYS; i++) for (let k = 0, n = o.count(i); k < n; k++, at++) {
    const x = (k - (n - 1) / 2) * o.space, a = o.near(i), b = o.far(i), r = o.thick(i);
    A.set(o.at([a[0] + x, a[1], a[2]]), at * 3); B.set(o.at([b[0] + x, b[1], b[2]]), at * 3); who.set([i, r * o.K], at * 2); (i < o.wrapped ? copper : steel).toArray(hue, at * 3);
  }
  const table = new THREE.DataTexture(new Float32Array(KEYS * MODES * 4), MODES, KEYS, THREE.RGBAFormat, THREE.FloatType); table.needsUpdate = true; const T = table.image.data as Float32Array, uSolo = { value: -1 }, uGlow = { value: new Float32Array(KEYS) }, pixel = { value: 0.0006 }, uGain = { value: 1 }, uZone = { value: zoneColor }, uOf = { value: new Float32Array(Array.from({ length: KEYS }, (_, i) => zoneOf(i + LOW))) };
  const HEAD = `attribute vec3 aFrom, aTo; attribute vec2 aWho; uniform sampler2D uTable; uniform float uSolo, uPx, uGlow[${KEYS}]; varying float vGlow;
    vec2 swing(float s){ vec2 w=vec2(0.); for(int m=0;m<${MODES};m++){ vec4 t=texelFetch(uTable,ivec2(m,int(aWho.x+.5)),0); float q=sin(3.14159265*float(m+1)*s); w+=vec2(t.x*q,t.y*t.y*q*q); } return vec2(w.x,sqrt(w.y)); }`;
  const wires = (geo: THREE.BufferGeometry, n: number, a: Float32Array, b: Float32Array, w: Float32Array) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.instanceCount = n; g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(b, 3)); g.setAttribute('aWho', new THREE.InstancedBufferAttribute(w, 2));
    // The shape itself is one short bit in the middle that the graphics card stretches. How much room the strings take has to be said, or all of them go when that bit is hidden.
    const room = new THREE.Box3().setFromArray(a).union(new THREE.Box3().setFromArray(b)); room.expandByScalar(4 * o.K); g.boundingBox = room; g.boundingSphere = room.getBoundingSphere(new THREE.Sphere()); return g; };
  const tube = wires(new THREE.CylinderGeometry(1, 1, 1, 7, 56, true).translate(0, 0.5, 0), total, A, B, who); tube.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3));
  yield;
  const wireM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.95, transparent: true }); wireM.customProgramCacheKey = () => `wire-${!!o.out}`;
  wireM.onBeforeCompile = s => { Object.assign(s.uniforms, { uTable: { value: table }, uSolo, uPx: pixel, uGlow, uZone, uOf });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nattribute vec3 aHue; varying vec3 vHue; varying vec3 vZone; varying float vThin; uniform vec3 uZone[5]; uniform float uOf[${KEYS}];`)
      .replace('#include <beginnormal_vertex>', `vec3 dir=normalize(aTo-aFrom), sideW=normalize(cross(dir,${UP})), upW=cross(sideW,dir); vec3 objectNormal=sideW*position.x+upW*position.z;`)
      .replace('#include <begin_vertex>', `int key=int(aWho.x+.5); vec2 w=swing(position.y); vec3 mid=mix(aFrom,aTo,position.y)+(upW*.8+sideW*.6)*w.x; float away=distance((modelViewMatrix*vec4(mid,1.)).xyz,vec3(0.)); float r=max(aWho.y,uPx*away*.42); vThin=aWho.y/r; if(uSolo>=0.&&abs(uSolo-aWho.x)>.5) r=0.; vec3 transformed=mid+objectNormal*r; vGlow=uGlow[key]; vHue=aHue; vZone=uZone[int(uOf[key]+.5)];`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHue; varying vec3 vZone; varying float vGlow; varying float vThin;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vHue,vZone,min(.75,vGlow)); diffuseColor.a=min(1.,vThin+vGlow*2.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vZone*vGlow*.55;'); };
  const wire = new THREE.Mesh(tube, wireM); wire.frustumCulled = false; into.add(wire);
  yield;
  // The blur of whatever swings too fast to be seen, as a sheet of light along the string.
  const one = (f: (i: number) => readonly number[]) => Float32Array.from({ length: KEYS * 3 }, (_, k) => { const p = f(Math.floor(k / 3)); return o.at(p)[k % 3]; }), sheet = wires(new THREE.PlaneGeometry(2, 1, 8, 56).translate(0, 0.5, 0), KEYS, one(o.near), one(o.far), Float32Array.from({ length: KEYS * 2 }, (_, k) => k % 2 ? o.thick(k >> 1) * o.K : k >> 1));
  const fanMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTable: { value: table }, uSolo, uPx: pixel, uGlow, uGain, uZone, uOf },
    vertexShader: `${HEAD} uniform vec3 uZone[5]; uniform float uOf[${KEYS}]; varying float vX; varying float vWide; varying vec3 vC; void main(){ vec3 d=normalize(aTo-aFrom), a=normalize(cross(d,${UP})), u=cross(a,d); int key=int(aWho.x+.5); vec2 w=swing(uv.y); float half_=w.y*1.45+aWho.y*2.2; vGlow=uGlow[key]; if((uSolo>=0.&&abs(uSolo-aWho.x)>.5)||vGlow<.004) half_=0.; vWide=half_/max(aWho.y,1e-4); vX=position.x; vC=uZone[int(uOf[key]+.5)]; gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(aFrom,aTo,uv.y)+(u*.8+a*.6)*(w.x+position.x*half_),1.); }`,
    fragmentShader: 'varying float vX; varying float vWide; varying float vGlow; varying vec3 vC; uniform float uGain; void main(){ float e=abs(vX), k=.35+.65*smoothstep(.55,.96,e); gl_FragColor=vec4(vC*vGlow*uGain*k*(1.-smoothstep(.96,1.,e))*min(1.4,5./max(vWide,3.)+.16),1.); }' });
  const fan = new THREE.Mesh(sheet, fanMat); fan.frustumCulled = false; fan.renderOrder = 3; into.add(fan);
  return { T, table, uSolo, uGlow, pixel, fanMat };
}
