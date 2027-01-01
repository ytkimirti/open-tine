// Bill Evans as films and photographs of the sixties show him, above all the one from Kongsberg in 1970: bent double over the keys, a cigarette in the corner of his mouth, a slim black suit, horn rimmed glasses (tools/pianist).
import type { Man } from './man.ts'; import { LEG, LINEN, TRUNK } from '../paint.ts'; import { BLACK, SHIRT } from '../sleeve.ts'; import { bench } from '../seats.ts';
export const man = (): Man => ({
  pictures: { face: 'colour', relief: 'data', shine: 'data' }, smokes: true, sleeves: 'jacket',
  dress(p, { face, relief, shine }) {
    const wool = (id: string, seams: string) => p.cloth(id, { color: BLACK, seams, dark: true });
    return {
      skin: p.skin({ face, relief, shine }), eyes: p.eyes(), hair: p.hair(), ...p.strands('strands', 'vec3(.030,.0200,.0140)', 'vec3(.080,.055,.037)'), ...p.soft('brows', 'vec3(.026,.019,.014)', 'vec3(.082,.059,.042)'),
      jacket: wool('wool', TRUNK), sleeves: wool('sleeves', TRUNK), trousers: wool('slacks', LEG), shirt: p.cloth('shirt', { color: [SHIRT[0] * 1.66, SHIRT[1] * 1.76, SHIRT[2] * 1.95], weave: LINEN, seams: 's=q.x<330.||q.y<300.?abs(q.y-103.):abs(abs(q.x-500.)-15.);', nap: 0x15151a, shirt: true }), tie: p.silk('tie'), horn: p.horn(), shoes: p.shoes(), lens: p.glass(), cigarette: p.cigarette(),
      // His glasses: brown black plastic that turns clear towards the bottom, with silver pins. You see through the clear part, but it catches the light at its edges.
      frame: p.make('frame', p.P({ color: 0xffffff, roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 1.2, transparent: true }), 'vec3(1.)', f => f.replace('#include <map_fragment>', 'float dark_=vTag.z>.5?1.:smoothstep(-5.5,4.,vMm.y+3.*smoothstep(14.,5.,abs(vMm.x))), pin=step(.5,vTag.y); diffuseColor.rgb=mix(mix(vec3(.62,.58,.50),vec3(.017,.0095,.0065),dark_),vec3(.62,.61,.58),pin); roughnessFactor_=mix(.16,.3,pin);').replace('void main() {', 'float roughnessFactor_=.16;\nvoid main() {').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=roughnessFactor_;').replace('#include <opaque_fragment>', '{ float e=1.-abs(dot(normalize(vViewPosition),normal)); float l=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); diffuseColor.a=mix(clamp(.20+.55*e*e+min(.5,max(0.,l-.35)),0.,1.),1.,max(dark_,pin)); }\n#include <opaque_fragment>')),
    };
  },
  /** Head, sideburns, and brows with the lashes. */
  hair(grow, count) { const head = count[0], burn = head + count[1], brow = burn + count[2]; grow(0, head, 'strands', () => 3, () => 1.7, () => 0.72); grow(head, burn, 'strands', () => 1, () => 0, () => 0.17, 3); grow(burn, brow + count[3], 'brows', () => 1, () => 0, i => i < brow ? 0.095 : 0.075, 3); },
  sit: s => bench(s),
  /** From his right, low and from far off, as he was photographed in Kongsberg in 1970: so far to the side that the grand's cheek leaves his face free. */
  camera: kind => ({ eye: [8980, -137, -480], look: kind === 'grand' || kind === 'upright' ? [0, 170, 420] : [0, 60, 600], tall: [8980, 0, 300], fov: 13.2 }),
  /** He leans with the hands, sways a little by himself, goes down where it is loud, nods on the stronger notes, and lifts his head to blow out the smoke. */
  move({ t, nod, loud, air, side, over, z }, p) {
    const { chest } = air, sway = Math.sin(t * 0.61 + 1) * 0.6 + Math.sin(t * 0.37) * 0.8 + Math.sin(t * 1.07 + 2) * 0.35, bow = -1.1 * loud + 0.35 * chest + 0.35 * Math.sin(t * 0.29) - 0.012 * (625 - z); p.shift = [38 * over, 0, 0];
    p.turn = { spine05: [bow, side * -1.5, -over * 4.6 + sway * 0.5], spine04: [bow, side * -1.5, -over * 3.8 + sway * 0.4], spine03: [bow * 0.8, side * -1.2, -over * 2.4 + sway * 0.3], spine02: [bow * 0.6 + 0.4 * chest, side * -1, -over * 1], spine01: [bow * 0.4, 0, 0], neck01: [-2.2 * nod - 1 * loud + 3 * air.lift - 1.2 * air.pull, side * -3, sway * 0.9 + 3.2 + over * 2.4], neck02: [-1.6 * nod + 3 * air.lift, side * -3, sway * 0.8 + 2.4 + over * 2], head: [-1.5 * nod + 0.8 + 5 * air.lift, side * -3.5 + sway * 1.1, sway * 0.7 + 1.6 + over * 1.6] };
  },
});
