// The light that a glowing rod standing over the keys throws on whatever is near it, worked out exactly for an upright line of light:
// the keys under it, the sides of their neighbours, the lacquer behind and the fingers in front. Shiny things show the rod itself as well.
import * as THREE from 'three'; import type { Hollow } from './hollow.ts';
export const RODS = 14; const FAR = 2.2, f = (v: number) => v < 0 ? `(${v.toFixed(5)})` : v.toFixed(5);
/** `uRod`: x, z, lower and upper end of each. `uRay`: its colour times how brightly it burns. */
export const beam = () => ({ uRod: { value: Array.from({ length: RODS }, () => new THREE.Vector4()) }, uRay: { value: Array.from({ length: RODS }, () => new THREE.Vector3()) }, uRods: { value: 0 }, uThick: { value: 0.03 }, uSpan: { value: new THREE.Vector4() }, uHigh: { value: null as THREE.Texture | null }, uSunk: { value: 0 } });
export type Beam = ReturnType<typeof beam>;
const HEAD = (at: Hollow['at'] | null) => `uniform vec4 uRod[${RODS}]; uniform vec3 uRay[${RODS}]; uniform int uRods; uniform float uThick; uniform vec4 uSpan; ${at ? 'uniform sampler2D uHigh; uniform float uSunk;' : ''}
  ${at ? `float highAt(vec2 p){ vec2 q=(p-vec2(${f(at.x0)},${f(at.z0)}))/vec2(${f(at.x1 - at.x0)},${f(at.z1 - at.z0)}); return texture2D(uHigh,vec2(q.x,1.-q.y)).g; }` : ''}
  void rodLight(vec3 p, vec3 n, vec3 e, float rough, float soak, out vec3 fall, out vec3 shine){ fall=vec3(0.); shine=vec3(0.); if(uRods==0||p.x<uSpan.x||p.x>uSpan.y||p.z<uSpan.z||p.z>uSpan.w) return; vec3 r=reflect(-e,n); float rl=max(1e-4,dot(r.xz,r.xz)), R2=uThick*uThick;
    ${at ? 'float own=highAt(p.xz); bool flat_=uSunk>0.&&n.y>.6;' : ''}
    for(int i=0;i<${RODS};i++){ if(i>=uRods) break; vec4 L=uRod[i]; vec2 h=L.xy-p.xz; float d2=dot(h,h); if(d2<${f(FAR * FAR)}){ float a=L.z-p.y, b=L.w-p.y, q=d2+R2, win=1.-d2/${f(FAR * FAR)};
        ${at ? '/* a black key in between hides the lower part of the rod */ if(flat_&&d2<1.){ float len=sqrt(d2), tilt=0.; for(int k=1;k<7;k++){ float s=float(k)*.14; tilt=max(tilt,(highAt(p.xz+h*s)-own-.008)/(s*len+.01)); } a=max(a,tilt*len); b=max(a,b); }' : ''}
        float ia=inversesqrt(q+a*a), ib=inversesqrt(q+b*b), up=max(0.,ia-ib), all=max(0.,b*ib-a*ia)/sqrt(q), got=max(0.,n.y*(ia-ib)+dot(n.xz,h)/q*(b*ib-a*ia))*uThick; got=got/(1.+1.1*got);
        fall+=uRay[i]*win*win*(vec3(got)+soak*vec3(1.,.22,.09)*(up+all)*uThick); }
      float t=dot(h,r.xz)/rl; if(t>0.){ float y=p.y+r.y*t, w=uThick+t*rough*rough*1.1, miss=length(r.xz*t-h)/w, on=smoothstep(L.z-w,L.z+w,y)*(1.-smoothstep(L.w-w,L.w+w,y)); shine+=uRay[i]*on*exp(-miss*miss*1.4)*uThick/w; } } }`;
/** Lets a material be lit by the rods. `deep` knows the heights of the piano, for shadows; `soak` is how much light goes through, as it does through a finger. */
export function lit<T extends THREE.MeshStandardMaterial>(m: T, u: Beam, deep: Hollow | null, soak = 0): T {
  if (m.userData.rods) return m; m.userData.rods = true; const before = m.onBeforeCompile, id = m.customProgramCacheKey(); m.customProgramCacheKey = () => `rods-${deep ? 1 : 0}${soak}-${id}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); const { uHigh, uSunk, ...own } = u; Object.assign(s.uniforms, own, deep ? { uHigh, uSunk } : {}); let head = HEAD(deep?.at ?? null); if (deep && s.fragmentShader.includes('uniform float uSunk;')) head = head.replace(' uniform float uSunk;', '');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${head}\nvoid main() {`).replace('#include <opaque_fragment>', `{ vec3 toEye=(vec4(normalize(vViewPosition),0.)*viewMatrix).xyz, at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz, n=normalize((vec4(normal,0.)*viewMatrix).xyz), fall, shine; float rough=roughnessFactor;
      #ifdef USE_CLEARCOAT\n rough=mix(rough,.04,clearcoat);\n #endif
      rodLight(at,n,toEye,rough,${f(soak)},fall,shine); float fr=.04+.96*pow(1.-clamp(dot(n,toEye),0.,1.),5.)*(1.-.7*rough); outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*fall+mix(vec3(fr),diffuseColor.rgb,metalnessFactor)*shine; }\n#include <opaque_fragment>`); };
  m.needsUpdate = true; return m;
}
