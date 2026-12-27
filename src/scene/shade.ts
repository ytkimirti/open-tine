// Shadows as a lamp of some size throws them: sharp where a finger touches its key, wider the further away the thing is that throws them. Importing this changes them for every material.
import * as THREE from 'three';
/** How far back, as a share of the depth of the lamp's view, something is still looked for that throws a shadow. */
const BACK = 0.12;
/** The lamp's half width over its distance. */
export const LAMP = 0.055;
/** What `shadow.radius` has to be for a lamp that sees `width` across and `depth` deep: how much wider, in the map, an edge gets with every unit of depth. */
export const spread = (width: number, depth: number, lamp = LAMP) => lamp * depth / width;
// The map only answers whether a point is behind something. Asked at several depths, the share of yes adds up to how far away that something is.
export const DEEP = `float shadowGap(sampler2DShadow map, vec3 q, float reach, float phi, out float hit){ float deep=0.; hit=0.;
    for(int i=0;i<8;i++){ vec2 o=vogelDiskSample(i,8,phi)*reach; float u=fract(phi*.1591549+float(i)*.618034), z=q.z-length(o)*.4; hit+=1.-texture(map,vec3(q.xy+o,z)); deep+=(1.-texture(map,vec3(q.xy+o,z-${BACK}*u*u)))*2.*${BACK}*u; }
    return deep/max(hit,.5); }`;
const SOFT = `${DEEP}
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    vec3 q=shadowCoord.xyz/shadowCoord.w; q.z+=shadowBias; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
    float phi=interleavedGradientNoise(gl_FragCoord.xy)*PI2, hit, gap=shadowGap(shadowMap,q,shadowRadius*${(BACK / 2).toFixed(3)},phi,hit); if(hit<.01) return 1.;
    float wide=max(shadowRadius*gap,1.1/max(shadowMapSize.x,shadowMapSize.y)), lit=0.; for(int i=0;i<18;i++){ vec2 o=vogelDiskSample(i,18,phi+1.7)*wide; lit+=texture(shadowMap,vec3(q.xy+o,q.z-length(o)*.4)); }
    return mix(1.,lit/18.,shadowIntensity); }
`;
const was = THREE.ShaderChunk.shadowmap_pars_fragment, from = was.indexOf('float getShadow( sampler2DShadow'), to = was.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
if (from < 0 || to < 0) throw new Error('three.js has changed its shadows'); (THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment = was.slice(0, from) + SOFT + was.slice(to);
