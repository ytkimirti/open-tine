// Shadows as a lamp of some size throws them: sharp where a finger touches its key, wider the further away the thing is that throws them. Importing this changes them for every material.
// They are not worked out by the things themselves. Once a picture, lens.ts asks for every second point each way how much of the lamp it sees, evens that out, and whatever is drawn afterwards looks it up there.
import * as THREE from 'three'; import { GOLD } from './noise.ts';
/** How far back, as a share of the depth of the lamp's view, something is still looked for that throws a shadow. */
const BACK = 0.12;
/** The lamp's half width over its distance. */
export const LAMP = 0.055;
/** What `shadow.radius` has to be for a lamp that sees `width` across and `depth` deep: how much wider, in the map, an edge gets with every unit of depth. */
export const spread = (width: number, depth: number, lamp = LAMP) => lamp * depth / width;
type Mask = { /** Of the lamp, of the sky, and how far away. */ map: THREE.Texture | null; /** Points of the map for one of the picture. */ part: THREE.Vector2; clip: THREE.Vector2; /** 1 while a picture is drawn that the map was made for. */ on: number; /** How much of the dark in corners shows. */ near: number };
const LIT = THREE.UniformsLib.lights as unknown as Record<string, { value: unknown }>;
/** There once for all kinds of piano, as three.js is. A plain object, which every material gets as it is and not as a copy. */
export const MASK = ((LIT.uMask ??= { value: { map: null, part: new THREE.Vector2(0.5, 0.5), clip: new THREE.Vector2(0.1, 200), on: 0, near: 0 } }) as { value: Mask }).value;
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon', 'shadow'] as const) (THREE.ShaderLib[k].uniforms as typeof LIT).uMask = LIT.uMask;
// First the distances themselves are read off the map, in a circle as wide as the lamp could make an edge, to learn how far away the thing in the way is. Where a near thing and a far one both stand in the light, the near one counts for more. Then the lamp is asked for in a circle as wide as that makes the edge. No shadow gets softer than the circle searched: beyond it, points in full shadow would now and then find some light.
/** `far` holds the same map as `map`, read as plain numbers. `tilt` is how the surface itself falls away from the lamp, so that it does not count as standing in its own light. `noise` is 0 to 1 and different at every point round this one. */
export const LAMPLIGHT = `/* where light only grazes a thing, every small facet of it leans too far from the rest to go by: leave it more room there */ float room=.14; /* the map need not be square, but a round lamp is round on it all the same */ uniform vec2 uRound; float slant(vec2 tilt, vec2 o){ float l=length(o); return clamp(dot(tilt,o),-5.*l,5.*l)-l*room; }${GOLD}
  /* how many points of the map the edge is wide, 0 where nothing is in the way */
  float edgeAt(sampler2D far, vec2 size, float radius, vec3 q, vec2 tilt, float noise, int n){ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 0.; q.z-=dot(min(abs(tilt),vec2(5.)),1./size); /* a point of the map is one depth, the surface under it is not */
    float gap=0., hit=0., big=max(size.x,size.y), reach=radius*${(BACK / 2).toFixed(3)}, t=noise*6.2831853; vec2 way=vec2(cos(t),sin(t)); /* a Mac is slow with a loop whose end it does not know */ for(int i=0;i<16;i++){ if(i>=n) break; vec2 o=way*((float(i)+noise)/float(n))*reach; way=GOLD*way; float d=q.z+slant(tilt*uRound,o)-textureLod(far,q.xy+o*uRound,0.).r; if(d>0.){ float w=(.01+1.-smoothstep(.8,1.4,length(o)/(radius*d)))/(d+.004); /* what stands so low that its shadow does not get this far says little about the edge here */ hit+=w; gap+=w*d; } }
    return hit>0.?clamp(radius*gap/hit*big,2.2,reach*big):0.; }
  /* how much of the lamp is seen */
  float lampAt(sampler2DShadow map, vec2 size, float wide, vec3 q, vec2 tilt, float noise, int n){ q.z-=dot(min(abs(tilt),vec2(5.)),1./size); float lit=0., t=noise*6.2831853+1.7; vec2 way=vec2(cos(t),sin(t)); wide/=max(size.x,size.y); for(int i=0;i<12;i++){ if(i>=n) break; vec2 o=way*sqrt((float(i)+noise)/float(n))*wide; way=GOLD*way; lit+=textureLod(map,vec3(q.xy+o*uRound,q.z+slant(tilt*uRound,o)),0.); } return lit/float(n); }`;
// Where the map does not know a point, because glass stands before it or an edge runs through, a few plain looks have to do.
const LOOK = `/* what lies in a crack says nothing about the top of a key */
#ifdef KEY_TOP
#define NEARBY 260.
#else
#define NEARBY 90.
#endif
struct Mask { sampler2D map; vec2 part; vec2 clip; float on; float near; }; uniform Mask uMask; float skySeen=1.;
#define SKY_SEEN

  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float deepest=1., most=1.; if(uMask.on>.5){ most=deepest=0.; float first=1e9; vec2 rest=vec2(1.); float z=uMask.clip.x*uMask.clip.y/(uMask.clip.y-gl_FragCoord.z*(uMask.clip.y-uMask.clip.x)), all=0.; vec2 sum=vec2(0.), to=vec2(dFdx(z),dFdy(z)), p=gl_FragCoord.xy*uMask.part-.5, b=floor(p), f=p-b; ivec2 top=textureSize(uMask.map,0)-1;
      for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)); vec4 m=texelFetch(uMask.map,clamp(ivec2(b+o),ivec2(0),top),0); vec2 near=mix(1.-f,f,o); float off=min(abs(m.z-z-dot(to,(b+o+.5)/uMask.part-gl_FragCoord.xy)),abs(m.z-z))/z, /* the rounded edge of a key is steep, but what lies beside it is as far away */ w=(near.x*near.y+.004)*max(0.,1.-off*NEARBY); sum+=m.xy*w; all+=w; rest=min(rest,m.xy); most=max(most,m.x); deepest=max(deepest,m.z); first=min(first,m.z); }
      if(all>.02){ sum/=all;
#ifndef KEY_TOP
        skySeen=sum.y;
#endif
        return mix(1.,sum.x,shadowIntensity); }
#ifdef KEY_TOP
      return mix(1.,most,shadowIntensity);
#endif
      /* Down in a slit narrower than the points of the map, or on an edge too steep for them, it is as light as the darkest place round it: any more, and it shines. Only what faces the eye and stands well before all that has to look for itself. */
      if(z>first*.97||max(abs(to.x),abs(to.y))>z*.008){ float down=smoothstep(1.,1.02,z/deepest); skySeen=mix(rest.y,min(rest.y,.35),down); return mix(1.,rest.x*mix(1.,.3,down),shadowIntensity); } most=1.; }
    vec3 q=shadowCoord.xyz/shadowCoord.w; q.z+=shadowBias; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; float lit=0., phi=interleavedGradientNoise(gl_FragCoord.xy)*6.2831853; for(int i=0;i<4;i++){ float r=sqrt((float(i)+.5)/4.), t=float(i)*2.3999632+phi; lit+=textureLod(shadowMap,vec3(q.xy+vec2(cos(t),sin(t))*r*1.6/shadowMapSize,q.z),0.); }
    return mix(1.,min(lit*.25,most),shadowIntensity); }
`;
// Every kind of piano has its own copy of this file, but three.js is there once.
const was = THREE.ShaderChunk.shadowmap_pars_fragment, from = was.indexOf('float getShadow( sampler2DShadow'), to = was.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
if (from < 0 || to < 0) throw new Error('three.js has changed its shadows'); if (!was.includes('uMask')) (THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment = was.slice(0, from) + LOOK + was.slice(to);
// A rounded edge is often thinner than a point of the picture, and then the middle of that point lies beside it. Which way it faces is asked for where it really is: beside it, the answer would be anything, and the edge a row of sparks.
for (const k of ['normal_pars_vertex', 'normal_pars_fragment'] as const) { const s = THREE.ShaderChunk[k]; if (!s.includes('varying vec3 vNormal;')) throw new Error('three.js has changed its normals'); if (!s.includes('centroid')) (THREE.ShaderChunk as Record<string, string>)[k] = s.replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;'); }
/** The lamp reaches where the sky does not, and light that finds its way out of a corner has touched its warm sides. */
const DIM = `/* where a thing is only just touched its numbers can come to nothing at all, and that would grow into a black square */ if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e5)) outgoingLight=diffuseColor.rgb*.06;
#ifdef SKY_SEEN
  if(uMask.near*(1.-skySeen)>.002){ float sky=mix(1.,skySeen,uMask.near); sky=mix(sky,sqrt(sky),smoothstep(.35,1.5,dot(outgoingLight,vec3(.25,.65,.1)))); outgoingLight*=pow(vec3(sky),vec3(.86,1.02,1.08)); }
#endif
`; if (!THREE.ShaderChunk.opaque_fragment.includes('uMask')) (THREE.ShaderChunk as Record<string, string>).opaque_fragment = DIM + THREE.ShaderChunk.opaque_fragment;
