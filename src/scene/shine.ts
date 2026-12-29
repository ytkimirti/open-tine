// The light that a glowing bar standing over the keys throws on whatever is near it, worked out exactly for an upright strip of light:
// the keys under it, the sides of their neighbours, the lacquer behind and the fingers in front. Shiny things show the bar itself as well.
import * as THREE from 'three'; import type { Hollow } from './hollow.ts';
export const BARS = 14; const FAR = 2.2, f = (v: number) => v < 0 ? `(${v.toFixed(5)})` : v.toFixed(5);
/** `uBar`: x, z, lower and upper end of each. `uRay`: its colour times how brightly it burns, and half its width. */
export const beam = () => ({ uBar: { value: Array.from({ length: BARS }, () => new THREE.Vector4()) }, uRay: { value: Array.from({ length: BARS }, () => new THREE.Vector4()) }, uBars: { value: 0 }, uThick: { value: 0.03 }, uSpan: { value: new THREE.Vector4() }, uHigh: { value: null as THREE.Texture | null }, uSunk: { value: 0 }, /** The level of the black keys: nothing of it gets down under the keyboard. */ uBarFoot: { value: 0 } });
export type Beam = ReturnType<typeof beam>;
const HEAD = (at: Hollow['at'] | null) => `uniform vec4 uBar[${BARS}]; uniform vec4 uRay[${BARS}]; uniform int uBars; uniform float uThick, uBarFoot; uniform vec4 uSpan; ${at ? 'uniform sampler2D uHigh; uniform float uSunk;' : ''}
  ${at ? `float highAt(vec2 p){ vec2 q=(p-vec2(${f(at.x0)},${f(at.z0)}))*vec2(${f(1 / (at.x1 - at.x0))},${f(1 / (at.z1 - at.z0))}); return textureLod(uHigh,vec2(q.x,1.-q.y),0.).g; }` : ''}
  void barLight(vec3 p, vec3 n, vec3 e, float rough, float soak, out vec3 fall, out vec3 shine){ fall=vec3(0.); shine=vec3(0.); if(uBars==0||p.x<uSpan.x||p.x>uSpan.y||p.z<uSpan.z||p.z>uSpan.w||p.y<uBarFoot-.3) return; vec3 r=reflect(-e,n); float rl=1./max(1e-4,dot(r.xz,r.xz)), R2=uThick*uThick, haze=rough*rough*1.1;
    ${at ? 'bool flat_=uSunk>0.&&n.y>.6;\n#ifndef KEY_TOP\n float own=highAt(p.xz);\n#endif\n' : ''}
    for(int i=0;i<${BARS};i++){ if(i>=uBars) break; vec4 L=uBar[i], C=uRay[i]; vec2 far=L.xy-p.xz, h=far; h.x-=clamp(h.x,-C.w*.7,C.w*.7); float d2=dot(h,h); if(d2<${f(FAR * FAR)}){ float a=L.z-p.y, b=L.w-p.y, q=d2+R2, win=1.-d2/${f(FAR * FAR)};
        ${at ? `
        #ifdef KEY_TOP
 if(flat_) a=max(a,hiddenBy(h.x)); b=max(a,b);
        #else
 /* a black key in between hides the lower part of the bar */ if(flat_&&d2<1.){ float len=sqrt(d2), tilt=0.; for(int k=1;k<7;k++){ float s=float(k)*.14; tilt=max(tilt,(highAt(p.xz+h*s)-own-.008)/(s*len+.01)); } a=max(a,tilt*len); b=max(a,b); }
        #endif
` : ''}
        float ia=inversesqrt(q+a*a), ib=inversesqrt(q+b*b), up=max(0.,ia-ib), all=max(0.,b*ib-a*ia)/sqrt(q), got=max(0.,n.y*(ia-ib)+dot(n.xz,h)/q*(b*ib-a*ia))*uThick; got=got/(1.+1.1*got);
        fall+=C.rgb*win*win*(vec3(got)+soak*vec3(1.,.22,.09)*(up+all)*uThick); }
      float t=dot(far,r.xz)*rl, w=uThick*.5+t*haze, y=p.y+r.y*t; vec2 off=r.xz*t-far; /* most of them are nowhere near */ if(t>0.&&dot(off,off)<(C.w+w)*(C.w+w)&&y>L.z-w&&y<L.w+w){ float miss=length(off), on=smoothstep(L.z-w,L.z+w,y)*(1.-smoothstep(L.w-w,L.w+w,y)); shine+=C.rgb*on*(1.-smoothstep(C.w-w,C.w+w,miss))*C.w/(C.w+w); } } float above=smoothstep(uBarFoot-.3,uBarFoot-.18,p.y); fall*=above; shine*=above; }`;
/** Lets a material be lit by the bars. `deep` knows the heights of the piano, for shadows; `soak` is how much light goes through, as it does through a finger. */
export function lit<T extends THREE.MeshStandardMaterial>(m: T, u: Beam, deep: Hollow | null, soak = 0, /** For something with many points: work it out at each of them, and again in between only where this holds. */ again = ''): T {
  if (m.userData.bars) return m; m.userData.bars = true; const before = m.onBeforeCompile, id = m.customProgramCacheKey(); m.customProgramCacheKey = () => `bars-${deep ? 1 : 0}${soak}-${id}`;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); const { uHigh, uSunk, ...own } = u; Object.assign(s.uniforms, own, deep ? { uHigh, uSunk } : {}); let head = HEAD(deep?.at ?? null); if (deep && s.fragmentShader.includes('uniform float uSunk;')) head = head.replace(' uniform float uSunk;', '');
    if (again) s.vertexShader = s.vertexShader.replace('void main() {', `varying vec3 vFall; varying vec3 vShine;\n${head}\nvoid main() {`).replace('#include <project_vertex>', `#include <project_vertex>\n{ vec3 at=(modelMatrix*vec4(transformed,1.)).xyz; barLight(at,normalize(mat3(modelMatrix)*objectNormal),normalize(cameraPosition-at),.5,${f(soak)},vFall,vShine); }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${again ? 'varying vec3 vFall; varying vec3 vShine;' : ''}\n${head}\nvoid main() {`).replace('#include <opaque_fragment>', `{ vec3 toEye=(vec4(normalize(vViewPosition),0.)*viewMatrix).xyz, at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz, n=normalize((vec4(normal,0.)*viewMatrix).xyz), fall, shine; float rough=roughnessFactor;
      #ifdef USE_CLEARCOAT\n rough=mix(rough,.04,clearcoat);\n #endif
      ${again ? `fall=vFall; shine=vShine; if(${again})` : ''} barLight(at,n,toEye,rough,${f(soak)},fall,shine); 
      #if defined(KEY_TOP)||defined(KEY_UNDER)
 fall*=keyDeep; shine*=keyDeep; /* little of it gets down between two keys */
 #endif
      float fr=.04+.96*pow(1.-clamp(dot(n,toEye),0.,1.),5.)*(1.-.7*rough); outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*fall+mix(vec3(fr),diffuseColor.rgb,metalnessFactor)*shine; }\n#include <opaque_fragment>`); };
  m.needsUpdate = true; return m;
}
