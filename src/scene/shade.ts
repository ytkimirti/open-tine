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
// The map only answers whether a point is behind something. Asked at several depths, the share of yes tells how far away that something is. Where a near thing and a far one both stand in the light, the near one counts for more. No shadow gets softer than the circle searched here: beyond it, points in full shadow would now and then find some light.
/** `tilt` is how the surface itself falls away from the lamp, so that it does not count as standing in its own light. */
export const LAMPLIGHT = `float slant(vec2 tilt, vec2 o){ float l=length(o); return clamp(dot(tilt,o),-5.*l,5.*l)-l*.14; }${GOLD}
  /* how much of the lamp is seen, and how many points of the map the edge is wide */
  vec2 lampAt(sampler2DShadow map, vec2 size, float radius, vec3 q, vec2 tilt, float phi, int n){ if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return vec2(1.,0.); q.z-=dot(min(abs(tilt),vec2(5.)),1./size); /* a point of the map is one depth, the surface under it is not */
    float deep=0., hit=0., reach=radius*${(BACK / 2).toFixed(3)}; vec2 way=vec2(cos(phi),sin(phi)); for(int i=0;i<n;i++){ vec2 o=way*sqrt((float(i)+.5)/float(n))*reach; way=GOLD*way; float u=fract(phi*.1591549+float(i)*.618034), z=q.z+slant(tilt,o), w=1.-.8*float(i)/float(n), b=1.-textureLod(map,vec3(q.xy+o,z),0.); if(b>0.){ hit+=w*b; deep+=w*(1.-textureLod(map,vec3(q.xy+o,z-${BACK}*u*u),0.)); } }
    if(hit<.01) return vec2(1.,0.); deep/=max(hit,.2); float big=max(size.x,size.y), wide=max(radius*min(${BACK}*deep*deep,${(BACK / 2).toFixed(3)}),1.1/big), lit=0.; int m=wide*big>4.?n+4:10; way=vec2(cos(phi+1.7),sin(phi+1.7)); for(int i=0;i<m;i++){ vec2 o=way*sqrt((float(i)+.5)/float(m))*wide; way=GOLD*way; lit+=textureLod(map,vec3(q.xy+o,q.z+slant(tilt,o)),0.); }
    return vec2(lit/float(m),wide*big); }`;
// Where the map does not know a point, because glass stands before it or an edge runs through, a few plain looks have to do.
const LOOK = `struct Mask { sampler2D map; vec2 part; vec2 clip; float on; float near; }; uniform Mask uMask; float skySeen=1.;
#define SKY_SEEN

  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float deepest=1., most=1.; if(uMask.on>.5){ most=deepest=0.; float z=uMask.clip.x*uMask.clip.y/(uMask.clip.y-gl_FragCoord.z*(uMask.clip.y-uMask.clip.x)), all=0.; vec2 sum=vec2(0.), to=vec2(dFdx(z),dFdy(z)), p=gl_FragCoord.xy*uMask.part-.5, b=floor(p), f=p-b; ivec2 top=textureSize(uMask.map,0)-1;
      for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)); vec4 m=texelFetch(uMask.map,clamp(ivec2(b+o),ivec2(0),top),0); vec2 near=mix(1.-f,f,o); float off=abs(m.z-z-dot(to,(b+o+.5)/uMask.part-gl_FragCoord.xy))/z, w=(near.x*near.y+.004)*max(0.,1.-off*90.); sum+=m.xy*w; all+=w; most=max(most,m.x); deepest=max(deepest,m.z); }
      if(all>.02){ sum/=all; skySeen=sum.y; return mix(1.,sum.x,shadowIntensity); }
      if(z>deepest) skySeen=.35; else most=1.; } /* down in a slit narrower than the points of the map it is no brighter than round it */
    vec3 q=shadowCoord.xyz/shadowCoord.w; q.z+=shadowBias; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; float lit=0., phi=interleavedGradientNoise(gl_FragCoord.xy)*6.2831853; for(int i=0;i<4;i++){ float r=sqrt((float(i)+.5)/4.), t=float(i)*2.3999632+phi; lit+=textureLod(shadowMap,vec3(q.xy+vec2(cos(t),sin(t))*r*1.6/shadowMapSize,q.z),0.); }
    return mix(1.,min(lit*.25,most),shadowIntensity); }
`;
// Every kind of piano has its own copy of this file, but three.js is there once.
const was = THREE.ShaderChunk.shadowmap_pars_fragment, from = was.indexOf('float getShadow( sampler2DShadow'), to = was.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
if (from < 0 || to < 0) throw new Error('three.js has changed its shadows'); if (!was.includes('uMask')) (THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment = was.slice(0, from) + LOOK + was.slice(to);
/** The lamp reaches where the sky does not, and light that finds its way out of a corner has touched its warm sides. */
const DIM = `#ifdef SKY_SEEN
  if(uMask.near*(1.-skySeen)>.002){ float sky=mix(1.,skySeen,uMask.near); sky=mix(sky,sqrt(sky),smoothstep(.35,1.5,dot(outgoingLight,vec3(.25,.65,.1)))); outgoingLight*=pow(vec3(sky),vec3(.86,1.02,1.08)); }
#endif
`; if (!THREE.ShaderChunk.opaque_fragment.includes('uMask')) (THREE.ShaderChunk as Record<string, string>).opaque_fragment = DIM + THREE.ShaderChunk.opaque_fragment;
