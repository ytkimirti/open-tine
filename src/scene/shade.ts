// Shadows as a lamp of some size throws them: sharp where a finger touches its key, wider the further away the thing is that throws them. Importing this changes them for every material.
import * as THREE from 'three';
/** How far back, as a share of the depth of the lamp's view, something is still looked for that throws a shadow. */
const BACK = 0.12;
/** The lamp's half width over its distance. */
export const LAMP = 0.055;
/** What `shadow.radius` has to be for a lamp that sees `width` across and `depth` deep: how much wider, in the map, an edge gets with every unit of depth. */
export const spread = (width: number, depth: number, lamp = LAMP) => lamp * depth / width;
// The map only answers whether a point is behind something. Asked at several depths, the share of yes tells how far away that something is. Where a near thing and a far one both stand in the light, the near one counts for more. No shadow gets softer than the circle searched here: beyond it, points in full shadow would now and then find some light.
// What is left is noise, which the eye evens out if it is another one in every picture: an intensity above 1 is 1 and says which, in 64ths. It also says that the camera is close, where a closer look is worth it.
// `tilt` is how the surface itself falls away from the lamp, so that it does not count as standing in its own light.
const DEEP = `float slant(vec2 tilt, vec2 o){ float l=length(o); return clamp(dot(tilt,o),-5.*l,5.*l)-l*.14; }
  float shadowGap(sampler2DShadow map, vec3 q, vec2 tilt, float reach, float phi, int n, out float hit){ float deep=0.; hit=0.;
    for(int i=0;i<n;i++){ vec2 o=vogelDiskSample(i,n,phi)*reach; float u=fract(phi*.1591549+float(i)*.618034), z=q.z+slant(tilt,o), w=1.-.8*float(i)/float(n), b=1.-textureLod(map,vec3(q.xy+o,z),0.); if(b>0.){ hit+=w*b; deep+=w*(1.-textureLod(map,vec3(q.xy+o,z-${BACK}*u*u),0.)); } }
    deep/=max(hit,.2); return min(${BACK}*deep*deep,${(BACK / 2).toFixed(3)}); }`;
const SOFT = `${DEEP}
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    vec3 q=shadowCoord.xyz/shadowCoord.w, a=dFdx(q), b=dFdy(q); float det=a.x*b.y-a.y*b.x; vec2 tilt=abs(det)>1e-14?vec2(b.y*a.z-a.y*b.z,a.x*b.z-b.x*a.z)/det:vec2(0.); q.z+=shadowBias-dot(min(abs(tilt),vec2(5.)),1./shadowMapSize); /* a texel of the map is one depth, the surface under it is not */ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
    float phi=interleavedGradientNoise(gl_FragCoord.xy+5.588238*floor(max(0.,shadowIntensity-1.)*64.+.5))*PI2, hit; bool close=shadowIntensity>1.; float gap=shadowGap(shadowMap,q,tilt,shadowRadius*${(BACK / 2).toFixed(3)},phi,close?20:8,hit); if(hit<.01) return 1.;
    float wide=max(shadowRadius*gap,1.1/max(shadowMapSize.x,shadowMapSize.y)), lit=0.; int n=close&&wide*max(shadowMapSize.x,shadowMapSize.y)>4.?36:14; for(int i=0;i<n;i++){ vec2 o=vogelDiskSample(i,n,phi+1.7)*wide; lit+=textureLod(shadowMap,vec3(q.xy+o,q.z+slant(tilt,o)),0.); }
    return mix(1.,lit/float(n),min(1.,shadowIntensity)); }
`;
// Every kind of piano has its own copy of this file, but three.js is there once.
const was = THREE.ShaderChunk.shadowmap_pars_fragment, from = was.indexOf('float getShadow( sampler2DShadow'), to = was.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
if (from < 0 || to < 0) throw new Error('three.js has changed its shadows'); if (!was.includes('shadowGap')) (THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment = was.slice(0, from) + SOFT + was.slice(to);
