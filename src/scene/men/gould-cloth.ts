// What his clothes are made of: fine grey knitting, whose stitches are there when you come close, and plain white cotton.
import type { Palette } from '../paint.ts'; import { COTTON } from './gould-cuffs.ts';
/** Where the ribbed hem of the vest ends and the plain knitting begins, millimetres on the cloth: as VHEM in tools/pianist/gould/cut.py. */
const HEM = 1008, RIB = 54;
/** Stocking stitch: columns of Vs, two strands in each, 2.5 mm wide and 1.8 high. In the bands (from 1500 on) and the hem every second column lies deep: ribs. `knit` gives how high the yarn lies at a place. */
const KNIT = `float yarn(vec2 q, float w, float c){ float x=q.x/w, l=abs(fract(x)-.5)*2., y=q.y/c+l*.95, f=fract(y)*2.-1., leg=sin(3.1416*clamp(l*.92+.04,0.,1.)); return sqrt(max(0.,leg))*(1.-.75*f*f); }
  float deep(vec2 q){ float band=step(1500.,q.x), rib=max(band,1.-step(${(HEM + RIB).toFixed(1)},q.y)); float r=cos(q.x*6.2832/4.8); float flat_=yarn(q,2.5,1.8), ribs=smoothstep(-.75,.55,r)*(.62+.38*yarn(q+vec2(.6,0.),2.4,1.7)); return mix(flat_,ribs*1.25,rib); }
  vec4 knit(vec2 q, vec3 at){ float e=.12, px=fwidth(q.x)+fwidth(q.y), near=1.-smoothstep(.75,1.9,px), h=deep(q); vec3 a=dFdx(at), b=dFdy(at), u=normalize(a*dFdx(q.x)+b*dFdy(q.x)+1e-9), v=normalize(a*dFdx(q.y)+b*dFdy(q.y)+1e-9); vec2 g=vec2(deep(q+vec2(e,0.))-h,deep(q+vec2(0.,e))-h)/e; float ribbed=max(step(1500.,q.x),1.-step(${(HEM + RIB).toFixed(1)},q.y)), far=ribbed*(1.-smoothstep(1.4,3.4,px)); float rr=sin(q.x*6.2832/4.8);
    /* two shades of grey spun together */ float mix_=h1(floor(vec2(q.x/2.5,q.y/1.8+abs(fract(q.x/2.5)-.5)*1.9)))*.5+flatNoise(q*vec2(.9,.35))*.5, heather=.80+.34*mix_*near+.17*(1.-near)+.16*(flatNoise(q*.11)-.5);
    vec3 n=-(u*g.x+v*g.y)*.50*near+u*rr*.35*far*(1.-near); float fuzz=.5+.5*flatNoise(q*5.); return vec4(n*(.8+.4*fuzz),heather*mix(1.,.42+.72*h,near)*(1.-.18*far*(1.-near)*(.5-.5*cos(q.x*6.2832/4.8)))); }`;
export const vest = (p: Palette) => p.cloth('vest', { color: [0.150, 0.147, 0.150], nap: 0x56565a, sky: 1.15, weave: 'cloth_=knit(q,-vViewPosition);', seams: 'if(q.x<1500.) s=99.;', more: { roughness: 0.95, sheenRoughness: 0.65 },
  edit: f => FACE(f).replace('uniform float uMm, uDay;', `uniform float uMm, uDay;\n${KNIT}\n`).replace('(1.-smoothstep(.09,.2,px_))*(1.-smoothstep(1.2,1.6,wide_))*smoothstep(.55,.75,wide_)', '1.') });
/** In a fold that is pulled open as he moves the cloth still says it faces away from you, and is black there. What is seen faces you, at least a little. */
const FACE = (f: string) => f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ vec3 eye_=normalize(vViewPosition); float off_=dot(normal,eye_); normal=normalize(normal+eye_*max(0.,.16-off_)*1.25); }');
/** Plain weave, 0.46 mm from thread to thread: only from very near. And where it is sewn: the sleeves into the body, the placket, along every edge. */
const PLAIN = 'cloth_=twill(q,.46,-vViewPosition,uMm)*vec4(.35,.35,.35,1.); cloth_.w=mix(1.,cloth_.w,.5);', SEWN = `if(q.x>4640.) s=abs(q.y-24.5); else if(q.x>4200.) s=99.; else if(q.x>1600.) s=abs(abs(mod(q.x+500.,1000.)-500.)-226.); else if(q.x>1200.) s=abs(abs(q.x-1300.)-12.5); else s=99.;`;
export const cotton = (p: Palette, id: string) => p.cloth(id, { color: COTTON, nap: 0x26262a, sky: 0.95, weave: PLAIN, seams: SEWN, more: { roughness: 0.88, sheenRoughness: 0.6, specularIntensity: 0.35 }, edit: FACE });
/** Dark grey worsted, light enough for its folds to be seen. */
export const wool = (p: Palette) => p.cloth('slacks', { color: [0.036, 0.0345, 0.037], nap: 0x66646a, seams: 'if(q.x>1000.){ float m=mod(q.x+500.,1000.)-500.; float side=q.x<2000.?q.x-1500.:q.x-2500.; s=min(abs(abs(side)-149.),99.); }' });
